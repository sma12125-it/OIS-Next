import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import type { ApiEnv } from '@ois/config';

const CIPHERTEXT_PREFIX = 'ois-enc:v1';
const IV_BYTES = 12;
const KEY_BYTES = 32;
const KEY_ID_PATTERN = /^[a-zA-Z0-9_-]{1,32}$/;

export type SecretBoxErrorCode =
  | 'encryption_key_missing'
  | 'encryption_key_invalid'
  | 'encryption_key_mismatch'
  | 'decryption_failed';

export class SecretBoxError extends Error {
  readonly code: SecretBoxErrorCode;
  readonly statusCode: number;

  constructor(code: SecretBoxErrorCode, message: string, statusCode = 503, cause?: unknown) {
    super(message, cause !== undefined ? { cause: cause } : undefined);
    this.name = 'SecretBoxError';
    this.code = code;
    this.statusCode = statusCode;
  }
}

export interface EncryptionStatus {
  configured: boolean;
  valid: boolean;
  keyId: string | null;
  message: string;
}

export interface SecretBox {
  getStatus(): EncryptionStatus;
  encrypt(plaintext: string, aadContext: string): { ciphertext: string; keyId: string };
  decrypt(
    ciphertext: string,
    aadContext: string,
  ): { plaintext: string; keyId: string; needsRotation: boolean };
}

export function parseEncryptionKeyMaterial(rawKey: string): Buffer {
  const trimmed = rawKey.trim();
  if (!trimmed) {
    throw new SecretBoxError(
      'encryption_key_missing',
      'Server encryption key (OIS_ENCRYPTION_KEY) is not configured.',
      503,
    );
  }

  if (trimmed.startsWith('hex:')) {
    const hexBody = trimmed.slice(4).trim();
    if (!/^[0-9a-fA-F]{64}$/.test(hexBody)) {
      throw new SecretBoxError(
        'encryption_key_invalid',
        'OIS_ENCRYPTION_KEY with hex: prefix must contain exactly 64 hexadecimal characters (32 bytes).',
        503,
      );
    }
    return Buffer.from(hexBody, 'hex');
  }

  if (/^[0-9a-fA-F]{64}$/.test(trimmed)) {
    return Buffer.from(trimmed, 'hex');
  }

  const base64Body = trimmed.startsWith('base64:') ? trimmed.slice(7).trim() : trimmed;
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(base64Body)) {
    const decoded = Buffer.from(base64Body, 'base64');
    if (decoded.length === KEY_BYTES && decoded.toString('base64').replace(/=+$/, '') === base64Body.replace(/=+$/, '')) {
      return decoded;
    }
  }

  throw new SecretBoxError(
    'encryption_key_invalid',
    'OIS_ENCRYPTION_KEY is invalid. Supply a 32-byte key encoded as 64 hex characters or 44-character base64.',
    503,
  );
}

function parsePreviousKeys(rawPrevious?: string): Map<string, Buffer> {
  const map = new Map<string, Buffer>();
  if (!rawPrevious || !rawPrevious.trim()) {
    return map;
  }

  const entries = rawPrevious
    .split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

  for (const entry of entries) {
    const eqIdx = entry.indexOf('=');
    if (eqIdx > 0) {
      const keyId = entry.slice(0, eqIdx).trim();
      const keyValue = entry.slice(eqIdx + 1).trim();
      if (!KEY_ID_PATTERN.test(keyId)) {
        throw new SecretBoxError(
          'encryption_key_invalid',
          `Invalid previous encryption key identifier "${keyId}".`,
          503,
        );
      }
      map.set(keyId, parseEncryptionKeyMaterial(keyValue));
    } else {
      map.set('prev', parseEncryptionKeyMaterial(entry));
    }
  }

  return map;
}

