/**
 * Klien optimalisasi "Uraian kegiatan" berbasis AI melalui Cloudflare Worker,
 * lengkap dengan penyimpanan sesi Kode Akses Kantor di perangkat (`localStorage`)
 * dan fallback cerdas ke Uraian Preset bila seluruh provider AI tidak tersedia.
 */

import { URAIAN_VARIATION_GROUPS } from './perjadinTypes';

export const AI_ACCESS_STORAGE_KEY = 'laper_ai_access_v1';
export const AI_WORKER_URL_STORAGE_KEY = 'laper_ai_worker_url_v1';

export interface SavedAiAccess {
  token: string;
  verifiedAt: number;
}

export interface UraianAiHistoryEntry {
  /** Catatan/poin ringkas asli yang diketik pengguna sebelum dirapikan AI/preset */
  originalPoints: string;
  /** Teks hasil terakhir dari AI atau preset cadangan */
  generatedText: string;
  /** Sumber hasil terakhir */
  source: 'ai' | 'preset-fallback';
  /** Nama kategori preset bila berasal dari fallback */
  presetGroupLabel?: string;
  /** Urutan variasi ke-berapa (untuk tombol Buat Ulang) */
  variationSeed: number;
}

export class AiAuthRequiredError extends Error {
  readonly reason: 'missing' | 'expired';
  constructor(reason: 'missing' | 'expired', message?: string) {
    super(
      message ||
        (reason === 'expired'
          ? 'Kode akses kantor telah diperbarui. Silakan masukkan kode terbaru.'
          : 'Masukkan kode akses kantor untuk mengaktifkan fitur AI.')
    );
    this.name = 'AiAuthRequiredError';
    this.reason = reason;
  }
}

export function countUraianWords(text: string | undefined | null): number {
  const cleaned = (text || '').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function getBuildWorkerUrl(): string {
  return (import.meta.env.VITE_AI_WORKER_URL || '').trim().replace(/\/+$/, '');
}

export function getCustomWorkerUrl(): string {
  try {
    return (localStorage.getItem(AI_WORKER_URL_STORAGE_KEY) || '').trim().replace(/\/+$/, '');
  } catch {
    return '';
  }
}

export function saveCustomWorkerUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');
    if (cleaned) {
      localStorage.setItem(AI_WORKER_URL_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(AI_WORKER_URL_STORAGE_KEY);
    }
  } catch {
    // Abaikan kegagalan storage pada mode privat ketat
  }
}

export function resolveAiWorkerUrl(): string {
  const custom = getCustomWorkerUrl();
  if (custom) return custom;
  const fromEnv = getBuildWorkerUrl();
  if (fromEnv) return fromEnv;
  if (import.meta.env.DEV) return 'http://127.0.0.1:8787';
  return '';
}

