import crypto from 'crypto';
import { getSupabaseAdmin } from '@/lib/clients/supabase';
import { decrypt } from '@/lib/encryption/decrypt';
import { normalizeText } from '@/lib/utils';

export async function getPaymentCustomerName(authUserId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const stigmaResult = await supabaseAdmin
    .from('stigmas')
    .select('payment_email')
    .eq('user_id', authUserId)
    .maybeSingle();

  if (stigmaResult.error) {
    console.error(stigmaResult.error);
    throw new Error('사용자 정보를 확인하지 못했습니다.');
  }

  if (!stigmaResult.data?.payment_email) {
    return null;
  }

  const customerName = normalizeText(decrypt(stigmaResult.data.payment_email)).slice(0, 64);

  if (!customerName) {
    return null;
  }

  return customerName;
}

export async function getPaymentCustomerPhone(authUserId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const stigmaResult = await supabaseAdmin
    .from('stigmas')
    .select('payment_phone')
    .eq('user_id', authUserId)
    .maybeSingle();

  if (stigmaResult.error) {
    console.error(stigmaResult.error);
    throw new Error('본인인증 정보를 확인하지 못했습니다.');
  }

  if (!stigmaResult.data?.payment_phone) {
    return null;
  }

  return String(decrypt(stigmaResult.data.payment_phone)).replace(/\D/g, '');
}

export async function getPaymentCustomerRealName(authUserId: string) {
  const supabaseAdmin = getSupabaseAdmin();
  const stigmaResult = await supabaseAdmin.from('stigmas').select('id').eq('user_id', authUserId).maybeSingle();

  if (stigmaResult.error) {
    console.error(stigmaResult.error);
    throw new Error('계정 정보를 확인하지 못했습니다.');
  }

  if (!stigmaResult.data) {
    return null;
  }

  const identityResult = await supabaseAdmin
    .from('profile_identities')
    .select('name')
    .eq('user_id', stigmaResult.data.id)
    .maybeSingle();

  if (identityResult.error) {
    console.error(identityResult.error);
    throw new Error('본인인증 정보를 확인하지 못했습니다.');
  }

  if (!identityResult.data?.name) {
    return null;
  }

  return normalizeText(decrypt(identityResult.data.name)).slice(0, 64) || null;
}

export async function getPaymentCustomer(authUserId: string) {
  const [paymentEmail, name, phoneNumber] = await Promise.all([
    getPaymentCustomerName(authUserId),
    getPaymentCustomerRealName(authUserId),
    getPaymentCustomerPhone(authUserId),
  ]);

  if (!paymentEmail || !name || !phoneNumber) {
    return null;
  }

  return {
    name,
    email: paymentEmail,
    phoneNumber,
  };
}

export function createCustomerKey(authUserId: string) {
  const customerKeyHash = crypto.createHash('sha256').update(authUserId).digest('hex');
  return `user_${customerKeyHash}`;
}
