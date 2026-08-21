import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { decryptSecret, encryptSecret, maskSecret } from "@/core/services/secret-store";
import { SettingsService } from "@/core/services/settings-service";
import { getProvider, resolveModel } from "@/lib/ai-providers";

function legacyEncrypt(value: string): string {
  const key = "devcockpit-k3y";
  let result = "";
  for (let index = 0; index < value.length; index += 1) {
    result += String.fromCharCode(value.charCodeAt(index) ^ key.charCodeAt(index % key.length));
  }
  return Buffer.from(result, "utf8").toString("base64");
}

describe("secret handling", () => {
  const previousSecret = process.env.DEVCOCKPIT_SECRET;

  beforeEach(() => {
    process.env.DEVCOCKPIT_SECRET = "unit-test-secret-that-is-not-a-user-key";
  });

  afterEach(() => {
    if (previousSecret === undefined) delete process.env.DEVCOCKPIT_SECRET;
    else process.env.DEVCOCKPIT_SECRET = previousSecret;
  });

  it("encrypts with authenticated encryption and never returns the raw value", () => {
    const raw = "unit-api-key-123456";
    const encrypted = encryptSecret(raw);
    expect(encrypted).toMatch(/^v3:/);
    expect(encrypted).not.toContain(raw);
    expect(decryptSecret(encrypted)).toBe(raw);
    expect(maskSecret(raw)).not.toContain(raw);
  });

  it("reads the legacy XOR format so existing settings can be migrated", () => {
    const raw = "legacy-api-key-123456";
    expect(decryptSecret(legacyEncrypt(raw))).toBe(raw);
  });

  it("stores settings encrypted and exposes only masked metadata", () => {
    const values = new Map<string, string>();
    const repository = {
      findAll: () => Object.fromEntries(values),
      find: (key: string) => values.get(key),
      saveBatch: (batch: Record<string, string>) => Object.entries(batch).forEach(([key, value]) => values.set(key, value)),
    };
    const audit = { record: vi.fn() };
    const service = new SettingsService(repository as never, audit as never);

    service.saveSettings({ geminiApiKey: "unit-api-key-123456", theme: "dark" });

    const stored = values.get("geminiApiKey") ?? "";
    expect(stored).toMatch(/^v3:/);
    expect(stored).not.toContain("unit-api-key-123456");
    expect(service.getApiKey("gemini")).toBe("unit-api-key-123456");
    const publicSettings = service.getPublicSettings();
    expect(publicSettings.geminiApiKeySet).toBe(true);
    expect(publicSettings.geminiApiKeyMasked).toBe("unit••••••••3456");
    expect(JSON.stringify(publicSettings)).not.toContain("unit-api-key-123456");
    expect(audit.record).toHaveBeenCalledWith("update", "settings", null, undefined, { keys: ["theme", "geminiApiKey"] });
  });
});

describe("official provider request shapes", () => {
  const apiKey = "unit-provider-secret";

  it.each(["gemini", "openai", "claude", "deepseek", "qwen"])("keeps the %s key out of the URL", (key) => {
    const provider = getProvider(key)!;
    const request = provider.buildRequest(provider.defaultModel, apiKey, "system", "hello");
    const headers = request.init.headers as Record<string, string>;
    expect(request.url).not.toContain(apiKey);
    expect(request.url).not.toContain("key=");
    expect(JSON.stringify(request.init.body)).not.toContain(apiKey);
    expect(headers["Content-Type"]).toBe("application/json");
    expect(headers.Accept).toBe("text/event-stream");
  });

  it("uses the documented authentication header for every provider", () => {
    const expected: Record<string, string> = {
      gemini: "x-goog-api-key",
      openai: "Authorization",
      claude: "x-api-key",
      deepseek: "Authorization",
      qwen: "Authorization",
    };
    for (const [key, header] of Object.entries(expected)) {
      const provider = getProvider(key)!;
      const headers = provider.buildRequest(provider.defaultModel, apiKey, "system", "hello").init.headers as Record<string, string>;
      expect(headers[header]).toBe(key === "openai" || key === "deepseek" || key === "qwen" ? `Bearer ${apiKey}` : apiKey);
    }
    expect((getProvider("claude")!.buildRequest("claude-haiku-4-5-20251001", apiKey, "system", "hello").init.headers as Record<string, string>)["anthropic-version"]).toBe("2023-06-01");
  });

  it("enables streaming for every provider and includes Qwen usage metadata", () => {
    for (const key of ["openai", "deepseek", "qwen"]) {
      const request = getProvider(key)!.buildRequest(getProvider(key)!.defaultModel, apiKey, "system", "hello");
      expect(JSON.parse(request.init.body as string).stream).toBe(true);
    }
    const qwenBody = JSON.parse(getProvider("qwen")!.buildRequest("qwen-plus", apiKey, "system", "hello").init.body as string);
    expect(qwenBody.stream_options).toEqual({ include_usage: true });
    expect(JSON.parse(getProvider("claude")!.buildRequest("claude-haiku-4-5-20251001", apiKey, "system", "hello").init.body as string).stream).toBe(true);
  });

  it("falls back to a registered model instead of accepting arbitrary model input", () => {
    const provider = getProvider("gemini")!;
    expect(resolveModel(provider, "https://attacker.invalid/model")).toBe(provider.defaultModel);
    expect(resolveModel(provider, provider.models[1])).toBe(provider.models[1]);
  });
});
