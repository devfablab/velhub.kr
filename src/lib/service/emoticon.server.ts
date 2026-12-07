import crypto from 'crypto';
import sharp from 'sharp';
import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { isValidBlogSubscription } from '@/lib/payments/blogDonation';
import { PAYMENT_TARGET_TYPE, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import { EMOTICON_IMAGE_SIZE, EMOTICON_MAX_FRAMES, type SiteEmoticon } from '@/lib/service/emoticon';
import verifySession from '@/lib/session/verifySession';

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;

type SiteKind = {
  siteType: 'blog' | 'community' | null;
  isSingleBlog: boolean;
  isTeamBlog: boolean;
  ownerId: string | null;
};

type SubscriptionRow = {
  subscriber_user_id: string;
  status: string;
  current_period_end: string | null;
  expired_at: string | null;
  past_due_started_at: string | null;
};

export const SITE_EMOTICON_BUCKET = 'site-emoticons';

export function getEmoticonUrl(path: string) {
  return r2Storage.from(SITE_EMOTICON_BUCKET).getPublicUrl(path).data.publicUrl ?? '';
}

async function getSiteKind(supabaseAdmin: SupabaseAdminClient, siteId: string): Promise<SiteKind> {
  const [siteResult, blogResult] = await Promise.all([
    supabaseAdmin.from('rhizomes').select('site_type, owner_id').eq('id', siteId).maybeSingle(),
    supabaseAdmin.from('blogs').select('blog_type').eq('site_id', siteId).maybeSingle(),
  ]);

  if (siteResult.error || blogResult.error) {
    throw new Error('사이트 정보를 확인하지 못했습니다.');
  }

  const siteType =
    siteResult.data?.site_type === 'blog' || siteResult.data?.site_type === 'community'
      ? siteResult.data.site_type
      : null;
  const isTeamBlog = siteType === 'blog' && blogResult.data?.blog_type === 'team';

  return {
    siteType,
    isSingleBlog: siteType === 'blog' && !isTeamBlog,
    isTeamBlog,
    ownerId: (siteResult.data?.owner_id as string | null) ?? null,
  };
}

async function getEmoticonManagerIds(supabaseAdmin: SupabaseAdminClient, siteId: string, siteKind: SiteKind) {
  const managerIds = new Set<string>();

  if (siteKind.ownerId) {
    managerIds.add(siteKind.ownerId);
  }

  const membershipResult = await supabaseAdmin
    .from('rhizome_stigmas')
    .select('id, user_id, role')
    .eq('site_id', siteId)
    .in('role', siteKind.isTeamBlog ? ['owner', 'manager'] : ['owner'])
    .is('withdrawn_at', null);

  if (membershipResult.error) {
    throw new Error('운영 권한을 확인하지 못했습니다.');
  }

  (membershipResult.data ?? []).forEach((membership) => managerIds.add(membership.user_id as string));

  if (siteKind.siteType !== 'community') {
    return managerIds;
  }

  const communityResult = await supabaseAdmin.from('communities').select('id').eq('site_id', siteId).maybeSingle();

  if (communityResult.error) {
    throw new Error('운영 권한을 확인하지 못했습니다.');
  }

  if (!communityResult.data?.id) {
    return managerIds;
  }

  const manageRoleResult = await supabaseAdmin
    .from('community_manage_role')
    .select('manager_id')
    .eq('community_id', communityResult.data.id)
    .eq('role', 'community-manager');

  if (manageRoleResult.error) {
    throw new Error('운영 권한을 확인하지 못했습니다.');
  }

  const membershipIds = (manageRoleResult.data ?? []).map((row) => row.manager_id as string).filter(Boolean);

  if (!membershipIds.length) {
    return managerIds;
  }

  const managerMembershipResult = await supabaseAdmin
    .from('rhizome_stigmas')
    .select('user_id')
    .in('id', membershipIds)
    .is('withdrawn_at', null);

  if (managerMembershipResult.error) {
    throw new Error('운영 권한을 확인하지 못했습니다.');
  }

  (managerMembershipResult.data ?? []).forEach((membership) => managerIds.add(membership.user_id as string));

  return managerIds;
}

async function getSubscriptionSeriesIds(supabaseAdmin: SupabaseAdminClient, siteId: string) {
  const seriesResult = await supabaseAdmin
    .from('board_series')
    .select('id')
    .eq('site_id', siteId)
    .eq('is_subscription', true);

  if (seriesResult.error) {
    throw new Error('연재 정보를 확인하지 못했습니다.');
  }

  return (seriesResult.data ?? []).map((series) => series.id as string);
}

async function isEmoticonEnabled(supabaseAdmin: SupabaseAdminClient, siteId: string, siteKind: SiteKind) {
  if (!siteKind.siteType) {
    return false;
  }

  if (siteKind.isSingleBlog) {
    const settingResult = await supabaseAdmin
      .from('subscription_settings')
      .select('is_enabled')
      .eq('target_type', PAYMENT_TARGET_TYPE.SITE)
      .eq('target_id', siteId)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SITE)
      .maybeSingle();

    if (settingResult.error) {
      throw new Error('블로그 구독 설정을 확인하지 못했습니다.');
    }

    return settingResult.data?.is_enabled === true;
  }

  const seriesIds = await getSubscriptionSeriesIds(supabaseAdmin, siteId);

  if (!seriesIds.length) {
    return false;
  }

  const settingResult = await supabaseAdmin
    .from('subscription_settings')
    .select('target_id')
    .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
    .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
    .in('target_id', seriesIds)
    .eq('is_enabled', true)
    .limit(1);

  if (settingResult.error) {
    throw new Error('연재 구독 설정을 확인하지 못했습니다.');
  }

  return (settingResult.data ?? []).length > 0;
}