export function createSecretBoxFromEnv(
  env: Pick<ApiEnv, 'OIS_ENCRYPTION_KEY' | 'OIS_ENCRYPTION_KEY_ID' | 'OIS_ENCRYPTION_PREVIOUS_KEYS'>,
): SecretBox {
  const rawKey = env.OIS_ENCRYPTION_KEY?.trim();
  const rawKeyId = env.OIS_ENCRYPTION_KEY_ID?.trim() || 'k1';

  let primaryKey: Buffer | null = null;
  let configError: SecretBoxError | null = null;
  let previousKeys = new Map<string, Buffer>();

  if (!rawKey) {
    configError = new SecretBoxError(
      'encryption_key_missing',
      'OIS_ENCRYPTION_KEY is not configured. Encrypted provider API key persistence is disabled until a 32-byte server encryption key is provided.',
      503,
    );
  } else if (!KEY_ID_PATTERN.test(rawKeyId)) {
    configError = new SecretBoxError(
      'encryption_key_invalid',
      'OIS_ENCRYPTION_KEY_ID must contain 1-32 alphanumeric, underscore, or hyphen characters.',
      503,
    );
  } else {
    try {
      primaryKey = parseEncryptionKeyMaterial(rawKey);
      previousKeys = parsePreviousKeys(env.OIS_ENCRYPTION_PREVIOUS_KEYS);
    } catch (error) {
      configError =
        error instanceof SecretBoxError
          ? error
          : new SecretBoxError(
              'encryption_key_invalid',
              'OIS_ENCRYPTION_KEY configuration is invalid.',
              503,
              error,
            );
    }
  }

  return {
    getStatus(): EncryptionStatus {
      if (!rawKey) {
        return {
          configured: false,
          valid: false,
          keyId: null,
          message:
            'OIS_ENCRYPTION_KEY is not configured. Set a 32-byte server encryption key to save provider API keys securely.',
        };
      }

      if (configError || !primaryKey) {
        return {
          configured: true,
          valid: false,
          keyId: null,
          message:
            configError?.message ??
            'OIS_ENCRYPTION_KEY is invalid. Stored API keys cannot be encrypted or decrypted.',
        };
      }

      return {
        configured: true,
        valid: true,
        keyId: rawKeyId,
        message: `AES-256-GCM encryption active (key ID: ${rawKeyId}).`,
      };
    },

    encrypt(plaintext: string, aadContext: string): { ciphertext: string; keyId: string } {
      if (configError || !primaryKey) {
        throw (
          configError ??
          new SecretBoxError(
            'encryption_key_missing',
            'OIS_ENCRYPTION_KEY is required to encrypt secrets.',
            503,
          )
        );
      }

      const iv = randomBytes(IV_BYTES);
      const cipher = createCipheriv('aes-256-gcm', primaryKey, iv);
      cipher.setAAD(Buffer.from(aadContext, 'utf8'));

      const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
      const authTag = cipher.getAuthTag();

      const serialized = [
        CIPHERTEXT_PREFIX,
        rawKeyId,
        iv.toString('base64url'),
        authTag.toString('base64url'),
        encrypted.toString('base64url'),
      ].join(':');

      return {
        ciphertext: serialized,
        keyId: rawKeyId,
      };
    },

    decrypt(
      ciphertext: string,
      aadContext: string,
    ): { plaintext: string; keyId: string; needsRotation: boolean } {
      if (configError || !primaryKey) {
        throw (
          configError ??
          new SecretBoxError(
            'encryption_key_missing',
            'OIS_ENCRYPTION_KEY is required to decrypt stored secrets.',
            503,
          )
        );
      }

      const parts = ciphertext.split(':');
      if (parts.length !== 6 || `${parts[0]}:${parts[1]}` !== CIPHERTEXT_PREFIX) {
        throw new SecretBoxError(
          'decryption_failed',
          'Stored encrypted credential format is unrecognized or corrupted.',
          500,
        );
      }

      const [, , keyId, ivPart, tagPart, dataPart] = parts;
      if (!keyId || !ivPart || !tagPart || !dataPart) {
        throw new SecretBoxError(
          'decryption_failed',
          'Stored encrypted credential payload is incomplete.',
          500,
        );
      }

      let candidateKey: Buffer | undefined;
      let needsRotation = false;

      if (keyId === rawKeyId) {
        candidateKey = primaryKey;
      } else if (previousKeys.has(keyId)) {
        candidateKey = previousKeys.get(keyId);
        needsRotation = true;
      } else if (previousKeys.size === 1 && previousKeys.has('prev')) {
        candidateKey = previousKeys.get('prev');
        needsRotation = true;
      }

      if (!candidateKey) {
        throw new SecretBoxError(
          'encryption_key_mismatch',
          `Stored credential was encrypted with key "${keyId}", which does not match the active or previous encryption keys.`,
          503,
        );
      }

      try {
        const iv = Buffer.from(ivPart, 'base64url');
        const authTag = Buffer.from(tagPart, 'base64url');
        const encrypted = Buffer.from(dataPart, 'base64url');

        const decipher = createDecipheriv('aes-256-gcm', candidateKey, iv);
        decipher.setAAD(Buffer.from(aadContext, 'utf8'));
        decipher.setAuthTag(authTag);

        const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()]);
        return {
          plaintext: decrypted.toString('utf8'),
          keyId,
          needsRotation,
        };
      } catch (error) {
        throw new SecretBoxError(
          'decryption_failed',
          'Unable to decrypt stored provider credential. Verify OIS_ENCRYPTION_KEY matches the key used to save it.',
          503,
          error,
        );
      }
    },
  };
}

export function redactSecrets(
  input: string,
  knownSecrets: ReadonlyArray<string | null | undefined> = [],
): string {
  let sanitized = input;

  for (const secret of knownSecrets) {
    if (typeof secret === 'string') {
      const trimmed = secret.trim();
      if (trimmed.length >= 4) {
        sanitized = sanitized.split(trimmed).join('[REDACTED]');
      }
    }
  }

  sanitized = sanitized
    .replace(/\bBearer\s+[A-Za-z0-9._~+/=-]+/gi, 'Bearer [REDACTED]')
    .replace(/\bsk-[A-Za-z0-9_-]{8,}\b/g, '[REDACTED]')
    .replace(/\bAIza[0-9A-Za-z_-]{16,}\b/g, '[REDACTED]')
    .replace(/postgres(?:ql)?:\/\/[^\s'"]+/gi, 'postgresql://[REDACTED]');

  return sanitized;
}
