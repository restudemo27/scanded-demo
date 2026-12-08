# ScanEd — Demo

Versi demo dari **ScanEd — Smart OMR**, aplikasi pemeriksa lembar jawaban pilihan ganda (LJK) dengan kamera dan AI.

Demo ini **berdiri sendiri**. Tampilannya sama dengan aplikasi asli, tetapi "server"-nya berjalan langsung di browser pengunjung. Demo tidak terhubung ke Google Sheets, Google Drive, Apps Script, atau data sekolah mana pun. Semua nama siswa, NIS, nilai, dan sekolah ("SMA Demo Nusantara") adalah contoh.

---

## Akun demo

Semua akun memakai sandi **`demo1234`**. Di halaman masuk ada tombol **Masuk** untuk setiap akun, jadi tidak perlu mengetik.

| Peran | Username | Yang bisa dicoba |
|---|---|---|
| Admin | `demo.admin` | Semua menu: data master, akun guru, pengaturan aplikasi, penyedia AI, impor data |
| Guru | `demo.guru` | Matematika X-A & X-B. Punya ujian yang sudah dinilai dan ujian yang siap discan |
| Guru | `demo.guru2` | Fisika & Biologi XI-IPA 1 |

Sandi akun demo boleh dibagikan karena tidak terhubung ke data asli.

---

## Cara mencoba

1. **Masuk** sebagai `demo.guru`.
2. **Scan Kamera** → pilih ujian *PH Matematika Bab 2 — Logaritma* → tekan **Foto contoh**. Aplikasi membuat foto LJK yang sudah diisi siswa, lalu membacanya. Tinjau hasilnya → **Simpan Final & Lanjut**.
   Di HP, kamera asli juga bisa dipakai untuk memotret LJK yang dicetak dari menu Ujian. Foto diproses di HP itu sendiri.
3. **Periksa Massal** → tekan **Buat 6 foto contoh**. Lima foto dibaca langsung di perangkat. Satu foto sengaja terpotong sehingga dibaca oleh **AI** (di demo, AI disimulasikan). Tekan **Simpan yang siap (Final)**.
4. **Rekap Nilai** dan **Analisis Soal**: lihat nilai, grafik, dan kualitas tiap butir soal. Ekspor Excel juga bisa.
5. **Laporan** → pilih ujian → **Terbitkan PDF Resmi**. PDF bernomor dan ber-QR akan terunduh. Buka tautan verifikasi (atau pindai QR-nya) untuk melihat status **DOKUMEN SAH**. Di halaman itu, PDF yang diunggah juga bisa dicek keasliannya.
6. Masuk sebagai `demo.admin` → **Pengaturan Aplikasi**:
   - **Identitas & Tampilan**: ganti nama, logo, dan warna aplikasi.
   - **Penyedia AI**: tombol **Uji** bekerja dengan AI tiruan.
   - **Impor & Migrasi**: tekan **Pakai spreadsheet contoh** → **Pindai (Dry-run)** → **Jalankan Impor**.
7. Ingin mulai dari awal? Tombol **Demo · akun & data** (kiri bawah, di laptop) atau label **DEMO** di bagian atas → **Reset data demo**. Di halaman masuk ada tautan **Kembalikan data demo ke awal**.

---

## Cara memasang di GitHub Pages

1. Buat akun di <https://github.com> bila belum punya, lalu verifikasi email.
2. Buka <https://github.com/new>. Isi nama repository (misalnya `scaned-demo`), pilih **Public**, **jangan** centang *Add a README file*, lalu klik **Create repository**.
3. Ekstrak zip demo. Buka folder hasil ekstrak sampai terlihat `index.html`, folder `css`, `js`, dan `demo`.
4. Di halaman repository, klik tautan **uploading an existing file**. Pilih semua isi folder itu di File Explorer (`index.html`, `README.md`, `.nojekyll`, folder `css`, `js`, `demo`), lalu **seret** ke area unggah. Gunakan Chrome atau Edge dan seret foldernya langsung (jangan lewat tombol *choose your files*), supaya folder `css`, `js`, dan `demo` ikut terbawa utuh. Klik **Commit changes**.
5. Periksa daftar berkas di repository: harus ada `index.html` di paling atas, serta folder `css`, `js`, dan `demo`. Bila `.nojekyll` tidak ikut (berkas tersembunyi di Windows), klik **Add file → Create new file**, beri nama `.nojekyll`, biarkan kosong, lalu **Commit changes**.
6. Buka **Settings → Pages**. Pada **Source** pilih *Deploy from a branch*, branch `main`, folder `/ (root)`, lalu **Save**.
7. Tunggu 1–2 menit. Alamat demo: `https://<username-github>.github.io/<nama-repository>/`.

Lebih suka terminal? Dari folder yang berisi `index.html`:

```
git init
git add .
git commit -m "ScanEd demo"
git branch -M main
git remote add origin https://github.com/USERNAME/scaned-demo.git
git push -u origin main
```

### Menjalankan di komputer sendiri

Browser tidak bisa membuka demo dengan klik dua kali `index.html`. Jalankan server kecil dari folder demo:

```
python -m http.server 8000
```

Lalu buka <http://localhost:8000> di Chrome atau Edge.

---

## Batasan demo

- **Data hanya tersimpan di browser tempat demo dibuka.** Perangkat atau browser lain menampilkan data awal. Membersihkan data browser juga menghapus data demo.
- **Tidak terhubung ke database atau layanan asli.** Tidak ada Google Sheets, Drive, Docs, atau Apps Script. Tautan ke Google Drive/Docs di menu Pengaturan dinonaktifkan.
- **AI disimulasikan.** Untuk foto contoh, "AI" mengembalikan jawaban sebenarnya dari foto itu. Untuk foto lain, jawaban AI diisi acak dan diberi catatan. Kunci API asli tidak disimpan.
- **Foto LJK contoh adalah gambar buatan**, bukan foto kamera sungguhan. Kamera asli tetap bisa dipakai, dan fotonya hanya diproses serta disimpan di browser.
- **PDF laporan dibuat langsung di browser** dengan tata letak sederhana dan bertanda *"Contoh dari mode demo ScanEd — bukan dokumen resmi sekolah"*. Aplikasi asli memakai template Google Docs yang bisa diedit Admin.
- **Login Google tidak tersedia.** Gunakan akun demo.
- Membuka demo di dua tab sekaligus bisa membuat perubahan di satu tab menimpa tab lain.
- **Jangan memasukkan data asli** (nama siswa sungguhan, kunci API, sandi pribadi).

---

## Isi folder

```
index.html            halaman aplikasi (sama dengan aplikasi asli + skrip demo)
css/app.css           tampilan
js/                   aplikasi ScanEd (frontend asli)
js/config.js          penanda mode demo — alamat server di sini palsu dan tidak pernah dihubungi
js/demo.js            lapisan demo: menjawab permintaan server di browser, akun demo, foto contoh, reset
demo/backend.js       backend asli ScanEd (berkas .gs Apps Script) yang dijalankan di browser
demo/gas-runtime.js   tiruan layanan Google (Sheets, Drive, Cache, dll.) untuk backend di atas
.nojekyll             agar GitHub Pages menyajikan semua berkas apa adanya
```

Pembuat QR Code di `demo/backend.js`: Kazuhiko Arase, lisensi MIT. Ikon: Lucide (ISC).
