/**
 * Sync codes: 24 characters of Crockford base32 (120 random bits), made here. The database holds
 * only their SHA-256, so reading it does not let anyone in.
 */
import { HttpError } from './http';

const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'; // no I, L, O, U
const CODE = /^[0-9A-HJKMNP-TV-Z]{24}$/;

export function randomCode(): string {
  // 256 is a multiple of 32, so masking keeps every character equally likely.
  return Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => ALPHABET[b & 31]).join('');
}

export async function hashCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The account a request's code belongs to, or 401. */
export async function authenticate(request: Request, env: Env): Promise<string> {
  const code = (request.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '').trim();
  if (!CODE.test(code)) throw new HttpError(401, 'invalid_code');
  const id = await hashCode(code);
  if (!(await env.DB.prepare('SELECT 1 FROM account WHERE id = ?1').bind(id).first())) throw new HttpError(401, 'invalid_code');
  return id;
}
