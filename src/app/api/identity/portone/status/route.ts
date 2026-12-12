import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { getChorogonBirthDate } from '@/lib/identity/chorogon';
import { getSessionClaims } from '@/lib/session/server';

export async function GET() {
  const sessionClaims = await getSessionClaims();

  if (!sessionClaims?.userId) {
    return NextResponse.json({ message: '로그인이 필요합니다.' }, { status: 401 });
  }

  const supabaseAdmin = getSupabaseAdmin();
  const { data: stigma, error: stigmaError } = await supabaseAdmin
    .from('stigmas')
    .select('id')
    .eq('user_id', sessionClaims.userId)
    .maybeSingle();

  if (stigmaError || !stigma) {
    return NextResponse.json({ message: '계정 정보를 확인하지 못했습니다.' }, { status: 500 });
  }

  const { data, error } = await supabaseAdmin
    .from('profile_identities')
    .select('name, birth_date, birth_date_dummy, gender, identity_verified_at')
    .eq('user_id', stigma.id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ message: '본인인증 상태 조회에 실패했습니다.' }, { status: 500 });
  }

  if (!data?.identity_verified_at || !data.name || (!data.birth_date && !data.birth_date_dummy) || !data.gender) {
    return NextResponse.json({
      exists: false,
      identity: null,
    });
  }

  const birthDate = getChorogonBirthDate(data);

  return NextResponse.json({
    exists: true,
    identity: {
      name: decrypt(String(data.name)),
      birth_date: birthDate,
      gender: decrypt(String(data.gender)),
      identity_verified_at: data.identity_verified_at,
    },
  });
}
