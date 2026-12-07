import { r2Storage } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { getBlogSubscriptionBadges } from '@/lib/payments/blogDonation';
import { canUploadBlogCommunityCommentImage } from '@/lib/payments/postCommentAccess';
import {
  BLOG_COMMUNITY_COMMENT_IMAGE_BUCKET,
  getCommentImageUrl,
  readCommentRequest,
  removeCommentImage,
  type UploadedCommentImage,
  uploadCommentImage,
} from '@/lib/service/commentImage.server';
import { getCommentEmoticonData } from '@/lib/service/emoticon.server';
import { assertBlogCommunityUse, getBlogCommunityContext } from '@/lib/service/site/blog/blogCommunity/access';
import { registerBlogCommunityFirstComeDraw } from '@/lib/service/site/blog/blogCommunity/draw';
import { isNumericContentSlug } from '@/lib/utils';
import { normalizeText } from '@/lib/utils';
import { hasWordingProfilerViolation } from '@/lib/wordingProfiler.server';

type RouteContext = { params: Promise<{ siteName: string; postId: string }> };

function displayName(value: string | null | undefined) {
  try {
    return normalizeText(value ? decrypt(value) : '') || '알 수 없음';
  } catch {
    return '알 수 없음';
  }
}

function getErrorStatus(message: string) {
  if (/구독자만|사용하지 않고|개인 블로그|이미지를 올릴 수 없습니다/.test(message)) return 403;
  if (/로그인 후/.test(message)) return 401;
  if (/1MB 미만|이미지만 올릴 수 있습니다/.test(message)) return 400;
  return 500;
}

function getAvatarUrl(value: string | null | undefined) {
  const avatar = normalizeText(value);

  if (!avatar) return '';
  if (avatar.startsWith('https://') || avatar.startsWith('http://')) return avatar;

  return r2Storage.from('avatar').getPublicUrl(avatar).data.publicUrl ?? '';
}

