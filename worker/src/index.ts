/**
 * Laper AI Worker — Proxy ringan & aman untuk optimalisasi "Uraian kegiatan" (80–120 kata)
 *
 * Fitur utama:
 * 1. Verifikasi Kode Akses Statis Kantor (`TEAM_ACCESS_CODE`) -> menerbitkan token HMAC-SHA256
 *    agar pegawai cukup memasukkan kode sekali di perangkatnya, namun admin tetap bisa
 *    merotasi kode kapan saja dari Cloudflare Secrets.
 * 2. Rantai Fallback 3 Lapis Otomatis:
 *    Lapis 1: Google Gemini API (`gemini-3.5-flash-lite` -> `gemini-3.8-flash`)
 *    Lapis 2: Groq API (`llama-3.3-70b-versatile` -> `llama-3.1-8b-instant`)
 *    Lapis 3: OpenRouter Free Router (`openrouter/free`)
 * 3. System prompt terkunci di sisi server khusus rekonstruksi uraian laporan perjadin formal.
 */

export interface Env {
  TEAM_ACCESS_CODE?: string;
  GEMINI_API_KEY?: string;
  GROQ_API_KEY?: string;
  OPENROUTER_API_KEY?: string;
  GEMINI_MODELS?: string;
  GROQ_MODELS?: string;
  OPENROUTER_MODELS?: string;
  ALLOWED_ORIGINS?: string;
}

interface RefineSingleInput {
  points: string;
  activityName?: string;
  location?: string;
  dateStr?: string;
  variationSeed?: number;
}

interface RefineBatchEntry {
  id: string;
  points: string;
  activityName?: string;
  location?: string;
  dateStr?: string;
}

interface RateBucket {
  count: number;
  resetAt: number;
}

const TOKEN_TTL_SECONDS = 365 * 24 * 60 * 60; // 1 tahun (otomatis gugur bila TEAM_ACCESS_CODE diubah)
const MAX_POINTS_CHARS = 1500;
const MAX_BATCH_ITEMS = 12;

const verifyFailures = new Map<string, RateBucket>();
const refineRequests = new Map<string, RateBucket>();

function checkRateLimit(
  store: Map<string, RateBucket>,
  key: string,
  limit: number,
  windowMs: number
): boolean {
  const now = Date.now();
  if (store.size > 2000) {
    for (const [k, v] of store) {
      if (v.resetAt <= now) store.delete(k);
    }
  }
  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (existing.count >= limit) {
    return false;
  }
  existing.count += 1;
  return true;
}

function recordVerifyFailure(ip: string): void {
  checkRateLimit(verifyFailures, ip, 999999, 10 * 60 * 1000);
}

function isVerifyBlocked(ip: string): boolean {
  const now = Date.now();
  const bucket = verifyFailures.get(ip);
  if (!bucket || bucket.resetAt <= now) return false;
  return bucket.count >= 10;
}

function isOriginAllowed(origin: string | null, env: Env): boolean {
  if (!origin) return true;
  const extraRaw = (env.ALLOWED_ORIGINS || '').trim();
  if (extraRaw === '*') return true;

  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();

    if (host === 'localhost' || host === '127.0.0.1') return true;
    if (
      url.protocol === 'https:' &&
      (host === 'laper.bpsloteng.web.id' ||
        host.endsWith('.bpsloteng.web.id') ||
        host.endsWith('.vercel.app') ||
        host.endsWith('.github.io'))
    ) {
      return true;
    }

    if (extraRaw) {
      const allowedList = extraRaw
        .split(',')
        .map((s) => s.trim().toLowerCase().replace(/\/+$/, ''))
        .filter(Boolean);
      const normalizedOrigin = origin.toLowerCase().replace(/\/+$/, '');
      if (allowedList.includes(normalizedOrigin) || allowedList.includes(host)) {
        return true;
      }
    }
  } catch {
    return false;
  }

  return false;
}

function buildCorsHeaders(origin: string | null, env: Env): Record<string, string> {
  const allowed = origin && isOriginAllowed(origin, env) ? origin : '';
  return {
    ...(allowed ? { 'Access-Control-Allow-Origin': allowed, Vary: 'Origin' } : {}),
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...corsHeaders,
    },
  });
}

function normalizeCode(raw: string): string {
  return raw.trim().toUpperCase();
}

