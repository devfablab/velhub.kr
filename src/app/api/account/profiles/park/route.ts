import { NextResponse } from 'next/server';
import { getCurrentRefreshToken, readProfileStore, writeProfileStore } from '@/lib/session/profileSessions.server';
import { getCurrentStigma } from '@/lib/session/utils';
import { getProfileGroupIds } from '@/lib/users/profileLinks.server';

export async function POST() {
  try {
    const currentStigma = await getCurrentStigma();

    if (!currentStigma) {
      return NextResponse.json({ ok: true });
    }

    const [store, group, refreshToken] = await Promise.all([
      readProfileStore(),
      getProfileGroupIds(currentStigma.stigmaId),
      getCurrentRefreshToken(),
    ]);

    if (group.profileIds.length <= 1 || !refreshToken) {
      return NextResponse.json({ ok: true });
    }

    await writeProfileStore({
      groupIds: group.profileIds,
      sessions: { ...store.sessions, [currentStigma.stigmaId]: refreshToken },
    });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : '프로필을 보관하지 못했습니다.' },
      { status: 500 },
    );
  }
}
