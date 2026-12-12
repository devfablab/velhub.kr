import { getSupabaseAdmin } from '@/lib/clients/supabase';
import {
  hasValidBlogSubscription,
  hasValidSeriesSubscription,
  isValidBlogSubscription,
} from '@/lib/payments/blogDonation';
import { PAYMENT_STATUS, PAYMENT_TARGET_TYPE, PAYMENT_TYPE, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import { canPlayBlogVideo } from '@/lib/service/site/blog/blogVideos.server';
import { normalizeText } from '@/lib/utils';

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;

async function getPostForSite(supabaseAdmin: SupabaseAdminClient, postId: string, siteId: string, boardId: string) {
  const postResult = await supabaseAdmin
    .from('posts')
    .select('series_id, user_id')
    .eq('id', postId)
    .eq('site_id', siteId)
    .eq('board_id', boardId)
    .maybeSingle();

  if (postResult.error || postResult.data) {
    return postResult;
  }

  const coPostResult = await supabaseAdmin
    .from('co_posts')
    .select('partner_series_id')
    .eq('post_id', postId)
    .eq('partner_site_id', siteId)
    .eq('status', 'active')
    .maybeSingle();

  if (coPostResult.error || !coPostResult.data) {
    return { data: null, error: coPostResult.error };
  }

  const sharedPostResult = await supabaseAdmin.from('posts').select('user_id').eq('id', postId).maybeSingle();

  if (sharedPostResult.error || !sharedPostResult.data) {
    return { data: null, error: sharedPostResult.error };
  }

  return {
    data: { series_id: coPostResult.data.partner_series_id as string | null, user_id: sharedPostResult.data.user_id },
    error: null,
  };
}

/**
 * 구독 연재글은 블로그 또는 해당 연재의 현재 구독자, 영구소장자만 댓글을 볼 수 있다.
 * 작성자와 관리자는 내용 관리·모더레이션을 위해 예외로 접근한다.
 */
export async function canAccessSubscriptionSeriesComments({
  supabaseAdmin,
  siteId,
  boardId,
  postId,
  stigmaId,
  isPrivileged = false,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  boardId: string;
  postId: string;
  stigmaId: string | null;
  isPrivileged?: boolean;
}) {
  const postResult = await getPostForSite(supabaseAdmin, postId, siteId, boardId);

  if (postResult.error || !postResult.data) {
    throw new Error('글 정보를 확인하지 못했습니다.');
  }

  const seriesId = postResult.data.series_id as string | null;
  const blogVideoResult = await supabaseAdmin.from('blog_videos').select('id').eq('post_id', postId).maybeSingle();

  if (blogVideoResult.error) {
    throw new Error('영상 정보를 확인하지 못했습니다.');
  }

  if (blogVideoResult.data) {
    if (isPrivileged || (stigmaId && stigmaId === postResult.data.user_id)) {
      return true;
    }

    return canPlayBlogVideo({
      supabaseAdmin,
      siteId,
      post: { id: postId, user_id: postResult.data.user_id as string | null, series_id: seriesId, is_closed: false },
      stigmaId,
      sessionCase: 'member',
    });
  }

  if (!seriesId) {
    return true;
  }

  const seriesResult = await supabaseAdmin
    .from('board_series')
    .select('id, is_subscription')
    .eq('id', seriesId)
    .eq('site_id', siteId)
    .eq('board_id', boardId)
    .maybeSingle();

  if (seriesResult.error) {
    throw new Error('연재 정보를 확인하지 못했습니다.');
  }

  if (seriesResult.data?.is_subscription !== true) {
    return true;
  }

  const settingResult = await supabaseAdmin
    .from('subscription_settings')
    .select('is_enabled')
    .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
    .eq('target_id', seriesId)
    .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
    .maybeSingle();

  if (settingResult.error) {
    throw new Error('연재 구독 설정을 확인하지 못했습니다.');
  }

  if (settingResult.data?.is_enabled !== true) {
    return true;
  }

  if (isPrivileged || (stigmaId && stigmaId === postResult.data.user_id)) {
    return true;
  }

  if (!stigmaId) {
    return false;
  }

  const [hasBlogSubscription, hasSeriesSubscription, purchaseResult] = await Promise.all([
    hasValidBlogSubscription({
      supabaseAdmin,
      subscriberId: stigmaId,
      siteId,
    }),
    hasValidSeriesSubscription({
      supabaseAdmin,
      subscriberId: stigmaId,
      seriesId,
    }),
    supabaseAdmin
      .from('payments')
      .select('id')
      .eq('buyer_user_id', stigmaId)
      .eq('payment_type', PAYMENT_TYPE.PURCHASE_POST)
      .eq('target_type', PAYMENT_TARGET_TYPE.POST)
      .eq('target_id', postId)
      .eq('status', PAYMENT_STATUS.PAID)
      .limit(1),
  ]);

  if (purchaseResult.error) {
    throw new Error('구독 또는 구매 내역을 확인하지 못했습니다.');
  }

  return hasBlogSubscription || hasSeriesSubscription || (purchaseResult.data ?? []).length > 0;
}

export async function getSubscriptionCommentAccess(params: Parameters<typeof canAccessSubscriptionSeriesComments>[0]) {
  if (await canAccessSubscriptionSeriesComments(params)) {
    return { canView: true, canWrite: true };
  }

  const postResult = await params.supabaseAdmin
    .from('posts')
    .select('is_subscription_comment_public')
    .eq('id', params.postId)
    .maybeSingle();

  if (postResult.error) {
    throw new Error('글 정보를 확인하지 못했습니다.');
  }

  return { canView: postResult.data?.is_subscription_comment_public === true, canWrite: false };
}

async function getImageSubscriptionSeriesId({
  supabaseAdmin,
  siteId,
  boardId,
  postId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  boardId: string;
  postId: string;
}) {
  const postResult = await getPostForSite(supabaseAdmin, postId, siteId, boardId);

  if (postResult.error || !postResult.data) {
    throw new Error('글 정보를 확인하지 못했습니다.');
  }

  const seriesId = postResult.data.series_id as string | null;

  if (!seriesId) {
    return null;
  }

  const [seriesResult, settingResult] = await Promise.all([
    supabaseAdmin
      .from('board_series')
      .select('id, is_subscription')
      .eq('id', seriesId)
      .eq('site_id', siteId)
      .eq('board_id', boardId)
      .maybeSingle(),
    supabaseAdmin
      .from('subscription_settings')
      .select('is_enabled')
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .eq('target_id', seriesId)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .maybeSingle(),
  ]);

  if (seriesResult.error || settingResult.error) {
    throw new Error('연재 구독 설정을 확인하지 못했습니다.');
  }

  if (seriesResult.data?.is_subscription !== true || settingResult.data?.is_enabled !== true) {
    return null;
  }

  return seriesId;
}

async function hasSeriesSubscriptionOrPurchase({
  supabaseAdmin,
  seriesId,
  postId,
  stigmaId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  seriesId: string;
  postId: string;
  stigmaId: string;
}) {
  const [hasSeriesSubscription, purchaseResult] = await Promise.all([
    hasValidSeriesSubscription({ supabaseAdmin, subscriberId: stigmaId, seriesId }),
    supabaseAdmin
      .from('payments')
      .select('id')
      .eq('buyer_user_id', stigmaId)
      .eq('payment_type', PAYMENT_TYPE.PURCHASE_POST)
      .eq('target_type', PAYMENT_TARGET_TYPE.POST)
      .eq('target_id', postId)
      .eq('status', PAYMENT_STATUS.PAID)
      .limit(1),
  ]);

  if (purchaseResult.error) {
    throw new Error('구독 또는 구매 내역을 확인하지 못했습니다.');
  }

  return hasSeriesSubscription || (purchaseResult.data ?? []).length > 0;
}

async function isSiteOperator({
  supabaseAdmin,
  siteId,
  boardId,
  stigmaId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  boardId: string | null;
  stigmaId: string;
}) {
  const [siteResult, membershipResult] = await Promise.all([
    supabaseAdmin.from('rhizomes').select('owner_id').eq('id', siteId).maybeSingle(),
    supabaseAdmin
      .from('rhizome_stigmas')
      .select('id, role')
      .eq('site_id', siteId)
      .eq('user_id', stigmaId)
      .maybeSingle(),
  ]);

  if (siteResult.error || membershipResult.error) {
    throw new Error('운영 권한을 확인하지 못했습니다.');
  }

  if (siteResult.data?.owner_id === stigmaId) {
    return true;
  }

  const role = membershipResult.data?.role;

  if (role === 'owner' || role === 'manager') {
    return true;
  }

  if (!boardId || !membershipResult.data) {
    return false;
  }

  const communityResult = await supabaseAdmin.from('communities').select('id').eq('site_id', siteId).maybeSingle();

  if (communityResult.error || !communityResult.data?.id) {
    return false;
  }

  const manageRoleResult = await supabaseAdmin
    .from('community_manage_role')
    .select('role, board_id')
    .eq('community_id', communityResult.data.id)
    .eq('manager_id', membershipResult.data.id);

  if (manageRoleResult.error) {
    throw new Error('운영 권한을 확인하지 못했습니다.');
  }

  return (manageRoleResult.data ?? []).some(
    (row) =>
      row.role === 'community-manager' ||
      row.role === 'board-manager' ||
      (row.board_id === boardId && (row.role === 'board-general-manager' || row.role === 'board-assistant-manager')),
  );
}

async function getSingleAuthorBlog(supabaseAdmin: SupabaseAdminClient, siteId: string) {
  const [siteResult, blogResult] = await Promise.all([
    supabaseAdmin.from('rhizomes').select('site_type').eq('id', siteId).maybeSingle(),
    supabaseAdmin.from('blogs').select('blog_type, comment_provider').eq('site_id', siteId).maybeSingle(),
  ]);

  if (siteResult.error || blogResult.error) {
    throw new Error('사이트 정보를 확인하지 못했습니다.');
  }

  return {
    isBlog: siteResult.data?.site_type === 'blog',
    isTeamBlog: blogResult.data?.blog_type === 'team',
    commentProvider: (blogResult.data?.comment_provider as string | null) ?? null,
  };
}

export async function canUploadPostCommentImage({
  supabaseAdmin,
  siteId,
  boardId,
  postId,
  stigmaId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  boardId: string;
  postId: string;
  stigmaId: string | null;
}) {
  if (!stigmaId) {
    return false;
  }

  const site = await getSingleAuthorBlog(supabaseAdmin, siteId);

  if (site.isBlog && !site.isTeamBlog) {
    if (site.commentProvider !== 'velhub') {
      return false;
    }

    if (await isSiteOperator({ supabaseAdmin, siteId, boardId, stigmaId })) {
      return true;
    }

    return hasValidBlogSubscription({ supabaseAdmin, subscriberId: stigmaId, siteId });
  }

  const seriesId = await getImageSubscriptionSeriesId({ supabaseAdmin, siteId, boardId, postId });

  if (!seriesId) {
    return false;
  }

  if (await isSiteOperator({ supabaseAdmin, siteId, boardId, stigmaId })) {
    return true;
  }

  return hasSeriesSubscriptionOrPurchase({ supabaseAdmin, seriesId, postId, stigmaId });
}

export async function canUploadBlogCommunityCommentImage({
  supabaseAdmin,
  siteId,
  stigmaId,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  stigmaId: string | null;
}) {
  if (!stigmaId) {
    return false;
  }

  const site = await getSingleAuthorBlog(supabaseAdmin, siteId);

  if (!site.isBlog || site.isTeamBlog) {
    return false;
  }

  if (await isSiteOperator({ supabaseAdmin, siteId, boardId: null, stigmaId })) {
    return true;
  }

  return hasValidBlogSubscription({ supabaseAdmin, subscriberId: stigmaId, siteId });
}

export async function getCommentAccess(siteId: string, boardId: string, stigmaId: string | null, sessionCase: string) {
  if (sessionCase === 'staff' || sessionCase === 'admin') {
    return true;
  }

  const normalizedStigmaId = normalizeText(stigmaId);

  if (!normalizedStigmaId) {
    return false;
  }

  const supabaseAdmin = getSupabaseAdmin();

  const membershipResult = await supabaseAdmin
    .from('rhizome_stigmas')
    .select('id, role')
    .eq('site_id', siteId)
    .eq('user_id', normalizedStigmaId)
    .maybeSingle();

  if (membershipResult.error || !membershipResult.data) {
    return false;
  }

  if (membershipResult.data.role === 'owner') {
    return true;
  }

  const communityResult = await supabaseAdmin.from('communities').select('id').eq('site_id', siteId).maybeSingle();

  if (communityResult.error || !communityResult.data?.id) {
    return false;
  }

  const manageRoleResult = await supabaseAdmin
    .from('community_manage_role')
    .select('role, board_id')
    .eq('community_id', communityResult.data.id)
    .eq('manager_id', membershipResult.data.id);

  if (manageRoleResult.error) {
    return false;
  }

  return (manageRoleResult.data ?? []).some((row) => {
    const role = normalizeText(row.role);

    if (role === 'community-manager' || role === 'board-manager') {
      return true;
    }

    if (row.board_id === boardId && (role === 'board-general-manager' || role === 'board-assistant-manager')) {
      return true;
    }

    return false;
  });
}

export async function getLockedSubscriptionPostIds({
  supabaseAdmin,
  postIds,
  stigmaId,
  sessionCase,
}: {
  supabaseAdmin: SupabaseAdminClient;
  postIds: string[];
  stigmaId: string | null;
  sessionCase: string;
}) {
  const lockedPostIds = new Set<string>();

  if (!postIds.length || sessionCase === 'staff' || sessionCase === 'admin') {
    return lockedPostIds;
  }

  const postsResult = await supabaseAdmin
    .from('posts')
    .select('id, site_id, board_id, series_id, user_id')
    .in('id', postIds)
    .not('series_id', 'is', null);

  if (postsResult.error) {
    throw new Error('글 정보를 확인하지 못했습니다.');
  }

  const seriesPosts = (postsResult.data ?? []).filter((post) => !stigmaId || post.user_id !== stigmaId);
  const seriesIds = Array.from(new Set(seriesPosts.map((post) => post.series_id as string)));

  if (!seriesIds.length) {
    return lockedPostIds;
  }

  const [seriesResult, settingResult] = await Promise.all([
    supabaseAdmin.from('board_series').select('id').in('id', seriesIds).eq('is_subscription', true),
    supabaseAdmin
      .from('subscription_settings')
      .select('target_id')
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .eq('is_enabled', true)
      .in('target_id', seriesIds),
  ]);

  if (seriesResult.error || settingResult.error) {
    throw new Error('연재 구독 설정을 확인하지 못했습니다.');
  }

  const enabledSeriesIds = new Set((settingResult.data ?? []).map((setting) => setting.target_id as string));
  const lockedSeriesIds = new Set(
    (seriesResult.data ?? []).map((series) => series.id as string).filter((id) => enabledSeriesIds.has(id)),
  );
  const candidatePosts = seriesPosts.filter((post) => lockedSeriesIds.has(post.series_id as string));

  if (!candidatePosts.length) {
    return lockedPostIds;
  }

  if (!stigmaId) {
    candidatePosts.forEach((post) => lockedPostIds.add(post.id as string));
    return lockedPostIds;
  }

  const [subscriptionResult, purchaseResult] = await Promise.all([
    supabaseAdmin
      .from('subscriptions')
      .select('target_id, status, current_period_end, expired_at, past_due_started_at, created_at')
      .eq('subscriber_user_id', stigmaId)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .in('target_id', Array.from(lockedSeriesIds))
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('payments')
      .select('target_id')
      .eq('buyer_user_id', stigmaId)
      .eq('payment_type', PAYMENT_TYPE.PURCHASE_POST)
      .eq('target_type', PAYMENT_TARGET_TYPE.POST)
      .eq('status', PAYMENT_STATUS.PAID)
      .in(
        'target_id',
        candidatePosts.map((post) => post.id as string),
      ),
  ]);

  if (subscriptionResult.error || purchaseResult.error) {
    throw new Error('구독 상태를 확인하지 못했습니다.');
  }

  const latestSubscriptionBySeriesId = new Map<string, (typeof subscriptionResult.data)[number]>();
  for (const subscription of subscriptionResult.data ?? []) {
    if (!latestSubscriptionBySeriesId.has(subscription.target_id as string)) {
      latestSubscriptionBySeriesId.set(subscription.target_id as string, subscription);
    }
  }
  const purchasedPostIds = new Set((purchaseResult.data ?? []).map((payment) => payment.target_id as string));
  const managerAccessByBoard = new Map<string, Promise<boolean>>();

  for (const post of candidatePosts) {
    const postId = post.id as string;

    if (purchasedPostIds.has(postId)) continue;
    if (isValidBlogSubscription(latestSubscriptionBySeriesId.get(post.series_id as string))) continue;

    const boardKey = `${post.site_id}:${post.board_id}`;
    if (!managerAccessByBoard.has(boardKey)) {
      managerAccessByBoard.set(
        boardKey,
        getCommentAccess(post.site_id as string, post.board_id as string, stigmaId, sessionCase),
      );
    }

    if (await managerAccessByBoard.get(boardKey)) continue;

    lockedPostIds.add(postId);
  }

  return lockedPostIds;
}
