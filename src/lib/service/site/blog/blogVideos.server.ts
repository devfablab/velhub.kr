import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { hasValidBlogSubscription, hasValidSeriesSubscription } from '@/lib/payments/blogDonation';
import { PAYMENT_STATUS, PAYMENT_TARGET_TYPE, PAYMENT_TYPE, SUBSCRIPTION_TYPE } from '@/lib/payments/types';
import {
  BLOG_VIDEO_BUCKET,
  BLOG_VIDEO_THUMBNAIL_FOLDER,
  type BlogVideoValue,
  getBlogVideoExtension,
  MAX_BLOG_VIDEO_FILE_SIZE,
} from '@/lib/service/site/blog/blogVideos';
import { getAuthorState } from '@/lib/session/author';
import { canManageBlogContents } from '@/lib/site/contentAccess';

type SupabaseAdminClient = ReturnType<typeof getSupabaseAdmin>;

type BlogVideoRow = {
  id: string;
  post_id: string;
  storage_path: string;
  file_name: string;
  file_size: number;
  thumbnail_image: string | null;
};

const POST_BUCKET = 'post';
const BLOG_VIDEO_PLAYBACK_EXPIRES_IN = 60 * 60 * 3;
const BLOG_VIDEO_CLOSED_MESSAGE = '블로그 구독이 종료되어 비공개된 포스팅입니다.';

export function getBlogVideoStoragePrefix(siteId: string, authUserId: string) {
  return `${siteId}/${authUserId}/`;
}

export function isBlogVideoThumbnailPath(value: string) {
  return value.startsWith(`${BLOG_VIDEO_THUMBNAIL_FOLDER}/`);
}

export function getBlogVideoThumbnailUrl(value: string | null | undefined) {
  return value ? r2Storage.from(POST_BUCKET).getPublicUrl(value).data.publicUrl : '';
}

export async function isBlogVideoAvailable(supabaseAdmin: SupabaseAdminClient, siteId: string) {
  const [siteResult, blogResult, settingResult] = await Promise.all([
    supabaseAdmin.from('rhizomes').select('site_type, owner_id').eq('id', siteId).maybeSingle(),
    supabaseAdmin.from('blogs').select('blog_type').eq('site_id', siteId).maybeSingle(),
    supabaseAdmin
      .from('subscription_settings')
      .select('is_enabled')
      .eq('target_type', PAYMENT_TARGET_TYPE.SITE)
      .eq('target_id', siteId)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SITE)
      .maybeSingle(),
  ]);

  if (siteResult.error || blogResult.error || settingResult.error) {
    throw new Error('블로그 구독 상태를 확인하지 못했습니다.');
  }

  if (
    siteResult.data?.site_type !== 'blog' ||
    !blogResult.data ||
    blogResult.data.blog_type === 'team' ||
    settingResult.data?.is_enabled !== true ||
    !siteResult.data.owner_id
  ) {
    return false;
  }

  const authorState = await getAuthorState(siteResult.data.owner_id as string);

  return authorState.isAuthor || Boolean(authorState.isSettlementError);
}

export async function closeUnavailableBlogVideoPosts(supabaseAdmin: SupabaseAdminClient, siteId: string) {
  if (await isBlogVideoAvailable(supabaseAdmin, siteId)) {
    return true;
  }

  const videoResult = await supabaseAdmin.from('blog_videos').select('post_id').eq('site_id', siteId);

  if (videoResult.error) {
    throw new Error('영상 포스팅을 확인하지 못했습니다.');
  }

  const postIds = (videoResult.data ?? []).map((video) => video.post_id as string);

  if (postIds.length > 0) {
    const closeResult = await supabaseAdmin
      .from('posts')
      .update({
        is_closed: true,
        closed_at: new Date().toISOString(),
        closed_message: BLOG_VIDEO_CLOSED_MESSAGE,
      })
      .in('id', postIds)
      .eq('is_closed', false);

    if (closeResult.error) {
      throw new Error('영상 포스팅을 비공개하지 못했습니다.');
    }
  }

  return false;
}

