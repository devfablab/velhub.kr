import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { clearActiveAuthCookies, clearProfileStore } from '@/lib/session/profileSessions.server';
import { clearCurrentSessionClaimsCache } from '@/lib/session/server';
import { getCurrentStigma } from '@/lib/session/utils';
import { getLinkedProfiles } from '@/lib/users/profileLinks.server';

export async function POST() {
  try {
    const currentStigma = await getCurrentStigma();

    if (!currentStigma) {
      return NextResponse.json({ message: '로그인이 필요합니다.' }, { status: 401 });
    }

    const profiles = await getLinkedProfiles(currentStigma.stigmaId);
    const revokeResult = await getSupabaseAdmin().rpc('revoke_auth_sessions', {
      target_user_ids: profiles.map((profile) => profile.authUserId),
    });

    if (revokeResult.error) {
      return NextResponse.json({ message: '모든 디바이스 로그아웃 중 오류가 발생했습니다.' }, { status: 500 });
    }

    await clearCurrentSessionClaimsCache();
    await clearActiveAuthCookies();
    await clearProfileStore();

    return NextResponse.json({ ok: true });
  } catch (error) {
    return NextResponse.json(
      { message: error instanceof Error ? error.message : '모든 디바이스 로그아웃 중 오류가 발생했습니다.' },
      { status: 500 },
    );
  }
}
