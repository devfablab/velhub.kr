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

export async function GET(request: Request) {
  try {
    const siteName = normalizeText(new URL(request.url).searchParams.get('siteName')).toLowerCase();

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    const access = await getEmoticonManageContext(siteName);

    if (!access.ok) {
      return Response.json({ error: access.error }, { status: access.status });
    }

    return Response.json({
      isEnabled: access.isEnabled,
      isSingleBlog: access.isSingleBlog,
      emoticons: await getSiteEmoticons(access.supabaseAdmin, access.siteId),
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : '이모티콘을 불러오지 못했습니다.' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  let uploadedPath = '';

  try {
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

    if (!access.isEnabled) {
      return Response.json({ error: '이모티콘을 등록할 수 있는 조건이 아닙니다.' }, { status: 403 });
    }

    const nameError = getEmoticonNameError(name);

    if (nameError) {
      return Response.json({ error: nameError, field: 'name' }, { status: 400 });
    }

    const nameKey = getEmoticonNameKey(name);

    if (await hasDuplicateEmoticonName(access.supabaseAdmin, access.siteId, nameKey)) {
      return Response.json({ error: '이미 등록된 이름입니다.', field: 'name' }, { status: 400 });
    }

    if (!(file instanceof File)) {
      return Response.json({ error: '이모티콘 이미지를 올려주세요.', field: 'file' }, { status: 400 });
    }

    const buffer = await readEmoticonImage(file);
    uploadedPath = await uploadEmoticonImage(access.siteId, buffer);

    const inserted = await access.supabaseAdmin
      .from('site_emoticons')
      .insert({
        site_id: access.siteId,
        name,
        name_key: nameKey,
        image_path: uploadedPath,
        created_by: access.stigmaId,
      })
      .select('id')
      .single();

    if (inserted.error) {
      await removeEmoticonImage(uploadedPath);

      if (inserted.error.code === '23505') {
        return Response.json({ error: '이미 등록된 이름입니다.', field: 'name' }, { status: 400 });
      }

      return Response.json({ error: '이모티콘을 등록하지 못했습니다.' }, { status: 500 });
    }

    return Response.json({ ok: true, emoticons: await getSiteEmoticons(access.supabaseAdmin, access.siteId) });
  } catch (error) {
    if (error instanceof EmoticonImageError) {
      return Response.json({ error: error.message, field: 'file' }, { status: 400 });
    }

    await removeEmoticonImage(uploadedPath);

    return Response.json(
      { error: error instanceof Error ? error.message : '이모티콘을 등록하지 못했습니다.' },
      { status: 500 },
    );
  }
}
