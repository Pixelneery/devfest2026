# Sekos

Demo pelaporan masalah kos berbahasa Indonesia untuk DevFest 2026. Penghuni mengirim laporan, pemilik menindaklanjuti, lalu penghuni mengecek perkembangannya.

Repository: [Pixelneery/devfest2026](https://github.com/Pixelneery/devfest2026).

Aplikasi: [Sekos di Google Cloud Run](https://sekos-816667783039.asia-southeast2.run.app).

## Alur demo

Pilihan profil adalah identitas demo, bukan autentikasi produksi. Gunakan data fiktif saja; jangan masukkan data pribadi atau foto penghuni nyata.

| Profil | Peran | Kamar |
| --- | --- | --- |
| `resident-a` | Penghuni | A-01 |
| `resident-b` | Penghuni | B-02 |
| `owner` | Pemilik | Pengelola kos |

1. Pilih `resident-a` dan buat laporan fiktif, misalnya keran bocor di A-01.
2. Beralih ke `owner` untuk melihat laporan dan memperbarui status tindak lanjut.
3. Kembali ke `resident-a` untuk memeriksa perkembangan laporan.
4. Gunakan `resident-b` untuk mencoba alur penghuni kamar B-02 atau memilih “Saya juga terdampak” pada laporan fasilitas bersama.

Pada layar kecil, pilih laporan untuk membuka detail dalam sheet yang dapat ditutup dengan tombol kembali atau Escape. Pada desktop, detail tampil di samping daftar. Indikator Dilaporkan, Diproses, dan Selesai menunjukkan status perbaikan saat ini.

## Menjalankan lokal

Gunakan Node.js 24 LTS dan npm:

```bash
npm ci
SEKOS_STORAGE=memory GOOGLE_CLOUD_PROJECT=gdp-event-ekklvu npm run dev
```

Buka [localhost:3000](http://localhost:3000).

| Variabel server | Nilai | Perilaku |
| --- | --- | --- |
| `SEKOS_STORAGE` | `firestore` | Penyimpanan persisten di Cloud Firestore |
| `SEKOS_STORAGE` | `memory` | Penyimpanan sementara per proses; hilang saat restart dan tidak dibagikan antar instance |
| `GOOGLE_CLOUD_PROJECT` | `gdp-event-ekklvu` | Project Google Cloud |

Pilih mode secara eksplisit. Untuk Firestore lokal, siapkan Application Default Credentials (ADC) di luar repository, lalu jalankan:

```bash
SEKOS_STORAGE=firestore GOOGLE_CLOUD_PROJECT=gdp-event-ekklvu npm run dev
```

Firestore diakses dari server memakai ADC. Di Cloud Run, ADC berasal dari identitas service account runtime yang memiliki izin Firestore, misalnya `roles/datastore.user`. Jangan memasukkan file kunci service account atau kredensial ke source, image, atau variabel `NEXT_PUBLIC_*`.

## Container

```bash
docker build -t sekos .
docker run --rm -p 8080:8080 \
  -e SEKOS_STORAGE=memory \
  -e GOOGLE_CLOUD_PROJECT=gdp-event-ekklvu \
  sekos
```

Dockerfile memakai Node.js 24 Bookworm slim, `npm ci`, dan build terpisah dari runtime. Runtime berjalan sebagai pengguna `node`, menjalankan standalone `server.js`, dan menyertakan `public` serta `.next/static`. Server mendengarkan `0.0.0.0` dengan `PORT=8080` secara default; Cloud Run dapat mengatur `PORT` saat startup.

## Deploy ke Cloud Run

Siapkan autentikasi gcloud, billing, API Cloud Run/Cloud Build/Artifact Registry/Firestore, database Firestore `(default)`, dan izin service account terlebih dahulu. Contoh ini memakai region Jakarta (`asia-southeast2`):

```bash
gcloud run deploy sekos \
  --source . \
  --project gdp-event-ekklvu \
  --region asia-southeast2 \
  --port 8080 \
  --allow-unauthenticated \
  --set-env-vars SEKOS_STORAGE=firestore,GOOGLE_CLOUD_PROJECT=gdp-event-ekklvu
```

Cloud Build menggunakan Dockerfile dalam repository. Tambahkan `--service-account EMAIL_SERVICE_ACCOUNT` untuk memilih identitas runtime yang sudah diberi izin Firestore. Akses publik pada contoh ini hanya untuk demo dengan data fiktif; pilihan profil demo tidak cocok untuk data produksi.

`.dockerignore` dan `.gcloudignore` mengecualikan dependency lokal, hasil build, Git, file environment, dan pola file kredensial dari konteks build/upload. Simpan rahasia di luar repository.

## Teknologi

- Next.js 16.5.1 App Router, React 19.3.1, TypeScript.
- Tailwind CSS 4 dengan loader `@tailwindcss/turbopack`.
- Google Cloud Firestore melalui SDK server `@google-cloud/firestore`.
- Node.js 24 LTS, Docker standalone, Google Cloud Build, dan Cloud Run.

Konfigurasi mempertahankan Cache Components dan Partial Prefetching. Jalankan `npm run lint` dan `npm run build` untuk pemeriksaan sebelum deploy; setelah deploy, ulangi alur demo di atas dengan penyimpanan Firestore.

Smoke test API dapat dijalankan dengan `node scripts/verify-api.mjs http://localhost:3000`. Pengujian ini membuat laporan fiktif, memeriksa pemisahan tampilan kamar, pembaruan pemilik, serta tombol terdampak, lalu menandai laporan uji sebagai selesai.
