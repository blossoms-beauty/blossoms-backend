import { UnauthorizedException } from '@nestjs/common';
import { createPublicKey, verify, type JsonWebKey } from 'node:crypto';

const GOOGLE_CERTS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const VALID_ISSUERS = new Set([
  'https://accounts.google.com',
  'accounts.google.com',
]);

export interface GoogleTokenPayload {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  given_name?: string;
  family_name?: string;
  picture?: string;
  aud: string;
  iss: string;
  exp: number;
}

interface GoogleJwk extends JsonWebKey {
  kid: string;
  alg?: string;
  use?: string;
}

let cachedKeys: { keys: GoogleJwk[]; expiresAt: number } | null = null;

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8');
  return JSON.parse(json) as T;
}

async function fetchGoogleJwks(forceRefresh = false): Promise<GoogleJwk[]> {
  if (!forceRefresh && cachedKeys && cachedKeys.expiresAt > Date.now()) {
    return cachedKeys.keys;
  }

  const response = await fetch(GOOGLE_CERTS_URL, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new UnauthorizedException('Unable to verify Google credentials right now');
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;

  const body = (await response.json()) as { keys?: GoogleJwk[] };
  const keys = Array.isArray(body.keys) ? body.keys : [];
  cachedKeys = {
    keys,
    expiresAt: Date.now() + Math.max(60, ttlSeconds) * 1000,
  };
  return keys;
}

export async function verifyGoogleIdToken(
  credential: string,
  allowedAudiences: string[],
  jwksLoader: (forceRefresh?: boolean) => Promise<GoogleJwk[]> = fetchGoogleJwks,
): Promise<GoogleTokenPayload> {
  const parts = credential.trim().split('.');
  if (parts.length !== 3) {
    throw new UnauthorizedException('Invalid Google credential format');
  }

  const [headerB64, payloadB64, signatureB64] = parts;

  let header: { alg?: string; kid?: string };
  let payload: GoogleTokenPayload;
  try {
    header = decodeBase64UrlJson(headerB64);
    payload = decodeBase64UrlJson(payloadB64);
  } catch {
    throw new UnauthorizedException('Malformed Google credential');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new UnauthorizedException('Unsupported Google token algorithm');
  }

  if (!VALID_ISSUERS.has(payload.iss)) {
    throw new UnauthorizedException('Invalid Google token issuer');
  }

  if (!allowedAudiences.includes(payload.aud)) {
    throw new UnauthorizedException('Google token audience mismatch');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp + 60 < nowSeconds) {
    throw new UnauthorizedException('Google sign-in token has expired');
  }

  let keys = await jwksLoader(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await jwksLoader(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new UnauthorizedException('Google signing key not found');
  }

  const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  const signature = Buffer.from(signatureB64, 'base64url');
  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf8');

  const valid = verify('RSA-SHA256', signingInput, publicKey, signature);
  if (!valid) {
    throw new UnauthorizedException('Invalid Google token signature');
  }

  if (!payload.sub || !payload.email || payload.email_verified !== true) {
    throw new UnauthorizedException(
      'Google account must have a verified email address',
    );
  }

  return payload;
}
