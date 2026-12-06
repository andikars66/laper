# Panduan Deploy Laper AI Worker (Cloudflare Workers)

Folder `worker/` berisi proxy serverless ringan (gratis hingga 100.000 request/hari di paket Free Cloudflare) untuk fitur **Rapikan Uraian dengan AI** di aplikasi Laper.

## Arsitektur & Urutan Fallback
1. **Verifikasi Kode Akses Kantor (`TEAM_ACCESS_CODE`)** — Pegawai cukup memasukkan kode `LAPER-AI` satu kali di browser masing-masing. Worker menerbitkan token bertanda tangan `HMAC-SHA256` yang disimpan di `localStorage` perangkat.
2. **Lapis 1 (Utama): Google Gemini API** (`gemini-3.1-flash-lite` → `gemini-3.5-flash-lite` → `gemini-3.5-flash`).
3. **Lapis 2 (Fallback 1): Groq API** (`qwen/qwen3.8-27b` → `openai/gpt-oss-20b` → `openai/gpt-oss-120b`).
4. **Lapis 3 (Fallback 2): OpenRouter** (`openrouter/free` — router otomatis model gratis dengan 2x percobaan).
5. **Fallback Lokal di Browser:** Jika seluruh 3 lapis tidak tersedia / offline, aplikasi Laper otomatis memilihkan variasi **Uraian Preset** paling relevan disertai toast peringatan kuning dan tombol **Urungkan** (poin asli pengguna tetap aman).

---

## Cara Klaim Kredit \$10/Bulan dari Akun Google AI Pro (Opsional, Direkomendasikan)
Agar limit per menit (RPM) Gemini jauh lebih lega saat akhir bulan:
1. Buka [Google AI Studio](https://aistudio.google.com/) menggunakan email akun yang berlangganan **Google AI Pro**.
2. Di menu kiri, klik kartu **"Claim your monthly API credits"** (\$10/bulan, tiap grant berlaku 12 bulan).
3. Ikuti panduan aktivasi Google Cloud Billing (umumnya memerlukan deposit prepay awal minimal sekitar \$5; tagihan pemakaian API akan memotong kredit promo \$10/bulan terlebih dahulu).
4. Hubungkan project tersebut ke `GEMINI_API_KEY` yang kamu buat di AI Studio. *(Jika belum ingin mengaktifkan billing, API key Free Tier AI Studio tetap langsung bisa dipakai di Worker ini).*

---

## Langkah Deploy Cloudflare Worker (Sekitar 3 Menit)

Buka terminal di folder `worker/`:

```powershell
cd worker
npm install
npx wrangler login
```

### 1. Deploy Worker Pertama Kali
```powershell
npx wrangler deploy
```
Setelah selesai, terminal akan menampilkan URL publik Worker-mu, misalnya:
`https://laper-ai.<subdomain-kamu>.workers.dev`

### 2. Simpan Kode Akses & API Key ke Cloudflare Secrets
Jalankan satu per satu perintah berikut dan tempelkan nilainya saat diminta (teks tidak ditampilkan di layar demi keamanan):

```powershell
# 1. Kode akses statis kantor -> ketik: LAPER-AI
npx wrangler secret put TEAM_ACCESS_CODE

# 2. Lapis 1: Gemini API Key
npx wrangler secret put GEMINI_API_KEY

# 3. Lapis 2: Groq API Key
npx wrangler secret put GROQ_API_KEY

# 4. Lapis 3: OpenRouter API Key
npx wrangler secret put OPENROUTER_API_KEY
```

### 3. Cek Kesehatan Worker
Buka `https://laper-ai.<subdomain-kamu>.workers.dev/api/health` di browser. Pastikan keluar JSON:
```json
{
  "ok": true,
  "service": "laper-ai-worker",
  "authConfigured": true,
  "providersConfigured": {
    "gemini": true,
    "groq": true,
    "openrouter": true
  }
}
```

---

## Menghubungkan ke Vercel & GitHub Pages

Agar seluruh 30–40 pegawai kantor langsung terhubung tanpa perlu mengisi URL Worker, setel variabel `VITE_AI_WORKER_URL` dengan URL Worker di atas:

1. **Di Vercel:**
   - Buka Project Settings → **Environment Variables**.
   - Tambahkan `VITE_AI_WORKER_URL` = `https://laper-ai.<subdomain-kamu>.workers.dev` → **Redeploy**.
2. **Di GitHub Pages:**
   - Buka Repository GitHub → **Settings** → **Secrets and variables** → **Actions** → tab **Variables**.
   - Klik **New repository variable**: nama `VITE_AI_WORKER_URL`, isi `https://laper-ai.<subdomain-kamu>.workers.dev`.
   - Workflow `.github/workflows/deploy.yml` sudah otomatis membaca variabel tersebut setiap kali push / re-run workflow.

*(Catatan: Domain `https://laper.bpsloteng.web.id` (`*.bpsloteng.web.id`), `*.vercel.app`, dan `*.github.io` sudah otomatis diizinkan. Jika nanti menambah domain lain lagi, cukup tambahkan pada `ALLOWED_ORIGINS` di `worker/wrangler.toml` lalu jalankan `npx wrangler deploy`.)*

---

## Pengujian Lokal (Opsional)
1. Salin `worker/.dev.vars.example` menjadi `worker/.dev.vars` lalu isi API key milikmu.
2. Jalankan `npm run dev` di dalam folder `worker/` (berjalan di `http://127.0.0.1:8787`).
3. Jalankan `npm run dev` di folder utama Laper — mode development otomatis terhubung ke `http://127.0.0.1:8787`.
