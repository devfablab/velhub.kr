import { redirect } from 'next/navigation';
import { createPaymentResultPath, getSafeReturnPath, PAYMENT_RETURN_PARAM } from '@/lib/payments/paymentResult';
import { getHubApiData } from '@/lib/service/hub/getData';

type BillingMethodSuccessResponse =
  | {
      ok: true;
    }
  | {
      error: string;
    };

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const result = await getHubApiData<BillingMethodSuccessResponse>(
    '/api/payments/portone/billing-method/success',
    '결제 수단을 추가하지 못했습니다.',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        billingKey: typeof params.billingKey === 'string' ? params.billingKey : '',
        customerKey: typeof params.customerKey === 'string' ? params.customerKey : '',
        orderNo: typeof params.orderNo === 'string' ? params.orderNo : '',
      }),
    },
  );
  const returnPath = getSafeReturnPath(
    typeof params[PAYMENT_RETURN_PARAM] === 'string' ? params[PAYMENT_RETURN_PARAM] : '',
    '/hub/purchase',
  );

  if (!result.error && result.data && 'ok' in result.data && result.data.ok) {
    redirect(createPaymentResultPath(returnPath, 'success', '결제 수단 추가가 완료되었습니다.'));
  }

  const responseError = result.data && 'error' in result.data ? result.data.error : '';
  const message = result.error || responseError || '결제 수단을 추가하지 못했습니다.';

  redirect(createPaymentResultPath(returnPath, 'fail', message));
}