async function getSubscriberIds(
  supabaseAdmin: SupabaseAdminClient,
  siteId: string,
  siteKind: SiteKind,
  userIds: string[],
) {
  const subscriberIds = new Set<string>();

  if (!userIds.length || !siteKind.siteType) {
    return subscriberIds;
  }

  let query = supabaseAdmin
    .from('subscriptions')
    .select('subscriber_user_id, status, current_period_end, expired_at, past_due_started_at')
    .in('subscriber_user_id', userIds);

  if (siteKind.isSingleBlog) {
    query = query
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SITE)
      .eq('target_type', PAYMENT_TARGET_TYPE.SITE)
      .eq('target_id', siteId);
  } else {
    const seriesIds = await getSubscriptionSeriesIds(supabaseAdmin, siteId);

    if (!seriesIds.length) {
      return subscriberIds;
    }

    query = query
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .in('target_id', seriesIds);
  }

  const subscriptionResult = await query;

  if (subscriptionResult.error) {
    throw new Error('구독 상태를 확인하지 못했습니다.');
  }

  ((subscriptionResult.data ?? []) as SubscriptionRow[]).forEach((subscription) => {
    if (isValidBlogSubscription(subscription)) {
      subscriberIds.add(subscription.subscriber_user_id);
    }
  });

  return subscriberIds;
}

export async function getEmoticonManageAccess({
  supabaseAdmin,
  siteId,
  stigmaId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  stigmaId: string | null;
}) {
  const siteKind = await getSiteKind(supabaseAdmin, siteId);

  if (!stigmaId || !siteKind.siteType) {
    return { canManage: false, isEnabled: false, isSingleBlog: siteKind.isSingleBlog };
  }

  const [managerIds, isEnabled] = await Promise.all([
    getEmoticonManagerIds(supabaseAdmin, siteId, siteKind),
    isEmoticonEnabled(supabaseAdmin, siteId, siteKind),
  ]);

  return { canManage: managerIds.has(stigmaId), isEnabled, isSingleBlog: siteKind.isSingleBlog };
}

export async function getEmoticonUserIds({
  supabaseAdmin,
  siteId,
  userIds,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  userIds: string[];
}) {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  const allowedIds = new Set<string>();

  if (!uniqueUserIds.length) {
    return allowedIds;
  }

  const siteKind = await getSiteKind(supabaseAdmin, siteId);
  const [managerIds, subscriberIds] = await Promise.all([
    getEmoticonManagerIds(supabaseAdmin, siteId, siteKind),
    getSubscriberIds(supabaseAdmin, siteId, siteKind, uniqueUserIds),
  ]);

  uniqueUserIds.forEach((userId) => {
    if (managerIds.has(userId) || subscriberIds.has(userId)) {
      allowedIds.add(userId);
    }
  });

  return allowedIds;
}