async function assertPost(siteId: string, contentId: string) {
  const slug = contentId.trim();
  if (!isNumericContentSlug(slug)) throw new Error('글을 찾을 수 없습니다.');
  const result = await getSupabaseAdmin()
    .from('blog_community_posts')
    .select('id, draw_type, draw_limit')
    .eq('slug', slug)
    .eq('site_id', siteId)
    .eq('is_deleted', false)
    .maybeSingle();
  if (result.error || !result.data) throw new Error('글을 찾을 수 없습니다.');
  return result.data;
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { siteName, postId } = await context.params;
    const feature = await getBlogCommunityContext(siteName);
    if (!feature) return Response.json({ error: '블로그를 찾을 수 없습니다.' }, { status: 404 });
    assertBlogCommunityUse(feature);
    const post = await getSupabaseAdmin()
      .from('blog_community_posts')
      .select('id, user_id')
      .eq('site_id', feature.siteId)
      .eq('slug', postId.trim())
      .eq('is_deleted', false)
      .maybeSingle();
    if (post.error || !post.data) throw new Error('글을 찾을 수 없습니다.');
    const postData = post.data;
    const supabaseAdmin = getSupabaseAdmin();
    const commentsResult = await supabaseAdmin
      .from('blog_community_comments')
      .select(
        'id, user_id, parent_id, reply_to_id, content, created_at, is_deleted, deleted_at, is_blinded, is_wording_blinded, image_path, image_width, image_height',
      )
      .eq('site_id', feature.siteId)
      .eq('post_id', postData.id)
      .order('created_at');
    if (commentsResult.error) throw new Error('댓글을 불러오지 못했습니다.');
    const userIds = [...new Set((commentsResult.data ?? []).map((comment) => comment.user_id))];
    const authorsResult = userIds.length
      ? await supabaseAdmin.from('stigmas').select('id, user_name, avatar').in('id', userIds)
      : { data: [], error: null };
    if (authorsResult.error) throw new Error('댓글을 불러오지 못했습니다.');
    const badgeByUser = await getBlogSubscriptionBadges({
      supabaseAdmin,
      siteId: feature.siteId,
      subscriberIds: userIds,
    });
    const authors = new Map(
      (authorsResult.data ?? []).map((author) => [
        author.id,
        { name: displayName(author.user_name), avatarUrl: getAvatarUrl(author.avatar) },
      ]),
    );
    const rows = commentsResult.data ?? [];
    const emoticonData = await getCommentEmoticonData({
      supabaseAdmin,
      siteId: feature.siteId,
      authorIds: userIds,
      stigmaId: feature.stigmaId,
    });
    const rowById = new Map(rows.map((comment) => [comment.id, comment]));
    const commentItems = rows.map((comment) => {
      const replyTo = comment.reply_to_id ? rowById.get(comment.reply_to_id) : null;
      const replyToAuthor = replyTo ? authors.get(replyTo.user_id) : null;
      const isDeleted = comment.is_deleted === true;
      const isBlinded = comment.is_blinded === true;
      const isWordingBlinded = comment.is_wording_blinded === true;
      const isMe = feature.stigmaId === comment.user_id;
      const isContentHidden = (isWordingBlinded && !isMe) || (isDeleted && !feature.isOperator) || isBlinded;

      return {
        id: comment.id,
        created_at: comment.created_at,
        parent_id: comment.parent_id,
        reply_to_id: comment.reply_to_id,
        reply_to_author_name: replyToAuthor?.name ?? '',
        content: isContentHidden ? null : comment.content,
        is_deleted: isDeleted,
        deleted_at: comment.deleted_at,
        is_locked: false,
        is_blinded: isBlinded,
        is_wording_blinded: isWordingBlinded,
        blinded_at: null,
        blinded_message: isWordingBlinded && !isMe ? '워딩 프로파일러에 의해 비공개 처리된 댓글입니다.' : null,
        is_pinned: false,
        image_url: isContentHidden ? '' : getCommentImageUrl(BLOG_COMMUNITY_COMMENT_IMAGE_BUCKET, comment.image_path),
        image_width: isContentHidden ? null : (comment.image_width ?? null),
        image_height: isContentHidden ? null : (comment.image_height ?? null),
        author_name: authors.get(comment.user_id)?.name ?? '알 수 없음',
        author_avatar_url: authors.get(comment.user_id)?.avatarUrl ?? '',
        author_membership_badge_url: badgeByUser.get(comment.user_id)?.url ?? null,
        author_membership_badge_width: badgeByUser.get(comment.user_id)?.width ?? null,
        author_membership_badge_height: badgeByUser.get(comment.user_id)?.height ?? null,
        author_level: null,
        author_role: 'member' as const,
        author_manage_roles: [],
        author_manage_icon: null,
        is_author: comment.user_id === postData.user_id,
        is_me: isMe,
        can_edit: isMe && !isDeleted && !isBlinded,
        can_delete: (feature.isOwner || isMe) && !isDeleted,
        can_blind: false,
        can_unblind: false,
        can_pin: false,
        poll_choice: null,
        like_count: 0,
        is_liked: false,
        author_can_use_emoticon: emoticonData.emoticonUserIds.has(comment.user_id),
        replies: [],
      };
    });
    const repliesByParentId = new Map<string, (typeof commentItems)[number][]>();
    commentItems
      .filter((comment) => comment.parent_id)
      .forEach((comment) => {
        const parentId = comment.parent_id as string;
        repliesByParentId.set(parentId, [...(repliesByParentId.get(parentId) ?? []), comment]);
      });
    const comments = commentItems
      .filter((comment) => !comment.parent_id)
      .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime())
      .map((comment) => ({
        ...comment,
        replies: (comment.is_deleted && !feature.isOperator ? [] : (repliesByParentId.get(comment.id) ?? [])).sort(
          (left, right) => new Date(left.created_at).getTime() - new Date(right.created_at).getTime(),
        ),
      }));
    const viewerResult = feature.stigmaId
      ? await supabaseAdmin.from('stigmas').select('avatar, user_name').eq('id', feature.stigmaId).maybeSingle()
      : { data: null, error: null };
    if (viewerResult.error) throw new Error('댓글을 불러오지 못했습니다.');
    const canUploadImage = await canUploadBlogCommunityCommentImage({
      supabaseAdmin,
      siteId: feature.siteId,
      stigmaId: feature.stigmaId,
    });
    return Response.json({
      comments,
      mySelfAvatarUrl: getAvatarUrl(viewerResult.data?.avatar),
      mySelfName: viewerResult.data ? displayName(viewerResult.data.user_name) : '',
      myPollChoice: null,
      isStaff: false,
      isCommunity: false,
      boardLabel: '',
      emoticons: emoticonData.emoticons,
      actions: {
        canWrite: Boolean(feature.stigmaId),
        canWriteReason: feature.stigmaId ? null : 'guest',
        canManageComment: feature.isOwner,
        canUploadImage,
        canUseEmoticon: emoticonData.canUseEmoticon,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '댓글을 불러오지 못했습니다.';
    return Response.json(
      { error: message },
      { status: /구독자만|사용하지 않고|개인 블로그/.test(message) ? 403 : 500 },
    );
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const { siteName, postId } = await context.params;
    const feature = await getBlogCommunityContext(siteName);
    if (!feature) return Response.json({ error: '블로그를 찾을 수 없습니다.' }, { status: 404 });
    assertBlogCommunityUse(feature);
    if (!feature.stigmaId) return Response.json({ error: '로그인 후 댓글을 작성할 수 있습니다.' }, { status: 401 });
    const post = await assertPost(feature.siteId, postId);
    const { fields: body, imageFile } = await readCommentRequest(request);
    const content = normalizeText(typeof body?.content === 'string' ? body.content : '');
    const parentId = normalizeText(typeof body?.parentId === 'string' ? body.parentId : '') || null;
    const replyToId = normalizeText(typeof body?.replyToId === 'string' ? body.replyToId : '') || null;
    if (!content) return Response.json({ error: '댓글을 입력해주세요.' }, { status: 400 });
    if (parentId) {
      const parent = await getSupabaseAdmin()
        .from('blog_community_comments')
        .select('id, parent_id, is_deleted, is_blinded, is_wording_blinded')
        .eq('id', parentId)
        .eq('post_id', post.id)
        .eq('site_id', feature.siteId)
        .maybeSingle();
      if (
        parent.error ||
        !parent.data ||
        parent.data.parent_id ||
        parent.data.is_deleted ||
        parent.data.is_blinded ||
        parent.data.is_wording_blinded
      )
        return Response.json({ error: '답글을 작성할 수 없는 댓글입니다.' }, { status: 400 });
    }
    let uploadedImage: UploadedCommentImage | null = null;
    if (imageFile) {
      const canUploadImage = await canUploadBlogCommunityCommentImage({
        supabaseAdmin: getSupabaseAdmin(),
        siteId: feature.siteId,
        stigmaId: feature.stigmaId,
      });
      if (!canUploadImage) throw new Error('이 댓글에는 이미지를 올릴 수 없습니다.');
      uploadedImage = await uploadCommentImage({
        bucket: BLOG_COMMUNITY_COMMENT_IMAGE_BUCKET,
        siteId: feature.siteId,
        stigmaId: feature.stigmaId,
        file: imageFile,
      });
    }
    const result = await getSupabaseAdmin()
      .from('blog_community_comments')
      .insert({
        site_id: feature.siteId,
        post_id: post.id,
        user_id: feature.stigmaId,
        content,
        is_wording_blinded: await hasWordingProfilerViolation(feature.siteId, { content }),
        parent_id: parentId,
        reply_to_id: replyToId,
        image_path: uploadedImage?.path ?? null,
        image_width: uploadedImage?.width ?? null,
        image_height: uploadedImage?.height ?? null,
      })
      .select('id')
      .single();
    if (result.error) {
      await removeCommentImage(BLOG_COMMUNITY_COMMENT_IMAGE_BUCKET, uploadedImage?.path);
      throw new Error('댓글을 등록하지 못했습니다.');
    }
    await registerBlogCommunityFirstComeDraw({
      siteId: feature.siteId,
      postId: post.id,
      commentId: result.data.id,
      userId: feature.stigmaId,
      drawType: post.draw_type === 'first_come' || post.draw_type === 'random' ? post.draw_type : null,
      drawLimit: post.draw_limit ? Number(post.draw_limit) : null,
    });
    return Response.json({ ok: true, commentId: result.data.id });
  } catch (error) {
    const message = error instanceof Error ? error.message : '댓글을 등록하지 못했습니다.';
    return Response.json({ error: message }, { status: getErrorStatus(message) });
  }
}
