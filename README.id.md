# StockLint

Pemeriksa preflight untuk submission microstock. Seperti ESLint, tapi untuk kontributor stock.

StockLint memeriksa folder batch dan CSV metadatanya **sebelum** upload, lalu melaporkan masalah yang biasanya bikin file ditolak: header CSV salah, file hilang atau kelebihan, judul kepanjangan, jumlah dan duplikat keyword, kategori kosong, ekstensi salah, file terlalu besar, dimensi dan megapiksel gambar, padding transparan PNG, file duplikat persis, sisa GPS di EXIF, dan metadata dasar video.

Profil platform yang didukung: **Adobe Stock**, **Shutterstock**, **Vecteezy**, **MiriCanvas**, dan **Pond5**.

> StockLint tidak resmi dan tidak berafiliasi dengan Adobe, Shutterstock, Vecteezy, MiriCanvas, atau Pond5. Lolos StockLint tidak menjamin diterima. Aturan platform bisa berubah; setiap profil mencantumkan sumber dan tanggal terakhir diverifikasi, dan batas yang belum terverifikasi dibiarkan kosong, bukan dikarang.

English: [README.md](README.md)

## Instalasi

Jalankan tanpa instalasi:

```sh
npx stocklint check ./batch --platform adobe-stock
```

Atau instal global:

```sh
npm install -g stocklint
stocklint --help
```

Dari source:

```sh
git clone https://github.com/Aderali06/stocklint.git
cd stocklint
node bin/stocklint.js --help
```

Butuh Node.js 18 atau lebih baru. Tidak ada dependensi runtime. Pemeriksaan video memakai `ffprobe` dari ffmpeg bila tersedia, dan dilewati dengan peringatan bila tidak ada.

## Cara pakai

```sh
node bin/stocklint.js check ./batch --platform adobe-stock --csv metadata.csv
node bin/stocklint.js check ./batch --platform shutterstock --format json
node bin/stocklint.js platforms
node bin/stocklint.js rules --platform vecteezy
```

Kalau `--csv` tidak diisi, StockLint mencari `metadata.csv` di folder, atau satu-satunya file CSV yang ada.

Kode keluar: `0` tidak ada error, `1` ada error, `2` kesalahan pemakaian.

Coba contoh bawaan (buat dulu aset contohnya):

```sh
npm run examples
node bin/stocklint.js check examples/valid --platform adobe-stock
node bin/stocklint.js check examples/invalid --platform adobe-stock
```

## Server MCP

StockLint menyediakan server MCP lewat stdio dengan engine pemeriksaan yang sama, supaya asisten AI bisa memeriksa batch untukmu:

```sh
node bin/stocklint-mcp.js
```

Tool: `stocklint_check`, `stocklint_platforms`, `stocklint_rules`.

## Profil platform

Profil ada di folder [`profiles/`](profiles/) sebagai JSON biasa, terpisah dari engine, supaya kontributor bisa memperbaiki batas atau menambah platform tanpa menyentuh kode checker. Setiap profil mencatat sumbernya dan tanggal `lastVerified`. Kalau sumber platform saling berbeda, catatan profil menyebutkannya, dan apakah StockLint memberi peringatan atau error bergantung pada ambang batas yang dikonfigurasi di profil, bukan menebak. Batas yang belum bisa diverifikasi diisi `null` dan tidak dipaksakan.

## Batasan

- StockLint memeriksa file dan metadata, bukan kualitas artistik, nilai komersial, merek dagang di gambar, atau model dan property release.
- Deteksi konten mirip baru sebatas duplikat persis. Deteksi near-duplicate ada di roadmap.
- Dekode margin alpha PNG mendukung PNG 8-bit dan 16-bit non-interlaced, termasuk file palette 8-bit (tRNS dihormati). File interlaced dan file palette dengan bit depth rendah dilaporkan sebagai dilewati.
- Kehalusan loop video belum diverifikasi. Baru metadata stream yang dilaporkan.
- File EPS dan AI hanya diperiksa ekstensi dan ukurannya.

## Kontribusi

Kontribusi diterima, terutama update profil platform, aturan baru, dan fixture tes. Lihat [CONTRIBUTING.md](CONTRIBUTING.md) dan [docs/GOOD_FIRST_ISSUES.md](docs/GOOD_FIRST_ISSUES.md).

## Peta jalan

Lihat [ROADMAP.md](ROADMAP.md).

## Lisensi

MIT. Lihat [LICENSE](LICENSE).
