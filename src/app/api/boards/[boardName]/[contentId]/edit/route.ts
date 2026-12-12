import { normalizePostAttachmentInputs, resolvePostAttachments } from '@/lib/attachments/postFiles.server';
import { isSoloBlog } from '@/lib/board/seriesAuthor';
import { getNextSeriesIdx, reorderSeriesIdx } from '@/lib/board/seriesIdx';
import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { NOTIFICATION_TYPE } from '@/lib/notifications/types';
import { isValidBlogSubscription } from '@/lib/payments/blogDonation';
import { PAYMENT_TARGET_TYPE, SUBSCRIPTION_STATUS, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import { normalizeAiUsage } from '@/lib/service/site/blog/aiUsage';
import { parsePostHashtagLabels, resolvePostHashtagIds } from '@/lib/service/site/blog/blogHashtags';
import {
  addRecommendedBlogPost,
  getBlogRecommendationContext,
  removeRecommendedBlogPost,
} from '@/lib/service/site/blog/blogRecommendations.server';
import { normalizeBlogVideoValue } from '@/lib/service/site/blog/blogVideos';
import { saveBlogVideo } from '@/lib/service/site/blog/blogVideos.server';
import { CO_POST_DIRECT_CHANGE_ERROR, isPostInCoPost } from '@/lib/service/site/blog/coPosts';
import {
  canManageCommunityBoardContents,
  getCommunityManagerAccess,
} from '@/lib/service/site/community/communityManager/utils';
import verifySession from '@/lib/session/verifySession';
import { scheduleAutoOgImage } from '@/lib/site/autoOgImage.server';
import { canManageBlogContents } from '@/lib/site/contentAccess';
import { normalizeText } from '@/lib/utils';
import { getWordingProfilerViolationFields, WORDING_PROFILER_POST_EDIT_ERROR } from '@/lib/wordingProfiler.server';

type RouteContext = {
  params: Promise<{
    boardName: string;
    contentId: string;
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
  action?: 'draft' | 'publish' | 'update' | 'unknown' | null;
  publishedAt?: string | null;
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
  seriesKey?: string | null;
  prefixId?: string | null;
  isComment?: boolean | null;
  isSubscriptionCommentPublic?: boolean | null;
  isRecommended?: boolean | null;
  aiUsage?: string | null;
  isPin?: boolean | null;
  drawType?: 'first_come' | 'random' | null;
  drawLimit?: number | null;
  drawEndsAt?: string | null;
  attachments?: unknown;
  video?: unknown;
};

type SubscriptionNotificationRow = {
  user_id: string;
  send_user_id: string;
  send_site_id: string;
  send_board_id: string;
  send_series_id: string | null;
  send_post_id: string;
  notification_type: typeof NOTIFICATION_TYPE.SERIES_SUBSCRIPTION_NEW_POST;
  is_read: boolean;
};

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
  const notificationRows: SubscriptionNotificationRow[] = [];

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

    const recipientUserIds = [
      ...new Set(
        (seriesSubscriptionsResult.data ?? [])
          .filter(isValidBlogSubscription)
          .map((subscription) => normalizeText(subscription.subscriber_user_id))
          .filter((userId) => userId && userId !== authorUserId),
      ),
    ];

    notificationRows.push(
      ...recipientUserIds.map((userId) => ({
        user_id: userId,
        send_user_id: authorUserId,
        send_site_id: siteId,
        send_board_id: boardId,
        send_series_id: seriesId,
        send_post_id: postId,
        notification_type: NOTIFICATION_TYPE.SERIES_SUBSCRIPTION_NEW_POST,
        is_read: false,
      })),
    );
  }

  if (notificationRows.length === 0) return;

  const notificationResult = await supabaseAdmin.from('notifications').insert(notificationRows);

  if (notificationResult.error) {
    throw new Error(`커뮤니티 새 글 알림 생성 실패: ${notificationResult.error.message}`);
  }
}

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

