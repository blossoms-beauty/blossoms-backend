import { UnauthorizedException } from '@nestjs/common';
import { generateKeyPairSync, sign } from 'node:crypto';
import { verifyGoogleIdToken } from './google-token.util';

function makeSignedJwt(
  privateKey: ReturnType<typeof generateKeyPairSync>['privateKey'],
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
) {
  const h = Buffer.from(JSON.stringify(header)).toString('base64url');
  const p = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = sign('RSA-SHA256', Buffer.from(`${h}.${p}`, 'utf8'), privateKey);
  return `${h}.${p}.${sig.toString('base64url')}`;
}

describe('verifyGoogleIdToken', () => {
  const { publicKey, privateKey } = generateKeyPairSync('rsa', {
    modulusLength: 2048,
  });
  const jwk = {
    ...publicKey.export({ format: 'jwk' }),
    kid: 'test-key-1',
    alg: 'RS256',
    use: 'sig',
  };
  const loader = async () => [jwk];
  const futureExp = Math.floor(Date.now() / 1000) + 3600;

  it('verifies a valid RS256 Google ID token', async () => {
    const token = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-key-1', typ: 'JWT' },
      {
        iss: 'https://accounts.google.com',
        aud: 'client-123.apps.googleusercontent.com',
        sub: 'google-sub-999',
        email: 'sophie@example.co.uk',
        email_verified: true,
        name: 'Sophie Turner',
        picture: 'https://example.com/avatar.jpg',
        exp: futureExp,
      },
    );

    const payload = await verifyGoogleIdToken(
      token,
      ['client-123.apps.googleusercontent.com'],
      loader,
    );
    expect(payload.sub).toBe('google-sub-999');
    expect(payload.email).toBe('sophie@example.co.uk');
    expect(payload.name).toBe('Sophie Turner');
  });

  it('rejects audience mismatch', async () => {
    const token = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-key-1' },
      {
        iss: 'https://accounts.google.com',
        aud: 'wrong-client.apps.googleusercontent.com',
        sub: 'google-sub-999',
        email: 'sophie@example.co.uk',
        email_verified: true,
        exp: futureExp,
      },
    );

    await expect(
      verifyGoogleIdToken(
        token,
        ['client-123.apps.googleusercontent.com'],
        loader,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects tampered signature', async () => {
    const token = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-key-1' },
      {
        iss: 'https://accounts.google.com',
        aud: 'client-123.apps.googleusercontent.com',
        sub: 'google-sub-999',
        email: 'sophie@example.co.uk',
        email_verified: true,
        exp: futureExp,
      },
    );
    const tampered = `${token.slice(0, -4)}AAAA`;

    await expect(
      verifyGoogleIdToken(
        tampered,
        ['client-123.apps.googleusercontent.com'],
        loader,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('rejects unverified email', async () => {
    const token = makeSignedJwt(
      privateKey,
      { alg: 'RS256', kid: 'test-key-1' },
      {
        iss: 'https://accounts.google.com',
        aud: 'client-123.apps.googleusercontent.com',
        sub: 'google-sub-999',
        email: 'sophie@example.co.uk',
        email_verified: false,
        exp: futureExp,
      },
    );

    await expect(
      verifyGoogleIdToken(
        token,
        ['client-123.apps.googleusercontent.com'],
        loader,
      ),
    ).rejects.toThrow(UnauthorizedException);
  });
});
