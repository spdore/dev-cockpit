import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";

/**
 * Secrets are encrypted on the server with AES-256-GCM.
 *
 * The key is deliberately kept outside SQLite. Deployments should provide
 * DEVCOCKPIT_SECRET (or DEVCOCKPIT_SECRET_FILE). For local development we
 * create a random per-installation key in the ignored database directory so
 * a copied database file does not contain the key needed to decrypt it.
 */
const CURRENT_PREFIX = "v3";
const LEGACY_V2_PREFIX = "v2";
const LEGACY_XOR_KEY = "devcockpit-k3y";
const LEGACY_V2_SECRET = "devcockpit-local-secret-change-me";

let cachedLocalSecret: string | undefined;

function secretFilePath(): string {
  const configured = process.env.DEVCOCKPIT_SECRET_FILE?.trim();
  if (configured) return path.resolve(configured);
  const dataDir = process.env.DEVCOCKPIT_DATA_DIR?.trim()
    ? path.resolve(process.env.DEVCOCKPIT_DATA_DIR)
    : path.join(process.cwd(), "database");
  return path.join(dataDir, ".devcockpit-secret");
}

function localSecret(): string {
  if (cachedLocalSecret) return cachedLocalSecret;
  const filePath = secretFilePath();
  fs.mkdirSync(path.dirname(filePath), { recursive: true });

  try {
    const existing = fs.readFileSync(filePath, "utf8").trim();
    if (existing.length >= 32) {
      cachedLocalSecret = existing;
      return existing;
    }
  } catch {
    // The file is created below.
  }

  const generated = randomBytes(32).toString("base64url");
  try {
    fs.writeFileSync(filePath, generated, { encoding: "utf8", mode: 0o600, flag: "wx" });
    cachedLocalSecret = generated;
    return generated;
  } catch (error) {
    // Another worker may have initialized the file between read and write.
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
    const existing = fs.readFileSync(filePath, "utf8").trim();
    if (existing.length < 32) throw new Error("无法初始化本地密钥文件");
    cachedLocalSecret = existing;
    return existing;
  }
}

function configuredSecret(): string {
  return process.env.DEVCOCKPIT_SECRET?.trim() || localSecret();
}

function encryptionKey(secret: string): Buffer {
  return createHash("sha256").update(secret, "utf8").digest();
}

function decryptPayload(value: string, secret: string): string | null {
  const parts = value.split(":");
  if (parts.length !== 4) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(secret), Buffer.from(parts[1]!, "base64url"));
    decipher.setAuthTag(Buffer.from(parts[2]!, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(parts[3]!, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

function isProbablyBase64(value: string): boolean {
  return value.length >= 8 && value.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(value);
}

function decryptLegacy(value: string): string {
  if (!isProbablyBase64(value)) return value;
  try {
    const text = Buffer.from(value, "base64").toString("utf8");
    const result = Array.from(text, (char, index) => String.fromCharCode(char.charCodeAt(0) ^ LEGACY_XOR_KEY.charCodeAt(index % LEGACY_XOR_KEY.length))).join("");
    // Invalid UTF-8 / arbitrary plaintext should not be mistaken for a key.
    if (!result || /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(result)) return value;
    return result;
  } catch {
    return value;
  }
}

/** Server-only encryption. Raw values never leave this module. */
export function encryptSecret(value: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(configuredSecret()), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [CURRENT_PREFIX, iv.toString("base64url"), tag.toString("base64url"), encrypted.toString("base64url")].join(":");
}

/** Decrypt current values and the two formats used by older releases. */
export function decryptSecret(value: string): string {
  if (!value) return "";
  const parts = value.split(":");
  if (parts[0] === CURRENT_PREFIX) return decryptPayload(value, configuredSecret()) ?? "";
  if (parts[0] === LEGACY_V2_PREFIX) {
    return decryptPayload(value, configuredSecret())
      ?? decryptPayload(value, LEGACY_V2_SECRET)
      ?? "";
  }
  return decryptLegacy(value);
}

export function needsSecretMigration(value: string): boolean {
  return Boolean(value) && !value.startsWith(`${CURRENT_PREFIX}:`);
}

export function maskSecret(value: string): string {
  if (!value) return "";
  if (value.length <= 8) return "•".repeat(Math.max(4, value.length));
  return `${value.slice(0, 4)}••••••••${value.slice(-4)}`;
}
