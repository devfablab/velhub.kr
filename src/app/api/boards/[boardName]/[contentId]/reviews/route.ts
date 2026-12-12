import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { hasValidSeriesSubscription } from '@/lib/payments/blogDonation';
import { PAYMENT_STATUS, PAYMENT_TARGET_TYPE, PAYMENT_TYPE, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import { canPlayBlogVideo } from '@/lib/service/site/blog/blogVideos.server';
import { findSharedCoPostByPostId, findSharedCoPostForSite } from '@/lib/service/site/blog/coPosts';
import verifySession from '@/lib/session/verifySession';
import { getLinkedProfiles } from '@/lib/users/profileLinks.server';
import { normalizeText } from '@/lib/utils';
import { hasWordingProfilerViolation } from '@/lib/wordingProfiler.server';

type RouteContext = {
  params: Promise<{
    boardName: string;
    contentId: string;
  }>;
};

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;

type ReviewTarget = {
  siteId: string;
  boardId: string;
  postId: string;
  postAuthorId: string | null;
  seriesId: string | null;
  isClosed: boolean;
  isPublished: boolean;
};

type ReviewRow = {
  id: string;
  created_at: string;
  user_id: string;
  rating: number;
  content: string;
  is_wording_blinded: boolean;
};

const MAX_REVIEW_CONTENT_LENGTH = 1000;

function isNumericSlug(value: string) {
  return /^\d+$/.test(value);
}

async function getReviewTarget(siteName: string, boardName: string, contentId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const rhizomeResult = await supabaseAdmin
    .from('rhizomes')
    .select('id, site_type')
    .eq('site_key', siteName)
    .maybeSingle();

  if (rhizomeResult.error || !rhizomeResult.data) {
    return null;
  }

  const boardResult = await supabaseAdmin
    .from('boards')
    .select('id, board_type')
    .eq('site_id', rhizomeResult.data.id)
    .eq('board_key', boardName)
    .maybeSingle();

  if (boardResult.error || !boardResult.data || boardResult.data.board_type === 'page') {
    return null;
  }

  const postColumns = 'id, site_id, board_id, user_id, series_id, is_closed, published_status';
  const postQuery = supabaseAdmin
    .from('posts')
    .select(postColumns)
    .eq('site_id', rhizomeResult.data.id)
    .eq('board_id', boardResult.data.id);

  let postResult = isNumericSlug(contentId)
    ? await postQuery.eq('slug', contentId).maybeSingle()
    : await postQuery.eq('id', contentId).maybeSingle();

  if (!postResult.error && !postResult.data && rhizomeResult.data.site_type === 'blog') {
    const sharedPostId = isNumericSlug(contentId)
      ? (await findSharedCoPostForSite(rhizomeResult.data.id, contentId))?.postId
      : (await findSharedCoPostByPostId(rhizomeResult.data.id, contentId))?.id;

    if (sharedPostId) {
      postResult = await supabaseAdmin.from('posts').select(postColumns).eq('id', sharedPostId).maybeSingle();
    }
  }

  if (postResult.error || !postResult.data) {
    return null;
  }

  return {
    siteId: postResult.data.site_id as string,
    boardId: postResult.data.board_id as string,
    postId: postResult.data.id as string,
    postAuthorId: (postResult.data.user_id as string | null) ?? null,
    seriesId: (postResult.data.series_id as string | null) ?? null,
    isClosed: postResult.data.is_closed === true,
    isPublished: postResult.data.published_status === 'published' || postResult.data.published_status === 'unknown',
  } satisfies ReviewTarget;
}

async function isReviewOperator(
  supabaseAdmin: SupabaseAdminClient,
  target: ReviewTarget,
  stigmaId: string | null,
  sessionCase: string,
) {
  if (sessionCase === 'staff' || sessionCase === 'admin') {
    return true;
  }

  if (!stigmaId) {
    return false;
  }

  const membershipResult = await supabaseAdmin
    .from('rhizome_stigmas')
    .select('id, role, is_approval')
    .eq('site_id', target.siteId)
    .eq('user_id', stigmaId)
    .maybeSingle();

  if (membershipResult.error || !membershipResult.data) {
    return false;
  }

  if (membershipResult.data.role === 'owner') {
    return true;
  }

  if (membershipResult.data.role === 'manager' && membershipResult.data.is_approval === true) {
    return true;
  }

  const communityResult = await supabaseAdmin
    .from('communities')
    .select('id')
    .eq('site_id', target.siteId)
    .maybeSingle();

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

    return row.board_id === target.boardId && (role === 'board-general-manager' || role === 'board-assistant-manager');
  });
}

