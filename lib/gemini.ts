/**
 * Core Google Gemini AI Service for Vam3D
 * - Configurable preferred model & per-model daily quota tracking in `system_settings`
 * - Automatic failover across models on 429 / 503 / timeout
 * - Optimized with BLOCK_NONE safety thresholds for anime / 3D / cosplay keywords
 */

import { db, schema } from "@/lib/db";
import { eq } from "drizzle-orm";

interface GeminiRequestOptions {
  prompt: string;
  systemInstruction?: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  overrideModel?: string;
}

export interface GeminiModelInfo {
  id: string;
  displayName: string;
  description: string;
  defaultDailyLimit: number;
  isLiveFromGoogle?: boolean;
}

export interface GeminiModelConfig {
  selectedModel: string;
  dailyLimits: Record<string, number>;
}

export interface GeminiModelUsageEntry {
  used: number;
  errors: number;
  lastStatus: "ok" | "503" | "429" | "error";
  lastMessage?: string;
  lastUsedAt?: string;
  lastLatencyMs?: number;
}

export interface GeminiDailyUsage {
  date: string; // YYYY-MM-DD in America/Los_Angeles (Google AI Studio daily quota reset)
  models: Record<string, GeminiModelUsageEntry>;
}

export const DEFAULT_GEMINI_MODELS: GeminiModelInfo[] = [
  {
    id: "gemini-3.5-flash-lite",
    displayName: "Gemini 3.5 Flash Lite",
    description: "Siêu nhanh, ít quá tải, tối ưu cho sinh tiêu đề & mô tả SEO hàng loạt",
    defaultDailyLimit: 1500,
  },
  {
    id: "gemini-3.5-flash",
    displayName: "Gemini 3.5 Flash",
    description: "Cân bằng giữa tốc độ và chất lượng sáng tạo (giờ cao điểm đôi khi 503)",
    defaultDailyLimit: 250,
  },
  {
    id: "gemini-2.5-flash",
    displayName: "Gemini 2.5 Flash",
    description: "Ổn định cao, chất lượng tiếng Việt tự nhiên tốt",
    defaultDailyLimit: 250,
  },
  {
    id: "gemini-2.5-flash-lite",
    displayName: "Gemini 2.5 Flash Lite",
    description: "Nhẹ, hạn mức ngày cao, tốc độ phản hồi nhanh",
    defaultDailyLimit: 1000,
  },
  {
    id: "gemini-2.5-pro",
    displayName: "Gemini 2.5 Pro",
    description: "Phân tích sâu, phù hợp lập chiến lược & nội dung dài (hạn mức thấp hơn)",
    defaultDailyLimit: 100,
  },
  {
    id: "gemini-flash-latest",
    displayName: "Gemini Flash Latest (Alias)",
    description: "Tự trỏ tới bản Flash mới nhất mà Google phát hành",
    defaultDailyLimit: 500,
  },
];

const CONFIG_KEY = "gemini_ai_config";
const USAGE_KEY = "gemini_ai_usage";
const DEFAULT_SELECTED_MODEL = "gemini-3.5-flash-lite";

// Lightweight in-memory cache for config (30s TTL)
let cachedConfig: { data: GeminiModelConfig; fetchedAt: number } | null = null;

export function getGeminiQuotaDate(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Los_Angeles",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getGeminiApiKey(): string | undefined {
  return (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY
  );
}

export function isGeminiConfigured(): boolean {
  return Boolean(getGeminiApiKey());
}

export function getDefaultDailyLimits(): Record<string, number> {
  const limits: Record<string, number> = {};
  for (const m of DEFAULT_GEMINI_MODELS) {
    limits[m.id] = m.defaultDailyLimit;
  }
  return limits;
}

