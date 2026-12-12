import { NextResponse } from 'next/server';
import { readProfileStore, writeProfileStore } from '@/lib/session/profileSessions.server';
import { getCurrentStigma } from '@/lib/session/utils';
import { getLinkedProfiles } from '@/lib/users/profileLinks.server';

export async function GET() {
  try {
    const [store, currentStigma] = await Promise.all([readProfileStore(), getCurrentStigma()]);
    const baseId = currentStigma?.stigmaId ?? store.groupIds[0] ?? null;
    const linkedProfiles = baseId ? await getLinkedProfiles(baseId) : [];

    if (!linkedProfiles.length) {
      return NextResponse.json({ profiles: [] });
    }

    const groupIds = linkedProfiles.map((profile) => profile.stigmaId);

    if (currentStigma && groupIds.length > 1 && groupIds.join(',') !== store.groupIds.join(',')) {
      await writeProfileStore({ groupIds, sessions: store.sessions });
    }

    return NextResponse.json({
      profiles: linkedProfiles.map((profile) => ({
        stigmaId: profile.stigmaId,
        userName: profile.userName,
        avatar: profile.avatar,
        maskedEmail: profile.maskedEmail,
        isRepresentative: profile.isRepresentative,
        isCurrent: profile.stigmaId === currentStigma?.stigmaId,
        isLoggedIn: profile.stigmaId === currentStigma?.stigmaId || Boolean(store.sessions[profile.stigmaId]),
      })),
    });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : '프로필 목록을 불러오지 못했습니다.' },
      { status: 500 },
    );
  }
}