async function getSubscriptionSeriesId(supabaseAdmin: SupabaseAdminClient, target: ReviewTarget) {
  if (!target.seriesId) {
    return null;
  }

  const [seriesResult, settingResult] = await Promise.all([
    supabaseAdmin
      .from('board_series')
      .select('id, is_subscription')
      .eq('id', target.seriesId)
      .eq('site_id', target.siteId)
      .maybeSingle(),
    supabaseAdmin
      .from('subscription_settings')
      .select('is_enabled')
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .eq('target_id', target.seriesId)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .maybeSingle(),
  ]);

  if (seriesResult.error || settingResult.error) {
    throw new Error('연재 정보를 확인하지 못했습니다.');
  }

  return seriesResult.data?.is_subscription === true && settingResult.data?.is_enabled === true
    ? target.seriesId
    : null;
}

async function canWriteReview(
  supabaseAdmin: SupabaseAdminClient,
  target: ReviewTarget,
  stigmaId: string,
  sessionCase: string,
) {
  const [subscriptionSeriesId, blogVideoResult, purchaseResult] = await Promise.all([
    getSubscriptionSeriesId(supabaseAdmin, target),
    supabaseAdmin.from('blog_videos').select('id').eq('post_id', target.postId).maybeSingle(),
    supabaseAdmin
      .from('payments')
      .select('id')
      .eq('buyer_user_id', stigmaId)
      .eq('payment_type', PAYMENT_TYPE.PURCHASE_POST)
      .eq('target_type', PAYMENT_TARGET_TYPE.POST)
      .eq('target_id', target.postId)
      .eq('status', PAYMENT_STATUS.PAID)
      .limit(1),
  ]);

  if (blogVideoResult.error || purchaseResult.error) {
    throw new Error('구독 정보를 확인하지 못했습니다.');
  }

  const hasBlogVideo = Boolean(blogVideoResult.data);

  if (!subscriptionSeriesId && !hasBlogVideo) {
    return false;
  }

  if ((purchaseResult.data ?? []).length > 0) {
    return true;
  }

  if (
    subscriptionSeriesId &&
    (await hasValidSeriesSubscription({ supabaseAdmin, subscriberId: stigmaId, seriesId: subscriptionSeriesId }))
  ) {
    return true;
  }

  if (hasBlogVideo) {
    return canPlayBlogVideo({
      supabaseAdmin,
      siteId: target.siteId,
      post: { id: target.postId, user_id: target.postAuthorId, series_id: target.seriesId, is_closed: target.isClosed },
      stigmaId,
      sessionCase,
    });
  }

  return false;
}

