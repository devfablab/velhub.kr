import { normalizePostAttachmentInputs, resolvePostAttachments } from '@/lib/attachments/postFiles.server';
import { CAPTCHA_REQUIRED_MESSAGE, isCaptchaPassed } from '@/lib/captcha.server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { normalizeAiUsage } from '@/lib/service/site/blog/aiUsage';
import { createBlogPostPromotion, type BlogPostPromotionInput } from '@/lib/service/site/blog/blogAds/server';
import { parsePostHashtagLabels, resolvePostHashtagIds } from '@/lib/service/site/blog/blogHashtags';
import {
  addRecommendedBlogPost,
  getBlogRecommendationContext,
} from '@/lib/service/site/blog/blogRecommendations.server';
import { normalizeBlogVideoValue } from '@/lib/service/site/blog/blogVideos';
import { saveBlogVideo } from '@/lib/service/site/blog/blogVideos.server';
import verifySession from '@/lib/session/verifySession';
import { scheduleAutoOgImage } from '@/lib/site/autoOgImage.server';
import { normalizeText } from '@/lib/utils';

type RequestBody = {
  siteName: string | null;
  captchaPassToken?: string | null;
  action?: 'draft' | 'publish' | 'unknown' | null;
  subject: string | null;
  summary: string | null;
  contentHtml: string | null;
  contentMarkdown: string | null;
  thumbnailImage: string | null;
  thumbnailWidth: number | string | null;
  thumbnailHeight: number | string | null;
  publishedAt?: string | null;
  isComment?: boolean | null;
  isRecommended?: boolean | null;
  aiUsage?: string | null;
  promotion?: BlogPostPromotionInput | null;
  attachments?: unknown;
  blogHashtags?: unknown;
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

function normalizeNumber(value: number | string | null | undefined) {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }

  if (typeof value === 'string') {
    const normalizedValue = value.trim();

    if (!normalizedValue) {
      return null;
    }

    const parsedValue = Number(normalizedValue);

    return Number.isFinite(parsedValue) ? parsedValue : null;
  }

  return null;
}

