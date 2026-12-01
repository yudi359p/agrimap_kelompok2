# AgriMap (versi pengembangan)

## Menjalankan
Berkas ini harus dibuka lewat server (bukan klik dua kali `index.html`), karena peta dan service worker memakai `fetch`.

    cd agrimap
    python -m http.server 8000      # lalu buka http://localhost:8000

Alternatif: ekstensi Live Server di VS Code, atau unggah folder `agrimap` ke hosting statis (Netlify, GitHub Pages, Vercel).

## Isi folder
- `index.html`, `style.css`, `script.js` : aplikasi lama kamu, dengan login baru (password di-hash) dan tab baru
- `fitur.js` : catatan panen & biaya, kalender kerja (+ unduh .ics), cuaca, harga & mitra, panduan hama, laporan admin
- `data.js` : 30 petani dari Data_Petani_Kelompok2.xlsx (HPP rinci, jadwal panen, panen bulanan, alokasi mitra)
- `data/` : `petak_lahan_petani.geojson`, `citra_rgb.png`, `citra_ndvi.png` (citra Sentinel-2)
- `manifest.json`, `sw.js`, `icons/` : agar bisa dipasang di HP dan tetap terbuka saat sinyal lemah
- `backend/supabase_schema.sql` : skema database online + aturan agar petani hanya melihat datanya sendiri

## Akun
Daftar akun awal ada di `AKUN_AWAL_JANGAN_DIUNGGAH.csv` (di luar folder `agrimap`). Jangan diunggah ke hosting. Segera ganti password lewat menu Akun & Password.

## Keamanan (penting)
Password sekarang disimpan sebagai hash SHA-256 bergaram, bukan teks biasa. Ini lebih baik, tetapi aplikasi masih berjalan sepenuhnya di browser:
hash tetap terbaca di `data.js` dan password lemah bisa ditebak. Untuk dipakai petani sungguhan, pindahkan login dan data ke backend (Supabase/Firebase)
dengan `backend/supabase_schema.sql` sebagai titik awal.

## Catatan data Excel
- Kolom ID di beberapa sheet bernilai `#REF!` dan sheet Data Petani tidak lagi punya kolom identitas. Data dicocokkan berdasarkan urutan baris (PET-001 s.d. PET-030); produksi dan tanggal panen pertama semua cocok.
- Kolom latitude/longitude di Excel kosong. Koordinat cuaca diambil dari pusat poligon di GeoJSON.

## Batasan saat ini
- Catatan panen dan biaya tersimpan di browser perangkat masing-masing (belum sinkron antarperangkat).
- Tugas perawatan di kalender adalah contoh jadwal rutin, bukan anjuran agronomi resmi.
- NDVI Sentinel-2 beresolusi 10 m; petak kecil hanya terdiri dari puluhan piksel. Pakai untuk tren kasar.
