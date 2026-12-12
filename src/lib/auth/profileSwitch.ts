import { getSupabaseBrowser } from '@/lib/clients/supabase';

type ProfileResponse = {
  message?: string;
  next?: string | null;
  needsSignIn?: boolean;
};

async function postProfileAction(url: string, body?: unknown) {
  getSupabaseBrowser().auth.stopAutoRefresh();

  const response = await fetch(url, {
    method: 'POST',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    credentials: 'include',
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = (await response.json().catch(() => null)) as ProfileResponse | null;

  if (!response.ok) {
    getSupabaseBrowser().auth.startAutoRefresh();
    throw new Error(data?.message || '요청을 처리하지 못했습니다.');
  }

  return data ?? {};
}

export async function logoutCurrentProfile(fallbackHref: string) {
  const data = await postProfileAction('/api/account/profiles/logout');
  window.location.href = data.next ?? fallbackHref;
}

export async function switchProfile(stigmaId: string, nextHref = '/') {
  const data = await postProfileAction('/api/account/profiles/switch', { stigmaId });
  window.location.href = data.needsSignIn ? '/auth/sign-in' : nextHref;
}

export async function logoutAllProfiles() {
  await postProfileAction('/api/account/profiles/logout-all');
}
