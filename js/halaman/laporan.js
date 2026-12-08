/* Riwayat Pemeriksaan (W-10), Pusat Laporan & Ekspor (W-11), Verifikasi publik */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App;

  /* =============================== RIWAYAT =============================== */
  var LABEL_AKSI = { HASIL_SIMPAN: ['Scan disimpan', 'info'], HASIL_TIMPA: ['Hasil ditimpa', 'warn'], HASIL_KOREKSI: ['Koreksi manual', 'ungu'], HASIL_FINAL: ['Difinalkan', 'ok'], HASIL_HAPUS: ['Hasil dihapus', 'bad'], LOGIN: ['Masuk', ''], LOGIN_GAGAL: ['Gagal masuk', 'bad'],
    UJIAN_TAMBAH: ['Ujian dibuat', 'info'], UJIAN_UBAH: ['Ujian diubah', ''], KUNCI_UBAH: ['Kunci diubah', 'warn'], UJIAN_STATUS: ['Status ujian', ''], UJIAN_HAPUS: ['Ujian dihapus', 'bad'], LAPORAN_TERBIT: ['Laporan terbit', 'ok'], LAPORAN_TARIK: ['Laporan ditarik', 'bad'],
    PENGATURAN: ['Pengaturan', ''], IMPOR_RUN: ['Impor data', 'ungu'], IMPOR_CSV: ['Impor CSV', 'ungu'], GANTI_SANDI: ['Ganti sandi', ''], RESET_SANDI: ['Reset sandi', 'warn'] };
  Hal.daftar('riwayat', {
    judul: 'Riwayat',
    render: function (el) {
      var admin = W.Sesi.admin(), f = { q: '', rentang: '7', aksi: '' }, data = [];
      el.innerHTML = '<div class="ph"><div><h1>Riwayat Pemeriksaan & Log Aktivitas</h1><p>Jejak audit pemindaian LJK, koreksi manual (nilai lama → baru), perubahan kunci, dan laporan.</p></div><div class="ph-aksi"><button class="btn" id="wSegar">' + ik('segar', 'sm') + 'Sinkronkan</button><button class="btn" id="wCsv">' + ik('unduh', 'sm') + 'Ekspor CSV</button></div></div>' +
        '<div class="grid g4 stat-row mb" id="wStat"></div><div class="kartu"><div class="filter"><div class="chip-pil" id="wRentang"><button data-r="1">Hari ini</button><button data-r="7" class="aktif">7 hari</button><button data-r="30">30 hari</button><button data-r="0">Semua</button></div>' +
        '<select class="sel" id="wAksi"><option value="">Semua aktivitas</option><option value="HASIL">Pemindaian & hasil</option><option value="HASIL_KOREKSI">Koreksi manual</option><option value="UJIAN">Ujian & kunci</option><option value="LAPORAN">Laporan</option><option value="LOGIN">Login & keamanan</option></select>' +
        '<div class="inp-ik">' + ik('cari', 'sm') + '<input class="inp" id="wQ" placeholder="Cari siswa, ujian, pengguna…"></div></div><div id="wTabel">' + UI.kerangka(1) + '</div></div>';
      var $ = function (x) { return el.querySelector(x); };
      var tbl = UI.Tabel({ per: 25, kosong: UI.kosong('riwayat', 'Tidak ada aktivitas', 'Ubah rentang waktu atau filter.'), klik: rinci, kelas: 'terang',
        kolom: [{ k: 'waktu', l: 'Waktu', f: function (r) { return '<span class="num">' + U.waktu(r.waktu) + '</span>'; } },
          { k: 'aksi', l: 'Aktivitas', utama: true, f: function (r) { var a = LABEL_AKSI[r.aksi] || [r.aksi.replace(/_/g, ' ').toLowerCase(), '']; return UI.pil(a[0], a[1]); } },
          { k: 'detail', l: 'Keterangan', f: function (r) { return '<span style="display:inline-block;max-width:520px">' + esc(r.detail) + '</span>'; } },
          { k: 'nama_user', l: 'Oleh', f: function (r) { return esc(r.nama_user || r.id_user); } }] }).render($('#wTabel'));
      function saring() {
        var batas = f.rentang === '0' ? 0 : Date.now() - Number(f.rentang) * 864e5, q = U.norm(f.q);
        if (f.rentang === '1') { var h = new Date(); h.setHours(0, 0, 0, 0); batas = h.getTime(); }
        var d = data.filter(function (r) { return new Date(r.waktu).getTime() >= batas && (!f.aksi || r.aksi.indexOf(f.aksi) === 0) && (!q || U.norm(r.detail + ' ' + r.nama_user + ' ' + r.aksi).indexOf(q) > -1); });
        tbl.set(d);
        var scan = d.filter(function (r) { return /^HASIL_(SIMPAN|TIMPA)/.test(r.aksi); }).length, kor = d.filter(function (r) { return r.aksi === 'HASIL_KOREKSI'; }).length, lap = d.filter(function (r) { return r.aksi === 'LAPORAN_TERBIT'; }).length, gagal = d.filter(function (r) { return r.aksi === 'LOGIN_GAGAL'; }).length;
        $('#wStat').innerHTML = [['pindai', '', 'Pemindaian', scan], ['pensil', 'ungu', 'Koreksi Manual', kor], ['pdf', 'ok', 'Laporan Terbit', lap], ['perisai', gagal ? 'bad' : 'ok', admin ? 'Login Gagal' : 'Aktivitas', admin ? gagal : d.length]].map(function (s) {
          return '<div class="kartu rapat stat"><span class="st-ik ' + s[1] + '">' + ik(s[0]) + '</span><div><b>' + s[3] + '</b><span>' + s[2] + '</span></div></div>';
        }).join('');
        return d;
      }
      function muat(paksa) { API.baca('riwayat', 'riwayat', { limit: 800 }, { segar: 20000, paksa: paksa, render: function (d) { data = d; saring(); } }).catch(function (e) { $('#wTabel').innerHTML = UI.galat(e.message); }); }
      $('#wRentang').onclick = function (e) { var b = e.target.closest('[data-r]'); if (!b) return; f.rentang = b.dataset.r; this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('aktif', x === b); }); saring(); };
      $('#wAksi').onchange = function () { f.aksi = this.value; saring(); };
      $('#wQ').oninput = U.debounce(function () { f.q = this.value; saring(); }, 150);
      $('#wSegar').onclick = function () { var b = this; UI.sibuk(b, function () { return muat(true); }); };
      $('#wCsv').onclick = function () {
        var d = saring(), q = function (s) { return '"' + String(s == null ? '' : s).replace(/"/g, '""') + '"'; };
        UI.unduh('﻿' + ['Waktu,Aktivitas,Keterangan,Oleh,Objek,ID'].concat(d.map(function (r) { return [U.waktu(r.waktu), r.aksi, r.detail, r.nama_user, r.objek, r.id_objek].map(q).join(','); })).join('\n'), 'Riwayat ScanEd.csv', 'text/csv;charset=utf-8');
      };
      function rinci(r) {
        var a = LABEL_AKSI[r.aksi] || [r.aksi, ''];
        var tautan = r.objek === 'HasilScan' && r.id_objek ? '' : r.objek === 'Ujian' && App.idx.ujian[r.id_objek] ? '<a class="btn" href="#/rekap?ujian=' + r.id_objek + '">Buka rekap ujian</a>' : '';
        UI.laci({ judul: a[0], isi: '<dl class="kv"><dt>Waktu</dt><dd>' + U.waktu(r.waktu) + '</dd><dt>Oleh</dt><dd>' + esc(r.nama_user) + ' (' + esc(r.id_user) + ')</dd><dt>Objek</dt><dd>' + esc(r.objek) + ' ' + esc(r.id_objek) + '</dd><dt>Keterangan</dt><dd style="white-space:pre-wrap">' + esc(r.detail) + '</dd></dl>' + (tautan ? '<div class="mt">' + tautan + '</div>' : '') });
      }
      muat();
    }
  });

  /* ============================ PUSAT LAPORAN ============================ */
  Hal.daftar('laporan', {
    judul: 'Laporan',
    render: function (el, arg, q) {
      var admin = W.Sesi.admin(), uj = App.D.ujian.filter(function (u) { return u.status !== 'Draf'; });
      var st = { jenis: q.jenis || 'DAFTAR_NILAI', ujian: q.ujian || (uj[0] || {}).id || '', kelas: '' };
      el.innerHTML = '<div class="ph"><div><h1>Pusat Laporan & Ekspor Penilaian</h1><p>Terbitkan PDF resmi bernomor dengan QR verifikasi, ekspor Excel, atau cetak langsung.</p></div></div>' +
        '<div class="grid g-8-4"><div class="grid" style="gap:20px;align-content:start"><section class="kartu"><div class="baris mb"><span class="bagian-no">01</span><div class="judul-k">Pilih Jenis Laporan</div></div><div class="kartu-pilih" id="lJenis">' +
        [['DAFTAR_NILAI', 'Daftar Nilai & Rekap Asesmen', 'PDF resmi: kop sekolah, tabel nilai, ketuntasan, TTD guru & kepala sekolah, QR verifikasi.', 'pdf'],
          ['ANALISIS_BUTIR', 'Laporan Analisis Butir Soal', 'PDF resmi: % benar, distribusi A–E, kategori kesukaran, catatan evaluasi.', 'analisis'],
          ['REKAP_KELAS', 'Rekapitulasi Capaian per Kelas (Excel)', 'Semua ujian satu kelas dalam satu berkas Excel — siap diolah untuk rapor.', 'excel'],
          ['FOTO', 'Lampiran Foto Bukti Scan', 'Cetak/simpan PDF semua foto LJK satu ujian untuk arsip & keberatan nilai.', 'foto']].map(function (j) {
          return '<label><input type="radio" name="lj" value="' + j[0] + '"' + (st.jenis === j[0] ? ' checked' : '') + '><span>' + '<b>' + esc(j[1]) + '</b><span class="sub">' + esc(j[2]) + '</span></span></label>';
        }).join('') + '</div></section>' +
        '<section class="kartu"><div class="baris mb"><span class="bagian-no">02</span><div class="judul-k">Parameter</div></div><div class="form-g"><div class="fld" id="lFU"><label for="lUjian">Ujian</label><select class="sel" id="lUjian">' + UI.opsi(uj, st.ujian, function (u) { return u.nama_ujian + ' • ' + App.namaKelas(u.id_kelas); }, uj.length ? undefined : 'Belum ada ujian') + '</select></div>' +
        '<div class="fld" id="lFK" hidden><label for="lKelas">Kelas</label><select class="sel" id="lKelas">' + UI.opsi(App.D.kelas, '', function (k) { return k.nama_kelas; }) + '</select></div></div>' +
        '<div class="baris mt"><button class="btn utama" id="lPdf">' + ik('pdf', 'sm') + 'Terbitkan PDF Resmi</button><button class="btn" id="lXls">' + ik('excel', 'sm') + 'Ekspor Excel</button><button class="btn" id="lCetak">' + ik('cetak', 'sm') + 'Cetak Langsung</button></div><div id="lHasil" class="mt"></div></section>' +
        '<section class="kartu"><div class="baris antara mb"><div class="judul-k">Dokumen Terbit</div><button class="btn kecil" id="lMuatDok">' + ik('segar', 'sm') + 'Muat ulang</button></div><div id="lDok"></div></section>' +
        (admin ? '<section class="kartu"><div class="baris antara mb"><div><div class="judul-k">Template Dokumen (Google Docs)</div><div class="sub">Edit tampilan laporan langsung di Google Docs. Placeholder {{...}} diisi otomatis.</div></div></div><div id="lTpl">' + UI.kerangka(0) + '</div></section>' : '') + '</div>' +
        '<aside><div class="kartu" style="position:sticky;top:84px"><div class="baris antara mb"><div class="judul-k">Pratinjau</div><span class="pil">A4</span></div><div class="a4" id="lPrev"></div></div></aside></div>';
      var $ = function (x) { return el.querySelector(x); };
      function pilihJenis() {
        st.jenis = (el.querySelector('input[name=lj]:checked') || {}).value;
        $('#lFU').hidden = st.jenis === 'REKAP_KELAS'; $('#lFK').hidden = st.jenis !== 'REKAP_KELAS';
        $('#lPdf').hidden = !(st.jenis === 'DAFTAR_NILAI' || st.jenis === 'ANALISIS_BUTIR');
        $('#lXls').hidden = st.jenis === 'FOTO'; $('#lCetak').hidden = false;
        pratinjau();
      }
      $('#lJenis').onchange = pilihJenis;
      $('#lUjian').onchange = function () { st.ujian = this.value; pratinjau(); };
      $('#lKelas').onchange = function () { st.kelas = this.value; pratinjau(); };
      var hasilUjian = null;
      function ambil() {
        var u = App.idx.ujian[st.ujian]; if (!u) return Promise.resolve(null);
        return API.baca('hasil:' + u.id, 'hasil.list', { id_ujian: u.id }, { segar: 15000 }).then(function (d) { hasilUjian = d.hasil.filter(function (h) { return h.status === 'Final'; }); return { u: u, h: hasilUjian }; });
      }
      function kop(judul) {
        var logo = App.set('logo');
        return '<div class="kop">' + (logo ? '<img src="' + esc(logo) + '" alt="">' : '') + '<div><b style="font-size:15px">' + esc(App.set('sekolah_nama').toUpperCase()) + '</b><div class="kecil mut">' + esc(App.set('sekolah_alamat')) + '</div></div></div><div style="text-align:center;font-weight:800;font-size:14px;margin-bottom:10px">' + esc(judul) + '</div>';
      }
      function pratinjau() {
        var box = $('#lPrev');
        if (st.jenis === 'REKAP_KELAS') {
          var k = st.kelas || $('#lKelas').value; st.kelas = k;
          box.innerHTML = kop('REKAPITULASI CAPAIAN KELAS ' + App.namaKelas(k)) + '<p class="sub">Berisi semua ujian ' + App.D.ujian.filter(function (u) { return u.id_kelas === k; }).length + ' ujian kelas ini, satu kolom per ujian, plus rata-rata siswa. Unduh sebagai Excel.</p>';
          return;
        }
        box.innerHTML = UI.kerangka(0);
        ambil().then(function (x) {
          if (!x) { box.innerHTML = UI.kosong('laporan', 'Pilih ujian', ''); return; }
          if (!x.h.length) { box.innerHTML = UI.kosong('laporan', 'Belum ada hasil final', 'Finalkan hasil di Rekap Nilai terlebih dahulu.'); return; }
          var u = x.u, s = function (id) { return App.idx.siswa[id] || {}; };
          if (st.jenis === 'ANALISIS_BUTIR') {
            var a = W.analisisButir(u, x.h);
            box.innerHTML = kop('ANALISIS BUTIR SOAL') + info(u) + '<table><thead><tr><th>No</th><th>Kunci</th><th>Benar</th><th>%</th><th>Kategori</th></tr></thead><tbody>' + a.slice(0, 12).map(function (b) { return '<tr><td>' + b.no + '</td><td>' + b.kunci + '</td><td>' + b.benar + '</td><td>' + U.angka(b.persen) + '%</td><td>' + b.kategori + '</td></tr>'; }).join('') + (a.length > 12 ? '<tr><td colspan="5" style="text-align:center">… ' + (a.length - 12) + ' soal lagi</td></tr>' : '') + '</tbody></table>';
          } else if (st.jenis === 'FOTO') {
            box.innerHTML = kop('LAMPIRAN FOTO BUKTI SCAN') + info(u) + '<p class="sub">' + x.h.filter(function (h) { return h.foto; }).length + ' foto akan dimuat lalu dibuka di jendela cetak (satu halaman per siswa).</p>';
          } else {
            var urut = x.h.slice().sort(function (p, q2) { return String(s(p.id_siswa).nama_lengkap).localeCompare(String(s(q2.id_siswa).nama_lengkap)); });
            box.innerHTML = kop('DAFTAR NILAI HASIL UJIAN') + info(u) + '<table><thead><tr><th>No</th><th>Nama</th><th>B</th><th>S</th><th>Nilai</th><th>Ket.</th></tr></thead><tbody>' + urut.slice(0, 14).map(function (h, i) { return '<tr><td>' + (i + 1) + '</td><td>' + esc(s(h.id_siswa).nama_lengkap || h.id_siswa) + '</td><td>' + h.benar + '</td><td>' + h.salah + '</td><td><b>' + U.angka(h.nilai) + '</b></td><td>' + (h.nilai >= Number(u.kkm) ? 'Tuntas' : 'Belum') + '</td></tr>'; }).join('') + (urut.length > 14 ? '<tr><td colspan="6" style="text-align:center">… ' + (urut.length - 14) + ' siswa lagi</td></tr>' : '') + '</tbody></table>' +
              '<div style="display:flex;justify-content:space-between;margin-top:18px;font-size:11.5px"><div style="text-align:center">Mengetahui,<br>Kepala Sekolah<br><br><br><b><u>' + esc(App.set('kepsek_nama') || '........................') + '</u></b></div><div style="text-align:center">' + esc(App.set('sekolah_kota')) + ', ' + U.tgl(U.hariIni(), true) + '<br>Guru Mata Pelajaran<br><br><br><b><u>' + esc(App.namaGuru(u.id_guru)) + '</u></b></div></div>';
          }
        }).catch(function (e) { box.innerHTML = UI.galat(e.message); });
      }
      function info(u) { return '<table style="margin-bottom:10px"><tbody><tr><td style="border:0;width:110px">Ujian</td><td style="border:0">: ' + esc(u.nama_ujian) + '</td></tr><tr><td style="border:0">Mapel / Kelas</td><td style="border:0">: ' + esc(App.namaMapel(u.id_mapel)) + ' / ' + esc(App.namaKelas(u.id_kelas)) + '</td></tr><tr><td style="border:0">Tanggal / KKM</td><td style="border:0">: ' + U.tgl(u.tanggal, true) + ' / ' + u.kkm + '</td></tr></tbody></table>'; }
      $('#lPdf').onclick = function () {
        var u = App.idx.ujian[st.ujian]; if (!u) return UI.toast('Pilih ujian.', 'warn');
        UI.sibuk(this, function () {
          return API.call('laporan.buat', { jenis: st.jenis, id_ujian: u.id }, { timeout: 180000 }).then(function (r) {
            if (!UI.hasil(r)) return;
            UI.unduh(UI.base64KeBlob(r.data.pdf, 'application/pdf'), r.data.nama);
            $('#lHasil').innerHTML = '<div class="banner ok">' + ik('ok') + '<div class="isi"><b>' + esc(r.data.nomor) + '</b> terbit. Kode verifikasi <b>' + esc(r.data.kode) + '</b>.<div class="baris mt-s"><a class="btn kecil" href="' + esc(r.data.driveUrl) + '" target="_blank" rel="noopener">' + ik('tautan', 'sm') + 'Buka di Drive</a><button class="btn kecil" data-salin="' + esc(r.data.url) + '">' + ik('salin', 'sm') + 'Salin tautan verifikasi</button></div></div></div>';
            muatDok(true);
          });
        }, 'Membuat PDF… (±10–40 dtk)');
      };
      $('#lXls').onclick = function () {
        if (st.jenis === 'REKAP_KELAS') return rekapKelas(st.kelas || $('#lKelas').value);
        ambil().then(function (x) {
          if (!x || !x.h.length) return UI.toast('Belum ada hasil final.', 'warn');
          var u = x.u;
          if (st.jenis === 'ANALISIS_BUTIR') {
            var a = W.analisisButir(u, x.h);
            return W.XLSX.unduh('Analisis Butir ' + u.nama_ujian + '.xlsx', [{ nama: 'Analisis', baris: [['No', 'Kunci', 'Benar', '% Benar', 'A', 'B', 'C', 'D', 'E', 'Kosong', 'Kategori']].concat(a.map(function (b) { return [b.no, b.kunci, b.benar, b.persen, b.hit.A, b.hit.B, b.hit.C, b.hit.D, b.hit.E, b.kosong, b.kategori]; })) }]);
          }
          var s = function (id) { return App.idx.siswa[id] || {}; };
          W.XLSX.unduh('Daftar Nilai ' + u.nama_ujian + '.xlsx', [{ nama: 'Daftar Nilai', lebar: [6, 30, 14, 8, 8, 8, 8, 14], baris: [['No', 'Nama Siswa', 'NISN', 'Benar', 'Salah', 'Kosong', 'Nilai', 'Keterangan']].concat(x.h.slice().sort(function (p, q2) { return String(s(p.id_siswa).nama_lengkap).localeCompare(String(s(q2.id_siswa).nama_lengkap)); }).map(function (h, i) { return [i + 1, s(h.id_siswa).nama_lengkap || h.id_siswa, s(h.id_siswa).nisn || s(h.id_siswa).nis || '', h.benar, h.salah, h.kosong, h.nilai, h.nilai >= Number(u.kkm) ? 'Tuntas' : 'Belum tuntas']; })) },
            { nama: 'Jawaban', baris: [['Nama'].concat(Array.from({ length: Number(u.jumlah_soal) }, function (_, i) { return 'No ' + (i + 1); }))].concat([['KUNCI'].concat(u.kunci.split(''))]).concat(x.h.map(function (h) { return [s(h.id_siswa).nama_lengkap || h.id_siswa].concat(h.jawaban.split('')); })) }]);
        });
      };
      function rekapKelas(k) {
        if (!k) return UI.toast('Pilih kelas.', 'warn');
        API.baca('rekap', 'rekap', {}, { segar: 15000 }).then(function (d) {
          var ujK = App.D.ujian.filter(function (u) { return u.id_kelas === k; }).sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; });
          var peta = {}; d.rows.forEach(function (r) { if (r[6] === 'Final') (peta[r[1]] = peta[r[1]] || {})[r[0]] = r[2]; });
          var sis = App.siswaKelas(k, true);
          var baris = [['No', 'Nama Siswa', 'NISN'].concat(ujK.map(function (u) { return u.nama_ujian + ' (' + App.namaMapel(u.id_mapel) + ')'; })).concat(['Rata-rata'])].concat(sis.map(function (s, i) {
            var n = ujK.map(function (u) { return peta[s.id] && peta[s.id][u.id] != null ? peta[s.id][u.id] : ''; }), ada = n.filter(function (x) { return x !== ''; });
            return [i + 1, s.nama_lengkap, s.nisn || s.nis].concat(n).concat([ada.length ? Math.round(ada.reduce(function (a, b) { return a + b; }, 0) / ada.length * 10) / 10 : '']);
          }));
          W.XLSX.unduh('Rekap Kelas ' + App.namaKelas(k) + '.xlsx', [{ nama: 'Rekap ' + App.namaKelas(k), baris: baris }]);
        });
      }
      $('#lCetak').onclick = function () {
        if (st.jenis === 'FOTO') return cetakFoto(this);
        UI.cetak('<div class="isi" style="font-size:12px">' + $('#lPrev').innerHTML.replace(/<tr><td colspan[^]*?<\/tr>/g, '') + '</div><style>table{width:100%;border-collapse:collapse}th,td{border:1px solid #999;padding:4px 6px}th{background:#0B1437;color:#fff}.kop{display:flex;gap:12px;align-items:center;border-bottom:3px double #000;padding-bottom:8px;margin-bottom:10px}.kop img{width:56px;height:56px;object-fit:contain}</style>', 'Laporan');
      };
      function cetakFoto(btn) {
        ambil().then(function (x) {
          var dgFoto = (x && x.h || []).filter(function (h) { return h.foto; });
          if (!dgFoto.length) return UI.toast('Tidak ada foto tersimpan untuk ujian ini.', 'warn');
          UI.sibuk(btn, function () {
            var hal = [];
            return dgFoto.reduce(function (p, h, i) {
              return p.then(function () { return API.call('hasil.foto', { id: h.id }).then(function (r) { if (r.success) { var s = App.idx.siswa[h.id_siswa] || {}; hal.push('<div class="hal" style="padding:10mm;box-sizing:border-box"><div style="font:600 12px Arial;margin-bottom:6px">' + esc(s.nama_lengkap || h.id_siswa) + ' • NISN ' + esc(s.nisn || '') + ' • Nilai ' + h.nilai + ' • ' + esc(x.u.nama_ujian) + '</div><img src="data:' + r.data.mime + ';base64,' + r.data.data + '" style="max-width:100%;max-height:265mm;display:block;margin:auto"></div>'); } }); });
            }, Promise.resolve()).then(function () { UI.cetak(hal.join(''), 'Foto bukti ' + x.u.nama_ujian); });
          }, 'Memuat foto…');
        });
      }
      el.addEventListener('click', function (e) { var s = e.target.closest('[data-salin]'); if (s) UI.salin(s.dataset.salin); });
      function muatDok(paksa) {
        API.baca('laporanlist', 'laporan.list', {}, { segar: 30000, paksa: paksa, render: function (d) {
          UI.Tabel({ per: 8, data: d, kelas: 'terang', kosong: UI.kosong('pdf', 'Belum ada dokumen terbit', ''),
            kolom: [{ k: 'nomor', l: 'Nomor', utama: true, f: function (r) { return '<div class="sel-nama"><b>' + esc(r.nomor) + '</b><small>' + esc(r.judul) + '</small></div>'; } }, { k: 'terbit', l: 'Terbit', f: function (r) { return U.tgl(r.terbit); } },
              { k: 'status', l: 'Status', f: function (r) { return UI.pilStatus(r.status); } }, { k: 'kode', l: 'Kode', f: function (r) { return '<code>' + esc(r.kode) + '</code>'; } },
              { k: 'a', l: 'Aksi', f: function (r) { return '<div class="aksi"><button class="btn kecil ikon" data-unduh="' + r.id + '" aria-label="Unduh">' + ik('unduh', 'sm') + '</button><button class="btn kecil ikon" data-salin="' + esc(r.url) + '" aria-label="Salin tautan verifikasi">' + ik('qr', 'sm') + '</button>' + (admin && r.status === 'TERBIT' ? '<button class="btn kecil ikon bahaya" data-tarik="' + r.id + '" aria-label="Tarik">' + ik('kirimUlang', 'sm') + '</button>' : '') + '</div>'; } }] }).render($('#lDok'));
        } }).catch(function (e) { $('#lDok').innerHTML = UI.galat(e.message); });
      }
      $('#lMuatDok').onclick = function () { muatDok(true); };
      $('#lDok').addEventListener('click', function (e) {
        var un = e.target.closest('[data-unduh]'), tk = e.target.closest('[data-tarik]');
        if (un) UI.sibuk(un, function () { return API.call('laporan.unduh', { id: un.dataset.unduh }).then(function (r) { if (!r.success) return UI.toast(r.message, 'bad'); UI.unduh(UI.base64KeBlob(r.data.pdf, 'application/pdf'), r.data.nama); }); });
        if (tk) {
          var m = UI.modal({ judul: 'Tarik dokumen', isi: '<p class="sub" style="margin-top:0">Dokumen yang ditarik tetap tercatat, tetapi halaman verifikasi akan menampilkan status <b>DITARIK</b>.</p><div class="fld"><label for="tkAlasan">Alasan</label><textarea class="ta" id="tkAlasan" placeholder="Contoh: salah kunci jawaban, diganti dokumen baru"></textarea></div>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn bahaya isi-p" id="tkGo">Tarik dokumen</button>' });
          m.$('#tkGo').onclick = function () { API.call('laporan.tarik', { id: tk.dataset.tarik, alasan: m.$('#tkAlasan').value }).then(function (r) { if (UI.hasil(r)) { m.tutup(); muatDok(true); } }); };
        }
      });
      if (admin) {
        var muatTpl = function () {
          API.call('de.template.list', {}).then(function (r) {
            if (!r.success) { $('#lTpl').innerHTML = UI.galat(r.message); return; }
            $('#lTpl').innerHTML = r.data.map(function (t) {
              return '<div class="kartu rapat mb" style="box-shadow:none"><div class="baris"><div class="isi"><b>' + esc(t.nama) + '</b> <span class="pil">v' + t.versi + '</span><div class="sub">' + t.penanda.length + ' placeholder: ' + esc(t.penanda.slice(0, 10).map(function (p) { return '{{' + p + '}}'; }).join(' ')) + (t.penanda.length > 10 ? ' …' : '') + '</div></div>' +
                '<a class="btn kecil" href="' + esc(t.url) + '" target="_blank" rel="noopener">' + ik('tautan', 'sm') + 'Edit di Docs</a><button class="btn kecil" data-pindai="' + t.kode + '">Pindai ulang</button><button class="btn kecil" data-ganti="' + t.kode + '">Ganti</button><button class="btn kecil hantu" data-reset="' + t.kode + '">Reset</button></div></div>';
            }).join('') + '<p class="kecil mut">Placeholder umum: {{INSTITUSI_NAMA}}, {{UJIAN}}, {{MAPEL}}, {{KELAS}}, {{KKM}}, {{NOMOR}}, {{TANGGAL}}, {{NAMA_PEJABAT_1}} (guru), {{NAMA_PEJABAT_2}} (kepala sekolah), {{QR}}, {{LOGO}}, {{KODE_VERIFIKASI}}. Baris berulang: {{#SISWA}} dengan {{SISWA.NAMA}}, {{SISWA.NILAI}}…; {{#BUTIR}} dengan {{BUTIR.PERSEN}}…</p>';
          });
        };
        $('#lTpl').addEventListener('click', function (e) {
          var p = e.target.closest('[data-pindai]'), g = e.target.closest('[data-ganti]'), rs = e.target.closest('[data-reset]');
          if (p) UI.sibuk(p, function () { return API.call('de.template.pindai', { kode: p.dataset.pindai }).then(function (r) { UI.hasil(r); muatTpl(); }); });
          if (g) { var m = UI.modal({ judul: 'Ganti template', isi: '<div class="fld"><label for="gUrl">URL Google Docs template Anda</label><input class="inp" id="gUrl" placeholder="https://docs.google.com/document/d/…"><span class="bantu">Berkas disalin ke folder aplikasi. Wajib memuat baris tabel dengan {{#SISWA}} (daftar nilai) atau {{#BUTIR}} (analisis).</span></div>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="gGo">Ganti</button>' });
            m.$('#gGo').onclick = function () { UI.sibuk(this, function () { return API.call('de.template.ganti', { kode: g.dataset.ganti, url: m.$('#gUrl').value }).then(function (r) { if (UI.hasil(r)) { m.tutup(); muatTpl(); } }); }); }; }
          if (rs) UI.konfirmasi('Kembalikan template ke bentuk bawaan? Template lama tetap ada di Drive.', { ok: 'Reset' }).then(function (y) { if (y) API.call('de.template.reset', { kode: rs.dataset.reset }).then(function (r) { UI.hasil(r); muatTpl(); }); });
        });
        muatTpl();
      }
      pilihJenis(); muatDok();
    }
  });

  /* ========================= VERIFIKASI PUBLIK (QR) ========================= */
  Hal.daftar('verifikasi', {
    judul: 'Verifikasi Dokumen',
    render: function (root, kode) {
      document.getElementById('app').innerHTML = '<div class="login-bg"><div class="login-k verif-k"><div class="baris"><div class="logo-box" data-merek-logo>S</div><div><b data-merek-nama>ScanEd</b><div class="sub">Verifikasi keaslian dokumen</div></div></div><div id="vIsi" class="mt">' + UI.kerangka(0) + '</div></div><div class="login-foot"><a href="#/login">Masuk ke aplikasi</a></div></div>';
      App.perbaruiMerek();
      var box = document.getElementById('vIsi');
      API.call('verifikasi.cek', { kode: kode }).then(function (r) {
        if (!r.success) { box.innerHTML = '<div class="cap-status palsu">' + ik('peringatan', 'lg') + 'TIDAK TERDAFTAR</div><p class="sub mt">' + esc(r.message) + '</p><p class="kecil mut">Kode: ' + esc(kode) + '</p>'; return; }
        var d = r.data, sah = d.status === 'TERBIT', g = d.ringkasan || {};
        box.innerHTML = '<div class="cap-status ' + (sah ? 'sah' : 'tarik') + '">' + ik(sah ? 'perisai' : 'galat', 'lg') + (sah ? 'DOKUMEN SAH' : 'DOKUMEN DITARIK') + '</div>' + (sah ? '' : '<div class="banner bad mt">' + ik('galat') + '<span>Alasan: ' + esc(d.catatan || '-') + '</span></div>') +
          '<dl class="kv mt"><dt>Nomor</dt><dd>' + esc(d.nomor) + '</dd><dt>Judul</dt><dd>' + esc(d.judul) + '</dd><dt>Diterbitkan</dt><dd>' + U.waktu(d.terbit) + '</dd><dt>Instansi</dt><dd>' + esc(g.sekolah || '') + '</dd><dt>Ringkasan</dt><dd>' + esc([g.mapel, g.kelas, g.peserta ? g.peserta + ' peserta' : '', g.rata != null ? 'rata-rata ' + g.rata : ''].filter(Boolean).join(' • ')) + '</dd>' +
          '<dt>Penanda tangan</dt><dd>' + (d.penandatangan || []).map(function (t) { return esc(t.nama) + ' <span class="mut">(' + esc(t.jabatan) + ')</span>'; }).join('<br>') + '</dd></dl>' +
          '<div class="kartu rapat mt" style="box-shadow:none"><b>Cek keaslian berkas PDF</b><p class="sub" style="margin:4px 0 10px">Pilih berkas PDF yang Anda terima. Sidik jarinya dibandingkan dengan dokumen asli — berkas yang diubah akan ketahuan.</p><input type="file" accept="application/pdf" id="vPdf"><div id="vHasil" class="mt-s"></div></div>';
        document.getElementById('vPdf').onchange = function () {
          var f = this.files[0]; if (!f) return;
          f.arrayBuffer().then(function (b) { return crypto.subtle.digest('SHA-256', b); }).then(function (h) {
            var hex = Array.from(new Uint8Array(h)).map(function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''), cocok = hex === d.hash;
            document.getElementById('vHasil').innerHTML = '<div class="banner ' + (cocok ? 'ok' : 'bad') + '">' + ik(cocok ? 'ok' : 'galat') + '<span>' + (cocok ? 'Berkas IDENTIK dengan dokumen asli.' : 'Berkas BERBEDA dari dokumen asli (mungkin sudah diubah, atau berkas lain).') + '</span></div>';
          });
        };
      });
    }
  });
})(window);
