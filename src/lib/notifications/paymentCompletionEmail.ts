import { after } from 'next/server';
import { getUsableAccountEmail } from '@/lib/auth/recoveryEmail';
import { getMailFrom, getResendClient } from '@/lib/clients/resend';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { createMailHtml } from '@/lib/notifications/mailTemplate';
import { normalizeText } from '@/lib/utils';

type PaymentCompletionEmailRow = [string, string | number | null | undefined];

type PaymentCompletionEmailParams = {
  buyerStigmaId: string;
  title?: string;
  itemName: string;
  amount: number;
  orderNo?: string | null;
  paidAt?: string | null;
  rows?: PaymentCompletionEmailRow[];
  notes?: string[];
};

const RECOVERY_EMAIL_NOTES = [
  '본인이 결제한 내역이 아니라면 데브허브 컨시어지팀으로 문의하세요.',
  '이 이메일은 해킹 방지를 위해 발송된 이메일입니다.',
];

function escapeHtml(value: string) {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function decryptEmail(value: string | null | undefined) {
  if (!value) return '';

  try {
    return normalizeText(decrypt(value)).toLowerCase();
  } catch {
    return '';
  }
}

function formatPaidAt(value: string | null | undefined) {
  const date = value ? new Date(value) : new Date();
  const safeDate = Number.isNaN(date.getTime()) ? new Date() : date;
  const parts = new Intl.DateTimeFormat('ko-KR', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(safeDate);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';

  return `${part('year')}-${part('month')}-${part('day')} ${part('hour')}:${part('minute')}`;
}

async function getPaymentEmailRecipients(buyerStigmaId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const stigmaResult = await supabaseAdmin
    .from('stigmas')
    .select('user_id, payment_email, payment_email_verified_at')
    .eq('id', buyerStigmaId)
    .maybeSingle();

  if (stigmaResult.error || !stigmaResult.data?.user_id) {
    throw new Error('결제자 정보를 확인하지 못했습니다.');
  }

  const authUserResult = await supabaseAdmin.auth.admin.getUserById(stigmaResult.data.user_id as string);

  if (authUserResult.error) {
    throw new Error('결제자 계정 정보를 확인하지 못했습니다.');
  }

  const accountEmail = getUsableAccountEmail(authUserResult.data.user?.email);
  const recoveryEmail = stigmaResult.data.payment_email_verified_at
    ? decryptEmail(stigmaResult.data.payment_email as string | null)
    : '';

  return {
    accountEmail,
    recoveryEmail: recoveryEmail && recoveryEmail !== accountEmail ? recoveryEmail : '',
  };
}

function createPaymentMailBody(params: PaymentCompletionEmailParams, extraNotes: string[]) {
  const rows: PaymentCompletionEmailRow[] = [
    ['결제 항목', params.itemName],
    ...(params.rows ?? []),
    ['결제 금액', `${params.amount.toLocaleString('ko-KR')}원`],
    ['결제 일시', formatPaidAt(params.paidAt)],
    ['주문번호', params.orderNo],
  ];
  const rowHtml = rows
    .filter(([, value]) => Boolean(normalizeText(value === null || value === undefined ? '' : String(value))))
    .map(
      ([label, value]) =>
        `<tr><th style="width:150px;padding:12px 16px;background-color:#181818;color:#ffffff;text-align:left;font-weight:700">${escapeHtml(label)}</th><td style="padding:12px 16px;border:1px solid #d7d7d7;color:#181818">${escapeHtml(String(value))}</td></tr>`,
    )
    .join('');
  const notesHtml = [...(params.notes ?? []), ...extraNotes].map((note) => `<p>${escapeHtml(note)}</p>`).join('');

  return `<table style="width:100%;border-collapse:collapse">${rowHtml}</table>${notesHtml}`;
}

async function sendPaymentMail(to: string, title: string, body: string) {
  const sendResult = await getResendClient().emails.send({
    from: getMailFrom(),
    to,
    subject: `[데브허브] ${title}`,
    html: createMailHtml(title, body),
  });

  if (sendResult.error) {
    throw new Error(sendResult.error.message || '결제 완료 메일을 보내지 못했습니다.');
  }
}

export async function sendPaymentCompletionEmails(params: PaymentCompletionEmailParams) {
  const title = params.title || '결제가 완료되었습니다';
  const { accountEmail, recoveryEmail } = await getPaymentEmailRecipients(params.buyerStigmaId);
  const results = await Promise.allSettled([
    accountEmail ? sendPaymentMail(accountEmail, title, createPaymentMailBody(params, [])) : Promise.resolve(),
    recoveryEmail
      ? sendPaymentMail(recoveryEmail, title, createPaymentMailBody(params, RECOVERY_EMAIL_NOTES))
      : Promise.resolve(),
  ]);

  results.forEach((result) => {
    if (result.status === 'rejected') {
      console.error('[payment-completion-email] send error', result.reason);
    }
  });
}

export function schedulePaymentCompletionEmails(params: PaymentCompletionEmailParams) {
  after(async () => {
    try {
      await sendPaymentCompletionEmails(params);
    } catch (unknownError) {
      console.error('[payment-completion-email] error', unknownError);
    }
  });
}