function isNumericSlug(value: string) {
  return /^\d+$/.test(value);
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

function getEditorImagePaths(value: string | null | undefined) {
  if (!value) {
    return new Set<string>();
  }

  const matches = value.matchAll(/(?:src|href)=["']([^"']+)["']/gi);
  const paths = new Set<string>();

  for (const match of matches) {
    const source = match[1];

    try {
      const imageUrl = new URL(source);
      const pathname = imageUrl.pathname;
      const path = imageUrl.hostname === 'posts.dist.velhub.xyz' ? decodeURIComponent(pathname.replace(/^\//, '')) : '';

      if (path.startsWith('editor/')) {
        paths.add(path);
      }
    } catch {
      // 에디터 본문에 포함된 외부 URL과 상대 URL은 저장소 정리 대상이 아니다.
    }
  }

  return paths;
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
  const rawOptions = Array.isArray(rawValue.options) ? rawValue.options : [];

  const hasPollValue =
    Boolean(question) ||
    Boolean(anonymity) ||
    Boolean(endType) ||
    Boolean(endsAt) ||
    rawOptions.some((item) => {
      if (!item || typeof item !== 'object') {
        return false;
      }

      const rawOption = item as {
        label?: unknown;
        image?: unknown;
        imagePath?: unknown;
        imageUrl?: unknown;
      };

      const label = typeof rawOption.label === 'string' ? normalizeText(rawOption.label) : '';
      const imagePath = typeof rawOption.imagePath === 'string' ? normalizeText(rawOption.imagePath) : '';
      const imageUrl = typeof rawOption.imageUrl === 'string' ? normalizeText(rawOption.imageUrl) : '';

      return Boolean(label || rawOption.image || imagePath || imageUrl);
    });

  if (!hasPollValue) {
    return null;
  }

  if (!question) {
    return 'INVALID_QUESTION';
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
    return 'INVALID_OPTION_COUNT';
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

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { boardName, contentId } = await context.params;
    const normalizedBoardName = normalizeText(boardName).toLowerCase();
    const normalizedContentId = normalizeText(contentId);

    if (!normalizedBoardName) {
      return Response.json({ error: 'boardName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (!normalizedContentId) {
      return Response.json({ error: 'contentId가 유효하지 않습니다.' }, { status: 400 });
    }

    const requestBody = (await request.json()) as RequestBody;

    const siteName = normalizeText(requestBody.siteName).toLowerCase();
    let action: 'draft' | 'publish' | 'update' | 'unknown' =
      requestBody.action === 'draft' ||
      requestBody.action === 'publish' ||
      requestBody.action === 'update' ||
      requestBody.action === 'unknown'
        ? requestBody.action
        : 'update';
    const requestedPublishedAt = normalizePublishedAt(requestBody.publishedAt);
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
    const requestedIsComment = requestBody.isComment;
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

    const rhizome = await supabaseAdmin.from('rhizomes').select('id, site_type').eq('site_key', siteName).maybeSingle();

    if (rhizome.error || !rhizome.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const rhizomeData = rhizome.data;

    if (rhizomeData.site_type === 'blog') {
      action = 'update';
    }

    const session = await verifySession({
      siteId: rhizomeData.id,
    });

    if (!session.authUserId || !session.stigmaId) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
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
      return Response.json({ error: '페이지 게시판에는 이 API를 사용할 수 없습니다.' }, { status: 400 });
    }

    const postQuery = supabaseAdmin
      .from('posts')
      .select(
        'id, slug, user_id, board_id, site_id, is_closed, series_id, series_idx, prefix_id, published_status, published_at, poll, is_comment, is_subscription_comment_public, is_recommended, draw_type, content_html, content_markdown, preview_html, preview_markdown, thumbnail_image',
      )
      .eq('site_id', rhizomeData.id)
      .eq('board_id', board.data.id);

    const currentPost = isNumericSlug(normalizedContentId)
      ? await postQuery.eq('slug', normalizedContentId).maybeSingle()
      : await postQuery.eq('id', normalizedContentId).maybeSingle();

    if (currentPost.error || !currentPost.data) {
      return Response.json({ error: '글을 찾을 수 없습니다.' }, { status: 404 });
    }
    const currentPostId = currentPost.data.id;

    if (await isPostInCoPost(currentPostId)) {
      return Response.json({ error: CO_POST_DIRECT_CHANGE_ERROR }, { status: 403 });
    }

    const isStaff = session.case === 'staff' || session.case === 'admin';
    const isAuthor = currentPost.data.user_id === session.stigmaId;
    let canManageContent = isStaff || session.case === 'admin';

    if (rhizomeData.site_type === 'community' && !canManageContent) {
      try {
        const access = await getCommunityManagerAccess(siteName, { requireManagerControlPermission: false });
        canManageContent = canManageCommunityBoardContents(access.actor, board.data.id);
      } catch {
        canManageContent = false;
      }
    }

    if (rhizomeData.site_type === 'blog' && !canManageContent) {
      const membershipResult = await supabaseAdmin
        .from('rhizome_stigmas')
        .select('role, is_approval')
        .eq('site_id', rhizomeData.id)
        .eq('user_id', session.stigmaId)
        .maybeSingle();

      canManageContent = canManageBlogContents(membershipResult.data);
    }

    if (!canManageContent && !isAuthor) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    const shouldUpdateAttachments = requestBody.attachments !== undefined;
    const attachmentInputs = shouldUpdateAttachments ? normalizePostAttachmentInputs(requestBody.attachments) : [];

    if (shouldUpdateAttachments && !['basic', 'blog'].includes(board.data.board_type)) {
      return Response.json({ error: '일반 게시판과 블로그 글에만 파일을 첨부할 수 있습니다.' }, { status: 400 });
    }

    const existingAttachmentsResult = shouldUpdateAttachments
      ? await supabaseAdmin
          .from('post_attachments')
          .select('id, storage_path, file_name, file_size, content_type, sort_order')
          .eq('post_id', currentPostId)
          .order('sort_order')
      : { data: [], error: null };

    if (existingAttachmentsResult.error) {
      return Response.json({ error: '첨부 파일을 불러오지 못했습니다.' }, { status: 500 });
    }

    const existingAttachmentByPath = new Map(
      (existingAttachmentsResult.data ?? []).map((attachment) => [attachment.storage_path, attachment]),
    );
    const newAttachmentInputs = attachmentInputs.filter(
      (attachment) => !existingAttachmentByPath.has(attachment.storagePath),
    );
    const resolvedNewAttachments = await resolvePostAttachments({
      attachments: newAttachmentInputs,
      siteId: rhizomeData.id,
      userId: session.authUserId,
    });
    const resolvedNewAttachmentByPath = new Map(
      resolvedNewAttachments.map((attachment) => [attachment.storagePath, attachment]),
    );
    const resolvedAttachments = attachmentInputs.map((attachment) => {
      const existingAttachment = existingAttachmentByPath.get(attachment.storagePath);

      if (existingAttachment) {
        return {
          contentType: existingAttachment.content_type,
          fileName: existingAttachment.file_name,
          fileSize: existingAttachment.file_size,
          storagePath: existingAttachment.storage_path,
        };
      }

      return resolvedNewAttachmentByPath.get(attachment.storagePath) as (typeof resolvedNewAttachments)[number];
    });

    const totalAttachmentFileSize = resolvedAttachments.reduce((total, attachment) => total + attachment.fileSize, 0);

    if (totalAttachmentFileSize > 10 * 1024 * 1024) {
      return Response.json({ error: '첨부 파일의 전체 용량은 10MB 이하만 가능합니다.' }, { status: 400 });
    }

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

      const existingDraws = await supabaseAdmin
        .from('post_draws')
        .select('id')
        .eq('post_id', currentPost.data.id)
        .limit(1);

      if (existingDraws.error) {
        return Response.json({ error: '추첨 정보를 확인하지 못했습니다.' }, { status: 500 });
      }

      if ((existingDraws.data ?? []).length > 0) {
        return Response.json({ error: '당첨자가 확정된 추첨 이벤트는 수정할 수 없습니다.' }, { status: 400 });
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
    } else if (currentPost.data.draw_type) {
      const existingDraws = await supabaseAdmin
        .from('post_draws')
        .select('id')
        .eq('post_id', currentPost.data.id)
        .limit(1);

      if (existingDraws.error) {
        return Response.json({ error: '추첨 정보를 확인하지 못했습니다.' }, { status: 500 });
      }

      if ((existingDraws.data ?? []).length > 0) {
        return Response.json({ error: '당첨자가 확정된 추첨 이벤트는 해제할 수 없습니다.' }, { status: 400 });
      }
    }

    let resolvedIsComment =
      typeof requestedIsComment === 'boolean' ? requestedIsComment : Boolean(currentPost.data.is_comment);

    if (rhizomeData.site_type === 'blog') {
      const blog = await supabaseAdmin
        .from('blogs')
        .select('comment_provider')
        .eq('site_id', rhizomeData.id)
        .maybeSingle();

      if (blog.error || !blog.data) {
        return Response.json({ error: '댓글 설정을 확인하지 못했습니다.' }, { status: 500 });
      }

      resolvedIsComment = blog.data.comment_provider === 'none' ? false : resolvedIsComment;
    }

    const poll = normalizePoll(requestBody.poll, session.stigmaId);

    if (poll === 'INVALID_QUESTION') {
      return Response.json({ error: '투표 질문을 입력해주세요.' }, { status: 400 });
    }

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

    let seriesId: string | null = currentPost.data.series_id ?? null;
    let isSubscriptionSeries = false;
    let currentSeriesIsSubscription: boolean | null = null;

    if (currentPost.data.series_id) {
      const currentSeriesResult = await supabaseAdmin
        .from('board_series')
        .select('is_subscription')
        .eq('id', currentPost.data.series_id)
        .maybeSingle();

      if (currentSeriesResult.error || !currentSeriesResult.data) {
        return Response.json({ error: '기존 연재 정보를 확인하지 못했습니다.' }, { status: 500 });
      }

      currentSeriesIsSubscription = currentSeriesResult.data.is_subscription === true;
    }

    if (board.data.post_type === 'series' || board.data.post_type === 'both') {
      if (seriesKey) {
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

        if (
          currentSeriesIsSubscription !== null &&
          currentSeriesIsSubscription !== (seriesResult.data.is_subscription === true)
        ) {
          return Response.json({ error: '구독 연재와 일반 연재 사이에서는 변경할 수 없습니다.' }, { status: 400 });
        }

        seriesId = seriesResult.data.id;
        isSubscriptionSeries = seriesResult.data.is_subscription === true;
      } else {
        if (currentSeriesIsSubscription !== null) {
          return Response.json(
            { error: '연재가 연결된 글은 같은 유형의 다른 연재로만 변경할 수 있습니다.' },
            { status: 400 },
          );
        }
        seriesId = null;
      }
    } else {
      seriesId = null;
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

    let resolvedPrefixId: string | null = currentPost.data.prefix_id ?? null;

    if (board.data.post_type === 'prefix') {
      if (prefixId) {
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
      } else {
        resolvedPrefixId = null;
      }
    } else {
      resolvedPrefixId = null;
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

      if (action !== 'draft') {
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

      if (action !== 'draft') {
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

      if (action !== 'draft') {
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

      if (action !== 'draft') {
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
    const wordingViolationFields =
      rhizomeData.site_type === 'community'
        ? await getWordingProfilerViolationFields(rhizomeData.id, {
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
        : [];

    if (wordingViolationFields.length > 0) {
      return Response.json(
        { code: 'WORDING_PROFILER_VIOLATION', error: WORDING_PROFILER_POST_EDIT_ERROR, fields: wordingViolationFields },
        { status: 400 },
      );
    }

    const nowIsoString = new Date().toISOString();
    const nextPublishedStatus =
      action === 'draft'
        ? 'draft'
        : action === 'unknown'
          ? 'unknown'
          : action === 'publish'
            ? 'published'
            : currentPost.data.published_status;
    const isBlogRecommendationTarget = rhizomeData.site_type === 'blog' && board.data.board_key === 'b';
    const hasRecommendationChange = isBlogRecommendationTarget && typeof requestBody.isRecommended === 'boolean';
    const shouldRecommendPost =
      hasRecommendationChange && requestBody.isRecommended === true && nextPublishedStatus === 'published';
    const shouldRemoveRecommendation =
      hasRecommendationChange && currentPost.data.is_recommended === true && !shouldRecommendPost;
    const shouldAddRecommendation =
      hasRecommendationChange && currentPost.data.is_recommended !== true && shouldRecommendPost;
    const recommendationContext =
      shouldRemoveRecommendation || shouldAddRecommendation ? await getBlogRecommendationContext(siteName) : null;
    const shouldRemoveRecommendationBeforeUpdate = shouldRemoveRecommendation && nextPublishedStatus !== 'published';

    if (shouldRemoveRecommendationBeforeUpdate && recommendationContext) {
      await removeRecommendedBlogPost(recommendationContext, String(currentPost.data.id));
    }

    const previousSeriesId = currentPost.data.series_id ?? null;
    const shouldKeepCurrentSeriesIdx =
      currentPost.data.is_closed === false &&
      currentPost.data.published_status === 'published' &&
      nextPublishedStatus === 'published' &&
      previousSeriesId === seriesId &&
      typeof currentPost.data.series_idx === 'number';
    const nextSeriesIdx =
      seriesId && nextPublishedStatus === 'published'
        ? shouldKeepCurrentSeriesIdx
          ? currentPost.data.series_idx
          : await getNextSeriesIdx({
              siteId: rhizomeData.id,
              boardId: board.data.id,
              seriesId,
            })
        : null;

    const updatePayload: {
      idx?: number;
      subject: string | null;
      summary: string | null;
      content_html: string | null;
      content_markdown: string | null;
      content_simple: string | null;
      preview_html: string | null;
      preview_markdown: string | null;
      thumbnail_image: string | null;
      thumbnail_width: number | null;
      thumbnail_height: number | null;
      youtube_url: string | null;
      youtube_id: string | null;
      youtube_created_at: string | null;
      images: ImageRow[] | null;
      poll: PollRow | null;
      hashtags: string[];
      hashtag_ids?: string[];
      categories: string[];
      series_id: string | null;
      series_idx: number | null;
      prefix_id: string | null;
      published_status: 'draft' | 'published' | 'unknown';
      published_at?: string | null;
      edited_at?: string | null;
      is_comment: boolean;
      is_subscription_comment_public: boolean;
      is_pin: boolean;
      draw_type: DrawType;
      draw_limit: number | null;
      draw_ends_at: string | null;
      is_wording_blinded: boolean;
      ai_usage?: string | null;
    } = {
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
      categories: categoryIds,
      series_id: seriesId,
      series_idx: nextSeriesIdx,
      prefix_id: resolvedPrefixId,
      published_status: nextPublishedStatus,
      is_comment: resolvedIsComment,
      is_subscription_comment_public:
        typeof requestBody.isSubscriptionCommentPublic === 'boolean'
          ? requestBody.isSubscriptionCommentPublic
          : currentPost.data.is_subscription_comment_public === true,
      is_pin: isPin,
      draw_type: resolvedDrawType,
      draw_limit: resolvedDrawLimit,
      draw_ends_at: resolvedDrawEndsAt,
      is_wording_blinded: false,
    };

    if (rhizomeData.site_type === 'blog' && requestBody.aiUsage !== undefined) {
      updatePayload.ai_usage = normalizeAiUsage(requestBody.aiUsage);
    }

    if (rhizomeData.site_type === 'blog' && requestBody.blogHashtags !== undefined) {
      const parsedHashtags = parsePostHashtagLabels(requestBody.blogHashtags);

      if (parsedHashtags.error) {
        return Response.json({ error: parsedHashtags.error }, { status: 400 });
      }

      updatePayload.hashtag_ids = await resolvePostHashtagIds(rhizomeData.id, parsedHashtags.labels, session.stigmaId);
    }

    if (action === 'unknown') {
      updatePayload.published_at = requestedPublishedAt;
      updatePayload.edited_at = null;
    }

    if (nextPublishedStatus === 'published' && currentPost.data.published_status !== 'published') {
      const latestPost = await supabaseAdmin
        .from('posts')
        .select('idx')
        .eq('site_id', rhizomeData.id)
        .order('idx', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestPost.error) {
        return Response.json({ error: '글 순서를 갱신하지 못했습니다.' }, { status: 500 });
      }

      const latestIdx = typeof latestPost.data?.idx === 'number' ? latestPost.data.idx : 0;

      updatePayload.idx = latestIdx + 1;
      updatePayload.published_at = nowIsoString;
      updatePayload.edited_at = null;
    }

    if (currentPost.data.published_status === 'draft' && nextPublishedStatus === 'published') {
      const latestPost = await supabaseAdmin
        .from('posts')
        .select('idx')
        .eq('site_id', rhizomeData.id)
        .order('idx', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (latestPost.error) {
        return Response.json({ error: '글 순서를 갱신하지 못했습니다.' }, { status: 500 });
      }

      const latestIdx = typeof latestPost.data?.idx === 'number' ? latestPost.data.idx : 0;

      updatePayload.idx = latestIdx + 1;
      updatePayload.published_at = nowIsoString;
      updatePayload.edited_at = null;
    }

    if (
      action === 'update' &&
      (rhizomeData.site_type === 'blog' || currentPost.data.published_status === 'published')
    ) {
      updatePayload.edited_at = nowIsoString;
    }

    const updatePost = await supabaseAdmin
      .from('posts')
      .update(updatePayload)
      .eq('id', currentPost.data.id)
      .select('id, slug, published_status')
      .maybeSingle();

    if (updatePost.error || !updatePost.data) {
      return Response.json({ error: '글 수정에 실패했습니다.' }, { status: 500 });
    }

    if (requestBody.video !== undefined && board.data.board_type === 'blog') {
      await saveBlogVideo({
        supabaseAdmin,
        siteId: rhizomeData.id,
        postId: currentPostId,
        stigmaId: session.stigmaId,
        authUserId: session.authUserId,
        video: normalizeBlogVideoValue(requestBody.video),
      });
    }

    if (shouldUpdateAttachments) {
      const nextAttachmentPaths = new Set(resolvedAttachments.map((attachment) => attachment.storagePath));
      const removedAttachments = (existingAttachmentsResult.data ?? []).filter(
        (attachment) => !nextAttachmentPaths.has(attachment.storage_path),
      );
      const newAttachments = resolvedAttachments.filter(
        (attachment) => !existingAttachmentByPath.has(attachment.storagePath),
      );

      if (removedAttachments.length > 0) {
        const deleteAttachmentRows = await supabaseAdmin
          .from('post_attachments')
          .delete()
          .in(
            'id',
            removedAttachments.map((attachment) => attachment.id),
          );

        if (deleteAttachmentRows.error) {
          return Response.json({ error: '첨부 파일을 삭제하지 못했습니다.' }, { status: 500 });
        }
      }

      if (newAttachments.length > 0) {
        const insertAttachments = await supabaseAdmin.from('post_attachments').insert(
          newAttachments.map((attachment) => ({
            content_type: attachment.contentType,
            file_name: attachment.fileName,
            file_size: attachment.fileSize,
            post_id: currentPostId,
            sort_order: attachmentInputs.findIndex((item) => item.storagePath === attachment.storagePath),
            storage_path: attachment.storagePath,
          })),
        );

        if (insertAttachments.error) {
          return Response.json({ error: '첨부 파일을 저장하지 못했습니다.' }, { status: 500 });
        }
      }

      const reorderAttachmentResults = await Promise.all(
        resolvedAttachments.map((attachment, sortOrder) =>
          supabaseAdmin
            .from('post_attachments')
            .update({ sort_order: sortOrder })
            .eq('post_id', currentPostId)
            .eq('storage_path', attachment.storagePath),
        ),
      );

      if (reorderAttachmentResults.some((result) => result.error)) {
        return Response.json({ error: '첨부 파일 순서를 저장하지 못했습니다.' }, { status: 500 });
      }

      if (removedAttachments.length > 0) {
        const removeResult = await r2Storage
          .from('post')
          .remove(removedAttachments.map((attachment) => attachment.storage_path));

        if (removeResult.error) {
          console.error('[boards/edit] attachment cleanup failed', removeResult.error);
        }
      }
    }

    if (shouldAddRecommendation && recommendationContext) {
      await addRecommendedBlogPost(recommendationContext, String(updatePost.data.id));
    }

    if (shouldRemoveRecommendation && !shouldRemoveRecommendationBeforeUpdate && recommendationContext) {
      await removeRecommendedBlogPost(recommendationContext, String(updatePost.data.id));
    }

    const previousEditorImagePaths = new Set([
      ...getEditorImagePaths(currentPost.data.content_html),
      ...getEditorImagePaths(currentPost.data.content_markdown),
      ...getEditorImagePaths(currentPost.data.preview_html),
      ...getEditorImagePaths(currentPost.data.preview_markdown),
    ]);
    const nextEditorImagePaths = new Set([
      ...getEditorImagePaths(finalContentHtml),
      ...getEditorImagePaths(finalContentMarkdown),
      ...getEditorImagePaths(finalPreviewHtml),
      ...getEditorImagePaths(finalPreviewMarkdown),
    ]);
    const removedEditorImagePaths = [...previousEditorImagePaths].filter((path) => !nextEditorImagePaths.has(path));

    if (removedEditorImagePaths.length > 0) {
      const removeResult = await r2Storage.from('post').remove(removedEditorImagePaths);

      if (removeResult.error) {
        console.error('[boards/edit] editor image cleanup failed', removeResult.error);
      }
    }

    if (currentPost.data.thumbnail_image && currentPost.data.thumbnail_image !== finalThumbnailImage) {
      const removeResult = await r2Storage.from('og-image').remove([currentPost.data.thumbnail_image]);
      if (removeResult.error) console.error('[boards/edit] thumbnail cleanup failed', removeResult.error);
    }

    if (
      action === 'publish' &&
      rhizomeData.site_type === 'community' &&
      currentPost.data.published_status !== 'published'
    ) {
      await createCommunitySubscriptionPostNotifications({
        supabaseAdmin,
        siteId: rhizomeData.id,
        boardId: board.data.id,
        seriesId,
        postId: updatePost.data.id,
        authorUserId: currentPost.data.user_id,
      });
    }

    const postCountResult = await supabaseAdmin
      .from('posts')
      .select('*', { count: 'exact', head: true })
      .eq('site_id', rhizomeData.id)
      .eq('is_closed', false);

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

    if (
      previousSeriesId &&
      currentPost.data.published_status === 'published' &&
      (previousSeriesId !== seriesId || nextPublishedStatus !== 'published')
    ) {
      await reorderSeriesIdx({
        siteId: rhizomeData.id,
        boardId: board.data.id,
        seriesId: previousSeriesId,
      });
    }

    if (seriesId && nextPublishedStatus === 'published') {
      await reorderSeriesIdx({
        siteId: rhizomeData.id,
        boardId: board.data.id,
        seriesId,
      });

      await supabaseAdmin
        .from('board_series')
        .update({
          last_published_at: nowIsoString,
        })
        .eq('id', seriesId);
    }

    if (action === 'unknown' && !requestedPublishedAt) {
      return Response.json({ error: '예약 출간 시간을 입력해주세요.' }, { status: 400 });
    }

    if (action === 'unknown' && requestedPublishedAt && new Date(requestedPublishedAt).getTime() <= Date.now()) {
      return Response.json({ error: '예약 출간 시간은 현재 시각 이후로 설정해주세요.' }, { status: 400 });
    }

    if (rhizomeData.site_type === 'blog' && updatePost.data.published_status !== 'draft') {
      scheduleAutoOgImage({ type: 'post', postId: updatePost.data.id });
    }

    return Response.json({
      ok: true,
      slug: String(updatePost.data.slug),
      contentId: updatePost.data.id,
      publishedStatus: updatePost.data.published_status,
    });
  } catch (unknownError) {
    if (unknownError instanceof Error) {
      return Response.json({ error: unknownError.message || '글 수정에 실패했습니다.' }, { status: 500 });
    }

    return Response.json({ error: '글 수정에 실패했습니다.' }, { status: 500 });
  }
}
