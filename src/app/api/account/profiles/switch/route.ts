import { NextRequest, NextResponse } from 'next/server';
import { getUsableAccountEmail } from '@/lib/auth/recoveryEmail';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import {
  activateStoredSession,
  getCurrentRefreshToken,
  readProfileStore,
  writeProfileStore,
} from '@/lib/session/profileSessions.server';
import { getCurrentStigma } from '@/lib/session/utils';
import { getLinkedProfiles } from '@/lib/users/profileLinks.server';

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as { stigmaId?: unknown } | null;
    const targetId = typeof body?.stigmaId === 'string' ? body.stigmaId : '';
    const [store, currentStigma] = await Promise.all([readProfileStore(), getCurrentStigma()]);
    const baseId = currentStigma?.stigmaId ?? store.groupIds[0] ?? null;
    const profiles = baseId ? await getLinkedProfiles(baseId) : [];
    const targetProfile = profiles.find((profile) => profile.stigmaId === targetId);

    if (!targetProfile) {
      return NextResponse.json({ message: '전환할 수 없는 프로필입니다.' }, { status: 400 });
    }

    if (currentStigma?.stigmaId === targetProfile.stigmaId) {
      return NextResponse.json({ ok: true, needsSignIn: false });
    }

    const groupIds = profiles.map((profile) => profile.stigmaId);
    const sessions = { ...store.sessions };

    if (currentStigma) {
      const currentRefreshToken = await getCurrentRefreshToken();

      if (currentRefreshToken) {
        sessions[currentStigma.stigmaId] = currentRefreshToken;
      }
    }

    const targetRefreshToken = sessions[targetProfile.stigmaId];
    delete sessions[targetProfile.stigmaId];

    if (targetRefreshToken) {
      const activatedUserId = await activateStoredSession(targetRefreshToken);

      if (activatedUserId === targetProfile.authUserId) {
        await writeProfileStore({ groupIds, sessions });
        return NextResponse.json({ ok: true, needsSignIn: false });
      }
    }

    const remainingSessions = { ...store.sessions };
    delete remainingSessions[targetProfile.stigmaId];
    await writeProfileStore({ groupIds, sessions: remainingSessions });

    const targetUserResult = await getSupabaseAdmin().auth.admin.getUserById(targetProfile.authUserId);
    const targetUser = targetUserResult.data.user;
    const email = targetUser?.app_metadata?.provider === 'email' ? getUsableAccountEmail(targetUser.email) : '';

    return NextResponse.json({ ok: true, needsSignIn: true, email });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : '프로필을 전환하지 못했습니다.' },
      { status: 500 },
    );
  }
}