export async function getBlogVideoByPostId(supabaseAdmin: SupabaseAdminClient, postId: string) {
  const result = await supabaseAdmin
    .from('blog_videos')
    .select('id, post_id, storage_path, file_name, file_size, thumbnail_image')
    .eq('post_id', postId)
    .maybeSingle();

  if (result.error) {
    throw new Error('영상 정보를 불러오지 못했습니다.');
  }

  return (result.data as BlogVideoRow | null) ?? null;
}

async function isSubscriptionSeriesPost(supabaseAdmin: SupabaseAdminClient, postId: string) {
  const postResult = await supabaseAdmin.from('posts').select('series_id').eq('id', postId).maybeSingle();

  if (postResult.error) {
    throw new Error('글 정보를 확인하지 못했습니다.');
  }

  const seriesId = postResult.data?.series_id as string | null | undefined;

  if (!seriesId) {
    return false;
  }

  const [seriesResult, settingResult] = await Promise.all([
    supabaseAdmin.from('board_series').select('is_subscription').eq('id', seriesId).maybeSingle(),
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

  return seriesResult.data?.is_subscription === true && settingResult.data?.is_enabled === true;
}

async function removeBlogVideoFiles(storagePath: string | null, thumbnailImage: string | null) {
  await Promise.all([
    storagePath ? r2Storage.from(BLOG_VIDEO_BUCKET).remove([storagePath]) : null,
    thumbnailImage ? r2Storage.from(POST_BUCKET).remove([thumbnailImage]) : null,
  ]);
}

export async function saveBlogVideo({
  supabaseAdmin,
  siteId,
  postId,
  stigmaId,
  authUserId,
  video,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  postId: string;
  stigmaId: string;
  authUserId: string;
  video: BlogVideoValue | null;
}) {
  const existingVideo = await getBlogVideoByPostId(supabaseAdmin, postId);

  if (!video) {
    if (existingVideo) {
      const deleteResult = await supabaseAdmin.from('blog_videos').delete().eq('id', existingVideo.id);

      if (deleteResult.error) {
        throw new Error('영상을 삭제하지 못했습니다.');
      }

      await removeBlogVideoFiles(existingVideo.storage_path, existingVideo.thumbnail_image);
    }

    return;
  }

  if (!(await isSubscriptionSeriesPost(supabaseAdmin, postId))) {
    throw new Error('영상은 구독 연재 글에만 올릴 수 있습니다.');
  }

  if (!video.thumbnailImage) {
    throw new Error('영상 썸네일을 등록해 주세요.');
  }

  if (!isBlogVideoThumbnailPath(video.thumbnailImage)) {
    throw new Error('영상 썸네일 경로가 유효하지 않습니다.');
  }

  const isSameVideo = existingVideo?.storage_path === video.storagePath;

  if (!isSameVideo) {
    if (!(await isBlogVideoAvailable(supabaseAdmin, siteId))) {
      throw new Error('블로그 구독을 운영하는 1인 블로그만 영상을 올릴 수 있습니다.');
    }

    if (
      !video.storagePath.startsWith(getBlogVideoStoragePrefix(siteId, authUserId)) ||
      !getBlogVideoExtension(video.storagePath)
    ) {
      throw new Error('영상 파일 경로가 유효하지 않습니다.');
    }

    const metadataResult = await r2Storage.from(BLOG_VIDEO_BUCKET).getObjectMetadata(video.storagePath);
    const contentLength = metadataResult.data?.contentLength ?? 0;

    if (metadataResult.error || contentLength <= 0) {
      throw new Error('업로드한 영상을 찾을 수 없습니다. 다시 올려주세요.');
    }

    if (contentLength > MAX_BLOG_VIDEO_FILE_SIZE) {
      await removeBlogVideoFiles(video.storagePath, null);
      throw new Error('영상은 2GB 이하만 올릴 수 있습니다.');
    }

    video = { ...video, fileSize: contentLength };
  }

  const payload = {
    site_id: siteId,
    post_id: postId,
    created_by: stigmaId,
    storage_path: video.storagePath,
    file_name: video.fileName,
    file_size: isSameVideo && existingVideo ? existingVideo.file_size : video.fileSize,
    thumbnail_image: video.thumbnailImage,
    updated_at: new Date().toISOString(),
  };

  const saveResult = existingVideo
    ? await supabaseAdmin.from('blog_videos').update(payload).eq('id', existingVideo.id)
    : await supabaseAdmin.from('blog_videos').insert(payload);

  if (saveResult.error) {
    throw new Error('영상 정보를 저장하지 못했습니다.');
  }

  if (existingVideo) {
    await removeBlogVideoFiles(
      isSameVideo ? null : existingVideo.storage_path,
      existingVideo.thumbnail_image && existingVideo.thumbnail_image !== video.thumbnailImage
        ? existingVideo.thumbnail_image
        : null,
    );
  }
}

async function hasSubscriptionSeriesAccess(supabaseAdmin: SupabaseAdminClient, seriesId: string, stigmaId: string) {
  const [seriesResult, settingResult] = await Promise.all([
    supabaseAdmin.from('board_series').select('is_subscription').eq('id', seriesId).maybeSingle(),
    supabaseAdmin
      .from('subscription_settings')
      .select('is_enabled')
      .eq('target_type', PAYMENT_TARGET_TYPE.SERIES)
      .eq('target_id', seriesId)
      .eq('subscription_type', SUBSCRIPTION_TYPE.SUBSCRIPTION_SERIES)
      .maybeSingle(),
  ]);

  if (seriesResult.data?.is_subscription !== true || settingResult.data?.is_enabled !== true) {
    return false;
  }

  return hasValidSeriesSubscription({ supabaseAdmin, subscriberId: stigmaId, seriesId });
}

export async function canPlayBlogVideo({
  supabaseAdmin,
  siteId,
  post,
  stigmaId,
  sessionCase,
}: {
  supabaseAdmin: SupabaseAdminClient;
  siteId: string;
  post: { id: string; user_id: string | null; series_id: string | null; is_closed: boolean | null };
  stigmaId: string | null;
  sessionCase: string;
}) {
  if (!stigmaId) {
    return false;
  }

  if (post.user_id === stigmaId || sessionCase === 'admin' || sessionCase === 'staff') {
    return true;
  }

  const membershipResult = await supabaseAdmin
    .from('rhizome_stigmas')
    .select('role, is_approval')
    .eq('site_id', siteId)
    .eq('user_id', stigmaId)
    .maybeSingle();

  if (canManageBlogContents(membershipResult.data)) {
    return true;
  }

  const purchaseResult = await supabaseAdmin
    .from('payments')
    .select('id')
    .eq('buyer_user_id', stigmaId)
    .eq('payment_type', PAYMENT_TYPE.PURCHASE_POST)
    .eq('target_type', PAYMENT_TARGET_TYPE.POST)
    .eq('target_id', post.id)
    .eq('status', PAYMENT_STATUS.PAID)
    .limit(1);

  if (purchaseResult.error) {
    throw new Error('포스팅 구매 내역을 확인하지 못했습니다.');
  }

  if ((purchaseResult.data ?? []).length > 0) {
    return true;
  }

  if (post.is_closed === true) {
    return false;
  }

  if (await hasValidBlogSubscription({ supabaseAdmin, subscriberId: stigmaId, siteId })) {
    return true;
  }

  return post.series_id ? hasSubscriptionSeriesAccess(supabaseAdmin, post.series_id, stigmaId) : false;
}

export async function createBlogVideoPlaybackUrl(storagePath: string) {
  const result = await r2Storage.from(BLOG_VIDEO_BUCKET).createSignedUrl(storagePath, BLOG_VIDEO_PLAYBACK_EXPIRES_IN);

  if (result.error || !result.data?.signedUrl) {
    throw new Error('영상 주소를 만들지 못했습니다.');
  }

  return result.data.signedUrl;
}
