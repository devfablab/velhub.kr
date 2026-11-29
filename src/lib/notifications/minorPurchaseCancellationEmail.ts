import { getMailFrom, getResendClient } from '@/lib/clients/resend';
import { createMailHtml } from '@/lib/notifications/mailTemplate';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => {
    const entities: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#039;',
    };

    return entities[character];
  });
}

export async function sendMinorPurchaseCancellationAdjustmentEmail({
  email,
  adjustmentAmount,
}: {
  email: string;
  adjustmentAmount: number;
}) {
  const formattedAmount = `${adjustmentAmount.toLocaleString('ko-KR')}원`;
  const sendResult = await getResendClient().emails.send({
    from: getMailFrom(),
    to: email,
    subject: '[데브허브] 결제 취소에 따른 정산 조정 안내',
    html: createMailHtml(
      '결제 취소에 따른 정산 조정 안내',
      `<p>미성년 이용자의 법정대리인 요청에 따른 청약취소가 승인되어 해당 결제가 취소되었습니다.</p><p>이에 따라 해당 결제에서 창작자님께 배분된 금액 <strong>${escapeHtml(formattedAmount)}</strong>이 정산 조정 대상으로 반영됩니다. 조정 금액은 이후 발생하는 정산금에서 차감됩니다.</p><p>구매자와 법정대리인의 개인정보 보호를 위해 세부 사유와 주문 정보는 안내드리지 않는 점 양해 부탁드립니다.</p><p>정산 내역에서 조정 현황을 확인하실 수 있습니다. 문의가 있으시면 데브허브 고객지원으로 연락해 주세요.</p>`,
    ),
  });

  if (sendResult.error) {
    throw new Error(sendResult.error.message || '청약취소 정산 조정 안내 메일을 보내지 못했습니다.');
  }
}
