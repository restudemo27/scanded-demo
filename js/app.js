/* =====================================================================
   app.js — Kerangka aplikasi: data awal (boot), router hash, shell (sidebar,
   topbar, navigasi bawah HP), login, wajib ganti sandi, palet pencarian.
   Halaman didaftarkan lewat Hal.daftar(nama, { judul, render(el, arg, q) }).
   ===================================================================== */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc;

  /* ------------------------------ Data awal ------------------------------ */
  var App = {
    D: null, idx: {}, siswa: [], bersihkan: null, ruteSkrg: '',
    pasang: function (b) {
      App.D = b;
      var idx = { kelas: {}, siswa: {}, mapel: {}, jenis: {}, template: {}, ujian: {}, guru: {} };
      (b.kelas || []).forEach(function (k) { idx.kelas[k.id] = k; });
      (b.mapel || []).forEach(function (m) { idx.mapel[m.id] = m; });
      (b.jenis || []).forEach(function (j) { idx.jenis[j.id] = j; });
      (b.template || []).forEach(function (t) { idx.template[t.id] = t; });
      (b.ujian || []).forEach(function (u) { idx.ujian[u.id] = u; });
      (b.guru || []).forEach(function (g) { idx.guru[g.id] = g; });
      var kol = b.siswaKolom || ['id', 'nama_lengkap', 'nis', 'nisn', 'id_kelas', 'status', 'jk'];
      App.siswa = (b.siswa || []).map(function (r) { var o = {}; kol.forEach(function (k, i) { o[k] = r[i] == null ? '' : String(r[i]); }); idx.siswa[o.id] = o; return o; });
      App.idx = idx;
      if (b.me) Sesi.perbaruiMe(b.me);
      W.Tema.terapkan(b.pengaturan);
      App.perbaruiMerek();
    },
    set: function (k) { return (App.D && App.D.pengaturan && App.D.pengaturan[k]) || ''; },
    /** Boot dari cache lokal (instan) lalu validasi versi ke server. */
    muatBoot: function (paksa) {
      var key = 'boot:' + Sesi.me.id, c = Simpan.get(key);
      if (c && !App.D) App.pasang(c);
      return API.call('boot', { v: c && !paksa ? c.v : '' }).then(function (r) {
        if (!r.success) { if (!App.D) throw new Error(r.message); return false; }
        if (r.data.sama) return false;
        Simpan.set(key, r.data); App.pasang(r.data); return true;
      });
    },
    segarkanBoot: function () { return App.muatBoot(true).then(function () { App.render(); }); },
    namaKelas: function (id) { var k = App.idx.kelas[id]; return k ? k.nama_kelas : '–'; },
    namaMapel: function (id) { var m = App.idx.mapel[id]; return m ? m.nama_mapel : '–'; },
    namaJenis: function (id) { var j = App.idx.jenis[id]; return j ? j.nama : '–'; },
    namaGuru: function (id) { var g = App.idx.guru[id]; return g ? g.nama : (Sesi.me && Sesi.me.id === id ? Sesi.me.nama : '–'); },
    siswaKelas: function (idKelas, semua) { return App.siswa.filter(function (s) { return s.id_kelas === idKelas && (semua || s.status !== 'Nonaktif'); }).sort(function (a, b) { return a.nama_lengkap.localeCompare(b.nama_lengkap); }); },
    /** Cocokkan NIS/NISN hasil baca OMR dengan siswa di kelas ujian. */
    cocokNis: function (idKelas, nis) {
      nis = String(nis || '').replace(/\D/g, ''); if (nis.length < 3) return null;
      var t = nis.replace(/^0+/, ''), daftar = App.siswaKelas(idKelas, true);
      return daftar.filter(function (s) { return s.nisn === nis || s.nis === nis; })[0] || daftar.filter(function (s) { return (s.nisn && s.nisn.replace(/^0+/, '') === t) || (s.nis && s.nis.replace(/^0+/, '') === t); })[0] || null;
    },
    cfgUjian: function (u) { return { jumlahSoal: Number(u.jumlah_soal), jumlahOpsi: Number(u.jumlah_opsi), pakaiNis: u.pakai_nis !== 'N', digitNis: Number(u.digit_nis) || 10, kolom: Number(u.kolom_jawaban) || 0 }; },
    perbaruiMerek: function () {
      var p = (App.D && App.D.pengaturan) || Simpan.get('publik', {}) || {};
      document.querySelectorAll('[data-merek-nama]').forEach(function (e) { e.textContent = p.nama_aplikasi || 'ScanEd'; });
      document.querySelectorAll('[data-merek-sub]').forEach(function (e) { e.textContent = (p.subjudul || 'Smart OMR') + ' v1.0'; });
      document.querySelectorAll('[data-merek-logo]').forEach(function (e) { e.innerHTML = p.logo ? '<img src="' + esc(p.logo) + '" alt="">' : esc((p.nama_aplikasi || 'S')[0]); });
    }
  };

  /* -------------------------------- Halaman -------------------------------- */
  var Hal = { _: {}, daftar: function (n, o) { this._[n] = o; } };

  /* --------------------------------- Shell --------------------------------- */
  var MENU = [
    { k: 'dashboard', l: 'Dashboard', i: 'dashboard' }, { k: 'ujian', l: 'Ujian', i: 'ujian' }, { k: 'template', l: 'Template LJK', i: 'template' },
    { k: 'scan', l: 'Scan Kamera', i: 'kamera', tag: 'Kamera' }, { k: 'massal', l: 'Periksa Massal', i: 'ai', tag: 'AI' }, { k: 'rekap', l: 'Rekap Nilai', i: 'rekap' },
    { k: 'analisis', l: 'Analisis Soal', i: 'analisis' }, { k: 'riwayat', l: 'Riwayat', i: 'riwayat' }, { k: 'laporan', l: 'Laporan', i: 'laporan' },
    { sec: 'Master Data', admin: true }, { k: 'master', l: 'Data Master', i: 'master' }, { k: 'guru', l: 'Akun Guru', i: 'guru', admin: true },
    { k: 'pengaturan', l: 'Pengaturan Aplikasi', i: 'pengaturan', admin: true }, { sec: '' }, { k: 'akun', l: 'Pengaturan Akun', i: 'akun' }
  ];
  function shell() {
    var admin = Sesi.admin(), me = Sesi.me;
    var nav = MENU.filter(function (m) { return !m.admin || admin; }).map(function (m) {
      if (m.sec !== undefined) return m.sec ? '<div class="nav-sec">' + esc(m.sec) + (admin ? ' [Admin]' : '') + '</div>' : '<div style="height:14px"></div>';
      return '<a class="nav-a" href="#/' + m.k + '" data-nav="' + m.k + '">' + ik(m.i) + '<span>' + esc(m.l) + '</span>' + (m.tag ? '<span class="pil ' + (m.tag === 'AI' ? 'ungu' : 'info') + '" style="margin-left:auto;height:20px;font-size:11px;background:' + (m.tag === 'AI' ? 'rgba(124,58,237,.25);color:#E9D5FF' : 'rgba(37,99,235,.25);color:#DBEAFE') + '">' + m.tag + '</span>' : '') + '</a>';
    }).join('');
    document.getElementById('app').innerHTML =
      '<div class="app"><aside class="side" id="side" aria-label="Navigasi utama"><div class="side-brand"><div class="logo-box" data-merek-logo>S</div><div><b data-merek-nama>ScanEd</b><small data-merek-sub>Smart OMR v1.0</small></div></div>' +
      '<nav>' + nav + '</nav><div class="side-foot"><a class="nav-a" href="#/keluar">' + ik('keluar') + '<span>Keluar</span></a></div></aside><div class="selubung" id="selubung"></div>' +
      '<div class="main"><header class="top" id="top"><button class="btn hantu ikon hamb" id="hamb" aria-label="Buka menu">' + ik('menu') + '</button>' +
      '<div class="crumb"><span class="logo-box" style="width:28px;height:28px;border-radius:8px;font-size:12px" data-merek-logo>S</span><span data-merek-nama>ScanEd</span><span>/</span><b id="crumb">Dashboard</b></div>' +
      '<button class="top-cari" id="btnCari" aria-label="Cari">' + ik('cari', 'sm') + '<span>Cari ujian, siswa, kelas…</span><kbd>Ctrl+K</kbd></button>' +
      '<button class="btn hantu ikon" id="btnNotif" aria-label="Notifikasi" style="position:relative">' + ik('lonceng') + '<span class="notif-dot" id="notifDot" hidden></span></button>' +
      '<button class="top-user" id="btnUser"><span class="avatar">' + esc(U.inisial(me.nama)) + '</span><span><b>' + esc(me.nama) + '</b>' + UI.pil(me.peran === 'ADMIN' ? 'Admin' : 'Guru', 'info') + '</span></button></header>' +
      '<main class="konten" id="konten" tabindex="-1"></main></div>' +
      '<nav class="bnav" aria-label="Navigasi bawah"><a href="#/dashboard" data-nav="dashboard">' + ik('dashboard') + 'Dashboard</a><a href="#/scan" data-nav="scan" class="pusat"><span class="ik-b">' + ik('pindai', 'lg') + '</span>Scan</a><a href="#/rekap" data-nav="rekap">' + ik('rekap') + 'Rekap</a><a href="#" id="bnMenu">' + ik('grid') + 'Menu</a></nav></div>';
    App.perbaruiMerek();
    var tutupLaci = function () { document.body.classList.remove('laci-nav'); };
    document.getElementById('hamb').onclick = function () { document.body.classList.toggle('laci-nav'); };
    document.getElementById('bnMenu').onclick = function (e) { e.preventDefault(); document.body.classList.add('laci-nav'); };
    document.getElementById('selubung').onclick = tutupLaci;
    document.getElementById('side').addEventListener('click', function (e) { if (e.target.closest('a')) tutupLaci(); });
    document.getElementById('btnCari').onclick = palet;
    document.getElementById('btnUser').onclick = function (e) {
      UI.menu(e.currentTarget, [{ label: 'Pengaturan Akun', ikon: 'akun', fn: function () { location.hash = '#/akun'; } },
        { label: 'Muat ulang data', ikon: 'segar', fn: function () { API.lupakan(); App.segarkanBoot().then(function () { UI.toast('Data dimuat ulang.'); }); } },
        { garis: true }, { label: 'Keluar', ikon: 'keluar', bahaya: true, fn: function () { location.hash = '#/keluar'; } }]);
    };
    document.getElementById('btnNotif').onclick = notif;
    W.addEventListener('scroll', function () { var t = document.getElementById('top'); if (t) t.classList.toggle('bergeser', scrollY > 4); }, { passive: true });
  }
  function notif(e) {
    var btn = e.currentTarget;
    W.Antrean.jumlah().then(function (n) {
      var draf = (App.D && App._draf) || 0, items = [];
      if (n) items.push({ label: n + ' hasil tertunda (offline) — kirim ulang', ikon: 'awan', fn: function () { W.Antrean.kirim().then(function (k) { UI.toast(k + ' hasil terkirim.'); }); } });
      if (draf) items.push({ label: draf + ' hasil masih Draf — tinjau & finalkan', ikon: 'peringatan', fn: function () { location.hash = '#/rekap?status=Draf'; } });
      if (!items.length) items.push({ label: 'Tidak ada pemberitahuan baru', ikon: 'ok', fn: function () { } });
      UI.menu(btn, items);
    });
  }
  App.perbaruiAntrean = function () {
    W.Antrean.jumlah().then(function (n) { var d = document.getElementById('notifDot'); if (d) d.hidden = !(n || App._draf); });
  };

  /* ---------------------------- Palet pencarian ---------------------------- */
  function palet() {
    if (document.querySelector('.palet')) return;
    var el = document.createElement('div'); el.className = 'palet';
    el.innerHTML = '<div class="palet-k" role="dialog" aria-label="Pencarian"><div class="inp-ik">' + ik('cari') + '<input class="inp" placeholder="Cari ujian, siswa (nama/NIS), kelas, atau menu…" aria-label="Kata kunci"></div><div class="palet-hasil"></div></div>';
    document.body.appendChild(el);
    var inp = el.querySelector('input'), box = el.querySelector('.palet-hasil'), pilih = 0, hasil = [];
    function tutup() { el.remove(); }
    function cari() {
      var q = U.norm(inp.value); hasil = [];
      MENU.forEach(function (m) { if (m.k && (!m.admin || Sesi.admin()) && (!q || U.norm(m.l).indexOf(q) > -1)) hasil.push({ ik: m.i, j: m.l, s: 'Menu', h: '#/' + m.k }); });
      if (q.length >= 2 && App.D) {
        App.D.ujian.forEach(function (u) { if (U.norm(u.nama_ujian).indexOf(q) > -1) hasil.push({ ik: 'ujian', j: u.nama_ujian, s: 'Ujian • ' + App.namaKelas(u.id_kelas) + ' • ' + u.status, h: '#/rekap?ujian=' + u.id }); });
        App.D.kelas.forEach(function (k) { if (U.norm(k.nama_kelas).indexOf(q) > -1) hasil.push({ ik: 'sekolah', j: k.nama_kelas, s: 'Kelas • ' + App.siswaKelas(k.id).length + ' siswa', h: '#/master/siswa?kelas=' + k.id }); });
        App.siswa.forEach(function (s) { if (U.norm(s.nama_lengkap).indexOf(q) > -1 || s.nis.indexOf(q) > -1 || s.nisn.indexOf(q) > -1) hasil.push({ ik: 'pengguna', j: s.nama_lengkap, s: 'Siswa • ' + App.namaKelas(s.id_kelas) + ' • NISN ' + (s.nisn || s.nis), h: '#/rekap?q=' + encodeURIComponent(s.nisn || s.nis || s.nama_lengkap) }); });
      }
      hasil = hasil.slice(0, 30); pilih = 0; gambar();
    }
    function gambar() { box.innerHTML = hasil.length ? hasil.map(function (h, i) { return '<a href="' + h.h + '" class="' + (i === pilih ? 'pilih' : '') + '">' + ik(h.ik) + '<span><b>' + esc(h.j) + '</b><small>' + esc(h.s) + '</small></span></a>'; }).join('') : UI.kosong('cari', 'Tidak ditemukan', 'Coba kata kunci lain.'); }
    inp.oninput = U.debounce(cari, 80);
    inp.onkeydown = function (e) {
      if (e.key === 'ArrowDown') { pilih = Math.min(hasil.length - 1, pilih + 1); gambar(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { pilih = Math.max(0, pilih - 1); gambar(); e.preventDefault(); }
      else if (e.key === 'Enter' && hasil[pilih]) { location.hash = hasil[pilih].h; tutup(); }
      else if (e.key === 'Escape') tutup();
    };
    el.addEventListener('click', function (e) { if (e.target === el || e.target.closest('a')) setTimeout(tutup, 0); });
    cari(); inp.focus();
  }
  document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k' && Sesi.token) { e.preventDefault(); palet(); } });

  /* --------------------------------- Login --------------------------------- */
  function halLogin(pesan) {
    var p = Simpan.get('publik', {}) || {};
    API.hangatkan('pub');
    document.getElementById('app').innerHTML =
      '<div class="login-bg"><div class="login-k">' +
      '<div class="baris"><div class="logo-box" style="width:52px;height:52px;border-radius:14px;font-size:22px" data-merek-logo>S</div><div><div class="baris" style="gap:8px"><b style="font-size:20px" data-merek-nama>ScanEd</b><span class="pil">v1.0</span></div><div class="sub" data-merek-sub>Smart OMR</div></div></div>' +
      '<h1>Masuk ke Sistem</h1><p class="sub" style="margin:0 0 18px">Masukkan akun Guru atau Admin untuk memulai pemeriksaan lembar jawaban.</p>' +
      (!W.KONFIG_OK ? '<div class="banner warn mb">' + ik('peringatan') + '<div><b>Alamat server belum diatur.</b><br>Isi <code>GAS_URL</code> di <code>js/config.js</code> dengan URL /exec dari Apps Script.</div></div>' : '') +
      '<div class="banner bad mb" id="lgGalat" ' + (pesan ? '' : 'hidden') + '>' + ik('galat') + '<span>' + esc(pesan || '') + '</span></div>' +
      '<form id="fLogin" class="grid" style="gap:14px" novalidate>' +
      '<div class="fld"><label for="lgUser">Nama Pengguna (Username)</label><div class="inp-ik">' + ik('pengguna') + '<input class="inp" id="lgUser" autocomplete="username" autocapitalize="none" placeholder="Contoh: budi.santoso" required></div></div>' +
      '<div class="fld"><div class="baris antara"><label for="lgPass">Kata Sandi</label><span class="kecil mut tebal">MIN. 8 KARAKTER</span></div><div class="inp-ik">' + ik('kunci') + '<input class="inp" id="lgPass" type="password" autocomplete="current-password" required style="padding-right:48px"><button type="button" class="btn hantu ikon kecil btn-mata" id="lgMata" aria-label="Tampilkan sandi">' + ik('mata', 'sm') + '</button></div></div>' +
      '<label class="cek"><input type="checkbox" id="lgIngat" checked> Ingat sesi saya selama 8 jam di perangkat ini</label>' +
      '<button class="btn utama besar penuh" id="lgBtn" type="submit">Masuk Aplikasi ' + ik('kanan', 'sm') + '</button></form>' +
      '<div class="banner mt" style="background:var(--canvas)">' + ik('info') + '<span class="sub">Hak akses terbatas untuk pendidik dan staf terdaftar. Tidak ada pendaftaran mandiri — akun dibuat oleh Administrator sekolah. 5× salah sandi mengunci akun 10 menit.</span></div>' +
      '</div><div class="login-foot"><b data-sekolah>' + esc(p.sekolah_nama || '') + '</b> • ScanEd Smart OMR • Penilaian berbasis Google Apps Script</div></div>';
    App.perbaruiMerek(); W.Tema.terapkan(p);
    API.call('app.publik').then(function (r) {
      if (!r.success) return;
      Simpan.set('publik', r.data); W.Tema.terapkan(r.data); App.perbaruiMerek();
      var s = document.querySelector('[data-sekolah]'); if (s) s.textContent = r.data.sekolah_nama || '';
      if (r.data.siap === false) galat('Server belum dipasang. Jalankan setupAppEnvironment() di Apps Script.');
    });
    function galat(m) { var b = document.getElementById('lgGalat'); if (!b) return; b.hidden = !m; b.querySelector('span').textContent = m || ''; }
    document.getElementById('lgMata').onclick = function () { var i = document.getElementById('lgPass'); i.type = i.type === 'password' ? 'text' : 'password'; this.innerHTML = ik(i.type === 'password' ? 'mata' : 'mataTutup', 'sm'); };
    document.getElementById('fLogin').onsubmit = function (e) {
      e.preventDefault();
      var u = document.getElementById('lgUser').value.trim(), s = document.getElementById('lgPass').value, ingat = document.getElementById('lgIngat').checked;
      if (!u || !s) return galat('Isi nama pengguna dan kata sandi.');
      galat('');
      UI.sibuk(document.getElementById('lgBtn'), function () {
        return API.call('auth.login', { username: u, sandi: s }).then(function (r) {
          if (!r.success) return galat(r.message);
          Sesi.simpan(r.data.token, r.data.me, r.data.kedaluwarsa, ingat);
          masuk();
        });
      }, 'Memeriksa…');
    };
    setTimeout(function () { var i = document.getElementById('lgUser'); if (i) i.focus(); }, 50);
  }

  /** Paksa ganti sandi sementara (akun baru / reset). */
  function wajibGanti() {
    if (document.getElementById('fGantiWajib')) return;
    var m = UI.modal({ judul: 'Ganti kata sandi sementara', tanpaTutup: true,
      isi: '<p class="sub" style="margin-top:0">Demi keamanan, ganti kata sandi sementara sebelum memakai aplikasi.</p><form id="fGantiWajib" class="grid" style="gap:14px">' +
        '<div class="fld"><label>Kata sandi saat ini</label><input class="inp" type="password" id="gwLama" autocomplete="current-password"></div>' +
        '<div class="fld"><label>Kata sandi baru</label><input class="inp" type="password" id="gwBaru" autocomplete="new-password"><span class="bantu">Minimal 8 karakter, memuat huruf dan angka.</span></div>' +
        '<div class="fld"><label>Ulangi kata sandi baru</label><input class="inp" type="password" id="gwUlang" autocomplete="new-password"></div><div class="salah" id="gwGalat"></div></form>',
      kaki: '<button class="btn hantu" id="gwKeluar">Keluar</button><button class="btn utama" id="gwSimpan">Simpan & lanjutkan</button>' });
    m.$('#gwKeluar').onclick = function () { m.tutup(); keluar(); };
    m.$('#gwSimpan').onclick = function () {
      var lama = m.$('#gwLama').value, baru = m.$('#gwBaru').value, ul = m.$('#gwUlang').value, g = m.$('#gwGalat');
      if (baru !== ul) { g.textContent = 'Ulangan kata sandi tidak sama.'; return; }
      UI.sibuk(this, function () {
        return API.call('auth.gantiSandi', { lama: lama, baru: baru }).then(function (r) {
          if (!r.success) { g.textContent = r.message; return; }
          Sesi.simpan(r.data.token, r.data.me, Date.now() + 8 * 3600e3, !!localStorage.getItem('scaned:sesi'));
          m.tutup(); UI.toast('Kata sandi diperbarui. Selamat bekerja!');
        });
      });
    };
  }
  function keluar(pesan) {
    if (App.bersihkan) { try { App.bersihkan(); } catch (e) { } App.bersihkan = null; }
    if (Sesi.token) API.call('auth.logout', {});
    Sesi.hapus(); App.D = null;
    location.hash = '#/login';
    halLogin(pesan);
  }
  API.kaitan.sesiHabis = function () { if (Sesi.token) { Sesi.hapus(); App.D = null; location.hash = '#/login'; halLogin('Sesi berakhir. Silakan masuk lagi.'); } };
  API.kaitan.gantiSandi = wajibGanti;

  /* --------------------------------- Router --------------------------------- */
  function urai() {
    var h = (location.hash || '').replace(/^#\/?/, ''), q = {};
    var i = h.indexOf('?'); if (i > -1) { h.slice(i + 1).split('&').forEach(function (p) { var kv = p.split('='); if (kv[0]) q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); }); h = h.slice(0, i); }
    var bag = h.split('/').filter(Boolean);
    return { nama: bag[0] || 'dashboard', arg: bag.slice(1).join('/'), q: q };
  }
  App.render = function () {
    var r = urai();
    if (r.nama === 'v') return Hal._.verifikasi.render(document.getElementById('app'), r.arg, r.q);
    if (!Sesi.token) return halLogin();
    if (r.nama === 'keluar') return keluar();
    if (r.nama === 'login') { location.hash = '#/dashboard'; return; }
    if (!document.getElementById('konten')) shell();
    if (App.bersihkan) { try { App.bersihkan(); } catch (e) { } App.bersihkan = null; }
    var h = Hal._[r.nama] || Hal._.dashboard;
    if (h.admin && !Sesi.admin()) { location.hash = '#/dashboard'; return; }
    document.querySelectorAll('[data-nav]').forEach(function (a) { a.classList.toggle('aktif', a.dataset.nav === (h.nav || r.nama)); });
    document.getElementById('crumb').textContent = h.judul || '';
    document.body.classList.toggle('fokus', !!h.fokus);
    // Tiap render memakai wadah baru: callback async dari halaman sebelumnya menulis ke wadah lama
    // yang sudah terlepas (tidak tampil, tidak galat) — perpindahan menu tetap instan & aman.
    var wadah = document.getElementById('konten'), el = document.createElement('div');
    el.className = 'hal'; wadah.replaceChildren(el);
    if (App.ruteSkrg !== r.nama + '/' + r.arg) W.scrollTo(0, 0);
    App.ruteSkrg = r.nama + '/' + r.arg;
    try { h.render(el, r.arg, r.q); } catch (e) { console.error(e); el.innerHTML = UI.galat(e.message); }
    if (Sesi.me && Sesi.me.harusGanti) wajibGanti();
  };
  App.ke = function (h) { if (location.hash === h) App.render(); else location.hash = h; };

  function masuk() {
    var el = document.getElementById('app');
    if (!document.getElementById('konten')) { shell(); document.getElementById('konten').innerHTML = UI.kerangka(2); }
    App.muatBoot().then(function () {
      if (!location.hash || /login/.test(location.hash)) location.hash = '#/dashboard';
      else App.render();
      // Admin: catat alamat aplikasi untuk QR verifikasi laporan
      if (Sesi.admin() && App.D && !App.set('app_url') && /^https:/.test(location.origin)) API.call('pengaturan.simpan', { data: { app_url: location.origin + location.pathname } }).then(function (r) { if (r.success) App.D.pengaturan.app_url = location.origin + location.pathname; });
      W.Antrean.kirim();
      App.perbaruiAntrean();
      // muat di latar: data yang sering dibuka (1 batch)
      setTimeout(function () { if (!Sesi.token) return; API.baca('ujianlist', 'ujian.list', {}, { segar: 60000 }).catch(function () { }); API.baca('rekap', 'rekap', {}, { segar: 60000 }).then(function (d) { App._draf = d.rows.filter(function (r) { return r[6] !== 'Final'; }).length; App.perbaruiAntrean(); }).catch(function () { }); }, 1200);
    }).catch(function (e) { el.innerHTML = '<div class="login-bg">' + UI.galat(e.message, true) + '</div>'; var b = el.querySelector('[data-ulang]'); if (b) b.onclick = masuk; });
    if (Sesi.me && Sesi.me.harusGanti) wajibGanti();
  }

  W.addEventListener('hashchange', App.render);
  W.App = App; W.Hal = Hal;
  W.addEventListener('DOMContentLoaded', function () {
    if (location.hash.indexOf('#/v/') === 0) return App.render();
    if (Sesi.muat()) masuk(); else halLogin();
  });
})(window);