function toHex(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let out = '';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

async function constantTimeEqualCodes(input: string, expected: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(normalizeCode(input))),
    crypto.subtle.digest('SHA-256', enc.encode(normalizeCode(expected))),
  ]);
  const a = new Uint8Array(hashA);
  const b = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function signPayload(secretCode: string, payload: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(`laper-ai-hmac-v1:${normalizeCode(secretCode)}`),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
  return toHex(sig);
}

async function issueAccessToken(secretCode: string): Promise<string> {
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = `v1.${issuedAt}`;
  const sig = await signPayload(secretCode, payload);
  return `${payload}.${sig}`;
}

async function verifyAccessToken(token: string, secretCode: string): Promise<boolean> {
  const parts = token.trim().split('.');
  if (parts.length !== 3 || parts[0] !== 'v1') return false;
  const issuedAt = Number(parts[1]);
  if (!Number.isFinite(issuedAt) || issuedAt <= 0) return false;

  const now = Math.floor(Date.now() / 1000);
  if (issuedAt > now + 300 || now - issuedAt > TOKEN_TTL_SECONDS) return false;

  const expectedSig = await signPayload(secretCode, `v1.${parts[1]}`);
  if (expectedSig.length !== parts[2].length) return false;

  let diff = 0;
  for (let i = 0; i < expectedSig.length; i++) {
    diff |= expectedSig.charCodeAt(i) ^ parts[2].charCodeAt(i);
  }
  return diff === 0;
}

function getBearerToken(req: Request): string {
  const auth = req.headers.get('Authorization') || '';
  if (!auth.toLowerCase().startsWith('bearer ')) return '';
  return auth.slice(7).trim();
}

const SINGLE_SYSTEM_PROMPT = `Anda adalah asisten penyusun Laporan Perjalanan Dinas (Perjadin) resmi instansi pemerintah Indonesia (seperti BPS).
Tugas Anda: merekonstruksi catatan/poin-poin singkat hasil pengawasan atau pendataan lapangan dari pengguna menjadi SATU paragraf "Uraian kegiatan" bergaya bahasa Indonesia baku, formal, lugas, dan objektif.

Aturan ketat yang WAJIB dipatuhi:
1. Panjang teks WAJIB antara 80 sampai 120 kata (target ideal sekitar 95–105 kata).
2. Bentuk: tepat 1 paragraf mengalir. DILARANG memakai poin bullet, penomoran, subjudul, markdown (**bold**/*italic*), atau tanda kutip pembuka/penutup.
3. DILARANG menulis kalimat pengantar/penutup meta seperti "Berikut adalah uraian kegiatan:" atau "Semoga membantu". Langsung tulis kalimat pertama laporan.
4. Kembangkan seluruh poin penting dari pengguna secara runtut dan koheren (pelaksanaan tugas, kondisi lapangan/petugas/responden, temuan pengawasan/pendataan, serta pembinaan/solusi/tindak lanjut bila disebutkan).
5. Manfaatkan konteks Nama Kegiatan atau Lokasi secara wajar bila diberikan, namun JANGAN mengarang angka spesifik, nama orang, atau kejadian faktual baru yang bertentangan atau tidak ada dasarnya pada poin pengguna.`;

const BATCH_SYSTEM_PROMPT = `Anda adalah asisten penyusun Laporan Perjalanan Dinas (Perjadin) resmi instansi pemerintah Indonesia (seperti BPS).
Pengguna mengirimkan daftar beberapa kunjungan lapangan dalam format JSON. Untuk SETIAP item, rekonstruksi catatan singkatnya menjadi SATU paragraf "uraian" berbahasa Indonesia baku, formal, lugas, dan objektif.

Aturan ketat yang WAJIB dipatuhi:
1. Setiap "uraian" WAJIB memiliki panjang antara 80 sampai 120 kata (target ideal sekitar 95–105 kata) dalam 1 paragraf mengalir tanpa bullet/markdown.
2. Gunakan variasi struktur kalimat pembuka dan pilihan diksi antar-item agar laporan antar-kunjungan tidak terdengar salin-tempel seragam, namun tetap akurat sesuai poin masing-masing item.
3. JANGAN mengarang angka spesifik, nama orang, atau fakta baru di luar poin masing-masing item.
4. Keluarkan HANYA objek JSON valid dengan skema persis berikut tanpa teks tambahan apa pun:
{"results":[{"id":"<id_item_persis>","uraian":"<paragraf_80_sampai_120_kata>"}]}`;

