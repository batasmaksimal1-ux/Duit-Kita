# Keuangan Keluarga

Web app mobile-first pencatat keuangan keluarga (Next.js App Router + Tailwind CSS).

## Setup Singkat

### 1. Google Sheets API
- Buat project di [Google Cloud Console](https://console.cloud.google.com/), aktifkan **Google Sheets API**.
- Buat **Service Account**, buat key JSON, salin `client_email` ke `GOOGLE_SERVICE_ACCOUNT_EMAIL` dan `private_key` ke `GOOGLE_PRIVATE_KEY`.
- Buat Google Spreadsheet baru, salin ID dari URL (`docs.google.com/spreadsheets/d/<ID>/edit`) ke `GOOGLE_SHEETS_ID`.
- Klik **Share** pada spreadsheet ke email Service Account sebagai **Editor** (tab `Transaksi` & `Pengaturan` otomatis dibuat saat pertama kali diakses).

### 2. Gemini API
- Buat API key di [Google AI Studio](https://aistudio.google.com/apikey).
- Isi ke `GEMINI_API_KEY`.

### 3. Fonnte WA Grup (Opsional)
- Login ke dashboard [Fonnte](https://fonnte.com/), hubungkan nomor WA, salin token ke `WA_API_TOKEN`.
- Isi `WA_API_URL=https://api.fonnte.com/send` dan ID grup WA (`120363...@g.us`) ke `WA_GROUP_ID`.
- Jika env WA dikosongkan, aplikasi tetap berjalan normal tanpa notif WA.

### 4. Jalankan Lokal & Deploy Vercel
- Salin `.env.example` menjadi `.env.local` dan lengkapi nilainya.
- Jalankan lokal: `npm install && npm run dev`.
- Deploy ke Vercel: push repo ke GitHub, import di Vercel, masukkan semua Environment Variables di Settings, lalu deploy.
