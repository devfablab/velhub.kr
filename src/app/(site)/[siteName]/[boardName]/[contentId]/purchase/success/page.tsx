import { redirect } from 'next/navigation';
import { createPaymentResultPath, getSafeReturnPath, PAYMENT_RETURN_PARAM } from '@/lib/payments/paymentResult';
import { getSiteApiData } from '@/lib/service/site/getSiteApiData';
import { normalizeText } from '@/lib/utils';

type Props = {
  params: Promise<{ siteName: string; boardName: string; contentId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
type Response = { ok?: boolean; paymentId?: string; error?: string };

export default async function Page({ params, searchParams }: Props) {
  const route = await params;
  const query = await searchParams;
  const siteName = normalizeText(route.siteName).toLowerCase();
  const boardName = normalizeText(route.boardName).toLowerCase();
  const contentId = normalizeText(route.contentId);
  const value = (key: string) => normalizeText(typeof query[key] === 'string' ? query[key] : '');
  const paymentKey = value('paymentKey') || value('paymentId');
  const orderId = value('orderId') || value('orderNo');
  const amount = Number(value('amount'));
  let errorMessage = '';
  if (!paymentKey || !orderId || !Number.isFinite(amount) || !value('siteId') || !value('postId')) {
    errorMessage = '포스팅 구매 결제 정보가 올바르지 않습니다.';
  } else {
    const result = await getSiteApiData<Response>(
      '/api/payments/portone/purchase/success',
      '포스팅 구매를 완료하지 못했습니다.',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentKey,
          orderId,
          txId: value('txId'),
          amount,
          siteId: value('siteId'),
          postId: value('postId'),
          guardianIdentityVerificationId: value('guardianIdentityVerificationId'),
        }),
      },
    );
    errorMessage = result.error;
  }
  const returnPath = getSafeReturnPath(value(PAYMENT_RETURN_PARAM), `/${siteName}/${boardName}/${contentId}`);
  redirect(
    createPaymentResultPath(
      returnPath,
      errorMessage ? 'fail' : 'success',
      errorMessage || '포스팅 구매가 완료되었습니다.',
    ),
  );
}
