# Kelasku – LMS web/PWA (mirip Google Classroom)

Fitur: akun (daftar/masuk), peran guru & siswa, kelas + kode gabung, forum + komentar, tugas + lampiran file,
pengumpulan tugas + file, penilaian, notifikasi dalam aplikasi, dan bisa dipasang di HP (PWA).

## 1. Coba di komputer
1. Pasang Node.js 18+ dari https://nodejs.org
2. Buka terminal di folder ini, lalu jalankan:
   npm install
   npm start
3. Buka http://localhost:3000

## 2. Taruh online (agar guru & siswa bisa masuk dari HP masing-masing)
Aplikasi harus memakai HTTPS agar bisa dipasang di HP. Pilih salah satu:

**Render.com** (paling mudah)
1. Unggah folder ini ke repository GitHub.
2. Di Render: New > Web Service > pilih repository.
3. Build Command: `npm install` | Start Command: `npm start`
4. Agar data tidak hilang saat restart: tambahkan Disk (mis. mount path `/data`)
   dan Environment Variable `DATA_DIR=/data`. Disk memerlukan paket berbayar.
   Tanpa disk, data akan terhapus setiap kali server restart atau deploy ulang.

**Railway.app**: sama seperti di atas; buat Volume, mount ke `/data`, set `DATA_DIR=/data`.

**VPS sendiri**: jalankan `npm start` dengan pm2, lalu pasang Nginx + HTTPS (Let's Encrypt).

## 3. Pasang di HP Android
1. Buka alamat aplikasi (https://...) di Chrome.
2. Ketuk menu ⋮ > **Instal aplikasi** (atau "Tambahkan ke layar utama").
3. Ikon Kelasku muncul di layar utama dan berjalan layar penuh seperti aplikasi biasa.

## 4. (Opsional) Jadikan file APK
1. Buka https://www.pwabuilder.com dan masukkan alamat aplikasi Anda.
2. Pilih Package for stores > Android > unduh paketnya (APK untuk dipasang langsung, AAB untuk Play Store).

## Catatan
- Data disimpan di `data/db.json`, file unggahan di `data/uploads`. Cadangkan folder `data` secara berkala.
- Cocok untuk satu sekolah/kelas kecil. Untuk ribuan pengguna, ganti penyimpanan JSON dengan database (PostgreSQL/SQLite).
- Notifikasi tampil di dalam aplikasi (lonceng) dan diperbarui tiap 20 detik. Notifikasi push saat aplikasi tertutup belum ada.