export async function POST(request: Request) {
  try {
    const requestBody = (await request.json()) as RequestBody;

    const action = requestBody.action === 'unknown' ? 'unknown' : 'publish';
    const requestedPublishedAt = normalizePublishedAt(requestBody.publishedAt);
    const siteName = normalizeText(requestBody.siteName).toLowerCase();
    const subject = normalizeText(requestBody.subject);
    const summary = normalizeText(requestBody.summary);
    const contentHtml = requestBody.contentHtml ?? '';
    const contentMarkdown = requestBody.contentMarkdown ?? '';
    const thumbnailImage = normalizeText(requestBody.thumbnailImage);
    const thumbnailWidth = normalizeNumber(requestBody.thumbnailWidth);
    const thumbnailHeight = normalizeNumber(requestBody.thumbnailHeight);

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (!subject) {
      return Response.json({ error: '제목을 입력해주세요.' }, { status: 400 });
    }

    if (!contentHtml.trim()) {
      return Response.json({ error: '내용을 입력해주세요.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    const rhizome = await supabaseAdmin.from('rhizomes').select('id, site_type').eq('site_key', siteName).maybeSingle();

    if (rhizome.error || !rhizome.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    if (rhizome.data.site_type !== 'blog') {
      return Response.json({ error: '블로그 사이트만 접근할 수 있습니다.' }, { status: 403 });
    }

    const session = await verifySession({
      siteId: rhizome.data.id,
    });

    if (session.case === 'guest-site' || session.case === 'guest-public') {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    if (session.case !== 'admin' && session.case !== 'staff' && session.case !== 'member') {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    if (!session.authUserId || !session.stigmaId) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    if (!isCaptchaPassed(normalizeText(requestBody.captchaPassToken), 'blog-post', session.authUserId)) {
      return Response.json({ error: CAPTCHA_REQUIRED_MESSAGE, code: 'captcha_required' }, { status: 400 });
    }

    const parsedHashtags = parsePostHashtagLabels(requestBody.blogHashtags);

    if (parsedHashtags.error) {
      return Response.json({ error: parsedHashtags.error }, { status: 400 });
    }

    const attachments = await resolvePostAttachments({
      attachments: normalizePostAttachmentInputs(requestBody.attachments),
      siteId: rhizome.data.id,
      userId: session.authUserId,
    });

    const existingBlogBoard = await supabaseAdmin
      .from('boards')
      .select('id')
      .eq('site_id', rhizome.data.id)
      .eq('board_key', 'b')
      .eq('board_type', 'blog')
      .maybeSingle();

    if (existingBlogBoard.error) {
      return Response.json({ error: '블로그 게시판 상태를 확인하지 못했습니다.' }, { status: 500 });
    }

    if (!existingBlogBoard.data && session.case === 'member') {
      return Response.json({ error: '첫 글은 운영자 또는 매니저만 작성할 수 있습니다.' }, { status: 403 });
    }

    if (action === 'unknown' && !requestedPublishedAt) {
      return Response.json({ error: '예약 출간 시간을 입력해주세요.' }, { status: 400 });
    }

    if (action === 'unknown' && requestedPublishedAt && new Date(requestedPublishedAt).getTime() <= Date.now()) {
      return Response.json({ error: '예약 출간 시간은 현재 시각 이후로 설정해주세요.' }, { status: 400 });
    }

    const nowIsoString = new Date().toISOString();
    const publishedAt = action === 'unknown' ? requestedPublishedAt : nowIsoString;
    const publishedStatus = action === 'unknown' ? 'unknown' : 'published';
    const isComment = typeof requestBody.isComment === 'boolean' ? requestBody.isComment : false;

    const post = await supabaseAdmin.rpc('create_post_with_blog_board', {
      p_site_id: rhizome.data.id,
      p_user_id: session.stigmaId,
      p_subject: subject,
      p_summary: summary || null,
      p_content_html: contentHtml,
      p_content_markdown: contentMarkdown || null,
      p_edited_at: nowIsoString,
      p_thumbnail_image: thumbnailImage || null,
      p_thumbnail_width: thumbnailWidth,
      p_thumbnail_height: thumbnailHeight,
      p_is_closed: false,
      p_published_at: publishedAt,
      p_published_status: publishedStatus,
      p_is_comment: isComment,
      p_post_count: 1,
      p_is_pin: false,
    });

    if (post.error || !Array.isArray(post.data) || !post.data[0]) {
      console.error('create_post_with_blog_board failed', post.error);
      return Response.json({ error: '블로그 글 출간에 실패했습니다. 잠시 후 다시 시도해주세요.' }, { status: 500 });
    }

    const createdPost = post.data[0];

    const aiUsageResult = await supabaseAdmin
      .from('posts')
      .update({ ai_usage: normalizeAiUsage(requestBody.aiUsage) })
      .eq('id', createdPost.post_id);

    if (aiUsageResult.error) {
      await supabaseAdmin.from('posts').delete().eq('id', createdPost.post_id);
      return Response.json({ error: 'AI 활용 정보를 저장하지 못했습니다.' }, { status: 500 });
    }

    if (attachments.length > 0) {
      const attachmentResult = await supabaseAdmin.from('post_attachments').insert(
        attachments.map((attachment, index) => ({
          content_type: attachment.contentType,
          file_name: attachment.fileName,
          file_size: attachment.fileSize,
          post_id: createdPost.post_id,
          sort_order: index,
          storage_path: attachment.storagePath,
        })),
      );

      if (attachmentResult.error) {
        await supabaseAdmin.from('posts').delete().eq('id', createdPost.post_id);
        return Response.json({ error: '첨부 파일을 저장하지 못했습니다.' }, { status: 500 });
      }
    }

    const video = normalizeBlogVideoValue(requestBody.video);

    if (video) {
      try {
        await saveBlogVideo({
          supabaseAdmin,
          siteId: rhizome.data.id,
          postId: String(createdPost.post_id),
          stigmaId: session.stigmaId,
          authUserId: session.authUserId,
          video,
        });
      } catch (videoError) {
        await supabaseAdmin.from('posts').delete().eq('id', createdPost.post_id);
        throw videoError;
      }
    }

    if (parsedHashtags.labels.length > 0) {
      try {
        const hashtagIds = await resolvePostHashtagIds(rhizome.data.id, parsedHashtags.labels, session.stigmaId);
        const hashtagResult = await supabaseAdmin
          .from('posts')
          .update({ hashtag_ids: hashtagIds })
          .eq('id', createdPost.post_id);

        if (hashtagResult.error) {
          throw new Error('해시태그를 저장하지 못했습니다.');
        }
      } catch (hashtagError) {
        await supabaseAdmin.from('posts').delete().eq('id', createdPost.post_id);
        throw hashtagError;
      }
    }

    const createdPostRecord = await supabaseAdmin
      .from('posts')
      .select('slug')
      .eq('id', createdPost.post_id)
      .maybeSingle();

    if (createdPostRecord.error || !createdPostRecord.data?.slug) {
      console.error('created blog post slug lookup failed', createdPostRecord.error);
      return Response.json(
        { error: '블로그 글 주소를 확인하지 못했습니다. 잠시 후 다시 시도해주세요.' },
        { status: 500 },
      );
    }

    if (requestBody.promotion?.type && requestBody.promotion.type !== 'none') {
      try {
        await createBlogPostPromotion({
          siteName,
          postId: String(createdPost.post_id),
          seriesId: null,
          input: requestBody.promotion,
        });
      } catch (promotionError) {
        await supabaseAdmin.from('posts').delete().eq('id', createdPost.post_id);
        throw promotionError;
      }
    }

    if (requestBody.isRecommended === true) {
      try {
        const recommendationContext = await getBlogRecommendationContext(siteName);
        await addRecommendedBlogPost(recommendationContext, String(createdPost.post_id));
      } catch (recommendationError) {
        await supabaseAdmin.from('posts').delete().eq('id', createdPost.post_id);
        throw recommendationError;
      }
    }

    scheduleAutoOgImage({ type: 'post', postId: createdPost.post_id });

    return Response.json({
      ok: true,
      boardId: createdPost.board_id,
      postId: createdPost.post_id,
      createdBoard: createdPost.created_board,
      slug: String(createdPostRecord.data.slug),
      idx: createdPost.idx,
      publishedStatus: action === 'unknown' ? 'unknown' : 'published',
    });
  } catch (unknownError) {
    if (unknownError instanceof Error) {
      return Response.json({ error: unknownError.message || '블로그 글 출간에 실패했습니다.' }, { status: 500 });
    }

    return Response.json({ error: '블로그 글 출간에 실패했습니다.' }, { status: 500 });
  }
}