async function readTargetFromRequest(context: RouteContext, siteNameValue: unknown) {
  const { boardName, contentId } = await context.params;
  const siteName = normalizeText(siteNameValue as string | null | undefined).toLowerCase();
  const normalizedBoardName = normalizeText(boardName).toLowerCase();
  const normalizedContentId = normalizeText(contentId);

  if (!siteName || !normalizedBoardName || !normalizedContentId) {
    return null;
  }

  return getReviewTarget(siteName, normalizedBoardName, normalizedContentId);
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const requestUrl = new URL(request.url);
    const target = await readTargetFromRequest(context, requestUrl.searchParams.get('siteName'));

    if (!target) {
      return Response.json({ error: '글을 찾을 수 없습니다.' }, { status: 404 });
    }

    const session = await verifySession({ siteId: target.siteId });
    const stigmaId = session.stigmaId ?? null;

    if (!stigmaId) {
      return Response.json({ canWrite: false, canView: false, reviews: [] });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const linkedProfiles = await getLinkedProfiles(stigmaId);
    const groupIds = linkedProfiles.map((profile) => profile.stigmaId);
    const profileNameById = new Map(linkedProfiles.map((profile) => [profile.stigmaId, profile.userName]));
    const isAuthor = target.postAuthorId === stigmaId;
    const isGroupAuthor = Boolean(target.postAuthorId && groupIds.includes(target.postAuthorId));
    const isOperator = await isReviewOperator(supabaseAdmin, target, stigmaId, session.case);
    const canViewAll = isAuthor || isOperator;

    const reviewQuery = supabaseAdmin
      .from('post_reviews')
      .select('id, created_at, user_id, rating, content, is_wording_blinded')
      .eq('post_id', target.postId)
      .order('created_at', { ascending: false });
    const reviewResult = canViewAll ? await reviewQuery : await reviewQuery.in('user_id', groupIds);

    if (reviewResult.error) {
      return Response.json({ error: '리뷰를 불러오지 못했습니다.' }, { status: 500 });
    }

    const reviewRows = ((reviewResult.data ?? []) as ReviewRow[]).filter(
      (review) => !review.is_wording_blinded || groupIds.includes(review.user_id),
    );
    const hasMyReview = reviewRows.some((review) => groupIds.includes(review.user_id));
    const canWrite =
      !isGroupAuthor &&
      !isOperator &&
      !hasMyReview &&
      target.isPublished &&
      !target.isClosed &&
      (await canWriteReview(supabaseAdmin, target, stigmaId, session.case));
    return Response.json(
      {
        canWrite,
        canView: canViewAll || hasMyReview,
        reviews: reviewRows.map((review) => ({
          id: review.id,
          createdAt: review.created_at,
          rating: review.rating,
          content: review.content,
          isMine: groupIds.includes(review.user_id),
          isWordingBlinded: review.is_wording_blinded,
          profileName: groupIds.length > 1 ? (profileNameById.get(review.user_id) ?? null) : null,
        })),
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : '리뷰를 불러오지 못했습니다.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const body = (await request.json().catch(() => null)) as {
      siteName?: string;
      rating?: number;
      content?: string;
    } | null;
    const target = await readTargetFromRequest(context, body?.siteName);

    if (!target) {
      return Response.json({ error: '글을 찾을 수 없습니다.' }, { status: 404 });
    }

    const rating = Number(body?.rating);
    const content = normalizeText(body?.content);

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return Response.json({ error: '별점을 1개 이상 선택해 주세요.' }, { status: 400 });
    }

    if (!content) {
      return Response.json({ error: '리뷰 내용을 입력해 주세요.' }, { status: 400 });
    }

    if (Array.from(content).length > MAX_REVIEW_CONTENT_LENGTH) {
      return Response.json({ error: `리뷰는 ${MAX_REVIEW_CONTENT_LENGTH}자까지 쓸 수 있습니다.` }, { status: 400 });
    }

    const session = await verifySession({ siteId: target.siteId });
    const stigmaId = session.stigmaId ?? null;

    if (!session.authUserId || !stigmaId) {
      return Response.json({ error: '로그인이 필요한 서비스입니다.' }, { status: 401 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const linkedProfiles = await getLinkedProfiles(stigmaId);
    const groupIds = linkedProfiles.map((profile) => profile.stigmaId);
    const groupReviewResult = await supabaseAdmin
      .from('post_reviews')
      .select('user_id')
      .eq('post_id', target.postId)
      .in('user_id', groupIds)
      .limit(1)
      .maybeSingle();

    if (groupReviewResult.error) {
      return Response.json({ error: '리뷰 정보를 확인하지 못했습니다.' }, { status: 500 });
    }

    if (groupReviewResult.data) {
      const reviewedProfile = linkedProfiles.find((profile) => profile.stigmaId === groupReviewResult.data?.user_id);
      return Response.json(
        {
          error:
            reviewedProfile && reviewedProfile.stigmaId !== stigmaId
              ? `${reviewedProfile.userName} 프로필로 이미 리뷰를 남긴 글입니다.`
              : '이미 리뷰를 남긴 글입니다.',
        },
        { status: 409 },
      );
    }

    const isOperator = await isReviewOperator(supabaseAdmin, target, stigmaId, session.case);

    if (
      Boolean(target.postAuthorId && groupIds.includes(target.postAuthorId)) ||
      isOperator ||
      !target.isPublished ||
      target.isClosed ||
      !(await canWriteReview(supabaseAdmin, target, stigmaId, session.case))
    ) {
      return Response.json({ error: '리뷰를 쓸 수 없는 글입니다.' }, { status: 403 });
    }

    const insertResult = await supabaseAdmin.from('post_reviews').insert({
      site_id: target.siteId,
      board_id: target.boardId,
      post_id: target.postId,
      user_id: stigmaId,
      rating,
      content,
      is_wording_blinded: await hasWordingProfilerViolation(target.siteId, { content }),
    });

    if (insertResult.error) {
      if (insertResult.error.code === '23505') {
        return Response.json({ error: '이미 리뷰를 남긴 글입니다.' }, { status: 409 });
      }

      return Response.json({ error: '리뷰를 저장하지 못했습니다.' }, { status: 500 });
    }

    return Response.json({ ok: true });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : '리뷰를 저장하지 못했습니다.' },
      { status: 500 },
    );
  }
}
