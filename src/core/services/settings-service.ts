/** User settings service. Secrets are only read by server-side callers. */
import type { SettingsRepository } from "@/core/repositories/settings-repository";
import type { AuditRepository } from "@/core/repositories/audit-repository";
import { decryptSecret, encryptSecret, maskSecret, needsSecretMigration } from "./secret-store";

const API_KEY_KEYS = ["geminiApiKey", "openaiApiKey", "claudeApiKey", "deepseekApiKey", "qwenApiKey"] as const;
const PUBLIC_KEYS = new Set(["theme", "sidebarCollapsed", "fontSize", "aiProvider", "aiModel"]);
type ApiKeyKey = (typeof API_KEY_KEYS)[number];

export class SettingsService {
  constructor(private readonly settingsRepo: SettingsRepository, private readonly auditRepo?: AuditRepository) {
    this.migrateLegacyApiKeys();
  }

  /** Upgrade XOR/v2 values without returning the plaintext to the caller. */
  migrateLegacyApiKeys(): void {
    const raw = this.settingsRepo.findAll();
    const migrated: Record<string, string> = {};
    for (const key of API_KEY_KEYS) {
      const stored = raw[key];
      if (!stored || !needsSecretMigration(stored)) continue;
      const decrypted = decryptSecret(stored);
      if (decrypted) migrated[key] = encryptSecret(decrypted);
    }
    if (Object.keys(migrated).length) this.settingsRepo.saveBatch(migrated);
  }

  getPublicSettings(): Record<string, string | boolean> {
    const raw = this.settingsRepo.findAll();
    const result: Record<string, string | boolean> = {};
    for (const key of PUBLIC_KEYS) if (raw[key] !== undefined) result[key] = raw[key]!;
    for (const key of API_KEY_KEYS) {
      const value = raw[key] ? decryptSecret(raw[key]!) : "";
      result[`${key}Set`] = Boolean(value);
      result[`${key}Masked`] = maskSecret(value);
    }
    return result;
  }

  getApiKey(provider: string): string | null {
    const key = `${provider}ApiKey` as ApiKeyKey;
    if (!API_KEY_KEYS.includes(key)) return null;
    const raw = this.settingsRepo.find(key);
    return raw ? decryptSecret(raw) || null : null;
  }

  hasApiKey(provider: string): boolean {
    return Boolean(this.getApiKey(provider));
  }

  saveSettings(settings: Record<string, unknown>): void {
    const clean: Record<string, string> = {};
    for (const key of PUBLIC_KEYS) {
      const value = settings[key];
      if (typeof value === "string") clean[key] = value;
    }
    for (const key of API_KEY_KEYS) {
      if (!(key in settings)) continue;
      const value = settings[key];
      if (typeof value !== "string") continue;
      clean[key] = value.trim() ? encryptSecret(value.trim()) : "";
    }
    this.settingsRepo.saveBatch(clean);
    if (Object.keys(clean).length) this.auditRepo?.record("update", "settings", null, undefined, { keys: Object.keys(clean) });
  }
}

export { API_KEY_KEYS };