export function loadAiAccessState(): SavedAiAccess | null {
  try {
    const raw = localStorage.getItem(AI_ACCESS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedAiAccess>;
    if (typeof parsed.token !== 'string' || !parsed.token.trim()) return null;
    return {
      token: parsed.token.trim(),
      verifiedAt: typeof parsed.verifiedAt === 'number' ? parsed.verifiedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function saveAiAccessState(token: string): SavedAiAccess {
  const entry: SavedAiAccess = {
    token: token.trim(),
    verifiedAt: Date.now(),
  };
  try {
    localStorage.setItem(AI_ACCESS_STORAGE_KEY, JSON.stringify(entry));
  } catch {
    // Abaikan kegagalan storage
  }
  return entry;
}

export function clearAiAccessState(): void {
  try {
    localStorage.removeItem(AI_ACCESS_STORAGE_KEY);
  } catch {
    // Abaikan kegagalan storage
  }
}

export async function verifyTeamAccessCode(
  code: string,
  workerUrlOverride?: string
): Promise<SavedAiAccess> {
  const baseUrl = (workerUrlOverride ?? resolveAiWorkerUrl()).trim().replace(/\/+$/, '');
  if (!baseUrl) {
    throw new Error(
      'URL layanan AI Worker belum dikonfigurasi. Isi VITE_AI_WORKER_URL atau masukkan URL Worker pada pengaturan lanjutan.'
    );
  }

  const trimmedCode = code.trim();
  if (!trimmedCode) {
    throw new Error('Masukkan kode akses kantor terlebih dahulu.');
  }

  let res: Response;
  try {
    res = await fetch(`${baseUrl}/api/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code: trimmedCode }),
    });
  } catch {
    throw new Error(
      'Tidak dapat menghubungi layanan AI Worker. Periksa koneksi internet atau alamat Worker.'
    );
  }

  const payload = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    token?: string;
    message?: string;
  };

  if (!res.ok || !payload.ok || !payload.token) {
    throw new Error(payload.message || 'Kode akses kantor tidak sesuai.');
  }

  if (workerUrlOverride !== undefined && workerUrlOverride.trim() !== getBuildWorkerUrl()) {
    saveCustomWorkerUrl(workerUrlOverride);
  }

  return saveAiAccessState(payload.token);
}

/**
 * Memilih variasi Uraian Preset paling relevan berdasarkan kata kunci pada catatan pengguna
 * ketika seluruh penyedia AI sedang tidak tersedia.
 */
export function pickSmartPresetFallback(
  points: string,
  activityName?: string,
  offsetIndex = 0
): { text: string; groupLabel: string } {
  const haystack = `${points} ${activityName || ''}`.toLowerCase();

  const mentionsSupervision =
    /\b(pengawasan|supervisi|ppl|pml|kortim|petugas|damping|pendampingan|probing)\b/.test(
      haystack
    );
  const mentionsEnumerationOnly =
    !mentionsSupervision &&
    /\b(pendataan|pencacahan|mencacah|cacah|wawancara langsung|kunjungan rumah)\b/.test(haystack);

  let targetGroupId = 'pengawasan-sop-variasi';

  if (
    /\b(belum lengkap|janji|kunjungan ulang|tidak ada di tempat|luar daerah|dititip|lanjutan|tertunda)\b/.test(
      haystack
    )
  ) {
    targetGroupId = 'pendataan-belum-lengkap-variasi';
  } else if (
    /\b(tolak|menolak|enggan|kurang ramah|tertutup|sibuk|terbatas|ragu|keberatan|khawatir)\b/.test(
      haystack
    )
  ) {
    targetGroupId = mentionsEnumerationOnly
      ? 'pendataan-kurang-ramah-variasi'
      : 'pengawasan-kurang-ramah-variasi';
  } else if (
    /\b(bina|pembinaan|keliru|salah|inkonsisten|kurang teliti|lambat|tempo|konsep|evaluasi|koreksi|tergesa)\b/.test(
      haystack
    )
  ) {
    targetGroupId = 'pengawasan-pembinaan-variasi';
  } else if (/\b(ramah|kooperatif|terbuka|antusias|hangat|responsif|sukarela)\b/.test(haystack)) {
    targetGroupId = mentionsEnumerationOnly
      ? 'pendataan-lengkap-variasi'
      : 'pengawasan-ramah-variasi';
  } else if (mentionsEnumerationOnly) {
    targetGroupId = 'pendataan-lengkap-variasi';
  }

  const group =
    URAIAN_VARIATION_GROUPS.find((g) => g.id === targetGroupId) || URAIAN_VARIATION_GROUPS[0];
  const count = group.variations.length;
  const startIdx = Math.floor(Math.random() * count);
  const chosen = group.variations[(startIdx + Math.max(0, offsetIndex)) % count];

  return {
    text: chosen,
    groupLabel: group.label.replace(/\s*\(dengan variasi\)\s*/i, '').trim(),
  };
}

export interface RefineSingleRequest {
  points: string;
  activityName?: string;
  location?: string;
  dateStr?: string;
  variationSeed?: number;
}

export interface RefineSingleOutcome {
  uraian: string;
  wordCount: number;
  source: 'ai' | 'preset-fallback';
  provider?: string;
  presetGroupLabel?: string;
}

async function fetchWithClientTimeout(
  url: string,
  init: RequestInit,
  timeoutMs: number
): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

export async function refineSingleUraianWithFallback(
  req: RefineSingleRequest
): Promise<RefineSingleOutcome> {
  const access = loadAiAccessState();
  if (!access) {
    throw new AiAuthRequiredError('missing');
  }

  const baseUrl = resolveAiWorkerUrl();
  if (!baseUrl) {
    console.warn('[Laper AI] Fallback ke preset: alamat AI Worker belum dikonfigurasi.');
    const fb = pickSmartPresetFallback(req.points, req.activityName, req.variationSeed || 0);
    return {
      uraian: fb.text,
      wordCount: countUraianWords(fb.text),
      source: 'preset-fallback',
      presetGroupLabel: fb.groupLabel,
    };
  }

  try {
    const res = await fetchWithClientTimeout(
      `${baseUrl}/api/refine`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${access.token}`,
        },
        body: JSON.stringify(req),
      },
      32000
    );

    if (res.status === 401) {
      clearAiAccessState();
      const errBody = (await res.json().catch(() => ({}))) as { message?: string };
      throw new AiAuthRequiredError('expired', errBody.message);
    }

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      uraian?: string;
      wordCount?: number;
      provider?: string;
      code?: string;
      message?: string;
    };

    if (res.status === 400 && data.code === 'POINTS_TOO_SHORT') {
      throw new Error(data.message || 'Ketik poin singkat hasil kunjungan terlebih dahulu.');
    }

    if (res.ok && data.ok && typeof data.uraian === 'string' && data.uraian.trim()) {
      const cleaned = data.uraian.trim();
      return {
        uraian: cleaned,
        wordCount: data.wordCount || countUraianWords(cleaned),
        source: 'ai',
        provider: data.provider,
      };
    }

    console.warn(
      '[Laper AI] Fallback ke preset:',
      `HTTP ${res.status}${data.code ? ` (${data.code})` : ''}${data.message ? ` - ${data.message}` : ''}`
    );
  } catch (err) {
    if (err instanceof AiAuthRequiredError) throw err;
    if (err instanceof Error && err.message.includes('poin singkat')) throw err;
    console.warn(
      '[Laper AI] Fallback ke preset:',
      err instanceof Error ? err.message : 'Koneksi ke AI Worker gagal atau timeout'
    );
  }

  const fb = pickSmartPresetFallback(req.points, req.activityName, req.variationSeed || 0);
  return {
    uraian: fb.text,
    wordCount: countUraianWords(fb.text),
    source: 'preset-fallback',
    presetGroupLabel: fb.groupLabel,
  };
}

export interface RefineBatchItemInput {
  id: string;
  points: string;
  activityName?: string;
  location?: string;
  dateStr?: string;
}

export interface RefineBatchOutcome {
  results: Array<{
    id: string;
    uraian: string;
    wordCount: number;
    presetGroupLabel?: string;
  }>;
  source: 'ai' | 'preset-fallback';
  provider?: string;
}

export async function refineBatchUraianWithFallback(
  items: RefineBatchItemInput[]
): Promise<RefineBatchOutcome> {
  const access = loadAiAccessState();
  if (!access) {
    throw new AiAuthRequiredError('missing');
  }

  const baseUrl = resolveAiWorkerUrl();
  if (baseUrl) {
    try {
      const res = await fetchWithClientTimeout(
        `${baseUrl}/api/refine-batch`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${access.token}`,
          },
          body: JSON.stringify({ items }),
        },
        48000
      );

      if (res.status === 401) {
        clearAiAccessState();
        const errBody = (await res.json().catch(() => ({}))) as { message?: string };
        throw new AiAuthRequiredError('expired', errBody.message);
      }

      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        results?: Array<{ id: string; uraian: string; wordCount?: number }>;
        provider?: string;
        code?: string;
        message?: string;
      };

      if (res.ok && data.ok && Array.isArray(data.results) && data.results.length === items.length) {
        return {
          results: data.results.map((r) => ({
            id: r.id,
            uraian: r.uraian.trim(),
            wordCount: r.wordCount || countUraianWords(r.uraian),
          })),
          source: 'ai',
          provider: data.provider,
        };
      }

      console.warn(
        '[Laper AI] Fallback batch ke preset:',
        `HTTP ${res.status}${data.code ? ` (${data.code})` : ''}${data.message ? ` - ${data.message}` : ''}`
      );
    } catch (err) {
      if (err instanceof AiAuthRequiredError) throw err;
      console.warn(
        '[Laper AI] Fallback batch ke preset:',
        err instanceof Error ? err.message : 'Koneksi ke AI Worker gagal atau timeout'
      );
    }
  } else {
    console.warn('[Laper AI] Fallback batch ke preset: alamat AI Worker belum dikonfigurasi.');
  }

  // Fallback semua item ke variasi preset relevan dengan offset berbeda agar tidak kembar
  return {
    source: 'preset-fallback',
    results: items.map((item, idx) => {
      const fb = pickSmartPresetFallback(item.points, item.activityName, idx);
      return {
        id: item.id,
        uraian: fb.text,
        wordCount: countUraianWords(fb.text),
        presetGroupLabel: fb.groupLabel,
      };
    }),
  };
}
