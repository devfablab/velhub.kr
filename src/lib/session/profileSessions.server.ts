import { cookies } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { decrypt } from '@/lib/encryption/decrypt';
import { encrypt } from '@/lib/encryption/encrypt';
import { clearCurrentSessionClaimsCache } from '@/lib/session/server';

const PROFILE_STORE_COOKIE = 'vh-profiles';
const PROFILE_STORE_MAX_AGE_SECONDS = 60 * 60 * 24 * 400;

export type ProfileStore = {
  groupIds: string[];
  sessions: Record<string, string>;
};

function getSupabaseUrl() {
  const value = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!value) throw new Error('Supabase URL이 설정되지 않았습니다.');
  return value;
}

function getSupabaseBrowserKey() {
  const value = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!value) throw new Error('Supabase 공개 키가 설정되지 않았습니다.');
  return value;
}

export async function getRouteSupabase() {
  const cookieStore = await cookies();

  return createServerClient(getSupabaseUrl(), getSupabaseBrowserKey(), {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
}

export async function readProfileStore(): Promise<ProfileStore> {
  const cookieStore = await cookies();
  const value = cookieStore.get(PROFILE_STORE_COOKIE)?.value;

  if (!value) {
    return { groupIds: [], sessions: {} };
  }

  try {
    const parsed = JSON.parse(decrypt(value)) as Partial<ProfileStore>;

    return {
      groupIds: Array.isArray(parsed.groupIds) ? parsed.groupIds.filter((id) => typeof id === 'string') : [],
      sessions:
        parsed.sessions && typeof parsed.sessions === 'object'
          ? Object.fromEntries(
              Object.entries(parsed.sessions).filter(
                (entry): entry is [string, string] => typeof entry[1] === 'string' && Boolean(entry[1]),
              ),
            )
          : {},
    };
  } catch {
    return { groupIds: [], sessions: {} };
  }
}

export async function writeProfileStore(store: ProfileStore) {
  const cookieStore = await cookies();
  const sessions = Object.fromEntries(
    Object.entries(store.sessions).filter(([stigmaId]) => store.groupIds.includes(stigmaId)),
  );

  if (store.groupIds.length <= 1 && Object.keys(sessions).length === 0) {
    cookieStore.delete(PROFILE_STORE_COOKIE);
    return;
  }

  cookieStore.set(PROFILE_STORE_COOKIE, encrypt(JSON.stringify({ groupIds: store.groupIds, sessions })), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: PROFILE_STORE_MAX_AGE_SECONDS,
  });
}

export async function clearProfileStore() {
  const cookieStore = await cookies();
  cookieStore.delete(PROFILE_STORE_COOKIE);
}

export async function getCurrentRefreshToken() {
  const supabase = await getRouteSupabase();
  const sessionResult = await supabase.auth.getSession();

  return sessionResult.data.session?.refresh_token ?? null;
}

export async function clearActiveAuthCookies() {
  const cookieStore = await cookies();
  await clearCurrentSessionClaimsCache();

  cookieStore
    .getAll()
    .filter((cookie) => cookie.name.includes('-auth-token'))
    .forEach((cookie) => cookieStore.delete(cookie.name));
}

export async function activateStoredSession(refreshToken: string) {
  const refreshClient = createClient(getSupabaseUrl(), getSupabaseBrowserKey(), {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
  const refreshResult = await refreshClient.auth.refreshSession({ refresh_token: refreshToken });
  const session = refreshResult.data.session;

  if (refreshResult.error || !session) {
    return null;
  }

  await clearActiveAuthCookies();

  const supabase = await getRouteSupabase();
  const setResult = await supabase.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });

  if (setResult.error) {
    return null;
  }

  return session.user.id;
}
