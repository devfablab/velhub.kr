import { normalizePostAttachmentInputs, resolvePostAttachments } from '@/lib/attachments/postFiles.server';
import { isSoloBlog } from '@/lib/board/seriesAuthor';
import { getNextSeriesIdx } from '@/lib/board/seriesIdx';
import { CAPTCHA_REQUIRED_MESSAGE, isCaptchaPassed } from '@/lib/captcha.server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { NOTIFICATION_TYPE } from '@/lib/notifications/types';
import { isValidBlogSubscription } from '@/lib/payments/blogDonation';
import { PAYMENT_TARGET_TYPE, SUBSCRIPTION_STATUS, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import { normalizeAiUsage } from '@/lib/service/site/blog/aiUsage';
import { createBlogPostPromotion, type BlogPostPromotionInput } from '@/lib/service/site/blog/blogAds/server';
import { parsePostHashtagLabels, resolvePostHashtagIds } from '@/lib/service/site/blog/blogHashtags';
import {
  addRecommendedBlogPost,
  getBlogRecommendationContext,
} from '@/lib/service/site/blog/blogRecommendations.server';
import { normalizeBlogVideoValue } from '@/lib/service/site/blog/blogVideos';
import { saveBlogVideo } from '@/lib/service/site/blog/blogVideos.server';
import { type CoPostPartnerCandidate, createCoPostInvite, validateCoPostInvite } from '@/lib/service/site/blog/coPosts';
import {
  assertCommunityBoardWritePermission,
  assertCommunityPostWritePolicy,
} from '@/lib/service/site/community/policies';
import { refreshCommunityMemberLevel } from '@/lib/service/site/community/refreshMemberLevel';
import verifySession from '@/lib/session/verifySession';
import { scheduleAutoOgImage } from '@/lib/site/autoOgImage.server';
import { normalizeText } from '@/lib/utils';
import { hasWordingProfilerViolation } from '@/lib/wordingProfiler.server';

type RouteContext = {
  params: Promise<{
    boardName: string;
  }>;
};

type DrawType = 'first_come' | 'random' | null;

type PollOptionImageRow = {
  path: string;
  url: string;
  width: number | null;
  height: number | null;
};

type PollOptionRow = {
  id: number;
  label: string;
  image: PollOptionImageRow | null;
};

type PollRow = {
  question: string;
  creator_id: string;
  anonymity: 'anonymous' | 'named';
  endType: 'absolute' | 'relative';
  endsAt: string;
  options: PollOptionRow[];
};

type ImageRow = {
  path: string;
  width: number | null;
  height: number | null;
};

type RequestBody = {
  siteName: string | null;
  captchaPassToken?: string | null;
  action?: 'draft' | 'publish' | 'unknown' | null;
  subject?: string | null;
  summary?: string | null;
  contentHtml?: string | null;
  contentMarkdown?: string | null;
  contentSimple?: string | null;
  paidPreviewHtml?: string | null;
  paidPreviewMarkdown?: string | null;
  thumbnailImage?: string | null;
  thumbnailWidth?: number | null;
  thumbnailHeight?: number | null;
  youtubeUrl?: string | null;
  youtubeCreatedAt?: string | null;
  images?: unknown;
  poll?: unknown;
  categories?: string[] | null;
  hashtags?: string[] | null;
  blogHashtags?: unknown;
  coPostPartnerSiteId?: unknown;
  seriesKey?: string | null;
  prefixId?: string | null;
  isComment?: boolean | null;
  isSubscriptionCommentPublic?: boolean | null;
  isPin?: boolean | null;
  isRecommended?: boolean | null;
  aiUsage?: string | null;
  drawType?: 'first_come' | 'random' | null;
  drawLimit?: number | null;
  drawEndsAt?: string | null;
  publishedAt?: string | null;
  promotion?: BlogPostPromotionInput | null;
  attachments?: unknown;
  video?: unknown;
};

function normalizePublishedAt(value: unknown) {
  if (typeof value !== 'string') {
    return null;
  }

  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return null;
  }

  const date = new Date(normalizedValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  date.setSeconds(0, 0);

  return date.toISOString();
}

function isValidCategoryKey(value: string) {
  if (value.length < 2 || value.length > 16) {
    return false;
  }

  if (!/[a-z]/.test(value)) {
    return false;
  }

  if (/[^a-z0-9\-_]/.test(value)) {
    return false;
  }

  if (value.startsWith('_') || value.endsWith('_')) {
    return false;
  }

  if (value.includes('__')) {
    return false;
  }

  return true;
}

function isValidSeriesKey(value: string) {
  if (value.length < 5 || value.length > 16) {
    return false;
  }

  if (!/[a-z]/.test(value)) {
    return false;
  }

  if (/[^a-z0-9\-_]/.test(value)) {
    return false;
  }

  if (value.startsWith('_') || value.endsWith('_')) {
    return false;
  }

  if (value.includes('__')) {
    return false;
  }

  return true;
}

function normalizeDrawType(value: unknown): DrawType {
  if (value === 'first_come' || value === 'random') {
    return value;
  }

  return null;
}

function normalizeDrawLimit(value: unknown) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return null;
  }

  const limit = Math.floor(value);

  return limit > 0 ? limit : null;
}

