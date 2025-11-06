const DEFAULT_COUNTRY_CODE = process.env.DEFAULT_COUNTRY_CODE || process.env.WHATSAPP_DEFAULT_COUNTRY_CODE || '+212';

const normaliseCountryCode = (code) => {
  if (!code) return '';
  const digits = code.replace(/[^0-9]/g, '');
  if (!digits) return '';
  return `+${digits}`;
};

const ensureStartsWithPlus = (digits) => `+${digits.replace(/[^0-9]/g, '')}`;

const normalizePhoneNumber = (rawPhone) => {
  if (!rawPhone) return null;

  const value = String(rawPhone).trim();
  if (!value) return null;

  // Already in + format
  if (value.startsWith('+')) {
    const digits = value.replace(/[^0-9]/g, '');
    return digits ? ensureStartsWithPlus(digits) : null;
  }

  let digits = value.replace(/[^0-9]/g, '');
  if (!digits) return null;

  // Remove international dial prefix 00
  if (digits.startsWith('00')) {
    digits = digits.slice(2);
  }

  const countryCodeDigits = normaliseCountryCode(DEFAULT_COUNTRY_CODE).replace(/[^0-9]/g, '');

  if (countryCodeDigits && digits.startsWith(countryCodeDigits)) {
    return ensureStartsWithPlus(digits);
  }

  if (digits.startsWith('0') && countryCodeDigits) {
    return ensureStartsWithPlus(`${countryCodeDigits}${digits.slice(1)}`);
  }

  return ensureStartsWithPlus(digits);
};

module.exports = {
  normalizePhoneNumber
};
