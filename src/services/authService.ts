import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { supabase } from '../lib/supabase';

export type AppRole = 'customer' | 'owner' | 'rider' | 'super_admin';
export type LoginRole = 'customer' | 'owner' | 'rider';

export interface AppUser {
  id: string;
  phone: string;
  full_name: string;
  role: AppRole;
  status: 'active' | 'blocked';
  blocked_reason: string | null;
  preferred_lang: 'en' | 'ur';
}

export function normalizeAndValidatePkMobile(rawPhone: string): {
  ok: boolean;
  e164: string;
  error?: string;
} {
  const digits = String(rawPhone || '').replace(/\D/g, '');
  const national10 =
    digits.startsWith('92') && digits.length === 12
      ? digits.slice(2)
      : digits.startsWith('0') && digits.length === 11
      ? digits.slice(1)
      : digits;

  if (!national10.startsWith('3') || national10.length !== 10) {
    return {
      ok: false,
      e164: '',
      error: 'Enter a valid 10-digit Pakistani mobile number starting with 3.',
    };
  }

  const parsed = parsePhoneNumberFromString(national10, 'PK');
  if (
    !parsed ||
    parsed.country !== 'PK' ||
    !parsed.isValid() ||
    parsed.getType() !== 'MOBILE'
  ) {
    return {
      ok: false,
      e164: '',
      error: 'Enter a valid Pakistani mobile number.',
    };
  }

  const subscriber7 = national10.slice(3);
  if (
    /^(\d)\1{6}$/.test(subscriber7) ||
    subscriber7 === '1234567' ||
    subscriber7 === '7654321' ||
    subscriber7 === '0123456'
  ) {
    return {
      ok: false,
      e164: '',
      error: 'Repeated or fake digit patterns are not allowed.',
    };
  }

  return { ok: true, e164: parsed.number };
}

function humanizeAuthError(rawMessage: string, fallback: string): string {
  const msg = String(rawMessage || '').trim();
  if (!msg) return fallback;
  if (msg.includes('users_pk_mobile_check')) {
    return 'Invalid Pakistani mobile number format. Please check the number and try again.';
  }
  if (msg.includes('duplicate key') || msg.includes('23505')) {
    return 'An account with this detail already exists.';
  }
  return msg;
}

async function extractFunctionError(
  error: any,
  fallback: string
): Promise<string> {
  try {
    const body = await error?.context?.json?.();
    if (body?.error) return humanizeAuthError(body.error, fallback);
  } catch {
    // ignore JSON parse fallback
  }
  return humanizeAuthError(error?.message || '', fallback);
}

// Step 1: Validate phone & role BEFORE requesting/generating OTP
export async function requestOtp(phone: string, role?: LoginRole) {
  const checked = normalizeAndValidatePkMobile(phone);
  if (!checked.ok) {
    throw new Error(checked.error || 'Invalid Pakistani mobile number.');
  }

  const { data, error } = await supabase.functions.invoke('request-otp', {
    body: {
      phone: checked.e164,
      ...(role ? { role } : {}),
    },
  });

  if (error) {
    throw new Error(await extractFunctionError(error, 'Could not send OTP'));
  }
  if (!data?.ok) {
    throw new Error(humanizeAuthError(data?.error || '', 'Could not send OTP'));
  }

  return data as {
    ok: true;
    phone: string;
    isExistingUser: boolean;
    devHint?: string;
  };
}

// Step 2: Verify OTP, enforce 1-phone = 1-role, & establish Supabase session
export async function verifyOtpAndLogin(params: {
  phone: string;
  code: string;
  role?: LoginRole;
  fullName?: string;
}) {
  const checked = normalizeAndValidatePkMobile(params.phone);
  if (!checked.ok) {
    throw new Error(checked.error || 'Invalid Pakistani mobile number.');
  }

  const cleanCode = String(params.code || '').replace(/\D/g, '');
  if (!cleanCode) {
    throw new Error('Please enter the verification code.');
  }

  const { data, error } = await supabase.functions.invoke('verify-otp', {
    body: {
      ...params,
      phone: checked.e164,
      code: cleanCode,
    },
  });

  if (error) {
    throw new Error(await extractFunctionError(error, 'Verification failed'));
  }

  if (!data?.ok || !data?.session) {
    throw new Error(humanizeAuthError(data?.error || '', 'Invalid OTP'));
  }

  const user = data.user as AppUser;
  if (params.role && user?.role && user.role !== params.role) {
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    throw new Error(
      `This phone number is already registered as ${user.role} and cannot be used as ${params.role}.`
    );
  }

  const { error: sessionErr } = await supabase.auth.setSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token,
  });

  if (sessionErr) {
    throw new Error('Could not start your session. Please try again.');
  }

  return user;
}

// Step 3: Restore existing session cleanly without throwing on missing profile
export async function restoreSessionUser(): Promise<AppUser | null> {
  const { data: sessionData } = await supabase.auth.getSession();
  const authUser = sessionData?.session?.user;
  if (!authUser) return null;

  const { data: user, error } = await supabase
    .from('users')
    .select('id, phone, full_name, role, status, blocked_reason, preferred_lang')
    .eq('auth_user_id', authUser.id)
    .maybeSingle();

  if (error || !user) return null;
  return user as AppUser;
}

export async function updateUserFullName(userId: string, fullName: string) {
  const cleanName = fullName.trim();
  if (!cleanName || !userId) return;
  const { error } = await supabase
    .from('users')
    .update({ full_name: cleanName })
    .eq('id', userId);

  if (error) {
    throw new Error(humanizeAuthError(error.message, 'Could not update name.'));
  }
}

export async function logoutUser() {
  try {
    await supabase.auth.signOut({ scope: 'local' });
  } catch {
    // Ignore network/revocation errors so local state always clears
  }
}