function normalizeDrawEndsAt(value: unknown) {
  if (typeof value !== 'string') {
    return null;
  }

  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return null;
  }

  const date = new Date(normalizedValue);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  return date.toISOString();
}

function normalizeHashtags(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return Array.from(
    new Set(
      value
        .map((item) => (typeof item === 'string' ? normalizeText(item) : ''))
        .filter(Boolean)
        .map((item) => (item.startsWith('#') ? item.slice(1) : item))
        .map((item) => item.replace(/\s+/g, ' '))
        .filter(Boolean),
    ),
  );
}

function normalizeImages(value: unknown) {
  if (!Array.isArray(value)) {
    return [] as ImageRow[];
  }

  const normalizedImages: ImageRow[] = [];

  for (const item of value) {
    if (!item || typeof item !== 'object') {
      continue;
    }

    const rawItem = item as {
      path?: unknown;
      width?: unknown;
      height?: unknown;
    };

    const path = typeof rawItem.path === 'string' ? normalizeText(rawItem.path) : '';

    if (!path) {
      continue;
    }

    const width =
      typeof rawItem.width === 'number' && Number.isFinite(rawItem.width) ? Math.floor(rawItem.width) : null;
    const height =
      typeof rawItem.height === 'number' && Number.isFinite(rawItem.height) ? Math.floor(rawItem.height) : null;

    normalizedImages.push({
      path,
      width,
      height,
    });
  }

  return normalizedImages.slice(0, 9);
}

function normalizePollImage(value: unknown) {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const rawValue = value as {
    path?: unknown;
    url?: unknown;
    width?: unknown;
    height?: unknown;
  };

  const path = typeof rawValue.path === 'string' ? normalizeText(rawValue.path) : '';
  const url = typeof rawValue.url === 'string' ? normalizeText(rawValue.url) : '';

  if (!path || !url) {
    return null;
  }

  const width =
    typeof rawValue.width === 'number' && Number.isFinite(rawValue.width) ? Math.floor(rawValue.width) : null;
  const height =
    typeof rawValue.height === 'number' && Number.isFinite(rawValue.height) ? Math.floor(rawValue.height) : null;

  return {
    path,
    url,
    width,
    height,
  } satisfies PollOptionImageRow;
}

function normalizePoll(value: unknown, creatorId: string) {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const rawValue = value as {
    question?: unknown;
    anonymity?: unknown;
    endType?: unknown;
    endsAt?: unknown;
    options?: unknown;
  };

  const question = typeof rawValue.question === 'string' ? normalizeText(rawValue.question) : '';
  const anonymity = rawValue.anonymity === 'anonymous' || rawValue.anonymity === 'named' ? rawValue.anonymity : '';
  const endType = rawValue.endType === 'absolute' || rawValue.endType === 'relative' ? rawValue.endType : '';
  const endsAt = typeof rawValue.endsAt === 'string' ? normalizeText(rawValue.endsAt) : '';

  if (!question) {
    return null;
  }

  if (!anonymity) {
    return 'INVALID_ANONYMITY';
  }

  if (!endType) {
    return 'INVALID_END_TYPE';
  }

  if (!endsAt) {
    return 'INVALID_END_AT';
  }

  const endDate = new Date(endsAt);

  if (Number.isNaN(endDate.getTime())) {
    return 'INVALID_END_AT';
  }

  const minimumEndDate = new Date();
  minimumEndDate.setSeconds(0, 0);
  minimumEndDate.setMinutes(minimumEndDate.getMinutes() + 1);

  if (endDate.getTime() < minimumEndDate.getTime()) {
    return 'INVALID_END_AT';
  }

  if (!Array.isArray(rawValue.options)) {
    return null;
  }

  const normalizedOptions = rawValue.options
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const rawOption = item as {
        label?: unknown;
        image?: unknown;
        imagePath?: unknown;
        imageUrl?: unknown;
        imageWidth?: unknown;
        imageHeight?: unknown;
      };

      const label = typeof rawOption.label === 'string' ? normalizeText(rawOption.label) : '';

      if (!label) {
        return null;
      }

      const directImage = normalizePollImage(rawOption.image);

      const imagePath = typeof rawOption.imagePath === 'string' ? normalizeText(rawOption.imagePath) : '';
      const imageUrl = typeof rawOption.imageUrl === 'string' ? normalizeText(rawOption.imageUrl) : '';

      const image =
        directImage ??
        (imagePath && imageUrl
          ? {
              path: imagePath,
              url: imageUrl,
              width:
                typeof rawOption.imageWidth === 'number' && Number.isFinite(rawOption.imageWidth)
                  ? Math.floor(rawOption.imageWidth)
                  : null,
              height:
                typeof rawOption.imageHeight === 'number' && Number.isFinite(rawOption.imageHeight)
                  ? Math.floor(rawOption.imageHeight)
                  : null,
            }
          : null);

      return {
        label,
        image,
      };
    })
    .filter((item): item is { label: string; image: PollOptionImageRow | null } => Boolean(item))
    .slice(0, 4);

  if (normalizedOptions.length < 2) {
    return 'INVALID_OPTION_COUNT';
  }

  const hasAnyImage = normalizedOptions.some((option) => option.image);
  const hasMissingImage = normalizedOptions.some((option) => !option.image);

  if (hasAnyImage && hasMissingImage) {
    return 'INVALID_OPTION_IMAGE';
  }

  const options = normalizedOptions.map((option, index) => ({
    id: index + 1,
    label: option.label,
    image: option.image,
  }));

  return {
    question,
    creator_id: creatorId,
    anonymity,
    endType,
    endsAt: endDate.toISOString(),
    options,
  } satisfies PollRow;
}

