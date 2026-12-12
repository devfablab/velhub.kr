import { NextRequest, NextResponse } from 'next/server';
import { getCurrentStigma } from '@/lib/session/utils';
import { acceptProfileLinkOffer, ProfileLinkOfferExpiredError } from '@/lib/users/profileLinks.server';

export async function POST(request: NextRequest) {
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return NextResponse.json({ message: '로그인이 필요합니다.' }, { status: 401 });
  }

  const body = (await request.json().catch(() => null)) as { token?: unknown } | null;
  const token = typeof body?.token === 'string' ? body.token : '';

  if (!token) {
    return NextResponse.json({ message: '연동 요청 정보가 없습니다.' }, { status: 400 });
  }

  try {
    await acceptProfileLinkOffer(token, currentStigma.stigmaId);
    return NextResponse.json({ ok: true });
  } catch (error) {
    if (error instanceof ProfileLinkOfferExpiredError) {
      return NextResponse.json({ message: error.message, code: 'LINK_OFFER_EXPIRED' }, { status: 410 });
    }

    return NextResponse.json(
      { message: error instanceof Error ? error.message : '계정을 연동하지 못했습니다.' },
      { status: 400 },
    );
  }
}
