/** Sync codes: 24 characters of Crockford base32 (no I, L, O or U), made by the server. */
import { latinDigits } from '@/lib/format';

/** Reads what a person types or pastes: any case, spaces, dashes, Persian digits, O for 0, I or L for 1. */
export function normalizeCode(input: string): string | null {
  const code = latinDigits(input)
    .toUpperCase()
    .replace(/[^0-9A-Z]/g, '')
    .replace(/O/g, '0')
    .replace(/[IL]/g, '1');
  return /^[0-9A-HJKMNP-TV-Z]{24}$/.test(code) ? code : null;
}

/** "ABCD-EFGH-…" for reading and copying. */
export const formatCode = (code: string): string => code.match(/.{1,4}/g)?.join('-') ?? code;