function buildSingleUserPrompt(input: RefineSingleInput): string {
  const lines: string[] = [];
  if (input.activityName?.trim()) lines.push(`Nama Kegiatan: ${input.activityName.trim()}`);
  if (input.location?.trim()) lines.push(`Lokasi / Tujuan: ${input.location.trim()}`);
  if (input.dateStr?.trim()) lines.push(`Tanggal Kunjungan: ${input.dateStr.trim()}`);
  lines.push(`Poin Hasil Kunjungan / Pengawasan:\n${input.points.trim()}`);
  if (typeof input.variationSeed === 'number' && input.variationSeed > 0) {
    lines.push(
      `Catatan variasi (#${input.variationSeed}): Susun dengan pembukaan kalimat dan variasi diksi formal yang segar dibanding draf sebelumnya, tetap 80–120 kata.`
    );
  } else {
    lines.push('Susun menjadi 1 paragraf formal kedinasan sepanjang 80–120 kata.');
  }
  return lines.join('\n');
}

function cleanParagraph(raw: string): string {
  let text = raw.trim();
  // Hilangkan pagar blok kode bila ada
  text = text.replace(/^```[a-zA-Z]*\s*/i, '').replace(/\s*```$/, '').trim();
  // Hilangkan label pembuka tidak sengaja
  text = text.replace(/^(uraian(\s+kegiatan)?|berikut(\s+adalah)?\s+uraian[^:]*)\s*:\s*/i, '');
  // Hilangkan tanda kutip pembungkus penuh
  if (
    (text.startsWith('"') && text.endsWith('"')) ||
    (text.startsWith('“') && text.endsWith('”'))
  ) {
    text = text.slice(1, -1).trim();
  }
  // Hilangkan markdown bold/italic ringan dan gabungkan baris menjadi satu paragraf rapi
  text = text
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\s*\n+\s*/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
  return text;
}

function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

function parseJsonObject(raw: string): unknown {
  const trimmed = raw.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const fenced = trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
    try {
      return JSON.parse(fenced);
    } catch {
      const start = fenced.indexOf('{');
      const end = fenced.lastIndexOf('}');
      if (start >= 0 && end > start) {
        return JSON.parse(fenced.slice(start, end + 1));
      }
      throw new Error('Respons bukan JSON valid');
    }
  }
}

async function fetchBodyWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<{ ok: boolean; status: number; text: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...init, signal: controller.signal });
    const text = await res.text();
    return { ok: res.ok, status: res.status, text };
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(`Timeout (${timeoutMs}ms)`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

function parseModelList(raw: string | undefined, fallback: string[]): string[] {
  const items = (raw || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : fallback;
}

class ProviderAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ProviderAuthError';
  }
}

function getGeminiThinkingConfig(model: string): Record<string, unknown> | null {
  // gemini-3.5-flash-lite & 2.5-flash-lite menolak thinkingConfig (HTTP 400)
  if (/^gemini-(?:2\.5|3\.5)-flash-lite\b/i.test(model)) {
    return null;
  }
  // gemini-3.5-flash mendukung thinkingLevel: 'minimal' untuk 0 thinking tokens
  if (/^gemini-3\.5-flash\b/i.test(model)) {
    return { thinkingLevel: 'minimal' };
  }
  return { thinkingBudget: 0 };
}

