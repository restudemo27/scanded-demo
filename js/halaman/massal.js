/* Periksa Massal — unggah/foto banyak LJK sekaligus, dibaca otomatis (OMR lokal → AI), simpan sekaligus */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App, Scan = W.Scan;
  var sesi = {};                                     // per ujian: { item:[], mode }

  var Massal = {
    /** Dipanggil halaman Hasil setelah guru meninjau & menyimpan satu item. */
    selesai: function (idx, r, status) {
      var it = Massal.it && Massal.it[idx]; if (!it) return;
      it.status = 'tersimpan'; it.nilaiSimpan = r.data && r.data.nilai; it.statusSimpan = status; it.st = null;
    }
  };
  W.Massal = Massal;

  Hal.daftar('massal', {
    judul: 'Periksa Massal', nav: 'massal',
    render: function (el, arg) {
      if (!arg) return W.pilihUjian(el, 'massal');
      var u = App.idx.ujian[arg];
      if (!u) { el.innerHTML = UI.kosong('ujian', 'Ujian tidak ditemukan', ''); return; }
      if (u.kunci.indexOf('-') > -1) { el.innerHTML = '<div class="kartu">' + UI.kosong('kunci', 'Kunci jawaban belum lengkap', '', '<a class="btn utama" href="#/ujian/' + u.id + '">Lengkapi kunci</a>') + '</div>'; return; }
      var S = sesi[u.id] = sesi[u.id] || { item: [], mode: App.set('massal_mode') || 'otomatis' };
      Massal.it = S.item;
      var paralel = Math.min(6, Math.max(1, Number(App.set('massal_paralel')) || 3)), antre = S.antre = S.antre || [];
      S.jalan = S.jalan || 0;
      el.innerHTML = '<div class="ph"><div><h1>Periksa Massal ' + UI.pil('AI', 'ungu', 'ai') + '</h1><p>Foto atau unggah banyak lembar jawaban sekaligus. Sistem membaca otomatis, mencocokkan siswa dari NIS, lalu Anda cukup meninjau yang ditandai.</p></div><div class="ph-aksi"><a class="btn" href="#/scan/' + u.id + '">' + ik('kamera', 'sm') + 'Mode Kamera</a><a class="btn" href="#/rekap?ujian=' + u.id + '">' + ik('rekap', 'sm') + 'Rekap</a></div></div>' +
        '<div class="kartu rapat mb"><div class="baris"><div class="isi"><b style="font-size:17px">' + esc(u.nama_ujian) + '</b><div class="sub">' + esc(App.namaKelas(u.id_kelas)) + ' • ' + esc(App.namaMapel(u.id_mapel)) + ' • ' + u.jumlah_soal + ' soal • ' + App.siswaKelas(u.id_kelas).length + ' siswa</div></div>' +
        '<div class="fld" style="min-width:260px"><label for="mMode">Cara membaca</label><select class="sel" id="mMode"><option value="otomatis">Otomatis — lokal dulu, AI bila gagal/ragu (hemat)</option><option value="ai">AI penuh — untuk LJK format lain</option><option value="lokal">Lokal saja — tanpa internet/AI</option></select></div></div></div>' +
        '<div class="grid g-8-4 mb"><label class="dropzone" id="mDrop"><input type="file" accept="image/*" multiple id="mFile" hidden>' + ik('unggah') + '<b style="font-size:16px;display:block">Pilih atau seret foto LJK di sini</b><span class="sub">Bisa banyak sekaligus (JPG/PNG dari galeri, kamera, atau hasil scan). Foto diperkecil di perangkat sebelum dikirim.</span>' +
        '<div class="baris mt" style="justify-content:center"><span class="btn utama">' + ik('foto', 'sm') + 'Pilih dari Galeri</span><label class="btn" for="mKam" onclick="event.stopPropagation()">' + ik('kamera', 'sm') + 'Ambil Foto</label><input type="file" accept="image/*" capture="environment" id="mKam" hidden></div></label>' +
        '<div class="kartu"><div class="judul-k mb">Ringkasan</div><div class="grid g2" id="mStat" style="gap:10px"></div><div class="grid mt" style="gap:8px"><button class="btn utama penuh" id="mSimpanF">' + ik('centang', 'sm') + 'Simpan yang siap (Final)</button><button class="btn penuh" id="mSimpanD">Simpan yang siap sebagai Draf</button><button class="btn hantu penuh" id="mBersih">' + ik('hapus', 'sm') + 'Bersihkan yang selesai</button></div></div></div>' +
        '<div class="kartu"><div class="baris antara mb"><div><div class="judul-k">Antrean Pemeriksaan</div><div class="sub" id="mInfo">Paralel ' + paralel + ' foto ke AI • yang sudah tersimpan tetap terlihat di sini selama halaman terbuka</div></div><div class="chip-pil" id="mFilter"><button data-f="" class="aktif">Semua</button><button data-f="siap">Siap</button><button data-f="tinjau">Perlu tinjau</button><button data-f="gagal">Gagal</button></div></div><div id="mTabel"></div></div>';
      var $ = function (q) { return el.querySelector(q); }, saringan = '';
      $('#mMode').value = S.mode;
      $('#mMode').onchange = function () { S.mode = this.value; };
      var tbl = UI.Tabel({ per: 25, kosong: UI.kosong('foto', 'Belum ada foto', 'Unggah foto LJK untuk mulai.'), kelas: 'terang',
        kolom: [
          { k: 'th', l: 'Foto', f: function (it) { return it.thumb ? '<img class="thumb" src="' + it.thumb + '" alt="">' : '<div class="thumb"></div>'; } },
          { k: 'nama', l: 'Berkas', utama: true, f: function (it) { return '<div class="sel-nama"><b>' + esc(it.nama) + '</b><small>' + ketStatus(it) + '</small></div>'; } },
          { k: 'siswa', l: 'Siswa', f: function (it) { if (!it.st) return '<span class="mut">–</span>'; return '<select class="sel" data-siswa="' + it.i + '" style="min-height:36px;padding:6px 30px 6px 10px;font-size:13px;max-width:230px">' + UI.opsi(App.siswaKelas(u.id_kelas), it.st.idSiswa, function (s) { return s.nama_lengkap; }, '— pilih —') + '</select>'; } },
          { k: 'nilai', l: 'Nilai', num: true, f: function (it) { return it.st ? '<b class="num">' + U.angka(Scan.skor(u, it.st.jawaban).nilai) + '</b>' : it.nilaiSimpan != null ? '<b class="num">' + U.angka(it.nilaiSimpan) + '</b>' : '–'; } },
          { k: 'ragu', l: 'Tinjau', c: true, f: function (it) { return it.st ? (it.st.ragu.length ? UI.pil(it.st.ragu.length + ' soal', 'warn') : UI.pil('0', 'ok')) : '–'; } },
          { k: 'sumber', l: 'Dibaca', f: function (it) { return it.st ? UI.pil(it.st.sumber === 'AI' ? 'AI' : 'Lokal', it.st.sumber === 'AI' ? 'ungu' : 'info') : ''; } },
          { k: 'a', l: 'Aksi', f: function (it) { return '<div class="aksi">' + (it.st && it.status !== 'tersimpan' ? '<button class="btn kecil" data-tinjau="' + it.i + '">Tinjau</button>' : '') + (it.status === 'gagal' && S.mode !== 'lokal' ? '<button class="btn kecil" data-ai="' + it.i + '">' + ik('ai', 'sm') + 'AI</button>' : '') + (it.status !== 'tersimpan' ? '<button class="btn kecil ikon hantu" data-hapus="' + it.i + '" aria-label="Hapus">' + ik('tutup', 'sm') + '</button>' : '') + '</div>'; } }
        ] }).render($('#mTabel'));
      function siap(it) { return it.st && it.status === 'terbaca' && it.st.idSiswa && !it.st.ragu.length && !it.duplikat; }
      function ketStatus(it) {
        if (it.status === 'terbaca') return siap(it) ? '✓ Siap disimpan' : it.duplikat ? '⚠ Siswa sudah punya hasil' : !(it.st && it.st.idSiswa) ? '⚠ Siswa belum dicocokkan' : it.galat ? '⚠ ' + esc(it.galat) : '⚠ Ada soal perlu ditinjau';
        return { antre: '⏳ Menunggu', baca: '🔎 Membaca (lokal)…', ai: '✨ Dibaca AI…', gagal: '✗ ' + esc(it.galat || 'Gagal dibaca'), simpan: '⬆ Menyimpan…', tersimpan: '✓ Tersimpan (' + (it.statusSimpan || '') + ')' }[it.status] || it.status;
      }
      /** Selalu menggambar ke render TERBARU halaman ini; diam bila guru sudah pindah halaman. */
      function perbarui() { var g = S.gambar; if (g && App.ruteSkrg === 'massal/' + u.id && $('#mStat')) g(); }
      S.gambar = gambarIni;
      function gambarIni() {
        var d = S.item.filter(function (it) { return !saringan || (saringan === 'siap' ? siap(it) : saringan === 'gagal' ? it.status === 'gagal' : it.status === 'terbaca' && !siap(it)); });
        tbl.set(d);
        var c = { total: S.item.length, siap: S.item.filter(siap).length, tinjau: S.item.filter(function (it) { return it.status === 'terbaca' && !siap(it); }).length, gagal: S.item.filter(function (it) { return it.status === 'gagal'; }).length, simpan: S.item.filter(function (it) { return it.status === 'tersimpan'; }).length, proses: S.item.filter(function (it) { return /^(antre|baca|ai|simpan)$/.test(it.status); }).length };
        $('#mStat').innerHTML = [['Total foto', c.total, ''], ['Siap disimpan', c.siap, 'color:var(--ok)'], ['Perlu tinjau', c.tinjau, 'color:var(--warn)'], ['Gagal', c.gagal, 'color:var(--bad)'], ['Tersimpan', c.simpan, 'color:var(--primary)'], ['Diproses', c.proses, '']].map(function (x) {
          return '<div style="background:#F7F9FD;border-radius:12px;padding:10px 12px"><div class="kecil mut tebal">' + x[0] + '</div><b class="num" style="font-size:22px;' + x[2] + '">' + x[1] + '</b></div>';
        }).join('');
        $('#mSimpanF').disabled = $('#mSimpanD').disabled = !c.siap;
      }
      function tambah(files) {
        Array.prototype.forEach.call(files, function (f) {
          if (!/^image\//.test(f.type)) return;
          var it = { i: S.item.length, nama: f.name, file: f, status: 'antre' }; S.item.push(it); antre.push(it);
        });
        perbarui(); jalan();
      }
      function jalan() {
        while (S.jalan < paralel && antre.length) { S.jalan++; olah(antre.shift()).finally(function () { S.jalan--; perbarui(); jalan(); }); }
      }
      function olah(it) {
        it.status = 'baca'; perbarui();
        return UI.muatGambar(it.file, 2000).then(function (cv) {
          it.cv = cv; it.thumb = 'data:image/jpeg;base64,' + UI.canvasKeJpeg(cv, 120, 0.6);
          if (S.mode !== 'ai') {
            var st = Scan.proses(cv, u, 'UNGGAH');
            if (!st.gagal) { it.st = st; it.st.massalIdx = it.i; if (S.mode === 'lokal' || (!st.ragu.length && st.idSiswa) || S.mode !== 'otomatis') { it.status = 'terbaca'; return cekDuplikat(it); } }
            else if (S.mode === 'lokal') { it.status = 'gagal'; it.galat = st.pesan; return; }
            if (!st.gagal && S.mode === 'otomatis' && (st.ragu.length || !st.idSiswa)) { it.status = 'terbaca'; return cekDuplikat(it).then(function () { return st.ragu.length > 2 || !st.idSiswa ? bacaAi(it, true) : null; }); }
          }
          return bacaAi(it);
        }).catch(function (e) { it.status = 'gagal'; it.galat = e.message; });
      }
      /** AI: dipakai bila lokal gagal, atau (opsional) bila lokal masih ragu banyak. */
      function bacaAi(it, sekunder) {
        it.status = 'ai'; perbarui();
        return API.call('ljk.ai', { id_ujian: u.id, gambar: UI.canvasKeJpeg(it.cv, 1600, 0.82), mime: 'image/jpeg' }, { timeout: 120000 }).then(function (r) {
          if (!r.success) { if (sekunder && it.st) { it.status = 'terbaca'; return; } it.status = 'gagal'; it.galat = r.message; return; }
          var ai = Scan.dariAi(r.data, u, it.cv, 'UNGGAH'); ai.massalIdx = it.i;
          if (sekunder && it.st) {                         // gabungkan: AI hanya memutuskan nomor yang ragu di OMR lokal
            var j = it.st.jawaban.split(''), sisa = [];
            it.st.ragu.forEach(function (no) { var v = ai.jawaban[no - 1]; if (v && v !== '*' && ai.ragu.indexOf(no) < 0) j[no - 1] = v; else sisa.push(no); });
            it.st.jawaban = j.join(''); it.st.ragu = sisa; it.st.penyedia = 'Lokal + ' + r.data.penyedia;
            if (!it.st.idSiswa && ai.idSiswa) { it.st.idSiswa = ai.idSiswa; it.st.cocok = ai.cocok; }
          } else it.st = ai;
          it.status = 'terbaca';
          return cekDuplikat(it);
        });
      }
      function cekDuplikat(it) {
        return API.baca('hasil:' + u.id, 'hasil.list', { id_ujian: u.id }, { segar: 15000 }).then(function (d) {
          it.duplikat = !!(it.st && it.st.idSiswa && d.hasil.some(function (h) { return h.id_siswa === it.st.idSiswa; }));
          var lain = S.item.some(function (x) { return x !== it && x.st && x.st.idSiswa && it.st && x.st.idSiswa === it.st.idSiswa && x.status !== 'gagal'; });
          if (lain) it.duplikat = true;
        }).catch(function () { });
      }
      function simpanSemua(status, btn) {
        var list = S.item.filter(siap);
        if (!list.length) return;
        UI.sibuk(btn, function () {
          var potong = []; for (var i = 0; i < list.length; i += 4) potong.push(list.slice(i, i + 4));
          var ok = 0, gagal = 0;
          return potong.reduce(function (p, bag) {
            return p.then(function () {
              bag.forEach(function (it) { it.status = 'simpan'; }); perbarui();
              return API.call('hasil.simpanBanyak', { items: bag.map(function (it) { return Scan.payload(it.st, status, false); }) }, { timeout: 120000 }).then(function (r) {
                bag.forEach(function (it, k) {
                  var x = r.success ? r.data[k] : null;
                  if (x && x.ok) { it.status = 'tersimpan'; it.nilaiSimpan = x.nilai; it.statusSimpan = status; it.st = null; it.cv = null; ok++; }
                  else if (r.code === 'JARINGAN') { W.Antrean.tambah(Scan.payload(it.st, status, false)); it.status = 'tersimpan'; it.statusSimpan = status + ' (offline)'; ok++; }
                  else { it.status = 'terbaca'; it.duplikat = x && x.kode === 'DUPLIKAT'; it.galat = x ? x.pesan : r.message; gagal++; }
                });
              });
            });
          }, Promise.resolve()).then(function () {
            Scan.lupakanCache(u.id); App.perbaruiAntrean(); perbarui();
            UI.toast(ok + ' hasil tersimpan' + (gagal ? ', ' + gagal + ' perlu ditinjau (mis. duplikat).' : '.'), gagal ? 'warn' : 'ok');
          });
        }, 'Menyimpan…');
      }
      $('#mFile').onchange = function () { tambah(this.files); this.value = ''; };
      $('#mKam').onchange = function () { tambah(this.files); this.value = ''; };
      var dz = $('#mDrop');
      ['dragenter', 'dragover'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.add('atas'); }); });
      ['dragleave', 'drop'].forEach(function (ev) { dz.addEventListener(ev, function (e) { e.preventDefault(); dz.classList.remove('atas'); }); });
      dz.addEventListener('drop', function (e) { tambah(e.dataTransfer.files); });
      $('#mFilter').onclick = function (e) { var b = e.target.closest('[data-f]'); if (!b) return; saringan = b.dataset.f; this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('aktif', x === b); }); perbarui(); };
      $('#mTabel').addEventListener('change', function (e) { var s = e.target.closest('[data-siswa]'); if (!s) return; var it = S.item[+s.dataset.siswa]; it.st.idSiswa = s.value; it.st.cocok = 'MANUAL'; cekDuplikat(it).then(perbarui); });
      $('#mTabel').addEventListener('click', function (e) {
        var t = e.target.closest('[data-tinjau]'), h = e.target.closest('[data-hapus]'), a = e.target.closest('[data-ai]');
        if (t) { var it = S.item[+t.dataset.tinjau]; Scan.state = it.st; it.st.massalIdx = it.i; location.hash = '#/hasil'; }
        if (h) { var x = S.item[+h.dataset.hapus]; x.status = 'dihapus'; S.item = S.item.filter(function (y) { return y !== x; }); S.item.forEach(function (y, k) { y.i = k; if (y.st) y.st.massalIdx = k; }); Massal.it = S.item; perbarui(); }
        if (a) { var z = S.item[+a.dataset.ai]; bacaAi(z).catch(function (er) { z.status = 'gagal'; z.galat = er.message; }).finally(perbarui); }
      });
      $('#mSimpanF').onclick = function () { simpanSemua('Final', this); };
      $('#mSimpanD').onclick = function () { simpanSemua('Draf', this); };
      $('#mBersih').onclick = function () { S.item = S.item.filter(function (x) { return /^(antre|baca|ai|simpan|terbaca)$/.test(x.status); }); S.item.forEach(function (y, k) { y.i = k; }); Massal.it = S.item; perbarui(); };
      perbarui();
    }
  });
})(window);
