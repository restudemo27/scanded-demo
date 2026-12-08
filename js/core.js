/* =====================================================================
   core.js — Inti frontend ScanEd
   API (fetch POST text/plain → GAS), dedupe & batch otomatis, cache lokal SWR,
   sesi, antrean offline (IndexedDB), pemanasan server, pengukur kinerja, utilitas.
   ===================================================================== */
(function (W) {
  'use strict';
  var CFG = W.APP_CONFIG || {};
  var GAS_URL = String(CFG.GAS_URL || '').trim();
  var KONFIG_OK = /^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(GAS_URL) && !/GANTI|XXXX/.test(GAS_URL);

  /* ------------------------------ Utilitas ------------------------------ */
  var BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BULAN_P = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var U = {
    esc: function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); },
    angka: function (n, d) { if (n === null || n === undefined || n === '' || isNaN(n)) return '–'; return Number(n).toLocaleString('id-ID', { maximumFractionDigits: d === undefined ? 1 : d }); },
    tgl: function (iso, panjang) { if (!iso) return '–'; var d = new Date(String(iso).length === 10 ? iso + 'T00:00:00' : iso); if (isNaN(d)) return String(iso); return d.getDate() + ' ' + (panjang ? BULAN_P : BULAN)[d.getMonth()] + ' ' + d.getFullYear(); },
    jam: function (iso) { var d = new Date(iso); return isNaN(d) ? '' : ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); },
    waktu: function (iso) {
      if (!iso) return '–'; var d = new Date(iso); if (isNaN(d)) return String(iso);
      var h = new Date(); h.setHours(0, 0, 0, 0); var k = new Date(h.getTime() - 864e5);
      return (d >= h ? 'Hari ini' : d >= k ? 'Kemarin' : U.tgl(iso)) + ', ' + U.jam(iso) + ' WIB';
    },
    relatif: function (iso) {
      var s = (Date.now() - new Date(iso).getTime()) / 1000; if (isNaN(s)) return '';
      if (s < 60) return 'baru saja'; if (s < 3600) return Math.floor(s / 60) + ' menit lalu'; if (s < 86400) return Math.floor(s / 3600) + ' jam lalu';
      return U.waktu(iso);
    },
    ukuran: function (b) { b = Number(b) || 0; return b > 1073741824 ? U.angka(b / 1073741824, 1) + ' GB' : b > 1048576 ? U.angka(b / 1048576, 0) + ' MB' : U.angka(b / 1024, 0) + ' KB'; },
    hariIni: function () { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); },
    norm: function (s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); },
    debounce: function (fn, ms) { var t; return function () { var a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms); }; },
    tunggu: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
    pita: function (n) { return n >= 85 ? 'g-sb' : n >= 75 ? 'g-b' : n >= 60 ? 'g-c' : 'g-r'; },
    pitaNama: function (n) { return n >= 85 ? 'Sangat Baik' : n >= 75 ? 'Baik' : n >= 60 ? 'Cukup' : 'Perlu Remedial'; },
    inisial: function (n) { return String(n || '?').replace(/[,.].*$/, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (x) { return x[0]; }).join('').toUpperCase() || '?'; },
    acakId: function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  };

  /* --------------------------- Penyimpanan lokal --------------------------- */
  var P = 'scaned:';
  var Simpan = {
    get: function (k, def) { try { var v = localStorage.getItem(P + k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
    set: function (k, v) {
      try { localStorage.setItem(P + k, JSON.stringify(v)); }
      catch (e) { Simpan.bersih(); try { localStorage.setItem(P + k, JSON.stringify(v)); } catch (x) { } }
    },
    del: function (k) { try { localStorage.removeItem(P + k); } catch (e) { } },
    bersih: function (awal) { try { Object.keys(localStorage).forEach(function (k) { if (k.indexOf(P + (awal || 'c:')) === 0) localStorage.removeItem(k); }); } catch (e) { } }
  };

  /* --------------------------------- Sesi --------------------------------- */
  var Sesi = {
    token: null, me: null, x: 0,
    muat: function () {
      var s = null;
      try { s = JSON.parse(localStorage.getItem(P + 'sesi') || sessionStorage.getItem(P + 'sesi') || 'null'); } catch (e) { }
      if (s && s.x > Date.now()) { this.token = s.token; this.me = s.me; this.x = s.x; return true; }
      return false;
    },
    simpan: function (token, me, x, ingat) {
      this.token = token; this.me = me; this.x = x || (Date.now() + 8 * 3600e3);
      var v = JSON.stringify({ token: token, me: me, x: this.x });
      try { (ingat === false ? sessionStorage : localStorage).setItem(P + 'sesi', v); (ingat === false ? localStorage : sessionStorage).removeItem(P + 'sesi'); } catch (e) { }
    },
    perbaruiMe: function (me) { this.me = me; var ingat = !!localStorage.getItem(P + 'sesi'); this.simpan(this.token, me, this.x, ingat); },
    hapus: function () { this.token = null; this.me = null; try { localStorage.removeItem(P + 'sesi'); sessionStorage.removeItem(P + 'sesi'); } catch (e) { } Simpan.bersih('c:'); },
    admin: function () { return !!(this.me && this.me.peran === 'ADMIN'); }
  };

  /* ------------------------------ Pengukur ------------------------------ */
  var Perf = {
    log: [],
    catat: function (aksi, total, server, cache) { this.log.push({ aksi: aksi, total: Math.round(total), server: server || 0, net: Math.round(total - (server || 0)), cache: cache ? '✓' : '' }); if (this.log.length > 200) this.log.shift(); },
    table: function () { console.table(this.log.slice(-40)); },
    summary: function () { var m = {}; this.log.forEach(function (l) { var x = m[l.aksi] = m[l.aksi] || { n: 0, total: 0, server: 0 }; x.n++; x.total += l.total; x.server += l.server; }); Object.keys(m).forEach(function (k) { m[k].rata = Math.round(m[k].total / m[k].n); m[k].rataServer = Math.round(m[k].server / m[k].n); delete m[k].total; delete m[k].server; }); console.table(m); }
  };

  /* --------------------------------- API --------------------------------- */
  var BACA = /^(boot|dashboard|ujian\.list|hasil\.list|rekap|riwayat|laporan\.list|de\.template\.list|sistem\.status|ai\.list|ai\.katalog)$/;
  var epoch = 0, inflight = {}, kaitan = { sesiHabis: null, gantiSandi: null };
  function kirim(action, data, opsi) {
    opsi = opsi || {};
    if (!KONFIG_OK) return Promise.resolve({ success: false, message: 'Alamat server belum diatur. Isi GAS_URL di js/config.js dengan URL /exec dari Apps Script.', code: 'KONFIG' });
    var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null, t0 = performance.now();
    var to = setTimeout(function () { if (ctrl) ctrl.abort(); }, opsi.timeout || 45000);
    return fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: action, token: Sesi.token, data: data || {} }), signal: ctrl ? ctrl.signal : undefined, redirect: 'follow' })
      .then(function (res) { return res.json(); })
      .then(function (j) {
        Perf.catat(action, performance.now() - t0, j.ms, j.cached);
        if (j.code === 'AUTH' && action !== 'auth.login' && kaitan.sesiHabis) kaitan.sesiHabis();
        if (j.code === 'GANTI_SANDI' && kaitan.gantiSandi) kaitan.gantiSandi();
        return j;
      })
      .catch(function (e) {
        return { success: false, code: 'JARINGAN', message: e && e.name === 'AbortError' ? 'Server terlalu lama merespons. Periksa koneksi lalu coba lagi.' : 'Tidak bisa terhubung ke server. Periksa koneksi internet.' };
      })
      .finally(function () { clearTimeout(to); });
  }
  /** Panggil satu aksi. Aksi baca identik yang sedang berjalan ikut menumpang (dedupe). */
  function call(action, data, opsi) {
    if (!BACA.test(action)) { epoch++; return kirim(action, data, opsi); }
    var k = epoch + '|' + action + '|' + JSON.stringify(data || {});
    if (inflight[k]) return inflight[k];
    var p = kirim(action, data, opsi);
    inflight[k] = p;
    p.then(function () { delete inflight[k]; }, function () { delete inflight[k]; });
    return p;
  }
  /** Penggabung batch: beberapa aksi baca di tik yang sama → 1 eksekusi server. */
  var antre = null;
  function q(action, data) {
    if (!BACA.test(action)) return call(action, data);
    return new Promise(function (res) {
      if (!antre) { antre = []; setTimeout(flush, 0); }
      antre.push({ action: action, data: data || {}, res: res });
    });
  }
  function flush() {
    var list = antre; antre = null;
    var unik = [], peta = {};
    list.forEach(function (it) { var k = it.action + '|' + JSON.stringify(it.data); if (!peta[k]) { peta[k] = []; unik.push(it); } peta[k].push(it.res); });
    for (var i = 0; i < unik.length; i += 10) (function (bagian) {
      if (bagian.length === 1) { var it = bagian[0]; call(it.action, it.data).then(function (r) { peta[it.action + '|' + JSON.stringify(it.data)].forEach(function (f) { f(r); }); }); return; }
      call('batch', { calls: bagian.map(function (x) { return { action: x.action, data: x.data }; }) }, { timeout: 60000 }).then(function (r) {
        bagian.forEach(function (x, j) {
          var hasil = r.success ? r.data[j] : r;
          peta[x.action + '|' + JSON.stringify(x.data)].forEach(function (f) { f(hasil); });
        });
      });
    })(unik.slice(i, i + 10));
  }
  /**
   * Baca dengan cache lokal (stale-while-revalidate).
   * opsi: { segar: ms (umur cache yang dianggap segar), render(data, dariCache), paksa }
   */
  function baca(kunci, action, data, opsi) {
    opsi = opsi || {};
    var key = 'c:' + (Sesi.me ? Sesi.me.id : '-') + ':' + kunci, c = Simpan.get(key);
    if (c && opsi.render) { try { opsi.render(c.d, true); } catch (e) { console.error(e); } }
    if (c && !opsi.paksa && Date.now() - c.t < (opsi.segar === undefined ? 30000 : opsi.segar)) return Promise.resolve(c.d);
    return q(action, data).then(function (r) {
      if (r.success) {
        var baru = JSON.stringify(r.data);
        Simpan.set(key, { t: Date.now(), d: r.data });
        if (opsi.render && (!c || JSON.stringify(c.d) !== baru)) opsi.render(r.data, false);
        return r.data;
      }
      if (c) { if (r.code === 'JARINGAN' && W.UI) W.UI.toast('Menampilkan data tersimpan (offline).', 'warn'); return c.d; }
      var e = new Error(r.message); e.respons = r; throw e;
    });
  }
  function lupakan(awal) { Simpan.bersih('c:' + (Sesi.me ? Sesi.me.id : '-') + ':' + (awal || '')); }

  /* ------------------------- Pemanasan server ------------------------- */
  function hangatkan(lingkup) {
    if (!KONFIG_OK) return;
    try {
      var k = P + 'warm_' + lingkup, t = Number(sessionStorage.getItem(k) || 0);
      if (Date.now() - t < 240000) return;
      sessionStorage.setItem(k, String(Date.now()));
      fetch(GAS_URL + '?w=' + lingkup, { mode: 'no-cors' }).catch(function () { });
    } catch (e) { }
  }

  /* ---------------------- Antrean offline (IndexedDB) ---------------------- */
  var Antrean = {
    db: null,
    buka: function () {
      var s = this;
      if (s.db) return Promise.resolve(s.db);
      return new Promise(function (res, rej) {
        if (!W.indexedDB) return rej(new Error('IndexedDB tidak tersedia'));
        var r = indexedDB.open('scaned', 1);
        r.onupgradeneeded = function () { r.result.createObjectStore('antrean', { keyPath: 'kid' }); };
        r.onsuccess = function () { s.db = r.result; res(s.db); };
        r.onerror = function () { rej(r.error); };
      });
    },
    _tx: function (mode, fn) { return this.buka().then(function (db) { return new Promise(function (res, rej) { var t = db.transaction('antrean', mode), st = t.objectStore('antrean'), out = fn(st); t.oncomplete = function () { res(out && out.result !== undefined ? out.result : out); }; t.onerror = function () { rej(t.error); }; }); }); },
    tambah: function (item) { item.kid = item.kid || U.acakId(); item.ditambah = Date.now(); return this._tx('readwrite', function (s) { s.put(item); }); },
    semua: function () { return this._tx('readonly', function (s) { return s.getAll(); }); },
    hapus: function (kid) { return this._tx('readwrite', function (s) { s.delete(kid); }); },
    jumlah: function () { return this.semua().then(function (a) { return a.length; }).catch(function () { return 0; }); },
    sedang: false,
    /** Kirim ulang semua hasil yang tertunda (dipanggil saat online / setelah simpan). */
    kirim: function () {
      var s = this;
      if (s.sedang || !Sesi.token) return Promise.resolve(0);
      s.sedang = true;
      return s.semua().then(function (list) {
        var n = 0;
        return list.reduce(function (p, it) {
          return p.then(function () {
            var data = Object.assign({}, it); delete data.kid; delete data.ditambah;
            return call('hasil.simpan', data).then(function (r) {
              if (r.success || (r.code !== 'JARINGAN' && r.code !== 'AUTH')) { n++; if (!r.success && W.UI) W.UI.toast('Hasil tertunda gagal disimpan: ' + r.message, 'bad'); return s.hapus(it.kid); }
              throw new Error('offline');
            });
          });
        }, Promise.resolve()).then(function () { return n; }, function () { return n; });
      }).catch(function () { return 0; }).finally(function () {
        s.sedang = false;
        if (W.App && W.App.perbaruiAntrean) W.App.perbaruiAntrean();
      });
    }
  };
  W.addEventListener('online', function () { Antrean.kirim(); });

  /* ------------------------------- Tema ------------------------------- */
  function hexKeRgb(h) { h = String(h || '').replace('#', ''); if (h.length !== 6) return null; return [0, 2, 4].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  function campur(h, ke, p) { var a = hexKeRgb(h), b = hexKeRgb(ke); if (!a || !b) return h; return '#' + a.map(function (v, i) { return ('0' + Math.round(v + (b[i] - v) * p).toString(16)).slice(-2); }).join(''); }
  function terapkanTema(p) {
    if (!p) return;
    var r = document.documentElement.style, w = /^#[0-9a-f]{6}$/i;
    if (w.test(p.warna_primer || '')) { r.setProperty('--primary', p.warna_primer); r.setProperty('--primary-hover', campur(p.warna_primer, '#000000', 0.16)); r.setProperty('--primary-soft', campur(p.warna_primer, '#FFFFFF', 0.9)); r.setProperty('--kpi-blue', 'linear-gradient(135deg,' + campur(p.warna_primer, '#000000', 0.15) + ',' + p.warna_primer + ')'); }
    if (w.test(p.warna_aksen || '')) { r.setProperty('--accent', p.warna_aksen); r.setProperty('--accent-soft', campur(p.warna_aksen, '#FFFFFF', 0.9)); }
    if (p.nama_aplikasi) document.title = p.nama_aplikasi + ' — ' + (p.subjudul || 'Smart OMR');
  }

  W.KONFIG_OK = KONFIG_OK; W.GAS_URL = GAS_URL;
  W.U = U; W.Simpan = Simpan; W.Sesi = Sesi; W.Perf = Perf; W.Antrean = Antrean;
  W.API = { call: call, q: q, baca: baca, lupakan: lupakan, hangatkan: hangatkan, kaitan: kaitan };
  W.Tema = { terapkan: terapkanTema, campur: campur };
})(window);