async function callGemini(
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean,
  timeoutMs: number
): Promise<string> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const thinkingConfig = getGeminiThinkingConfig(model);

  const sendRequest = async (useThinkingConfig: boolean) => {
    const generationConfig: Record<string, unknown> = {
      temperature: 0.55,
      maxOutputTokens: jsonMode ? 4096 : 2048,
      ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      ...(useThinkingConfig && thinkingConfig ? { thinkingConfig } : {}),
    };

    return fetchBodyWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: systemPrompt }],
          },
          contents: [
            {
              role: 'user',
              parts: [{ text: userPrompt }],
            },
          ],
          generationConfig,
        }),
      },
      timeoutMs
    );
  };

  const tryThinkingConfig = thinkingConfig !== null;
  let res = await sendRequest(tryThinkingConfig);

  if (!res.ok) {
    const isInvalidKey =
      res.status === 401 ||
      res.status === 403 ||
      /api key not valid|api_key_invalid/i.test(res.text);

    if (isInvalidKey) {
      throw new ProviderAuthError(`Gemini ${model} HTTP ${res.status}: ${res.text.slice(0, 180)}`);
    }

    // Retry 1x tanpa thinkingConfig jika model tertentu menolak parameter tersebut
    if (res.status === 400 && tryThinkingConfig) {
      res = await sendRequest(false);
      if (!res.ok) {
        throw new Error(`Gemini ${model} HTTP ${res.status}: ${res.text.slice(0, 180)}`);
      }
    } else {
      throw new Error(`Gemini ${model} HTTP ${res.status}: ${res.text.slice(0, 180)}`);
    }
  }

  const data = JSON.parse(res.text) as {
    candidates?: Array<{
      finishReason?: string;
      content?: { parts?: Array<{ text?: string; thought?: boolean }> };
    }>;
  };

  const candidate = data.candidates?.[0];
  if (candidate?.finishReason === 'MAX_TOKENS') {
    throw new Error(`Gemini ${model} terpotong MAX_TOKENS`);
  }

  const parts = candidate?.content?.parts || [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('')
    .trim();

  if (!text) {
    throw new Error(`Gemini ${model} mengembalikan teks kosong`);
  }
  return text;
}

async function callOpenAiCompatible(
  endpoint: string,
  apiKey: string,
  model: string,
  systemPrompt: string,
  userPrompt: string,
  jsonMode: boolean,
  timeoutMs: number,
  extraHeaders?: Record<string, string>
): Promise<string> {
  const isOpenRouter = endpoint.includes('openrouter.ai');
  const isGroq = endpoint.includes('api.groq.com');

  const sendRequest = async (includeReasoningParam: boolean) => {
    const bodyPayload: Record<string, unknown> = {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.55,
      max_tokens: jsonMode ? 4096 : 2048,
    };

    if (jsonMode && !isOpenRouter) {
      bodyPayload.response_format = { type: 'json_object' };
    }

    if (includeReasoningParam) {
      if (isGroq && /^openai\/gpt-oss-/i.test(model)) {
        bodyPayload.reasoning_effort = 'low';
      } else if (isOpenRouter) {
        bodyPayload.reasoning = { effort: 'low' };
      }
    }

    return fetchBodyWithTimeout(
      endpoint,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
          ...extraHeaders,
        },
        body: JSON.stringify(bodyPayload),
      },
      timeoutMs
    );
  };

  const useReasoningParam = isOpenRouter || (isGroq && /^openai\/gpt-oss-/i.test(model));
  let res = await sendRequest(useReasoningParam);

  if (!res.ok) {
    const isAuthError =
      res.status === 401 ||
      res.status === 403 ||
      /invalid_api_key|invalid api key/i.test(res.text);

    if (isAuthError) {
      throw new ProviderAuthError(`Provider ${model} HTTP ${res.status}: ${res.text.slice(0, 180)}`);
    }

    if (res.status === 400 && useReasoningParam) {
      res = await sendRequest(false);
      if (!res.ok) {
        throw new Error(`Provider ${model} HTTP ${res.status}: ${res.text.slice(0, 180)}`);
      }
    } else {
      throw new Error(`Provider ${model} HTTP ${res.status}: ${res.text.slice(0, 180)}`);
    }
  }

  const data = JSON.parse(res.text) as {
    choices?: Array<{
      finish_reason?: string;
      message?: { content?: string };
    }>;
  };

  const choice = data.choices?.[0];
  if (choice?.finish_reason === 'length') {
    throw new Error(`Provider ${model} terpotong length`);
  }

  const content = choice?.message?.content?.trim() || '';
  if (!content) {
    throw new Error(`Provider ${model} mengembalikan respons kosong`);
  }
  return content;
}

interface ProviderAttempt {
  layer: 'gemini' | 'groq' | 'openrouter';
  model: string;
  invoke: (systemPrompt: string, userPrompt: string, jsonMode: boolean, timeoutMs: number) => Promise<string>;
}

