# Sipeal Usaha

Pencatat keuangan untuk usaha dagang kecil (toko kelontong, grosir jajan). Dikembangkan dari Sipeal.

## Berkas
| Berkas | Isi |
|---|---|
| `index.html`, `gaya.css` | tampilan |
| `app.js` | inti: dompet, chat, ringkasan, analisis |
| `dagang.js` | modul Dagang: kategori, kata kunci, dompet awal, contoh |
| `barang.js` | modul Dagang: daftar barang |
| `pengaturan.js` | halaman Pengaturan: akun, tema, impor/ekspor |
| `excel.js` | pembuat file .xlsx |
| `bon.js` | modul Dagang: bon pelanggan |
| `laporan.js` | laba rugi dan barang terlaris |
| `cepat.js` | jual cepat tanpa mengetik |
| `rekap.js` | susunan lembar ekspor Excel |
| `awan.js` | login dan sinkron akun |
| `firebase-config.js`, `firestore.rules` | pengaturan Firebase |

## Menghubungkan Firebase (project baru)
1. Buka console.firebase.google.com, buat project baru, misalnya `sipeal-usaha`.
2. Authentication > Sign-in method: aktifkan Google.
3. Authentication > Settings > Authorized domains: tambahkan `akhmadadrian0712-collab.github.io`.
4. Firestore Database: buat database, lalu di tab Rules tempel isi `firestore.rules` dan Publish.
5. Project settings > Your apps > Web: salin `firebaseConfig` ke `firebase-config.js`.

## Memasang di GitHub Pages
Settings > Pages > Deploy from a branch > `main` / `(root)`.

## Tahap
- [x] 1. Pondasi
- [x] 2. Daftar barang
- [x] 3. Jual
- [x] 4. Kulakan, stok, pengeluaran
- [x] 5. Bon
- [x] 6. Laporan
- [x] 7. Simulasi (7 hari; belum diuji di toko sungguhan)
