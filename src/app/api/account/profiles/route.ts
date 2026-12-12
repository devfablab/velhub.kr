import { type NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { readProfileStore, writeProfileStore } from '@/lib/session/profileSessions.server';
import { getCurrentStigma } from '@/lib/session/utils';
import { getLinkedProfiles } from '@/lib/users/profileLinks.server';
import { normalizeText } from '@/lib/utils';

function decryptEmail(value: unknown) {
  try {
    return value ? decrypt(String(value)).trim().toLowerCase() : '';
  } catch {
    return '';
  }
}

async function getSiteJoinedIds(siteName: string, stigmaIds: string[]) {
  const supabaseAdmin = getSupabaseAdmin();
  const siteResult = await supabaseAdmin.from('rhizomes').select('id').eq('site_key', siteName).maybeSingle();

  if (siteResult.error || !siteResult.data) return new Set<string>();

  const [membersResult, stigmasResult] = await Promise.all([
    supabaseAdmin.from('rhizome_stigmas').select('user_id').eq('site_id', siteResult.data.id).in('user_id', stigmaIds),
    supabaseAdmin.from('stigmas').select('id, email').in('id', stigmaIds),
  ]);

  const joinedIds = new Set((membersResult.data ?? []).map((member) => String(member.user_id)));
  const emailMap = new Map(
    (stigmasResult.data ?? [])
      .filter((stigma) => !joinedIds.has(String(stigma.id)))
      .map((stigma) => [decryptEmail(stigma.email), String(stigma.id)] as const)
      .filter(([email]) => Boolean(email)),
  );

  if (emailMap.size) {
    const invitesResult = await supabaseAdmin
      .from('invite')
      .select('email')
      .eq('site_id', siteResult.data.id)
      .in('email', [...emailMap.keys()])
      .in('role', ['member', 'manager'])
      .eq('status', 'pending')
      .is('cancelled_at', null)
      .is('joined_at', null)
      .gt('expires_at', new Date().toISOString());

    for (const invite of invitesResult.data ?? []) {
      const stigmaId = emailMap.get(normalizeText(invite.email).toLowerCase());
      if (stigmaId) joinedIds.add(stigmaId);
    }
  }

  return joinedIds;
}

export async function GET(request: NextRequest) {
  try {
    const [store, currentStigma] = await Promise.all([readProfileStore(), getCurrentStigma()]);
    const baseId = currentStigma?.stigmaId ?? store.groupIds[0] ?? null;
    const linkedProfiles = baseId ? await getLinkedProfiles(baseId) : [];

    if (linkedProfiles.length <= 1) {
      return NextResponse.json({ profiles: [] });
    }

    const groupIds = linkedProfiles.map((profile) => profile.stigmaId);

    if (currentStigma && groupIds.join(',') !== store.groupIds.join(',')) {
      await writeProfileStore({ groupIds, sessions: store.sessions });
    }

    const siteName = normalizeText(request.nextUrl.searchParams.get('siteName')).toLowerCase();
    const siteJoinedIds = siteName ? await getSiteJoinedIds(siteName, groupIds) : null;
    if (siteJoinedIds && siteJoinedIds.size <= 1) {
      return NextResponse.json({ profiles: [] });
    }

    const profiles = siteJoinedIds
      ? linkedProfiles.filter(
          (profile) => profile.stigmaId === currentStigma?.stigmaId || siteJoinedIds.has(profile.stigmaId),
        )
      : linkedProfiles;

    if (profiles.length <= 1) {
      return NextResponse.json({ profiles: [] });
    }

    return NextResponse.json({
      profiles: profiles.map((profile) => ({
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
