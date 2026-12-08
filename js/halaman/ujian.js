/* Daftar Ujian (W-03), Buat/Ubah Ujian + Kunci Jawaban (W-04), cetak LJK */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App, OMR = W.OMR;

  /* ------------------------------ Cetak LJK ------------------------------ */
  var LJK = {
    /** Dialog cetak: lembar kosong atau pra-isi per siswa (nama + NIS terhitam). */
    dialog: function (u) {
      var cfg = App.cfgUjian(u), siswa = u.id_kelas ? App.siswaKelas(u.id_kelas) : [];
      var m = UI.modal({ judul: 'Cetak Lembar Jawaban', isi:
        '<div class="kartu-pilih"><label><input type="radio" name="ljMode" value="kosong" checked><span><b>Lembar kosong</b><span class="sub">Siswa menulis nama & menghitamkan NIS sendiri.</span></span></label>' +
        (siswa.length ? '<label><input type="radio" name="ljMode" value="siswa"><span><b>Satu lembar per siswa (' + siswa.length + ' siswa ' + esc(App.namaKelas(u.id_kelas)) + ')</b><span class="sub">Nama tercetak & NIS sudah terhitam → pencocokan siswa 100% otomatis.</span></span></label>' : '') + '</div>' +
        '<div class="fld mt"><label for="ljJml">Jumlah lembar kosong</label><input class="inp" id="ljJml" type="number" min="1" max="80" value="' + Math.max(1, siswa.length || 1) + '"></div>' +
        '<div class="banner info mt">' + ik('info') + '<span>Di dialog cetak pilih ukuran <b>A4</b>, skala <b>100%</b> (bukan "Fit"), dan matikan header/footer. Pilih "Simpan sebagai PDF" untuk mengunduh berkas PDF.</span></div>',
        kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="ljGo">' + ik('cetak', 'sm') + 'Cetak / Simpan PDF</button>' });
      m.$('#ljGo').onclick = function () {
        var mode = (m.el.querySelector('input[name=ljMode]:checked') || {}).value, opsi = LJK.opsi(u), hal = [];
        if (mode === 'siswa') siswa.forEach(function (s) { hal.push(OMR.svgLjk(cfg, Object.assign({}, opsi, { siswa: { nama: s.nama_lengkap, nis: s.nisn || s.nis } }))); });
        else { var n = Math.min(80, Math.max(1, Number(m.$('#ljJml').value) || 1)), svg = OMR.svgLjk(cfg, opsi); for (var i = 0; i < n; i++) hal.push(svg); }
        UI.cetak(hal.map(function (s) { return '<div class="hal">' + s + '</div>'; }).join(''), 'LJK ' + (u.nama_ujian || u.nama || ''));
        m.tutup();
      };
    },
    opsi: function (u) { return { sekolah: App.set('sekolah_nama'), ujian: u.nama_ujian || u.nama || '', mapel: u.id_mapel ? App.namaMapel(u.id_mapel) : '', kelas: u.id_kelas ? App.namaKelas(u.id_kelas) : '', tanggal: u.tanggal ? U.tgl(u.tanggal, true) : '', kode: u.id || '' }; }
  };
  W.LJK = LJK;

  function ringkas(cb) { return API.baca('ujianlist', 'ujian.list', {}, { segar: 20000, render: function (d) { cb(d); } }); }
  function statusUjian(u, r) { if (u.status === 'Arsip' || u.status === 'Draf') return u.status; if (r && r.draf) return 'Perlu Review'; return u.status; }

  Hal.daftar('ujian', {
    judul: 'Ujian',
    render: function (el, arg) { if (arg) return form(el, arg); daftar(el); }
  });

  function daftar(el) {
    var admin = W.Sesi.admin(), f = { q: '', mapel: '', kelas: '', jenis: '', status: '', guru: '' }, ring = {};
    el.innerHTML = '<div class="ph"><div><h1>Daftar Ujian & Asesmen</h1><p>Kelola ujian, kunci jawaban, dan pantau progres pemeriksaan lembar jawaban.</p></div><div class="ph-aksi"><a class="btn" href="#/massal">' + ik('ai', 'sm') + 'Periksa Massal</a><a class="btn utama" href="#/ujian/baru">' + ik('tambah', 'sm') + 'Buat Ujian Baru</a></div></div>' +
      '<div class="grid g4 stat-row mb" id="uStat"></div><div class="kartu"><div class="filter"><div class="inp-ik">' + ik('cari', 'sm') + '<input class="inp" id="uQ" placeholder="Cari nama ujian…"></div>' +
      '<select class="sel" id="uMapel">' + UI.opsi(App.D.mapel, '', function (m) { return m.nama_mapel; }, 'Semua mapel') + '</select>' +
      '<select class="sel" id="uKelas">' + UI.opsi(App.D.kelas, '', function (k) { return k.nama_kelas; }, 'Semua kelas') + '</select>' +
      '<select class="sel" id="uJenis">' + UI.opsi(App.D.jenis, '', function (j) { return j.nama; }, 'Semua jenis') + '</select>' +
      '<select class="sel" id="uStatus"><option value="">Semua status</option><option>Draf</option><option>Aktif</option><option>Selesai</option><option>Arsip</option></select>' +
      (admin ? '<select class="sel" id="uGuru">' + UI.opsi(App.D.guru.filter(function (g) { return g.peran === 'GURU' || g.peran === 'ADMIN'; }), '', function (g) { return g.nama; }, 'Semua guru') + '</select>' : '') + '</div><div id="uTabel"></div></div>';
    var tbl = UI.Tabel({ per: 15, urutAwal: 'tanggal', kosong: UI.kosong('ujian', 'Belum ada ujian', 'Buat ujian, isi kunci jawaban, lalu cetak dan pindai LJK.', '<a class="btn utama" href="#/ujian/baru">' + ik('tambah', 'sm') + 'Buat Ujian</a>'),
      kolom: [
        { k: 'nama_ujian', l: 'Nama Ujian', urut: true, utama: true, f: function (u) { return '<div class="sel-nama"><b>' + esc(u.nama_ujian) + '</b><small>' + esc(u.id) + ' • ' + esc(App.namaJenis(u.id_jenis)) + (admin ? ' • ' + esc(App.namaGuru(u.id_guru)) : '') + '</small></div>'; } },
        { k: 'id_mapel', l: 'Mapel', f: function (u) { return esc(App.namaMapel(u.id_mapel)); } },
        { k: 'id_kelas', l: 'Kelas', f: function (u) { return UI.pil(App.namaKelas(u.id_kelas), 'info'); } },
        { k: 'tanggal', l: 'Tanggal', urut: true, f: function (u) { return U.tgl(u.tanggal); } },
        { k: 'jumlah_soal', l: 'Soal', num: true },
        { k: 'prog', l: 'Terperiksa', nilai: function (u) { var r = ring[u.id]; return r ? r.total : 0; }, urut: true, f: function (u) { var r = ring[u.id] || { total: 0 }, n = App.siswaKelas(u.id_kelas).length || 1; return '<div style="min-width:110px"><div class="kecil tebal num">' + r.total + ' / ' + n + '</div><div class="prog"><i style="width:' + Math.min(100, r.total / n * 100) + '%"></i></div></div>'; } },
        { k: 'status', l: 'Status', f: function (u) { var s = statusUjian(u, ring[u.id]); return UI.pil(s, { Aktif: 'ok', Draf: '', Selesai: 'info', Arsip: '', 'Perlu Review': 'warn' }[s]); } },
        { k: 'a', l: 'Aksi', f: function (u) { return '<div class="aksi">' + (u.status !== 'Arsip' && u.status !== 'Draf' ? '<a class="btn utama kecil" href="#/scan/' + u.id + '">' + ik('kamera', 'sm') + 'Scan</a>' : '<a class="btn kecil" href="#/ujian/' + u.id + '">' + ik('edit', 'sm') + 'Lengkapi</a>') + '<button class="btn kecil ikon" data-menu="' + u.id + '" aria-label="Aksi lain">' + ik('lainnya', 'sm') + '</button></div>'; } }
      ] }).render(el.querySelector('#uTabel'));
    function saring() {
      var q = U.norm(f.q);
      var d = App.D.ujian.filter(function (u) {
        return (!q || U.norm(u.nama_ujian + ' ' + u.id).indexOf(q) > -1) && (!f.mapel || u.id_mapel === f.mapel) && (!f.kelas || u.id_kelas === f.kelas) && (!f.jenis || u.id_jenis === f.jenis) &&
          (!f.status ? u.status !== 'Arsip' : u.status === f.status) && (!f.guru || u.id_guru === f.guru);
      });
      tbl.set(d);
      var aktif = App.D.ujian.filter(function (u) { return u.status === 'Aktif'; }).length, live = App.D.ujian.filter(function (u) { return ring[u.id] && ring[u.id].terakhir && Date.now() - new Date(ring[u.id].terakhir) < 864e5; }).length;
      var selesai = App.D.ujian.filter(function (u) { return u.status === 'Selesai'; }).length, review = App.D.ujian.filter(function (u) { return u.status === 'Draf' || (ring[u.id] && ring[u.id].draf); }).length;
      el.querySelector('#uStat').innerHTML = [['ujian', '', 'Ujian Aktif', aktif], ['kamera', 'ungu', 'Discan Hari Ini', live], ['ok', 'ok', 'Selesai Diperiksa', selesai], ['peringatan', 'warn', 'Perlu Review / Draf', review]].map(function (s) {
        return '<div class="kartu rapat stat"><span class="st-ik ' + s[1] + '">' + ik(s[0]) + '</span><div><b>' + s[3] + '</b><span>' + s[2] + '</span></div></div>';
      }).join('');
    }
    ['uQ', 'uMapel', 'uKelas', 'uJenis', 'uStatus', 'uGuru'].forEach(function (id) { var x = el.querySelector('#' + id); if (!x) return; x.oninput = x.onchange = U.debounce(function () { f[{ uQ: 'q', uMapel: 'mapel', uKelas: 'kelas', uJenis: 'jenis', uStatus: 'status', uGuru: 'guru' }[id]] = x.value; saring(); }, 120); });
    el.querySelector('#uTabel').addEventListener('click', function (e) {
      var b = e.target.closest('[data-menu]'); if (!b) return;
      var u = App.idx.ujian[b.dataset.menu], r = ring[u.id] || {};
      UI.menu(b, [
        { label: 'Periksa massal (foto banyak)', ikon: 'ai', fn: function () { location.hash = '#/massal/' + u.id; }, sembunyi: u.status === 'Arsip' || u.status === 'Draf' },
        { label: 'Rekap nilai', ikon: 'rekap', fn: function () { location.hash = '#/rekap?ujian=' + u.id; } },
        { label: 'Analisis butir soal', ikon: 'analisis', fn: function () { location.hash = '#/analisis/' + u.id; } },
        { label: 'Cetak LJK', ikon: 'cetak', fn: function () { LJK.dialog(u); } },
        { label: 'Ubah ujian & kunci', ikon: 'edit', fn: function () { location.hash = '#/ujian/' + u.id; } },
        { garis: true },
        { label: u.status === 'Selesai' ? 'Tandai aktif lagi' : 'Tandai selesai', ikon: 'centang', sembunyi: u.status === 'Draf' || u.status === 'Arsip', fn: function () { ubahStatus(u, u.status === 'Selesai' ? 'Aktif' : 'Selesai'); } },
        { label: u.status === 'Arsip' ? 'Aktifkan kembali' : 'Arsipkan', ikon: 'arsip', fn: function () { ubahStatus(u, u.status === 'Arsip' ? 'Aktif' : 'Arsip'); } },
        { label: 'Hapus ujian', ikon: 'hapus', bahaya: true, fn: function () { hapus(u, r); } }
      ]);
    });
    function ubahStatus(u, st) { API.call('ujian.status', { id: u.id, status: st }).then(function (r) { if (UI.hasil(r)) { W.API.lupakan(); App.segarkanBoot(); } }); }
    function hapus(u, r) {
      UI.konfirmasi('Hapus ujian <b>' + esc(u.nama_ujian) + '</b>' + (r.total ? ' beserta <b>' + r.total + ' hasil scan</b> dan fotonya' : '') + '? Tindakan ini tidak bisa dibatalkan.', { ok: 'Hapus permanen', bahaya: true }).then(function (y) {
        if (y) API.call('ujian.hapus', { id: u.id }).then(function (x) { if (UI.hasil(x)) { W.API.lupakan(); App.segarkanBoot(); } });
      });
    }
    saring();
    ringkas(function (d) { ring = d.ringkas || {}; saring(); }).catch(function () { });
  }

  /* --------------------------- Form ujian + kunci --------------------------- */
  function form(el, id) {
    var baru = id === 'baru', u0 = baru ? null : App.idx.ujian[id];
    if (!baru && !u0) { el.innerHTML = UI.kosong('ujian', 'Ujian tidak ditemukan', '<a href="#/ujian">Kembali ke daftar</a>'); return; }
    var tpl0 = App.D.template[0] || { jumlah_soal: 40, jumlah_opsi: 5, pakai_nis: 'Y', digit_nis: 10 };
    var s = u0 ? Object.assign({}, u0) : { nama_ujian: '', id_mapel: '', id_kelas: '', id_jenis: (App.D.jenis[0] || {}).id || '', tanggal: U.hariIni(), id_template: tpl0.id || '', jumlah_soal: tpl0.jumlah_soal, jumlah_opsi: tpl0.jumlah_opsi, pakai_nis: tpl0.pakai_nis, digit_nis: tpl0.digit_nis, kolom_jawaban: tpl0.kolom_jawaban || 0, kkm: Number(App.set('kkm_bawaan')) || 75, kunci: '', bobot: '' };
    if (!baru) { s.jumlah_soal = Number(s.jumlah_soal); s.jumlah_opsi = Number(s.jumlah_opsi); }
    var kunci = String(s.kunci || '').split(''), bobot = s.bobot ? String(s.bobot).split(',') : [], pakaiBobot = !!s.bobot;
    var L = W.Sesi.me.peran === 'ADMIN' ? null : App.D.penugasan, kelasBoleh = App.D.kelas.filter(function (k) { return k.status !== 'Nonaktif'; });
    el.innerHTML = '<div class="ph"><div><a href="#/ujian" class="kecil tebal">' + ik('kiri', 'sm') + ' KEMBALI KE DAFTAR UJIAN</a><h1 style="margin-top:6px">' + (baru ? 'Buat Ujian Baru & Kunci Jawaban' : 'Ubah Ujian: ' + esc(s.nama_ujian)) + '</h1><p>Atur informasi asesmen, pilih template LJK, lalu tetapkan kunci jawaban dan bobot per soal.</p></div>' + (baru ? '' : '<div class="ph-aksi"><button class="btn" id="fCetak">' + ik('cetak', 'sm') + 'Cetak LJK</button></div>') + '</div>' +
      '<div class="banner info mb">' + ik('perisai') + '<span><b>Kunci jawaban</b> dipakai untuk menilai semua hasil scan. Bila diubah setelah ada hasil, semua nilai dihitung ulang otomatis (dengan konfirmasi) dan tercatat di riwayat.</span></div>' +
      (W.App.D.penugasanKosong ? '<div class="banner warn mb">' + ik('peringatan') + '<span>Admin belum mengatur penugasan kelas untuk akun Anda, jadi semua kelas ditampilkan.</span></div>' : '') +
      '<div class="grid g-8-4"><div class="grid" style="gap:20px">' +
      '<section class="kartu"><div class="baris mb"><span class="bagian-no">01</span><div><div class="judul-k">Informasi Asesmen</div><div class="sub">Data utama ujian</div></div></div><div class="form-g">' +
      '<div class="fld penuh"><label for="fNama">Nama Ujian <span class="wajib">*</span></label><input class="inp" id="fNama" maxlength="120" value="' + esc(s.nama_ujian) + '" placeholder="Contoh: Penilaian Harian Matematika Bab 3"></div>' +
      '<div class="fld"><label for="fMapel">Mata Pelajaran <span class="wajib">*</span></label><select class="sel" id="fMapel">' + UI.opsi(App.D.mapel.filter(function (m) { return m.status !== 'Nonaktif'; }), s.id_mapel, function (m) { return m.nama_mapel; }, 'Pilih mapel') + '</select></div>' +
      '<div class="fld"><label for="fKelas">Kelas <span class="wajib">*</span></label><select class="sel" id="fKelas">' + UI.opsi(kelasBoleh, s.id_kelas, function (k) { return k.nama_kelas + ' (' + App.siswaKelas(k.id).length + ' siswa)'; }, 'Pilih kelas') + '</select></div>' +
      '<div class="fld"><label for="fTgl">Tanggal Ujian</label><input class="inp" id="fTgl" type="date" value="' + esc(s.tanggal) + '"></div>' +
      '<div class="fld"><label for="fJenis">Jenis Ujian</label><select class="sel" id="fJenis">' + UI.opsi(App.D.jenis.filter(function (j) { return j.status !== 'Nonaktif'; }), s.id_jenis, function (j) { return j.nama; }, '—') + '</select></div>' +
      '<div class="fld"><label for="fKkm">KKM</label><input class="inp" id="fKkm" type="number" min="0" max="100" value="' + esc(s.kkm) + '"></div>' +
      (W.Sesi.admin() ? '<div class="fld"><label for="fGuru">Guru Pengampu</label><select class="sel" id="fGuru">' + UI.opsi(App.D.guru.filter(function (g) { return g.status === 'Aktif'; }), s.id_guru || W.Sesi.me.id, function (g) { return g.nama; }) + '</select></div>' : '') + '</div></section>' +
      '<section class="kartu"><div class="baris mb"><span class="bagian-no">02</span><div><div class="judul-k">Template LJK</div><div class="sub">Menentukan jumlah soal, pilihan, dan kolom NIS pada lembar</div></div></div>' + (u0 && u0._adaHasil ? '' : '') +
      '<div class="form-g"><div class="fld"><label for="fTpl">Pilih template</label><select class="sel" id="fTpl">' + UI.opsi(App.D.template, s.id_template, function (t) { return t.nama + ' • ' + t.jumlah_soal + ' soal ' + (Number(t.jumlah_opsi) === 4 ? 'A–D' : 'A–E'); }, 'Kustom') + '</select><span class="bantu"><a href="#/template">Buat template baru</a></span></div>' +
      '<div class="fld"><label for="fJml">Jumlah soal</label><input class="inp" id="fJml" type="number" min="1" max="120" value="' + s.jumlah_soal + '"></div>' +
      '<div class="fld"><label>Pilihan jawaban</label><div class="seg" id="fOpsi"><button type="button" data-v="4" class="' + (s.jumlah_opsi === 4 ? 'aktif' : '') + '">A–D</button><button type="button" data-v="5" class="' + (s.jumlah_opsi !== 4 ? 'aktif' : '') + '">A–E</button></div></div>' +
      '<div class="fld"><label>Kolom NIS di lembar</label><label class="cek"><span class="saklar"><input type="checkbox" id="fNis" ' + (s.pakai_nis !== 'N' ? 'checked' : '') + '><span></span></span> Sertakan (' + (s.digit_nis || 10) + ' digit)</label></div></div></section>' +
      '<section class="kartu"><div class="baris antara mb"><div class="baris"><span class="bagian-no">03</span><div><div class="judul-k">Kunci Jawaban</div><div class="sub" id="fTerisi"></div></div></div><label class="cek"><span class="saklar"><input type="checkbox" id="fPakaiBobot" ' + (pakaiBobot ? 'checked' : '') + '><span></span></span> Bobot per soal</label></div>' +
      '<div class="baris mb" style="flex-wrap:nowrap"><input class="inp" id="fTempel" placeholder="Tempel kunci cepat, mis. ABCDEABCDE… (spasi/koma diabaikan)" style="font-family:ui-monospace,monospace"><button class="btn" id="fTerapkan" type="button">Terapkan</button></div><div class="kunci-grid" id="fGrid"></div></section></div>' +
      '<aside class="grid" style="gap:20px;align-content:start"><div class="kartu"><div class="judul-k mb">Pratinjau LJK</div><div class="lj-prev" id="fPrev"></div><p class="sub mt-s">Lembar dicetak dari aplikasi agar penanda sudutnya terbaca kamera.</p></div>' +
      '<div class="kartu"><div class="judul-k mb">Ringkasan</div><dl class="kv" id="fRing"></dl></div></aside></div>' +
      '<div class="bar-bawah"><a class="btn" href="#/ujian">Batal</a><span class="isi"></span><button class="btn" id="fDraf">Simpan Draf</button><button class="btn utama" id="fAktif">' + ik('centang', 'sm') + 'Simpan & Aktifkan</button></div>';
    var $ = function (q) { return el.querySelector(q); };
    function cfg() { return { jumlahSoal: Number($('#fJml').value) || 1, jumlahOpsi: s.jumlah_opsi, pakaiNis: $('#fNis').checked, digitNis: Number(s.digit_nis) || 10, kolom: Number(s.kolom_jawaban) || 0 }; }
    function gambarGrid() {
      var n = Math.min(120, Math.max(1, Number($('#fJml').value) || 1)), hur = 'ABCDE'.slice(0, s.jumlah_opsi === 4 ? 4 : 5).split('');
      kunci = kunci.slice(0, n); while (kunci.length < n) kunci.push('-');
      bobot = bobot.slice(0, n); while (bobot.length < n) bobot.push('1');
      $('#fGrid').innerHTML = kunci.map(function (k, i) {
        return '<div><span class="no">' + (i + 1) + '</span><div class="opsi-seg" role="radiogroup" aria-label="Kunci soal ' + (i + 1) + '">' + hur.map(function (h) { return '<button type="button" data-q="' + i + '" data-v="' + h + '" class="' + (k === h ? 'pilih' : '') + '" aria-pressed="' + (k === h) + '">' + h + '</button>'; }).join('') + '</div>' +
          (pakaiBobot ? '<input class="inp bobot" data-b="' + i + '" type="number" min="0" step="0.5" value="' + esc(bobot[i]) + '" aria-label="Bobot soal ' + (i + 1) + '">' : '') + '</div>';
      }).join('');
      perbarui();
    }
    function perbarui() {
      var n = kunci.length, isi = kunci.filter(function (k) { return k !== '-'; }).length;
      $('#fTerisi').innerHTML = 'Terisi <b>' + isi + '</b> dari ' + n + ' soal' + (isi < n ? ' • belum lengkap: no. ' + (kunci.indexOf('-') + 1) : ' • lengkap ✓');
      $('#fPrev').innerHTML = OMR.svgLjk(cfg(), { sekolah: App.set('sekolah_nama'), ujian: $('#fNama').value || 'Nama ujian', kode: u0 ? u0.id : '' });
      var tb = pakaiBobot ? bobot.reduce(function (a, b) { return a + (Number(b) || 0); }, 0) : n;
      $('#fRing').innerHTML = '<dt>Kelas</dt><dd>' + esc(App.namaKelas($('#fKelas').value)) + ' • ' + App.siswaKelas($('#fKelas').value).length + ' siswa</dd><dt>Soal</dt><dd>' + n + ' (' + (s.jumlah_opsi === 4 ? 'A–D' : 'A–E') + ')</dd><dt>Total bobot</dt><dd>' + U.angka(tb) + '</dd><dt>KKM</dt><dd>' + esc($('#fKkm').value) + '</dd>';
    }
    $('#fGrid').addEventListener('click', function (e) { var b = e.target.closest('[data-q]'); if (!b) return; var i = +b.dataset.q; kunci[i] = kunci[i] === b.dataset.v ? '-' : b.dataset.v; b.parentNode.querySelectorAll('button').forEach(function (x) { x.classList.toggle('pilih', x.dataset.v === kunci[i]); x.setAttribute('aria-pressed', x.dataset.v === kunci[i]); }); perbarui(); });
    $('#fGrid').addEventListener('input', function (e) { if (e.target.dataset.b !== undefined) { bobot[+e.target.dataset.b] = e.target.value; perbarui(); } });
    $('#fTerapkan').onclick = function () {
      var t = $('#fTempel').value.toUpperCase().replace(/[\s,;.]/g, ''), hur = 'ABCDE'.slice(0, s.jumlah_opsi === 4 ? 4 : 5);
      if (!t) return UI.toast('Tempel kunci dulu.', 'warn');
      if (/^\d+[A-E]/.test(t)) t = t.replace(/\d+/g, '');
      t.split('').slice(0, kunci.length).forEach(function (c, i) { kunci[i] = hur.indexOf(c) > -1 ? c : '-'; });
      if (t.length > kunci.length) UI.toast('Kunci lebih panjang dari jumlah soal — sisanya diabaikan.', 'warn');
      gambarGrid(); $('#fTempel').value = '';
    };
    $('#fOpsi').onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; s.jumlah_opsi = +b.dataset.v; this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('aktif', x === b); }); kunci = kunci.map(function (k) { return s.jumlah_opsi === 4 && k === 'E' ? '-' : k; }); s.id_template = ''; $('#fTpl').value = ''; gambarGrid(); };
    $('#fTpl').onchange = function () { var t = App.idx.template[this.value]; if (!t) return; s.id_template = t.id; $('#fJml').value = t.jumlah_soal; s.jumlah_opsi = Number(t.jumlah_opsi); $('#fNis').checked = t.pakai_nis !== 'N'; s.digit_nis = t.digit_nis; s.kolom_jawaban = t.kolom_jawaban; $('#fOpsi').querySelectorAll('button').forEach(function (x) { x.classList.toggle('aktif', +x.dataset.v === s.jumlah_opsi); }); gambarGrid(); };
    $('#fJml').oninput = U.debounce(function () { s.id_template = ''; gambarGrid(); }, 200);
    $('#fNis').onchange = perbarui; $('#fNama').oninput = U.debounce(perbarui, 300); $('#fKelas').onchange = perbarui; $('#fKkm').oninput = perbarui;
    $('#fPakaiBobot').onchange = function () { pakaiBobot = this.checked; gambarGrid(); };
    if ($('#fCetak')) $('#fCetak').onclick = function () { LJK.dialog(Object.assign({}, u0, { jumlah_soal: cfg().jumlahSoal, jumlah_opsi: s.jumlah_opsi, pakai_nis: $('#fNis').checked ? 'Y' : 'N' })); };
    function kirim(status, btn, hitungUlang) {
      var d = { id: baru ? '' : u0.id, nama_ujian: $('#fNama').value.trim(), id_mapel: $('#fMapel').value, id_kelas: $('#fKelas').value, tanggal: $('#fTgl').value, id_jenis: $('#fJenis').value, kkm: $('#fKkm').value,
        id_template: s.id_template, jumlah_soal: cfg().jumlahSoal, jumlah_opsi: s.jumlah_opsi, pakai_nis: $('#fNis').checked ? 'Y' : 'N', digit_nis: s.digit_nis, kolom_jawaban: s.kolom_jawaban,
        kunci: kunci.join(''), bobot: pakaiBobot ? bobot.join(',') : '', status: status, hitungUlang: !!hitungUlang, id_guru: $('#fGuru') ? $('#fGuru').value : '' };
      if (d.nama_ujian.length < 3) { UI.toast('Isi nama ujian (min. 3 karakter).', 'warn'); $('#fNama').focus(); return; }
      if (!d.id_mapel || !d.id_kelas) { UI.toast('Pilih mata pelajaran dan kelas.', 'warn'); return; }
      UI.sibuk(btn, function () {
        return API.call('ujian.simpan', d).then(function (r) {
          if (!r.success && r.code === 'KONFIRMASI_HITUNG_ULANG') {
            return UI.konfirmasi(esc(r.message) + '<br><br>Lanjutkan dan hitung ulang <b>' + r.jumlah + ' nilai</b>?', { ok: 'Ya, hitung ulang' }).then(function (y) { if (y) kirim(status, btn, true); });
          }
          if (!UI.hasil(r)) return;
          W.API.lupakan(); App.segarkanBoot().then(function () { location.hash = status === 'Aktif' && baru ? '#/scan/' + r.data.id : '#/ujian'; });
        });
      }, 'Menyimpan…');
    }
    $('#fDraf').onclick = function () { kirim('Draf', this); };
    $('#fAktif').onclick = function () { kirim(u0 && (u0.status === 'Selesai' || u0.status === 'Arsip') ? u0.status : 'Aktif', this); };
    gambarGrid();
  }
})(window);
