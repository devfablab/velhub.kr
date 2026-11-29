import { redirect } from 'next/navigation';
import { createPaymentResultPath, getSafeReturnPath, PAYMENT_RETURN_PARAM } from '@/lib/payments/paymentResult';
import { normalizeText } from '@/lib/utils';

type Props = {
  params: Promise<{ siteName: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page({ params, searchParams }: Props) {
  const route = await params;
  const query = await searchParams;
  const siteName = normalizeText(route.siteName).toLowerCase();
  const value = (key: string) => normalizeText(typeof query[key] === 'string' ? query[key] : '');
  const message = value('message') || '블로그 구독 가입이 취소되었거나 실패했습니다.';
  const returnPath = getSafeReturnPath(value(PAYMENT_RETURN_PARAM), `/${siteName}`);
  redirect(createPaymentResultPath(returnPath, 'fail', message));
}
