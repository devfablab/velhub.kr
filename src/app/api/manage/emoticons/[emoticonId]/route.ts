import { getEmoticonNameError, getEmoticonNameKey } from '@/lib/service/emoticon';
import {
  EmoticonImageError,
  getEmoticonManageContext,
  getSiteEmoticons,
  hasDuplicateEmoticonName,
  readEmoticonImage,
  removeEmoticonImage,
  uploadEmoticonImage,
} from '@/lib/service/emoticon.server';
import { normalizeText } from '@/lib/utils';

type RouteContext = { params: Promise<{ emoticonId: string }> };

export async function PATCH(request: Request, context: RouteContext) {
  let uploadedPath = '';

  try {
    const { emoticonId } = await context.params;
    const formData = await request.formData();
    const siteName = normalizeText(String(formData.get('siteName') ?? '')).toLowerCase();
    const name = String(formData.get('name') ?? '').trim();
    const file = formData.get('file');

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    const access = await getEmoticonManageContext(siteName);

    if (!access.ok) {
      return Response.json({ error: access.error }, { status: access.status });
    }

    const current = await access.supabaseAdmin
      .from('site_emoticons')
      .select('id, image_path')
      .eq('id', emoticonId)
      .eq('site_id', access.siteId)
      .maybeSingle();

    if (current.error || !current.data) {
      return Response.json({ error: '이모티콘을 찾을 수 없습니다.' }, { status: 404 });
    }

    const nameError = getEmoticonNameError(name);

    if (nameError) {
      return Response.json({ error: nameError, field: 'name' }, { status: 400 });
    }

    const nameKey = getEmoticonNameKey(name);

    if (await hasDuplicateEmoticonName(access.supabaseAdmin, access.siteId, nameKey, emoticonId)) {
      return Response.json({ error: '이미 등록된 이름입니다.', field: 'name' }, { status: 400 });
    }

    if (file instanceof File) {
      uploadedPath = await uploadEmoticonImage(access.siteId, await readEmoticonImage(file));
    }

    const updated = await access.supabaseAdmin
      .from('site_emoticons')
      .update({
        name,
        name_key: nameKey,
        ...(uploadedPath ? { image_path: uploadedPath } : {}),
        updated_at: new Date().toISOString(),
      })
      .eq('id', emoticonId)
      .eq('site_id', access.siteId);

    if (updated.error) {
      await removeEmoticonImage(uploadedPath);

      if (updated.error.code === '23505') {
        return Response.json({ error: '이미 등록된 이름입니다.', field: 'name' }, { status: 400 });
      }

      return Response.json({ error: '이모티콘을 수정하지 못했습니다.' }, { status: 500 });
    }

    if (uploadedPath) {
      await removeEmoticonImage(current.data.image_path as string);
    }

    return Response.json({ ok: true, emoticons: await getSiteEmoticons(access.supabaseAdmin, access.siteId) });
  } catch (error) {
    if (error instanceof EmoticonImageError) {
      return Response.json({ error: error.message, field: 'file' }, { status: 400 });
    }

    await removeEmoticonImage(uploadedPath);

    return Response.json(
      { error: error instanceof Error ? error.message : '이모티콘을 수정하지 못했습니다.' },
      { status: 500 },
    );
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { emoticonId } = await context.params;
    const siteName = normalizeText(new URL(request.url).searchParams.get('siteName')).toLowerCase();

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    const access = await getEmoticonManageContext(siteName);

    if (!access.ok) {
      return Response.json({ error: access.error }, { status: access.status });
    }

    const deleted = await access.supabaseAdmin
      .from('site_emoticons')
      .delete()
      .eq('id', emoticonId)
      .eq('site_id', access.siteId)
      .select('image_path')
      .maybeSingle();

    if (deleted.error) {
      return Response.json({ error: '이모티콘을 삭제하지 못했습니다.' }, { status: 500 });
    }

    await removeEmoticonImage(deleted.data?.image_path as string | undefined);

    return Response.json({ ok: true, emoticons: await getSiteEmoticons(access.supabaseAdmin, access.siteId) });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : '이모티콘을 삭제하지 못했습니다.' },
      { status: 500 },
    );
  }
}
