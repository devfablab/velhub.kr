import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { getSessionClaims } from '@/lib/session/server';
import { getCurrentStigma } from '@/lib/session/utils';
import { IdentityProfileRow, serializeSettlementProfile, SettlementProfileRow } from '@/lib/settlement/profile';

export async function GET() {
  const sessionClaims = await getSessionClaims();

  if (!sessionClaims?.userId) {
    return NextResponse.json({ message: '로그인이 필요합니다.' }, { status: 401 });
  }

  const supabaseAdmin = getSupabaseAdmin();
  const currentStigma = await getCurrentStigma();

  if (!currentStigma) {
    return NextResponse.json({ message: '계정 정보를 확인하지 못했습니다.' }, { status: 500 });
  }

  const [identityResult, paymentEmailResult] = await Promise.all([
    supabaseAdmin
      .from('profile_identities')
      .select('id, name, birth_date, birth_date_dummy, gender, identity_verified_at')
      .eq('user_id', currentStigma.stigmaId)
      .maybeSingle(),
    supabaseAdmin
      .from('stigmas')
      .select('payment_email, payment_email_verified_at')
      .eq('user_id', sessionClaims.userId)
      .maybeSingle(),
  ]);

  if (identityResult.error || paymentEmailResult.error) {
    return NextResponse.json({ message: '정산 정보 조회에 실패했습니다.' }, { status: 500 });
  }

  const identityProfile = identityResult.data as unknown as (IdentityProfileRow & { id: string }) | null;
  const settlementResult = identityProfile
    ? await supabaseAdmin
        .from('chorogons_banque')
        .select(
          [
            'settlement_type',
            'resident_registration_number',
            'business_registration_number',
            'business_license',
            'business_income_code',
            'bank_code',
            'account_number',
            'account_holder',
            'account_verified_at',
            'company_name',
            'status',
          ].join(', '),
        )
        .eq('chorogon_id', identityProfile.id)
        .maybeSingle()
    : { data: null, error: null };

  if (settlementResult.error) {
    return NextResponse.json({ message: '정산 정보 조회에 실패했습니다.' }, { status: 500 });
  }

  const settlementProfile = settlementResult.data as unknown as SettlementProfileRow | null;

  let paymentEmail: string | null = null;

  if (paymentEmailResult.data?.payment_email) {
    try {
      paymentEmail = decrypt(String(paymentEmailResult.data.payment_email));
    } catch {
      return NextResponse.json({ message: '정산 정보 조회에 실패했습니다.' }, { status: 500 });
    }
  }

  return NextResponse.json({
    ...serializeSettlementProfile(identityProfile, settlementProfile),
    paymentEmail,
    isPaymentEmailLocked: Boolean(paymentEmailResult.data?.payment_email_verified_at),
  });
}