export async function getSiteEmoticons(supabaseAdmin: SupabaseAdminClient, siteId: string): Promise<SiteEmoticon[]> {
  const result = await supabaseAdmin
    .from('site_emoticons')
    .select('id, name, image_path')
    .eq('site_id', siteId)
    .order('created_at');

  if (result.error) {
    throw new Error('이모티콘을 불러오지 못했습니다.');
  }

  return (result.data ?? []).map((emoticon) => ({
    id: emoticon.id as string,
    name: emoticon.name as string,
    url: getEmoticonUrl(emoticon.image_path as string),
  }));
}

export async function getCommentEmoticonData({
  supabaseAdmin,
  siteId,
  authorIds,
  stigmaId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  authorIds: string[];
  stigmaId: string | null;
}) {
  const emoticons = await getSiteEmoticons(supabaseAdmin, siteId);

  if (!emoticons.length) {
    return { emoticons, emoticonUserIds: new Set<string>(), canUseEmoticon: false };
  }

  const emoticonUserIds = await getEmoticonUserIds({
    supabaseAdmin,
    siteId,
    userIds: stigmaId ? [...authorIds, stigmaId] : authorIds,
  });

  return {
    emoticons,
    emoticonUserIds,
    canUseEmoticon: Boolean(stigmaId) && emoticonUserIds.has(stigmaId as string),
  };
}

export async function readEmoticonImage(file: File) {
  const buffer = Buffer.from(await file.arrayBuffer());
  let metadata: Awaited<ReturnType<ReturnType<typeof sharp>['metadata']>>;

  try {
    metadata = await sharp(buffer, { animated: true }).metadata();
  } catch {
    throw new EmoticonImageError('GIF 이미지만 등록할 수 있습니다.');
  }

  if (metadata.format !== 'gif') {
    throw new EmoticonImageError('GIF 이미지만 등록할 수 있습니다.');
  }

  const frameHeight = metadata.pageHeight ?? metadata.height;

  if (metadata.width !== EMOTICON_IMAGE_SIZE || frameHeight !== EMOTICON_IMAGE_SIZE) {
    throw new EmoticonImageError(`${EMOTICON_IMAGE_SIZE}x${EMOTICON_IMAGE_SIZE} 크기의 이미지만 등록할 수 있습니다.`);
  }

  if ((metadata.pages ?? 1) > EMOTICON_MAX_FRAMES) {
    throw new EmoticonImageError(`${EMOTICON_MAX_FRAMES}프레임 이하의 이미지만 등록할 수 있습니다.`);
  }

  return buffer;
}

export async function uploadEmoticonImage(siteId: string, buffer: Buffer) {
  const path = `${siteId}/${crypto.randomUUID()}.gif`;
  const uploadResult = await r2Storage.from(SITE_EMOTICON_BUCKET).upload(path, buffer, {
    contentType: 'image/gif',
    upsert: false,
  });

  if (uploadResult.error) {
    throw new Error('이모티콘 이미지를 올리지 못했습니다.');
  }

  return path;
}

export async function removeEmoticonImage(path: string | null | undefined) {
  if (!path) {
    return;
  }

  await r2Storage.from(SITE_EMOTICON_BUCKET).remove([path]);
}

export class EmoticonImageError extends Error {}

export async function getEmoticonManageContext(siteName: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const site = await supabaseAdmin.from('rhizomes').select('id').eq('site_key', siteName).maybeSingle();

  if (site.error || !site.data) {
    return { ok: false, status: 404, error: '사이트를 찾을 수 없습니다.' } as const;
  }

  const siteId = site.data.id as string;
  const session = await verifySession({ siteId });
  const access = await getEmoticonManageAccess({ supabaseAdmin, siteId, stigmaId: session.stigmaId });

  if (!access.canManage && session.case !== 'admin') {
    return { ok: false, status: 403, error: '접근 권한이 없습니다.' } as const;
  }

  return {
    ok: true,
    supabaseAdmin,
    siteId,
    stigmaId: session.stigmaId,
    isEnabled: access.isEnabled,
    isSingleBlog: access.isSingleBlog,
  } as const;
}

export async function hasDuplicateEmoticonName(
  supabaseAdmin: SupabaseAdminClient,
  siteId: string,
  nameKey: string,
  exceptId?: string,
) {
  let query = supabaseAdmin.from('site_emoticons').select('id').eq('site_id', siteId).eq('name_key', nameKey);

  if (exceptId) {
    query = query.neq('id', exceptId);
  }

  const result = await query.limit(1);

  if (result.error) {
    throw new Error('이모티콘 이름을 확인하지 못했습니다.');
  }

  return (result.data ?? []).length > 0;
}
