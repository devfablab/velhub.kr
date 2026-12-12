import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { getChorogonBirthDate } from '@/lib/identity/chorogon';

function isMinorAge(birthDate: string | null | undefined) {
  if (!birthDate) return false;
  const digits = birthDate.replace(/\D/g, '');
  if (digits.length !== 8) return false;

  const year = Number(digits.slice(0, 4));
  const month = Number(digits.slice(4, 6));
  const day = Number(digits.slice(6, 8));

  const today = new Date();
  const birthdayThisYear = new Date(today.getFullYear(), month - 1, day);

  let age = today.getFullYear() - year;
  if (today < birthdayThisYear) {
    age -= 1;
  }

  return age < 19;
}

export async function getAuthorState(stigmaId: string): Promise<{ isAuthor: boolean; isSettlementError?: boolean }> {
  const supabaseAdmin = getSupabaseAdmin();

  const identityResult = await supabaseAdmin
    .from('profile_identities')
    .select('id, birth_date, birth_date_dummy')
    .eq('user_id', stigmaId)
    .maybeSingle();

  if (identityResult.error || !identityResult.data) {
    return { isAuthor: false };
  }

  const settlementResult = await supabaseAdmin
    .from('chorogons_banque')
    .select('is_author, is_guardian_approved, status')
    .eq('chorogon_id', identityResult.data.id)
    .maybeSingle();

  if (!settlementResult.data || !settlementResult.data.is_author) {
    return { isAuthor: false };
  }

  if (settlementResult.data.status !== 'approved') {
    return { isAuthor: false, isSettlementError: true };
  }

  const identityBirthDate = getChorogonBirthDate(identityResult.data);
  const isMinor = isMinorAge(identityBirthDate);

  if (isMinor && settlementResult.data.is_guardian_approved !== true) {
    return { isAuthor: false };
  }

  return { isAuthor: true };
}
