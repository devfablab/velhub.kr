import { redirect } from 'next/navigation';
import { createPaymentResultPath, getSafeReturnPath, PAYMENT_RETURN_PARAM } from '@/lib/payments/paymentResult';
import { normalizeText } from '@/lib/utils';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page({ searchParams }: Props) {
  const query = await searchParams;
  const value = (key: string) => normalizeText(typeof query[key] === 'string' ? query[key] : '');
  const message = value('message') || '결제 수단 추가가 취소되었거나 실패했습니다.';
  const returnPath = getSafeReturnPath(value(PAYMENT_RETURN_PARAM), '/hub/purchase');
  redirect(createPaymentResultPath(returnPath, 'fail', message));
}
