import { getMailFrom, getResendClient } from '@/lib/clients/resend';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { createMailHtml } from '@/lib/notifications/mailTemplate';

type RequestBody = {
  email?: string | null;
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function successResponse() {
  return Response.json({ ok: true });
}

export async function POST(request: Request) {
  try {
    const requestBody = (await request.json()) as RequestBody;
    const email = requestBody.email?.trim().toLowerCase() ?? '';

    if (!email || !EMAIL_PATTERN.test(email)) {
      return Response.json(
        {
          title: '이메일 확인',
          errors: [!email ? '이메일을 입력해 주세요.' : '올바른 이메일 형식으로 입력해 주세요.'],
          fieldErrors: { email: !email ? '이메일을 입력해 주세요.' : '올바른 이메일 형식으로 입력해 주세요.' },
        },
        { status: 400 },
      );
    }

    const generateLinkResult = await getSupabaseAdmin().auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo: `${new URL(request.url).origin}/auth/reset-password` },
    });

    if (generateLinkResult.error || !generateLinkResult.data.properties.action_link) {
      console.info('[password-reset-mail] recovery link was not issued', generateLinkResult.error);
      return successResponse();
    }

    const sendResult = await getResendClient().emails.send({
      from: getMailFrom(),
      to: email,
      subject: '[데브허브] 비밀번호를 재설정해 주세요',
      html: createMailHtml(
        '데브허브 비밀번호 재설정',
        `<p>아래 버튼을 눌러 새 비밀번호를 설정해 주세요.</p><p style="text-align:center"><a href="${generateLinkResult.data.properties.action_link}" style="background-color:#eeb400;color:#181818;display:inline-block;padding:12px 23px;border-radius:12px;font-weight:bolder;text-decoration:none">비밀번호 재설정</a></p><p>본인이 요청하지 않았다면 이 이메일을 무시해 주세요. 기존 비밀번호는 변경되지 않습니다.</p>`,
      ),
    });

    if (sendResult.error) {
      console.error('[password-reset-mail] send error', sendResult.error);
    }

    return successResponse();
  } catch (unknownError) {
    console.error('[password-reset-mail] unexpected error', unknownError);
    return successResponse();
  }
}