export async function getGeminiModelConfig(bypassCache = false): Promise<GeminiModelConfig> {
  const now = Date.now();
  if (!bypassCache && cachedConfig && now - cachedConfig.fetchedAt < 30_000) {
    return cachedConfig.data;
  }

  const fallback: GeminiModelConfig = {
    selectedModel: DEFAULT_SELECTED_MODEL,
    dailyLimits: getDefaultDailyLimits(),
  };

  try {
    const rows = await db
      .select()
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, CONFIG_KEY))
      .limit(1);

    if (rows[0]?.value) {
      const parsed = JSON.parse(rows[0].value);
      const merged: GeminiModelConfig = {
        selectedModel:
          typeof parsed.selectedModel === "string" && parsed.selectedModel.trim()
            ? parsed.selectedModel.trim()
            : DEFAULT_SELECTED_MODEL,
        dailyLimits: {
          ...getDefaultDailyLimits(),
          ...(parsed.dailyLimits && typeof parsed.dailyLimits === "object" ? parsed.dailyLimits : {}),
        },
      };
      cachedConfig = { data: merged, fetchedAt: now };
      return merged;
    }
  } catch (err) {
    console.warn("Failed to read gemini_ai_config:", err);
  }

  cachedConfig = { data: fallback, fetchedAt: now };
  return fallback;
}

export async function saveGeminiModelConfig(config: GeminiModelConfig): Promise<GeminiModelConfig> {
  const cleanLimits: Record<string, number> = { ...getDefaultDailyLimits() };
  for (const [k, v] of Object.entries(config.dailyLimits || {})) {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0 && num <= 1_000_000) {
      cleanLimits[k] = Math.floor(num);
    }
  }

  const cleanConfig: GeminiModelConfig = {
    selectedModel: (config.selectedModel || DEFAULT_SELECTED_MODEL).trim(),
    dailyLimits: cleanLimits,
  };

  await db
    .insert(schema.systemSettings)
    .values({
      key: CONFIG_KEY,
      value: JSON.stringify(cleanConfig),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.systemSettings.key,
      set: {
        value: JSON.stringify(cleanConfig),
        updatedAt: new Date(),
      },
    });

  cachedConfig = { data: cleanConfig, fetchedAt: Date.now() };
  return cleanConfig;
}

