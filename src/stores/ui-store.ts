"use client";

import { create } from "zustand";
import { DEFAULT_PROVIDER } from "@/lib/ai-providers";

type Theme = "light" | "dark" | "system";
export type FontSize = "small" | "medium" | "large";

interface UIState {
  theme: Theme;
  sidebarCollapsed: boolean;
  commandPaletteOpen: boolean;
  fontSize: FontSize;
  settingsLoaded: boolean;

  // AI provider
  aiProvider: string;
  aiModel: string;
  geminiApiKeySet: boolean;
  openaiApiKeySet: boolean;
  claudeApiKeySet: boolean;
  deepseekApiKeySet: boolean;
  qwenApiKeySet: boolean;
  geminiApiKeyMasked: string;
  openaiApiKeyMasked: string;
  claudeApiKeyMasked: string;
  deepseekApiKeyMasked: string;
  qwenApiKeyMasked: string;

  setTheme: (theme: Theme) => void;
  toggleSidebar: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  toggleCommandPalette: () => void;
  setFontSize: (size: FontSize) => void;
  setAiProvider: (provider: string) => void;
  setAiModel: (model: string) => void;
  setApiKey: (provider: string, key: string) => void;
  loadSettings: (settings: Record<string, unknown>) => void;
}

function saveSetting(key: string, value: string) {
  fetch("/api/settings", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ [key]: value }) }).catch(() => {});
}

export const useUIStore = create<UIState>()((set) => ({
  theme: "system",
  sidebarCollapsed: false,
  commandPaletteOpen: false,
  fontSize: "medium",
  settingsLoaded: false,

  aiProvider: DEFAULT_PROVIDER,
  aiModel: "",
  geminiApiKeySet: false,
  openaiApiKeySet: false,
  claudeApiKeySet: false,
  deepseekApiKeySet: false,
  qwenApiKeySet: false,
  geminiApiKeyMasked: "",
  openaiApiKeyMasked: "",
  claudeApiKeyMasked: "",
  deepseekApiKeyMasked: "",
  qwenApiKeyMasked: "",

  setTheme: (theme) => { set({ theme }); saveSetting("theme", theme); try { localStorage.setItem("devcockpit-theme", theme); } catch {} },
  toggleSidebar: () => set((s) => { const v = !s.sidebarCollapsed; saveSetting("sidebarCollapsed", String(v)); return { sidebarCollapsed: v }; }),
  setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
  toggleCommandPalette: () => set((s) => ({ commandPaletteOpen: !s.commandPaletteOpen })),
  setFontSize: (fontSize) => { set({ fontSize }); saveSetting("fontSize", fontSize); },
  setAiProvider: (aiProvider) => { set({ aiProvider }); saveSetting("aiProvider", aiProvider); },
  setAiModel: (aiModel) => { set({ aiModel }); saveSetting("aiModel", aiModel); },
  setApiKey: (provider, key) => {
    const keyMap: Record<string, unknown> = { gemini: "geminiApiKey", openai: "openaiApiKey", claude: "claudeApiKey", deepseek: "deepseekApiKey", qwen: "qwenApiKey" };
    const stateKey = keyMap[provider] as string;
    if (stateKey) {
      const setKey = `${stateKey}Set`;
      set({ [setKey]: Boolean(key), [`${stateKey}Masked`]: key ? `${key.slice(0, 4)}••••••••${key.slice(-4)}` : "" } as Partial<UIState>);
      saveSetting(stateKey, key);
    }
  },
  loadSettings: (settings) => set({
    theme: (() => { const t = (typeof settings.theme === "string" ? settings.theme : "system") as Theme; try { localStorage.setItem("devcockpit-theme", t); } catch {} return t; })(),
    sidebarCollapsed: settings.sidebarCollapsed === "true" || settings.sidebarCollapsed === true,
    fontSize: (typeof settings.fontSize === "string" ? settings.fontSize : "medium") as FontSize,
    aiProvider: typeof settings.aiProvider === "string" ? settings.aiProvider : DEFAULT_PROVIDER,
    aiModel: typeof settings.aiModel === "string" ? settings.aiModel : "",
    geminiApiKeySet: settings.geminiApiKeySet === true || settings.geminiApiKeySet === "true",
    openaiApiKeySet: settings.openaiApiKeySet === true || settings.openaiApiKeySet === "true",
    claudeApiKeySet: settings.claudeApiKeySet === true || settings.claudeApiKeySet === "true",
    deepseekApiKeySet: settings.deepseekApiKeySet === true || settings.deepseekApiKeySet === "true",
    qwenApiKeySet: settings.qwenApiKeySet === true || settings.qwenApiKeySet === "true",
    geminiApiKeyMasked: typeof settings.geminiApiKeyMasked === "string" ? settings.geminiApiKeyMasked : "",
    openaiApiKeyMasked: typeof settings.openaiApiKeyMasked === "string" ? settings.openaiApiKeyMasked : "",
    claudeApiKeyMasked: typeof settings.claudeApiKeyMasked === "string" ? settings.claudeApiKeyMasked : "",
    deepseekApiKeyMasked: typeof settings.deepseekApiKeyMasked === "string" ? settings.deepseekApiKeyMasked : "",
    qwenApiKeyMasked: typeof settings.qwenApiKeyMasked === "string" ? settings.qwenApiKeyMasked : "",
    settingsLoaded: true,
  }),
}));
