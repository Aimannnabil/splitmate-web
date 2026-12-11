# SplitMate

SplitMate adalah aplikasi web untuk membagi tagihan restoran berdasarkan pesanan setiap orang. Pesanan dimasukkan manual; aplikasi menghitung subtotal, pajak, service charge, diskon, biaya tambahan, dan total akhir setiap anggota.

## Fitur

- Membuat, membuka kembali, dan menghapus sesi Split Bill.
- Menambah anggota; anggota yang sudah memiliki pesanan tidak dapat dihapus.
- CRUD pesanan dengan pemesan tunggal, harga satuan, kuantitas, dan subtotal otomatis.
- Mengatur pajak, service charge, dan diskon dalam bentuk persentase atau nominal serta biaya tambahan nominal.
- Membagi setiap komponen biaya secara proporsional kepada anggota.
- Melihat rincian per anggota, mencetak hasil, dan mengunduh laporan CSV.
- Mendukung SQLite untuk lokal dan PostgreSQL persisten untuk Netlify.

## Teknologi

- Node.js dan Express.js
- EJS dengan `express-ejs-layouts`
- Sequelize ORM
- SQLite (lokal), PostgreSQL (Netlify)
- HTML, CSS, dan JavaScript

Netlify menggunakan Node.js 20. Untuk pengembangan lokal, Node.js 18 LTS atau lebih baru direkomendasikan.

## Menjalankan Secara Lokal

```powershell
cd C:\Users\HELLO\app.js
npm install
npm test
npm start
```

Buka `http://localhost:3000`. Secara default aplikasi memakai SQLite di `database/splitmate.sqlite`. `PORT` dapat diatur untuk memilih port lain.

## Deploy ke Netlify

Project sudah memiliki `netlify.toml` dan Netlify Function untuk menjalankan Express. Deploy membutuhkan:

1. Repository GitHub berisi source project: `https://github.com/Aimannnabil/splitmate-web`.
2. Database PostgreSQL hosted, misalnya dari Neon atau Supabase.
3. Site di Netlify yang dihubungkan ke repository tersebut.
4. Environment variables di pengaturan Netlify:
   - `DB_DIALECT=postgres`
   - `DATABASE_URL` = connection string database PostgreSQL (jangan commit nilai ini)
   - `DATABASE_SSL=true` jika provider mensyaratkan SSL

Netlify akan memakai Node.js 20, menjalankan `npm test`, lalu membangun function dari `netlify/functions`. Tabel PostgreSQL dibuat oleh Sequelize saat function pertama dijalankan. Database SQLite lokal dan datanya tidak ikut di-deploy; database hosted akan mulai kosong.

Setelah environment variables diubah, lakukan deploy ulang agar Netlify Functions memuat konfigurasi terbaru. Jangan bagikan connection string database kepada orang lain. Aplikasi belum memiliki login atau pembatasan akses, sehingga siapa pun yang membuka URL publik dapat melihat, mengubah, dan menghapus sesi. Gunakan hanya data yang boleh dibagikan atau tambahkan proteksi akses sebelum membagikan URL publik.

## Struktur Database

- `Sessions`: nama sesi.
- `Members`: anggota dalam sesi.
- `Orders`: pesanan, pemesan, harga satuan, kuantitas, dan subtotal.
- `BillSettings`: komponen biaya per sesi.

Relasi Sequelize membatasi anggota, pesanan, dan pengaturan ke sesi masing-masing. Untuk SQLite lokal, startup membuat backup bertanggal sebelum penyesuaian skema dan mempertahankan tabel lama dengan nama berawalan `Legacy_` bila ditemukan. Netlify tidak menggunakan file SQLite lokal.

## Algoritma Matematika

- Subtotal pesanan = harga satuan × kuantitas.
- Subtotal anggota = jumlah subtotal seluruh pesanannya.
- Pajak dan service charge persentase dihitung dari subtotal total. Komponen nominal memakai nilai input.
- Diskon persentase dihitung dari subtotal total; diskon nominal menggunakan nilai input. Biaya tambahan adalah nominal.
- Setiap komponen dialokasikan secara proporsional berdasarkan subtotal anggota memakai largest remainder: ambil alokasi integer ke bawah, lalu bagikan rupiah tersisa kepada anggota dengan sisa pecahan terbesar.
- Jika subtotal semua anggota nol, alokasi proporsional bernilai nol.
- Grand total = subtotal + pajak + service charge + biaya tambahan - diskon.
- Validasi memastikan jumlah total per anggota sama dengan grand total dan total bayar anggota tidak negatif.

## OOP dan Asynchronous Programming

- `Order` menyimpan atribut pesanan dan menyediakan `calculateSubtotal()`.
- `BillComponent` adalah parent class; `TaxComponent` dan `ServiceChargeComponent` mewarisi serta mengimplementasikan `calculate()` secara polymorphic.
- `BillCalculator` menggunakan class komponen untuk menghitung subtotal anggota, komponen tagihan, grand total, dan validasinya.
- CRUD memakai Sequelize dengan Promise dan `async/await`. Ekspor CSV memakai `fs/promises` secara asynchronous dan menulis ke direktori sementara agar kompatibel dengan Netlify Functions.

## Pengujian

Jalankan `npm test`. Pengujian meliputi contoh subtotal Rp106.000, pajak Rp10.600, service charge Rp5.300, grand total Rp121.900, pembagian pembayaran anggota, largest remainder, dan subtotal nol.
