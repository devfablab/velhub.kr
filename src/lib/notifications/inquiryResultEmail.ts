import { getMailFrom, getResendClient } from '@/lib/clients/resend';
import { createMailHtml } from '@/lib/notifications/mailTemplate';

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[character] ?? character,
  );
}

export async function sendInquiryResultEmail({
  email,
  result,
  reason,
}: {
  email: string;
  result: string;
  reason: string;
}) {
  const sendResult = await getResendClient().emails.send({
    from: getMailFrom(),
    to: email,
    subject: '[데브허브] 문의 처리 결과를 안내드립니다',
    html: createMailHtml(
      '문의 처리 결과를 안내드립니다',
      `<p>접수해 주신 문의를 확인하고 아래와 같이 처리했습니다.</p><table style="width:100%;border-collapse:collapse"><tr><th style="width:120px;padding:12px 16px;background:#181818;color:#fff;text-align:left">처리 결과</th><td style="padding:12px 16px;border:1px solid #d7d7d7">${escapeHtml(result)}</td></tr><tr><th style="padding:12px 16px;background:#181818;color:#fff;text-align:left">안내 사유</th><td style="padding:12px 16px;border:1px solid #d7d7d7;white-space:pre-wrap">${escapeHtml(reason)}</td></tr></table><p>추가로 확인할 내용이 있다면 문의 내역에서 확인해 주세요.</p>`,
    ),
  });
  if (sendResult.error) throw new Error(sendResult.error.message || '문의 처리 결과 메일을 보내지 못했습니다.');
}
