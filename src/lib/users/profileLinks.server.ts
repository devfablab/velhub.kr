import { randomUUID } from 'crypto';
import { getUsableAccountEmail } from '@/lib/auth/recoveryEmail';
import { redis } from '@/lib/clients/redis';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { getStigmaAvatarUrl } from '@/lib/users/utils';
import { maskEmail } from '@/lib/utils';

export const MAX_LINKED_PROFILES = 5;

const LINK_OFFER_TTL_SECONDS = 60 * 10;

export type LinkedProfile = {
  stigmaId: string;
  authUserId: string;
  userName: string;
  avatar: string | null;
  maskedEmail: string;
  isRepresentative: boolean;
};

export class ProfileLinkOfferExpiredError extends Error {
  constructor() {
    super('연동 요청이 만료되었습니다.');
  }
}

type LinkOffer = {
  linkedId: string;
  representativeId: string;
};

function getLinkOfferKey(token: string) {
  return `profile-link-offer:${token}`;
}

function decryptValue(value: unknown) {
  if (!value) return '';

  try {
    return decrypt(String(value));
  } catch {
    return '';
  }
}

function getDisplayEmail(value: unknown) {
  const email = getUsableAccountEmail(decryptValue(value));

  return email ? maskEmail(email) : '네이버 계정';
}

export async function hasVerifiedIdentity(stigmaId: string) {
  const identityResult = await getSupabaseAdmin()
    .from('profile_identities')
    .select('identity_verified_at')
    .eq('user_id', stigmaId)
    .maybeSingle();

  if (identityResult.error) {
    throw new Error('본인인증 정보를 확인하지 못했습니다.');
  }

  return Boolean(identityResult.data?.identity_verified_at);
}

export async function getRepresentativeId(stigmaId: string) {
  const linkResult = await getSupabaseAdmin()
    .from('profile_links')
    .select('representative_id')
    .eq('linked_id', stigmaId)
    .maybeSingle();

  if (linkResult.error) {
    throw new Error('연결된 프로필 정보를 확인하지 못했습니다.');
  }

  return (linkResult.data?.representative_id as string | undefined) ?? stigmaId;
}

export async function getProfileGroupIds(stigmaId: string) {
  const representativeId = await getRepresentativeId(stigmaId);
  const linksResult = await getSupabaseAdmin()
    .from('profile_links')
    .select('linked_id')
    .eq('representative_id', representativeId)
    .order('created_at', { ascending: true });

  if (linksResult.error) {
    throw new Error('연결된 프로필 정보를 확인하지 못했습니다.');
  }

  return {
    representativeId,
    profileIds: [representativeId, ...linksResult.data.map((link) => link.linked_id as string)],
  };
}

export async function getLinkedProfiles(stigmaId: string): Promise<LinkedProfile[]> {
  const { representativeId, profileIds } = await getProfileGroupIds(stigmaId);
  const stigmasResult = await getSupabaseAdmin()
    .from('stigmas')
    .select('id, user_id, user_name, avatar, email, withdrawal_status')
    .in('id', profileIds);

  if (stigmasResult.error) {
    throw new Error('연결된 프로필 정보를 확인하지 못했습니다.');
  }

  const stigmaMap = new Map(stigmasResult.data.map((stigma) => [stigma.id as string, stigma]));

  return profileIds.flatMap((profileId) => {
    const stigma = stigmaMap.get(profileId);

    if (!stigma || stigma.withdrawal_status === 'completed') return [];

    return [
      {
        stigmaId: profileId,
        authUserId: String(stigma.user_id),
        userName: decryptValue(stigma.user_name),
        avatar: getStigmaAvatarUrl(stigma.avatar as string | null),
        maskedEmail: getDisplayEmail(stigma.email),
        isRepresentative: profileId === representativeId,
      },
    ];
  });
}

export async function createProfileLinkOffer({ linkedId, representativeId }: LinkOffer) {
  const supabaseAdmin = getSupabaseAdmin();
  const [representativeResult, groupResult] = await Promise.all([
    supabaseAdmin
      .from('stigmas')
      .select('user_name, email, withdrawal_status')
      .eq('id', representativeId)
      .maybeSingle(),
    getProfileGroupIds(representativeId),
  ]);

  if (representativeResult.error || !representativeResult.data) {
    throw new Error('본인인증한 계정 정보를 확인하지 못했습니다.');
  }

  if (representativeResult.data.withdrawal_status === 'completed') {
    return null;
  }

  const offer = {
    maskedEmail: getDisplayEmail(representativeResult.data.email),
    userName: decryptValue(representativeResult.data.user_name),
    isFull: groupResult.profileIds.length >= MAX_LINKED_PROFILES,
    token: null as string | null,
  };

  if (offer.isFull) {
    return offer;
  }

  const token = randomUUID();
  await redis.set(getLinkOfferKey(token), { linkedId, representativeId } satisfies LinkOffer, {
    ex: LINK_OFFER_TTL_SECONDS,
  });

  return { ...offer, token };
}

export async function acceptProfileLinkOffer(token: string, stigmaId: string) {
  const offer = await redis.get<LinkOffer>(getLinkOfferKey(token));

  if (!offer || offer.linkedId !== stigmaId) {
    throw new ProfileLinkOfferExpiredError();
  }

  const supabaseAdmin = getSupabaseAdmin();
  const [linkedLinkResult, linkedIdentityResult, representativeResult, groupResult] = await Promise.all([
    supabaseAdmin
      .from('profile_links')
      .select('id')
      .or(`linked_id.eq.${stigmaId},representative_id.eq.${stigmaId}`)
      .limit(1),
    supabaseAdmin
      .from('chorogons')
      .select('id')
      .eq('user_id', stigmaId)
      .not('identity_verified_at', 'is', null)
      .maybeSingle(),
    supabaseAdmin.from('stigmas').select('withdrawal_status').eq('id', offer.representativeId).maybeSingle(),
    getProfileGroupIds(offer.representativeId),
  ]);

  if (linkedLinkResult.error || linkedIdentityResult.error || representativeResult.error) {
    throw new Error('연동할 계정 정보를 확인하지 못했습니다.');
  }

  if (linkedLinkResult.data.length > 0 || linkedIdentityResult.data) {
    throw new Error('이미 본인인증이 되어 있거나 연동된 계정입니다.');
  }

  if (!representativeResult.data || representativeResult.data.withdrawal_status === 'completed') {
    throw new Error('연동할 계정을 찾지 못했습니다.');
  }

  if (groupResult.profileIds.length >= MAX_LINKED_PROFILES) {
    throw new Error(`계정은 ${MAX_LINKED_PROFILES}개까지 연동할 수 있습니다.`);
  }

  const insertResult = await supabaseAdmin.from('profile_links').insert({
    representative_id: offer.representativeId,
    linked_id: stigmaId,
  });

  if (insertResult.error) {
    throw new Error('계정을 연동하지 못했습니다.');
  }

  await redis.del(getLinkOfferKey(token));
}
