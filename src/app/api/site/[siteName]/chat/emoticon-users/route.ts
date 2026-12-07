import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { getEmoticonUserIds } from '@/lib/service/emoticon.server';
import { getCommunityChatContext } from '@/lib/service/site/community/communityChat';

type RouteContext = { params: Promise<{ siteName: string }> };

const MAX_USER_IDS = 50;

export async function GET(request: Request, context: RouteContext) {
  try {
    const { siteName } = await context.params;
    const chat = await getCommunityChatContext(siteName);

    if (!chat || !chat.canUse || !chat.isOpen) {
      return NextResponse.json({ error: '채팅방을 사용할 수 없습니다.' }, { status: 403 });
    }

    const userIds = (new URL(request.url).searchParams.get('ids') ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean)
      .slice(0, MAX_USER_IDS);
    const emoticonUserIds = await getEmoticonUserIds({
      supabaseAdmin: getSupabaseAdmin(),
      siteId: chat.siteId,
      userIds,
    });

    return NextResponse.json({ emoticonUserIds: [...emoticonUserIds] });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : '이모티콘 정보를 불러오지 못했습니다.' },
      { status: 500 },
    );
  }
}
