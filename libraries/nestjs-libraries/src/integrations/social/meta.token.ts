import { AuthService } from '@gitroom/helpers/auth/auth.service';

const META_PROVIDERS = new Set([
  'facebook',
  'instagram',
  'instagram-standalone',
  'threads',
]);
const ENCRYPTED_SECRET_PREFIX = 'secret:v1:';

export function encryptMetaProviderToken(provider: string, token: string) {
  if (
    !token ||
    !META_PROVIDERS.has(provider) ||
    token.startsWith(ENCRYPTED_SECRET_PREFIX)
  ) {
    return token;
  }
  return AuthService.encryptSecret(token);
}

export function decryptMetaProviderToken(token: string) {
  return token?.startsWith(ENCRYPTED_SECRET_PREFIX)
    ? AuthService.decryptSecret(token)
    : token;
}

/**
 * DesignerPRO addition. Upstream decrypts channel tokens in one place when a
 * channel is read (EncryptionService.decryptFields). Meta tokens written by
 * this fork carry an extra `secret:v1:` layer; unwrap it there too so every
 * upstream code path (automations, analytics, publishing) sees plain tokens.
 * Only rows whose provider is a Meta provider are touched: other credential
 * providers decrypt their own `secret:v1:` envelopes.
 */
export function unwrapMetaProviderTokens<T extends object>(
  row: T,
  fields: readonly (keyof T)[]
): T {
  const provider = (row as { providerIdentifier?: unknown })
    ?.providerIdentifier;
  if (typeof provider !== 'string' || !META_PROVIDERS.has(provider)) {
    return row;
  }
  const changed = { ...row };
  for (const field of fields) {
    const value = changed[field];
    if (typeof value === 'string') {
      changed[field] = decryptMetaProviderToken(value) as T[keyof T];
    }
  }
  return changed;
}
