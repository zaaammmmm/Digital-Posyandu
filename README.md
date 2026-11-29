# Posify — Frontend (Buku Posyandu Digital)

Frontend prototype untuk lomba web development. Dibangun dari `PRD-Digital-Posyandu` (SDG 3, Smart Lifestyle & Digital Wellbeing).
Stack: **Vite + React 18 + React Router 6 + Framer Motion**, CSS biasa (tanpa Tailwind).

## Menjalankan
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # hasil di /dist
```
Deploy ke Vercel/Netlify: `vercel.json` dan `public/_redirects` sudah menangani SPA fallback.

## Konfigurasi backend (autentikasi)
```bash
cp .env.example .env     # lalu isi VITE_API_URL dengan alamat backend
```
| Variabel | Bawaan | Keterangan |
|---|---|---|
| `VITE_API_URL` | `http://localhost:3000/api` | Alamat dasar API (tanpa `/` di akhir) |
| `VITE_AUTH_LOGIN_PATH` | `/auth/login` | `POST {email, password}` |
| `VITE_AUTH_REGISTER_PATH` | `/auth/register` | `POST {name, email, password, role}` |

Respons yang dikenali: `{ token | access_token, user: { id, name | nama, email, role } }` (boleh dibungkus `data`).
Bila bentuk request/respons backend berbeda, ubah di `src/lib/api.js` (bagian bertanda **SESUAIKAN**) dan
`src/config.js` (nilai `role` yang dikirim, peran yang boleh didaftarkan). Backend harus mengizinkan CORS dari
alamat frontend. Token disimpan di `localStorage` dan dikirim sebagai `Authorization: Bearer <token>` oleh `apiFetch()`.

> Font (Baloo 2 + Plus Jakarta Sans) dimuat dari Google Fonts. Untuk demo offline, pasang
> `@fontsource/baloo-2` dan `@fontsource/plus-jakarta-sans`, lalu import di `main.jsx`.

## Identitas visual
| Token | Hex | Pemakaian |
|---|---|---|
| `--pink` | `#ED1566` | Aksi utama, grafik, aksen |
| `--deep` | `#9E1348` | Judul, status "Terverifikasi", hover |
| `--soft` | `#F46095` | Garis dekoratif, gradien |
| `--blush` | `#FCE4EC` | Latar kartu/chip |
| `--white` | `#FFFFFF` | Permukaan |

Semua ada di `:root` pada `src/index.css`. Font heading **Baloo 2** (bulat, hangat, ramah anak) + body **Plus Jakarta Sans** (jelas dibaca, karya desainer Indonesia).

### Logo
Logo memakai `public/logoo.png` (komponen `Logo` di `src/components/ui.jsx`, tirai transisi di `src/context/Transition.jsx`,
dan favicon di `index.html`). Untuk menggantinya cukup timpa berkas tersebut. Teks "Posify" di samping logo bisa
dimatikan dengan `<Logo text={false} />` bila gambar logo sudah memuat tulisan.

## Animasi & transisi
- **Transisi halaman (tirai dari bawah)** — `src/context/Transition.jsx`. Dua lapis layar naik dari bawah dengan sisi lurus (menutup penuh), rute berganti saat layar menutup, lalu terus naik ke atas. Pakai `<TLink to="...">`. Tambahkan prop `soft` untuk perpindahan tab di dalam aplikasi (fade-slide ringan) supaya tidak terasa berat.
- **Landing**: headline per kata, parallax mouse pada ponsel & chip, section *Alur data* (sticky, dikendalikan scroll: layar ponsel berganti Kader → Bidan → Orang tua), fitur bento sederhana, kartu peran dengan lapisan merah yang menutup dari bawah hanya saat disorot.
- **Aplikasi**: counter angka, grafik interaktif (ketuk titik), ring progres, typewriter ringkasan, stepper kunjungan, bottom-sheet, kartu verifikasi yang "terbang" saat disahkan, confetti pada sukses simpan.
- Menghormati `prefers-reduced-motion` (`MotionConfig reducedMotion="user"` + CSS).

## Struktur
```
src/
  context/   Transition.jsx (tirai + TLink) · Auth.jsx (login/daftar ke backend + Guard)
  components/ ui.jsx (ikon, logo, counter, badge, dll) · GrowthChart.jsx · Shell.jsx · Toast.jsx
  pages/     Landing · Login · Register · Parent (5 halaman) · Cadre (6 halaman) · NotFound
  data/      mock.js  ← SELURUH data sintetis; ganti dengan pemanggilan API
```

## Rute
| Peran | Rute |
|---|---|
| Publik | `/` · `/masuk` · `/daftar` |
| Orang Tua | `/ortu` · `/ortu/pertumbuhan` · `/ortu/imunisasi` · `/ortu/ringkasan` · `/ortu/koreksi` |
| Kader / Bidan | `/kader` · `/kader/anak` · `/kader/kunjungan` · `/kader/verifikasi` · `/kader/rekap` · `/kader/buku` |

Login memakai email + kata sandi ke backend; peran (`parent` / `cadre` / `midwife`) berasal dari respons server. **Hanya Bidan** yang dapat menekan *Sahkan* (sesuai PRD US-T01).

## Kesesuaian dengan PRD
- Data sintetis saja; tidak ada identitas anak nyata.
- Tidak ada label diagnosis. Pengukuran janggal hanya diberi **penanda "perlu diperiksa ulang"**, nilai tidak diubah otomatis.
- Status selalu **ikon + teks** (bukan warna saja). "Belum tercatat" dibedakan dari "belum diberikan".
- Grafik: pita rujukan diberi label **"ilustrasi, bukan standar WHO"**. Perhitungan z-score/klasifikasi asli wajib dari modul backend tervalidasi.
- Jadwal imunisasi diberi banner **"contoh demo"** (belum katalog yang disahkan).
- Ringkasan menampilkan waktu pembentukan, sumber edukasi, dan disclaimer.
- Koreksi: catatan resmi tidak berubah sebelum ditinjau.

## Cakupan terhadap PRD
Sudah (UI): FR-03/04/05/06/07, FR-09/10 (contoh), FR-12, FR-13, FR-14 (sebagian), FR-16 (UI ringkasan), FR-17 (permintaan koreksi), FR-18 (tombol ekspor contoh).
Belum (butuh backend/tim lain): RBAC server, penyimpanan, audit trail nyata, kalkulasi z-score WHO, katalog imunisasi berversi, pembuatan ringkasan AI + safety checker, pengingat, chatbot RAG (opsional), panduan kader, peran reviewer.

## Titik integrasi backend
Ganti impor dari `data/mock.js` dengan pemanggilan API pada: `Parent.jsx` (series, vaccines, summary, tickets), `Cadre.jsx` (kids, queue, recap, books), (login/daftar sudah terhubung lewat `src/lib/api.js`).

## Saran alur demo (±3 menit)
Landing (scroll morph) → Masuk sebagai **Kader** → Kunjungan baru (isi ukur, kirim) → Masuk **Bidan** → Verifikasi (sahkan) → Masuk **Orang Tua** → Grafik → Ringkasan → Ajukan koreksi.