export async function getGeminiDailyUsage(): Promise<GeminiDailyUsage> {
  const today = getGeminiQuotaDate();
  const empty: GeminiDailyUsage = { date: today, models: {} };

  try {
    const rows = await db
      .select()
      .from(schema.systemSettings)
      .where(eq(schema.systemSettings.key, USAGE_KEY))
      .limit(1);

    if (rows[0]?.value) {
      const parsed = JSON.parse(rows[0].value) as GeminiDailyUsage;
      if (parsed && parsed.date === today && parsed.models && typeof parsed.models === "object") {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("Failed to read gemini_ai_usage:", err);
  }

  return empty;
}

export async function resetGeminiDailyUsage(): Promise<GeminiDailyUsage> {
  const fresh: GeminiDailyUsage = {
    date: getGeminiQuotaDate(),
    models: {},
  };

  await db
    .insert(schema.systemSettings)
    .values({
      key: USAGE_KEY,
      value: JSON.stringify(fresh),
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: schema.systemSettings.key,
      set: {
        value: JSON.stringify(fresh),
        updatedAt: new Date(),
      },
    });

  return fresh;
}

async function recordGeminiUsage(
  model: string,
  status: "ok" | "503" | "429" | "error",
  latencyMs?: number,
  message?: string
): Promise<void> {
  try {
    const usage = await getGeminiDailyUsage();
    const prev = usage.models[model] || {
      used: 0,
      errors: 0,
      lastStatus: "ok" as const,
    };

    usage.models[model] = {
      used: status === "ok" ? prev.used + 1 : prev.used,
      errors: status === "ok" ? prev.errors : prev.errors + 1,
      lastStatus: status,
      lastMessage: message ? message.slice(0, 160) : undefined,
      lastUsedAt: new Date().toISOString(),
      lastLatencyMs: latencyMs,
    };

    await db
      .insert(schema.systemSettings)
      .values({
        key: USAGE_KEY,
        value: JSON.stringify(usage),
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: schema.systemSettings.key,
        set: {
          value: JSON.stringify(usage),
          updatedAt: new Date(),
        },
      });
  } catch {
    // Never block AI generation if usage logging fails
  }
}

/**
 * Fetch live list of Gemini models supported by the configured API key,
 * merged with our curated defaults.
 */
export async function fetchAvailableGeminiModels(): Promise<GeminiModelInfo[]> {
  const apiKey = getGeminiApiKey();
  const curatedMap = new Map<string, GeminiModelInfo>();
  for (const m of DEFAULT_GEMINI_MODELS) {
    curatedMap.set(m.id, { ...m });
  }

  if (!apiKey) {
    return Array.from(curatedMap.values());
  }

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}&pageSize=100`,
      { signal: AbortSignal.timeout(8000) }
    );

    if (res.ok) {
      const data = await res.json();
      const rawModels: any[] = Array.isArray(data?.models) ? data.models : [];

      for (const m of rawModels) {
        const methods: string[] = Array.isArray(m?.supportedGenerationMethods)
          ? m.supportedGenerationMethods
          : [];
        if (!methods.includes("generateContent")) continue;

        const id = String(m?.name || "").replace(/^models\//, "").trim();
        if (!id || !id.startsWith("gemini-")) continue;
        // Skip noisy experimental / tts / image / audio / embedding / robotics variants
        if (/embedding|aqa|tts|audio|image|vision|robotics|computer-use|deep-research/i.test(id)) {
          continue;
        }

        const existing = curatedMap.get(id);
        if (existing) {
          existing.isLiveFromGoogle = true;
        } else {
          const isPro = /pro/i.test(id);
          const isLite = /lite/i.test(id);
          curatedMap.set(id, {
            id,
            displayName: m?.displayName || id,
            description: (m?.description || "Model Gemini hỗ trợ sinh nội dung").slice(0, 110),
            defaultDailyLimit: isLite ? 1000 : isPro ? 100 : 250,
            isLiveFromGoogle: true,
          });
        }
      }
    }
  } catch (err) {
    console.warn("Failed to fetch live Gemini model list:", err);
  }

  return Array.from(curatedMap.values());
}

/**
 * Common safety settings with BLOCK_NONE to prevent false positives on
 * Donghua / Anime / Cosplay / 3D adult content keywords.
 */
const SAFETY_SETTINGS = [
  { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
  { category: "HARM_CATEGORY_CIVIC_INTEGRITY", threshold: "BLOCK_NONE" },
];

async function getPrioritizedModels(overrideModel?: string): Promise<string[]> {
  const config = await getGeminiModelConfig();
  const primary = overrideModel?.trim() || config.selectedModel || DEFAULT_SELECTED_MODEL;
  const fallbacks = [
    "gemini-3.5-flash-lite",
    "gemini-2.5-flash",
    "gemini-3.5-flash",
    "gemini-flash-latest",
  ];
  return Array.from(new Set([primary, ...fallbacks]));
}

/**
 * Quick live ping to verify a specific Gemini model's status and latency
 */
export async function testGeminiModel(model: string): Promise<{
  ok: boolean;
  status: "ok" | "503" | "429" | "error";
  latencyMs: number;
  message: string;
}> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return {
      ok: false,
      status: "error",
      latencyMs: 0,
      message: "Chưa cấu hình GEMINI_API_KEY trên server.",
    };
  }

  const startedAt = Date.now();
  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: "Trả lời duy nhất 1 từ: OK" }] }],
        safetySettings: SAFETY_SETTINGS,
        generationConfig: {
          temperature: 0,
          maxOutputTokens: 16,
        },
      }),
      signal: AbortSignal.timeout(12000),
    });

    const latencyMs = Date.now() - startedAt;

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      const status: "503" | "429" | "error" =
        response.status === 429 ? "429" : response.status === 503 ? "503" : "error";
      const msg =
        status === "429"
          ? "Hết lượt (429 Rate Limit / Quota Exceeded)"
          : status === "503"
            ? "Google đang quá tải (503 Unavailable)"
            : `Lỗi HTTP ${response.status}: ${errText.slice(0, 100)}`;

      await recordGeminiUsage(model, status, latencyMs, msg);
      return { ok: false, status, latencyMs, message: msg };
    }

    await recordGeminiUsage(model, "ok", latencyMs, "Kết nối thành công");
    return {
      ok: true,
      status: "ok",
      latencyMs,
      message: `Hoạt động tốt (${latencyMs}ms)`,
    };
  } catch (err: any) {
    const latencyMs = Date.now() - startedAt;
    const msg = err?.message || "Timeout / Không thể kết nối";
    await recordGeminiUsage(model, "error", latencyMs, msg);
    return { ok: false, status: "error", latencyMs, message: msg };
  }
}

/**
 * Invoke Gemini with user-configured preferred model + automatic failover
 */
export async function callGeminiText(options: GeminiRequestOptions): Promise<string | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    return null;
  }

  const {
    prompt,
    systemInstruction,
    temperature = 0.7,
    maxTokens = 2500,
    jsonMode = false,
    overrideModel,
  } = options;
  const models = await getPrioritizedModels(overrideModel);

  for (const model of models) {
    const startedAt = Date.now();
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const requestBody: any = {
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        safetySettings: SAFETY_SETTINGS,
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
          ...(jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      };

      if (systemInstruction) {
        requestBody.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(20000),
      });

      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        const errorText = await response.text().catch(() => "");
        const status: "503" | "429" | "error" =
          response.status === 429 ? "429" : response.status === 503 ? "503" : "error";
        console.warn(`Gemini (${model}) returned status ${response.status}:`, errorText.slice(0, 200));
        await recordGeminiUsage(model, status, latencyMs, `HTTP ${response.status}`);
        continue; // Try next model
      }

      const data = await response.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      // Skip Gemini thinking parts (`part.thought === true`) and take the actual output text
      const outputParts = parts.filter((p: any) => !p?.thought && typeof p?.text === "string");
      const text = (outputParts.length > 0 ? outputParts : parts)
        .map((p: any) => p?.text || "")
        .join("")
        .trim();
      if (text) {
        await recordGeminiUsage(model, "ok", latencyMs);
        return text;
      }
    } catch (err: any) {
      const latencyMs = Date.now() - startedAt;
      console.warn(`Gemini (${model}) call failed:`, err?.message || err);
      await recordGeminiUsage(model, "error", latencyMs, err?.message || "fetch failed");
    }
  }

  return null;
}

/**
 * Invoke Gemini returning structured JSON data
 */
export async function callGeminiJson<T = any>(options: GeminiRequestOptions): Promise<T | null> {
  const rawText = await callGeminiText({ ...options, jsonMode: true });
  if (!rawText) return null;

  try {
    // Strip possible markdown fences ```json ... ```
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    try {
      const titleMatch = rawText.match(/"title"\s*:\s*"([^"]+)"/);
      const descMatch = rawText.match(/"description"\s*:\s*"([^"]+)"/);
      const slugMatch = rawText.match(/"slug"\s*:\s*"([^"]+)"/);
      if (titleMatch) {
        return {
          title: titleMatch[1],
          slug: slugMatch ? slugMatch[1] : undefined,
          description: descMatch ? descMatch[1] : undefined,
          hotKeys: [],
        } as unknown as T;
      }
    } catch {}
    console.warn("Failed to parse Gemini JSON response:", rawText.slice(0, 150));
    return null;
  }
}

/**
 * Optional OpenAI fallback if OPENAI_API_KEY is configured
 */
export async function callOpenAiFallback(options: GeminiRequestOptions): Promise<string | null> {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  try {
    const { prompt, systemInstruction, temperature = 0.7, maxTokens = 400, jsonMode = false } = options;

    const messages: any[] = [];
    if (systemInstruction) {
      messages.push({ role: "system", content: systemInstruction });
    }
    messages.push({ role: "user", content: prompt });

    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-4o-mini",
        messages,
        temperature,
        max_tokens: maxTokens,
        ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(9000),
    });

    if (response.ok) {
      const data = await response.json();
      const text = data?.choices?.[0]?.message?.content?.trim();
      return text || null;
    }
  } catch (err: any) {
    console.warn("OpenAI fallback failed:", err?.message || err);
  }

  return null;
}

export interface GeminiWebSearchResult {
  text: string;
  searchQueries: string[];
  sources: { title: string; uri: string }[];
  usedWebSearch: boolean;
}

/**
 * Invoke Gemini with Google Search Grounding (Live Internet Search)
 * Automatically extracts web sources & search queries, with seamless fallback.
 */
export async function callGeminiWithWebSearch(options: {
  prompt: string;
  systemInstruction?: string;
  temperature?: number;
  maxTokens?: number;
}): Promise<GeminiWebSearchResult | null> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) return null;

  const { prompt, systemInstruction, temperature = 0.65, maxTokens = 2500 } = options;
  const searchModels = await getPrioritizedModels();

  for (const model of searchModels.slice(0, 3)) {
    const startedAt = Date.now();
    try {
      const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;

      const requestBody: any = {
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        tools: [{ googleSearch: {} }],
        safetySettings: SAFETY_SETTINGS,
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
      };

      if (systemInstruction) {
        requestBody.systemInstruction = {
          parts: [{ text: systemInstruction }],
        };
      }

      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(10000),
      });

      const latencyMs = Date.now() - startedAt;

      if (!response.ok) {
        const status: "503" | "429" | "error" =
          response.status === 429 ? "429" : response.status === 503 ? "503" : "error";
        await recordGeminiUsage(model, status, latencyMs, `HTTP ${response.status}`);
        continue;
      }

      const data = await response.json();
      const candidate = data?.candidates?.[0];
      const parts = candidate?.content?.parts || [];
      const outputParts = parts.filter((p: any) => !p?.thought && typeof p?.text === "string");
      const text = (outputParts.length > 0 ? outputParts : parts)
        .map((p: any) => p?.text || "")
        .join("\n")
        .trim();

      if (text) {
        await recordGeminiUsage(model, "ok", latencyMs);
        const groundingMeta = candidate?.groundingMetadata || {};
        const searchQueries: string[] = Array.isArray(groundingMeta.webSearchQueries)
          ? groundingMeta.webSearchQueries
          : [];
        const chunks: any[] = Array.isArray(groundingMeta.groundingChunks)
          ? groundingMeta.groundingChunks
          : [];
        const sources = chunks
          .filter((c: any) => c?.web?.uri)
          .map((c: any) => ({
            title: c.web.title || "Nguồn tham khảo Internet",
            uri: c.web.uri,
          }));

        return {
          text,
          searchQueries,
          sources,
          usedWebSearch: true,
        };
      }
    } catch (err: any) {
      const latencyMs = Date.now() - startedAt;
      console.warn(`Gemini WebSearch (${model}) failed:`, err?.message || err);
      await recordGeminiUsage(model, "error", latencyMs, err?.message || "fetch failed");
    }
  }

  // Fallback to standard Gemini call if google_search tool is restricted on key tier
  const fallbackText = await callGeminiText({
    prompt,
    systemInstruction,
    temperature,
    maxTokens,
  });

  if (fallbackText) {
    return {
      text: fallbackText,
      searchQueries: [],
      sources: [],
      usedWebSearch: false,
    };
  }

  return null;
}