function extractYoutubeId(value: string) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return '';
  }

  const patterns = [
    /(?:youtube\.com\/watch\?v=)([A-Za-z0-9_-]{11})/,
    /(?:youtu\.be\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
    /(?:youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/,
  ];

  for (const pattern of patterns) {
    const matchedValue = normalizedValue.match(pattern);

    if (matchedValue?.[1]) {
      return matchedValue[1];
    }
  }

  return '';
}

function isValidDateValue(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function buildFeedSubject(value: string) {
  const normalizedValue = normalizeText(value);

  if (!normalizedValue) {
    return '';
  }

  return normalizedValue.length > 100 ? normalizedValue.slice(0, 100) : normalizedValue;
}

async function createFavoriteBlogPostNotifications({
  supabaseAdmin,
  siteId,
  boardId,
  postId,
  authorUserId,
}: {
  supabaseAdmin: ReturnType<typeof getSupabaseAdmin>;
  siteId: string;
  boardId: string;
  postId: string;
  authorUserId: string;
}) {
  const favoritesResult = await supabaseAdmin.from('blog_favorites').select('user_id').eq('site_id', siteId);

  if (favoritesResult.error) {
    throw new Error(`즐겨찾기 사용자 조회 실패: ${favoritesResult.error.message}`);
  }

  const recipientUserIds = [
    ...new Set((favoritesResult.data ?? []).map((favorite) => normalizeText(favorite.user_id)).filter(Boolean)),
  ];

  if (recipientUserIds.length === 0) {
    return;
  }

  const notificationResult = await supabaseAdmin.from('notifications').insert(
    recipientUserIds.map((userId) => ({
      user_id: userId,
      send_user_id: authorUserId,
      send_site_id: siteId,
      send_board_id: boardId,
      send_series_id: null,
      send_post_id: postId,
      notification_type: NOTIFICATION_TYPE.FAVORITE_BLOG_NEW_POST,
      is_read: false,
    })),
  );

  if (notificationResult.error) {
    throw new Error(`즐겨찾기 새 글 알림 생성 실패: ${notificationResult.error.message}`);
  }
}

async function createCommunitySubscriptionPostNotifications({
  supabaseAdmin,
  siteId,
  boardId,
  seriesId,
  postId,
  authorUserId,
}: {
  supabaseAdmin: ReturnType<typeof getSupabaseAdmin>;
  siteId: string;
  boardId: string;
  seriesId: string | null;
  postId: string;
  authorUserId: string;
}) {
  const seriesNotificationRows = [];

  if (seriesId) {
    const seriesSubscriptionsResult = await supabaseAdmin
      .from('subscriptions')
      .select('subscriber_user_id, status, current_period_end, expired_at, past_due_started_at')
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .eq('target_id', seriesId)
      .in('status', [
        SUBSCRIPTION_STATUS.TRIALING,
        SUBSCRIPTION_STATUS.ACTIVE,
        SUBSCRIPTION_STATUS.PAST_DUE,
        SUBSCRIPTION_STATUS.CANCELED,
      ])
      .is('expired_at', null);

    if (seriesSubscriptionsResult.error) {
      throw new Error(`연재 구독자 조회 실패: ${seriesSubscriptionsResult.error.message}`);
    }

    for (const subscription of (seriesSubscriptionsResult.data ?? []).filter(isValidBlogSubscription)) {
      const userId = normalizeText(subscription.subscriber_user_id);

      if (!userId || userId === authorUserId) {
        continue;
      }

      seriesNotificationRows.push({
        user_id: userId,
        send_user_id: authorUserId,
        send_site_id: siteId,
        send_board_id: boardId,
        send_series_id: seriesId,
        send_post_id: postId,
        notification_type: NOTIFICATION_TYPE.SERIES_SUBSCRIPTION_NEW_POST,
        is_read: false,
      });
    }
  }

  const notificationRows = seriesNotificationRows;

  if (notificationRows.length === 0) {
    return;
  }

  const notificationResult = await supabaseAdmin.from('notifications').insert(notificationRows);

  if (notificationResult.error) {
    throw new Error(`커뮤니티 새 글 알림 생성 실패: ${notificationResult.error.message}`);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { boardName } = await context.params;
    const normalizedBoardName = normalizeText(boardName).toLowerCase();

    if (!normalizedBoardName) {
      return Response.json({ error: 'boardName이 유효하지 않습니다.' }, { status: 400 });
    }

    const requestBody = (await request.json()) as RequestBody;

    const requestedPublishedAt = normalizePublishedAt(requestBody.publishedAt);
    const siteName = normalizeText(requestBody.siteName).toLowerCase();
    const coPostPartnerSiteId =
      typeof requestBody.coPostPartnerSiteId === 'string' ? normalizeText(requestBody.coPostPartnerSiteId) : '';
    const action = coPostPartnerSiteId
      ? 'draft'
      : requestBody.action === 'draft'
        ? 'draft'
        : requestBody.action === 'unknown'
          ? 'unknown'
          : 'publish';
    const subject = normalizeText(requestBody.subject);
    const summary = normalizeText(requestBody.summary);
    const contentHtml = normalizeText(requestBody.contentHtml);
    const contentMarkdown = normalizeText(requestBody.contentMarkdown);
    const contentSimple = normalizeText(requestBody.contentSimple);
    const paidPreviewHtml = typeof requestBody.paidPreviewHtml === 'string' ? requestBody.paidPreviewHtml.trim() : '';
    const paidPreviewMarkdown =
      typeof requestBody.paidPreviewMarkdown === 'string' ? requestBody.paidPreviewMarkdown.trim() : '';
    const thumbnailImage = normalizeText(requestBody.thumbnailImage);
    const youtubeUrl = normalizeText(requestBody.youtubeUrl);
    const youtubeCreatedAt = normalizeText(requestBody.youtubeCreatedAt);
    const youtubeId = extractYoutubeId(youtubeUrl);
    const seriesKey = normalizeText(requestBody.seriesKey).toLowerCase();
    const prefixId = normalizeText(requestBody.prefixId);
    const hashtags = normalizeHashtags(requestBody.hashtags);
    const images = normalizeImages(requestBody.images);
    const requestedIsComment = typeof requestBody.isComment === 'boolean' ? requestBody.isComment : true;
    const isPin = requestBody.isPin === true;
    const requestedDrawType = normalizeDrawType(requestBody.drawType);
    const requestedDrawLimit = normalizeDrawLimit(requestBody.drawLimit);
    const requestedDrawEndsAt = normalizeDrawEndsAt(requestBody.drawEndsAt);
    const thumbnailWidth =
      typeof requestBody.thumbnailWidth === 'number' && Number.isFinite(requestBody.thumbnailWidth)
        ? Math.floor(requestBody.thumbnailWidth)
        : null;
    const thumbnailHeight =
      typeof requestBody.thumbnailHeight === 'number' && Number.isFinite(requestBody.thumbnailHeight)
        ? Math.floor(requestBody.thumbnailHeight)
        : null;

    const categoryKeys = Array.isArray(requestBody.categories)
      ? Array.from(
          new Set(
            requestBody.categories
              .map((value) => normalizeText(value).toLowerCase())
              .filter((value) => value && isValidCategoryKey(value)),
          ),
        )
      : [];

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (seriesKey && !isValidSeriesKey(seriesKey)) {
      return Response.json({ error: '연재 식별자가 유효하지 않습니다.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    const rhizome = await supabaseAdmin
      .from('rhizomes')
      .select('id, site_type, visibility_type, is_shutdown')
      .eq('site_key', siteName)
      .maybeSingle();

    if (rhizome.error || !rhizome.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const rhizomeData = rhizome.data;

    const session = await verifySession({
      siteId: rhizomeData.id,
    });

    if (
      !session.authUserId ||
      !session.stigmaId ||
      (session.case !== 'admin' && session.case !== 'staff' && session.case !== 'member')
    ) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    if (
      rhizomeData.site_type === 'blog' &&
      !isCaptchaPassed(normalizeText(requestBody.captchaPassToken), 'blog-post', session.authUserId)
    ) {
      return Response.json({ error: CAPTCHA_REQUIRED_MESSAGE, code: 'captcha_required' }, { status: 400 });
    }

    let coPostPartner: CoPostPartnerCandidate | null = null;

    if (coPostPartnerSiteId) {
      if (rhizomeData.site_type !== 'blog') {
        return Response.json({ error: '공동 집필은 블로그에서만 할 수 있습니다.' }, { status: 400 });
      }

      const coPostInvite = await validateCoPostInvite(rhizomeData.id, session.stigmaId, coPostPartnerSiteId);

      if (coPostInvite.error || !coPostInvite.partner) {
        return Response.json({ error: coPostInvite.error }, { status: 400 });
      }

      coPostPartner = coPostInvite.partner;
    }

    const poll = normalizePoll(requestBody.poll, session.stigmaId);

    if (poll === 'INVALID_ANONYMITY') {
      return Response.json({ error: '투표 방식을 선택해주세요.' }, { status: 400 });
    }

    if (poll === 'INVALID_END_TYPE') {
      return Response.json({ error: '투표 종료 방식을 선택해주세요.' }, { status: 400 });
    }

    if (poll === 'INVALID_END_AT') {
      return Response.json({ error: '투표 종료 시간은 최소 1분 뒤로 설정해주세요.' }, { status: 400 });
    }

    if (poll === 'INVALID_OPTION_COUNT') {
      return Response.json({ error: '투표 선택지는 2개 이상 입력해야 합니다.' }, { status: 400 });
    }

    if (poll === 'INVALID_OPTION_IMAGE') {
      return Response.json(
        { error: '썸네일 이미지 사용시 항목에 맞는 이미지는 필수 등록 사항입니다.' },
        { status: 400 },
      );
    }

    const board = await supabaseAdmin
      .from('boards')
      .select('id, board_key, board_type, site_id, post_type, is_series_required')
      .eq('site_id', rhizomeData.id)
      .eq('board_key', normalizedBoardName)
      .maybeSingle();

    if (board.error || !board.data) {
      return Response.json({ error: '게시판을 찾을 수 없습니다.' }, { status: 404 });
    }

    if (board.data.board_type === 'page') {
      return Response.json({ error: '페이지 게시판에는 글을 작성할 수 없습니다.' }, { status: 403 });
    }

    const attachmentInputs = normalizePostAttachmentInputs(requestBody.attachments);

    if (attachmentInputs.length > 0 && !['basic', 'blog'].includes(board.data.board_type)) {
      return Response.json({ error: '일반 게시판과 블로그 글에만 파일을 첨부할 수 있습니다.' }, { status: 400 });
    }

    const attachments = await resolvePostAttachments({
      attachments: attachmentInputs,
      siteId: rhizomeData.id,
      userId: session.authUserId,
    });

    let resolvedDrawType: DrawType = null;
    let resolvedDrawLimit: number | null = null;
    let resolvedDrawEndsAt: string | null = null;

    if (requestedDrawType) {
      if (rhizomeData.site_type !== 'community' || board.data.board_type === 'page') {
        return Response.json({ error: '커뮤니티 게시판에서만 추첨 이벤트를 설정할 수 있습니다.' }, { status: 400 });
      }

      if (!requestedDrawLimit) {
        return Response.json({ error: '당첨 인원수를 입력해주세요.' }, { status: 400 });
      }

      resolvedDrawType = requestedDrawType;
      resolvedDrawLimit = requestedDrawLimit;

      if (requestedDrawType === 'random') {
        if (!requestedDrawEndsAt) {
          return Response.json({ error: '추첨 마감 일시를 입력해주세요.' }, { status: 400 });
        }

        if (new Date(requestedDrawEndsAt).getTime() <= Date.now()) {
          return Response.json({ error: '추첨 마감 일시는 현재보다 이후로 설정해주세요.' }, { status: 400 });
        }

        resolvedDrawEndsAt = requestedDrawEndsAt;
      }
    }

    let resolvedIsComment = requestedIsComment;

    if (rhizomeData.site_type === 'blog') {
      const blog = await supabaseAdmin
        .from('blogs')
        .select('comment_provider')
        .eq('site_id', rhizomeData.id)
        .maybeSingle();

      if (blog.error || !blog.data) {
        return Response.json({ error: '댓글 설정을 확인하지 못했습니다.' }, { status: 500 });
      }

      resolvedIsComment = blog.data.comment_provider === 'none' ? false : requestedIsComment;
    }

    let categoryIds: string[] = [];

    if (categoryKeys.length > 0) {
      const categoryResult = await supabaseAdmin
        .from('board_categories')
        .select('id, category_key')
        .eq('site_id', rhizomeData.id)
        .eq('board_id', board.data.id)
        .in('category_key', categoryKeys);

      if (categoryResult.error) {
        return Response.json({ error: '카테고리 정보를 확인하지 못했습니다.' }, { status: 500 });
      }

      if ((categoryResult.data ?? []).length !== categoryKeys.length) {
        return Response.json({ error: '일부 카테고리를 찾을 수 없습니다.' }, { status: 404 });
      }

      const categoryMap = new Map(
        (categoryResult.data ?? []).map((category) => [category.category_key as string, category.id as string]),
      );

      categoryIds = categoryKeys.map((categoryKey) => categoryMap.get(categoryKey) as string);
    }

    if (rhizomeData.site_type === 'community' && board.data.board_type === 'youtube' && (seriesKey || prefixId)) {
      return Response.json({ error: '유튜브 게시판에서는 연재와 말머리를 사용할 수 없습니다.' }, { status: 400 });
    }

    let seriesId: string | null = null;
    let isSubscriptionSeries = false;

    if (seriesKey) {
      if (board.data.post_type !== 'series' && board.data.post_type !== 'both') {
        return Response.json({ error: '연재형 게시판에서만 연재를 선택할 수 있습니다.' }, { status: 400 });
      }

      const seriesResult = await supabaseAdmin
        .from('board_series')
        .select('id, is_completed, is_subscription, user_id')
        .eq('site_id', rhizomeData.id)
        .eq('board_id', board.data.id)
        .eq('series_key', seriesKey)
        .maybeSingle();

      if (seriesResult.error || !seriesResult.data) {
        return Response.json({ error: '연재를 찾을 수 없습니다.' }, { status: 404 });
      }

      if (seriesResult.data.is_completed) {
        return Response.json({ error: '완결된 연재는 선택할 수 없습니다.' }, { status: 400 });
      }

      const soloBlog = await isSoloBlog({
        supabaseAdmin,
        siteId: rhizomeData.id,
        siteType: rhizomeData.site_type,
      });

      if (!seriesResult.data.user_id && !soloBlog) {
        return Response.json({ error: '연재 담당 작가가 지정되지 않아 글을 작성할 수 없습니다.' }, { status: 400 });
      }

      if (seriesResult.data.user_id && seriesResult.data.user_id !== session.stigmaId) {
        return Response.json({ error: '해당 연재를 선택할 권한이 없습니다.' }, { status: 403 });
      }

      seriesId = seriesResult.data.id;
      isSubscriptionSeries = seriesResult.data.is_subscription === true;
    }

    if (
      !seriesId &&
      board.data.is_series_required === true &&
      (board.data.post_type === 'series' || board.data.post_type === 'both') &&
      board.data.board_type !== 'youtube'
    ) {
      const boardSeriesCount = await supabaseAdmin
        .from('board_series')
        .select('id', { count: 'exact', head: true })
        .eq('site_id', rhizomeData.id)
        .eq('board_id', board.data.id);

      if (boardSeriesCount.error) {
        return Response.json({ error: '연재 목록을 확인하지 못했습니다.' }, { status: 500 });
      }

      if (boardSeriesCount.count) {
        return Response.json({ error: '연재를 선택해주세요.' }, { status: 400 });
      }
    }

    let resolvedPrefixId: string | null = null;

    if (prefixId) {
      if (board.data.post_type !== 'prefix') {
        return Response.json({ error: '말머리형 게시판에서만 말머리를 선택할 수 있습니다.' }, { status: 400 });
      }

      const prefixResult = await supabaseAdmin
        .from('board_prefixes')
        .select('id')
        .eq('site_id', rhizomeData.id)
        .eq('board_id', board.data.id)
        .eq('id', prefixId)
        .maybeSingle();

      if (prefixResult.error || !prefixResult.data) {
        return Response.json({ error: '말머리를 찾을 수 없습니다.' }, { status: 404 });
      }

      resolvedPrefixId = prefixResult.data.id;
    }

    let finalSubject = subject;
    let finalSummary = summary || null;
    let finalContentHtml = contentHtml || null;
    let finalContentMarkdown = contentMarkdown || null;
    let finalContentSimple = contentSimple || null;
    let finalThumbnailImage = thumbnailImage || null;
    let finalThumbnailWidth = thumbnailWidth;
    let finalThumbnailHeight = thumbnailHeight;
    let finalYoutubeUrl = youtubeUrl || null;
    let finalYoutubeId = youtubeId || null;
    let finalYoutubeCreatedAt = youtubeCreatedAt || null;
    let finalImages = images.length > 0 ? images : null;
    const finalPoll = poll && typeof poll === 'object' ? poll : null;

    if (board.data.board_type === 'basic') {
      finalSummary = null;
      finalContentSimple = null;
      finalYoutubeUrl = null;
      finalYoutubeId = null;
      finalYoutubeCreatedAt = null;
      finalImages = null;

      if (action === 'publish') {
        if (!finalSubject) {
          return Response.json({ error: '제목을 입력해주세요.' }, { status: 400 });
        }

        if (!finalContentHtml || !finalContentMarkdown) {
          return Response.json({ error: '내용을 입력해주세요.' }, { status: 400 });
        }
      }
    }

    if (board.data.board_type === 'gallery') {
      finalYoutubeUrl = null;
      finalYoutubeId = null;
      finalYoutubeCreatedAt = null;
      finalContentSimple = null;

      if (action === 'publish') {
        if (!finalSubject) {
          return Response.json({ error: '제목을 입력해주세요.' }, { status: 400 });
        }

        if (!finalContentHtml || !finalContentMarkdown) {
          return Response.json({ error: '내용을 입력해주세요.' }, { status: 400 });
        }

        if (!finalImages || finalImages.length < 2) {
          return Response.json({ error: '갤러리 이미지를 두 개 이상 등록해주세요.' }, { status: 400 });
        }
      }
    }

    if (board.data.board_type === 'youtube') {
      finalContentHtml = null;
      finalContentMarkdown = null;
      finalContentSimple = null;
      finalImages = null;

      if (action === 'publish') {
        if (!finalSubject) {
          return Response.json({ error: '제목을 입력해주세요.' }, { status: 400 });
        }

        if (!finalSummary) {
          return Response.json({ error: '간단 설명을 입력해주세요.' }, { status: 400 });
        }

        if (!finalYoutubeUrl) {
          return Response.json({ error: '유튜브 영상 주소를 입력해주세요.' }, { status: 400 });
        }

        if (!finalYoutubeId) {
          return Response.json({ error: '유튜브 영상 주소가 올바르지 않습니다.' }, { status: 400 });
        }

        if (!finalYoutubeCreatedAt || !isValidDateValue(finalYoutubeCreatedAt)) {
          return Response.json({ error: '유튜브 업로드 날짜가 올바르지 않습니다.' }, { status: 400 });
        }
      }
    }

    if (board.data.board_type === 'feed') {
      finalSummary = null;
      finalThumbnailImage = null;
      finalThumbnailWidth = null;
      finalThumbnailHeight = null;
      finalContentHtml = null;
      finalContentMarkdown = null;
      finalYoutubeUrl = null;
      finalYoutubeId = null;
      finalYoutubeCreatedAt = null;
      finalSubject = buildFeedSubject(finalContentSimple ?? '');

      if (action === 'publish') {
        if (!finalContentSimple) {
          return Response.json({ error: '내용을 입력해주세요.' }, { status: 400 });
        }

        if (!finalSubject) {
          return Response.json({ error: '내용을 입력해주세요.' }, { status: 400 });
        }
      }
    }

    const finalPreviewHtml =
      isSubscriptionSeries && (board.data.board_type === 'basic' || board.data.board_type === 'gallery')
        ? paidPreviewHtml || null
        : null;
    const finalPreviewMarkdown =
      isSubscriptionSeries && (board.data.board_type === 'basic' || board.data.board_type === 'gallery')
        ? paidPreviewMarkdown || null
        : null;

    if (action === 'unknown' && !requestedPublishedAt) {
      return Response.json({ error: '예약 출간 시간을 입력해주세요.' }, { status: 400 });
    }

    if (action === 'unknown' && requestedPublishedAt && new Date(requestedPublishedAt).getTime() <= Date.now()) {
      return Response.json({ error: '예약 출간 시간은 현재 시각 이후로 설정해주세요.' }, { status: 400 });
    }

    const lastPost = await supabaseAdmin
      .from('posts')
      .select('idx')
      .eq('board_id', board.data.id)
      .order('idx', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastPost.error) {
      return Response.json({ error: '글 작성에 실패했습니다.' }, { status: 500 });
    }

    const nextIdx = typeof lastPost.data?.idx === 'number' ? Number(lastPost.data.idx) + 1 : 1;
    const nowIsoString = new Date().toISOString();
    const isWordingBlinded =
      rhizomeData.site_type === 'community'
        ? await hasWordingProfilerViolation(rhizomeData.id, {
            subject: finalSubject,
            summary: finalSummary,
            contentHtml: finalContentHtml,
            contentMarkdown: finalContentMarkdown,
            contentSimple: finalContentSimple,
            previewHtml: finalPreviewHtml,
            previewMarkdown: finalPreviewMarkdown,
            pollQuestion: finalPoll?.question,
            ...Object.fromEntries(
              (finalPoll?.options ?? []).map((option, index) => [`pollOption${index}`, option.label]),
            ),
          })
        : false;
    const publishedAt = action === 'publish' ? nowIsoString : action === 'unknown' ? requestedPublishedAt : null;
    const seriesIdx =
      seriesId && action === 'publish'
        ? await getNextSeriesIdx({
            siteId: rhizomeData.id,
            boardId: board.data.id,
            seriesId,
          })
        : null;

    await assertCommunityBoardWritePermission({
      siteId: rhizomeData.id,
      boardId: board.data.id,
      stigmaId: session.stigmaId,
      sessionCase: session.case,
    });

    await assertCommunityPostWritePolicy({
      siteId: rhizomeData.id,
      stigmaId: session.stigmaId,
      sessionCase: session.case,
    });

    let hashtagIds: string[] = [];

    if (rhizomeData.site_type === 'blog' && !coPostPartner) {
      const parsedHashtags = parsePostHashtagLabels(requestBody.blogHashtags);

      if (parsedHashtags.error) {
        return Response.json({ error: parsedHashtags.error }, { status: 400 });
      }

      hashtagIds = await resolvePostHashtagIds(rhizomeData.id, parsedHashtags.labels, session.stigmaId);
    }

    const insertPost = await supabaseAdmin
      .from('posts')
      .insert({
        subject: finalSubject || null,
        summary: finalSummary,
        content_html: finalContentHtml,
        content_markdown: finalContentMarkdown,
        content_simple: finalContentSimple,
        preview_html: finalPreviewHtml,
        preview_markdown: finalPreviewMarkdown,
        thumbnail_image: finalThumbnailImage,
        thumbnail_width: finalThumbnailWidth,
        thumbnail_height: finalThumbnailHeight,
        youtube_url: finalYoutubeUrl,
        youtube_id: finalYoutubeId,
        youtube_created_at: finalYoutubeCreatedAt,
        images: finalImages,
        poll: finalPoll,
        hashtags,
        hashtag_ids: hashtagIds,
        idx: nextIdx,
        user_id: session.stigmaId,
        site_id: rhizomeData.id,
        board_id: board.data.id,
        is_closed: false,
        categories: categoryIds,
        series_id: seriesId,
        series_idx: seriesIdx,
        prefix_id: resolvedPrefixId,
        published_status: action === 'draft' ? 'draft' : action === 'unknown' ? 'unknown' : 'published',
        published_at: publishedAt,
        is_comment: resolvedIsComment,
        is_subscription_comment_public: requestBody.isSubscriptionCommentPublic === true,
        post_count: 1,
        is_pin: isPin,
        draw_type: resolvedDrawType,
        draw_limit: resolvedDrawLimit,
        draw_ends_at: resolvedDrawEndsAt,
        is_wording_blinded: isWordingBlinded,
        ai_usage: rhizomeData.site_type === 'blog' ? normalizeAiUsage(requestBody.aiUsage) : null,
      })
      .select('id, slug')
      .maybeSingle();

    if (insertPost.error || !insertPost.data) {
      return Response.json({ error: '글 작성에 실패했습니다.' }, { status: 500 });
    }
    const postId = insertPost.data.id;

    if (attachments.length > 0) {
      const attachmentResult = await supabaseAdmin.from('post_attachments').insert(
        attachments.map((attachment, index) => ({
          content_type: attachment.contentType,
          file_name: attachment.fileName,
          file_size: attachment.fileSize,
          post_id: postId,
          sort_order: index,
          storage_path: attachment.storagePath,
        })),
      );

      if (attachmentResult.error) {
        await supabaseAdmin.from('posts').delete().eq('id', postId);
        return Response.json({ error: '첨부 파일을 저장하지 못했습니다.' }, { status: 500 });
      }
    }

    const video = normalizeBlogVideoValue(requestBody.video);

    if (video) {
      if (rhizomeData.site_type !== 'blog' || board.data.board_type !== 'blog' || coPostPartnerSiteId) {
        await supabaseAdmin.from('posts').delete().eq('id', postId);
        return Response.json({ error: '영상은 블로그 글에만 올릴 수 있습니다.' }, { status: 400 });
      }

      try {
        await saveBlogVideo({
          supabaseAdmin,
          siteId: rhizomeData.id,
          postId,
          stigmaId: session.stigmaId,
          authUserId: session.authUserId,
          video,
        });
      } catch (videoError) {
        await supabaseAdmin.from('posts').delete().eq('id', postId);
        throw videoError;
      }
    }

    if (rhizomeData.site_type === 'blog' && requestBody.promotion?.type && requestBody.promotion.type !== 'none') {
      try {
        await createBlogPostPromotion({
          siteName,
          postId: String(insertPost.data.id),
          seriesId,
          input: requestBody.promotion,
        });
      } catch (promotionError) {
        await supabaseAdmin.from('posts').delete().eq('id', insertPost.data.id);
        throw promotionError;
      }
    }

    if (coPostPartner && session.stigmaId) {
      try {
        await createCoPostInvite({
          postId: String(insertPost.data.id),
          inviterSiteId: rhizomeData.id,
          inviterId: session.stigmaId,
          partner: coPostPartner,
        });
      } catch (coPostError) {
        await supabaseAdmin.from('posts').delete().eq('id', insertPost.data.id);
        throw coPostError;
      }
    }

    if (rhizomeData.site_type === 'blog' && requestBody.isRecommended === true && !coPostPartner) {
      try {
        const recommendationContext = await getBlogRecommendationContext(siteName);
        await addRecommendedBlogPost(recommendationContext, String(insertPost.data.id));
      } catch (recommendationError) {
        await supabaseAdmin.from('posts').delete().eq('id', insertPost.data.id);
        throw recommendationError;
      }
    }

    if (action === 'publish' || action === 'unknown') {
      const stigmaId = session.stigmaId;

      if (stigmaId) {
        const rhizomeStigmaResult = await supabaseAdmin
          .from('rhizome_stigmas')
          .select('id, post_count')
          .eq('site_id', rhizomeData.id)
          .eq('user_id', stigmaId)
          .maybeSingle();

        if (rhizomeStigmaResult.error) {
          console.error(rhizomeStigmaResult.error);
        }

        if (rhizomeStigmaResult.data) {
          const rhizomeStigmaUpdateResult = await supabaseAdmin
            .from('rhizome_stigmas')
            .update({
              post_count: Number(rhizomeStigmaResult.data.post_count ?? 0) + 1,
            })
            .eq('id', rhizomeStigmaResult.data.id);

          if (rhizomeStigmaUpdateResult.error) {
            console.error(rhizomeStigmaUpdateResult.error);
          } else if (rhizomeData.site_type === 'community') {
            await refreshCommunityMemberLevel({
              supabaseAdmin,
              siteId: rhizomeData.id,
              membershipId: rhizomeStigmaResult.data.id,
            });
          }
        }
      }
    }

    if (action === 'publish' && rhizomeData.site_type === 'blog') {
      await createFavoriteBlogPostNotifications({
        supabaseAdmin,
        siteId: rhizomeData.id,
        boardId: board.data.id,
        postId: insertPost.data.id,
        authorUserId: session.stigmaId,
      });
    }

    if (action === 'publish' && !isWordingBlinded && rhizomeData.site_type === 'community') {
      await createCommunitySubscriptionPostNotifications({
        supabaseAdmin,
        siteId: rhizomeData.id,
        boardId: board.data.id,
        seriesId,
        postId: insertPost.data.id,
        authorUserId: session.stigmaId,
      });
    }

    const postCountResult = await supabaseAdmin
      .from('posts')
      .select('*', { count: 'exact', head: true })
      .eq('site_id', rhizomeData.id);

    if (postCountResult.error) {
      return Response.json({ error: '통계 정보를 불러오지 못했습니다.' }, { status: 500 });
    }

    const siteResult = await supabaseAdmin
      .from('rhizomes')
      .update({ post_count: postCountResult.count })
      .eq('id', rhizomeData.id)
      .maybeSingle();

    if (siteResult.error) {
      return Response.json({ error: '사이트 정보를 불러오지 못했습니다.' }, { status: 404 });
    }

    if (seriesId && action === 'publish') {
      await supabaseAdmin
        .from('board_series')
        .update({
          last_published_at: nowIsoString,
        })
        .eq('id', seriesId);
    }

    if (rhizomeData.site_type === 'blog' && action !== 'draft') {
      scheduleAutoOgImage({ type: 'post', postId: insertPost.data.id });
    }

    return Response.json({
      ok: true,
      slug: String(insertPost.data.slug),
      contentId: insertPost.data.id,
      publishedStatus: action === 'draft' ? 'draft' : action === 'unknown' ? 'unknown' : 'published',
    });
  } catch (unknownError) {
    if (unknownError instanceof Error) {
      return Response.json({ error: unknownError.message || '글 작성에 실패했습니다.' }, { status: 500 });
    }

    return Response.json({ error: '글 작성에 실패했습니다.' }, { status: 500 });
  }
}
