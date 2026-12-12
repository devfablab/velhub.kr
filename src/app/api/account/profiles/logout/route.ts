import { NextResponse } from 'next/server';
import {
  activateStoredSession,
  clearActiveAuthCookies,
  getRouteSupabase,
  readProfileStore,
  writeProfileStore,
} from '@/lib/session/profileSessions.server';
import { clearCurrentSessionClaimsCache } from '@/lib/session/server';
import { getCurrentStigma } from '@/lib/session/utils';
import { getLinkedProfiles } from '@/lib/users/profileLinks.server';

export async function POST() {
  try {
    const [store, currentStigma] = await Promise.all([readProfileStore(), getCurrentStigma()]);

    if (!currentStigma) {
      return NextResponse.json({ ok: true, next: null });
    }

    const profiles = await getLinkedProfiles(currentStigma.stigmaId);

    await clearCurrentSessionClaimsCache();
    const supabase = await getRouteSupabase();
    const signOutResult = await supabase.auth.signOut({ scope: 'local' });

    if (signOutResult.error) {
      return NextResponse.json({ message: '로그아웃하지 못했습니다.' }, { status: 500 });
    }

    await clearActiveAuthCookies();

    if (profiles.length <= 1) {
      await writeProfileStore({ groupIds: [], sessions: {} });
      return NextResponse.json({ ok: true, next: null });
    }

    const groupIds = profiles.map((profile) => profile.stigmaId);
    const sessions = { ...store.sessions };
    delete sessions[currentStigma.stigmaId];

    const representative = profiles.find((profile) => profile.isRepresentative);
    const representativeRefreshToken = representative ? sessions[representative.stigmaId] : null;

    if (representative && representative.stigmaId !== currentStigma.stigmaId && representativeRefreshToken) {
      delete sessions[representative.stigmaId];
      const activatedUserId = await activateStoredSession(representativeRefreshToken);

      if (activatedUserId === representative.authUserId) {
        await writeProfileStore({ groupIds, sessions });
        return NextResponse.json({ ok: true, next: '/' });
      }
    }

    await writeProfileStore({ groupIds, sessions });
    return NextResponse.json({ ok: true, next: '/auth/profiles' });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : '로그아웃하지 못했습니다.' },
      { status: 500 },
    );
  }
}
