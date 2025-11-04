const DEFAULT_COUNTRY_CODE = (import.meta.env.VITE_DEFAULT_COUNTRY_CODE as string | undefined) || '+212';

const normaliseCountryCode = (code: string) => {
  const digits = code.replace(/[^0-9]/g, '');
  return digits ? `+${digits}` : '';
};

const ensurePlus = (digits: string) => `+${digits.replace(/[^0-9]/g, '')}`;

export const normalizePhoneNumber = (rawPhone?: string | null): string | null => {
  if (!rawPhone) return null;

  const value = rawPhone.trim();
  if (!value) return null;

  if (value.startsWith('+')) {
    const digits = value.replace(/[^0-9]/g, '');
    return digits ? ensurePlus(digits) : null;
  }

  let digits = value.replace(/[^0-9]/g, '');
  if (!digits) return null;

  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  const countryCodeDigits = normaliseCountryCode(DEFAULT_COUNTRY_CODE).replace(/[^0-9]/g, '');

  if (countryCodeDigits && digits.startsWith(countryCodeDigits)) {
    return ensurePlus(digits);
  }

  if (digits.startsWith('0') && countryCodeDigits) {
    return ensurePlus(`${countryCodeDigits}${digits.slice(1)}`);
  }

  return ensurePlus(digits);
};

export const normalizePhoneForApi = (rawPhone?: string | null): string | undefined => {
  const normalised = normalizePhoneNumber(rawPhone ?? undefined);
  return normalised || undefined;
};
