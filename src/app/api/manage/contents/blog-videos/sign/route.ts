import { createR2UploadSignature } from '@/lib/clients/r2Storage';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { BLOG_VIDEO_BUCKET, getBlogVideoContentType, getBlogVideoExtension } from '@/lib/service/site/blog/blogVideos';
import { getBlogVideoStoragePrefix, isBlogVideoAvailable } from '@/lib/service/site/blog/blogVideos.server';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

type UploadRequest = {
  method?: unknown;
  key?: unknown;
  uploadId?: unknown;
  partNumber?: unknown;
};

function normalizeUploadRequest(value: UploadRequest) {
  const method = value.method;
  const key = typeof value.key === 'string' ? normalizeText(value.key) : '';
  const uploadId = typeof value.uploadId === 'string' ? normalizeText(value.uploadId) : undefined;
  const partNumber =
    typeof value.partNumber === 'number' && Number.isInteger(value.partNumber) && value.partNumber > 0
      ? value.partNumber
      : undefined;

  if (!key || !['DELETE', 'GET', 'POST', 'PUT'].includes(String(method))) {
    return null;
  }

  return {
    method: method as 'DELETE' | 'GET' | 'POST' | 'PUT',
    key,
    ...(uploadId ? { uploadId } : {}),
    ...(partNumber ? { partNumber } : {}),
  };
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      request?: UploadRequest;
      siteName?: unknown;
    };
    const siteName = typeof body.siteName === 'string' ? normalizeText(body.siteName).toLowerCase() : '';
    const uploadRequest = normalizeUploadRequest(body.request ?? {});

    if (!siteName || !uploadRequest) {
      return Response.json({ error: '업로드 요청이 유효하지 않습니다.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();
    const rhizomeResult = await supabaseAdmin.from('rhizomes').select('id').eq('site_key', siteName).maybeSingle();

    if (rhizomeResult.error || !rhizomeResult.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const siteId = rhizomeResult.data.id as string;
    const session = await verifySession({ siteId });

    if (
      !session.authUserId ||
      !session.stigmaId ||
      (session.case !== 'admin' && session.case !== 'staff' && session.case !== 'member')
    ) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    const storagePrefix = getBlogVideoStoragePrefix(siteId, session.authUserId);
    const isStartRequest = uploadRequest.method === 'POST' && !uploadRequest.uploadId;

    if (isStartRequest) {
      if (!(await isBlogVideoAvailable(supabaseAdmin, siteId))) {
        return Response.json(
          { error: '블로그 구독을 운영하는 1인 블로그만 영상을 올릴 수 있습니다.' },
          { status: 403 },
        );
      }

      const extension = getBlogVideoExtension(uploadRequest.key);

      if (!extension) {
        return Response.json({ error: 'mp4, webm, mov, m4v 영상만 올릴 수 있습니다.' }, { status: 400 });
      }

      const signed = await createR2UploadSignature(BLOG_VIDEO_BUCKET, uploadRequest, {
        contentType: getBlogVideoContentType(extension),
        resolvedKey: `${storagePrefix}${crypto.randomUUID()}.${extension}`,
      });

      return Response.json(signed);
    }

    if (!uploadRequest.key.startsWith(storagePrefix) || !getBlogVideoExtension(uploadRequest.key)) {
      return Response.json({ error: '영상 파일 경로가 유효하지 않습니다.' }, { status: 400 });
    }

    return Response.json(await createR2UploadSignature(BLOG_VIDEO_BUCKET, uploadRequest));
  } catch (unknownError) {
    const error = unknownError instanceof Error ? unknownError.message : '영상 업로드 준비에 실패했습니다.';

    return Response.json({ error }, { status: 500 });
  }
}