function buildProviderChain(env: Env): ProviderAttempt[] {
  const chain: ProviderAttempt[] = [];

  const geminiKey = (env.GEMINI_API_KEY || '').trim();
  if (geminiKey) {
    const models = parseModelList(env.GEMINI_MODELS, [
      'gemini-3.1-flash-lite',
      'gemini-3.5-flash-lite',
      'gemini-3.5-flash',
    ]);
    for (const model of models) {
      chain.push({
        layer: 'gemini',
        model,
        invoke: (sys, usr, json, timeout) =>
          callGemini(geminiKey, model, sys, usr, json, timeout),
      });
    }
  }

  const groqKey = (env.GROQ_API_KEY || '').trim();
  if (groqKey) {
    const models = parseModelList(env.GROQ_MODELS, [
      'qwen/qwen3.8-27b',
      'openai/gpt-oss-20b',
      'openai/gpt-oss-120b',
    ]);
    for (const model of models) {
      chain.push({
        layer: 'groq',
        model,
        invoke: (sys, usr, json, timeout) =>
          callOpenAiCompatible(
            'https://api.groq.com/openai/v1/chat/completions',
            groqKey,
            model,
            sys,
            usr,
            json,
            timeout
          ),
      });
    }
  }

  const openrouterKey = (env.OPENROUTER_API_KEY || '').trim();
  if (openrouterKey) {
    const models = parseModelList(env.OPENROUTER_MODELS, ['openrouter/free', 'openrouter/free']);
    for (const model of models) {
      chain.push({
        layer: 'openrouter',
        model,
        invoke: (sys, usr, json, timeout) =>
          callOpenAiCompatible(
            'https://openrouter.ai/api/v1/chat/completions',
            openrouterKey,
            model,
            sys,
            usr,
            json,
            timeout,
            {
              'HTTP-Referer': 'https://laper.bpsloteng.web.id',
              'X-Title': 'Laper Laporan Perjadin',
            }
          ),
      });
    }
  }

  return chain;
}

const MIN_REFINED_WORDS = 45;

