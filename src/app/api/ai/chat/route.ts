/**
 * POST /api/ai/chat — Multi-provider SSE proxy.
 *
 * Routes to Gemini / OpenAI / Claude / DeepSeek / Qwen based on user settings.
 * Streams tokens back to the client in a unified SSE format.
 */
import { NextRequest } from "next/server";
import { AI_SYSTEM_PROMPT } from "@/shared/config";
import { getProvider, DEFAULT_PROVIDER, resolveModel } from "@/lib/ai-providers";
import { settingsService } from "@/core/services/service-factory";

export async function POST(req: NextRequest) {
  let body: { message?: string; provider?: string; model?: string } = {};
  try {
    body = await req.json();
    if (!body.message?.trim()) return sseError("请输入消息");
    if (body.message.length > 50000) return sseError("消息长度不能超过 50000 个字符");
  } catch {
    return sseError("请求格式错误");
  }

  const provider = getProvider(body.provider || DEFAULT_PROVIDER);
  if (!provider) return sseError(`不支持的 AI 提供商: ${body.provider}`);
  const apiKey = settingsService.getApiKey(provider.key);
  if (!apiKey) return sseError(`请在设置中配置 ${provider.name} API Key`);

  const model = resolveModel(provider, body.model);
  const userMsg = body.message || "";

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      let fullText = "";
      try {
        const { url, init } = provider.buildRequest(model, apiKey, AI_SYSTEM_PROMPT, userMsg);
        const apiRes = await fetch(url, init);

        if (!apiRes.ok) {
          let errMsg = `${provider.name} API 错误 (${apiRes.status})`;
          try {
            const ej = await apiRes.json() as { error?: { message?: unknown } | string; message?: unknown };
            const providerMessage = typeof ej?.error === "string" ? ej.error : ej?.error && typeof ej.error === "object" ? ej.error.message : ej?.message;
            if (typeof providerMessage === "string" && providerMessage.trim()) errMsg = providerMessage;
          } catch {}
          enqueue(controller, encoder, { type: "error", error: redactProviderError(errMsg, apiKey) });
          controller.close();
          return;
        }
        if (!apiRes.body) { enqueue(controller, encoder, { type: "error", error: "空响应" }); controller.close(); return; }

        const reader = apiRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let jsonStarted = false;
        let sentLength = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            const jsonStr = line.slice(6).trim();
            if (!jsonStr || jsonStr === "[DONE]") continue;
            try {
              const chunk = JSON.parse(jsonStr) as Record<string, unknown>;
              const streamError = chunk.type === "error" && chunk.error && typeof chunk.error === "object"
                ? (chunk.error as { message?: unknown }).message
                : undefined;
              if (typeof streamError === "string") {
                enqueue(controller, encoder, { type: "error", error: redactProviderError(streamError, apiKey) });
                return;
              }
              const text = provider.parseToken(chunk);
              if (!text) continue;
              fullText += text;

              if (!jsonStarted) {
                const m = fullText.match(/\{\s*"(?:reply|action|actions)"/);
                if (m && m.index !== undefined) {
                  jsonStarted = true;
                  const preJson = fullText.substring(sentLength, m.index);
                  if (preJson) enqueue(controller, encoder, { type: "token", text: preJson });
                } else {
                  enqueue(controller, encoder, { type: "token", text });
                  sentLength = fullText.length;
                }
              }
            } catch { /* skip */ }
          }
        }
        // Parse JSON actions
        const jsonMatch = fullText.match(/\{[\s\S]*\}/);
        let reply = fullText.trim();
        let displayText = reply;
        let actionPayload: Record<string, unknown> = { type: "none", entity: "none", data: {} };
        if (jsonMatch) {
          try {
            const parsed = JSON.parse(jsonMatch[0]);
            reply = parsed.reply || reply;
            const jsonIdx = fullText.indexOf(jsonMatch[0]);
            displayText = jsonIdx > 0 ? fullText.substring(0, jsonIdx).trim() : reply;
            const rawActions = (parsed.actions || (parsed.action ? [parsed.action] : [])) as Array<{ type: string; entity: string; data: Record<string, unknown> }>;
            const validActions = rawActions.filter(a => ["create","update","delete","query","none"].includes(a.type));
            actionPayload = validActions.length === 1
              ? { reply, action: validActions[0], displayText }
              : validActions.length > 1
                ? { reply, actions: validActions, displayText }
                : { reply, action: { type: "none", entity: "none", data: {} }, displayText };
          } catch { actionPayload = { reply, action: { type: "none", entity: "none", data: {} }, displayText }; }
        }
        enqueue(controller, encoder, { type: "done", ...actionPayload });
      } catch (err) {
        enqueue(controller, encoder, { type: "error", error: redactProviderError(err instanceof Error ? err.message : "未知错误", apiKey) });
      } finally { controller.close(); }
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "Connection": "keep-alive", "X-Accel-Buffering": "no", "X-Content-Type-Options": "nosniff" },
  });
}

function enqueue(ctrl: ReadableStreamDefaultController, enc: TextEncoder, data: Record<string, unknown>) {
  ctrl.enqueue(enc.encode(`data: ${JSON.stringify(data)}\n\n`));
}
function sseError(msg: string) {
  return new Response(`data: ${JSON.stringify({ type: "error", error: msg })}\n\n`, { headers: { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
}

function redactProviderError(message: string, apiKey: string): string {
  const candidates = [apiKey, encodeURIComponent(apiKey)].filter(Boolean);
  let redacted = message;
  for (const candidate of candidates) redacted = redacted.split(candidate).join("[已隐藏]");
  return redacted.length > 1000 ? `${redacted.slice(0, 1000)}…` : redacted;
}
