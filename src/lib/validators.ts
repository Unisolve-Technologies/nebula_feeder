// Client-side checks that mirror the API's format rules. The server re-checks
// everything; these only give the admin faster feedback. Each returns an error
// message, or null when the value is acceptable.

const D = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
];
const P = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
];

function verhoeffValid(digits: string): boolean {
  let c = 0;
  [...digits].reverse().forEach((ch, i) => {
    c = D[c][P[i % 8][Number(ch)]];
  });
  return c === 0;
}

/** Spaces are allowed in what the admin types; strip them before sending. */
export const normalizeAadhaar = (v: string) => v.replace(/\s+/g, "");

export function validateAadhaar(value: string): string | null {
  const v = normalizeAadhaar(value);
  if (!/^[2-9]\d{11}$/.test(v)) return "Aadhaar must be 12 digits and start with 2 to 9.";
  return verhoeffValid(v) ? null : "This Aadhaar number is not valid (checksum failed).";
}

export const normalizePan = (v: string) => v.trim().toUpperCase();

export function validatePan(value: string): string | null {
  return /^[A-Z]{5}\d{4}[A-Z]$/.test(normalizePan(value))
    ? null
    : "PAN must look like ABCDE1234F.";
}

export const normalizeIfsc = (v: string) => v.trim().toUpperCase();

export function validateIfsc(value: string): string | null {
  return /^[A-Z]{4}0[A-Z0-9]{6}$/.test(normalizeIfsc(value))
    ? null
    : "IFSC must be 4 letters, a 0, then 6 letters or digits.";
}

export function validateBankAccount(value: string): string | null {
  return /^\d{9,18}$/.test(value.trim()) ? null : "Account number must be 9 to 18 digits.";
}

export function validateNickName(value: string): string | null {
  const len = value.trim().length;
  return len >= 3 && len <= 30 ? null : "Nick name must be 3 to 30 characters.";
}

/** `dob` is "YYYY-MM-DD". The host must be at least 18 today. */
export function validateDob(dob: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dob)) return "Enter a valid date of birth.";
  const [y, m, d] = dob.split("-").map(Number);
  const born = new Date(Date.UTC(y, m - 1, d));
  if (Number.isNaN(born.getTime()) || born.getUTCDate() !== d) return "Enter a valid date of birth.";
  const now = new Date();
  const eighteenth = new Date(Date.UTC(y + 18, m - 1, d));
  return eighteenth <= new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
    ? null
    : "The host must be at least 18 years old.";
}