async function runSingleRefine(
  input: RefineSingleInput,
  env: Env
): Promise<{ uraian: string; wordCount: number; provider: string; model: string }> {
  const chain = buildProviderChain(env);
  if (!chain.length) {
    throw new Error('NO_PROVIDERS_CONFIGURED');
  }

  const userPrompt = buildSingleUserPrompt(input);
  const errors: string[] = [];
  const brokenLayers = new Set<string>();

  for (const step of chain) {
    if (brokenLayers.has(step.layer)) continue;
    try {
      const raw = await step.invoke(SINGLE_SYSTEM_PROMPT, userPrompt, false, 10000);
      const cleaned = cleanParagraph(raw);
      const words = countWords(cleaned);
      if (words < MIN_REFINED_WORDS) {
        throw new Error(`Hasil terlalu pendek (${words} kata)`);
      }
      return {
        uraian: cleaned,
        wordCount: words,
        provider: step.layer,
        model: step.model,
      };
    } catch (err) {
      if (err instanceof ProviderAuthError) {
        brokenLayers.add(step.layer);
      }
      errors.push(`${step.layer}/${step.model}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.warn('All AI providers failed (single):', errors.join(' | '));
  throw new Error('ALL_PROVIDERS_UNAVAILABLE');
}

async function runBatchRefine(
  entries: RefineBatchEntry[],
  env: Env
): Promise<{
  results: Array<{ id: string; uraian: string; wordCount: number }>;
  provider: string;
  model: string;
}> {
  const chain = buildProviderChain(env);
  if (!chain.length) {
    throw new Error('NO_PROVIDERS_CONFIGURED');
  }

  const payloadForPrompt = entries.map((e, idx) => ({
    no: idx + 1,
    id: e.id,
    kegiatan: e.activityName?.trim() || undefined,
    lokasi: e.location?.trim() || undefined,
    tanggal: e.dateStr?.trim() || undefined,
    poin: e.points.trim(),
  }));

  const userPrompt = `Daftar kunjungan lapangan yang perlu direkonstruksi menjadi paragraf formal 80–120 kata per item:\n${JSON.stringify(
    payloadForPrompt
  )}`;

  const errors: string[] = [];
  const brokenLayers = new Set<string>();

  for (const step of chain) {
    if (brokenLayers.has(step.layer)) continue;
    try {
      const raw = await step.invoke(BATCH_SYSTEM_PROMPT, userPrompt, true, 15000);
      const parsed = parseJsonObject(raw) as {
        results?: Array<{ id?: string; uraian?: string }>;
      };
      const list = Array.isArray(parsed?.results) ? parsed.results : [];
      const byId = new Map<string, string>();
      for (const item of list) {
        if (item && typeof item.id === 'string' && typeof item.uraian === 'string') {
          const cleaned = cleanParagraph(item.uraian);
          if (countWords(cleaned) >= MIN_REFINED_WORDS) {
            byId.set(item.id, cleaned);
          }
        }
      }

      if (byId.size !== entries.length) {
        throw new Error(`Jumlah item valid (${byId.size}) tidak sesuai (${entries.length})`);
      }

      return {
        results: entries.map((e) => {
          const uraian = byId.get(e.id) || '';
          return {
            id: e.id,
            uraian,
            wordCount: countWords(uraian),
          };
        }),
        provider: step.layer,
        model: step.model,
      };
    } catch (err) {
      if (err instanceof ProviderAuthError) {
        brokenLayers.add(step.layer);
      }
      errors.push(`${step.layer}/${step.model}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  console.warn('All AI providers failed (batch):', errors.join(' | '));
  throw new Error('ALL_PROVIDERS_UNAVAILABLE');
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('Origin');
    const cors = buildCorsHeaders(origin, env);

    if (origin && !isOriginAllowed(origin, env)) {
      return jsonResponse(
        { ok: false, code: 'FORBIDDEN_ORIGIN', message: 'Origin tidak diizinkan.' },
        403,
        cors
      );
    }

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: cors });
    }

    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';
    const clientIp = request.headers.get('CF-Connecting-IP') || 'local';

    if (request.method === 'GET' && (path === '/' || path === '/api/health')) {
      return jsonResponse(
        {
          ok: true,
          service: 'laper-ai-worker',
          authConfigured: Boolean((env.TEAM_ACCESS_CODE || '').trim()),
          providersConfigured: {
            gemini: Boolean((env.GEMINI_API_KEY || '').trim()),
            groq: Boolean((env.GROQ_API_KEY || '').trim()),
            openrouter: Boolean((env.OPENROUTER_API_KEY || '').trim()),
          },
        },
        200,
        cors
      );
    }

    const secretCode = (env.TEAM_ACCESS_CODE || '').trim();
    if (!secretCode) {
      return jsonResponse(
        {
          ok: false,
          code: 'SERVER_MISCONFIGURED',
          message: 'Kode akses kantor belum dikonfigurasi di Worker.',
        },
        500,
        cors
      );
    }

    if (request.method === 'POST' && path === '/api/verify') {
      if (isVerifyBlocked(clientIp)) {
        return jsonResponse(
          {
            ok: false,
            code: 'TOO_MANY_ATTEMPTS',
            message: 'Terlalu banyak percobaan kode salah. Coba lagi beberapa menit lagi.',
          },
          429,
          cors
        );
      }

      let body: { code?: unknown } = {};
      try {
        body = (await request.json()) as { code?: unknown };
      } catch {
        return jsonResponse(
          { ok: false, code: 'BAD_REQUEST', message: 'Format permintaan tidak valid.' },
          400,
          cors
        );
      }

      const code = typeof body.code === 'string' ? body.code.trim() : '';
      if (!code || code.length > 64) {
        return jsonResponse(
          { ok: false, code: 'INVALID_CODE', message: 'Masukkan kode akses kantor yang benar.' },
          401,
          cors
        );
      }

      const matched = await constantTimeEqualCodes(code, secretCode);
      if (!matched) {
        recordVerifyFailure(clientIp);
        return jsonResponse(
          { ok: false, code: 'INVALID_CODE', message: 'Kode akses tidak sesuai.' },
          401,
          cors
        );
      }

      const token = await issueAccessToken(secretCode);
      return jsonResponse({ ok: true, token }, 200, cors);
    }

    if (request.method === 'POST' && (path === '/api/refine' || path === '/api/refine-batch')) {
      const token = getBearerToken(request);
      if (!token || !(await verifyAccessToken(token, secretCode))) {
        return jsonResponse(
          {
            ok: false,
            code: 'UNAUTHORIZED',
            message: 'Sesi kode akses tidak berlaku atau kode kantor telah diperbarui.',
          },
          401,
          cors
        );
      }

      if (!checkRateLimit(refineRequests, clientIp, 80, 10 * 60 * 1000)) {
        return jsonResponse(
          {
            ok: false,
            code: 'RATE_LIMITED',
            message: 'Terlalu banyak permintaan dalam waktu singkat. Coba sesaat lagi.',
          },
          429,
          cors
        );
      }

      if (path === '/api/refine') {
        let body: Partial<RefineSingleInput> = {};
        try {
          body = (await request.json()) as Partial<RefineSingleInput>;
        } catch {
          return jsonResponse(
            { ok: false, code: 'BAD_REQUEST', message: 'Format JSON tidak valid.' },
            400,
            cors
          );
        }

        const points = typeof body.points === 'string' ? body.points.trim() : '';
        if (points.length < 4) {
          return jsonResponse(
            {
              ok: false,
              code: 'POINTS_TOO_SHORT',
              message: 'Ketik poin hasil kunjungan minimal beberapa kata terlebih dahulu.',
            },
            400,
            cors
          );
        }

        try {
          const out = await runSingleRefine(
            {
              points: points.slice(0, MAX_POINTS_CHARS),
              activityName:
                typeof body.activityName === 'string' ? body.activityName.slice(0, 220) : undefined,
              location: typeof body.location === 'string' ? body.location.slice(0, 220) : undefined,
              dateStr: typeof body.dateStr === 'string' ? body.dateStr.slice(0, 60) : undefined,
              variationSeed:
                typeof body.variationSeed === 'number' ? body.variationSeed : undefined,
            },
            env
          );
          return jsonResponse({ ok: true, ...out }, 200, cors);
        } catch {
          return jsonResponse(
            {
              ok: false,
              code: 'ALL_PROVIDERS_UNAVAILABLE',
              message: 'Seluruh penyedia AI sedang tidak tersedia.',
            },
            503,
            cors
          );
        }
      }

      // /api/refine-batch
      let batchBody: { items?: unknown } = {};
      try {
        batchBody = (await request.json()) as { items?: unknown };
      } catch {
        return jsonResponse(
          { ok: false, code: 'BAD_REQUEST', message: 'Format JSON tidak valid.' },
          400,
          cors
        );
      }

      if (!Array.isArray(batchBody.items) || batchBody.items.length === 0) {
        return jsonResponse(
          { ok: false, code: 'BAD_REQUEST', message: 'Daftar kunjungan kosong.' },
          400,
          cors
        );
      }

      if (batchBody.items.length > MAX_BATCH_ITEMS) {
        return jsonResponse(
          {
            ok: false,
            code: 'BATCH_TOO_LARGE',
            message: `Maksimal ${MAX_BATCH_ITEMS} kunjungan dalam sekali proses AI.`,
          },
          400,
          cors
        );
      }

      const normalizedEntries: RefineBatchEntry[] = [];
      for (const rawItem of batchBody.items) {
        if (!rawItem || typeof rawItem !== 'object') continue;
        const rec = rawItem as Record<string, unknown>;
        const id = typeof rec.id === 'string' ? rec.id.trim() : '';
        const points = typeof rec.points === 'string' ? rec.points.trim() : '';
        if (!id || points.length < 4) continue;
        normalizedEntries.push({
          id: id.slice(0, 120),
          points: points.slice(0, MAX_POINTS_CHARS),
          activityName:
            typeof rec.activityName === 'string' ? rec.activityName.slice(0, 220) : undefined,
          location: typeof rec.location === 'string' ? rec.location.slice(0, 220) : undefined,
          dateStr: typeof rec.dateStr === 'string' ? rec.dateStr.slice(0, 60) : undefined,
        });
      }

      if (!normalizedEntries.length) {
        return jsonResponse(
          {
            ok: false,
            code: 'POINTS_TOO_SHORT',
            message: 'Belum ada poin kunjungan yang cukup untuk dirapikan AI.',
          },
          400,
          cors
        );
      }

      try {
        const out = await runBatchRefine(normalizedEntries, env);
        return jsonResponse({ ok: true, ...out }, 200, cors);
      } catch {
        return jsonResponse(
          {
            ok: false,
            code: 'ALL_PROVIDERS_UNAVAILABLE',
            message: 'Seluruh penyedia AI sedang tidak tersedia.',
          },
          503,
          cors
        );
      }
    }

    return jsonResponse({ ok: false, code: 'NOT_FOUND', message: 'Endpoint tidak ditemukan.' }, 404, cors);
  },
};
