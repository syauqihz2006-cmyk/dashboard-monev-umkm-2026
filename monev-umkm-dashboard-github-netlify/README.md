# Dashboard Monev UMKM Naik Kelas 2026

Website dashboard interaktif untuk evaluasi **525 UMKM** binaan **Dinas Koperasi dan Usaha Mikro Kota Depok** di 8 kecamatan. Dibangun dengan HTML, CSS, dan JavaScript statis agar ringan, cepat, dan mudah dipublikasikan melalui **GitHub** dan **Netlify** tanpa perlu proses build tambahan.

## Struktur File
- `index.html` — Halaman utama dashboard (3 tampilan: Ringkasan Eksekutif, Analitik Mendalam, Eksplorasi Data)
- `styles.css` — Desain responsif bergaya institusional (*Civic Forest & Warm Slate*)
- `data.js` — Dataset bersih hasil olahan dari lembar `Data Bersih` (525 responden)
- `app.js` — Logika filter dinamis, grafik interaktif Chart.js, pencarian, pengurutan, modal detail, dan ekspor CSV
- `netlify.toml` — Konfigurasi publikasi statis & *security headers* untuk Netlify

## Cara Menjalankan di GitHub & Netlify

### 1. Upload ke GitHub
1. Buat repository baru di [GitHub](https://github.com/new), misalnya `dashboard-monev-umkm-2026`.
2. Ekstrak seluruh isi folder ini ke komputer Anda.
3. Unggah semua file (`index.html`, `styles.css`, `data.js`, `app.js`, `netlify.toml`, `README.md`, `.gitignore`) ke branch `main` menggunakan antarmuka GitHub **Add file → Upload files**, atau lewat terminal:
   ```bash
   git init
   git add .
   git commit -m "Deploy Dashboard Monev UMKM Naik Kelas 2026"
   git branch -M main
   git remote add origin https://github.com/USERNAME/dashboard-monev-umkm-2026.git
   git push -u origin main
   ```

### 2. Publikasikan di Netlify
1. Masuk ke [Netlify](https://app.netlify.com/) dan pilih **Add new site → Import an existing project**.
2. Pilih **GitHub**, lalu pilih repository `dashboard-monev-umkm-2026`.
3. Biarkan pengaturan build kosong karena ini situs statis (`netlify.toml` sudah mengatur `publish = "."`).
4. Klik **Deploy site**. Setiap kali Anda memperbarui file di GitHub, Netlify akan otomatis membangun ulang situs.

## Catatan Data
- Nama pemilik usaha tidak disertakan pada paket publikasi web ini demi menjaga privasi data individu di repository publik.
- 5 entri teks ambigu/rentang pada kolom Omzet 2026 dibiarkan kosong agar tidak mendistorsi rata-rata.
- Karena terdapat beberapa usaha berskala besar (> Rp 1 miliar), angka **Median** ditampilkan berdampingan dengan **Total**.
