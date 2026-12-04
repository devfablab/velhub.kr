import { getSupabaseAdmin } from '@/lib/clients/supabase';
import {
  canManageCommunityBoardSettings,
  getCommunityManagerAccess,
} from '@/lib/service/site/community/communityManager/utils';
import verifySession from '@/lib/session/verifySession';
import { normalizeText } from '@/lib/utils';

type RouteContext = {
  params: Promise<{
    boardName: string;
  }>;
};

type RequestBody = {
  siteName?: string | null;
  isRequired?: boolean;
};

export async function POST(request: Request, context: RouteContext) {
  try {
    const { boardName } = await context.params;
    const normalizedBoardName = normalizeText(boardName).toLowerCase();
    const requestBody = (await request.json()) as RequestBody;
    const siteName = normalizeText(requestBody.siteName).toLowerCase();

    if (!normalizedBoardName) {
      return Response.json({ error: 'boardName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (!siteName) {
      return Response.json({ error: 'siteName이 유효하지 않습니다.' }, { status: 400 });
    }

    if (typeof requestBody.isRequired !== 'boolean') {
      return Response.json({ error: '설정 값이 유효하지 않습니다.' }, { status: 400 });
    }

    const supabaseAdmin = getSupabaseAdmin();

    const rhizome = await supabaseAdmin.from('rhizomes').select('id, site_type').eq('site_key', siteName).maybeSingle();

    if (rhizome.error || !rhizome.data) {
      return Response.json({ error: '사이트를 찾을 수 없습니다.' }, { status: 404 });
    }

    const session = await verifySession({
      siteId: rhizome.data.id,
    });

    const board = await supabaseAdmin
      .from('boards')
      .select('id, post_type')
      .eq('site_id', rhizome.data.id)
      .eq('board_key', normalizedBoardName)
      .maybeSingle();

    if (board.error || !board.data) {
      return Response.json({ error: '게시판을 찾을 수 없습니다.' }, { status: 404 });
    }

    let canManageSeries = session.case === 'staff' || session.case === 'admin';

    if (rhizome.data.site_type === 'community' && !canManageSeries) {
      try {
        const access = await getCommunityManagerAccess(siteName, { requireManagerControlPermission: false });
        canManageSeries = canManageCommunityBoardSettings(access.actor, board.data.id);
      } catch {
        canManageSeries = false;
      }
    }

    if (!canManageSeries) {
      return Response.json({ error: '접근 권한이 없습니다.' }, { status: 403 });
    }

    if (requestBody.isRequired) {
      const seriesCount = await supabaseAdmin
        .from('board_series')
        .select('id', { count: 'exact', head: true })
        .eq('site_id', rhizome.data.id)
        .eq('board_id', board.data.id);

      if (seriesCount.error) {
        return Response.json({ error: '연재 목록을 확인하지 못했습니다.' }, { status: 500 });
      }

      if (!seriesCount.count) {
        return Response.json({ error: '연재가 하나 이상 있어야 켤 수 있습니다.' }, { status: 400 });
      }
    }

    const updateResult = await supabaseAdmin
      .from('boards')
      .update({ is_series_required: requestBody.isRequired })
      .eq('id', board.data.id);

    if (updateResult.error) {
      return Response.json({ error: '설정을 저장하지 못했습니다.' }, { status: 500 });
    }

    return Response.json({ ok: true, isSeriesRequired: requestBody.isRequired });
  } catch (unknownError) {
    if (unknownError instanceof Error) {
      return Response.json({ error: unknownError.message || '설정을 저장하지 못했습니다.' }, { status: 500 });
    }

    return Response.json({ error: '설정을 저장하지 못했습니다.' }, { status: 500 });
  }
}
