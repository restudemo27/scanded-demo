/* =============================================================================
   ScanEd DEMO — lapisan demo di browser.
   - Semua panggilan ke "server" (URL /exec tiruan) dijawab oleh backend asli ScanEd
     yang berjalan di browser (demo/backend.js + demo/gas-runtime.js).
   - Data: localStorage (tabel) + IndexedDB (foto & PDF). Tidak ada yang dikirim ke luar.
   - Panel "Akun & data demo", label DEMO, foto LJK contoh, dan tombol reset.
   ============================================================================= */
(function (W) {
  'use strict';
  var VERSI = '1.0.0', KUNCI = 'scaned-demo:data:' + VERSI, IDB = 'scaned-demo-berkas', SANDI = 'demo1234';
  var AKUN = [
    { user: 'demo.admin', peran: 'Admin', nama: 'Admin Demo', ket: 'Semua menu: data master, akun guru, pengaturan, AI, impor' },
    { user: 'demo.guru', peran: 'Guru', nama: 'Budi Santoso, S.Pd.', ket: 'Matematika X-A & X-B — punya ujian siap discan' },
    { user: 'demo.guru2', peran: 'Guru', nama: 'Rina Kartika, S.Si.', ket: 'Fisika & Biologi XI-IPA 1' }
  ];
  var GAS = String((W.APP_CONFIG || {}).GAS_URL || '');
  var status = { lokal: true, idb: true, penuh: false };

  /* ------------------------------ IndexedDB berkas ------------------------------ */
  var dbJanji = null;
  function db() {
    if (dbJanji) return dbJanji;
    dbJanji = new Promise(function (res, rej) {
      try {
        var q = indexedDB.open(IDB, 1);
        q.onupgradeneeded = function () { q.result.createObjectStore('b'); };
        q.onsuccess = function () { res(q.result); }; q.onerror = function () { rej(q.error); };
      } catch (e) { rej(e); }
    });
    dbJanji.catch(function () { status.idb = false; });
    return dbJanji;
  }
  function idbPut(id, b) { db().then(function (d) { d.transaction('b', 'readwrite').objectStore('b').put(b, id); }).catch(function () { }); }
  function idbDel(id) { db().then(function (d) { d.transaction('b', 'readwrite').objectStore('b').delete(id); }).catch(function () { }); }
  function idbSemua() {
    return db().then(function (d) {
      return new Promise(function (res) {
        var out = {}, st = d.transaction('b').objectStore('b'), qk = st.getAllKeys(), qv = st.getAll();
        qv.onsuccess = function () { (qk.result || []).forEach(function (k, i) { out[k] = new Uint8Array(qv.result[i]); }); res(out); };
        qv.onerror = function () { res({}); };
      });
    }).catch(function () { return {}; });
  }

  /* ------------------------------ runtime & data ------------------------------ */
  var R = new W.GasRuntime({ simpanBerkas: idbPut, hapusBerkas: idbDel });
  function alamatApp() { return location.origin + location.pathname.replace(/index\.html$/, ''); }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { status.lokal = false; return null; } }
  var sedangReset = false;
  function simpanSekarang() {
    clearTimeout(simpanSekarang.t);
    if (sedangReset) return;
    try { localStorage.setItem(KUNCI, R.ekspor()); status.penuh = false; }
    catch (e) { status.lokal = false; if (/quota/i.test(e.name + e.message)) status.penuh = true; }
  }
  function jadwalSimpan() { clearTimeout(simpanSekarang.t); simpanSekarang.t = setTimeout(simpanSekarang, 250); }
  function isiBaru() { R.kosongkan(); R.jalankan('demoSeed_', [{ appUrl: alamatApp() }]); simpanSekarang(); }
  var siap = idbSemua().then(function (byt) {
    var json = lsGet(KUNCI);
    if (json) { try { R.impor(json, byt); return; } catch (e) { } }
    isiBaru();
  }).catch(function (e) { console.error('Demo:', e); isiBaru(); });
  W.addEventListener('pagehide', simpanSekarang);
  W.addEventListener('storage', function (e) { if (e.key === KUNCI && e.newValue) idbSemua().then(function (b) { R.impor(e.newValue, b); }); });

  /* ------------------------- pengganti server (/exec) ------------------------- */
  var asliFetch = W.fetch ? W.fetch.bind(W) : null;
  W.fetch = function (input, init) {
    var url = typeof input === 'string' ? input : (input && input.url) || '';
    if (!GAS || url.indexOf(GAS) !== 0) return asliFetch(input, init);
    init = init || {};
    return siap.then(function () { return tunda(30); }).then(function () {
      if (String(init.method || 'GET').toUpperCase() !== 'POST') {
        var q = {}; (url.split('?')[1] || '').split('&').forEach(function (p) { if (p) { var kv = p.split('='); q[decodeURIComponent(kv[0])] = decodeURIComponent(kv[1] || ''); } });
        return jawab(R.get(q));
      }
      var req = {}; try { req = JSON.parse(init.body || '{}'); } catch (e) { }
      return (req.action === 'ljk.ai' ? Foto.kenali(req.data) : Promise.resolve()).then(function () {
        var h;
        try { h = R.post(req.action, req.data, req.token); } catch (e) { h = { success: false, message: 'Demo: ' + e.message }; }
        simpanSekarang();   // langsung: tab lain (mis. halaman verifikasi QR) langsung melihat data terbaru
        return jawab(h);
      });
    });
  };
  function tunda(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function jawab(o) { return new Response(JSON.stringify(o), { status: 200, headers: { 'Content-Type': 'application/json' } }); }

  /* -------------------------------- foto LJK contoh -------------------------------- */
  var Foto = {
    kebenaran: {},
    /** Pita kode di pojok kiri atas foto contoh (bertahan setelah JPEG & diperkecil): identitas foto untuk AI tiruan. */
    PITA: { x: 24, y: 14, w: 22, h: 22, n: 20, W: 1100, H: 1500 },
    bit: function (k) { var b = [1, 0]; for (var i = 15; i >= 0; i--) b.push((k >> i) & 1); b.push(0, 1); return b; },
    jawabanSiswa: function (u, mampu) {
      var o = Number(u.jumlah_opsi) === 4 ? 'ABCD' : 'ABCDE', s = '';
      for (var i = 0; i < u.kunci.length; i++) {
        var r = Math.random(), k = u.kunci.charAt(i);
        s += r < 0.02 ? '-' : r < mampu ? k : o.replace(k, '').charAt(Math.floor(Math.random() * (o.length - 1)));
      }
      return s;
    },
    buat: function (u, s, jaw, sulit) {
      var cfg = W.App.cfgUjian(u), L = W.OMR.layout(cfg), P = Foto.PITA;
      var svg = W.OMR.svgLjk(cfg, { sekolah: W.App.set('sekolah_nama'), ujian: u.nama_ujian, mapel: W.App.namaMapel(u.id_mapel), kelas: W.App.namaKelas(u.id_kelas), tanggal: u.tanggal, kode: u.id, siswa: { nama: s.nama_lengkap, nis: s.nisn || s.nis } });
      var isi = jaw.split('').map(function (c, i) {
        var k = 'ABCDE'.indexOf(c); if (k < 0 || !L.soal[i]) return '';
        var b = L.soal[i].opsi[k], j = function () { return (Math.random() - 0.5) * 0.5; };
        return '<ellipse cx="' + (b.x + j()) + '" cy="' + (b.y + j()) + '" rx="' + (L.r * (0.86 + Math.random() * 0.1)) + '" ry="' + (L.r * (0.8 + Math.random() * 0.1)) + '" fill="#262626" opacity="' + (0.82 + Math.random() * 0.14) + '"/>';
      }).join('');
      svg = svg.replace('</svg>', isi + '</svg>').replace('width="210mm" height="297mm"', 'width="1000" height="1414"');
      return new Promise(function (res, rej) {
        var url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })), img = new Image();
        img.onload = function () {
          URL.revokeObjectURL(url);
          var c = document.createElement('canvas'); c.width = P.W; c.height = P.H;
          var x = c.getContext('2d'), g = x.createLinearGradient(0, 0, P.W, P.H);
          var meja = [['#5b6474', '#2f3642'], ['#7a5c43', '#4a3526'], ['#4f6b5e', '#2c3d35']][Math.floor(Math.random() * 3)];
          g.addColorStop(0, meja[0]); g.addColorStop(1, meja[1]); x.fillStyle = g; x.fillRect(0, 0, P.W, P.H);
          var tinggi = sulit ? 1560 : 1330 + Math.random() * 60, lebar = tinggi / 1.414, sudut = (Math.random() - 0.5) * (sulit ? 0.05 : 0.09);
          var cx = P.W / 2 + (Math.random() - 0.5) * 30 + (sulit ? 150 : 0), cy = 70 + tinggi / 2 + (Math.random() - 0.5) * 16 + (sulit ? 120 : 0);
          x.save(); x.translate(cx, cy); x.rotate(sudut);
          x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 28; x.shadowOffsetY = 10;
          x.drawImage(img, -lebar / 2, -tinggi / 2, lebar, tinggi); x.restore();
          var cahaya = x.createRadialGradient(P.W * (0.2 + Math.random() * 0.6), P.H * 0.2, 60, P.W / 2, P.H / 2, P.H * 0.9);
          cahaya.addColorStop(0, 'rgba(255,250,235,0.10)'); cahaya.addColorStop(1, sulit ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.16)');
          x.fillStyle = cahaya; x.fillRect(0, 0, P.W, P.H);
          var idx = Object.keys(Foto.kebenaran).length + 1 + Math.floor(Math.random() * 30000);
          Foto.kebenaran[idx] = { nis: s.nisn || s.nis, nama: s.nama_lengkap, jawaban: jaw };
          x.fillStyle = '#ffffff'; x.fillRect(P.x - 8, P.y - 6, P.n * P.w + 16, P.h + 12);
          Foto.bit(idx).forEach(function (b, i) { x.fillStyle = b ? '#111111' : '#ffffff'; x.fillRect(P.x + i * P.w, P.y, P.w, P.h); });
          c.toBlob(function (blob) { res(new File([blob], 'ljk-contoh-' + s.nama_lengkap.split(' ')[0].toLowerCase() + (sulit ? '-terpotong' : '') + '.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.86);
        };
        img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Gagal membuat foto contoh.')); };
        img.src = url;
      });
    },
    /** Dipanggil sebelum ljk.ai: baca pita kode dari foto; bila foto contoh, AI tiruan memakai jawaban sebenarnya. */
    kenali: function (data) {
      R.aiKebenaran = null;
      var src = String((data && data.gambar) || ''); if (!src) return Promise.resolve();
      if (src.indexOf('data:') !== 0) src = 'data:image/jpeg;base64,' + src;
      return new Promise(function (res) {
        var img = new Image();
        img.onload = function () {
          try {
            var P = Foto.PITA, c = document.createElement('canvas'), w = img.naturalWidth, h = img.naturalHeight; c.width = w; c.height = h;
            var x = c.getContext('2d'); x.drawImage(img, 0, 0);
            var bit = [];
            for (var i = 0; i < P.n; i++) {
              var px = Math.round((P.x + i * P.w + P.w / 2) / P.W * w), py = Math.round((P.y + P.h / 2) / P.H * h), d = x.getImageData(px - 1, py - 1, 3, 3).data, s = 0;
              for (var j = 0; j < d.length; j += 4) s += d[j] + d[j + 1] + d[j + 2];
              bit.push(s / 27 < 128 ? 1 : 0);
            }
            if (bit[0] === 1 && bit[1] === 0 && bit[18] === 0 && bit[19] === 1) {
              var k = 0; for (var b = 2; b < 18; b++) k = (k << 1) | bit[b];
              if (Foto.kebenaran[k]) R.aiKebenaran = Foto.kebenaran[k];
            }
          } catch (e) { }
          res();
        };
        img.onerror = function () { res(); };
        img.src = src;
      });
    },
    sudahAda: function (u) { return W.API.call('hasil.list', { id_ujian: u.id }).then(function (r) { var o = {}; ((r.data && r.data.hasil) || []).forEach(function (h) { o[h.id_siswa] = 1; }); return o; }); },
    pilihSiswa: function (u, n) {
      return Foto.sudahAda(u).then(function (ada) {
        var semua = W.App.siswaKelas(u.id_kelas), belum = semua.filter(function (s) { return !ada[s.id]; });
        var dari = (belum.length ? belum : semua).slice().sort(function () { return Math.random() - 0.5; });
        return dari.slice(0, n);
      });
    },
    masukkan: function (input, files) {
      var dt = new DataTransfer(); files.forEach(function (f) { dt.items.add(f); });
      input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true }));
    }
  };

  /* ----------------------------------- tampilan ----------------------------------- */
  var CSS = '.demo-pil{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:2px 8px;border-radius:999px;background:#FEF3C7;color:#92400E;font:700 11px/16px Inter,system-ui,sans-serif;letter-spacing:.04em;vertical-align:middle;white-space:nowrap}' +
    '.demo-fab{position:fixed;left:14px;bottom:14px;z-index:70;display:inline-flex;align-items:center;gap:8px;padding:10px 14px;border-radius:999px;border:0;background:#92400E;color:#fff;font:600 13.5px Inter,system-ui,sans-serif;box-shadow:0 8px 24px rgba(146,64,14,.35);cursor:pointer;min-height:44px}' +
    '.demo-fab:hover{background:#78350F}.demo-fab svg{width:18px;height:18px}' +
    '.demo-fab{left:calc(var(--side,248px) + 16px)}@media(max-width:1023px){.demo-fab{display:none}}body.fokus .demo-fab,body:not(:has(.side)) .demo-fab{display:none}' +
    '.demo-login .demo-reset{border:0;background:none;color:#92400E;font:600 12.5px Inter,system-ui,sans-serif;text-decoration:underline;cursor:pointer;padding:8px 0 2px}' +
    'button.demo-pil{border:0;cursor:pointer}button.demo-pil:hover{background:#FDE68A}' +
    '.demo-login{margin:0 0 18px;border:1.5px dashed #F59E0B;background:#FFFBEB;border-radius:14px;padding:14px 14px 10px}' +
    '.demo-login h3{margin:0 0 4px;font-size:14px;color:#92400E}.demo-login p{margin:0 0 10px;font-size:12.5px;color:#78350F}' +
    '.demo-akun{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:2px 10px;align-items:center;padding:8px 0;border-top:1px solid #FDE68A}' +
    '.demo-akun b{font-size:13.5px}.demo-akun small{grid-column:1;color:#78716C;font-size:12px;line-height:1.35}.demo-akun code{font-size:12px}' +
    '.demo-akun .btn{grid-row:1/3;grid-column:2}' +
    '.demo-tabel{width:100%;border-collapse:collapse;font-size:13.5px}.demo-tabel td,.demo-tabel th{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line,#e5e7eb);vertical-align:middle}' +
    '.demo-tabel th{font-size:11.5px;text-transform:uppercase;letter-spacing:.04em;color:var(--ink-2,#64748b)}' +
    '.demo-box{border:1.5px dashed #F59E0B;background:#FFFBEB;color:#78350F;border-radius:14px;padding:14px 16px;display:flex;flex-wrap:wrap;gap:10px 16px;align-items:center;justify-content:space-between;margin-bottom:16px}' +
    '.demo-box b{color:#92400E}.demo-box p{margin:2px 0 0;font-size:13px;max-width:62ch}';
  function pasangCss() { if (document.getElementById('demo-css')) return; var s = document.createElement('style'); s.id = 'demo-css'; s.textContent = CSS; document.head.appendChild(s); }
  function ik(n) { return W.UI && W.UI.ik ? W.UI.ik(n, 'sm') : ''; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function toast(m, j) { if (W.UI && W.UI.toast) W.UI.toast(m, j); }

  function masukSebagai(user) {
    var f = document.getElementById('fLogin');
    if (!f) { try { sessionStorage.setItem('demo:masuk', user); } catch (e) { } location.hash = '#/keluar'; return; }
    document.getElementById('lgUser').value = user; document.getElementById('lgPass').value = SANDI;
    if (f.requestSubmit) f.requestSubmit(); else document.getElementById('lgBtn').click();
  }
  function kartuLogin(el) {
    var box = document.createElement('div'); box.className = 'demo-login';
    box.innerHTML = '<h3>Mode demo — pilih akun contoh</h3><p>Semua akun memakai sandi <code>' + SANDI + '</code>. Data hanya tersimpan di browser ini dan tidak terhubung ke Google.</p>' +
      AKUN.map(function (a) { return '<div class="demo-akun"><b>' + esc(a.peran) + ' · <code>' + esc(a.user) + '</code></b><small>' + esc(a.ket) + '</small><button class="btn kecil utama" type="button" data-demo-masuk="' + a.user + '">Masuk</button></div>'; }).join('')
      + '<button type="button" class="demo-reset">Kembalikan data demo ke awal</button>';
    box.addEventListener('click', function (e) {
      var b = e.target.closest('[data-demo-masuk]'); if (b) masukSebagai(b.dataset.demoMasuk);
      if (e.target.closest('.demo-reset') && W.UI) W.UI.konfirmasi('Kembalikan semua data demo ke keadaan awal?', { ok: 'Reset data', bahaya: true }).then(function (y) { if (y) resetDemo(); });
    });
    var acuan = el.querySelector('#lgGalat') || el.querySelector('#fLogin');
    if (acuan) el.insertBefore(box, acuan); else el.appendChild(box);
    var nunggu = null; try { nunggu = sessionStorage.getItem('demo:masuk'); sessionStorage.removeItem('demo:masuk'); } catch (e) { }
    if (nunggu) setTimeout(function () { masukSebagai(nunggu); }, 60);
  }
  function panel() {
    if (!W.UI) return;
    var me = W.Sesi && W.Sesi.me, uk = R.ukuran();
    var m = W.UI.modal({
      judul: 'Akun & data demo', lebar: true,
      isi: '<p class="sub" style="margin-top:0">Ini <b>demo ScanEd</b>: backend aplikasi berjalan langsung di browser Anda. Tidak ada data yang dikirim ke Google atau server mana pun. Semua nama, NIS, dan nilai adalah contoh.</p>' +
        '<div class="tbl-wrap"><table class="demo-tabel"><thead><tr><th>Peran</th><th>Username</th><th>Sandi</th><th></th></tr></thead><tbody>' +
        AKUN.map(function (a) { var aktif = me && me.username === a.user; return '<tr><td><b>' + esc(a.peran) + '</b><br><small class="mut">' + esc(a.nama) + '</small></td><td><code>' + esc(a.user) + '</code></td><td><code>' + SANDI + '</code></td><td style="text-align:right">' + (aktif ? '<span class="pil ok">Sedang dipakai</span>' : '<button class="btn kecil" data-demo-masuk="' + a.user + '">Masuk</button>') + '</td></tr>'; }).join('') +
        '</tbody></table></div>' +
        '<div class="judul-k mt mb">Coba ini</div><ol class="sub" style="margin:0;padding-left:20px;display:grid;gap:6px">' +
        '<li><b>Scan Kamera</b> → tombol <b>Foto contoh</b> untuk memeriksa satu LJK tanpa kamera (kamera HP asli juga bisa dipakai).</li>' +
        '<li><b>Periksa Massal</b> → <b>Buat 6 foto contoh</b>. Satu foto sengaja terpotong sehingga dibaca oleh AI (disimulasikan).</li>' +
        '<li><b>Laporan</b> → terbitkan PDF resmi, lalu buka tautan verifikasi QR-nya.</li>' +
        '<li>Sebagai Admin: <b>Pengaturan Aplikasi → Impor &amp; Migrasi</b> dengan spreadsheet contoh.</li></ol>' +
        '<div class="banner info mt">' + ik('info') + '<span>Data demo: ' + Math.round(uk.data / 1024) + ' KB tabel, ' + uk.jumlahBerkas + ' berkas (' + Math.round(uk.berkas / 1024) + ' KB). ' +
        (status.lokal ? 'Tersimpan di browser ini; perangkat lain melihat data awal.' : 'Browser memblokir penyimpanan — data hilang saat halaman dimuat ulang.') + (status.penuh ? ' Penyimpanan browser penuh: reset data demo.' : '') + '</span></div>',
      kaki: '<button class="btn bahaya" id="demoReset">' + ik('segar') + 'Reset data demo</button><button class="btn utama" data-tutup>Tutup</button>'
    });
    m.el.addEventListener('click', function (e) { var b = e.target.closest('[data-demo-masuk]'); if (b) { m.tutup(); masukSebagai(b.dataset.demoMasuk); } });
    m.$('#demoReset').onclick = function () {
      W.UI.konfirmasi('Kembalikan semua data demo ke keadaan awal? Ujian, hasil scan, dan pengaturan yang Anda ubah akan hilang.', { ok: 'Reset data', bahaya: true }).then(function (y) { if (y) resetDemo(); });
    };
  }
  function resetDemo() {
    sedangReset = true;
    try { Object.keys(localStorage).forEach(function (k) { if (/^scaned/.test(k)) localStorage.removeItem(k); }); sessionStorage.clear(); } catch (e) { }
    var tunggu = [db().then(function (d) { return new Promise(function (r) { var t = d.transaction('b', 'readwrite'); t.objectStore('b').clear(); t.oncomplete = r; t.onerror = r; }); }).catch(function () { })];
    try { tunggu.push(new Promise(function (r) { var q = indexedDB.deleteDatabase('scaned'); q.onsuccess = q.onerror = q.onblocked = function () { r(); }; })); } catch (e) { }
    Promise.all(tunggu).then(function () { location.hash = ''; location.reload(); });
  }

  /* ------------------------ sisipan pada halaman aplikasi ------------------------ */
  function ujianDariRute(awalan) { var m = location.hash.match(new RegExp('^#/' + awalan + '/([^/?]+)')); return m && W.App && W.App.idx && W.App.idx.ujian ? W.App.idx.ujian[decodeURIComponent(m[1])] : null; }
  function sisipan() {
    if (!document.body) return;
    if (!document.querySelector('.demo-fab') && W.UI) {
      var fab = document.createElement('button'); fab.type = 'button'; fab.className = 'demo-fab'; fab.innerHTML = ik('info') + 'Demo · akun & data';
      fab.setAttribute('aria-label', 'Akun dan data demo'); fab.onclick = panel; document.body.appendChild(fab);
    }
    var lk = document.querySelector('.login-k');
    if (lk && !lk.querySelector('.demo-login')) { kartuLogin(lk); var nm = lk.querySelector('[data-merek-nama]'); if (nm && !lk.querySelector('.demo-pil')) nm.insertAdjacentHTML('afterend', '<span class="demo-pil">DEMO</span>'); }
    var cr = document.getElementById('crumb');
    if (cr && cr.parentNode && !cr.parentNode.querySelector('.demo-pil')) { cr.insertAdjacentHTML('afterend', '<button type="button" class="demo-pil" title="Akun & data demo">DEMO</button>'); cr.parentNode.querySelector('.demo-pil').onclick = panel; }
    var sf = document.getElementById('sFile'), u;
    if (sf && !document.getElementById('demoFoto') && (u = ujianDariRute('scan'))) {
      var lbl = sf.closest('label');
      lbl.insertAdjacentHTML('afterend', '<button class="btn gelap" id="demoFoto" type="button" style="background:#92400E;border:0;color:#fff">' + ik('foto') + 'Foto contoh</button>');
      document.getElementById('demoFoto').onclick = function () {
        var b = this; b.disabled = true;
        Foto.pilihSiswa(u, 1).then(function (s) { return Foto.buat(u, s[0], Foto.jawabanSiswa(u, 0.6 + Math.random() * 0.35), false); })
          .then(function (f) { Foto.masukkan(sf, [f]); }, function (e) { toast(e.message, 'bad'); }).then(function () { b.disabled = false; });
      };
    }
    var mf = document.getElementById('mFile');
    if (mf && !document.getElementById('demoMassal') && (u = ujianDariRute('massal'))) {
      var drop = document.getElementById('mDrop').parentNode;
      drop.insertAdjacentHTML('beforebegin', '<div class="demo-box" id="demoMassal"><div><b>Mode demo: buat foto LJK contoh</b><p>Membuat 6 foto LJK yang sudah diisi siswa kelas ini. Satu foto sengaja terpotong agar tidak terbaca lokal dan dibaca oleh AI (disimulasikan di demo).</p></div><button class="btn utama" type="button" id="demoMassalBtn" style="background:#92400E;border-color:#92400E">' + ik('foto') + 'Buat 6 foto contoh</button></div>');
      document.getElementById('demoMassalBtn').onclick = function () {
        var b = this; b.disabled = true; b.lastChild.textContent = 'Membuat foto…';
        Foto.pilihSiswa(u, 6).then(function (ss) {
          return ss.reduce(function (p, s, i) { return p.then(function (arr) { return Foto.buat(u, s, Foto.jawabanSiswa(u, 0.55 + Math.random() * 0.4), i === 3).then(function (f) { arr.push(f); return arr; }); }); }, Promise.resolve([]));
        }).then(function (files) { Foto.masukkan(mf, files); }, function (e) { toast(e.message, 'bad'); })
          .then(function () { b.disabled = false; b.lastChild.textContent = 'Buat 6 foto contoh'; });
      };
    }
    var ai = document.getElementById('aiPanel');
    if (ai && !document.getElementById('demoAi')) ai.insertAdjacentHTML('beforebegin', '<div class="demo-box" id="demoAi"><div><b>Mode demo: AI disimulasikan</b><p>Google Gemini sudah terpasang dengan kunci tiruan. Tombol Uji dan pembacaan foto bekerja tanpa internet. Kunci API asli tidak disimpan di demo.</p></div></div>');
    var mu = document.getElementById('mUrl');
    if (mu && !document.getElementById('demoImpor')) {
      mu.closest('.fld').insertAdjacentHTML('afterend', '<div class="demo-box" id="demoImpor" style="margin:12px 0 0"><div><b>Coba dengan spreadsheet contoh</b><p>Berisi 12 siswa kelas XII-IPS 1 dan 2 guru. Tekan Pindai dulu untuk melihat hasilnya tanpa menulis apa pun.</p></div><button class="btn" type="button" id="demoImporBtn">Pakai spreadsheet contoh</button></div>');
      document.getElementById('demoImporBtn').onclick = function () { mu.value = R.prop('DEMO_SUMBER_IMPOR') || ''; mu.dispatchEvent(new Event('input')); toast('ID spreadsheet contoh dipasang. Tekan Pindai (Dry-run).'); };
    }
  }
  var antre = false;
  function amati() { if (antre) return; antre = true; requestAnimationFrame(function () { antre = false; try { sisipan(); } catch (e) { console.error('Demo:', e); } }); }
  document.addEventListener('DOMContentLoaded', function () {
    pasangCss(); sisipan();
    new MutationObserver(amati).observe(document.body, { childList: true, subtree: true });
  });
  // tautan ke Google Drive/Docs/Sheets tidak ada di demo
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href]');
    if (a && /(docs|drive)\.google\.com|script\.google\.com/.test(a.href)) { e.preventDefault(); toast('Di demo tidak ada Google Drive/Docs/Sheets — semua data tersimpan di browser ini.', 'warn'); }
  }, true);

  W.Demo = { runtime: R, siap: siap, reset: resetDemo, panel: panel, foto: Foto, akun: AKUN, sandi: SANDI };
})(window);
