/* ScanEd DEMO — backend asli ScanEd v1.0.0 (Google Apps Script) yang dijalankan di browser.
 * Berkas ini dirakit otomatis dari backend/*.gs + override demo. Tidak berisi rahasia.
 * QrLib: QR Code generator (c) Kazuhiko Arase, lisensi MIT. */
window.DEMO_BACKEND = function (SpreadsheetApp, DriveApp, DocumentApp, CacheService, PropertiesService, LockService, Utilities, ContentService, ScriptApp, UrlFetchApp, Session, MimeType, Logger, console) {
/* ======================= Kode.gs ======================= */
/**
 * ============================================================================
 *  ScanEd — Smart OMR  |  Backend REST API (Google Apps Script)
 *  Frontend: GitHub Pages (fetch POST text/plain → /exec). Tanpa HtmlService.
 *  Berkas proyek: Kode.gs, Inti.gs, Auth.gs, Master.gs, Ujian.gs, AI.gs,
 *                 Dokumen.gs, Impor.gs, Setup.gs, QrLib.gs, appsscript.json
 *  Pertama kali: jalankan setupAppEnvironment() SEKALI (aman diulang).
 * ============================================================================
 */
var APP = { NAMA: 'ScanEd', VERSI: '1.0.0', TZ: 'Asia/Jakarta', SESI_JAM: 8 };

/** Skema database. Kolom pertama = kunci. 'angka' = kolom yang dibaca sebagai bilangan. */
var SKEMA = {
  Pengguna: { awalan: 'USR-', digit: 4, kolom: ['id', 'nama', 'username', 'peran', 'nip', 'email', 'hash_sandi', 'salt', 'status', 'harus_ganti', 'login_terakhir', 'dibuat_pada', 'diperbarui'] },
  Kelas: { awalan: 'KLS-', digit: 4, kolom: ['id', 'nama_kelas', 'tingkat', 'tahun_ajaran', 'status', 'diperbarui'] },
  Siswa: { awalan: 'SIS-', digit: 5, kolom: ['id', 'nama_lengkap', 'nis', 'nisn', 'id_kelas', 'jk', 'status', 'diperbarui'] },
  Mapel: { awalan: 'MPL-', digit: 3, kolom: ['id', 'nama_mapel', 'kode', 'status', 'diperbarui'] },
  Penugasan: { awalan: 'PNG-', digit: 4, kolom: ['id', 'id_guru', 'id_mapel', 'id_kelas', 'tahun_ajaran', 'diperbarui'] },
  JenisUjian: { awalan: 'JNS-', digit: 3, kolom: ['id', 'nama', 'status', 'diperbarui'] },
  TemplateLJK: { awalan: 'TPL-', digit: 3, angka: ['jumlah_soal', 'jumlah_opsi', 'digit_nis', 'kolom_jawaban'], kolom: ['id', 'nama', 'jumlah_soal', 'jumlah_opsi', 'pakai_nis', 'digit_nis', 'kolom_jawaban', 'status', 'dibuat_oleh', 'dibuat_pada', 'diperbarui'] },
  Ujian: { awalan: 'UJN-', digit: 4, angka: ['jumlah_soal', 'jumlah_opsi', 'digit_nis', 'kolom_jawaban', 'kkm'],
    kolom: ['id', 'nama_ujian', 'id_mapel', 'id_kelas', 'id_guru', 'tanggal', 'id_jenis', 'id_template', 'jumlah_soal', 'jumlah_opsi', 'pakai_nis', 'digit_nis', 'kolom_jawaban', 'kkm', 'kunci', 'bobot', 'status', 'tahun_ajaran', 'semester', 'dibuat_pada', 'diperbarui'] },
  HasilScan: { awalan: 'HSL-', digit: 6, angka: ['jml_benar', 'jml_salah', 'jml_kosong', 'nilai', 'jml_koreksi_manual', 'keyakinan'],
    kolom: ['id', 'id_ujian', 'id_siswa', 'jawaban_terdeteksi', 'jawaban_final', 'jml_benar', 'jml_salah', 'jml_kosong', 'nilai', 'status', 'id_file_foto', 'jml_koreksi_manual', 'sumber', 'keyakinan', 'nis_terbaca', 'waktu_scan', 'id_guru', 'diperbarui'] },
  RiwayatAktivitas: { awalan: 'LOG-', kolom: ['waktu', 'id_user', 'nama_user', 'aksi', 'objek', 'id_objek', 'detail'] },
  Pengaturan: { awalan: '', kolom: ['kunci', 'nilai', 'diperbarui'] },
  Pengaturan_AI: { awalan: 'AI-', digit: 3, angka: ['Urutan_Prioritas', 'Pemakaian_Hari_Ini', 'Total_Berhasil', 'Total_Gagal', 'Rata_ms'],
    kolom: ['ID_AI', 'Penyedia', 'Model', 'Urutan_Prioritas', 'Status_Aktif', 'Pemakaian_Hari_Ini', 'Batas_Harian_Catatan', 'Jenis_API', 'Endpoint', 'Tanggal_Pemakaian', 'Total_Berhasil', 'Total_Gagal', 'Rata_ms', 'Terakhir_Error', 'Diperbarui'] },
  DE_Template: { awalan: 'DET-', digit: 3, angka: ['versi'], kolom: ['id', 'kode', 'nama', 'engine', 'file_id', 'bidang', 'versi', 'aktif', 'diperbarui'] },
  DE_Dokumen: { awalan: 'DOK-', digit: 5, kolom: ['id', 'kode_template', 'judul', 'nomor', 'status', 'ringkasan', 'penandatangan', 'kode_verifikasi', 'hash_pdf', 'berkas', 'id_ujian', 'oleh', 'terbit', 'catatan'] }
};

/** Nilai bawaan pengaturan (Kelas C — boleh tampil di frontend). */
var PENGATURAN_AWAL = {
  nama_aplikasi: 'ScanEd', subjudul: 'Smart OMR', logo: '', warna_primer: '#2563EB', warna_aksen: '#7C3AED',
  sekolah_nama: 'Nama Sekolah', sekolah_alamat: 'Alamat sekolah', sekolah_kota: 'Kota',
  kepsek_nama: '', kepsek_nip: '', tahun_ajaran: '2026/2027', semester: 'Ganjil', kkm_bawaan: '75',
  foto_resolusi: '1400', foto_kualitas: '0.72', foto_retensi_bulan: '0', foto_simpan: 'Y',
  app_url: '', massal_mode: 'otomatis', massal_paralel: '3'
};
/** Pengaturan yang boleh dibaca tanpa login (halaman masuk). */
var PENGATURAN_PUBLIK = ['nama_aplikasi', 'subjudul', 'logo', 'warna_primer', 'warna_aksen', 'sekolah_nama'];

/* ================================ RUTE ================================ */
var A_ = ['ADMIN'], AG_ = ['ADMIN', 'GURU'];
function rute_() {
  return {
    'ping': { pub: true, fn: function () { return ok_({ v: APP.VERSI, t: nowIso_() }); } },
    'app.publik': { pub: true, fn: apiAppPublik_ },
    'auth.login': { pub: true, fn: apiLogin_ },
    'verifikasi.cek': { pub: true, fn: apiVerifikasi_ },
    'auth.me': { roles: AG_, fn: function (ctx) { return ok_(ctx.me); } },
    'auth.logout': { roles: AG_, fn: apiLogout_ },
    'auth.gantiSandi': { roles: AG_, fn: apiGantiSandi_, tulis: true },
    'akun.profil': { roles: AG_, fn: apiProfil_, tulis: true },
    'boot': { roles: AG_, fn: apiBoot_, baca: true },
    'dashboard': { roles: AG_, fn: apiDashboard_, baca: true },
    'ujian.list': { roles: AG_, fn: apiUjianList_, baca: true },
    'ujian.simpan': { roles: AG_, fn: apiUjianSimpan_, tulis: true },
    'ujian.status': { roles: AG_, fn: apiUjianStatus_, tulis: true },
    'ujian.hapus': { roles: AG_, fn: apiUjianHapus_, tulis: true },
    'template.simpan': { roles: AG_, fn: apiTemplateSimpan_, tulis: true },
    'template.hapus': { roles: AG_, fn: apiTemplateHapus_, tulis: true },
    'hasil.list': { roles: AG_, fn: apiHasilList_, baca: true },
    'hasil.simpan': { roles: AG_, fn: apiHasilSimpan_, tulis: true },
    'hasil.simpanBanyak': { roles: AG_, fn: apiHasilSimpanBanyak_, tulis: true },
    'hasil.koreksi': { roles: AG_, fn: apiHasilKoreksi_, tulis: true },
    'hasil.finalkan': { roles: AG_, fn: apiHasilFinalkan_, tulis: true },
    'hasil.hapus': { roles: AG_, fn: apiHasilHapus_, tulis: true },
    'hasil.foto': { roles: AG_, fn: apiHasilFoto_ },
    'rekap': { roles: AG_, fn: apiRekap_, baca: true },
    'riwayat': { roles: AG_, fn: apiRiwayat_, baca: true },
    'ljk.ai': { roles: AG_, fn: apiLjkAi_ },
    'laporan.buat': { roles: AG_, fn: apiLaporanBuat_, tulis: true },
    'laporan.list': { roles: AG_, fn: apiLaporanList_, baca: true },
    'laporan.unduh': { roles: AG_, fn: apiLaporanUnduh_ },
    'laporan.tarik': { roles: A_, fn: apiLaporanTarik_, tulis: true },
    'de.template.list': { roles: A_, fn: apiDeTemplateList_, baca: true },
    'de.template.pindai': { roles: A_, fn: apiDeTemplatePindai_, tulis: true },
    'de.template.ganti': { roles: A_, fn: apiDeTemplateGanti_, tulis: true },
    'de.template.reset': { roles: A_, fn: apiDeTemplateReset_, tulis: true },
    'master.simpan': { roles: A_, fn: apiMasterSimpan_, tulis: true },
    'master.status': { roles: A_, fn: apiMasterStatus_, tulis: true },
    'master.hapus': { roles: A_, fn: apiMasterHapus_, tulis: true },
    'master.impor': { roles: A_, fn: apiMasterImpor_, tulis: true },
    'guru.simpan': { roles: A_, fn: apiGuruSimpan_, tulis: true },
    'guru.resetSandi': { roles: A_, fn: apiGuruResetSandi_, tulis: true },
    'guru.status': { roles: A_, fn: apiGuruStatus_, tulis: true },
    'pengaturan.simpan': { roles: A_, fn: apiPengaturanSimpan_, tulis: true },
    'sistem.status': { roles: A_, fn: apiSistemStatus_, baca: true },
    'impor.jalankan': { roles: A_, fn: apiImporJalankan_, tulis: true },
    'ai.list': { roles: A_, fn: apiAiList_, baca: true },
    'ai.katalog': { roles: A_, fn: apiAiKatalog_, baca: true },
    'ai.model': { roles: A_, fn: apiAiModel_ },
    'ai.simpan': { roles: A_, fn: apiAiSimpan_, tulis: true },
    'ai.kunci': { roles: A_, fn: apiAiKunci_ },
    'ai.hapus': { roles: A_, fn: apiAiHapus_, tulis: true },
    'ai.uji': { roles: A_, fn: apiAiUji_ },
    'batch': { roles: AG_, fn: apiBatch_ }
  };
}

/* ============================== ENTRY POINT ============================== */
function doPost(e) {
  var t0 = Date.now(), res, aksi = '';
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    aksi = String(body.action || '');
    res = jalankan_(aksi, body.token, body.data || {});
  } catch (err) {
    res = fail_(err && err.pengguna ? err.message : 'Terjadi kesalahan server: ' + (err && err.message), err && err.kode ? { code: err.kode } : null);
    if (!(err && err.pengguna)) console.error(aksi + ': ' + (err && err.stack));
  }
  tulisLog_();
  res.ms = Date.now() - t0; res.v = APP.VERSI;
  if (res.ms > 6000) console.warn('LAMBAT ' + aksi + ' ' + res.ms + ' ms');
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

function doGet(e) {
  var p = (e && e.parameter) || {}, res;
  try {
    if (p.w) res = ok_({ warm: warmCaches_(p.w === 'admin' ? 'admin' : 'pub') });
    else if (p.action === 'verifikasi.cek') res = apiVerifikasi_(null, { kode: p.k || p.kode });
    else res = ok_({ app: APP.NAMA, versi: APP.VERSI, pesan: 'ScanEd API aktif. Gunakan POST.' });
  } catch (err) { res = fail_(err.message); }
  return ContentService.createTextOutput(JSON.stringify(res)).setMimeType(ContentService.MimeType.JSON);
}

/** Jalankan satu aksi dengan pemeriksaan sesi & peran di server. */
function jalankan_(aksi, token, data, ctxAda) {
  var R = rute_(), r = R[aksi];
  if (!r) return fail_('Aksi tidak dikenal: ' + aksi);
  var ctx = ctxAda || { me: null, token: token };
  if (!r.pub && !ctx.me) {
    var me = sesiDariToken_(token);
    if (!me) return fail_('Sesi berakhir. Silakan masuk lagi.', { code: 'AUTH' });
    ctx.me = me;
  }
  if (r.roles && r.roles.indexOf(ctx.me.peran) < 0) return fail_('Anda tidak berhak melakukan aksi ini.', { code: 'FORBIDDEN' });
  if (r.tulis && ctx.me && ctx.me.harusGanti && aksi !== 'auth.gantiSandi') return fail_('Ganti kata sandi sementara Anda terlebih dahulu.', { code: 'GANTI_SANDI' });
  try {
    var res = r.fn(ctx, data || {});
    if (r.tulis && res && res.success) bump_('dash');
    return res;
  } catch (err) {
    _LOG_ANTRE.length = 0;                                  // aksi gagal → jangan catat setengah jalan
    if (err && err.pengguna) return fail_(err.message, err.kode ? { code: err.kode } : null);
    throw err;
  }
}

/** Gabungkan maks. 10 aksi BACA dalam satu eksekusi (mengurangi cold start & antrean). */
function apiBatch_(ctx, d) {
  var calls = (d.calls || []).slice(0, 10), R = rute_();
  return ok_(calls.map(function (c) {
    var r = R[c.action];
    if (!r || !r.baca) return fail_('Aksi ' + c.action + ' tidak boleh dalam batch.');
    try { return jalankan_(c.action, null, c.data || {}, ctx); } catch (e) { return fail_(e.message); }
  }));
}

/* =========================== PEMANASAN SERVER =========================== */
/** Isi cache yang paling sering dipakai. Dibatasi 1×/60 dtk per lingkup. */
function warmCaches_(lingkup) {
  var c = CacheService.getScriptCache(), flag = 'warm_' + lingkup;
  if (lingkup !== 'setup' && c.get(flag)) return 'skip';
  c.put(flag, '1', lingkup === 'tick' ? 240 : 60);
  var langkah = [];
  try {
    ['Pengaturan', 'Pengguna', 'Kelas', 'Mapel', 'JenisUjian', 'TemplateLJK', 'Penugasan'].forEach(function (t) { DB.all(t); });
    langkah.push('master');
    if (lingkup !== 'pub') { DB.all('Siswa'); DB.all('Ujian'); ringkasHasil_(); langkah.push('data'); }
  } catch (e) { langkah.push('galat: ' + e.message); }
  c.put('warm_last', JSON.stringify({ at: nowIso_(), lingkup: lingkup, langkah: langkah }), 21600);
  return langkah.join(',');
}

;
/* ======================= Inti.gs ======================= */
/**
 * Inti.gs — Helper bersama ScanEd
 * Script Properties (satu pintu), respons, keamanan (hash, token HMAC), cache berlapis
 * (CacheX + versi), kunci (LockService bersarang), dan lapisan database Google Sheets.
 */

/* ============================ SCRIPT PROPERTIES ============================ */
var PROPS_ = PropertiesService.getScriptProperties();
var _PROP_MEMO = null;                                    // dibaca sekali per eksekusi (hemat kuota)
function prop_(k, def) {
  if (!_PROP_MEMO) _PROP_MEMO = PROPS_.getProperties();
  var v = _PROP_MEMO[k];
  return v === undefined || v === null || v === '' ? (def === undefined ? '' : def) : v;
}
function setProp_(k, v) { PROPS_.setProperty(k, String(v)); if (_PROP_MEMO) _PROP_MEMO[k] = String(v); }
function setProps_(o) { PROPS_.setProperties(o); if (_PROP_MEMO) Object.keys(o).forEach(function (k) { _PROP_MEMO[k] = String(o[k]); }); }
function delProp_(k) { PROPS_.deleteProperty(k); if (_PROP_MEMO) delete _PROP_MEMO[k]; }

/* ================================ RESPONS ================================ */
function ok_(data, pesan, extra) {
  var o = { success: true, data: data === undefined ? null : data, message: pesan || '' };
  if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
  return o;
}
function fail_(pesan, extra) {
  var o = { success: false, data: null, message: pesan || 'Gagal.' };
  if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; });
  return o;
}
function GalatPengguna_(pesan, kode) { var e = new Error(pesan); e.pengguna = true; e.kode = kode || ''; return e; }

/* ================================ UTILITAS ================================ */
function nowIso_() { return new Date().toISOString(); }
function today_() { return Utilities.formatDate(new Date(), APP.TZ, 'yyyy-MM-dd'); }
function fmtWaktu_(iso, pola) { try { return Utilities.formatDate(new Date(iso), APP.TZ, pola || 'dd/MM/yyyy HH:mm'); } catch (e) { return String(iso || ''); } }
function trim_(v) { return String(v == null ? '' : v).trim(); }
function num_(v, def) { var n = Number(v); return v !== '' && v !== null && v !== undefined && isFinite(n) ? n : (def === undefined ? 0 : def); }
function potong_(s, n) { s = String(s == null ? '' : s); return s.length > n ? s.slice(0, n - 1) + '…' : s; }
function bulat1_(n) { return Math.round(Number(n) * 10) / 10; }
function samarkan_(v) { v = String(v || ''); return !v ? '' : v.length <= 8 ? '••••••' : v.slice(0, 4) + '••••••' + v.slice(-3); }
function normNama_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim(); }
function setting_(k, def) { var p = pengaturan_(); return p[k] === undefined || p[k] === '' ? (def === undefined ? '' : def) : p[k]; }

/* =============================== KEAMANAN =============================== */
function acak_(n, huruf) {
  huruf = huruf || 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  var s = '';
  while (s.length < n) {
    Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid())
      .forEach(function (b) { if (s.length < n) s += huruf[(b & 0xff) % huruf.length]; });
  }
  return s;
}
function sandiAcak_(n) { var s = acak_(n || 12); return /\d/.test(s) && /[A-Za-z]/.test(s) ? s : sandiAcak_(n); }
/** HMAC-SHA256 iteratif (sengaja lambat) — kata sandi tidak pernah disimpan, hanya hash + salt. */
function hashPass_(pass, salt) {
  var h = String(pass);
  for (var i = 0; i < 300; i++) h = Utilities.base64Encode(Utilities.computeHmacSha256Signature(h + salt, salt));
  return h;
}
function samaAman_(a, b) {
  a = String(a); b = String(b);
  if (a.length !== b.length) return false;
  var r = 0; for (var i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
function hex_(bytes) { return bytes.map(function (b) { return ('0' + (b & 255).toString(16)).slice(-2); }).join(''); }
var POLA_RAHASIA_ = /(token|password|passwd|sandi|secret|rahasia|credential|kredensial|api[_-]?key|apikey|hash|salt|authorization|otp|pin|nilai_kunci|gambar|foto)/i;
function redaksi_(o, d) {
  d = d || 0;
  if (o === null || typeof o !== 'object' || d > 4) return o;
  if (Array.isArray(o)) return o.slice(0, 20).map(function (x) { return redaksi_(x, d + 1); });
  var out = {};
  Object.keys(o).forEach(function (k) { out[k] = POLA_RAHASIA_.test(k) ? '[DISAMARKAN]' : redaksi_(o[k], d + 1); });
  return out;
}

/* ------------------------- Token sesi HMAC (tanpa state) ------------------------- */
function secret_() {
  var s = prop_('SESSION_SECRET');
  if (!s) { s = acak_(64); setProp_('SESSION_SECRET', s); }
  return s;
}
function hmac_(s) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(s, secret_())).replace(/=+$/, ''); }
function buatToken_(user) {
  var now = Date.now();
  var p = { u: user.id, r: user.peran, i: now, x: now + APP.SESI_JAM * 3600e3 };
  var body = Utilities.base64EncodeWebSafe(JSON.stringify(p)).replace(/=+$/, '');
  return body + '.' + hmac_(body);
}
function bacaToken_(t) {
  try {
    var parts = String(t || '').split('.');
    if (parts.length !== 2 || !samaAman_(hmac_(parts[0]), parts[1])) return null;
    var b = parts[0]; while (b.length % 4) b += '=';
    var p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(b)).getDataAsString());
    if (!p.x || p.x < Date.now()) return null;
    var rev = Number(CacheService.getScriptCache().get('rev_' + p.u) || prop_('REV_' + p.u) || 0);
    if (p.i < rev) return null;                             // dicabut (reset sandi / nonaktif / keluar semua)
    return p;
  } catch (e) { return null; }
}
function cabutSesi_(uid) { var t = String(Date.now()); setProp_('REV_' + uid, t); CacheService.getScriptCache().put('rev_' + uid, t, 21600); }

/* ============================ CACHE BERLAPIS ============================ */
/** CacheX: nilai > 100 KB dipecah jadi potongan 50 KB (maks. 20 potongan ≈ 1 MB). */
var CacheX = {
  SZ: 50000,
  c: function () { return CacheService.getScriptCache(); },
  get: function (key) {
    try {
      var c = this.c(), head = c.get(key);
      if (head == null) return null;
      if (head.indexOf('__chunks:') !== 0) return JSON.parse(head);
      var n = +head.slice(9), keys = [];
      for (var i = 0; i < n; i++) keys.push(key + '#' + i);
      var parts = c.getAll(keys), s = '';
      for (i = 0; i < n; i++) { if (parts[keys[i]] == null) return null; s += parts[keys[i]]; }
      return JSON.parse(s);
    } catch (e) { return null; }
  },
  put: function (key, val, ttl) {
    try {
      var s = JSON.stringify(val), c = this.c();
      if (s.length <= this.SZ) { c.put(key, s, ttl); return true; }
      var n = Math.ceil(s.length / this.SZ); if (n > 20) return false;
      var m = {}; for (var i = 0; i < n; i++) m[key + '#' + i] = s.substr(i * this.SZ, this.SZ);
      c.putAll(m, ttl); c.put(key, '__chunks:' + n, ttl);  // kepala ditulis TERAKHIR
      return true;
    } catch (e) { return false; }
  },
  del: function (key) { try { this.c().remove(key); } catch (e) { } }
};

/** Versi cache per lingkup. Menaikkan versi = semua kunci lama otomatis tak terpakai. */
var _VER_MEMO = {};
function vers_(scopes) {
  var butuh = scopes.filter(function (s) { return _VER_MEMO[s] === undefined; });
  if (butuh.length) {
    var c = CacheService.getScriptCache(), got = c.getAll(butuh.map(function (s) { return 'ver_' + s; })), baru = {};
    butuh.forEach(function (s) {
      var v = got['ver_' + s];
      if (!v) { v = String(Date.now()) + Math.floor(Math.random() * 1000); baru['ver_' + s] = v; }
      _VER_MEMO[s] = v;
    });
    if (Object.keys(baru).length) c.putAll(baru, 21600);
  }
  return scopes.map(function (s) { return _VER_MEMO[s]; });
}
function bump_(scope) {
  var v = String(Date.now()) + Math.floor(Math.random() * 1000);
  CacheService.getScriptCache().put('ver_' + scope, v, 21600);
  _VER_MEMO[scope] = v;
}
/** Memo berversi: hasil fn() disimpan di CacheX dengan kunci yang memuat versi lingkup. */
var _MEMO_EKS = {};
function memo_(nama, scopes, ttl, fn) {
  var key = 'm_' + nama + '_' + vers_(scopes).join('.');
  if (_MEMO_EKS[key] !== undefined) return _MEMO_EKS[key];
  var hit = CacheX.get(key);
  if (hit !== null) { _MEMO_EKS[key] = hit; return hit; }
  var v = fn();
  CacheX.put(key, v, Math.min(ttl || 3600, 21600));
  _MEMO_EKS[key] = v;
  return v;
}

/* ================================ KUNCI ================================ */
var _KUNCI_DALAM = 0, _KUNCI_OBJ = null;
/** LockService singkat & aman dipanggil bersarang. Kerja berat (Drive, AI) JANGAN di dalamnya. */
function withLock_(fn) {
  if (_KUNCI_DALAM > 0) { _KUNCI_DALAM++; try { return fn(); } finally { _KUNCI_DALAM--; } }
  var l = LockService.getScriptLock();
  if (!l.tryLock(25000)) throw GalatPengguna_('Server sedang sibuk melayani guru lain. Coba lagi beberapa detik.', 'SIBUK');
  _KUNCI_DALAM = 1; _KUNCI_OBJ = l;
  try { return fn(); } finally { _KUNCI_DALAM = 0; _KUNCI_OBJ = null; l.releaseLock(); }
}

/* ============================ DATABASE (SHEETS) ============================ */
var _SS = null, _SH = {}, _DBM = {};
function ss_() {
  if (_SS) return _SS;
  var id = prop_('SPREADSHEET_ID');
  if (!id) throw GalatPengguna_('Aplikasi belum dipasang. Jalankan setupAppEnvironment() di editor Apps Script.', 'BELUM_SETUP');
  _SS = SpreadsheetApp.openById(id);
  return _SS;
}
function sheet_(t) {
  if (_SH[t]) return _SH[t];
  var sh = ss_().getSheetByName(t);
  if (!sh) throw GalatPengguna_('Sheet "' + t + '" tidak ada. Jalankan setupAppEnvironment() lagi.', 'SKEMA');
  _SH[t] = sh; return sh;
}
function kolom_(t) { return SKEMA[t].kolom; }
var _HDR = {};
/** Urutan kolom sesuai baris judul di sheet (tahan bila Admin menggeser kolom). */
function header_(t) {
  if (_HDR[t]) return _HDR[t];
  var sh = sheet_(t), lc = sh.getLastColumn();
  var h = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
  _HDR[t] = h.length ? h : kolom_(t);
  return _HDR[t];
}
/** Pastikan masih ada baris kosong (getRange di luar batas sheet akan galat). */
function pastikanBaris_(sh, perlu) {
  var maks = sh.getMaxRows();
  if (perlu > maks) {
    var tambah = Math.max(perlu - maks, 500);
    sh.insertRowsAfter(maks, tambah);
    sh.getRange(maks + 1, 1, tambah, Math.max(1, sh.getMaxColumns())).setNumberFormat('@');
  }
}
function kolomAngka_(t) { return SKEMA[t].angka || []; }
function nilaiSel_(t, k, v) {                               // konversi saat membaca
  if (v instanceof Date) return v.toISOString();
  if (kolomAngka_(t).indexOf(k) > -1) return v === '' || v === null ? '' : num_(v, '');
  return v === null || v === undefined ? '' : String(v);
}
function keObjek_(t, h, baris) { var o = {}; h.forEach(function (k, i) { if (k) o[k] = nilaiSel_(t, k, baris[i]); }); return o; }
function kePerBaris_(t, h, o) {
  return h.map(function (k) { var v = o[k]; return v === undefined || v === null ? '' : (typeof v === 'number' ? String(v) : String(v)); });
}

var DB = {
  /** Semua baris (objek). Cache: eksekusi → CacheX berversi 'tbl_<t>' → Sheets. */
  all: function (t, opsi) {
    if (!(opsi && opsi.segar) && _DBM[t]) return _DBM[t];
    var key = 'tb_' + t + '_' + vers_(['tbl_' + t])[0];
    if (!(opsi && opsi.segar)) {
      var hit = CacheX.get(key);
      if (hit) { _DBM[t] = hit.r.map(function (b) { return keObjek_(t, hit.h, b); }); return _DBM[t]; }
    }
    var sh = sheet_(t), last = sh.getLastRow(), lc = sh.getLastColumn();
    var h = lc ? sh.getRange(1, 1, 1, lc).getValues()[0].map(String) : [];
    var data = last > 1 ? sh.getRange(2, 1, last - 1, h.length).getValues().filter(function (b) { return b[0] !== '' && b[0] !== null; }) : [];
    var rows = data.map(function (b) { return b.map(function (v) { return v instanceof Date ? v.toISOString() : v; }); });
    CacheX.put(key, { h: h, r: rows }, 21600);
    _DBM[t] = rows.map(function (b) { return keObjek_(t, h, b); });
    return _DBM[t];
  },
  byId: function (t, id) { if (!id) return null; var r = this.index(t)[id]; return r || null; },
  index: function (t) {
    var k = '_idx_' + t;
    if (_DBM[k] && _DBM[k].src === _DBM[t]) return _DBM[k].map;
    var map = {}, rows = this.all(t), kunci = kolom_(t)[0];
    rows.forEach(function (r) { map[r[kunci]] = r; });
    _DBM[k] = { src: _DBM[t], map: map };
    return map;
  },
  find: function (t, kol, nilai) { return this.all(t).filter(function (r) { return String(r[kol]) === String(nilai); })[0] || null; },
  count: function (t) { return this.all(t).length; },
  /** Baris segar dengan nilai kolom tertentu (TextFinder — cepat walau sheet besar). → [{row, obj}] */
  where: function (t, kol, nilai) {
    var sh = sheet_(t), h = header_(t), ci = h.indexOf(kol) + 1, last = sh.getLastRow();
    if (last < 2 || !nilai) return [];
    var hits = sh.getRange(2, ci, last - 1, 1).createTextFinder(String(nilai)).matchEntireCell(true).findAll();
    if (!hits.length) return [];
    return hits.map(function (rg) { return rg.getRow(); }).sort(function (a, b) { return a - b; }).map(function (r) {
      return { row: r, obj: keObjek_(t, h, sh.getRange(r, 1, 1, h.length).getValues()[0]) };
    }).filter(function (x) { return String(x.obj[kol]) === String(nilai); });
  },
  /** Tambah baris (harus di dalam withLock_). */
  insert: function (t, objs) {
    if (!objs.length) return;
    var sh = sheet_(t), h = header_(t), awal = sh.getLastRow() + 1;
    pastikanBaris_(sh, awal + objs.length - 1);
    sh.getRange(awal, 1, objs.length, h.length).setValues(objs.map(function (o) { return kePerBaris_(t, h, o); }));
    this.sudahTulis(t);
  },
  /** Ubah sebagian kolom baris berdasarkan kolom kunci (bawaan: kolom pertama). Harus di dalam withLock_. */
  update: function (t, objs, kunci) {
    if (!objs.length) return 0;
    var sh = sheet_(t), h = header_(t), key = kunci || h[0], ki = h.indexOf(key), last = sh.getLastRow();
    if (last < 2) return 0;
    var semua = sh.getRange(2, 1, last - 1, h.length).getValues(), idx = {};
    semua.forEach(function (b, i) { idx[String(b[ki])] = i; });
    var ubah = {}, n = 0;
    objs.forEach(function (o) {
      var i = idx[String(o[key])]; if (i === undefined) return;
      var b = semua[i];
      h.forEach(function (k, j) { if (k in o && k !== key) b[j] = o[k] === null || o[k] === undefined ? '' : String(o[k]); });
      ubah[i] = true; n++;
    });
    var baris = Object.keys(ubah).map(Number).sort(function (a, b) { return a - b; });
    if (!baris.length) return 0;
    // tulis blok min..maks bila rapat, selain itu per baris
    var mn = baris[0], mx = baris[baris.length - 1];
    if (mx - mn + 1 <= baris.length * 3) sh.getRange(mn + 2, 1, mx - mn + 1, h.length).setValues(semua.slice(mn, mx + 1).map(function (b) { return b.map(function (v) { return v instanceof Date ? v.toISOString() : v; }); }));
    else baris.forEach(function (i) { sh.getRange(i + 2, 1, 1, h.length).setValues([semua[i].map(function (v) { return v instanceof Date ? v.toISOString() : v; })]); });
    this.sudahTulis(t);
    return n;
  },
  /** Tulis langsung ke nomor baris yang sudah diketahui (dari DB.where). */
  tulisBaris: function (t, row, obj) {
    var h = header_(t); sheet_(t).getRange(row, 1, 1, h.length).setValues([kePerBaris_(t, h, obj)]); this.sudahTulis(t);
  },
  remove: function (t, fn) {
    var sh = sheet_(t), h = header_(t), last = sh.getLastRow(); if (last < 2) return 0;
    var semua = sh.getRange(2, 1, last - 1, h.length).getValues(), hapus = [];
    semua.forEach(function (b, i) { if (fn(keObjek_(t, h, b))) hapus.push(i + 2); });
    if (!hapus.length) return 0;
    if (hapus.length > 30) {                                // banyak → tulis ulang sisa sekali
      var sisa = semua.filter(function (b, i) { return hapus.indexOf(i + 2) < 0; });
      sh.getRange(2, 1, semua.length, h.length).clearContent();
      if (sisa.length) sh.getRange(2, 1, sisa.length, h.length).setValues(sisa);
    } else hapus.reverse().forEach(function (r) { sh.deleteRow(r); });
    this.sudahTulis(t);
    return hapus.length;
  },
  sudahTulis: function (t) { delete _DBM[t]; bump_('tbl_' + t); }
};

/** ID berurutan, mis. SIS-00012 (penghitung di Script Properties SEQ_<tabel>). Di dalam withLock_. */
function idBaru_(t, n) {
  return withLock_(function () {
    var k = 'SEQ_' + t, a = Number(prop_(k, '0')) || 0;
    if (!a) {                                               // pertama kali / setelah impor: hitung dari isi sheet
      var awal = SKEMA[t].awalan;
      DB.all(t, { segar: true }).forEach(function (r) { var m = String(r[kolom_(t)[0]]).match(/(\d+)$/); if (m && String(r[kolom_(t)[0]]).indexOf(awal) === 0) a = Math.max(a, Number(m[1])); });
    }
    var out = [], pjg = SKEMA[t].digit || 5;
    for (var i = 1; i <= (n || 1); i++) out.push(SKEMA[t].awalan + ('0000000' + (a + i)).slice(-pjg));
    setProp_(k, String(a + (n || 1)));
    return n ? out : out[0];
  });
}

/* ============================ PENGATURAN ============================ */
function pengaturan_() {
  if (_DBM._set) return _DBM._set;
  var o = {};
  Object.keys(PENGATURAN_AWAL).forEach(function (k) { o[k] = PENGATURAN_AWAL[k]; });
  try { DB.all('Pengaturan').forEach(function (r) { o[r.kunci] = r.nilai; }); } catch (e) { }
  _DBM._set = o;
  return o;
}

/* ============================ AUDIT / RIWAYAT ============================ */
var _LOG_ANTRE = [];
/** Catat aktivitas (ditulis sekali di akhir permintaan — tidak menambah waktu kunci). */
function catat_(ctx, aksi, objek, idObjek, detail) {
  var me = ctx && ctx.me ? ctx.me : { id: 'SISTEM', nama: 'Sistem' };
  _LOG_ANTRE.push({ waktu: nowIso_(), id_user: me.id, nama_user: me.nama || '', aksi: aksi, objek: objek || '', id_objek: idObjek || '', detail: potong_(typeof detail === 'string' ? detail : JSON.stringify(redaksi_(detail || {})), 480) });
}
function tulisLog_() {
  if (!_LOG_ANTRE.length) return;
  var log = _LOG_ANTRE.splice(0);
  try { withLock_(function () { DB.insert('RiwayatAktivitas', log); }); } catch (e) { console.error('Log gagal: ' + e.message); }
}
/** Kompatibel dengan modul AI (skill setup-ai-api). */
function catatLog_(ctx, aksi, objek, lama, baru) { catat_(ctx, aksi, 'Penyedia AI', objek, (lama ? lama + ' → ' : '') + (baru || '')); }

;
/* ======================= Auth.gs ======================= */
/**
 * Auth.gs — Login username + sandi, token HMAC 8 jam, penguncian 5× gagal (10 menit),
 * ganti sandi, profil, dan pengaturan publik untuk halaman masuk.
 */
var LOGIN_MAKS_GAGAL = 5, LOGIN_KUNCI_DTK = 600;

function meDari_(u) {
  return { id: u.id, nama: u.nama, username: u.username, peran: u.peran, nip: u.nip || '', email: u.email || '', harusGanti: u.harus_ganti === 'Y' };
}
/** Token → pengguna aktif (dicek setiap permintaan; perubahan status/peran langsung berlaku). */
function sesiDariToken_(token) {
  var p = bacaToken_(token); if (!p) return null;
  var u = DB.byId('Pengguna', p.u);
  if (!u || u.status !== 'Aktif' || u.peran !== p.r) return null;
  return meDari_(u);
}

function apiLogin_(ctx, d) {
  var user = trim_(d.username).toLowerCase(), sandi = String(d.sandi || d.password || '');
  if (!user || !sandi) return fail_('Isi nama pengguna dan kata sandi.');
  var c = CacheService.getScriptCache(), kk = 'lgk_' + user, kg = 'lgg_' + user;
  var kunci = Number(c.get(kk) || 0);
  if (kunci > Date.now()) return fail_('Akun terkunci sementara karena 5 kali gagal. Coba lagi ' + Math.ceil((kunci - Date.now()) / 60000) + ' menit lagi.', { code: 'LOCKED' });
  var u = DB.all('Pengguna').filter(function (x) { return String(x.username).toLowerCase() === user; })[0];
  var cocok = u && u.salt && samaAman_(hashPass_(sandi, u.salt), u.hash_sandi);
  if (!cocok || u.status !== 'Aktif') {
    var n = Number(c.get(kg) || 0) + 1;
    c.put(kg, String(n), 900);
    if (n >= LOGIN_MAKS_GAGAL) { c.put(kk, String(Date.now() + LOGIN_KUNCI_DTK * 1000), LOGIN_KUNCI_DTK); c.remove(kg); }
    catat_({ me: { id: u ? u.id : '-', nama: user } }, 'LOGIN_GAGAL', 'Keamanan', u ? u.id : '', 'Percobaan ke-' + n);
    Utilities.sleep(400);
    if (cocok && u.status !== 'Aktif') return fail_('Akun Anda dinonaktifkan. Hubungi Admin sekolah.');
    return fail_('Username atau sandi salah. Silakan periksa kembali.' + (n >= 3 && n < LOGIN_MAKS_GAGAL ? ' Sisa percobaan: ' + (LOGIN_MAKS_GAGAL - n) + '.' : ''), { sisa: Math.max(0, LOGIN_MAKS_GAGAL - n) });
  }
  c.remove(kg);
  var token = buatToken_(u);
  try { withLock_(function () { DB.update('Pengguna', [{ id: u.id, login_terakhir: nowIso_() }]); }); } catch (e) { }
  catat_({ me: meDari_(u) }, 'LOGIN', 'Keamanan', u.id, '');
  return ok_({ token: token, me: meDari_(u), kedaluwarsa: Date.now() + APP.SESI_JAM * 3600e3 });
}

function apiLogout_(ctx, d) {
  if (d && d.semua) { cabutSesi_(ctx.me.id); catat_(ctx, 'LOGOUT_SEMUA', 'Keamanan', ctx.me.id, ''); }
  return ok_(null, 'Anda sudah keluar.');
}

function cekSandiKuat_(s) {
  s = String(s || '');
  if (s.length < 8) return 'Kata sandi minimal 8 karakter.';
  if (!/[A-Za-z]/.test(s) || !/\d/.test(s)) return 'Kata sandi harus memuat huruf dan angka.';
  return '';
}
function apiGantiSandi_(ctx, d) {
  var u = DB.byId('Pengguna', ctx.me.id);
  if (!u || !samaAman_(hashPass_(String(d.lama || ''), u.salt), u.hash_sandi)) return fail_('Kata sandi lama salah.');
  var galat = cekSandiKuat_(d.baru); if (galat) return fail_(galat);
  if (String(d.baru) === String(d.lama)) return fail_('Kata sandi baru harus berbeda dari yang lama.');
  var salt = Utilities.getUuid();
  withLock_(function () { DB.update('Pengguna', [{ id: u.id, salt: salt, hash_sandi: hashPass_(d.baru, salt), harus_ganti: 'N', diperbarui: nowIso_() }]); });
  cabutSesi_(u.id);                                         // sesi lain di perangkat lain berakhir
  var baru = DB.byId('Pengguna', u.id) || u; baru.harus_ganti = 'N';
  catat_(ctx, 'GANTI_SANDI', 'Pengguna', u.id, '');
  return ok_({ token: buatToken_(baru), me: meDari_(baru) }, 'Kata sandi diperbarui.');
}

function apiProfil_(ctx, d) {
  var nama = trim_(d.nama);
  if (nama.length < 3) return fail_('Nama minimal 3 karakter.');
  var o = { id: ctx.me.id, nama: potong_(nama, 120), nip: potong_(trim_(d.nip), 30), email: potong_(trim_(d.email), 120), diperbarui: nowIso_() };
  withLock_(function () { DB.update('Pengguna', [o]); });
  catat_(ctx, 'PROFIL_UBAH', 'Pengguna', ctx.me.id, '');
  return ok_(meDari_(DB.byId('Pengguna', ctx.me.id)), 'Profil disimpan.');
}

/** Pengaturan untuk halaman masuk (tanpa login) — hanya yang memang publik. */
function apiAppPublik_() {
  var p = pengaturan_(), o = {};
  PENGATURAN_PUBLIK.forEach(function (k) { o[k] = p[k]; });
  o.versi = APP.VERSI; o.siap = !!prop_('SPREADSHEET_ID');
  return ok_(o);
}

;
/* ======================= Master.gs ======================= */
/**
 * Master.gs — Data awal aplikasi (boot), data master (kelas, siswa, mapel, penugasan,
 * jenis ujian), akun guru, pengaturan aplikasi, dan status sistem.
 */
var MASTER_TABEL = ['Kelas', 'Siswa', 'Mapel', 'Penugasan', 'JenisUjian'];
var VERSI_BOOT = ['tbl_Pengaturan', 'tbl_Pengguna', 'tbl_Kelas', 'tbl_Siswa', 'tbl_Mapel', 'tbl_JenisUjian', 'tbl_TemplateLJK', 'tbl_Penugasan', 'tbl_Ujian'];

/* ============================ LINGKUP AKSES ============================ */
/** Kelas yang boleh dilihat pengguna. Guru tanpa penugasan → semua kelas (agar tidak terkunci). */
function lingkup_(me) {
  if (me.peran === 'ADMIN') return { admin: true };
  var tugas = DB.all('Penugasan').filter(function (p) { return p.id_guru === me.id; });
  var kelas = {}, mapel = {};
  tugas.forEach(function (p) { kelas[p.id_kelas] = 1; mapel[p.id_mapel] = 1; });
  DB.all('Ujian').forEach(function (u) { if (u.id_guru === me.id) kelas[u.id_kelas] = 1; });
  return { admin: false, kosong: !tugas.length, kelas: kelas, mapel: mapel, tugas: tugas };
}
function bolehKelas_(L, idKelas) { return L.admin || L.kosong || !!L.kelas[idKelas]; }
function ujianMilik_(ctx, idUjian, untukTulis) {
  var u = DB.byId('Ujian', idUjian);
  if (!u) throw GalatPengguna_('Ujian tidak ditemukan.', 'TIDAK_ADA');
  if (ctx.me.peran !== 'ADMIN' && u.id_guru !== ctx.me.id) throw GalatPengguna_('Ujian ini milik guru lain.', 'FORBIDDEN');
  if (untukTulis && u.status === 'Arsip') throw GalatPengguna_('Ujian sudah diarsipkan. Aktifkan kembali untuk mengubahnya.');
  return u;
}
function tanpaRahasia_(u) { return { id: u.id, nama: u.nama, username: u.username, peran: u.peran, nip: u.nip, email: u.email, status: u.status, harus_ganti: u.harus_ganti, login_terakhir: u.login_terakhir }; }

/* ================================= BOOT ================================= */
function apiBoot_(ctx, d) {
  var v = vers_(VERSI_BOOT).join('.') + '|' + ctx.me.id;
  if (d.v && d.v === v) return ok_({ sama: true, v: v });
  var p = pengaturan_(), L = lingkup_(ctx.me), set = {};
  Object.keys(PENGATURAN_AWAL).forEach(function (k) { set[k] = p[k]; });
  var kelas = DB.all('Kelas').filter(function (k) { return bolehKelas_(L, k.id); });
  var idKelas = {}; kelas.forEach(function (k) { idKelas[k.id] = 1; });
  var siswa = DB.all('Siswa').filter(function (s) { return L.admin || idKelas[s.id_kelas]; })
    .map(function (s) { return [s.id, s.nama_lengkap, s.nis, s.nisn, s.id_kelas, s.status, s.jk]; });
  var ujian = DB.all('Ujian').filter(function (u) { return L.admin || u.id_guru === ctx.me.id; });
  var guru = L.admin ? DB.all('Pengguna').map(tanpaRahasia_) : [tanpaRahasia_(DB.byId('Pengguna', ctx.me.id))];
  return ok_({
    v: v, me: ctx.me, pengaturan: set, kelas: kelas, siswa: siswa, siswaKolom: ['id', 'nama_lengkap', 'nis', 'nisn', 'id_kelas', 'status', 'jk'],
    mapel: DB.all('Mapel'), jenis: DB.all('JenisUjian'), template: DB.all('TemplateLJK').filter(function (t) { return t.status !== 'Nonaktif'; }),
    penugasan: L.admin ? DB.all('Penugasan') : L.tugas, penugasanKosong: !!L.kosong, ujian: ujian, guru: guru
  });
}

/* ============================= DATA MASTER ============================= */
function aturanMaster_(t, o, semua) {
  var sama = function (k, v, kecuali) { return semua.some(function (r) { return r.id !== kecuali && String(r[k]).toLowerCase() === String(v).toLowerCase() && v !== ''; }); };
  if (t === 'Kelas') {
    o.nama_kelas = potong_(trim_(o.nama_kelas), 40); o.tingkat = potong_(trim_(o.tingkat), 10); o.tahun_ajaran = trim_(o.tahun_ajaran) || setting_('tahun_ajaran');
    if (!o.nama_kelas) return 'Nama kelas wajib diisi.';
    if (semua.some(function (r) { return r.id !== o.id && r.nama_kelas.toLowerCase() === o.nama_kelas.toLowerCase() && r.tahun_ajaran === o.tahun_ajaran; })) return 'Kelas ' + o.nama_kelas + ' (' + o.tahun_ajaran + ') sudah ada.';
  } else if (t === 'Siswa') {
    o.nama_lengkap = potong_(trim_(o.nama_lengkap), 120); o.nis = trim_(o.nis).replace(/\s/g, ''); o.nisn = trim_(o.nisn).replace(/\s/g, ''); o.jk = trim_(o.jk).toUpperCase().slice(0, 1);
    if (!o.nama_lengkap) return 'Nama siswa wajib diisi.';
    if (!o.nis && !o.nisn) return 'Isi NIS atau NISN (dipakai untuk mencocokkan LJK).';
    if (o.nis && !/^\d{1,12}$/.test(o.nis)) return 'NIS hanya boleh angka (maks. 12 digit).';
    if (o.nisn && !/^\d{1,12}$/.test(o.nisn)) return 'NISN hanya boleh angka (maks. 12 digit).';
    if (o.nisn && sama('nisn', o.nisn, o.id)) return 'NISN ' + o.nisn + ' sudah dipakai siswa lain.';
    if (o.nis && sama('nis', o.nis, o.id)) return 'NIS ' + o.nis + ' sudah dipakai siswa lain.';
    if (!DB.byId('Kelas', o.id_kelas)) return 'Pilih kelas yang valid.';
  } else if (t === 'Mapel') {
    o.nama_mapel = potong_(trim_(o.nama_mapel), 80); o.kode = potong_(trim_(o.kode).toUpperCase(), 10);
    if (!o.nama_mapel) return 'Nama mata pelajaran wajib diisi.';
    if (sama('nama_mapel', o.nama_mapel, o.id)) return 'Mata pelajaran sudah ada.';
  } else if (t === 'JenisUjian') {
    o.nama = potong_(trim_(o.nama), 40);
    if (!o.nama) return 'Nama jenis ujian wajib diisi.';
    if (sama('nama', o.nama, o.id)) return 'Jenis ujian sudah ada.';
  } else if (t === 'Penugasan') {
    var g = DB.byId('Pengguna', o.id_guru);
    if (!g) return 'Pilih guru.';
    if (!DB.byId('Mapel', o.id_mapel)) return 'Pilih mata pelajaran.';
    if (!DB.byId('Kelas', o.id_kelas)) return 'Pilih kelas.';
    o.tahun_ajaran = trim_(o.tahun_ajaran) || setting_('tahun_ajaran');
    if (semua.some(function (r) { return r.id !== o.id && r.id_guru === o.id_guru && r.id_mapel === o.id_mapel && r.id_kelas === o.id_kelas && r.tahun_ajaran === o.tahun_ajaran; })) return 'Penugasan ini sudah ada.';
  }
  return '';
}
function apiMasterSimpan_(ctx, d) {
  var t = d.tabel;
  if (MASTER_TABEL.indexOf(t) < 0) return fail_('Tabel tidak dikenal.');
  var o = {}; kolom_(t).forEach(function (k) { if (d.data && d.data[k] !== undefined) o[k] = d.data[k]; });
  return withLock_(function () {
    var semua = DB.all(t, { segar: true });
    if (o.id && !semua.some(function (r) { return r.id === o.id; })) return fail_('Data tidak ditemukan.');
    var galat = aturanMaster_(t, o, semua); if (galat) return fail_(galat);
    o.diperbarui = nowIso_();
    if (o.id) { DB.update(t, [o]); catat_(ctx, 'MASTER_UBAH', t, o.id, ringkasMaster_(t, o)); return ok_(DB.byId(t, o.id), 'Data diperbarui.'); }
    o.id = idBaru_(t); if (!o.status && kolom_(t).indexOf('status') > -1) o.status = 'Aktif';
    DB.insert(t, [o]); catat_(ctx, 'MASTER_TAMBAH', t, o.id, ringkasMaster_(t, o));
    return ok_(DB.byId(t, o.id), 'Data ditambahkan.');
  });
}
function ringkasMaster_(t, o) { return o.nama_kelas || o.nama_lengkap || o.nama_mapel || o.nama || (o.id_guru ? o.id_guru + ' • ' + o.id_mapel + ' • ' + o.id_kelas : ''); }
function apiMasterStatus_(ctx, d) {
  var t = d.tabel; if (['Kelas', 'Siswa', 'Mapel', 'JenisUjian'].indexOf(t) < 0) return fail_('Tabel tidak dikenal.');
  var st = d.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif', ids = [].concat(d.ids || d.id || []);
  return withLock_(function () {
    var n = DB.update(t, ids.map(function (id) { return { id: id, status: st, diperbarui: nowIso_() }; }));
    catat_(ctx, 'MASTER_STATUS', t, ids.join(','), st);
    return ok_({ jumlah: n }, n + ' data di' + (st === 'Aktif' ? 'aktifkan' : 'nonaktifkan') + '.');
  });
}
/** Hapus permanen (Admin). Ditolak bila data masih dipakai — sarankan nonaktifkan. */
function apiMasterHapus_(ctx, d) {
  var t = d.tabel, id = d.id;
  if (MASTER_TABEL.indexOf(t) < 0) return fail_('Tabel tidak dikenal.');
  var dipakai = '';
  if (t === 'Kelas') {
    if (DB.all('Siswa').some(function (s) { return s.id_kelas === id; })) dipakai = 'masih punya siswa';
    else if (DB.all('Ujian').some(function (u) { return u.id_kelas === id; })) dipakai = 'dipakai ujian';
  } else if (t === 'Siswa') { if (ringkasHasil_().r.some(function (h) { return h[1] === id; })) dipakai = 'sudah punya hasil ujian'; }
  else if (t === 'Mapel') { if (DB.all('Ujian').some(function (u) { return u.id_mapel === id; })) dipakai = 'dipakai ujian'; }
  else if (t === 'JenisUjian') { if (DB.all('Ujian').some(function (u) { return u.id_jenis === id; })) dipakai = 'dipakai ujian'; }
  if (dipakai) return fail_('Tidak bisa dihapus karena ' + dipakai + '. Nonaktifkan saja.', { code: 'DIPAKAI' });
  return withLock_(function () {
    var n = DB.remove(t, function (r) { return r.id === id; });
    if (t === 'Kelas') DB.remove('Penugasan', function (r) { return r.id_kelas === id; });
    catat_(ctx, 'MASTER_HAPUS', t, id, '');
    return n ? ok_(null, 'Data dihapus permanen.') : fail_('Data tidak ditemukan.');
  });
}
/** Impor siswa dari CSV (dari halaman Data Master). Pakai mesin impor yang sama (dry-run & idempoten). */
function apiMasterImpor_(ctx, d) {
  var rows = (d.rows || []).slice(0, 3000);
  if (!rows.length) return fail_('Tidak ada baris untuk diimpor.');
  var lapor = imporSiswaDariBaris_(rows, !!d.dryRun, !!d.timpa, d.idKelas || '');
  if (!d.dryRun) catat_(ctx, 'IMPOR_CSV', 'Siswa', '', lapor.Siswa);
  return ok_(lapor, d.dryRun ? 'Hasil pindai (belum disimpan).' : 'Impor selesai.');
}

/* ================================ GURU ================================ */
function apiGuruSimpan_(ctx, d) {
  var o = { id: trim_(d.id), nama: potong_(trim_(d.nama), 120), username: trim_(d.username).toLowerCase(), peran: d.peran === 'ADMIN' ? 'ADMIN' : 'GURU', nip: potong_(trim_(d.nip), 30), email: potong_(trim_(d.email), 120) };
  if (o.nama.length < 3) return fail_('Nama minimal 3 karakter.');
  if (!/^[a-z0-9._-]{3,30}$/.test(o.username)) return fail_('Username 3–30 karakter: huruf kecil, angka, titik, garis bawah, atau strip.');
  var sandiBaru = '';
  var res = withLock_(function () {
    var semua = DB.all('Pengguna', { segar: true });
    if (semua.some(function (u) { return u.id !== o.id && u.username === o.username; })) return fail_('Username sudah dipakai.');
    if (o.id) {
      var lama = semua.filter(function (u) { return u.id === o.id; })[0];
      if (!lama) return fail_('Akun tidak ditemukan.');
      if (lama.id === ctx.me.id && o.peran !== 'ADMIN') return fail_('Anda tidak bisa menurunkan peran akun Anda sendiri.');
      o.diperbarui = nowIso_(); DB.update('Pengguna', [o]);
      if (lama.peran !== o.peran) cabutSesi_(o.id);
      catat_(ctx, 'GURU_UBAH', 'Pengguna', o.id, o.username + ' • ' + o.peran);
    } else {
      sandiBaru = trim_(d.sandi) || sandiAcak_(10);
      var g = cekSandiKuat_(sandiBaru); if (g) return fail_(g);
      var salt = Utilities.getUuid();
      o.id = idBaru_('Pengguna'); o.salt = salt; o.hash_sandi = hashPass_(sandiBaru, salt); o.status = 'Aktif'; o.harus_ganti = 'Y'; o.dibuat_pada = nowIso_(); o.diperbarui = o.dibuat_pada;
      DB.insert('Pengguna', [o]);
      catat_(ctx, 'GURU_TAMBAH', 'Pengguna', o.id, o.username + ' • ' + o.peran);
    }
    // penugasan (opsional): ganti seluruh penugasan guru ini untuk tahun ajaran aktif
    if (Array.isArray(d.penugasan)) {
      var ta = setting_('tahun_ajaran');
      DB.remove('Penugasan', function (p) { return p.id_guru === o.id && p.tahun_ajaran === ta; });
      var baru = d.penugasan.filter(function (p) { return DB.byId('Mapel', p.id_mapel) && DB.byId('Kelas', p.id_kelas); });
      if (baru.length) {
        var ids = idBaru_('Penugasan', baru.length);
        DB.insert('Penugasan', baru.map(function (p, i) { return { id: ids[i], id_guru: o.id, id_mapel: p.id_mapel, id_kelas: p.id_kelas, tahun_ajaran: ta, diperbarui: nowIso_() }; }));
      }
    }
    return ok_({ akun: tanpaRahasia_(DB.byId('Pengguna', o.id)), sandiSementara: sandiBaru || '' }, sandiBaru ? 'Akun dibuat. Berikan sandi sementara kepada guru — wajib diganti saat masuk pertama.' : 'Akun diperbarui.');
  });
  return res;
}
function apiGuruResetSandi_(ctx, d) {
  var u = DB.byId('Pengguna', d.id); if (!u) return fail_('Akun tidak ditemukan.');
  var sandi = sandiAcak_(10), salt = Utilities.getUuid();
  withLock_(function () { DB.update('Pengguna', [{ id: u.id, salt: salt, hash_sandi: hashPass_(sandi, salt), harus_ganti: 'Y', diperbarui: nowIso_() }]); });
  cabutSesi_(u.id);
  CacheService.getScriptCache().removeAll(['lgk_' + u.username, 'lgg_' + u.username]);
  catat_(ctx, 'RESET_SANDI', 'Pengguna', u.id, u.username);
  return ok_({ sandiSementara: sandi, username: u.username }, 'Sandi direset. Sesi lama ' + u.nama + ' sudah diakhiri.');
}
function apiGuruStatus_(ctx, d) {
  var u = DB.byId('Pengguna', d.id); if (!u) return fail_('Akun tidak ditemukan.');
  var st = d.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
  if (u.id === ctx.me.id && st === 'Nonaktif') return fail_('Anda tidak bisa menonaktifkan akun sendiri.');
  if (st === 'Nonaktif' && u.peran === 'ADMIN' && DB.all('Pengguna').filter(function (x) { return x.peran === 'ADMIN' && x.status === 'Aktif'; }).length <= 1) return fail_('Minimal harus ada satu Admin aktif.');
  withLock_(function () { DB.update('Pengguna', [{ id: u.id, status: st, diperbarui: nowIso_() }]); });
  if (st === 'Nonaktif') cabutSesi_(u.id);
  catat_(ctx, 'GURU_STATUS', 'Pengguna', u.id, st);
  return ok_(null, u.nama + (st === 'Aktif' ? ' diaktifkan.' : ' dinonaktifkan dan langsung keluar dari semua perangkat.'));
}

/* ============================== PENGATURAN ============================== */
function apiPengaturanSimpan_(ctx, d) {
  var masuk = d.data || {}, ubah = {}, galat = '';
  Object.keys(masuk).forEach(function (k) {
    if (!(k in PENGATURAN_AWAL)) return;
    var v = String(masuk[k] == null ? '' : masuk[k]).trim();
    if (/^warna_/.test(k) && !/^#[0-9a-fA-F]{6}$/.test(v)) galat = 'Warna harus format #RRGGBB.';
    if (k === 'logo' && v && (!/^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(v) || v.length > 48000)) galat = 'Logo harus gambar (PNG/JPG/WEBP) maks. ±35 KB setelah diperkecil.';
    if ((k === 'kkm_bawaan' || k === 'foto_resolusi' || k === 'foto_retensi_bulan' || k === 'massal_paralel') && !/^\d+$/.test(v)) galat = 'Isian angka tidak valid (' + k + ').';
    if (k === 'foto_kualitas' && !(Number(v) >= 0.3 && Number(v) <= 0.95)) galat = 'Kualitas foto 0,3–0,95.';
    if (k === 'app_url' && v && !/^https:\/\//.test(v)) galat = 'Alamat aplikasi harus diawali https://';
    ubah[k] = k === 'logo' ? v : potong_(v, 300);
  });
  if (galat) return fail_(galat);
  if (!Object.keys(ubah).length) return fail_('Tidak ada perubahan.');
  withLock_(function () {
    var ada = {}; DB.all('Pengaturan', { segar: true }).forEach(function (r) { ada[r.kunci] = true; });
    var upd = [], ins = [];
    Object.keys(ubah).forEach(function (k) { (ada[k] ? upd : ins).push({ kunci: k, nilai: ubah[k], diperbarui: nowIso_() }); });
    if (upd.length) DB.update('Pengaturan', upd);
    if (ins.length) DB.insert('Pengaturan', ins);
  });
  delete _DBM._set;
  catat_(ctx, 'PENGATURAN', 'Pengaturan', '', Object.keys(ubah).filter(function (k) { return k !== 'logo'; }).map(function (k) { return k + '=' + potong_(ubah[k], 40); }).join(', ') + (ubah.logo !== undefined ? ', logo diperbarui' : ''));
  return ok_(pengaturan_(), 'Pengaturan disimpan.');
}

function apiSistemStatus_(ctx) {
  var u = DB.all('Pengguna'), c = CacheService.getScriptCache(), warm = null;
  try { warm = JSON.parse(c.get('warm_last') || 'null'); } catch (e) { }
  var trig = [];
  try { trig = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }); } catch (e) { }
  var ai = [];
  try { ai = aiDaftar_().filter(function (p) { return p.aktif && p.punyaKunci; }).map(function (p) { return p.penyedia; }); } catch (e) { }
  var rh = ringkasHasil_();
  return ok_({
    guruAktif: u.filter(function (x) { return x.peran === 'GURU' && x.status === 'Aktif'; }).length,
    adminAktif: u.filter(function (x) { return x.peran === 'ADMIN' && x.status === 'Aktif'; }).length,
    siswa: DB.count('Siswa'), kelas: DB.count('Kelas'), ujian: DB.count('Ujian'), hasil: rh.r.length,
    foto: { jumlah: num_(prop_('FOTO_JUMLAH', '0')), bytes: num_(prop_('FOTO_BYTES', '0')) },
    aiAktif: ai, warm: warm, trigger: trig, keepWarm: prop_('KEEP_WARM', 'on') !== 'off', versi: APP.VERSI,
    spreadsheetUrl: 'https://docs.google.com/spreadsheets/d/' + prop_('SPREADSHEET_ID'), driveUrl: 'https://drive.google.com/drive/folders/' + prop_('ROOT_FOLDER_ID')
  });
}

;
/* ======================= Ujian.gs ======================= */
/**
 * Ujian.gs — Ujian & kunci jawaban, template LJK, hasil pemindaian (simpan/koreksi/final/foto),
 * rekap nilai, riwayat aktivitas, dan dashboard.
 * Prinsip data: satu baris per hasil scan; jawaban disimpan sebagai teks ringkas ("AB-*C…"):
 *   huruf = pilihan, '-' = kosong, '*' = ganda.
 */
var STATUS_UJIAN = ['Draf', 'Aktif', 'Selesai', 'Arsip'];

/* ============================== PENILAIAN ============================== */
function normJawaban_(s, n, opsi) {
  var hur = 'ABCDE'.slice(0, opsi === 4 ? 4 : 5), out = '';
  s = String(s || '').toUpperCase();
  for (var i = 0; i < n; i++) { var c = s.charAt(i); out += c && (hur.indexOf(c) > -1 || c === '*') ? c : '-'; }
  return out;
}
function bobotArr_(u) {
  var b = String(u.bobot || '').trim();
  if (!b) return null;
  return b.split(',').map(function (x) { var n = Number(x); return isFinite(n) && n >= 0 ? n : 1; });
}
/** Sama persis dengan OMR.nilai() di frontend. */
function hitungNilai_(jawaban, kunci, bobot) {
  var n = kunci.length, benar = 0, salah = 0, kosong = 0, bb = 0, tb = 0;
  for (var i = 0; i < n; i++) {
    var w = bobot && bobot[i] != null ? bobot[i] : 1; tb += w;
    var j = jawaban.charAt(i) || '-';
    if (j === '-') kosong++; else if (j === kunci.charAt(i)) { benar++; bb += w; } else salah++;
  }
  return { benar: benar, salah: salah, kosong: kosong, nilai: tb ? Math.round(bb / tb * 1000) / 10 : 0 };
}
function jmlBeda_(a, b) { var n = 0; for (var i = 0; i < Math.max(a.length, b.length); i++) if (a.charAt(i) !== b.charAt(i)) n++; return n; }

/* ============================ RINGKASAN HASIL ============================ */
/** Semua hasil dalam bentuk ringkas (tanpa string jawaban) — dipakai dashboard, rekap, daftar ujian.
 *  Baris: [id_ujian, id_siswa, nilai, benar, salah, kosong, status, waktu_scan, koreksi, sumber, id] */
function ringkasHasil_() {
  return memo_('ringkas', ['tbl_HasilScan'], 21600, function () {
    var sh = sheet_('HasilScan'), h = header_('HasilScan'), last = sh.getLastRow(), r = [];
    if (last > 1) {
      var I = function (k) { return h.indexOf(k); };
      sh.getRange(2, 1, last - 1, h.length).getValues().forEach(function (b) {
        if (!b[0]) return;
        r.push([String(b[I('id_ujian')]), String(b[I('id_siswa')]), num_(b[I('nilai')]), num_(b[I('jml_benar')]), num_(b[I('jml_salah')]), num_(b[I('jml_kosong')]),
          String(b[I('status')]), b[I('waktu_scan')] instanceof Date ? b[I('waktu_scan')].toISOString() : String(b[I('waktu_scan')]), num_(b[I('jml_koreksi_manual')]), String(b[I('sumber')]), String(b[0])]);
      });
    }
    return { r: r };
  });
}
/** Hasil lengkap satu ujian (memo per ujian; dibaca lewat TextFinder, tidak membaca seluruh sheet). */
function hasilUjian_(idUjian) {
  return memo_('hu_' + idUjian, ['hu_' + idUjian], 21600, function () {
    return DB.where('HasilScan', 'id_ujian', idUjian).map(function (x) { return x.obj; });
  });
}
function ujianDalamLingkup_(me) { return DB.all('Ujian').filter(function (u) { return me.peran === 'ADMIN' || u.id_guru === me.id; }); }

/* ================================ UJIAN ================================ */
function apiUjianList_(ctx) {
  var daftar = ujianDalamLingkup_(ctx.me), ada = {};
  daftar.forEach(function (u) { ada[u.id] = { total: 0, final: 0, draf: 0, jml: 0, terakhir: '' }; });
  ringkasHasil_().r.forEach(function (h) {
    var s = ada[h[0]]; if (!s) return;
    s.total++; if (h[6] === 'Final') { s.final++; s.jml += h[2]; } else s.draf++;
    if (h[7] > s.terakhir) s.terakhir = h[7];
  });
  Object.keys(ada).forEach(function (k) { var s = ada[k]; s.rata = s.final ? bulat1_(s.jml / s.final) : null; delete s.jml; });
  return ok_({ ujian: daftar, ringkas: ada });
}

function apiUjianSimpan_(ctx, d) {
  var L = lingkup_(ctx.me), p = pengaturan_();
  var o = {
    id: trim_(d.id), nama_ujian: potong_(trim_(d.nama_ujian), 120), id_mapel: trim_(d.id_mapel), id_kelas: trim_(d.id_kelas),
    tanggal: trim_(d.tanggal) || today_(), id_jenis: trim_(d.id_jenis), id_template: trim_(d.id_template),
    jumlah_soal: Math.round(num_(d.jumlah_soal, 0)), jumlah_opsi: num_(d.jumlah_opsi, 5) === 4 ? 4 : 5,
    pakai_nis: d.pakai_nis === false || d.pakai_nis === 'N' ? 'N' : 'Y', digit_nis: Math.min(12, Math.max(4, Math.round(num_(d.digit_nis, 10)))),
    kolom_jawaban: Math.round(num_(d.kolom_jawaban, 0)), kkm: Math.min(100, Math.max(0, num_(d.kkm, num_(p.kkm_bawaan, 75)))),
    status: STATUS_UJIAN.indexOf(d.status) > -1 ? d.status : 'Draf', tahun_ajaran: trim_(d.tahun_ajaran) || p.tahun_ajaran, semester: trim_(d.semester) || p.semester
  };
  if (o.nama_ujian.length < 3) return fail_('Nama ujian minimal 3 karakter.');
  if (!DB.byId('Mapel', o.id_mapel)) return fail_('Pilih mata pelajaran.');
  if (!DB.byId('Kelas', o.id_kelas)) return fail_('Pilih kelas.');
  if (!bolehKelas_(L, o.id_kelas)) return fail_('Kelas ini bukan tanggung jawab Anda. Minta Admin menambah penugasan.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(o.tanggal)) return fail_('Tanggal ujian tidak valid.');
  if (o.jumlah_soal < 1 || o.jumlah_soal > 120) return fail_('Jumlah soal 1–120.');
  o.kunci = normJawaban_(String(d.kunci || '').replace(/[\s,;]/g, ''), o.jumlah_soal, o.jumlah_opsi).replace(/\*/g, '-');
  var bobot = String(d.bobot || '').trim();
  if (bobot) {
    var arr = bobot.split(',').map(function (x) { return x.trim(); });
    if (arr.length !== o.jumlah_soal || arr.some(function (x) { return !(Number(x) >= 0) || x === ''; })) return fail_('Bobot harus ' + o.jumlah_soal + ' angka ≥ 0 dipisah koma (atau kosongkan = semua 1).');
    o.bobot = arr.every(function (x) { return Number(x) === 1; }) ? '' : arr.join(',');
  } else o.bobot = '';
  if (o.status !== 'Draf' && o.kunci.indexOf('-') > -1) return fail_('Kunci jawaban belum lengkap (soal no. ' + (o.kunci.indexOf('-') + 1) + '). Simpan sebagai Draf dulu.');
  o.id_guru = ctx.me.peran === 'ADMIN' && d.id_guru && DB.byId('Pengguna', d.id_guru) ? d.id_guru : null;

  return withLock_(function () {
    if (o.id) {
      var lama = ujianMilik_(ctx, o.id, true);
      o.id_guru = o.id_guru || lama.id_guru;
      var hasil = hasilUjian_(o.id), adaHasil = hasil.length > 0;
      var ubahTata = ['jumlah_soal', 'jumlah_opsi', 'pakai_nis', 'digit_nis', 'kolom_jawaban'].some(function (k) { return String(lama[k]) !== String(o[k]); });
      if (adaHasil && ubahTata) return fail_('Tata letak LJK (jumlah soal/opsi/NIS) tidak bisa diubah karena sudah ada ' + hasil.length + ' hasil scan.');
      var ubahKunci = lama.kunci !== o.kunci || String(lama.bobot) !== String(o.bobot);
      if (adaHasil && ubahKunci && !d.hitungUlang) return fail_('Ujian ini sudah punya ' + hasil.length + ' hasil. Mengubah kunci/bobot akan menghitung ulang semua nilai.', { code: 'KONFIRMASI_HITUNG_ULANG', jumlah: hasil.length });
      o.diperbarui = nowIso_();
      DB.update('Ujian', [o]);
      var jmlUlang = 0;
      if (adaHasil && ubahKunci) {
        var bb = o.bobot ? o.bobot.split(',').map(Number) : null;
        var tulis = DB.where('HasilScan', 'id_ujian', o.id).map(function (x) {
          var s = hitungNilai_(x.obj.jawaban_final, o.kunci, bb);
          x.obj.jml_benar = s.benar; x.obj.jml_salah = s.salah; x.obj.jml_kosong = s.kosong; x.obj.nilai = s.nilai; x.obj.diperbarui = nowIso_();
          return x;
        });
        tulisBarisBanyak_('HasilScan', tulis); jmlUlang = tulis.length; bump_('hu_' + o.id);
      }
      catat_(ctx, ubahKunci ? 'KUNCI_UBAH' : 'UJIAN_UBAH', 'Ujian', o.id, o.nama_ujian + (jmlUlang ? ' • ' + jmlUlang + ' nilai dihitung ulang' : ''));
      return ok_(DB.byId('Ujian', o.id), jmlUlang ? 'Ujian disimpan. ' + jmlUlang + ' nilai dihitung ulang.' : 'Ujian disimpan.');
    }
    o.id = idBaru_('Ujian'); o.id_guru = o.id_guru || ctx.me.id; o.dibuat_pada = nowIso_(); o.diperbarui = o.dibuat_pada;
    DB.insert('Ujian', [o]);
    catat_(ctx, 'UJIAN_TAMBAH', 'Ujian', o.id, o.nama_ujian);
    return ok_(DB.byId('Ujian', o.id), 'Ujian dibuat.');
  });
}
function adaFinal_(idUjian) { return hasilUjian_(idUjian).some(function (h) { return h.status === 'Final'; }); }
function apiUjianStatus_(ctx, d) {
  var u = ujianMilik_(ctx, d.id), st = d.status;
  if (STATUS_UJIAN.indexOf(st) < 0) return fail_('Status tidak dikenal.');
  if (st === 'Arsip' && ctx.me.peran !== 'ADMIN' && adaFinal_(u.id)) return fail_('Ujian yang sudah punya hasil final hanya bisa diarsipkan Admin.');
  if ((st === 'Aktif' || st === 'Selesai') && u.kunci.indexOf('-') > -1) return fail_('Lengkapi kunci jawaban dulu.');
  withLock_(function () { DB.update('Ujian', [{ id: u.id, status: st, diperbarui: nowIso_() }]); });
  catat_(ctx, 'UJIAN_STATUS', 'Ujian', u.id, u.status + ' → ' + st);
  return ok_(null, 'Status ujian: ' + st + '.');
}
function apiUjianHapus_(ctx, d) {
  var u = ujianMilik_(ctx, d.id), hasil = hasilUjian_(u.id);
  if (ctx.me.peran !== 'ADMIN' && hasil.some(function (h) { return h.status === 'Final'; })) return fail_('Ujian sudah punya hasil final. Hanya Admin yang bisa menghapusnya.');
  withLock_(function () {
    DB.remove('HasilScan', function (h) { return h.id_ujian === u.id; });
    DB.remove('Ujian', function (x) { return x.id === u.id; });
    bump_('hu_' + u.id);
  });
  var foto = hasil.filter(function (h) { return h.id_file_foto; }).slice(0, 150);
  foto.forEach(function (h) { try { DriveApp.getFileById(h.id_file_foto).setTrashed(true); } catch (e) { } });
  catat_(ctx, 'UJIAN_HAPUS', 'Ujian', u.id, u.nama_ujian + ' • ' + hasil.length + ' hasil ikut terhapus');
  return ok_(null, 'Ujian dihapus' + (hasil.length ? ' beserta ' + hasil.length + ' hasil.' : '.'));
}

/* ============================== TEMPLATE LJK ============================== */
function apiTemplateSimpan_(ctx, d) {
  var o = { id: trim_(d.id), nama: potong_(trim_(d.nama), 80), jumlah_soal: Math.round(num_(d.jumlah_soal, 40)), jumlah_opsi: num_(d.jumlah_opsi, 5) === 4 ? 4 : 5,
    pakai_nis: d.pakai_nis === false || d.pakai_nis === 'N' ? 'N' : 'Y', digit_nis: Math.min(12, Math.max(4, Math.round(num_(d.digit_nis, 10)))), kolom_jawaban: Math.round(num_(d.kolom_jawaban, 0)), status: 'Aktif', diperbarui: nowIso_() };
  if (o.nama.length < 3) return fail_('Nama template minimal 3 karakter.');
  if (o.jumlah_soal < 1 || o.jumlah_soal > 120) return fail_('Jumlah soal 1–120.');
  return withLock_(function () {
    if (o.id) {
      var lama = DB.byId('TemplateLJK', o.id); if (!lama) return fail_('Template tidak ditemukan.');
      if (ctx.me.peran !== 'ADMIN' && lama.dibuat_oleh !== ctx.me.id) return fail_('Template ini milik pengguna lain.');
      DB.update('TemplateLJK', [o]); catat_(ctx, 'TEMPLATE_UBAH', 'TemplateLJK', o.id, o.nama);
    } else {
      o.id = idBaru_('TemplateLJK'); o.dibuat_oleh = ctx.me.id; o.dibuat_pada = nowIso_();
      DB.insert('TemplateLJK', [o]); catat_(ctx, 'TEMPLATE_TAMBAH', 'TemplateLJK', o.id, o.nama);
    }
    return ok_(DB.byId('TemplateLJK', o.id), 'Template disimpan.');
  });
}
function apiTemplateHapus_(ctx, d) {
  var t = DB.byId('TemplateLJK', d.id); if (!t) return fail_('Template tidak ditemukan.');
  if (ctx.me.peran !== 'ADMIN' && t.dibuat_oleh !== ctx.me.id) return fail_('Template ini milik pengguna lain.');
  var dipakai = DB.all('Ujian').some(function (u) { return u.id_template === t.id; });
  withLock_(function () {
    if (dipakai) DB.update('TemplateLJK', [{ id: t.id, status: 'Nonaktif', diperbarui: nowIso_() }]);
    else DB.remove('TemplateLJK', function (x) { return x.id === t.id; });
  });
  catat_(ctx, 'TEMPLATE_HAPUS', 'TemplateLJK', t.id, t.nama);
  return ok_(null, dipakai ? 'Template dipakai ujian, jadi dinonaktifkan (tidak muncul di pilihan).' : 'Template dihapus.');
}

/* ================================ HASIL ================================ */
function apiHasilList_(ctx, d) {
  var u = ujianMilik_(ctx, d.id_ujian);
  var rows = hasilUjian_(u.id).map(function (h) {
    return { id: h.id, id_siswa: h.id_siswa, terdeteksi: h.jawaban_terdeteksi, jawaban: h.jawaban_final, benar: h.jml_benar, salah: h.jml_salah, kosong: h.jml_kosong,
      nilai: h.nilai, status: h.status, foto: !!h.id_file_foto, koreksi: h.jml_koreksi_manual, sumber: h.sumber, yakin: h.keyakinan, nis: h.nis_terbaca, waktu: h.waktu_scan };
  });
  return ok_({ ujian: u, hasil: rows });
}

/** Folder Drive Foto/<tahun ajaran>/<id ujian> (ID dicache). */
function folderFoto_(u) {
  var c = CacheService.getScriptCache(), k = 'fld_' + u.id, id = c.get(k);
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { } }
  var root = DriveApp.getFolderById(prop_('FOLDER_FOTO'));
  var ta = String(u.tahun_ajaran || 'Umum').replace(/\//g, '-');
  var f = withLock_(function () {
    var it = root.getFoldersByName(ta), fta = it.hasNext() ? it.next() : root.createFolder(ta);
    var it2 = fta.getFoldersByName(u.id), fu = it2.hasNext() ? it2.next() : fta.createFolder(u.id);
    return fu;
  });
  c.put(k, f.getId(), 21600);
  return f;
}
function simpanFoto_(u, b64, mime, nama) {
  if (!b64 || setting_('foto_simpan', 'Y') !== 'Y') return null;
  var bytes = Utilities.base64Decode(String(b64).replace(/^data:[^,]+,/, ''));
  if (bytes.length > 4 * 1024 * 1024) throw GalatPengguna_('Foto terlalu besar (maks. 4 MB). Perkecil resolusi di Pengaturan.');
  var f = folderFoto_(u).createFile(Utilities.newBlob(bytes, mime || 'image/jpeg', nama));
  return { id: f.getId(), bytes: bytes.length };
}
function tambahStatFoto_(jml, bytes) {
  setProps_({ FOTO_JUMLAH: String(num_(prop_('FOTO_JUMLAH', '0')) + jml), FOTO_BYTES: String(num_(prop_('FOTO_BYTES', '0')) + bytes) });
}
/** Tulis banyak baris yang nomor barisnya sudah diketahui — dikelompokkan per blok bersebelahan. */
function tulisBarisBanyak_(t, list) {
  if (!list.length) return;
  var sh = sheet_(t), h = header_(t);
  list.sort(function (a, b) { return a.row - b.row; });
  var i = 0;
  while (i < list.length) {
    var j = i; while (j + 1 < list.length && list[j + 1].row === list[j].row + 1) j++;
    sh.getRange(list[i].row, 1, j - i + 1, h.length).setValues(list.slice(i, j + 1).map(function (x) { return kePerBaris_(t, h, x.obj); }));
    i = j + 1;
  }
  DB.sudahTulis(t);
}

/**
 * Simpan banyak hasil sekaligus. item: {id_ujian, id_siswa, jawaban_terdeteksi, jawaban_final, status,
 * foto (base64 JPEG), sumber (KAMERA/UNGGAH/AI/MANUAL), keyakinan, nis_terbaca, timpa}
 */
function simpanHasilInti_(ctx, items) {
  var hasil = [], siap = [];
  items.forEach(function (it, i) {
    try {
      var u = ujianMilik_(ctx, it.id_ujian, true);
      if (u.kunci.indexOf('-') > -1) throw GalatPengguna_('Kunci jawaban ujian belum lengkap.');
      var s = DB.byId('Siswa', it.id_siswa);
      if (!s) throw GalatPengguna_('Pilih siswa terlebih dahulu.');
      if (s.id_kelas !== u.id_kelas) throw GalatPengguna_(s.nama_lengkap + ' bukan anggota kelas ujian ini.');
      var n = u.jumlah_soal, o = u.jumlah_opsi;
      var det = normJawaban_(it.jawaban_terdeteksi || it.jawaban_final, n, o), fin = normJawaban_(it.jawaban_final || it.jawaban_terdeteksi, n, o);
      var skor = hitungNilai_(fin, u.kunci, bobotArr_(u));
      siap.push({ i: i, u: u, s: s, it: it, obj: {
        id_ujian: u.id, id_siswa: s.id, jawaban_terdeteksi: det, jawaban_final: fin, jml_benar: skor.benar, jml_salah: skor.salah, jml_kosong: skor.kosong, nilai: skor.nilai,
        status: it.status === 'Final' ? 'Final' : 'Draf', jml_koreksi_manual: jmlBeda_(det, fin), sumber: ['KAMERA', 'UNGGAH', 'AI', 'MANUAL'].indexOf(it.sumber) > -1 ? it.sumber : 'KAMERA',
        keyakinan: Math.round(num_(it.keyakinan, 0) * 100) / 100, nis_terbaca: potong_(trim_(it.nis_terbaca), 14), id_guru: ctx.me.id, waktu_scan: nowIso_(), diperbarui: nowIso_() } });
      hasil[i] = null;
    } catch (e) { if (!e.pengguna) throw e; hasil[i] = { ok: false, pesan: e.message }; }
  });
  // Foto disimpan DI LUAR kunci (Drive lambat) — tidak menahan guru lain.
  var fotoBaru = { n: 0, b: 0 };
  siap.forEach(function (x) {
    if (!x.it.foto) return;
    try { var f = simpanFoto_(x.u, x.it.foto, x.it.mime, x.u.id + '_' + (x.s.nisn || x.s.nis || x.s.id) + '_' + Date.now() + '.jpg'); if (f) { x.obj.id_file_foto = f.id; fotoBaru.n++; fotoBaru.b += f.bytes; } }
    catch (e) { if (e.pengguna) { hasil[x.i] = { ok: false, pesan: e.message }; x.batal = true; } else console.warn('Foto gagal: ' + e.message); }
  });
  var buangFoto = [];
  withLock_(function () {
    var perUjian = {};
    siap.forEach(function (x) {
      if (x.batal) return;
      if (!perUjian[x.u.id]) { perUjian[x.u.id] = {}; DB.where('HasilScan', 'id_ujian', x.u.id).forEach(function (w) { perUjian[x.u.id][w.obj.id_siswa] = w; }); }
      var ada = perUjian[x.u.id][x.s.id];
      if (ada && !x.it.timpa) {
        hasil[x.i] = { ok: false, kode: 'DUPLIKAT', pesan: x.s.nama_lengkap + ' sudah punya hasil (' + ada.obj.nilai + ', ' + ada.obj.status + ').', lama: { id: ada.obj.id, nilai: ada.obj.nilai, status: ada.obj.status } };
        if (x.obj.id_file_foto) buangFoto.push(x.obj.id_file_foto);
        x.batal = true; return;
      }
      if (ada) {
        if (ada.obj.status === 'Final' && x.obj.status !== 'Final') x.obj.status = 'Final';
        x.obj.id = ada.obj.id; if (!x.obj.id_file_foto) x.obj.id_file_foto = ada.obj.id_file_foto; else if (ada.obj.id_file_foto) buangFoto.push(ada.obj.id_file_foto);
        x.row = ada.row; x.lama = ada.obj;
      }
    });
    var baru = siap.filter(function (x) { return !x.batal && !x.row; }), timpa = siap.filter(function (x) { return !x.batal && x.row; });
    if (baru.length) {
      var ids = idBaru_('HasilScan', baru.length);
      baru.forEach(function (x, k) { x.obj.id = ids[k]; });
      DB.insert('HasilScan', baru.map(function (x) { return x.obj; }));
    }
    if (timpa.length) tulisBarisBanyak_('HasilScan', timpa.map(function (x) { return { row: x.row, obj: x.obj }; }));
    var lingkup = {}; siap.forEach(function (x) { if (!x.batal) lingkup[x.u.id] = 1; });
    Object.keys(lingkup).forEach(function (id) { bump_('hu_' + id); });
    if (fotoBaru.n) tambahStatFoto_(fotoBaru.n, fotoBaru.b);
    siap.forEach(function (x) {
      if (x.batal) return;
      hasil[x.i] = { ok: true, id: x.obj.id, nilai: x.obj.nilai, benar: x.obj.jml_benar, salah: x.obj.jml_salah, kosong: x.obj.jml_kosong, status: x.obj.status, ditimpa: !!x.row };
      catat_(ctx, x.row ? 'HASIL_TIMPA' : 'HASIL_SIMPAN', 'HasilScan', x.obj.id,
        x.s.nama_lengkap + ' • ' + x.u.nama_ujian + ' • nilai ' + x.obj.nilai + ' • ' + x.obj.status + ' • ' + x.obj.sumber + (x.obj.jml_koreksi_manual ? ' • ' + x.obj.jml_koreksi_manual + ' koreksi manual' : '') + (x.lama ? ' (sebelumnya ' + x.lama.nilai + ')' : ''));
    });
  });
  buangFoto.forEach(function (id) { try { DriveApp.getFileById(id).setTrashed(true); } catch (e) { } });
  return hasil;
}
function apiHasilSimpan_(ctx, d) {
  var r = simpanHasilInti_(ctx, [d])[0];
  return r.ok ? ok_(r, r.ditimpa ? 'Hasil diperbarui (nilai ' + r.nilai + ').' : 'Tersimpan • nilai ' + r.nilai + '.') : fail_(r.pesan, { code: r.kode || '', lama: r.lama || null });
}
function apiHasilSimpanBanyak_(ctx, d) {
  var items = (d.items || []).slice(0, 8);
  if (!items.length) return fail_('Tidak ada hasil untuk disimpan.');
  var r = simpanHasilInti_(ctx, items), n = r.filter(function (x) { return x && x.ok; }).length;
  return ok_(r, n + ' dari ' + items.length + ' hasil tersimpan.');
}
function cariHasil_(ctx, id) {
  var w = DB.where('HasilScan', 'id', id)[0];
  if (!w) throw GalatPengguna_('Hasil tidak ditemukan.');
  var u = ujianMilik_(ctx, w.obj.id_ujian);
  return { w: w, u: u };
}
function apiHasilKoreksi_(ctx, d) {
  var x = cariHasil_(ctx, d.id), u = x.u, lama = x.w.obj;
  if (u.status === 'Arsip') return fail_('Ujian sudah diarsipkan.');
  var fin = normJawaban_(d.jawaban_final, u.jumlah_soal, u.jumlah_opsi), skor = hitungNilai_(fin, u.kunci, bobotArr_(u));
  var beda = [];
  for (var i = 0; i < fin.length; i++) if (fin.charAt(i) !== lama.jawaban_final.charAt(i)) beda.push((i + 1) + ': ' + lama.jawaban_final.charAt(i) + '→' + fin.charAt(i));
  var o = Object.assign({}, lama, { jawaban_final: fin, jml_benar: skor.benar, jml_salah: skor.salah, jml_kosong: skor.kosong, nilai: skor.nilai,
    jml_koreksi_manual: jmlBeda_(lama.jawaban_terdeteksi, fin), status: d.status === 'Final' || lama.status === 'Final' ? 'Final' : 'Draf', diperbarui: nowIso_() });
  if (d.id_siswa && d.id_siswa !== lama.id_siswa) {
    var s = DB.byId('Siswa', d.id_siswa);
    if (!s || s.id_kelas !== u.id_kelas) return fail_('Siswa tidak valid untuk kelas ujian ini.');
    if (hasilUjian_(u.id).some(function (h) { return h.id_siswa === s.id && h.id !== lama.id; })) return fail_(s.nama_lengkap + ' sudah punya hasil di ujian ini.');
    o.id_siswa = s.id; beda.push('siswa ' + lama.id_siswa + '→' + s.id);
  }
  withLock_(function () {
    var segar = DB.where('HasilScan', 'id', d.id)[0]; if (!segar) throw GalatPengguna_('Hasil sudah dihapus.');
    DB.tulisBaris('HasilScan', segar.row, o); bump_('hu_' + u.id);
  });
  catat_(ctx, 'HASIL_KOREKSI', 'HasilScan', d.id, 'Nilai ' + lama.nilai + ' → ' + o.nilai + (beda.length ? ' • No ' + beda.slice(0, 25).join(', ') : '') + (o.status !== lama.status ? ' • ' + o.status : ''));
  return ok_({ id: d.id, nilai: o.nilai, benar: o.jml_benar, salah: o.jml_salah, kosong: o.jml_kosong, status: o.status }, 'Koreksi disimpan • nilai ' + o.nilai + '.');
}
function apiHasilFinalkan_(ctx, d) {
  var u = ujianMilik_(ctx, d.id_ujian, true), pilih = d.ids ? [].concat(d.ids) : null;
  var n = 0;
  withLock_(function () {
    var list = DB.where('HasilScan', 'id_ujian', u.id).filter(function (w) { return w.obj.status !== 'Final' && (!pilih || pilih.indexOf(w.obj.id) > -1); });
    list.forEach(function (w) { w.obj.status = 'Final'; w.obj.diperbarui = nowIso_(); });
    tulisBarisBanyak_('HasilScan', list); n = list.length; bump_('hu_' + u.id);
  });
  catat_(ctx, 'HASIL_FINAL', 'Ujian', u.id, n + ' hasil difinalkan');
  return ok_({ jumlah: n }, n + ' hasil difinalkan.');
}
function apiHasilHapus_(ctx, d) {
  var x = cariHasil_(ctx, d.id);
  if (ctx.me.peran !== 'ADMIN' && x.w.obj.status === 'Final') return fail_('Hasil final hanya bisa dihapus Admin.');
  withLock_(function () { DB.remove('HasilScan', function (h) { return h.id === d.id; }); bump_('hu_' + x.u.id); });
  if (x.w.obj.id_file_foto) { try { DriveApp.getFileById(x.w.obj.id_file_foto).setTrashed(true); } catch (e) { } }
  catat_(ctx, 'HASIL_HAPUS', 'HasilScan', d.id, x.u.nama_ujian + ' • ' + x.w.obj.id_siswa + ' • nilai ' + x.w.obj.nilai);
  return ok_(null, 'Hasil dihapus.');
}
/** Foto bukti diambil lewat API (file Drive tetap privat, tidak perlu dibagikan publik). */
function apiHasilFoto_(ctx, d) {
  var x = cariHasil_(ctx, d.id);
  if (!x.w.obj.id_file_foto) return fail_('Hasil ini tidak menyimpan foto.');
  try {
    var b = DriveApp.getFileById(x.w.obj.id_file_foto).getBlob();
    return ok_({ mime: b.getContentType(), data: Utilities.base64Encode(b.getBytes()) });
  } catch (e) { return fail_('Foto tidak ditemukan di Drive (mungkin sudah dihapus oleh aturan penyimpanan).'); }
}

/* ================================ REKAP ================================ */
function apiRekap_(ctx) {
  var u = {}; ujianDalamLingkup_(ctx.me).forEach(function (x) { u[x.id] = 1; });
  var rows = ringkasHasil_().r.filter(function (h) { return u[h[0]]; });
  return ok_({ kolom: ['id_ujian', 'id_siswa', 'nilai', 'benar', 'salah', 'kosong', 'status', 'waktu', 'koreksi', 'sumber', 'id'], rows: rows });
}

/* =============================== RIWAYAT =============================== */
function apiRiwayat_(ctx, d) {
  var sh = sheet_('RiwayatAktivitas'), last = sh.getLastRow(), n = Math.min(Math.max(num_(d.limit, 400), 50), 1500);
  if (last < 2) return ok_([]);
  var mulai = Math.max(2, last - n + 1), h = header_('RiwayatAktivitas');
  var rows = sh.getRange(mulai, 1, last - mulai + 1, h.length).getValues().map(function (b) { return keObjek_('RiwayatAktivitas', h, b); }).reverse();
  if (ctx.me.peran !== 'ADMIN') rows = rows.filter(function (r) { return r.id_user === ctx.me.id; });
  return ok_(rows);
}

/* =============================== DASHBOARD =============================== */
function apiDashboard_(ctx, d) {
  var ta = trim_(d.tahun_ajaran) || setting_('tahun_ajaran'), sm = trim_(d.semester);
  return ok_(memo_('dash_' + ctx.me.id + '_' + ta + '_' + sm, ['dash', 'tbl_HasilScan', 'tbl_Ujian', 'tbl_Siswa', 'tbl_Kelas', 'tbl_Mapel'], 900, function () { return hitungDashboard_(ctx.me, ta, sm); }));
}
function hitungDashboard_(me, ta, sm) {
  var uj = ujianDalamLingkup_(me).filter(function (u) { return (!ta || u.tahun_ajaran === ta) && (!sm || u.semester === sm); });
  var U = {}; uj.forEach(function (u) { U[u.id] = u; });
  var H = ringkasHasil_().r.filter(function (h) { return U[h[0]]; });
  var F = H.filter(function (h) { return h[6] === 'Final'; });
  var minggu = Date.now() - 7 * 864e5, bulan = Date.now() - 30 * 864e5;
  var rata = F.length ? bulat1_(F.reduce(function (a, h) { return a + h[2]; }, 0) / F.length) : null;
  var tuntas = F.filter(function (h) { return h[2] >= num_(U[h[0]].kkm, 75); }).length;
  var siswaSet = {}; H.forEach(function (h) { siswaSet[h[1]] = 1; });
  var band = [0, 0, 0, 0];
  F.forEach(function (h) { band[h[2] >= 85 ? 0 : h[2] >= 75 ? 1 : h[2] >= 60 ? 2 : 3]++; });
  var M = {};
  F.forEach(function (h) { var k = U[h[0]].id_mapel; (M[k] = M[k] || { n: 0, j: 0 }); M[k].n++; M[k].j += h[2]; });
  var mapel = Object.keys(M).map(function (k) { var m = DB.byId('Mapel', k); return { id: k, nama: m ? m.nama_mapel : k, rata: bulat1_(M[k].j / M[k].n), n: M[k].n }; }).sort(function (a, b) { return b.rata - a.rata; });
  var terbaik = {};
  F.forEach(function (h) { if (!terbaik[h[1]] || h[2] > terbaik[h[1]].nilai) terbaik[h[1]] = { id_siswa: h[1], nilai: h[2], salah: h[4], id_ujian: h[0] }; });
  var top = Object.keys(terbaik).map(function (k) { return terbaik[k]; }).sort(function (a, b) { return b.nilai - a.nilai; }).slice(0, 5);
  var K = {};
  F.forEach(function (h) {
    var u = U[h[0]], k = (K[u.id_kelas] = K[u.id_kelas] || { n: 0, j: 0, t: 0, mx: null, mn: null, per: {} });
    k.n++; k.j += h[2]; if (h[2] >= num_(u.kkm, 75)) k.t++;
    k.mx = k.mx === null ? h[2] : Math.max(k.mx, h[2]); k.mn = k.mn === null ? h[2] : Math.min(k.mn, h[2]);
    (k.per[u.id] = k.per[u.id] || { n: 0, j: 0, tgl: u.tanggal }); k.per[u.id].n++; k.per[u.id].j += h[2];
  });
  var jmlSiswaKelas = {}; DB.all('Siswa').forEach(function (s) { if (s.status !== 'Nonaktif') jmlSiswaKelas[s.id_kelas] = (jmlSiswaKelas[s.id_kelas] || 0) + 1; });
  var kelas = Object.keys(K).map(function (id) {
    var k = K[id], kk = DB.byId('Kelas', id);
    var tren = Object.keys(k.per).map(function (u) { return k.per[u]; }).sort(function (a, b) { return a.tgl < b.tgl ? -1 : 1; }).slice(-6).map(function (p) { return bulat1_(p.j / p.n); });
    return { id: id, nama: kk ? kk.nama_kelas : id, siswa: jmlSiswaKelas[id] || 0, rata: bulat1_(k.j / k.n), ketuntasan: bulat1_(k.t / k.n * 100), tertinggi: k.mx, terendah: k.mn, tren: tren };
  }).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; });
  var akt = {};
  H.forEach(function (h) { var a = (akt[h[0]] = akt[h[0]] || { n: 0, draf: 0, terakhir: '' }); a.n++; if (h[6] !== 'Final') a.draf++; if (h[7] > a.terakhir) a.terakhir = h[7]; });
  var terakhir = Object.keys(akt).map(function (id) { var u = U[id]; return { id: id, nama: u.nama_ujian, id_kelas: u.id_kelas, lembar: akt[id].n, total: jmlSiswaKelas[u.id_kelas] || 0, status: akt[id].draf ? 'Draf' : 'Final', terakhir: akt[id].terakhir }; })
    .sort(function (a, b) { return a.terakhir < b.terakhir ? 1 : -1; }).slice(0, 6);
  var out = {
    kpi: { ujian: uj.length, ujianBaru: uj.filter(function (u) { return new Date(u.dibuat_pada).getTime() > bulan; }).length, siswa: Object.keys(siswaSet).length, hasil: H.length,
      hasilMinggu: H.filter(function (h) { return new Date(h[7]).getTime() > minggu; }).length, rata: rata, ketuntasan: F.length ? bulat1_(tuntas / F.length * 100) : null, final: F.length, draf: H.length - F.length },
    sebaran: band, mapel: mapel, top: top, kelas: kelas, terakhir: terakhir, tahun_ajaran: ta, semester: sm, dihitung: nowIso_()
  };
  if (me.peran === 'ADMIN') out.admin = { guruAktif: DB.all('Pengguna').filter(function (u) { return u.peran === 'GURU' && u.status === 'Aktif'; }).length, fotoBytes: num_(prop_('FOTO_BYTES', '0')), fotoJumlah: num_(prop_('FOTO_JUMLAH', '0')) };
  return out;
}

;
/* ======================= AI.gs ======================= */
/**
 * AI.gs — Modul Setup API AI multi-penyedia (skill: setup-ai-api)
 * Penyedia bawaan: Google Gemini, Groq, OpenRouter, Mistral + penyedia lain yang kompatibel format OpenAI.
 * - Kunci API di Script Properties (AI_KEY_<ID_AI>); tidak pernah ke Sheets, frontend, atau log.
 * - Urutan prioritas + failover otomatis; penyedia yang kena kuota/limit dijeda 10 menit.
 * - Model dipilih lewat dropdown: katalog rekomendasi (AI_PRESET) + daftar langsung dari API penyedia (/models).
 * Dipakai modul lain lewat: aiJalankan_(prompt, { gambar, mime, json }).
 */

/** 'gambar' bila aplikasi mengirim foto ke AI (OCR KTP/KK, struk, dokumen); 'teks' bila hanya teks. */
var AI_KEBUTUHAN = 'gambar';
var AI_JEDA_KUOTA_DTK = 600;          // penyedia yang kena kuota/limit dilewati dulu selama 10 menit
var AI_CACHE_MODEL_DTK = 21600;       // daftar model dari penyedia disimpan 6 jam
var AI_TABEL = 'Pengaturan_AI';
var AI_KOLOM_ = ['ID_AI', 'Penyedia', 'Model', 'Urutan_Prioritas', 'Status_Aktif', 'Pemakaian_Hari_Ini', 'Batas_Harian_Catatan',
  'Jenis_API', 'Endpoint', 'Tanggal_Pemakaian', 'Total_Berhasil', 'Total_Gagal', 'Rata_ms', 'Terakhir_Error', 'Diperbarui'];
function aiNamaApp_() { return (typeof APP !== 'undefined' && APP.NAMA) || 'Aplikasi GAS'; }
function aiTz_() { return (typeof APP !== 'undefined' && APP.TZ) || Session.getScriptTimeZone() || 'Asia/Jakarta'; }
function aiAppUrl_() { try { return (typeof setting_ === 'function' && setting_('app_url')) || 'https://github.io'; } catch (e) { return 'https://github.io'; } }

/** Katalog penyedia (dicek 25 Nov 2026). model[0] = bawaan saat setup; gambar = bisa membaca gambar. Perbarui berkala. */
var AI_PRESET = {
  gemini: {
    penyedia: 'Google Gemini', jenis: 'gemini', endpoint: 'https://generativelanguage.googleapis.com/v1beta',
    kunciUrl: 'https://aistudio.google.com/apikey', batas: 'Paket gratis AI Studio: cek kuota harian di aistudio.google.com',
    model: [
      { id: 'gemini-flash-latest', ket: 'Flash terbaru (alias, ikut diperbarui Google)', gambar: true },
      { id: 'gemini-flash-lite-latest', ket: 'Flash-Lite terbaru (alias) — paling hemat & cepat', gambar: true },
      { id: 'gemini-3.5-flash', ket: 'Gemini 3.5 Flash (versi tetap)', gambar: true },
      { id: 'gemini-3.5-flash-lite', ket: 'Gemini 3.5 Flash-Lite (versi tetap)', gambar: true },
      { id: 'gemini-2.5-flash', ket: 'Gemini 2.5 Flash (generasi lama)', gambar: true }
    ]
  },
  groq: {
    penyedia: 'Groq', jenis: 'openai', endpoint: 'https://api.groq.com/openai/v1',
    kunciUrl: 'https://console.groq.com/keys', batas: 'Cek batas per menit/hari di console.groq.com',
    model: [
      { id: 'qwen/qwen3.8-27b', ket: 'Qwen 3.8 27B — teks + gambar (preview)', gambar: true },
      { id: 'llama-3.3-70b-versatile', ket: 'Llama 3.3 70B — teks saja', gambar: false },
      { id: 'openai/gpt-oss-120b', ket: 'GPT-OSS 120B — teks saja', gambar: false },
      { id: 'openai/gpt-oss-20b', ket: 'GPT-OSS 20B — teks saja, cepat', gambar: false },
      { id: 'llama-3.1-8b-instant', ket: 'Llama 3.1 8B — teks saja, paling cepat', gambar: false }
    ]
  },
  openrouter: {
    penyedia: 'OpenRouter', jenis: 'openai', endpoint: 'https://openrouter.ai/api/v1',
    kunciUrl: 'https://openrouter.ai/settings/keys', batas: 'Model gratis (:free) dibatasi per hari; cek openrouter.ai/models',
    model: [
      { id: 'openrouter/free', ket: 'Router model gratis — teks + gambar', gambar: true, gratis: true },
      { id: 'qwen/qwen2.5-vl-72b-instruct:free', ket: 'Qwen2.5 VL 72B gratis — teks + gambar', gambar: true, gratis: true },
      { id: 'openrouter/auto', ket: 'Router otomatis (berbayar)', gambar: true, gratis: false },
      { id: 'google/gemini-2.5-flash', ket: 'Gemini 2.5 Flash via OpenRouter (berbayar)', gambar: true, gratis: false }
    ]
  },
  mistral: {
    penyedia: 'Mistral', jenis: 'openai', endpoint: 'https://api.mistral.ai/v1',
    kunciUrl: 'https://console.mistral.ai/api-keys', batas: 'Cek batas paket di console.mistral.ai',
    model: [
      { id: 'mistral-small-latest', ket: 'Mistral Small terbaru — teks + gambar, hemat', gambar: true },
      { id: 'mistral-medium-latest', ket: 'Mistral Medium terbaru — teks + gambar', gambar: true },
      { id: 'mistral-large-latest', ket: 'Mistral Large terbaru — teks + gambar', gambar: true },
      { id: 'pixtral-large-latest', ket: 'Pixtral Large — khusus gambar/dokumen', gambar: true },
      { id: 'open-mistral-nemo', ket: 'Mistral Nemo — teks saja', gambar: false }
    ]
  }
};
var AI_URUTAN_PRESET = ['gemini', 'groq', 'openrouter', 'mistral'];
/** Tebakan kemampuan gambar untuk penyedia yang daftar modelnya tidak menyebutkannya (mis. Groq). */
var AI_POLA_GAMBAR = /(vision|[-_/]vl\b|-vl-|qwen3[.-]?vl|qwen3\.[5-9]|llama-4|scout|maverick|pixtral|muse-spark|gemma-3-(4|12|27)b|gemini|gpt-4o|gpt-4\.1|gpt-5|claude)/i;
/** Model yang bukan untuk chat (suara, embedding, gambar keluaran, dst.) tidak ditampilkan. */
var AI_POLA_BUKAN_CHAT = /(whisper|orpheus|tts|transcribe|speech|audio|embed|moderation|guard|ocr|imagen|veo|lyria|-image\b|image-|native-audio|-live|realtime|aqa|robotics|rerank)/i;

/* ============================ DAFTAR PENYEDIA ============================ */
function aiPresetDari_(endpoint) {
  var e = String(endpoint || '');
  if (/generativelanguage\.googleapis\.com/.test(e)) return 'gemini';
  if (/api\.groq\.com/.test(e)) return 'groq';
  if (/openrouter\.ai/.test(e)) return 'openrouter';
  if (/api\.mistral\.ai/.test(e)) return 'mistral';
  return 'lain';
}
function aiDaftar_() {
  return memo_('aidaftar', ['ai', 'tbl_' + AI_TABEL], 3600, function () {
    return DB.all(AI_TABEL).map(function (r) {
      var ep = String(r.Endpoint || '').replace(/\/+$/, '');
      return { id: r.ID_AI, penyedia: r.Penyedia, model: r.Model, urutan: num_(r.Urutan_Prioritas, 99), aktif: r.Status_Aktif === 'Aktif',
        jenis: r.Jenis_API === 'gemini' ? 'gemini' : 'openai', endpoint: ep, preset: aiPresetDari_(ep), batas: r.Batas_Harian_Catatan || '',
        punyaKunci: !!prop_('AI_KEY_' + r.ID_AI) };
    }).sort(function (a, b) { return a.urutan - b.urutan; });
  });
}
/** Baris awal untuk setup (dipanggil sekali bila sheet Pengaturan_AI kosong). */
function aiBarisAwal_() {
  return AI_URUTAN_PRESET.map(function (k, i) {
    var p = AI_PRESET[k];
    return { ID_AI: 'AI-' + ('00' + (i + 1)).slice(-3), Penyedia: p.penyedia, Model: p.model[0].id, Urutan_Prioritas: i + 1, Status_Aktif: 'Aktif',
      Pemakaian_Hari_Ini: 0, Batas_Harian_Catatan: p.batas, Jenis_API: p.jenis, Endpoint: p.endpoint, Tanggal_Pemakaian: '',
      Total_Berhasil: 0, Total_Gagal: 0, Rata_ms: 0, Terakhir_Error: '', Diperbarui: nowIso_() };
  });
}

/** Isi 4 penyedia bawaan bila tabel masih kosong (aman dijalankan ulang). */
function aiSeed_() {
  if (DB.count(AI_TABEL)) return 0;
  var rows = aiBarisAwal_();
  DB.insert(AI_TABEL, rows);
  setProp_('SEQ_' + AI_TABEL, String(rows.length));
  return rows.length;
}

/* =========================== PEMAKAIAN HARIAN =========================== */
function aiPakai_(id) {
  var raw = prop_('AIU_' + id), u = {};
  try { u = JSON.parse(raw || '{}'); } catch (e) { }
  if (u.tgl !== today_()) u = { tgl: today_(), n: 0, ok: u.ok || 0, gagal: u.gagal || 0, ms: u.ms || 0, err: u.err || '' };
  return u;
}
function aiCatat_(id, ok, ms, err) {
  try {
    var u = aiPakai_(id); u.n++;
    if (ok) { u.ok++; u.ms = Math.round(u.ms ? u.ms * 0.7 + ms * 0.3 : ms); u.err = ''; }
    else { u.gagal++; u.err = potong_(err, 160) + ' @' + Utilities.formatDate(new Date(), aiTz_(), 'dd/MM HH:mm'); }
    setProp_('AIU_' + id, JSON.stringify(u));
  } catch (e) { }
}
/** Salin pemakaian dari Properties ke sheet (dipanggil trigger berkala, bukan di jalur permintaan). */
function aiFlushPemakaian_() {
  var rows = DB.all(AI_TABEL); if (!rows.length) return;
  var p = rows.map(function (r) { var u = aiPakai_(r.ID_AI);
    return { ID_AI: r.ID_AI, Pemakaian_Hari_Ini: u.n, Tanggal_Pemakaian: u.tgl, Total_Berhasil: u.ok, Total_Gagal: u.gagal, Rata_ms: u.ms, Terakhir_Error: u.err || '' }; });
  withLock_(function () { DB.update(AI_TABEL, p, 'ID_AI'); });
}

/* =========================== PEMANGGIL PENYEDIA =========================== */
function parseJsonAi_(t) {
  var s = String(t || '').replace(/<think>[\s\S]*?<\/think>/gi, '').replace(/```json|```/gi, '').trim();
  var a = s.indexOf('{'), b = s.lastIndexOf('}');
  if (a < 0 || b < a) throw new Error('Jawaban AI bukan JSON.');
  return JSON.parse(s.slice(a, b + 1));
}
/** Satu panggilan ke satu penyedia. opsi: { gambar: base64 tanpa prefix, mime, json: true|false, maxToken } */
function panggilAi_(p, prompt, opsi) {
  opsi = opsi || {};
  var key = prop_('AI_KEY_' + p.id);
  if (!key) throw new Error('Kunci API belum diisi.');
  var t0 = Date.now(), r, code, txt, json = opsi.json !== false, b64 = opsi.gambar || '', mime = opsi.mime || 'image/jpeg';
  if (p.jenis === 'gemini') {
    var parts = [{ text: prompt }]; if (b64) parts.push({ inline_data: { mime_type: mime, data: b64 } });
    var cfg = {}; if (json) cfg.responseMimeType = 'application/json';
    r = UrlFetchApp.fetch((p.endpoint || AI_PRESET.gemini.endpoint) + '/models/' + encodeURIComponent(p.model) + ':generateContent', {
      method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: { 'x-goog-api-key': key },
      payload: JSON.stringify({ contents: [{ role: 'user', parts: parts }], generationConfig: cfg })
    });
    code = r.getResponseCode(); txt = r.getContentText();
    if (code !== 200) throw galatAi_(code, txt);
    var j = JSON.parse(txt), c = j.candidates && j.candidates[0];
    if (!c || !c.content) throw new Error('AI tidak memberi jawaban (' + ((j.promptFeedback && j.promptFeedback.blockReason) || (c && c.finishReason) || 'kosong') + ').');
    return { text: (c.content.parts || []).map(function (x) { return x.thought ? '' : (x.text || ''); }).join(''), ms: Date.now() - t0 };
  }
  var content = b64 ? [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: 'data:' + mime + ';base64,' + b64 } }] : prompt;
  var headers = { Authorization: 'Bearer ' + key };
  if (p.preset === 'openrouter' || /openrouter/i.test(p.endpoint)) { headers['HTTP-Referer'] = aiAppUrl_(); headers['X-Title'] = aiNamaApp_(); }
  function kirim(denganFormat) {
    var body = { model: p.model, messages: [{ role: 'user', content: content }], max_tokens: opsi.maxToken || 2500, temperature: 0 };
    if (denganFormat) body.response_format = { type: 'json_object' };
    return UrlFetchApp.fetch(p.endpoint + '/chat/completions', { method: 'post', contentType: 'application/json', muteHttpExceptions: true, headers: headers, payload: JSON.stringify(body) });
  }
  r = kirim(json); code = r.getResponseCode(); txt = r.getContentText();
  if (json && code === 400 && /response_format|json_object|temperature/i.test(txt)) { r = kirim(false); code = r.getResponseCode(); txt = r.getContentText(); }
  if (code !== 200) throw galatAi_(code, txt);
  var o = JSON.parse(txt), ch = o.choices && o.choices[0];
  if (!ch || !ch.message) throw new Error('AI tidak memberi jawaban.');
  var isi = ch.message.content;
  if (Array.isArray(isi)) isi = isi.map(function (x) { return x.text || ''; }).join('');
  return { text: String(isi || ''), ms: Date.now() - t0 };
}
function galatAi_(code, txt) {
  var m = ''; try { var j = JSON.parse(txt); j = j.error || (j[0] && j[0].error) || j; m = j.message || j.msg || j.detail || ''; if (typeof m !== 'string') m = JSON.stringify(m); } catch (e) { m = String(txt).slice(0, 160); }
  var e = new Error('HTTP ' + code + (m ? ': ' + potong_(m, 140) : ''));
  e.kuota = code === 429 || /quota|rate.?limit|exhausted|too many/i.test(m);
  e.kunci = code === 401 || code === 403;
  e.model = code === 404 || /model.*(not found|does not exist|decommission|deprecat|not supported)|unknown model|invalid model/i.test(m);
  return e;
}

/**
 * Jalankan prompt ke penyedia aktif sesuai urutan prioritas; gagal → penyedia berikutnya.
 * opsi: { gambar, mime, json (bawaan true) }. Hasil: { data (bila json), teks, penyedia, model, ms, percobaan[] }.
 */
function aiJalankan_(prompt, opsi) {
  opsi = opsi || {};
  var daftar = aiDaftar_().filter(function (p) { return p.aktif && p.punyaKunci; });
  if (!daftar.length) { var e0 = new Error('Belum ada penyedia AI aktif dengan kunci API. Isi di Pengaturan → Penyedia AI.'); e0.percobaan = []; throw e0; }
  var c = CacheService.getScriptCache(), dingin = c.getAll(daftar.map(function (p) { return 'aicool_' + p.id; }));
  var urut = daftar.filter(function (p) { return !dingin['aicool_' + p.id]; }).concat(daftar.filter(function (p) { return dingin['aicool_' + p.id]; }));
  var percobaan = [];
  for (var i = 0; i < urut.length; i++) {
    var p = urut[i], t0 = Date.now();
    try {
      var r = panggilAi_(p, prompt, opsi);
      var data = opsi.json === false ? null : parseJsonAi_(r.text);
      aiCatat_(p.id, true, r.ms);
      percobaan.push({ penyedia: p.penyedia, model: p.model, ok: true, ms: r.ms });
      return { data: data, teks: r.text, penyedia: p.penyedia, model: p.model, ms: r.ms, percobaan: percobaan };
    } catch (e) {
      var ms = Date.now() - t0;
      aiCatat_(p.id, false, ms, e.message);
      if (e.kuota) c.put('aicool_' + p.id, '1', AI_JEDA_KUOTA_DTK);
      percobaan.push({ penyedia: p.penyedia, model: p.model, ok: false, ms: ms, pesan: potong_(e.message, 160) });
    }
  }
  var err = new Error('Semua penyedia AI gagal. Silakan lanjutkan secara manual.');
  err.percobaan = percobaan; throw err;
}

/* ======================= DAFTAR MODEL DARI PENYEDIA ======================= */
/** Ambil daftar model langsung dari API penyedia (pakai kunci tersimpan), disaring hanya model chat. */
function aiAmbilModel_(p) {
  var key = prop_('AI_KEY_' + p.id), out = [];
  if (!key && p.preset !== 'openrouter') throw new Error('Simpan kunci API dulu, lalu muat daftar model.');
  if (p.jenis === 'gemini') {
    var token = '', hal = 0;
    do {
      var r = UrlFetchApp.fetch(p.endpoint + '/models?pageSize=1000' + (token ? '&pageToken=' + encodeURIComponent(token) : ''), { method: 'get', headers: { 'x-goog-api-key': key }, muteHttpExceptions: true });
      if (r.getResponseCode() !== 200) throw galatAi_(r.getResponseCode(), r.getContentText());
      var j = JSON.parse(r.getContentText());
      (j.models || []).forEach(function (m) {
        var id = String(m.name || '').replace(/^models\//, '');
        if ((m.supportedGenerationMethods || []).indexOf('generateContent') < 0 || AI_POLA_BUKAN_CHAT.test(id)) return;
        var g = /^gemini/i.test(id) || /gemma-3-(4|12|27)b/i.test(id);
        out.push({ id: id, nama: m.displayName || id, gambar: g ? true : null, konteks: m.inputTokenLimit || 0 });
      });
      token = j.nextPageToken || ''; hal++;
    } while (token && hal < 5);
  } else {
    var h = key ? { Authorization: 'Bearer ' + key } : {};
    var r2 = UrlFetchApp.fetch(p.endpoint + '/models', { method: 'get', headers: h, muteHttpExceptions: true });
    if (r2.getResponseCode() !== 200) throw galatAi_(r2.getResponseCode(), r2.getContentText());
    var d = JSON.parse(r2.getContentText()), arr = Array.isArray(d) ? d : (d.data || d.models || []), kini = Date.now();
    arr.forEach(function (m) {
      var id = String(m.id || m.name || ''); if (!id || AI_POLA_BUKAN_CHAT.test(id) || m.active === false) return;
      var gambar = null, tebak = false, gratis = null, cap = m.capabilities;
      if (m.architecture) {
        if ((m.architecture.output_modalities || ['text']).indexOf('text') < 0) return;
        gambar = (m.architecture.input_modalities || []).indexOf('image') > -1;
      }
      if (cap && typeof cap === 'object' && !Array.isArray(cap)) {
        if (cap.completion_chat === false) return;
        if ('vision' in cap) gambar = !!cap.vision;
      }
      if (m.deprecation && Date.parse(m.deprecation) < kini) return;
      if (m.pricing) gratis = Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0;
      if (/:free$/.test(id)) gratis = true;
      if (gambar === null && AI_POLA_GAMBAR.test(id)) { gambar = true; tebak = true; }
      out.push({ id: id, nama: potong_(m.name && m.name !== id ? m.name : '', 70), gambar: gambar, tebak: tebak, gratis: gratis,
        konteks: m.context_length || m.context_window || m.max_context_length || 0, usang: !!m.deprecation });
    });
  }
  var lihat = {};
  out = out.filter(function (m) { if (lihat[m.id]) return false; lihat[m.id] = 1; return true; })
    .sort(function (a, b) { return (b.gambar === true) - (a.gambar === true) || (b.gratis === true) - (a.gratis === true) || (a.id < b.id ? -1 : 1); });
  return out.slice(0, 600);
}

/* ================================ API ================================ */
/** Peta aksi → fungsi untuk router aplikasi. WAJIB dibatasi peran Admin di router. */
function aiRute_() {
  return { 'ai.list': apiAiList_, 'ai.katalog': apiAiKatalog_, 'ai.model': apiAiModel_, 'ai.simpan': apiAiSimpan_,
    'ai.kunci': apiAiKunci_, 'ai.hapus': apiAiHapus_, 'ai.uji': apiAiUji_ };
}
function apiAiList_() {
  var c = CacheService.getScriptCache();
  return ok_(aiDaftar_().map(function (p) {
    var u = aiPakai_(p.id);
    return Object.assign({}, p, { kunci: samarkan_(prop_('AI_KEY_' + p.id)), hariIni: u.n, berhasil: u.ok, gagal: u.gagal, rataMs: u.ms, errTerakhir: u.err || '',
      dingin: !!c.get('aicool_' + p.id), kunciUrl: (AI_PRESET[p.preset] || {}).kunciUrl || '' });
  }));
}
/** Katalog penyedia & model rekomendasi untuk dropdown (tanpa rahasia). */
function apiAiKatalog_() {
  return ok_({ kebutuhan: AI_KEBUTUHAN, urutan: AI_URUTAN_PRESET, preset: AI_PRESET });
}
/** Pilihan model untuk satu penyedia: rekomendasi + daftar langsung dari API penyedia (cache 6 jam). */
function apiAiModel_(ctx, d) {
  var p = aiDaftar_().filter(function (x) { return x.id === d.id; })[0];
  if (!p) return fail_('Penyedia tidak ditemukan.');
  var rek = (AI_PRESET[p.preset] || { model: [] }).model, c = CacheService.getScriptCache(), k = 'aimodel_' + p.id, langsung = null, galat = '', diambil = '';
  if (!d.segar) { try { var x = JSON.parse(c.get(k) || 'null'); if (x) { langsung = x.m; diambil = x.t; } } catch (e) { } }
  if (!langsung && (d.segar || d.muat)) {
    try {
      langsung = aiAmbilModel_(p); diambil = nowIso_();
      try { c.put(k, JSON.stringify({ m: langsung, t: diambil }), AI_CACHE_MODEL_DTK); } catch (e) { }
    } catch (e) { galat = e.message + (e.kunci ? ' — periksa kunci API.' : ''); }
  }
  return ok_({ id: p.id, penyedia: p.penyedia, model: p.model, kebutuhan: AI_KEBUTUHAN, rekomendasi: rek, langsung: langsung, diambil: diambil, galat: galat });
}
function apiAiSimpan_(ctx, d) {
  if (d.urutanIds) {                                         // atur ulang prioritas
    var ids = d.urutanIds.slice(0, 30);
    return withLock_(function () {
      DB.update(AI_TABEL, ids.map(function (id, i) { return { ID_AI: id, Urutan_Prioritas: i + 1, Diperbarui: nowIso_() }; }), 'ID_AI');
      bump_('ai'); catatLog_(ctx, 'AI_URUTAN', 'Penyedia AI', '', ids.join(' > '));
      return ok_(null, 'Urutan prioritas disimpan.');
    });
  }
  if (d.id && d.hanyaModel) {                                // ganti model dari dropdown
    var model = trim_(d.model);
    if (!/^[\w.:\/@+~-]{2,120}$/.test(model)) return fail_('ID model tidak valid.');
    return withLock_(function () {
      var lama = DB.find(AI_TABEL, 'ID_AI', d.id);
      if (!lama) return fail_('Penyedia tidak ditemukan.');
      DB.update(AI_TABEL, [{ ID_AI: d.id, Model: model, Terakhir_Error: '', Diperbarui: nowIso_() }], 'ID_AI');
      CacheService.getScriptCache().remove('aicool_' + d.id); bump_('ai');
      catatLog_(ctx, 'AI_MODEL', d.id, lama.Model, model);
      return ok_({ id: d.id, model: model }, lama.Penyedia + ' sekarang memakai ' + model + '. Tekan Uji untuk memastikan.');
    });
  }
  var pre = AI_PRESET[d.preset] || null;
  var nama = trim_(d.penyedia || (pre && pre.penyedia)), model2 = trim_(d.model || (pre && pre.model[0].id));
  var ep = String(d.endpoint || (pre && pre.endpoint) || '').trim().replace(/\/+$/, '');
  if (!nama || !model2) return fail_('Nama penyedia dan model wajib diisi.');
  if (!/^https:\/\/[^\s]+$/.test(ep)) return fail_('Endpoint harus diawali https:// (mis. https://api.groq.com/openai/v1).');
  var jenis = (d.jenis || (pre && pre.jenis)) === 'gemini' ? 'gemini' : 'openai';
  return withLock_(function () {
    var rec = { Penyedia: nama, Model: model2, Status_Aktif: d.aktif === false || d.aktif === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
      Batas_Harian_Catatan: trim_(d.batas || (pre && pre.batas)).slice(0, 200), Jenis_API: jenis, Endpoint: ep, Diperbarui: nowIso_() };
    if (d.id) {
      if (!DB.find(AI_TABEL, 'ID_AI', d.id)) return fail_('Penyedia tidak ditemukan.');
      rec.ID_AI = d.id; DB.update(AI_TABEL, [rec], 'ID_AI'); bump_('ai');
      catatLog_(ctx, 'AI_UBAH', d.id, '', nama + ' · ' + model2 + ' · ' + rec.Status_Aktif);
      return ok_({ id: d.id }, 'Penyedia AI diperbarui.');
    }
    rec.ID_AI = idBaru_(AI_TABEL, 1)[0]; rec.Urutan_Prioritas = DB.count(AI_TABEL) + 1; rec.Pemakaian_Hari_Ini = 0;
    DB.insert(AI_TABEL, [rec]); bump_('ai');
    catatLog_(ctx, 'AI_TAMBAH', rec.ID_AI, '', nama + ' · ' + model2);
    return ok_({ id: rec.ID_AI }, 'Penyedia AI ditambahkan. Isi kunci API-nya.');
  });
}
function apiAiHapus_(ctx, d) {
  return withLock_(function () {
    if (!DB.find(AI_TABEL, 'ID_AI', d.id)) return fail_('Penyedia tidak ditemukan.');
    DB.remove(AI_TABEL, function (r) { return r.ID_AI === d.id; });
    delProp_('AI_KEY_' + d.id); delProp_('AIU_' + d.id);
    CacheService.getScriptCache().removeAll(['aicool_' + d.id, 'aimodel_' + d.id]); bump_('ai');
    catatLog_(ctx, 'AI_HAPUS', d.id, '', 'kunci API ikut dihapus');
    return ok_(null, 'Penyedia dihapus beserta kunci API-nya.');
  });
}
/** Simpan / hapus kunci API satu penyedia → Script Properties AI_KEY_<ID_AI>. Nilai tidak pernah dicatat. */
function apiAiKunci_(ctx, d) {
  var p = aiDaftar_().filter(function (x) { return x.id === d.id; })[0];
  if (!p) return fail_('Penyedia tidak ditemukan.');
  var k = 'AI_KEY_' + p.id, v = String(d.nilai || '').trim(), hapus = v === '__HAPUS__';
  if (hapus) delProp_(k);
  else {
    if (!v) return fail_('Tempel kunci API dulu.');
    if (v.length > 400 || /\s/.test(v)) return fail_('Format kunci API tidak valid (tanpa spasi, maks. 400 karakter).');
    setProp_(k, v);
  }
  CacheService.getScriptCache().removeAll(['aicool_' + p.id, 'aimodel_' + p.id]); bump_('ai');
  catatLog_(ctx, 'AI_KUNCI', p.id, '', hapus ? 'dihapus' : 'diperbarui');
  return ok_({ id: p.id, ada: !!prop_(k), samar: samarkan_(prop_(k)) }, hapus ? 'Kunci API ' + p.penyedia + ' dihapus.' : 'Kunci API ' + p.penyedia + ' tersimpan.');
}
/** Uji satu penyedia dengan model tersimpan (atau d.model untuk mencoba sebelum menyimpan). */
function apiAiUji_(ctx, d) {
  var p = aiDaftar_().filter(function (x) { return x.id === d.id; })[0];
  if (!p) return fail_('Penyedia tidak ditemukan.');
  if (!p.punyaKunci) return fail_('Kunci API belum diisi.');
  if (d.model) p = Object.assign({}, p, { model: trim_(d.model) });
  try {
    var r = panggilAi_(p, 'Balas hanya dengan JSON {"ok":true,"pesan":"siap"} tanpa teks lain.', { gambar: d.gambar ? String(d.gambar).split(',')[1] : '', json: true, maxToken: 300 });
    var j = parseJsonAi_(r.text);
    aiCatat_(p.id, true, r.ms);
    return ok_({ ms: r.ms, jawaban: j, model: p.model }, p.penyedia + ' · ' + p.model + ' tersambung (' + r.ms + ' ms).');
  } catch (e) {
    aiCatat_(p.id, false, 0, e.message);
    return fail_(p.penyedia + ' · ' + p.model + ' gagal: ' + e.message + (e.kunci ? ' — periksa kunci API.' : e.kuota ? ' — kuota/limit habis.' : e.model ? ' — model tidak tersedia, pilih model lain.' : ''));
  }
}

/* ===================== PERIKSA LJK DENGAN AI (ScanEd) ===================== */
/**
 * Baca foto LJK (format ScanEd maupun LJK lain) lewat AI multi-penyedia dengan failover.
 * Tidak menyimpan apa pun — hasil dikembalikan untuk ditinjau guru lalu disimpan lewat hasil.simpanBanyak.
 * d: { id_ujian, gambar (base64 JPEG tanpa prefix), mime }
 */
function apiLjkAi_(ctx, d) {
  var u = ujianMilik_(ctx, d.id_ujian);
  var b64 = String(d.gambar || '').replace(/^data:[^,]+,/, '');
  if (!b64) return fail_('Foto belum dikirim.');
  if (b64.length > 6 * 1024 * 1024) return fail_('Foto terlalu besar untuk AI. Perkecil resolusinya.');
  var n = u.jumlah_soal, opsi = 'ABCDE'.slice(0, u.jumlah_opsi === 4 ? 4 : 5);
  var prompt = [
    'Anda pemeriksa Lembar Jawaban Komputer (LJK) pilihan ganda yang sangat teliti.',
    'Foto berisi SATU lembar jawaban siswa. Jumlah soal: ' + n + '. Pilihan jawaban: ' + opsi.split('').join(', ') + '.',
    u.pakai_nis === 'Y' ? 'Ada kolom NIS/NISN berupa angka 0-9 yang dihitamkan per kolom; baca angkanya dari kiri ke kanan.' : 'Mungkin ada nomor induk siswa yang ditulis tangan.',
    'Tugas: untuk setiap nomor 1 sampai ' + n + ', tentukan bulatan yang DIHITAMKAN siswa (bukan huruf cetak di dalam bulatan).',
    'Aturan: satu huruf per nomor; tidak ada yang dihitamkan = "-"; lebih dari satu dihitamkan = "*"; bekas hapusan samar diabaikan.',
    'Jika ragu pada suatu nomor, tetap isi tebakan terbaik dan masukkan nomornya ke daftar "ragu".',
    'Balas HANYA JSON tanpa teks lain dengan bentuk:',
    '{"nis":"angka NIS/NISN atau kosong","nama":"nama siswa bila tertulis atau kosong","jawaban":{"1":"A","2":"-"},"ragu":[nomor],"terbaca":true,"catatan":"singkat"}',
    'Bila foto bukan lembar jawaban atau tidak terbaca, balas {"terbaca":false,"catatan":"alasan"}.'
  ].join('\n');
  var h;
  try { h = aiJalankan_(prompt, { gambar: b64, mime: d.mime || 'image/jpeg', json: true }); }
  catch (e) { return fail_(e.message, { code: 'AI_GAGAL', percobaan: e.percobaan || [] }); }
  var j = h.data || {};
  if (j.terbaca === false) return fail_('AI: ' + (j.catatan || 'foto tidak terbaca sebagai lembar jawaban.'), { code: 'TIDAK_TERBACA', penyedia: h.penyedia });
  var peta = j.jawaban || {}, jaw = '', ragu = {};
  if (typeof peta === 'string') { var s = peta.replace(/[^A-Ea-e\-*]/g, '').toUpperCase(); peta = {}; for (var i = 0; i < s.length; i++) peta[String(i + 1)] = s.charAt(i); }
  for (var q = 1; q <= n; q++) {
    var v = String(peta[String(q)] == null ? '-' : peta[String(q)]).trim().toUpperCase();
    if (!v) v = '-';
    if (v.length > 1 && /^[A-E]+$/.test(v)) v = '*';
    if (opsi.indexOf(v) < 0 && v !== '*') { if (v && v !== '-') ragu[q] = 1; v = '-'; }
    if (v === '*') ragu[q] = 1;
    jaw += v;
  }
  (Array.isArray(j.ragu) ? j.ragu : []).forEach(function (x) { var k = parseInt(x, 10); if (k >= 1 && k <= n) ragu[k] = 1; });
  var cocok = cocokSiswa_(u, String(j.nis || '').replace(/\D/g, ''), String(j.nama || ''));
  var skor = hitungNilai_(jaw, u.kunci, bobotArr_(u));
  return ok_({ jawaban: jaw, ragu: Object.keys(ragu).map(Number).sort(function (a, b) { return a - b; }), nis: String(j.nis || '').replace(/\D/g, ''), nama: potong_(j.nama || '', 80),
    id_siswa: cocok.id || '', cocok: cocok.cara, skor: skor, catatan: potong_(j.catatan || '', 160), penyedia: h.penyedia, model: h.model, ms: h.ms, percobaan: h.percobaan });
}

/** Cocokkan siswa di kelas ujian: NIS/NISN persis → akhiran NIS → nama mirip. */
function cocokSiswa_(u, nis, nama) {
  var kelas = DB.all('Siswa').filter(function (s) { return s.id_kelas === u.id_kelas && s.status !== 'Nonaktif'; });
  if (nis) {
    var s1 = kelas.filter(function (s) { return s.nisn === nis || s.nis === nis; })[0];
    if (s1) return { id: s1.id, cara: 'NIS' };
    var t = nis.replace(/^0+/, '');
    var s2 = kelas.filter(function (s) { return (s.nisn && s.nisn.replace(/^0+/, '') === t) || (s.nis && s.nis.replace(/^0+/, '') === t); })[0];
    if (s2) return { id: s2.id, cara: 'NIS' };
  }
  var nm = normNama_(nama);
  if (nm.length >= 3) {
    var terbaik = null, skor = 0, tok = nm.split(' ');
    kelas.forEach(function (s) {
      var st = normNama_(s.nama_lengkap).split(' '), sama = tok.filter(function (x) { return st.indexOf(x) > -1; }).length;
      var sk = sama / Math.max(tok.length, st.length);
      if (sk > skor) { skor = sk; terbaik = s; }
    });
    if (terbaik && skor >= 0.6) return { id: terbaik.id, cara: 'NAMA' };
  }
  return { id: '', cara: '' };
}

;
/* ======================= Dokumen.gs ======================= */
/**
 * Dokumen.gs — GAS Doc Engine (versi ScanEd): laporan resmi dari template Google Docs.
 * - Admin bisa mengedit template di Google Docs; placeholder {{...}} dipindai otomatis.
 * - Placeholder: {{KUNCI}}, {{KUNCI|kapital}}, baris berulang {{#SISWA}} / {{#BUTIR}} dengan {{SISWA.NAMA}} dst.
 * - Hasil: PDF di Drive (folder Laporan), nomor otomatis, kode verifikasi + QR, hash SHA-256.
 * - Master template tidak pernah disentuh: selalu makeCopy → isi → ekspor PDF → salinan dibuang.
 */
var DE_POLA = /\{\{\s*([#?\/]?)\s*([A-Za-z][A-Za-z0-9_.]*)\s*(?:\|\s*([^}]*?))?\s*\}\}/g;
var DE_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
var DE_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
var DE_JENIS = {
  DAFTAR_NILAI: { nama: 'Daftar Nilai & Rekap Asesmen', judul: 'Daftar Nilai', singkat: 'DN', wajib: ['#SISWA'] },
  ANALISIS_BUTIR: { nama: 'Laporan Analisis Butir Soal', judul: 'Analisis Butir Soal', singkat: 'AB', wajib: ['#BUTIR'] }
};

/* ============================== PENANDA ============================== */
function dePindaiTeks(teks) {
  var hasil = [], m; DE_POLA.lastIndex = 0;
  while ((m = DE_POLA.exec(String(teks || '')))) hasil.push({ jenis: m[1] || '', kunci: m[2].toUpperCase(), pengubah: (m[3] || '').trim(), mentah: m[0] });
  return hasil;
}
function deTanggalId(v) {
  var d = v instanceof Date ? v : new Date(String(v).length === 10 ? v + 'T00:00:00' : v);
  if (isNaN(d)) return String(v || '');
  var x = Utilities.formatDate(d, APP.TZ, 'd|M|yyyy').split('|');
  return x[0] + ' ' + DE_BULAN[Number(x[1]) - 1] + ' ' + x[2];
}
function deRibuan(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function dePengubah(nilai, pengubah) {
  var v = nilai === undefined || nilai === null ? '' : nilai;
  String(pengubah || '').split('|').forEach(function (p) {
    p = p.trim(); if (!p) return;
    var nama = p.split(':')[0].toLowerCase(), arg = p.slice(nama.length + 1);
    if (nama === 'bawaan' && String(v) === '') v = arg;
    else if (nama === 'kapital') v = String(v).toUpperCase();
    else if (nama === 'kecil') v = String(v).toLowerCase();
    else if (nama === 'judul') v = String(v).toLowerCase().replace(/\b\w/g, function (h) { return h.toUpperCase(); });
    else if (nama === 'ribuan') v = deRibuan(v);
    else if (nama === 'tanggal') v = arg ? Utilities.formatDate(new Date(v), APP.TZ, arg) : deTanggalId(v);
  });
  return String(v);
}
function deReDocs_(kunci) { return '(?i)\\{\\{\\s*[#?/]?\\s*' + kunci.replace(/\./g, '\\.') + '\\s*(\\|[^}]*)?\\}\\}'; }
function deWilayahDocs_(doc) { return [doc.getBody(), doc.getHeader(), doc.getFooter()].filter(function (x) { return x; }); }
function deGaya_(teksEl, offset) {
  var a = teksEl.getAttributes(offset), o = {};
  Object.keys(a).forEach(function (k) { if (a[k] !== null && a[k] !== undefined) o[k] = a[k]; });
  return o;
}
/** Ganti semua penanda tersisa dengan nilai literal (findText → deleteText → insertText; aman untuk $ dan \). */
function deGantiDocs_(wilayah, data) {
  var POLA = '\\{\\{[^}]+\\}\\}', r, guard = 0;
  while ((r = wilayah.findText(POLA)) && guard++ < 5000) {
    var el = r.getElement().asText(), a = r.getStartOffset(), b = r.getEndOffsetInclusive();
    var p = dePindaiTeks(el.getText().slice(a, b + 1))[0];
    var nilai = (!p || p.jenis) ? '' : dePengubah(data[p.kunci], p.pengubah);
    var gaya = deGaya_(el, a);
    el.deleteText(a, b);
    if (nilai) { el.insertText(a, nilai); el.setAttributes(a, a + nilai.length - 1, gaya); }
  }
}
/** Isi cepat satu baris tabel: ganti penanda per paragraf sel (1 operasi per sel, gaya huruf pertama dipertahankan). */
function deIsiBarisCepat_(row, data) {
  for (var c = 0; c < row.getNumCells(); c++) {
    var cell = row.getCell(c);
    for (var i = 0; i < cell.getNumChildren(); i++) {
      var ch = cell.getChild(i);
      if (ch.getType() !== DocumentApp.ElementType.PARAGRAPH) continue;
      var par = ch.asParagraph(), t = par.getText();
      if (t.indexOf('{{') < 0) continue;
      var baru = t.replace(DE_POLA, function (m, j, k, peng) { return j ? '' : dePengubah(data[k.toUpperCase()], peng); });
      var txt = par.editAsText(), gaya = t.length ? deGaya_(txt, 0) : {};
      if (baru) { txt.setText(baru); txt.setAttributes(0, baru.length - 1, gaya); } else txt.setText('');
    }
  }
}
function deBarisBerulangDocs_(body, kunci, daftar, dataUmum) {
  var r = body.findText(deReDocs_(kunci));
  if (!r) return;
  var row = r.getElement();
  while (row && row.getType() !== DocumentApp.ElementType.TABLE_ROW) row = row.getParent();
  if (!row) return;
  var tabel = row.getParent(), idx = tabel.getChildIndex(row);
  (daftar || []).forEach(function (item, i) {
    var salin = tabel.insertTableRow(idx + 1 + i, row.copy());
    var data = {};
    Object.keys(dataUmum).forEach(function (k) { if (!Array.isArray(dataUmum[k])) data[k] = dataUmum[k]; });
    Object.keys(item).forEach(function (k) { data[kunci + '.' + k.toUpperCase()] = item[k]; });
    data.NO = String(i + 1);
    deIsiBarisCepat_(salin, data);
  });
  tabel.removeRow(idx);
}
function deSisipGambarDocs_(wilayah, kunci, blob, lebarPt) {
  var r, guard = 0;
  while ((r = wilayah.findText(deReDocs_(kunci))) && guard++ < 20) {
    var el = r.getElement().asText(), a = r.getStartOffset();
    el.deleteText(a, r.getEndOffsetInclusive());
    if (!blob) continue;
    var par = el.getParent();
    while (par.getType() !== DocumentApp.ElementType.PARAGRAPH && par.getType() !== DocumentApp.ElementType.LIST_ITEM) par = par.getParent();
    var img = par.insertInlineImage(par.getChildIndex(el) + (a > 0 ? 1 : 0), blob);
    var w = lebarPt || 72, rasio = img.getHeight() / img.getWidth();
    img.setWidth(w).setHeight(Math.round(w * rasio));
  }
}
/** Render: salin template → baris berulang → gambar → penanda lain. */
function deRenderDocs_(templateId, folder, namaBerkas, data, gambar) {
  var salinan = DriveApp.getFileById(templateId).makeCopy(namaBerkas, folder);
  var doc = DocumentApp.openById(salinan.getId()), body = doc.getBody();
  var penanda = dePindaiTeks(body.getText());
  penanda.filter(function (p) { return p.jenis === '#'; }).forEach(function (p) { if (Array.isArray(data[p.kunci])) deBarisBerulangDocs_(body, p.kunci, data[p.kunci], data); });
  deWilayahDocs_(doc).forEach(function (w) {
    Object.keys(gambar || {}).forEach(function (k) { deSisipGambarDocs_(w, k, gambar[k].blob, gambar[k].lebar); });
    deGantiDocs_(w, data);
  });
  doc.saveAndClose();
  return salinan;
}

/* ========================= TEMPLATE BAWAAN ========================= */
function deIsiSel_(cell, baris, gaya) {
  cell.clear();
  if (cell.getNumChildren() === 0) cell.appendParagraph('');
  baris.forEach(function (t, i) {
    var p = i === 0 ? cell.getChild(0).asParagraph() : cell.appendParagraph('');
    p.setText(t || ' ');
    if (!t) p.setText('');
    p.setSpacingAfter(0).setSpacingBefore(0).setLineSpacing(1.05);
    var g = (gaya && gaya[i]) || (gaya && gaya.semua) || null;
    if (g) {
      if (g.rata) p.setAlignment(g.rata);
      if (t) { var tx = p.editAsText(); if (g.tebal) tx.setBold(true); if (g.garis) tx.setUnderline(true); if (g.ukuran) tx.setFontSize(g.ukuran); if (g.warna) tx.setForegroundColor(g.warna); }
    }
  });
}
function deTabelTanpaGaris_(t) { t.setBorderWidth(0); return t; }
function deBuatTemplate_(kode, folder) {
  var info = DE_JENIS[kode], doc = DocumentApp.create('Template Laporan — ' + info.nama + ' (ScanEd)'), body = doc.getBody();
  var C = DocumentApp.HorizontalAlignment.CENTER, L = DocumentApp.HorizontalAlignment.LEFT;
  body.setMarginTop(36).setMarginBottom(36).setMarginLeft(44).setMarginRight(44);
  var st = {}; st[DocumentApp.Attribute.FONT_FAMILY] = 'Arial'; st[DocumentApp.Attribute.FONT_SIZE] = 10; body.setAttributes(st);
  var kop = deTabelTanpaGaris_(body.appendTable([['', '']]));
  kop.setColumnWidth(0, 64);
  deIsiSel_(kop.getCell(0, 0), ['{{LOGO}}'], { semua: { rata: C } });
  deIsiSel_(kop.getCell(0, 1), ['{{INSTITUSI_NAMA|kapital}}', '{{INSTITUSI_ALAMAT}}'], [{ tebal: true, ukuran: 14 }, { ukuran: 9, warna: '#444444' }]);
  body.appendHorizontalRule();
  var j = body.appendParagraph(kode === 'DAFTAR_NILAI' ? 'DAFTAR NILAI HASIL UJIAN' : 'ANALISIS BUTIR SOAL');
  j.setAlignment(C).editAsText().setBold(true).setFontSize(13);
  body.appendParagraph('Nomor: {{NOMOR}}').setAlignment(C).editAsText().setFontSize(9);
  var inf = deTabelTanpaGaris_(body.appendTable([['Nama Ujian', ': {{UJIAN}}'], ['Mata Pelajaran', ': {{MAPEL}}'], ['Kelas', ': {{KELAS}}'], ['Tanggal Ujian', ': {{TANGGAL_UJIAN}}'], ['Jenis / KKM', ': {{JENIS}} / KKM {{KKM}}'], ['Guru', ': {{NAMA_PEJABAT_1}}']]));
  inf.setColumnWidth(0, 110);
  body.appendParagraph('');
  var kol, isi;
  if (kode === 'DAFTAR_NILAI') {
    kol = ['No', 'Nama Siswa', 'NISN', 'Benar', 'Salah', 'Kosong', 'Nilai', 'Keterangan'];
    isi = ['{{#SISWA}}{{NO}}', '{{SISWA.NAMA}}', '{{SISWA.NISN}}', '{{SISWA.BENAR}}', '{{SISWA.SALAH}}', '{{SISWA.KOSONG}}', '{{SISWA.NILAI}}', '{{SISWA.STATUS}}'];
  } else {
    kol = ['No', 'Kunci', 'Benar', '% Benar', 'A', 'B', 'C', 'D', 'E', 'Kosong', 'Kategori', 'Catatan'];
    isi = ['{{#BUTIR}}{{NO}}', '{{BUTIR.KUNCI}}', '{{BUTIR.BENAR}}', '{{BUTIR.PERSEN}}', '{{BUTIR.A}}', '{{BUTIR.B}}', '{{BUTIR.C}}', '{{BUTIR.D}}', '{{BUTIR.E}}', '{{BUTIR.KOSONG}}', '{{BUTIR.KATEGORI}}', '{{BUTIR.CATATAN}}'];
  }
  var t = body.appendTable([kol, isi]);
  t.setBorderColor('#B8C2D6');
  for (var c = 0; c < kol.length; c++) {
    var h = t.getCell(0, c); h.setBackgroundColor('#0B1437'); deIsiSel_(h, [kol[c]], { semua: { tebal: true, warna: '#FFFFFF', ukuran: 9 } });
    deIsiSel_(t.getCell(1, c), [isi[c]], { semua: { ukuran: 9 } });
  }
  if (kode === 'DAFTAR_NILAI') { t.setColumnWidth(0, 28); t.setColumnWidth(1, 160); t.setColumnWidth(2, 72); }
  else { t.setColumnWidth(0, 26); t.setColumnWidth(10, 52); t.setColumnWidth(11, 90); }
  body.appendParagraph('');
  if (kode === 'DAFTAR_NILAI') body.appendParagraph('Peserta: {{PESERTA}} siswa  •  Rata-rata: {{RATA_RATA}}  •  Tertinggi: {{TERTINGGI}}  •  Terendah: {{TERENDAH}}  •  Tuntas: {{TUNTAS}} ({{KETUNTASAN}})').editAsText().setFontSize(9);
  else body.appendParagraph('Peserta: {{PESERTA}}  •  Soal mudah: {{JML_MUDAH}}  •  Sedang: {{JML_SEDANG}}  •  Sulit: {{JML_SULIT}}  •  Perlu dievaluasi: {{JML_EVALUASI}} soal. Kategori: Mudah ≥70% benar, Sedang 30–69%, Sulit <30%.').editAsText().setFontSize(9);
  body.appendParagraph('');
  var ttd = deTabelTanpaGaris_(body.appendTable([['', '']]));
  var gNama = { rata: C, tebal: true, garis: true }, gC = { rata: C };
  deIsiSel_(ttd.getCell(0, 0), ['Mengetahui,', '{{JABATAN_2}}', '', '', '', '{{NAMA_PEJABAT_2}}', 'NIP {{NIP_2|bawaan:-}}'], [gC, gC, gC, gC, gC, gNama, gC]);
  deIsiSel_(ttd.getCell(0, 1), ['{{KOTA}}, {{TANGGAL}}', '{{JABATAN_1}}', '', '', '', '{{NAMA_PEJABAT_1}}', 'NIP {{NIP_1|bawaan:-}}'], [gC, gC, gC, gC, gC, gNama, gC]);
  body.appendParagraph('');
  var ver = deTabelTanpaGaris_(body.appendTable([['', '']]));
  ver.setColumnWidth(0, 76);
  deIsiSel_(ver.getCell(0, 0), ['{{QR}}'], { semua: { rata: L } });
  deIsiSel_(ver.getCell(0, 1), ['Dokumen elektronik ini diterbitkan oleh {{NAMA_APLIKASI}}.', 'Kode verifikasi: {{KODE_VERIFIKASI}}', 'Cek keaslian: {{URL_VERIFIKASI}}'], { semua: { ukuran: 8, warna: '#555555' } });
  var p0 = body.getChild(0);
  if (p0.getType() === DocumentApp.ElementType.PARAGRAPH && !p0.asParagraph().getText() && body.getNumChildren() > 1) p0.removeFromParent();
  doc.saveAndClose();
  var f = DriveApp.getFileById(doc.getId()); f.moveTo(folder);
  return f.getId();
}
/** Dipanggil setup: pastikan dua template bawaan ada (idempoten). */
function deSiapkanTemplate_() {
  var folder = DriveApp.getFolderById(prop_('FOLDER_TEMPLATE')), log = [];
  Object.keys(DE_JENIS).forEach(function (kode) {
    var ada = DB.all('DE_Template', { segar: true }).filter(function (t) { return t.kode === kode; })[0];
    var hidup = false;
    if (ada) { try { hidup = !DriveApp.getFileById(ada.file_id).isTrashed(); } catch (e) { } }
    if (hidup) return;
    var fid = deBuatTemplate_(kode, folder), bidang = JSON.stringify(dePindaiTeks(DocumentApp.openById(fid).getBody().getText()).map(function (p) { return (p.jenis || '') + p.kunci; }));
    withLock_(function () {
      if (ada) DB.update('DE_Template', [{ id: ada.id, file_id: fid, bidang: bidang, versi: num_(ada.versi) + 1, aktif: 'Y', diperbarui: nowIso_() }]);
      else DB.insert('DE_Template', [{ id: idBaru_('DE_Template'), kode: kode, nama: DE_JENIS[kode].nama, engine: 'docs', file_id: fid, bidang: bidang, versi: 1, aktif: 'Y', diperbarui: nowIso_() }]);
    });
    log.push('+ template ' + kode);
  });
  return log;
}

/* ============================ DATA LAPORAN ============================ */
function deDataUmum_(u, judul) {
  var p = pengaturan_(), m = DB.byId('Mapel', u.id_mapel), k = DB.byId('Kelas', u.id_kelas), j = DB.byId('JenisUjian', u.id_jenis), g = DB.byId('Pengguna', u.id_guru);
  return {
    INSTITUSI_NAMA: p.sekolah_nama, INSTITUSI_ALAMAT: p.sekolah_alamat, KOTA: p.sekolah_kota, NAMA_APLIKASI: (p.nama_aplikasi || 'ScanEd') + ' ' + (p.subjudul || ''),
    JUDUL: judul, UJIAN: u.nama_ujian, MAPEL: m ? m.nama_mapel : '-', KELAS: k ? k.nama_kelas : '-', JENIS: j ? j.nama : '-', KKM: String(u.kkm),
    TANGGAL_UJIAN: deTanggalId(u.tanggal), JUMLAH_SOAL: String(u.jumlah_soal), TAHUN_AJARAN: u.tahun_ajaran, SEMESTER: u.semester,
    NAMA_PEJABAT_1: g ? g.nama : '-', NIP_1: g ? g.nip : '', JABATAN_1: 'Guru Mata Pelajaran',
    NAMA_PEJABAT_2: p.kepsek_nama || '....................................', NIP_2: p.kepsek_nip || '', JABATAN_2: 'Kepala Sekolah'
  };
}
function deHasilFinal_(u) {
  var siswa = DB.index('Siswa');
  var final = hasilUjian_(u.id).filter(function (h) { return h.status === 'Final'; });
  if (!final.length) throw GalatPengguna_('Belum ada hasil FINAL untuk ujian ini. Finalkan hasil dulu di Rekap Nilai.');
  return final.map(function (h) { var s = siswa[h.id_siswa] || {}; return { h: h, s: s }; })
    .sort(function (a, b) { return String(a.s.nama_lengkap || '').localeCompare(String(b.s.nama_lengkap || '')); });
}
function deDataDaftarNilai_(u) {
  var d = deDataUmum_(u, 'Daftar Nilai'), list = deHasilFinal_(u), nilai = list.map(function (x) { return x.h.nilai; });
  var tuntas = list.filter(function (x) { return x.h.nilai >= u.kkm; }).length;
  d.SISWA = list.map(function (x) { return { NAMA: x.s.nama_lengkap || x.h.id_siswa, NISN: x.s.nisn || x.s.nis || '-', BENAR: x.h.jml_benar, SALAH: x.h.jml_salah, KOSONG: x.h.jml_kosong, NILAI: x.h.nilai, STATUS: x.h.nilai >= u.kkm ? 'Tuntas' : 'Belum tuntas' }; });
  d.PESERTA = String(list.length); d.RATA_RATA = String(bulat1_(nilai.reduce(function (a, b) { return a + b; }, 0) / list.length));
  d.TERTINGGI = String(Math.max.apply(null, nilai)); d.TERENDAH = String(Math.min.apply(null, nilai));
  d.TUNTAS = String(tuntas); d.KETUNTASAN = bulat1_(tuntas / list.length * 100) + '%';
  d._ringkas = { peserta: list.length, rata: Number(d.RATA_RATA), tertinggi: Number(d.TERTINGGI), terendah: Number(d.TERENDAH), ketuntasan: d.KETUNTASAN };
  return d;
}
/** Analisis butir (sama dengan perhitungan di frontend). */
function analisisButir_(u, hasil) {
  var n = u.jumlah_soal, opsi = 'ABCDE'.slice(0, u.jumlah_opsi === 4 ? 4 : 5), out = [];
  for (var i = 0; i < n; i++) {
    var hit = { A: 0, B: 0, C: 0, D: 0, E: 0, '-': 0, '*': 0 }, benar = 0, kunci = u.kunci.charAt(i);
    hasil.forEach(function (h) { var c = h.jawaban_final.charAt(i) || '-'; hit[c] = (hit[c] || 0) + 1; if (c === kunci) benar++; });
    var p = hasil.length ? benar / hasil.length * 100 : 0, kat = p >= 70 ? 'Mudah' : p >= 30 ? 'Sedang' : 'Sulit';
    var pengecoh = opsi.split('').filter(function (o) { return o !== kunci && hit[o] > benar; });
    out.push({ no: i + 1, kunci: kunci, benar: benar, persen: bulat1_(p), hit: hit, kategori: kat, evaluasi: p < 30 || pengecoh.length > 0, pengecoh: pengecoh });
  }
  return out;
}
function deDataAnalisis_(u) {
  var d = deDataUmum_(u, 'Analisis Butir Soal'), list = deHasilFinal_(u), a = analisisButir_(u, list.map(function (x) { return x.h; }));
  d.BUTIR = a.map(function (b) {
    return { KUNCI: b.kunci, BENAR: b.benar, PERSEN: b.persen + '%', A: b.hit.A, B: b.hit.B, C: b.hit.C, D: b.hit.D, E: u.jumlah_opsi === 4 ? '-' : b.hit.E, KOSONG: b.hit['-'] + b.hit['*'],
      KATEGORI: b.kategori, CATATAN: b.evaluasi ? (b.pengecoh.length ? 'Pengecoh ' + b.pengecoh.join('/') + ' lebih dipilih' : 'Perlu dievaluasi') : '' };
  });
  d.PESERTA = String(list.length);
  d.JML_MUDAH = String(a.filter(function (b) { return b.kategori === 'Mudah'; }).length);
  d.JML_SEDANG = String(a.filter(function (b) { return b.kategori === 'Sedang'; }).length);
  d.JML_SULIT = String(a.filter(function (b) { return b.kategori === 'Sulit'; }).length);
  d.JML_EVALUASI = String(a.filter(function (b) { return b.evaluasi; }).length);
  d._ringkas = { peserta: list.length, mudah: Number(d.JML_MUDAH), sedang: Number(d.JML_SEDANG), sulit: Number(d.JML_SULIT), evaluasi: Number(d.JML_EVALUASI) };
  return d;
}

/* ============================== PENOMORAN ============================== */
function deAmbilNomor_(singkat) {
  return withLock_(function () {
    var th = Utilities.formatDate(new Date(), APP.TZ, 'yyyy'), bl = Number(Utilities.formatDate(new Date(), APP.TZ, 'M'));
    var k = 'DE_NOMOR_' + singkat + '_' + th, urut = num_(prop_(k, '0')) + 1;
    setProp_(k, String(urut));
    return { nomor: ('000' + urut).slice(-3) + '/LAP-' + singkat + '/' + DE_ROMAWI[bl - 1] + '/' + th, k: k, urut: urut };
  });
}
function deKembalikanNomor_(a) {
  withLock_(function () { if (num_(prop_(a.k, '0')) === a.urut) setProp_(a.k, String(a.urut - 1)); });
}
function deUrlVerifikasi_(kode) {
  var base = setting_('app_url');
  if (base) return base.replace(/#.*$/, '').replace(/\/?$/, '/') + '#/v/' + kode;
  try { return ScriptApp.getService().getUrl() + '?action=verifikasi.cek&k=' + kode; } catch (e) { return kode; }
}
function deLogoBlob_() {
  var l = setting_('logo');
  var m = String(l || '').match(/^data:(image\/(?:png|jpeg));base64,(.+)$/);
  if (!m) return null;
  try { return Utilities.newBlob(Utilities.base64Decode(m[2]), m[1], 'logo'); } catch (e) { return null; }
}

/* ================================ API ================================ */
function apiLaporanBuat_(ctx, d) {
  var kode = DE_JENIS[d.jenis] ? d.jenis : 'DAFTAR_NILAI', info = DE_JENIS[kode];
  var u = ujianMilik_(ctx, d.id_ujian);
  var tpl = DB.all('DE_Template').filter(function (t) { return t.kode === kode && t.aktif !== 'N'; })[0];
  if (!tpl) return fail_('Template ' + info.nama + ' belum ada. Admin: jalankan setupAppEnvironment() atau Reset template.');
  var data = kode === 'DAFTAR_NILAI' ? deDataDaftarNilai_(u) : deDataAnalisis_(u);
  var no = deAmbilNomor_(info.singkat), salinan = null;
  try {
    var kv = acak_(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'), url = deUrlVerifikasi_(kv);
    data.NOMOR = no.nomor; data.TANGGAL = deTanggalId(new Date()); data.KODE_VERIFIKASI = kv; data.URL_VERIFIKASI = url;
    var gambar = { QR: { blob: qrPng_(url, 5), lebar: 66 }, LOGO: { blob: deLogoBlob_(), lebar: 54 } };
    var nama = info.judul + ' — ' + u.nama_ujian + ' — ' + data.KELAS + ' (' + no.nomor.replace(/\//g, '-') + ')';
    var folder = DriveApp.getFolderById(prop_('FOLDER_LAPORAN'));
    salinan = deRenderDocs_(tpl.file_id, folder, nama, data, gambar);
    var pdf = salinan.getAs(MimeType.PDF).setName(nama + '.pdf');
    var fPdf = folder.createFile(pdf);
    salinan.setTrashed(true); salinan = null;
    var bytes = pdf.getBytes(), hash = hex_(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes));
    var ttd = [{ nama: data.NAMA_PEJABAT_1, jabatan: data.JABATAN_1, nip: data.NIP_1 }, { nama: data.NAMA_PEJABAT_2, jabatan: data.JABATAN_2, nip: data.NIP_2 }];
    var ringkas = Object.assign({ ujian: u.nama_ujian, mapel: data.MAPEL, kelas: data.KELAS, tanggal_ujian: u.tanggal, sekolah: data.INSTITUSI_NAMA }, data._ringkas);
    var dok = { kode_template: kode, judul: info.judul + ' — ' + u.nama_ujian + ' (' + data.KELAS + ')', nomor: no.nomor, status: 'TERBIT', ringkasan: JSON.stringify(ringkas),
      penandatangan: JSON.stringify(ttd), kode_verifikasi: kv, hash_pdf: hash, berkas: JSON.stringify({ pdf: fPdf.getId() }), id_ujian: u.id, oleh: ctx.me.id, terbit: nowIso_(), catatan: '' };
    withLock_(function () { dok.id = idBaru_('DE_Dokumen'); DB.insert('DE_Dokumen', [dok]); });
    catat_(ctx, 'LAPORAN_TERBIT', 'DE_Dokumen', dok.id, dok.nomor + ' • ' + dok.judul);
    return ok_({ id: dok.id, nomor: dok.nomor, kode: kv, url: url, nama: nama + '.pdf', pdf: Utilities.base64Encode(bytes), hash: hash, driveUrl: fPdf.getUrl() }, 'Laporan ' + dok.nomor + ' terbit.');
  } catch (e) {
    deKembalikanNomor_(no);
    if (salinan) { try { salinan.setTrashed(true); } catch (x) { } }
    throw e;
  }
}
function apiLaporanList_(ctx) {
  var rows = DB.all('DE_Dokumen').filter(function (r) { return ctx.me.peran === 'ADMIN' || r.oleh === ctx.me.id; })
    .map(function (r) { return { id: r.id, kode_template: r.kode_template, judul: r.judul, nomor: r.nomor, status: r.status, kode: r.kode_verifikasi, terbit: r.terbit, id_ujian: r.id_ujian, oleh: r.oleh, catatan: r.catatan, url: deUrlVerifikasi_(r.kode_verifikasi) }; })
    .reverse();
  return ok_(rows);
}
function apiLaporanUnduh_(ctx, d) {
  var r = DB.byId('DE_Dokumen', d.id); if (!r) return fail_('Dokumen tidak ditemukan.');
  if (ctx.me.peran !== 'ADMIN' && r.oleh !== ctx.me.id) return fail_('Dokumen milik pengguna lain.');
  var b = JSON.parse(r.berkas || '{}');
  try { var blob = DriveApp.getFileById(b.pdf).getBlob(); return ok_({ nama: r.judul + '.pdf', pdf: Utilities.base64Encode(blob.getBytes()) }); }
  catch (e) { return fail_('Berkas PDF tidak ditemukan di Drive.'); }
}
function apiLaporanTarik_(ctx, d) {
  var r = DB.byId('DE_Dokumen', d.id); if (!r) return fail_('Dokumen tidak ditemukan.');
  var alasan = trim_(d.alasan); if (alasan.length < 5) return fail_('Tuliskan alasan penarikan (min. 5 karakter).');
  withLock_(function () { DB.update('DE_Dokumen', [{ id: r.id, status: 'DITARIK', catatan: potong_(alasan, 200) }]); });
  catat_(ctx, 'LAPORAN_TARIK', 'DE_Dokumen', r.id, r.nomor + ' • ' + alasan);
  return ok_(null, 'Dokumen ' + r.nomor + ' ditarik. Halaman verifikasi kini menampilkan status DITARIK.');
}
/** Publik: cek keaslian dokumen dari kode QR (tanpa data pribadi siswa). */
function apiVerifikasi_(ctx, d) {
  var kode = trim_(d.kode).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!/^[A-Z0-9]{8,20}$/.test(kode)) return fail_('Kode verifikasi tidak valid.');
  var c = CacheService.getScriptCache(), gagal = Number(c.get('vf_gagal') || 0);
  if (gagal > 300) return fail_('Terlalu banyak percobaan. Coba lagi beberapa menit lagi.');
  var r = DB.all('DE_Dokumen').filter(function (x) { return x.kode_verifikasi === kode; })[0];
  if (!r) { c.put('vf_gagal', String(gagal + 1), 600); return fail_('Dokumen dengan kode ini tidak terdaftar. Kemungkinan dokumen palsu atau kode salah ketik.', { code: 'TIDAK_ADA' }); }
  var ringkas = {}, ttd = [];
  try { ringkas = JSON.parse(r.ringkasan || '{}'); ttd = JSON.parse(r.penandatangan || '[]').map(function (t) { return { nama: t.nama, jabatan: t.jabatan }; }); } catch (e) { }
  return ok_({ status: r.status, nomor: r.nomor, judul: r.judul, terbit: r.terbit, catatan: r.status === 'DITARIK' ? r.catatan : '', hash: r.hash_pdf, ringkasan: ringkas, penandatangan: ttd, aplikasi: setting_('nama_aplikasi') });
}

/* ========================== KELOLA TEMPLATE (ADMIN) ========================== */
function apiDeTemplateList_() {
  return ok_(DB.all('DE_Template').map(function (t) {
    var b = []; try { b = JSON.parse(t.bidang || '[]'); } catch (e) { }
    return { id: t.id, kode: t.kode, nama: t.nama, versi: t.versi, aktif: t.aktif, diperbarui: t.diperbarui, url: 'https://docs.google.com/document/d/' + t.file_id + '/edit', penanda: b, wajib: (DE_JENIS[t.kode] || {}).wajib || [] };
  }));
}
function dePindaiFile_(fileId) {
  var f = DriveApp.getFileById(fileId);
  if (f.getMimeType() !== MimeType.GOOGLE_DOCS) throw GalatPengguna_('Template harus berupa Google Docs (buka berkas Word lalu File → Simpan sebagai Google Dokumen).');
  var doc = DocumentApp.openById(fileId), teks = deWilayahDocs_(doc).map(function (w) { return w.getText(); }).join('\n');
  var p = dePindaiTeks(teks), unik = {};
  p.forEach(function (x) { unik[(x.jenis || '') + x.kunci] = 1; });
  return Object.keys(unik);
}
function apiDeTemplatePindai_(ctx, d) {
  var t = DB.all('DE_Template').filter(function (x) { return x.kode === d.kode; })[0]; if (!t) return fail_('Template tidak ditemukan.');
  var bidang = dePindaiFile_(t.file_id), wajib = (DE_JENIS[t.kode] || {}).wajib || [], kurang = wajib.filter(function (w) { return bidang.indexOf(w) < 0; });
  withLock_(function () { DB.update('DE_Template', [{ id: t.id, bidang: JSON.stringify(bidang), versi: num_(t.versi) + 1, diperbarui: nowIso_() }]); });
  catat_(ctx, 'TEMPLATE_DOK_PINDAI', 'DE_Template', t.id, bidang.length + ' penanda');
  return ok_({ penanda: bidang, kurang: kurang }, kurang.length ? 'Dipindai, tetapi penanda wajib hilang: {{' + kurang.join('}}, {{') + '}}.' : 'Template dipindai: ' + bidang.length + ' penanda.');
}
function apiDeTemplateGanti_(ctx, d) {
  var t = DB.all('DE_Template').filter(function (x) { return x.kode === d.kode; })[0]; if (!t) return fail_('Template tidak ditemukan.');
  var id = (String(d.url || '').match(/[-\w]{25,}/) || [])[0]; if (!id) return fail_('URL Google Docs tidak valid.');
  var bidang = dePindaiFile_(id), kurang = ((DE_JENIS[t.kode] || {}).wajib || []).filter(function (w) { return bidang.indexOf(w) < 0; });
  if (kurang.length) return fail_('Template belum memuat penanda wajib {{' + kurang.join('}}, {{') + '}} di baris tabel.');
  var salin = DriveApp.getFileById(id).makeCopy('Template Laporan — ' + t.nama + ' (kustom)', DriveApp.getFolderById(prop_('FOLDER_TEMPLATE')));
  withLock_(function () { DB.update('DE_Template', [{ id: t.id, file_id: salin.getId(), bidang: JSON.stringify(bidang), versi: num_(t.versi) + 1, diperbarui: nowIso_() }]); });
  catat_(ctx, 'TEMPLATE_DOK_GANTI', 'DE_Template', t.id, salin.getId());
  return ok_({ url: salin.getUrl() }, 'Template diganti (salinan disimpan di folder aplikasi).');
}
function apiDeTemplateReset_(ctx, d) {
  var t = DB.all('DE_Template').filter(function (x) { return x.kode === d.kode; })[0]; if (!t) return fail_('Template tidak ditemukan.');
  var fid = deBuatTemplate_(t.kode, DriveApp.getFolderById(prop_('FOLDER_TEMPLATE')));
  withLock_(function () { DB.update('DE_Template', [{ id: t.id, file_id: fid, bidang: JSON.stringify(dePindaiFile_(fid)), versi: num_(t.versi) + 1, diperbarui: nowIso_() }]); });
  catat_(ctx, 'TEMPLATE_DOK_RESET', 'DE_Template', t.id, '');
  return ok_({ url: 'https://docs.google.com/document/d/' + fid + '/edit' }, 'Template dikembalikan ke bawaan.');
}

;
/* ======================= Impor.gs ======================= */
/**
 * Impor.gs — Migrasi / impor data (pola gas-migrasi-database).
 * - Sumber hanya DIBACA (spreadsheet lain milik akun yang sama, atau baris CSV).
 * - Kolom dibaca berdasarkan NAMA header (dengan alias), bukan posisi.
 * - Idempoten: upsert berdasarkan kunci alami; dijalankan 2× hasilnya sama. Mendukung dry-run & delta sync.
 * - Data dari ScanEd versi lain (punya kolom id) dipindah utuh beserta ID-nya (relasi & foto Drive tetap valid).
 */
var IMPOR_SHEET = {
  Kelas: ['Kelas', 'Rombel', 'Data Kelas'], Siswa: ['Siswa', 'Data Siswa', 'DataSiswa', 'Peserta Didik'], Mapel: ['Mapel', 'Mata Pelajaran', 'MataPelajaran'],
  Guru: ['Pengguna', 'Guru', 'Data Guru'], Penugasan: ['Penugasan'], JenisUjian: ['JenisUjian', 'Jenis Ujian'], TemplateLJK: ['TemplateLJK'],
  Ujian: ['Ujian'], HasilScan: ['HasilScan']
};
var IMPOR_URUTAN = ['Kelas', 'Mapel', 'JenisUjian', 'Guru', 'Siswa', 'Penugasan', 'TemplateLJK', 'Ujian', 'HasilScan'];
var IMPOR_ALIAS = {
  nama_lengkap: ['nama_lengkap', 'nama', 'nama_siswa', 'nama_peserta', 'name'], nis: ['nis', 'no_induk', 'nomor_induk', 'nipd'], nisn: ['nisn'],
  kelas: ['kelas', 'rombel', 'nama_kelas', 'nama_rombel', 'id_kelas'], jk: ['jk', 'jenis_kelamin', 'l_p', 'gender'],
  nama_kelas: ['nama_kelas', 'kelas', 'rombel', 'nama_rombel'], tingkat: ['tingkat', 'tingkat_kelas', 'jenjang'], tahun_ajaran: ['tahun_ajaran', 'ta', 'tahun_pelajaran'],
  nama_mapel: ['nama_mapel', 'mapel', 'mata_pelajaran', 'nama'], kode: ['kode', 'kode_mapel'],
  nama: ['nama', 'nama_guru', 'nama_lengkap'], username: ['username', 'user', 'nama_pengguna'], nip: ['nip', 'nuptk'], email: ['email', 'surel'], peran: ['peran', 'role']
};
function normKunci_(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''); }
function ambilAlias_(o, kunci) {
  var a = IMPOR_ALIAS[kunci] || [kunci];
  for (var i = 0; i < a.length; i++) { var v = o[a[i]]; if (v !== undefined && String(v).trim() !== '') return String(v).trim(); }
  return '';
}
function bukaSumber_(idAtauUrl) {
  var m = String(idAtauUrl || '').match(/\/d\/([A-Za-z0-9_-]{20,})/), id = m ? m[1] : String(idAtauUrl || '').trim();
  if (!id) throw GalatPengguna_('Tempel URL atau ID spreadsheet sumber.');
  if (id === prop_('SPREADSHEET_ID')) throw GalatPengguna_('Itu spreadsheet aplikasi ini. Tempel spreadsheet SUMBER (data lama).');
  try { return SpreadsheetApp.openById(id); } catch (e) { throw GalatPengguna_('Spreadsheet tidak bisa dibuka. Pastikan ID benar & milik akun Google yang sama.'); }
}
/** Baca sheet sumber → array objek dengan kunci ter-normalisasi (nilai tampilan → angka 0 di depan aman). */
function bacaSumber_(ss, nama) {
  var nm = (IMPOR_SHEET[nama] || [nama]), sh = null;
  for (var i = 0; i < nm.length && !sh; i++) sh = ss.getSheetByName(nm[i]);
  if (!sh) return null;
  var v = sh.getDataRange().getDisplayValues(); if (v.length <= 1) return [];
  var h = v[0].map(normKunci_);
  return v.slice(1).filter(function (r) { return r.join('') !== ''; }).map(function (r) { var o = {}; h.forEach(function (k, i) { if (k) o[k] = r[i]; }); return o; });
}
function idScanEd_(t, id) { return !!id && String(id).indexOf(SKEMA[t].awalan) === 0; }

/**
 * Upsert generik. plan: { t, kunci(o)→string, baris[], ubah[] (kolom boleh diperbarui), hanyaDraf }
 * Menulis 1× insert + 1× update. Mengembalikan laporan.
 */
function upsertImpor_(plan, dryRun) {
  var t = plan.t, kk = kolom_(t)[0], target = DB.all(t, { segar: true }), idx = {};
  var kunci = function (o) { return [].concat(plan.kunci(o) || []).filter(function (k) { return k && !/^[a-z]:$|^\|/.test(k); }); };
  target.forEach(function (o) { kunci(o).forEach(function (k) { if (!idx[k]) idx[k] = o; }); });
  var lap = { sumber: plan.baris.length, ditambah: 0, diperbarui: 0, dilewati: 0 }, baru = [], ubah = [], lihat = {};
  plan.baris.forEach(function (src) {
    var ks = kunci(src);
    if (!ks.length || ks.some(function (k) { return lihat[k]; })) { lap.dilewati++; return; }
    ks.forEach(function (k) { lihat[k] = 1; });
    var ada = null; for (var i = 0; i < ks.length && !ada; i++) ada = idx[ks[i]] || null;
    if (ada) {
      if (plan.hanyaDraf && ada.status === 'Final') { lap.dilewati++; return; }
      var u = {}, beda = false;
      (plan.ubah || []).forEach(function (f) { if (src[f] !== undefined && src[f] !== '' && String(ada[f]) !== String(src[f])) { u[f] = src[f]; beda = true; } });
      if (beda) { u[kk] = ada[kk]; ubah.push(u); lap.diperbarui++; } else lap.dilewati++;
    } else { baru.push(src); lap.ditambah++; }
  });
  if (!dryRun) {
    if (baru.length) {
      var perluId = baru.filter(function (o) { return !o[kk]; });
      if (perluId.length) { var ids = idBaru_(t, perluId.length); perluId.forEach(function (o, i) { o[kk] = ids[i]; }); }
      DB.insert(t, baru);
    }
    if (ubah.length) DB.update(t, ubah);
  }
  lap.baru = baru;
  return lap;
}

/** Inti impor siswa + kelas (dipakai impor spreadsheet & CSV). */
function imporSiswaInti_(sumberKelas, sumberSiswa, dryRun, timpa, idKelasBawaan, peringatan) {
  var lap = {}, ta = setting_('tahun_ajaran'), kelasTarget = DB.all('Kelas', { segar: true });
  var petaKelas = {};                                       // nama/id sumber (lower) → id target
  kelasTarget.forEach(function (k) { petaKelas[k.id.toLowerCase()] = k.id; petaKelas[k.nama_kelas.toLowerCase()] = petaKelas[k.nama_kelas.toLowerCase()] || k.id; });
  var kelasBaru = [];
  (sumberKelas || []).forEach(function (o) {
    var nama = ambilAlias_(o, 'nama_kelas'); if (!nama) return;
    kelasBaru.push({ id: idScanEd_('Kelas', o.id) ? o.id : '', nama_kelas: nama, tingkat: ambilAlias_(o, 'tingkat'), tahun_ajaran: ambilAlias_(o, 'tahun_ajaran') || ta, status: o.status || 'Aktif', diperbarui: nowIso_(), _src: o.id || nama });
  });
  // kelas yang hanya disebut di data siswa → buat otomatis
  (sumberSiswa || []).forEach(function (o) {
    var k = ambilAlias_(o, 'kelas');
    if (k && !petaKelas[k.toLowerCase()] && !kelasBaru.some(function (x) { return x.nama_kelas.toLowerCase() === k.toLowerCase() || String(x._src).toLowerCase() === k.toLowerCase(); }) && !idScanEd_('Kelas', k))
      kelasBaru.push({ id: '', nama_kelas: k, tingkat: '', tahun_ajaran: ta, status: 'Aktif', diperbarui: nowIso_(), _src: k });
  });
  {
    lap.Kelas = upsertImpor_({ t: 'Kelas', baris: kelasBaru, ubah: timpa ? ['tingkat'] : [], kunci: function (o) { return [o.id, (o.nama_kelas || '').toLowerCase() + '|' + (o.tahun_ajaran || ta)]; } }, dryRun);
    // peta ulang (termasuk kelas baru)
    var semuaK = DB.all('Kelas', { segar: !dryRun });
    kelasBaru.forEach(function (k, i) {
      var tgt = semuaK.filter(function (x) { return x.nama_kelas.toLowerCase() === k.nama_kelas.toLowerCase() && x.tahun_ajaran === k.tahun_ajaran; })[0];
      var id = tgt ? tgt.id : (k.id || 'BARU-' + i);
      petaKelas[String(k._src).toLowerCase()] = id; petaKelas[k.nama_kelas.toLowerCase()] = id;
    });
    delete lap.Kelas.baru;
  }
  if (sumberSiswa) {
    var tanpaKelas = 0, siswa = [];
    sumberSiswa.forEach(function (o) {
      var nama = ambilAlias_(o, 'nama_lengkap'), nis = ambilAlias_(o, 'nis').replace(/\D/g, ''), nisn = ambilAlias_(o, 'nisn').replace(/\D/g, '');
      if (!nama || (!nis && !nisn)) return;
      var kSrc = ambilAlias_(o, 'kelas'), idK = kSrc ? petaKelas[kSrc.toLowerCase()] : idKelasBawaan;
      if (!idK) { tanpaKelas++; return; }
      var jk = ambilAlias_(o, 'jk').toUpperCase(); jk = /^(L|LAKI)/.test(jk) ? 'L' : /^(P|PEREMPUAN|W)/.test(jk) ? 'P' : '';
      siswa.push({ id: idScanEd_('Siswa', o.id) ? o.id : '', nama_lengkap: nama, nis: nis, nisn: nisn, id_kelas: idK, jk: jk, status: o.status || 'Aktif', diperbarui: nowIso_() });
    });
    if (tanpaKelas) peringatan.push(tanpaKelas + ' siswa dilewati karena kolom kelas kosong/tidak dikenal.');
    var target = DB.all('Siswa', { segar: true });
    var nisnT = {}, nisT = {}; target.forEach(function (s) { if (s.nisn) nisnT[s.nisn] = s.id; if (s.nis) nisT[s.nis] = s.id; });
    lap.Siswa = upsertImpor_({ t: 'Siswa', baris: siswa, ubah: timpa ? ['nama_lengkap', 'nis', 'nisn', 'id_kelas', 'jk'] : [],
      kunci: function (o) { return [o.id, o.nisn ? 'n:' + o.nisn : '', o.nis ? 's:' + o.nis : '']; } }, dryRun);
    delete lap.Siswa.baru;
    var ganda = {}; siswa.forEach(function (s) { var k = s.nisn || s.nis; ganda[k] = (ganda[k] || 0) + 1; });
    var g = Object.keys(ganda).filter(function (k) { return ganda[k] > 1; });
    if (g.length) peringatan.push('NIS/NISN ganda di sumber (hanya baris pertama dipakai): ' + g.slice(0, 10).join(', ') + (g.length > 10 ? '…' : ''));
  }
  return lap;
}
function imporSiswaDariBaris_(rows, dryRun, timpa, idKelas) {
  var pw = [], norm = rows.map(function (r) { var o = {}; Object.keys(r).forEach(function (k) { o[normKunci_(k)] = r[k]; }); return o; });
  var lap = withLockBila_(!dryRun, function () { return imporSiswaInti_(null, norm, dryRun, timpa, idKelas, pw); });
  lap.peringatan = pw;
  return lap;
}
function withLockBila_(kunci, fn) { return kunci ? withLock_(fn) : fn(); }

/** Endpoint impor dari spreadsheet lain. d: { sumber, tabel[], dryRun, timpa } */
function apiImporJalankan_(ctx, d) {
  var ss = bukaSumber_(d.sumber), pilih = (d.tabel && d.tabel.length ? d.tabel : ['Kelas', 'Siswa', 'Mapel', 'Guru']), dry = d.dryRun !== false, timpa = !!d.timpa;
  var lap = {}, pw = [], sandiBaru = [];
  var jalan = function () {
    var src = {};
    IMPOR_URUTAN.forEach(function (t) { if (pilih.indexOf(t) > -1) src[t] = bacaSumber_(ss, t); });
    pilih.forEach(function (t) { if (src[t] === null) pw.push('Sheet "' + t + '" tidak ditemukan di sumber (dicari: ' + IMPOR_SHEET[t].join(', ') + ').'); });
    if (src.Kelas || src.Siswa) Object.assign(lap, imporSiswaInti_(src.Kelas, src.Siswa, dry, timpa, '', pw));
    if (src.Mapel) lap.Mapel = bersih_(upsertImpor_({ t: 'Mapel', ubah: timpa ? ['kode'] : [], baris: src.Mapel.map(function (o) { return { id: idScanEd_('Mapel', o.id) ? o.id : '', nama_mapel: ambilAlias_(o, 'nama_mapel'), kode: ambilAlias_(o, 'kode'), status: o.status || 'Aktif', diperbarui: nowIso_() }; }).filter(function (o) { return o.nama_mapel; }),
      kunci: function (o) { return [o.id, String(o.nama_mapel || '').toLowerCase()]; } }, dry));
    if (src.JenisUjian) lap.JenisUjian = bersih_(upsertImpor_({ t: 'JenisUjian', baris: src.JenisUjian.map(function (o) { return { id: idScanEd_('JenisUjian', o.id) ? o.id : '', nama: ambilAlias_(o, 'nama'), status: o.status || 'Aktif', diperbarui: nowIso_() }; }).filter(function (o) { return o.nama; }),
      kunci: function (o) { return [o.id, String(o.nama || '').toLowerCase()]; } }, dry));
    if (src.Guru) {
      var lewatAdmin = 0, guru = [];
      src.Guru.forEach(function (o) {
        var peran = String(ambilAlias_(o, 'peran')).toUpperCase();
        if (peran === 'ADMIN') { lewatAdmin++; return; }
        var nama = ambilAlias_(o, 'nama'), user = ambilAlias_(o, 'username').toLowerCase() || normNama_(nama).replace(/ /g, '.').slice(0, 30);
        if (!nama || !/^[a-z0-9._-]{3,30}$/.test(user)) return;
        var g = { id: idScanEd_('Pengguna', o.id) ? o.id : '', nama: nama, username: user, peran: 'GURU', nip: ambilAlias_(o, 'nip'), email: ambilAlias_(o, 'email'), status: o.status || 'Aktif', dibuat_pada: nowIso_(), diperbarui: nowIso_() };
        if (o.hash_sandi && o.salt) { g.hash_sandi = o.hash_sandi; g.salt = o.salt; g.harus_ganti = o.harus_ganti || 'N'; }
        else { var s = sandiAcak_(10); g.salt = Utilities.getUuid(); g.hash_sandi = dry ? '' : hashPass_(s, g.salt); g.harus_ganti = 'Y'; g._sandi = s; }
        guru.push(g);
      });
      if (lewatAdmin) pw.push(lewatAdmin + ' akun Admin di sumber sengaja tidak diimpor (Admin dibuat di aplikasi ini).');
      var lg = upsertImpor_({ t: 'Pengguna', ubah: timpa ? ['nama', 'nip', 'email'] : [], baris: guru, kunci: function (o) { return [o.id, 'u:' + String(o.username || '').toLowerCase()]; } }, dry);
      (lg.baru || []).forEach(function (g) { if (g._sandi) sandiBaru.push({ nama: g.nama, username: g.username, sandi: dry ? '(dibuat saat impor)' : g._sandi }); });
      lap.Guru = bersih_(lg);
    }
    ['Penugasan', 'TemplateLJK', 'Ujian', 'HasilScan'].forEach(function (t) {
      if (!src[t]) return;
      var baris = src[t].filter(function (o) { return idScanEd_(t, o.id); }).map(function (o) { var x = {}; kolom_(t).forEach(function (k) { if (o[k] !== undefined) x[k] = o[k]; }); return x; });
      if (src[t].length && !baris.length) pw.push('Sheet ' + t + ' bukan format ScanEd (tidak ada kolom id ' + SKEMA[t].awalan + '…), dilewati.');
      var yatim = 0;
      if (t === 'Ujian') baris = baris.filter(function (o) { var ok = (dry || DB.byId('Kelas', o.id_kelas)) && (dry || DB.byId('Pengguna', o.id_guru)); if (!ok) yatim++; return ok; });
      if (t === 'HasilScan') baris = baris.filter(function (o) { var ok = dry || (DB.byId('Ujian', o.id_ujian) && DB.byId('Siswa', o.id_siswa)); if (!ok) yatim++; return ok; });
      if (yatim) pw.push(yatim + ' baris ' + t + ' dilewati karena relasinya (kelas/guru/siswa/ujian) tidak ada.');
      lap[t] = bersih_(upsertImpor_({ t: t, baris: baris, hanyaDraf: t === 'HasilScan', ubah: t === 'HasilScan' ? ['jawaban_final', 'jml_benar', 'jml_salah', 'jml_kosong', 'nilai', 'status', 'jml_koreksi_manual', 'diperbarui'] : [],
        kunci: function (o) { return o[kolom_(t)[0]]; } }, dry));
    });
  };
  if (dry) jalan(); else withLock_(jalan);
  if (!dry) {
    IMPOR_URUTAN.forEach(function (t) { var tt = t === 'Guru' ? 'Pengguna' : t; delProp_('SEQ_' + tt); bump_('tbl_' + tt); });
    CacheService.getScriptCache().remove('m_ringkas');
    catat_(ctx, 'IMPOR_RUN', 'Impor', ss.getId(), Object.keys(lap).map(function (k) { return k + ' +' + lap[k].ditambah + '/~' + lap[k].diperbarui; }).join(', '));
  }
  return ok_({ sumber: { nama: ss.getName(), id: ss.getId() }, dryRun: dry, laporan: lap, peringatan: pw, akunBaru: sandiBaru }, dry ? 'Pindai selesai — belum ada data yang ditulis.' : 'Impor selesai.');
}
function bersih_(l) { delete l.baru; return l; }

;
/* ======================= Setup.gs ======================= */
/**
 * Setup.gs — Pemasangan & perawatan (jalankan dari editor Apps Script).
 *   setupAppEnvironment()  → SEKALI saat pemasangan (aman diulang, tidak menimpa data/rahasia)
 *   resetSandiAdmin()      → bila sandi admin lupa (sandi baru tampil di Log eksekusi)
 *   rotasiSecretSesi()     → keluarkan semua pengguna dari semua perangkat
 *   cekPerforma()          → status cache, trigger, dan penyimpanan
 *   matikanKeepWarm() / nyalakanKeepWarm()
 *   isiDataContoh()        → OPSIONAL: data uji coba (kelas, siswa, mapel, guru demo)
 */
function setupAppEnvironment() {
  var log = [], t0 = Date.now();
  Logger.log('🚀 Memasang ' + APP.NAMA + ' v' + APP.VERSI + ' …');

  // 1) Folder Drive
  var root = folderAda_(prop_('ROOT_FOLDER_ID')) || DriveApp.createFolder('ScanEd — Smart OMR');
  setProp_('ROOT_FOLDER_ID', root.getId());
  var sub = { FOLDER_FOTO: 'Foto Lembar Jawaban', FOLDER_LAPORAN: 'Laporan', FOLDER_TEMPLATE: 'Template Dokumen', FOLDER_CADANGAN: 'Cadangan' };
  Object.keys(sub).forEach(function (k) {
    var f = folderAda_(prop_(k));
    if (!f) { var it = root.getFoldersByName(sub[k]); f = it.hasNext() ? it.next() : root.createFolder(sub[k]); log.push('+ folder ' + sub[k]); }
    setProp_(k, f.getId());
  });

  // 2) Spreadsheet database
  var ss = null;
  try { if (prop_('SPREADSHEET_ID')) ss = SpreadsheetApp.openById(prop_('SPREADSHEET_ID')); } catch (e) { ss = null; }
  if (!ss) { ss = SpreadsheetApp.create('Database — ScanEd Smart OMR'); DriveApp.getFileById(ss.getId()).moveTo(root); log.push('+ spreadsheet database'); }
  setProp_('SPREADSHEET_ID', ss.getId()); _SS = ss; _SH = {}; _HDR = {};
  try { ss.setSpreadsheetTimeZone(APP.TZ); } catch (e) { }

  // 3) Sheet & kolom (hanya MENAMBAH)
  Object.keys(SKEMA).forEach(function (t) {
    var kol = SKEMA[t].kolom, sh = ss.getSheetByName(t);
    if (!sh) {
      sh = ss.insertSheet(t);
      if (sh.getMaxRows() < 1000) sh.insertRowsAfter(sh.getMaxRows(), 1000 - sh.getMaxRows());
      if (sh.getMaxColumns() < kol.length) sh.insertColumnsAfter(sh.getMaxColumns(), kol.length - sh.getMaxColumns());
      sh.getRange(1, 1, sh.getMaxRows(), kol.length).setNumberFormat('@');
      sh.getRange(1, 1, 1, kol.length).setValues([kol]);
      log.push('+ sheet ' + t);
    } else {
      var ada = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(String).filter(String);
      var kurang = kol.filter(function (k) { return ada.indexOf(k) < 0; });
      if (kurang.length) {
        if (sh.getMaxColumns() < ada.length + kurang.length) sh.insertColumnsAfter(sh.getMaxColumns(), ada.length + kurang.length - sh.getMaxColumns());
        sh.getRange(1, ada.length + 1, sh.getMaxRows(), kurang.length).setNumberFormat('@');
        sh.getRange(1, ada.length + 1, 1, kurang.length).setValues([kurang]);
        log.push('+ kolom ' + t + ': ' + kurang.join(', '));
      }
    }
    var n = Math.max(kol.length, sh.getLastColumn());
    sh.getRange(1, 1, 1, n).setFontWeight('bold').setBackground('#0B1437').setFontColor('#FFFFFF');
    sh.setFrozenRows(1);
  });
  ['Sheet1', 'Lembar1', 'Sheet 1'].forEach(function (nm) { var s = ss.getSheetByName(nm); if (s && s.getLastRow() <= 1 && ss.getSheets().length > 1) ss.deleteSheet(s); });

  // 4) Data awal (tidak menimpa yang sudah ada)
  withLock_(function () {
    var setAda = {}; DB.all('Pengaturan', { segar: true }).forEach(function (r) { setAda[r.kunci] = 1; });
    var setBaru = Object.keys(PENGATURAN_AWAL).filter(function (k) { return !setAda[k]; }).map(function (k) { return { kunci: k, nilai: PENGATURAN_AWAL[k], diperbarui: nowIso_() }; });
    if (setBaru.length) { DB.insert('Pengaturan', setBaru); log.push('+ ' + setBaru.length + ' pengaturan bawaan'); }
    if (!DB.count('JenisUjian')) {
      var jn = ['Ulangan Harian', 'Penilaian Tengah Semester', 'Penilaian Akhir Semester', 'Kuis', 'Try Out'], ids = idBaru_('JenisUjian', jn.length);
      DB.insert('JenisUjian', jn.map(function (n, i) { return { id: ids[i], nama: n, status: 'Aktif', diperbarui: nowIso_() }; })); log.push('+ jenis ujian bawaan');
    }
    if (!DB.count('TemplateLJK')) {
      var tp = [['LJK 40 Soal A–E', 40, 5], ['LJK 50 Soal A–E', 50, 5], ['LJK 25 Soal A–D', 25, 4], ['LJK 100 Soal A–E', 100, 5]], tid = idBaru_('TemplateLJK', tp.length);
      DB.insert('TemplateLJK', tp.map(function (x, i) { return { id: tid[i], nama: x[0], jumlah_soal: x[1], jumlah_opsi: x[2], pakai_nis: 'Y', digit_nis: 10, kolom_jawaban: 0, status: 'Aktif', dibuat_oleh: 'SISTEM', dibuat_pada: nowIso_(), diperbarui: nowIso_() }; }));
      log.push('+ template LJK bawaan');
    }
    if (aiSeed_()) log.push('+ 4 penyedia AI (isi kunci di menu Pengaturan → Penyedia AI)');
  });

  // 5) Admin pertama + rahasia
  secret_();
  var sandiAdmin = '';
  if (!DB.all('Pengguna', { segar: true }).some(function (u) { return u.peran === 'ADMIN'; })) {
    sandiAdmin = sandiAcak_(12);
    var salt = Utilities.getUuid();
    withLock_(function () { DB.insert('Pengguna', [{ id: idBaru_('Pengguna'), nama: 'Administrator', username: 'admin', peran: 'ADMIN', nip: '', email: Session.getEffectiveUser().getEmail() || '', hash_sandi: hashPass_(sandiAdmin, salt), salt: salt, status: 'Aktif', harus_ganti: 'Y', login_terakhir: '', dibuat_pada: nowIso_(), diperbarui: nowIso_() }]); });
    log.push('+ akun admin');
  }

  // 6) Template laporan (Doc Engine)
  try { log = log.concat(deSiapkanTemplate_()); } catch (e) { log.push('⚠ template laporan: ' + e.message); }

  // 7) Catatan ID (Kelas B) — hanya untuk dibaca manusia; kode membaca dari Script Properties
  var cfg = ss.getSheetByName('AppConfig') || ss.insertSheet('AppConfig');
  var isi = [['kunci', 'nilai', 'keterangan'], ['APP', APP.NAMA + ' v' + APP.VERSI, 'Versi backend'], ['SPREADSHEET_ID', ss.getId(), 'Database (sheet ini)'], ['ROOT_FOLDER_ID', root.getId(), 'Folder induk di Drive'],
    ['FOLDER_FOTO', prop_('FOLDER_FOTO'), 'Foto LJK'], ['FOLDER_LAPORAN', prop_('FOLDER_LAPORAN'), 'PDF laporan'], ['FOLDER_TEMPLATE', prop_('FOLDER_TEMPLATE'), 'Template Docs'], ['FOLDER_CADANGAN', prop_('FOLDER_CADANGAN'), 'Cadangan mingguan'],
    ['CATATAN', 'Rahasia (sesi, kunci AI) ada di Script Properties — tidak pernah ditulis di sheet ini.', ''], ['DIPERBARUI', nowIso_(), '']];
  cfg.clear(); cfg.getRange(1, 1, isi.length, 3).setValues(isi); cfg.getRange(1, 1, 1, 3).setFontWeight('bold'); cfg.autoResizeColumns(1, 3);

  // 8) Trigger & pemanasan
  pasangTrigger_(log);
  ['Pengaturan', 'Pengguna', 'Kelas', 'Siswa', 'Mapel', 'Penugasan', 'JenisUjian', 'TemplateLJK', 'Ujian', 'HasilScan', 'Pengaturan_AI', 'DE_Template', 'DE_Dokumen'].forEach(function (t) { bump_('tbl_' + t); });
  bump_('ai'); bump_('dash');
  warmCaches_('setup');

  Logger.log('');
  log.forEach(function (l) { Logger.log('   ' + l); });
  Logger.log('✅ Setup selesai dalam ' + Math.round((Date.now() - t0) / 1000) + ' detik.');
  Logger.log('   Spreadsheet : ' + ss.getUrl());
  Logger.log('   Folder Drive: ' + root.getUrl());
  if (sandiAdmin) {
    Logger.log('');
    Logger.log('🔐 AKUN ADMIN PERTAMA (catat sekarang — hanya tampil SEKALI, wajib diganti saat masuk pertama)');
    Logger.log('   Username : admin');
    Logger.log('   Sandi    : ' + sandiAdmin);
  }
  Logger.log('');
  Logger.log('➡️  Lanjut: Terapkan → Deployment baru → Aplikasi web (Jalankan sebagai: Saya, Akses: Siapa saja) → salin URL /exec ke js/config.js');
}
function folderAda_(id) { if (!id) return null; try { var f = DriveApp.getFolderById(id); return f.isTrashed() ? null : f; } catch (e) { return null; } }

/* ================================ TRIGGER ================================ */
function pasangTrigger_(log) {
  var ada = ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); });
  if (prop_('KEEP_WARM', 'on') !== 'off' && ada.indexOf('keepWarm') < 0) { ScriptApp.newTrigger('keepWarm').timeBased().everyMinutes(5).create(); if (log) log.push('+ trigger keepWarm (5 menit)'); }
  if (ada.indexOf('tugasHarian') < 0) { ScriptApp.newTrigger('tugasHarian').timeBased().atHour(1).everyDays(1).inTimezone(APP.TZ).create(); if (log) log.push('+ trigger tugasHarian (01.00 WIB)'); }
}
/** Menjaga server & cache tetap hangat pada jam sekolah (05.00–19.59 WIB). */
function keepWarm() {
  if (prop_('KEEP_WARM', 'on') === 'off') return;
  var jam = Number(Utilities.formatDate(new Date(), APP.TZ, 'H'));
  if (jam < 5 || jam > 19) return;
  warmCaches_('tick');
  var c = CacheService.getScriptCache();
  if (!c.get('ai_flush')) { c.put('ai_flush', '1', 1800); try { aiFlushPemakaian_(); } catch (e) { } }
}
/** Harian 01.00: cadangan mingguan (Minggu), aturan penyimpanan foto, salin pemakaian AI. */
function tugasHarian() {
  try { aiFlushPemakaian_(); } catch (e) { }
  if (Utilities.formatDate(new Date(), APP.TZ, 'u') === '7') { try { cadangkanDatabase(); } catch (e) { console.error('Cadangan: ' + e.message); } }
  try { bersihkanFotoLama_(); } catch (e) { console.error('Retensi foto: ' + e.message); }
}
function cadangkanDatabase() {
  var folder = DriveApp.getFolderById(prop_('FOLDER_CADANGAN'));
  DriveApp.getFileById(prop_('SPREADSHEET_ID')).makeCopy('Cadangan ScanEd ' + Utilities.formatDate(new Date(), APP.TZ, 'yyyy-MM-dd HHmm'), folder);
  var f = [], it = folder.getFiles(); while (it.hasNext()) f.push(it.next());
  f.sort(function (a, b) { return b.getDateCreated() - a.getDateCreated(); }).slice(8).forEach(function (x) { x.setTrashed(true); });
  Logger.log('✅ Cadangan dibuat. Disimpan 8 terakhir.');
}
function bersihkanFotoLama_() {
  var bln = num_(setting_('foto_retensi_bulan', '0'));
  if (!bln) return 0;
  var batas = new Date(); batas.setMonth(batas.getMonth() - bln);
  var sh = sheet_('HasilScan'), h = header_('HasilScan'), last = sh.getLastRow(); if (last < 2) return 0;
  var iF = h.indexOf('id_file_foto'), iW = h.indexOf('waktu_scan'), data = sh.getRange(2, 1, last - 1, h.length).getValues(), ubah = [], bytes = 0, mulai = Date.now();
  data.forEach(function (b, i) {
    if (ubah.length >= 300 || Date.now() - mulai > 240000) return;
    if (b[iF] && new Date(b[iW]) < batas) {
      try { var f = DriveApp.getFileById(String(b[iF])); bytes += f.getSize(); f.setTrashed(true); } catch (e) { }
      var o = keObjek_('HasilScan', h, b); o.id_file_foto = ''; ubah.push({ row: i + 2, obj: o });
    }
  });
  if (ubah.length) {
    withLock_(function () { tulisBarisBanyak_('HasilScan', ubah); });
    setProps_({ FOTO_JUMLAH: String(Math.max(0, num_(prop_('FOTO_JUMLAH', '0')) - ubah.length)), FOTO_BYTES: String(Math.max(0, num_(prop_('FOTO_BYTES', '0')) - bytes)) });
    catat_(null, 'RETENSI_FOTO', 'HasilScan', '', ubah.length + ' foto lebih lama dari ' + bln + ' bulan dipindah ke sampah');
    tulisLog_();
  }
  return ubah.length;
}

/* ============================ ALAT EDITOR ============================ */
function resetSandiAdmin() {
  var a = DB.all('Pengguna', { segar: true }).filter(function (u) { return u.peran === 'ADMIN'; })[0];
  if (!a) { Logger.log('Belum ada admin. Jalankan setupAppEnvironment().'); return; }
  var s = sandiAcak_(12), salt = Utilities.getUuid();
  withLock_(function () { DB.update('Pengguna', [{ id: a.id, hash_sandi: hashPass_(s, salt), salt: salt, status: 'Aktif', harus_ganti: 'Y', diperbarui: nowIso_() }]); });
  cabutSesi_(a.id);
  CacheService.getScriptCache().removeAll(['lgk_' + a.username, 'lgg_' + a.username]);
  Logger.log('🔐 Sandi baru untuk "' + a.username + '": ' + s + '  (wajib diganti saat masuk)');
}
function rotasiSecretSesi() { setProp_('SESSION_SECRET', acak_(64)); Logger.log('✅ SESSION_SECRET dirotasi — semua pengguna harus masuk lagi.'); }
function matikanKeepWarm() {
  setProp_('KEEP_WARM', 'off');
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'keepWarm') ScriptApp.deleteTrigger(t); });
  Logger.log('keepWarm dimatikan (hemat kuota trigger). Pemanasan dari browser tetap jalan.');
}
function nyalakanKeepWarm() { setProp_('KEEP_WARM', 'on'); pasangTrigger_(); Logger.log('keepWarm dinyalakan.'); }
function cekPerforma() {
  var c = CacheService.getScriptCache(), p = PROPS_.getProperties(), ukuran = JSON.stringify(p).length;
  Logger.log('Versi           : ' + APP.VERSI);
  Logger.log('Pemanasan akhir : ' + (c.get('warm_last') || 'belum ada'));
  Logger.log('Cache master    : ' + (CacheX.get('tb_Pengguna_' + vers_(['tbl_Pengguna'])[0]) ? 'HANGAT' : 'dingin'));
  Logger.log('Cache hasil     : ' + (c.get('m_ringkas_' + vers_(['tbl_HasilScan'])[0]) ? 'HANGAT' : 'dingin'));
  Logger.log('Trigger         : ' + ScriptApp.getProjectTriggers().map(function (t) { return t.getHandlerFunction(); }).join(', '));
  Logger.log('KEEP_WARM       : ' + (p.KEEP_WARM || 'on'));
  Logger.log('Script Props    : ' + Math.round(ukuran / 1024) + ' KB dari ±500 KB');
  Logger.log('Foto tersimpan  : ' + (p.FOTO_JUMLAH || 0) + ' berkas, ' + Math.round(num_(p.FOTO_BYTES || 0) / 1048576) + ' MB');
}

/** OPSIONAL — data uji coba. Jangan dijalankan di database sekolah yang sudah berisi data asli. */
function isiDataContoh() {
  if (DB.count('Siswa') > 0) { Logger.log('Database sudah berisi siswa — data contoh tidak ditambahkan.'); return; }
  var ta = setting_('tahun_ajaran'), sandi = sandiAcak_(10), salt = Utilities.getUuid();
  var depan = ['Ahmad', 'Siti', 'Dewi', 'Rian', 'Bayu', 'Nur', 'Putri', 'Fajar', 'Rizky', 'Aulia', 'Dimas', 'Intan', 'Galih', 'Salsa', 'Yoga', 'Nabila', 'Hendra', 'Laras'];
  var belakang = ['Pratama', 'Lestari', 'Nurhaliza', 'Saputra', 'Aditya', 'Rahmawati', 'Hidayat', 'Wulandari', 'Kusuma', 'Ramadhan', 'Permata', 'Santoso'];
  withLock_(function () {
    var kn = ['X-A', 'X-B', 'XI-IPA 1'], kid = idBaru_('Kelas', kn.length);
    DB.insert('Kelas', kn.map(function (n, i) { return { id: kid[i], nama_kelas: n, tingkat: n.indexOf('XI') === 0 ? 'XI' : 'X', tahun_ajaran: ta, status: 'Aktif', diperbarui: nowIso_() }; }));
    var mn = ['Matematika', 'Bahasa Indonesia', 'Bahasa Inggris', 'IPA Terpadu'], mid = idBaru_('Mapel', mn.length);
    DB.insert('Mapel', mn.map(function (n, i) { return { id: mid[i], nama_mapel: n, kode: n.slice(0, 3).toUpperCase(), status: 'Aktif', diperbarui: nowIso_() }; }));
    var siswa = [], no = 0;
    kid.forEach(function (k) { for (var i = 0; i < 12; i++) { no++; siswa.push({ nama_lengkap: depan[(no * 7) % depan.length] + ' ' + belakang[(no * 5) % belakang.length], nis: String(24000 + no), nisn: '00' + (84120000 + no * 37), id_kelas: k, jk: no % 2 ? 'L' : 'P', status: 'Aktif', diperbarui: nowIso_() }); } });
    var sid = idBaru_('Siswa', siswa.length); siswa.forEach(function (s, i) { s.id = sid[i]; });
    DB.insert('Siswa', siswa);
    var gid = idBaru_('Pengguna');
    DB.insert('Pengguna', [{ id: gid, nama: 'Budi Santoso, S.Pd', username: 'guru.demo', peran: 'GURU', nip: '198402122010011004', email: '', hash_sandi: hashPass_(sandi, salt), salt: salt, status: 'Aktif', harus_ganti: 'N', login_terakhir: '', dibuat_pada: nowIso_(), diperbarui: nowIso_() }]);
    var pid = idBaru_('Penugasan', kid.length);
    DB.insert('Penugasan', kid.map(function (k, i) { return { id: pid[i], id_guru: gid, id_mapel: mid[0], id_kelas: k, tahun_ajaran: ta, diperbarui: nowIso_() }; }));
  });
  Logger.log('✅ Data contoh: 3 kelas, 36 siswa, 4 mapel, guru demo.');
  Logger.log('   Login guru demo → username: guru.demo  sandi: ' + sandi);
}

;
/* ======================= QrLib.gs ======================= */
/**
 * QrLib.gs — Pembuat QR Code (Kazuhiko Arase, lisensi MIT, http://www.d-project.com/)
 * Disalin dari qrcode-terminal/vendor/QRCode lalu digabung jadi satu berkas untuk Apps Script.
 * "QR Code" adalah merek dagang terdaftar DENSO WAVE INCORPORATED.
 * Ditambah: qrMatriks_(teks) dan qrPng_(teks, skala) → Blob PNG (encoder PNG tanpa pustaka).
 */
var QR_LIB_ = (function () {
  var M_ = {};
  M_.QRMode = (function () {
return {
    MODE_NUMBER :       1 << 0,
    MODE_ALPHA_NUM :    1 << 1,
    MODE_8BIT_BYTE :    1 << 2,
    MODE_KANJI :        1 << 3
};

  })();
  M_.QRErrorCorrectLevel = (function () {
return {
	L : 1,
	M : 0,
	Q : 3,
	H : 2
};


  })();
  M_.QRMaskPattern = (function () {
return {
	PATTERN000 : 0,
	PATTERN001 : 1,
	PATTERN010 : 2,
	PATTERN011 : 3,
	PATTERN100 : 4,
	PATTERN101 : 5,
	PATTERN110 : 6,
	PATTERN111 : 7
};

  })();
  M_.QRMath = (function () {
var QRMath = {

	glog : function(n) {
	
		if (n < 1) {
			throw new Error("glog(" + n + ")");
		}
		
		return QRMath.LOG_TABLE[n];
	},
	
	gexp : function(n) {
	
		while (n < 0) {
			n += 255;
		}
	
		while (n >= 256) {
			n -= 255;
		}
	
		return QRMath.EXP_TABLE[n];
	},
	
	EXP_TABLE : new Array(256),
	
	LOG_TABLE : new Array(256)

};
	
for (var i = 0; i < 8; i++) {
	QRMath.EXP_TABLE[i] = 1 << i;
}
for (var i = 8; i < 256; i++) {
	QRMath.EXP_TABLE[i] = QRMath.EXP_TABLE[i - 4]
		^ QRMath.EXP_TABLE[i - 5]
		^ QRMath.EXP_TABLE[i - 6]
		^ QRMath.EXP_TABLE[i - 8];
}
for (var i = 0; i < 255; i++) {
	QRMath.LOG_TABLE[QRMath.EXP_TABLE[i] ] = i;
}

return QRMath;

  })();
  M_.QRPolynomial = (function () {
var QRMath = M_.QRMath;

function QRPolynomial(num, shift) {
	if (num.length === undefined) {
		throw new Error(num.length + "/" + shift);
	}

	var offset = 0;

	while (offset < num.length && num[offset] === 0) {
		offset++;
	}

	this.num = new Array(num.length - offset + shift);
	for (var i = 0; i < num.length - offset; i++) {
		this.num[i] = num[i + offset];
	}
}

QRPolynomial.prototype = {

	get : function(index) {
		return this.num[index];
	},
	
	getLength : function() {
		return this.num.length;
	},
	
	multiply : function(e) {
	
		var num = new Array(this.getLength() + e.getLength() - 1);
	
		for (var i = 0; i < this.getLength(); i++) {
			for (var j = 0; j < e.getLength(); j++) {
				num[i + j] ^= QRMath.gexp(QRMath.glog(this.get(i) ) + QRMath.glog(e.get(j) ) );
			}
		}
	
		return new QRPolynomial(num, 0);
	},
	
	mod : function(e) {
	
		if (this.getLength() - e.getLength() < 0) {
			return this;
		}
	
		var ratio = QRMath.glog(this.get(0) ) - QRMath.glog(e.get(0) );
	
		var num = new Array(this.getLength() );
		
		for (var i = 0; i < this.getLength(); i++) {
			num[i] = this.get(i);
		}
		
		for (var x = 0; x < e.getLength(); x++) {
			num[x] ^= QRMath.gexp(QRMath.glog(e.get(x) ) + ratio);
		}
	
		// recursive call
		return new QRPolynomial(num, 0).mod(e);
	}
};

return QRPolynomial;

  })();
  M_.QR8bitByte = (function () {
var QRMode = M_.QRMode;

function QR8bitByte(data) {
	this.mode = QRMode.MODE_8BIT_BYTE;
	this.data = data;
}

QR8bitByte.prototype = {

	getLength : function() {
		return this.data.length;
	},
	
	write : function(buffer) {
		for (var i = 0; i < this.data.length; i++) {
			// not JIS ...
			buffer.put(this.data.charCodeAt(i), 8);
		}
	}
};

return QR8bitByte;

  })();
  M_.QRBitBuffer = (function () {
function QRBitBuffer() {
	this.buffer = [];
	this.length = 0;
}

QRBitBuffer.prototype = {

	get : function(index) {
		var bufIndex = Math.floor(index / 8);
		return ( (this.buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
	},
	
	put : function(num, length) {
		for (var i = 0; i < length; i++) {
			this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
		}
	},
	
	getLengthInBits : function() {
		return this.length;
	},
	
	putBit : function(bit) {
	
		var bufIndex = Math.floor(this.length / 8);
		if (this.buffer.length <= bufIndex) {
			this.buffer.push(0);
		}
	
		if (bit) {
			this.buffer[bufIndex] |= (0x80 >>> (this.length % 8) );
		}
	
		this.length++;
	}
};

return QRBitBuffer;

  })();
  M_.QRRSBlock = (function () {
var QRErrorCorrectLevel = M_.QRErrorCorrectLevel;

function QRRSBlock(totalCount, dataCount) {
	this.totalCount = totalCount;
	this.dataCount  = dataCount;
}

QRRSBlock.RS_BLOCK_TABLE = [

	// L
	// M
	// Q
	// H

	// 1
	[1, 26, 19],
	[1, 26, 16],
	[1, 26, 13],
	[1, 26, 9],
	
	// 2
	[1, 44, 34],
	[1, 44, 28],
	[1, 44, 22],
	[1, 44, 16],

	// 3
	[1, 70, 55],
	[1, 70, 44],
	[2, 35, 17],
	[2, 35, 13],

	// 4		
	[1, 100, 80],
	[2, 50, 32],
	[2, 50, 24],
	[4, 25, 9],
	
	// 5
	[1, 134, 108],
	[2, 67, 43],
	[2, 33, 15, 2, 34, 16],
	[2, 33, 11, 2, 34, 12],
	
	// 6
	[2, 86, 68],
	[4, 43, 27],
	[4, 43, 19],
	[4, 43, 15],
	
	// 7		
	[2, 98, 78],
	[4, 49, 31],
	[2, 32, 14, 4, 33, 15],
	[4, 39, 13, 1, 40, 14],
	
	// 8
	[2, 121, 97],
	[2, 60, 38, 2, 61, 39],
	[4, 40, 18, 2, 41, 19],
	[4, 40, 14, 2, 41, 15],
	
	// 9
	[2, 146, 116],
	[3, 58, 36, 2, 59, 37],
	[4, 36, 16, 4, 37, 17],
	[4, 36, 12, 4, 37, 13],
	
	// 10		
	[2, 86, 68, 2, 87, 69],
	[4, 69, 43, 1, 70, 44],
	[6, 43, 19, 2, 44, 20],
	[6, 43, 15, 2, 44, 16],

	// 11
	[4, 101, 81],
	[1, 80, 50, 4, 81, 51],
	[4, 50, 22, 4, 51, 23],
	[3, 36, 12, 8, 37, 13],

	// 12
	[2, 116, 92, 2, 117, 93],
	[6, 58, 36, 2, 59, 37],
	[4, 46, 20, 6, 47, 21],
	[7, 42, 14, 4, 43, 15],

	// 13
	[4, 133, 107],
	[8, 59, 37, 1, 60, 38],
	[8, 44, 20, 4, 45, 21],
	[12, 33, 11, 4, 34, 12],

	// 14
	[3, 145, 115, 1, 146, 116],
	[4, 64, 40, 5, 65, 41],
	[11, 36, 16, 5, 37, 17],
	[11, 36, 12, 5, 37, 13],

	// 15
	[5, 109, 87, 1, 110, 88],
	[5, 65, 41, 5, 66, 42],
	[5, 54, 24, 7, 55, 25],
	[11, 36, 12],

	// 16
	[5, 122, 98, 1, 123, 99],
	[7, 73, 45, 3, 74, 46],
	[15, 43, 19, 2, 44, 20],
	[3, 45, 15, 13, 46, 16],

	// 17
	[1, 135, 107, 5, 136, 108],
	[10, 74, 46, 1, 75, 47],
	[1, 50, 22, 15, 51, 23],
	[2, 42, 14, 17, 43, 15],

	// 18
	[5, 150, 120, 1, 151, 121],
	[9, 69, 43, 4, 70, 44],
	[17, 50, 22, 1, 51, 23],
	[2, 42, 14, 19, 43, 15],

	// 19
	[3, 141, 113, 4, 142, 114],
	[3, 70, 44, 11, 71, 45],
	[17, 47, 21, 4, 48, 22],
	[9, 39, 13, 16, 40, 14],

	// 20
	[3, 135, 107, 5, 136, 108],
	[3, 67, 41, 13, 68, 42],
	[15, 54, 24, 5, 55, 25],
	[15, 43, 15, 10, 44, 16],

	// 21
	[4, 144, 116, 4, 145, 117],
	[17, 68, 42],
	[17, 50, 22, 6, 51, 23],
	[19, 46, 16, 6, 47, 17],

	// 22
	[2, 139, 111, 7, 140, 112],
	[17, 74, 46],
	[7, 54, 24, 16, 55, 25],
	[34, 37, 13],

	// 23
	[4, 151, 121, 5, 152, 122],
	[4, 75, 47, 14, 76, 48],
	[11, 54, 24, 14, 55, 25],
	[16, 45, 15, 14, 46, 16],

	// 24
	[6, 147, 117, 4, 148, 118],
	[6, 73, 45, 14, 74, 46],
	[11, 54, 24, 16, 55, 25],
	[30, 46, 16, 2, 47, 17],

	// 25
	[8, 132, 106, 4, 133, 107],
	[8, 75, 47, 13, 76, 48],
	[7, 54, 24, 22, 55, 25],
	[22, 45, 15, 13, 46, 16],

	// 26
	[10, 142, 114, 2, 143, 115],
	[19, 74, 46, 4, 75, 47],
	[28, 50, 22, 6, 51, 23],
	[33, 46, 16, 4, 47, 17],

	// 27
	[8, 152, 122, 4, 153, 123],
	[22, 73, 45, 3, 74, 46],
	[8, 53, 23, 26, 54, 24],
	[12, 45, 15, 28, 46, 16],

	// 28
	[3, 147, 117, 10, 148, 118],
	[3, 73, 45, 23, 74, 46],
	[4, 54, 24, 31, 55, 25],
	[11, 45, 15, 31, 46, 16],

	// 29
	[7, 146, 116, 7, 147, 117],
	[21, 73, 45, 7, 74, 46],
	[1, 53, 23, 37, 54, 24],
	[19, 45, 15, 26, 46, 16],

	// 30
	[5, 145, 115, 10, 146, 116],
	[19, 75, 47, 10, 76, 48],
	[15, 54, 24, 25, 55, 25],
	[23, 45, 15, 25, 46, 16],

	// 31
	[13, 145, 115, 3, 146, 116],
	[2, 74, 46, 29, 75, 47],
	[42, 54, 24, 1, 55, 25],
	[23, 45, 15, 28, 46, 16],

	// 32
	[17, 145, 115],
	[10, 74, 46, 23, 75, 47],
	[10, 54, 24, 35, 55, 25],
	[19, 45, 15, 35, 46, 16],

	// 33
	[17, 145, 115, 1, 146, 116],
	[14, 74, 46, 21, 75, 47],
	[29, 54, 24, 19, 55, 25],
	[11, 45, 15, 46, 46, 16],

	// 34
	[13, 145, 115, 6, 146, 116],
	[14, 74, 46, 23, 75, 47],
	[44, 54, 24, 7, 55, 25],
	[59, 46, 16, 1, 47, 17],

	// 35
	[12, 151, 121, 7, 152, 122],
	[12, 75, 47, 26, 76, 48],
	[39, 54, 24, 14, 55, 25],
	[22, 45, 15, 41, 46, 16],

	// 36
	[6, 151, 121, 14, 152, 122],
	[6, 75, 47, 34, 76, 48],
	[46, 54, 24, 10, 55, 25],
	[2, 45, 15, 64, 46, 16],

	// 37
	[17, 152, 122, 4, 153, 123],
	[29, 74, 46, 14, 75, 47],
	[49, 54, 24, 10, 55, 25],
	[24, 45, 15, 46, 46, 16],

	// 38
	[4, 152, 122, 18, 153, 123],
	[13, 74, 46, 32, 75, 47],
	[48, 54, 24, 14, 55, 25],
	[42, 45, 15, 32, 46, 16],

	// 39
	[20, 147, 117, 4, 148, 118],
	[40, 75, 47, 7, 76, 48],
	[43, 54, 24, 22, 55, 25],
	[10, 45, 15, 67, 46, 16],

	// 40
	[19, 148, 118, 6, 149, 119],
	[18, 75, 47, 31, 76, 48],
	[34, 54, 24, 34, 55, 25],
	[20, 45, 15, 61, 46, 16]
];

QRRSBlock.getRSBlocks = function(typeNumber, errorCorrectLevel) {
	
	var rsBlock = QRRSBlock.getRsBlockTable(typeNumber, errorCorrectLevel);
	
	if (rsBlock === undefined) {
		throw new Error("bad rs block @ typeNumber:" + typeNumber + "/errorCorrectLevel:" + errorCorrectLevel);
	}

	var length = rsBlock.length / 3;
	
	var list = [];
	
	for (var i = 0; i < length; i++) {

		var count = rsBlock[i * 3 + 0];
		var totalCount = rsBlock[i * 3 + 1];
		var dataCount  = rsBlock[i * 3 + 2];

		for (var j = 0; j < count; j++) {
			list.push(new QRRSBlock(totalCount, dataCount) );	
		}
	}
	
	return list;
};

QRRSBlock.getRsBlockTable = function(typeNumber, errorCorrectLevel) {

	switch(errorCorrectLevel) {
	case QRErrorCorrectLevel.L :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
	case QRErrorCorrectLevel.M :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
	case QRErrorCorrectLevel.Q :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
	case QRErrorCorrectLevel.H :
		return QRRSBlock.RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
	default :
		return undefined;
	}
};

return QRRSBlock;

  })();
  M_.QRUtil = (function () {
var QRMode = M_.QRMode;
var QRPolynomial = M_.QRPolynomial;
var QRMath = M_.QRMath;
var QRMaskPattern = M_.QRMaskPattern;

var QRUtil = {

    PATTERN_POSITION_TABLE : [
        [],
        [6, 18],
        [6, 22],
        [6, 26],
        [6, 30],
        [6, 34],
        [6, 22, 38],
        [6, 24, 42],
        [6, 26, 46],
        [6, 28, 50],
        [6, 30, 54],        
        [6, 32, 58],
        [6, 34, 62],
        [6, 26, 46, 66],
        [6, 26, 48, 70],
        [6, 26, 50, 74],
        [6, 30, 54, 78],
        [6, 30, 56, 82],
        [6, 30, 58, 86],
        [6, 34, 62, 90],
        [6, 28, 50, 72, 94],
        [6, 26, 50, 74, 98],
        [6, 30, 54, 78, 102],
        [6, 28, 54, 80, 106],
        [6, 32, 58, 84, 110],
        [6, 30, 58, 86, 114],
        [6, 34, 62, 90, 118],
        [6, 26, 50, 74, 98, 122],
        [6, 30, 54, 78, 102, 126],
        [6, 26, 52, 78, 104, 130],
        [6, 30, 56, 82, 108, 134],
        [6, 34, 60, 86, 112, 138],
        [6, 30, 58, 86, 114, 142],
        [6, 34, 62, 90, 118, 146],
        [6, 30, 54, 78, 102, 126, 150],
        [6, 24, 50, 76, 102, 128, 154],
        [6, 28, 54, 80, 106, 132, 158],
        [6, 32, 58, 84, 110, 136, 162],
        [6, 26, 54, 82, 110, 138, 166],
        [6, 30, 58, 86, 114, 142, 170]
    ],

    G15 : (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0),
    G18 : (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0),
    G15_MASK : (1 << 14) | (1 << 12) | (1 << 10)    | (1 << 4) | (1 << 1),

    getBCHTypeInfo : function(data) {
        var d = data << 10;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) >= 0) {
            d ^= (QRUtil.G15 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G15) ) );    
        }
        return ( (data << 10) | d) ^ QRUtil.G15_MASK;
    },

    getBCHTypeNumber : function(data) {
        var d = data << 12;
        while (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) >= 0) {
            d ^= (QRUtil.G18 << (QRUtil.getBCHDigit(d) - QRUtil.getBCHDigit(QRUtil.G18) ) );    
        }
        return (data << 12) | d;
    },

    getBCHDigit : function(data) {

        var digit = 0;

        while (data !== 0) {
            digit++;
            data >>>= 1;
        }

        return digit;
    },

    getPatternPosition : function(typeNumber) {
        return QRUtil.PATTERN_POSITION_TABLE[typeNumber - 1];
    },

    getMask : function(maskPattern, i, j) {
        
        switch (maskPattern) {
            
        case QRMaskPattern.PATTERN000 : return (i + j) % 2 === 0;
        case QRMaskPattern.PATTERN001 : return i % 2 === 0;
        case QRMaskPattern.PATTERN010 : return j % 3 === 0;
        case QRMaskPattern.PATTERN011 : return (i + j) % 3 === 0;
        case QRMaskPattern.PATTERN100 : return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 === 0;
        case QRMaskPattern.PATTERN101 : return (i * j) % 2 + (i * j) % 3 === 0;
        case QRMaskPattern.PATTERN110 : return ( (i * j) % 2 + (i * j) % 3) % 2 === 0;
        case QRMaskPattern.PATTERN111 : return ( (i * j) % 3 + (i + j) % 2) % 2 === 0;

        default :
            throw new Error("bad maskPattern:" + maskPattern);
        }
    },

    getErrorCorrectPolynomial : function(errorCorrectLength) {

        var a = new QRPolynomial([1], 0);

        for (var i = 0; i < errorCorrectLength; i++) {
            a = a.multiply(new QRPolynomial([1, QRMath.gexp(i)], 0) );
        }

        return a;
    },

    getLengthInBits : function(mode, type) {

        if (1 <= type && type < 10) {

            // 1 - 9

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 10;
            case QRMode.MODE_ALPHA_NUM  : return 9;
            case QRMode.MODE_8BIT_BYTE  : return 8;
            case QRMode.MODE_KANJI      : return 8;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 27) {

            // 10 - 26

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 12;
            case QRMode.MODE_ALPHA_NUM  : return 11;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 10;
            default :
                throw new Error("mode:" + mode);
            }

        } else if (type < 41) {

            // 27 - 40

            switch(mode) {
            case QRMode.MODE_NUMBER     : return 14;
            case QRMode.MODE_ALPHA_NUM  : return 13;
            case QRMode.MODE_8BIT_BYTE  : return 16;
            case QRMode.MODE_KANJI      : return 12;
            default :
                throw new Error("mode:" + mode);
            }

        } else {
            throw new Error("type:" + type);
        }
    },

    getLostPoint : function(qrCode) {
        
        var moduleCount = qrCode.getModuleCount();
        var lostPoint = 0;
        var row = 0; 
        var col = 0;

        
        // LEVEL1
        
        for (row = 0; row < moduleCount; row++) {

            for (col = 0; col < moduleCount; col++) {

                var sameCount = 0;
                var dark = qrCode.isDark(row, col);

                for (var r = -1; r <= 1; r++) {

                    if (row + r < 0 || moduleCount <= row + r) {
                        continue;
                    }

                    for (var c = -1; c <= 1; c++) {

                        if (col + c < 0 || moduleCount <= col + c) {
                            continue;
                        }

                        if (r === 0 && c === 0) {
                            continue;
                        }

                        if (dark === qrCode.isDark(row + r, col + c) ) {
                            sameCount++;
                        }
                    }
                }

                if (sameCount > 5) {
                    lostPoint += (3 + sameCount - 5);
                }
            }
        }

        // LEVEL2

        for (row = 0; row < moduleCount - 1; row++) {
            for (col = 0; col < moduleCount - 1; col++) {
                var count = 0;
                if (qrCode.isDark(row,     col    ) ) count++;
                if (qrCode.isDark(row + 1, col    ) ) count++;
                if (qrCode.isDark(row,     col + 1) ) count++;
                if (qrCode.isDark(row + 1, col + 1) ) count++;
                if (count === 0 || count === 4) {
                    lostPoint += 3;
                }
            }
        }

        // LEVEL3

        for (row = 0; row < moduleCount; row++) {
            for (col = 0; col < moduleCount - 6; col++) {
                if (qrCode.isDark(row, col) && 
                        !qrCode.isDark(row, col + 1) && 
                         qrCode.isDark(row, col + 2) && 
                         qrCode.isDark(row, col + 3) && 
                         qrCode.isDark(row, col + 4) && 
                        !qrCode.isDark(row, col + 5) && 
                         qrCode.isDark(row, col + 6) ) {
                    lostPoint += 40;
                }
            }
        }

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount - 6; row++) {
                if (qrCode.isDark(row, col) &&
                        !qrCode.isDark(row + 1, col) &&
                         qrCode.isDark(row + 2, col) &&
                         qrCode.isDark(row + 3, col) &&
                         qrCode.isDark(row + 4, col) &&
                        !qrCode.isDark(row + 5, col) &&
                         qrCode.isDark(row + 6, col) ) {
                    lostPoint += 40;
                }
            }
        }

        // LEVEL4
        
        var darkCount = 0;

        for (col = 0; col < moduleCount; col++) {
            for (row = 0; row < moduleCount; row++) {
                if (qrCode.isDark(row, col) ) {
                    darkCount++;
                }
            }
        }
        
        var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
        lostPoint += ratio * 10;

        return lostPoint;       
    }

};

return QRUtil;

  })();
  M_.QRCode = (function () {
//---------------------------------------------------------------------
// QRCode for JavaScript
//
// Copyright (c) 2009 Kazuhiko Arase
//
// URL: http://www.d-project.com/
//
// Licensed under the MIT license:
//   http://www.opensource.org/licenses/mit-license.php
//
// The word "QR Code" is registered trademark of 
// DENSO WAVE INCORPORATED
//   http://www.denso-wave.com/qrcode/faqpatent-e.html
//
//---------------------------------------------------------------------
// Modified to work in node for this project (and some refactoring)
//---------------------------------------------------------------------

var QR8bitByte = M_.QR8bitByte;
var QRUtil = M_.QRUtil;
var QRPolynomial = M_.QRPolynomial;
var QRRSBlock = M_.QRRSBlock;
var QRBitBuffer = M_.QRBitBuffer;

function QRCode(typeNumber, errorCorrectLevel) {
	this.typeNumber = typeNumber;
	this.errorCorrectLevel = errorCorrectLevel;
	this.modules = null;
	this.moduleCount = 0;
	this.dataCache = null;
	this.dataList = [];
}

QRCode.prototype = {
	
	addData : function(data) {
		var newData = new QR8bitByte(data);
		this.dataList.push(newData);
		this.dataCache = null;
	},
	
	isDark : function(row, col) {
		if (row < 0 || this.moduleCount <= row || col < 0 || this.moduleCount <= col) {
			throw new Error(row + "," + col);
		}
		return this.modules[row][col];
	},

	getModuleCount : function() {
		return this.moduleCount;
	},
	
	make : function() {
		// Calculate automatically typeNumber if provided is < 1
		if (this.typeNumber < 1 ){
			var typeNumber = 1;
			for (typeNumber = 1; typeNumber < 40; typeNumber++) {
				var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, this.errorCorrectLevel);

				var buffer = new QRBitBuffer();
				var totalDataCount = 0;
				for (var i = 0; i < rsBlocks.length; i++) {
					totalDataCount += rsBlocks[i].dataCount;
				}

				for (var x = 0; x < this.dataList.length; x++) {
					var data = this.dataList[x];
					buffer.put(data.mode, 4);
					buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
					data.write(buffer);
				}
				if (buffer.getLengthInBits() <= totalDataCount * 8)
					break;
			}
			this.typeNumber = typeNumber;
		}
		this.makeImpl(false, this.getBestMaskPattern() );
	},
	
	makeImpl : function(test, maskPattern) {
		
		this.moduleCount = this.typeNumber * 4 + 17;
		this.modules = new Array(this.moduleCount);
		
		for (var row = 0; row < this.moduleCount; row++) {
			
			this.modules[row] = new Array(this.moduleCount);
			
			for (var col = 0; col < this.moduleCount; col++) {
				this.modules[row][col] = null;//(col + row) % 3;
			}
		}
	
		this.setupPositionProbePattern(0, 0);
		this.setupPositionProbePattern(this.moduleCount - 7, 0);
		this.setupPositionProbePattern(0, this.moduleCount - 7);
		this.setupPositionAdjustPattern();
		this.setupTimingPattern();
		this.setupTypeInfo(test, maskPattern);
		
		if (this.typeNumber >= 7) {
			this.setupTypeNumber(test);
		}
	
		if (this.dataCache === null) {
			this.dataCache = QRCode.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
		}
	
		this.mapData(this.dataCache, maskPattern);
	},

	setupPositionProbePattern : function(row, col)  {
		
		for (var r = -1; r <= 7; r++) {
			
			if (row + r <= -1 || this.moduleCount <= row + r) continue;
			
			for (var c = -1; c <= 7; c++) {
				
				if (col + c <= -1 || this.moduleCount <= col + c) continue;
				
				if ( (0 <= r && r <= 6 && (c === 0 || c === 6) ) || 
                     (0 <= c && c <= 6 && (r === 0 || r === 6) ) || 
                     (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
					this.modules[row + r][col + c] = true;
				} else {
					this.modules[row + r][col + c] = false;
				}
			}		
		}		
	},
	
	getBestMaskPattern : function() {
	
		var minLostPoint = 0;
		var pattern = 0;
	
		for (var i = 0; i < 8; i++) {
			
			this.makeImpl(true, i);
	
			var lostPoint = QRUtil.getLostPoint(this);
	
			if (i === 0 || minLostPoint >  lostPoint) {
				minLostPoint = lostPoint;
				pattern = i;
			}
		}
	
		return pattern;
	},
	
	createMovieClip : function(target_mc, instance_name, depth) {
	
		var qr_mc = target_mc.createEmptyMovieClip(instance_name, depth);
		var cs = 1;
	
		this.make();

		for (var row = 0; row < this.modules.length; row++) {
			
			var y = row * cs;
			
			for (var col = 0; col < this.modules[row].length; col++) {
	
				var x = col * cs;
				var dark = this.modules[row][col];
			
				if (dark) {
					qr_mc.beginFill(0, 100);
					qr_mc.moveTo(x, y);
					qr_mc.lineTo(x + cs, y);
					qr_mc.lineTo(x + cs, y + cs);
					qr_mc.lineTo(x, y + cs);
					qr_mc.endFill();
				}
			}
		}
		
		return qr_mc;
	},

	setupTimingPattern : function() {
		
		for (var r = 8; r < this.moduleCount - 8; r++) {
			if (this.modules[r][6] !== null) {
				continue;
			}
			this.modules[r][6] = (r % 2 === 0);
		}
	
		for (var c = 8; c < this.moduleCount - 8; c++) {
			if (this.modules[6][c] !== null) {
				continue;
			}
			this.modules[6][c] = (c % 2 === 0);
		}
	},
	
	setupPositionAdjustPattern : function() {
	
		var pos = QRUtil.getPatternPosition(this.typeNumber);
		
		for (var i = 0; i < pos.length; i++) {
		
			for (var j = 0; j < pos.length; j++) {
			
				var row = pos[i];
				var col = pos[j];
				
				if (this.modules[row][col] !== null) {
					continue;
				}
				
				for (var r = -2; r <= 2; r++) {
				
					for (var c = -2; c <= 2; c++) {
					
						if (Math.abs(r) === 2 || 
                            Math.abs(c) === 2 ||
                            (r === 0 && c === 0) ) {
							this.modules[row + r][col + c] = true;
						} else {
							this.modules[row + r][col + c] = false;
						}
					}
				}
			}
		}
	},
	
	setupTypeNumber : function(test) {
	
		var bits = QRUtil.getBCHTypeNumber(this.typeNumber);
        var mod;
	
		for (var i = 0; i < 18; i++) {
			mod = (!test && ( (bits >> i) & 1) === 1);
			this.modules[Math.floor(i / 3)][i % 3 + this.moduleCount - 8 - 3] = mod;
		}
	
		for (var x = 0; x < 18; x++) {
			mod = (!test && ( (bits >> x) & 1) === 1);
			this.modules[x % 3 + this.moduleCount - 8 - 3][Math.floor(x / 3)] = mod;
		}
	},
	
	setupTypeInfo : function(test, maskPattern) {
	
		var data = (this.errorCorrectLevel << 3) | maskPattern;
		var bits = QRUtil.getBCHTypeInfo(data);
        var mod;
	
		// vertical		
		for (var v = 0; v < 15; v++) {
	
			mod = (!test && ( (bits >> v) & 1) === 1);
	
			if (v < 6) {
				this.modules[v][8] = mod;
			} else if (v < 8) {
				this.modules[v + 1][8] = mod;
			} else {
				this.modules[this.moduleCount - 15 + v][8] = mod;
			}
		}
	
		// horizontal
		for (var h = 0; h < 15; h++) {
	
			mod = (!test && ( (bits >> h) & 1) === 1);
			
			if (h < 8) {
				this.modules[8][this.moduleCount - h - 1] = mod;
			} else if (h < 9) {
				this.modules[8][15 - h - 1 + 1] = mod;
			} else {
				this.modules[8][15 - h - 1] = mod;
			}
		}
	
		// fixed module
		this.modules[this.moduleCount - 8][8] = (!test);
	
	},
	
	mapData : function(data, maskPattern) {
		
		var inc = -1;
		var row = this.moduleCount - 1;
		var bitIndex = 7;
		var byteIndex = 0;
		
		for (var col = this.moduleCount - 1; col > 0; col -= 2) {
	
			if (col === 6) col--;
	
			while (true) {
	
				for (var c = 0; c < 2; c++) {
					
					if (this.modules[row][col - c] === null) {
						
						var dark = false;
	
						if (byteIndex < data.length) {
							dark = ( ( (data[byteIndex] >>> bitIndex) & 1) === 1);
						}
	
						var mask = QRUtil.getMask(maskPattern, row, col - c);
	
						if (mask) {
							dark = !dark;
						}
						
						this.modules[row][col - c] = dark;
						bitIndex--;
	
						if (bitIndex === -1) {
							byteIndex++;
							bitIndex = 7;
						}
					}
				}
								
				row += inc;
	
				if (row < 0 || this.moduleCount <= row) {
					row -= inc;
					inc = -inc;
					break;
				}
			}
		}
		
	}

};

QRCode.PAD0 = 0xEC;
QRCode.PAD1 = 0x11;

QRCode.createData = function(typeNumber, errorCorrectLevel, dataList) {
	
	var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectLevel);
	
	var buffer = new QRBitBuffer();
	
	for (var i = 0; i < dataList.length; i++) {
		var data = dataList[i];
		buffer.put(data.mode, 4);
		buffer.put(data.getLength(), QRUtil.getLengthInBits(data.mode, typeNumber) );
		data.write(buffer);
	}

	// calc num max data.
	var totalDataCount = 0;
	for (var x = 0; x < rsBlocks.length; x++) {
		totalDataCount += rsBlocks[x].dataCount;
	}

	if (buffer.getLengthInBits() > totalDataCount * 8) {
		throw new Error("code length overflow. (" + 
            buffer.getLengthInBits() + 
            ">" +  
            totalDataCount * 8 + 
            ")");
	}

	// end code
	if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
		buffer.put(0, 4);
	}

	// padding
	while (buffer.getLengthInBits() % 8 !== 0) {
		buffer.putBit(false);
	}

	// padding
	while (true) {
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD0, 8);
		
		if (buffer.getLengthInBits() >= totalDataCount * 8) {
			break;
		}
		buffer.put(QRCode.PAD1, 8);
	}

	return QRCode.createBytes(buffer, rsBlocks);
};

QRCode.createBytes = function(buffer, rsBlocks) {

	var offset = 0;
	
	var maxDcCount = 0;
	var maxEcCount = 0;
	
	var dcdata = new Array(rsBlocks.length);
	var ecdata = new Array(rsBlocks.length);
	
	for (var r = 0; r < rsBlocks.length; r++) {

		var dcCount = rsBlocks[r].dataCount;
		var ecCount = rsBlocks[r].totalCount - dcCount;

		maxDcCount = Math.max(maxDcCount, dcCount);
		maxEcCount = Math.max(maxEcCount, ecCount);
		
		dcdata[r] = new Array(dcCount);
		
		for (var i = 0; i < dcdata[r].length; i++) {
			dcdata[r][i] = 0xff & buffer.buffer[i + offset];
		}
		offset += dcCount;
		
		var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
		var rawPoly = new QRPolynomial(dcdata[r], rsPoly.getLength() - 1);

		var modPoly = rawPoly.mod(rsPoly);
		ecdata[r] = new Array(rsPoly.getLength() - 1);
		for (var x = 0; x < ecdata[r].length; x++) {
            var modIndex = x + modPoly.getLength() - ecdata[r].length;
			ecdata[r][x] = (modIndex >= 0)? modPoly.get(modIndex) : 0;
		}

	}
	
	var totalCodeCount = 0;
	for (var y = 0; y < rsBlocks.length; y++) {
		totalCodeCount += rsBlocks[y].totalCount;
	}

	var data = new Array(totalCodeCount);
	var index = 0;

	for (var z = 0; z < maxDcCount; z++) {
		for (var s = 0; s < rsBlocks.length; s++) {
			if (z < dcdata[s].length) {
				data[index++] = dcdata[s][z];
			}
		}
	}

	for (var xx = 0; xx < maxEcCount; xx++) {
		for (var t = 0; t < rsBlocks.length; t++) {
			if (xx < ecdata[t].length) {
				data[index++] = ecdata[t][xx];
			}
		}
	}

	return data;

};

return QRCode;

  })();
  return M_.QRCode;
})();

/** Matriks modul QR (array baris boolean). Koreksi galat M. */
function qrMatriks_(teks) {
  var qr = new QR_LIB_(-1, 0 /* M */);
  qr.addData(String(teks)); qr.make();
  var n = qr.getModuleCount(), m = [];
  for (var r = 0; r < n; r++) { var b = []; for (var c = 0; c < n; c++) b.push(qr.isDark(r, c)); m.push(b); }
  return m;
}

/* ---------- Encoder PNG minimal (abu-abu 8-bit, deflate tersimpan) ---------- */
var CRC_TABEL_ = null;
function crc32_(bytes, awal, akhir) {
  if (!CRC_TABEL_) { CRC_TABEL_ = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_TABEL_[n] = c >>> 0; } }
  var crc = 0xFFFFFFFF;
  for (var i = awal; i < akhir; i++) crc = CRC_TABEL_[(crc ^ bytes[i]) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}
function u32_(arr, v) { arr.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); }
function chunkPng_(out, tipe, data) {
  u32_(out, data.length);
  var mulai = out.length;
  for (var i = 0; i < 4; i++) out.push(tipe.charCodeAt(i));
  for (i = 0; i < data.length; i++) out.push(data[i]);
  u32_(out, crc32_(out, mulai, out.length));
}
/** Piksel abu-abu (array baris, 0..255) → byte PNG (array 0..255). */
function pngAbu_(w, h, ambil) {
  var raw = [];
  for (var y = 0; y < h; y++) { raw.push(0); for (var x = 0; x < w; x++) raw.push(ambil(x, y)); }
  var z = [0x78, 0x01], a = 1, b = 0, pos = 0;
  while (pos < raw.length) {
    var len = Math.min(65535, raw.length - pos), akhir = pos + len >= raw.length;
    z.push(akhir ? 1 : 0, len & 255, (len >>> 8) & 255, (~len) & 255, ((~len) >>> 8) & 255);
    for (var i = 0; i < len; i++) { var v = raw[pos + i]; z.push(v); a = (a + v) % 65521; b = (b + a) % 65521; }
    pos += len;
  }
  u32_(z, ((b << 16) | a) >>> 0);
  var out = [137, 80, 78, 71, 13, 10, 26, 10], ihdr = [];
  u32_(ihdr, w); u32_(ihdr, h); ihdr.push(8, 0, 0, 0, 0);
  chunkPng_(out, 'IHDR', ihdr); chunkPng_(out, 'IDAT', z); chunkPng_(out, 'IEND', []);
  return out;
}
/** QR → byte PNG (0..255). skala = piksel per modul, tepi = modul putih di sekeliling. */
function qrPngBytes_(teks, skala, tepi) {
  skala = skala || 6; tepi = tepi == null ? 4 : tepi;
  var m = qrMatriks_(teks), n = m.length, ukuran = (n + tepi * 2) * skala;
  return pngAbu_(ukuran, ukuran, function (x, y) {
    var c = Math.floor(x / skala) - tepi, r = Math.floor(y / skala) - tepi;
    return r >= 0 && c >= 0 && r < n && c < n && m[r][c] ? 0 : 255;
  });
}
/** Blob PNG untuk disisipkan ke Google Docs. */
function qrPng_(teks, skala) {
  var b = qrPngBytes_(teks, skala).map(function (v) { return v > 127 ? v - 256 : v; });
  return Utilities.newBlob(b, 'image/png', 'qr.png');
}

;
/* =============================================================================
   OVERRIDE KHUSUS MODE DEMO (ditempel setelah berkas .gs asli, di dalam satu
   lingkup fungsi — deklarasi fungsi di sini menggantikan versi aslinya).
   ============================================================================= */
var DEMO_SANDI = 'demo1234';

/** Kunci API asli tidak pernah disimpan di demo; penyedia AI sudah disimulasikan. */
function apiAiKunci_(ctx, d) {
  return fail_('Mode demo: kunci API tidak disimpan. Penyedia AI di demo sudah disimulasikan — tekan Uji untuk mencobanya.');
}

/** Laporan resmi: PDF dibuat langsung (tanpa Google Docs) dengan tata letak yang sama seperti template. */
function deRenderDocs_(templateId, folder, nama, data, gambar) {
  var pdf = demoPdf_(data);
  return { getAs: function () { return Utilities.newBlob(pdf, 'application/pdf', nama + '.pdf'); }, setTrashed: function () { return this; }, getId: function () { return ''; } };
}

/* ------------------------------ PDF ringan ------------------------------ */
var DEMO_HELV_ = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556, 278, 278, 584, 584, 584, 556,
  1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556,
  333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
function demoLebar_(s, uk, tebal) {
  var w = 0; s = String(s);
  for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); w += c >= 32 && c <= 126 ? DEMO_HELV_[c - 32] : c === 8212 ? 1000 : 556; }
  return w * uk / 1000 * (tebal ? 1.07 : 1);
}
function demoWin_(s) {
  var peta = { 8212: 151, 8211: 150, 8226: 149, 8230: 133, 8216: 145, 8217: 146, 8220: 147, 8221: 148 }, out = '';
  s = String(s);
  for (var i = 0; i < s.length; i++) {
    var c = s.charCodeAt(i), ch;
    if (c === 8805) ch = '>='; else if (c === 8804) ch = '<=';
    else if (c >= 32 && c < 127) ch = s.charAt(i);
    else if (c >= 160 && c <= 255) ch = s.charAt(i);
    else if (peta[c]) ch = String.fromCharCode(peta[c]);
    else ch = '?';
    out += ch === '\\' || ch === '(' || ch === ')' ? '\\' + ch : ch;
  }
  return out;
}
function demoRgb_(hex) {
  var m = String(hex || '').match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return '0.15 0.39 0.92';
  return [m[1], m[2], m[3]].map(function (x) { return (parseInt(x, 16) / 255).toFixed(3); }).join(' ');
}
function demoPdf_(d) {
  var W = 595.28, H = 841.89, M = 42, hal = [], cs = null, y = 0, LEBAR = W - 2 * M;
  var NAVY = '0.043 0.078 0.216', ABU = '0.38 0.40 0.45', GARIS = '0.72 0.76 0.84', ZEBRA = '0.96 0.97 0.99';
  function baru() { cs = []; hal.push(cs); y = H - M; }
  function f(n) { return (Math.round(n * 100) / 100).toString(); }
  function teks(x, yy, s, uk, tebal, warna, rata, lebar) {
    s = String(s == null ? '' : s); var w = demoLebar_(s, uk, tebal);
    if (rata === 'C') x += (lebar - w) / 2; else if (rata === 'R') x += lebar - w;
    cs.push((warna || '0 0 0') + ' rg BT /' + (tebal ? 'F2' : 'F1') + ' ' + uk + ' Tf ' + f(x) + ' ' + f(yy) + ' Td (' + demoWin_(s) + ') Tj ET');
  }
  function kotak(x, yy, w, h, isi, garis) {
    if (isi) cs.push(isi + ' rg ' + f(x) + ' ' + f(yy) + ' ' + f(w) + ' ' + f(h) + ' re f');
    if (garis) cs.push(garis + ' RG 0.5 w ' + f(x) + ' ' + f(yy) + ' ' + f(w) + ' ' + f(h) + ' re S');
  }
  function garis(x1, x2, yy, t, warna) { cs.push((warna || '0 0 0') + ' RG ' + t + ' w ' + f(x1) + ' ' + f(yy) + ' m ' + f(x2) + ' ' + f(yy) + ' l S'); }
  function potong(s, lebar, uk, tebal) { s = String(s == null ? '' : s); if (demoLebar_(s, uk, tebal) <= lebar) return s; while (s.length > 1 && demoLebar_(s + '...', uk, tebal) > lebar) s = s.slice(0, -1); return s + '...'; }
  function bungkus(s, lebar, uk) {
    var kata = String(s).split(' '), baris = [], b = '';
    kata.forEach(function (k) { var c = b ? b + ' ' + k : k; if (demoLebar_(c, uk) > lebar && b) { baris.push(b); b = k; } else b = c; });
    if (b) baris.push(b); return baris;
  }
  var p = pengaturan_(), dn = !!d.SISWA;
  baru();
  // kop
  kotak(M, y - 46, 46, 46, demoRgb_(p.warna_primer));
  teks(M, y - 30, String(p.nama_aplikasi || 'S').charAt(0).toUpperCase(), 22, true, '1 1 1', 'C', 46);
  teks(M + 58, y - 18, String(d.INSTITUSI_NAMA || '').toUpperCase(), 14, true);
  teks(M + 58, y - 33, d.INSTITUSI_ALAMAT || '', 9, false, ABU);
  y -= 56; garis(M, W - M, y, 1.6); garis(M, W - M, y - 2.6, 0.5);
  y -= 24; teks(M, y, dn ? 'DAFTAR NILAI HASIL UJIAN' : 'ANALISIS BUTIR SOAL', 13, true, null, 'C', LEBAR);
  y -= 14; teks(M, y, 'Nomor: ' + d.NOMOR, 9, false, ABU, 'C', LEBAR);
  y -= 22;
  [['Nama Ujian', d.UJIAN], ['Mata Pelajaran', d.MAPEL], ['Kelas', d.KELAS], ['Tanggal Ujian', d.TANGGAL_UJIAN], ['Jenis / KKM', d.JENIS + ' / KKM ' + d.KKM],
    ['Guru Pengampu', d.NAMA_PEJABAT_1], ['Tahun Ajaran', d.TAHUN_AJARAN + ' • Semester ' + d.SEMESTER]].forEach(function (r) {
    teks(M, y, r[0], 9.5, false, ABU); teks(M + 110, y, ': ' + potong(r[1], LEBAR - 120, 9.5), 9.5); y -= 14;
  });
  y -= 8;
  // tabel
  var kol = dn ? [['No', 24, 'C'], ['Nama Siswa', 168, 'L'], ['NISN', 76, 'C'], ['Benar', 42, 'C'], ['Salah', 42, 'C'], ['Kosong', 44, 'C'], ['Nilai', 44, 'C'], ['Keterangan', 0, 'C']]
    : [['No', 24, 'C'], ['Kunci', 32, 'C'], ['Benar', 36, 'C'], ['% Benar', 44, 'C'], ['A', 25, 'C'], ['B', 25, 'C'], ['C', 25, 'C'], ['D', 25, 'C'], ['E', 25, 'C'], ['Kosong', 38, 'C'], ['Kategori', 50, 'C'], ['Catatan', 0, 'L']];
  var pakai = kol.reduce(function (a, k) { return a + k[1]; }, 0); kol[kol.length - 1][1] = LEBAR - pakai;
  var RH = 15;
  function kepala() {
    var x = M; kotak(M, y - RH, LEBAR, RH, NAVY);
    kol.forEach(function (k) { teks(x + 3, y - RH + 4.5, k[0], 8, true, '1 1 1', k[2] === 'L' ? 'L' : 'C', k[1] - 6); x += k[1]; });
    y -= RH;
  }
  kepala();
  var baris = dn ? d.SISWA.map(function (s, i) { return [i + 1, s.NAMA, s.NISN, s.BENAR, s.SALAH, s.KOSONG, s.NILAI, s.STATUS]; })
    : d.BUTIR.map(function (b, i) { return [i + 1, b.KUNCI, b.BENAR, b.PERSEN, b.A, b.B, b.C, b.D, b.E, b.KOSONG, b.KATEGORI, b.CATATAN]; });
  baris.forEach(function (r, i) {
    if (y - RH < M + 30) { baru(); kepala(); }
    if (i % 2) kotak(M, y - RH, LEBAR, RH, ZEBRA);
    var x = M;
    kol.forEach(function (k, j) {
      var v = r[j] == null ? '' : String(r[j]), merah = dn && j === 7 && v !== 'Tuntas';
      teks(x + 3, y - RH + 4.5, potong(v, k[1] - 6, 8.5), 8.5, false, merah ? '0.70 0.11 0.11' : null, k[2], k[1] - 6);
      x += k[1];
    });
    garis(M, W - M, y - RH, 0.4, GARIS);
    y -= RH;
  });
  y -= 14;
  var ringkas = dn ? 'Peserta: ' + d.PESERTA + ' siswa  •  Rata-rata: ' + d.RATA_RATA + '  •  Tertinggi: ' + d.TERTINGGI + '  •  Terendah: ' + d.TERENDAH + '  •  Tuntas: ' + d.TUNTAS + ' (' + d.KETUNTASAN + ')'
    : 'Peserta: ' + d.PESERTA + '  •  Soal mudah: ' + d.JML_MUDAH + '  •  Sedang: ' + d.JML_SEDANG + '  •  Sulit: ' + d.JML_SULIT + '  •  Perlu dievaluasi: ' + d.JML_EVALUASI + ' soal. Kategori: Mudah >= 70% benar, Sedang 30-69%, Sulit < 30%.';
  bungkus(ringkas, LEBAR, 9).forEach(function (b) { if (y < M + 30) baru(); teks(M, y, b, 9); y -= 13; });
  // tanda tangan
  if (y - 110 < M + 70) baru();
  y -= 16;
  var kiri = ['Mengetahui,', d.JABATAN_2, '', '', '', d.NAMA_PEJABAT_2, 'NIP ' + (d.NIP_2 || '-')], kanan = [d.KOTA + ', ' + d.TANGGAL, d.JABATAN_1, '', '', '', d.NAMA_PEJABAT_1, 'NIP ' + (d.NIP_1 || '-')];
  var lk = LEBAR / 2;
  kiri.forEach(function (t, i) {
    var tb = i === 5;
    teks(M, y, t, 9.5, tb, null, 'C', lk); teks(M + lk, y, kanan[i], 9.5, tb, null, 'C', lk);
    if (tb) { var w1 = demoLebar_(t, 9.5, true), w2 = demoLebar_(kanan[i], 9.5, true); garis(M + (lk - w1) / 2, M + (lk + w1) / 2, y - 2, 0.6); garis(M + lk + (lk - w2) / 2, M + lk + (lk + w2) / 2, y - 2, 0.6); }
    y -= 13;
  });
  // verifikasi (QR digambar sebagai vektor)
  y -= 14;
  if (y - 70 < M + 16) baru();
  var m = qrMatriks_(d.URL_VERIFIKASI || d.KODE_VERIFIKASI), n = m.length, sisi = 66, mod = sisi / (n + 2), x0 = M, y0 = y - sisi;
  kotak(x0, y0, sisi, sisi, '1 1 1');
  var qr = ['0 0 0 rg'];
  for (var r = 0; r < n; r++) for (var c = 0; c < n; c++) if (m[r][c]) qr.push(f(x0 + (c + 1) * mod) + ' ' + f(y0 + sisi - (r + 2) * mod) + ' ' + f(mod + 0.02) + ' ' + f(mod + 0.02) + ' re');
  qr.push('f'); cs.push(qr.join('\n'));
  var vx = M + sisi + 12, vw = LEBAR - sisi - 12, vy = y - 12;
  teks(vx, vy, potong('Dokumen elektronik ini diterbitkan oleh ' + d.NAMA_APLIKASI + '.', vw, 8), 8, false, ABU); vy -= 11;
  teks(vx, vy, 'Kode verifikasi: ' + d.KODE_VERIFIKASI, 8, true); vy -= 11;
  bungkus('Cek keaslian: ' + (d.URL_VERIFIKASI || '-'), vw, 8).forEach(function (b) { teks(vx, vy, b, 8, false, ABU); vy -= 11; });
  // kaki halaman
  hal.forEach(function (c, i) {
    cs = c;
    garis(M, W - M, 30, 0.4, GARIS);
    teks(M, 19, 'Contoh dari mode demo ScanEd - bukan dokumen resmi sekolah.', 7.5, false, '0.70 0.11 0.11');
    teks(M, 19, 'Halaman ' + (i + 1) + ' dari ' + hal.length, 7.5, false, ABU, 'R', LEBAR);
  });
  // rakit berkas PDF
  var objs = [];
  function obj(s) { objs.push(s); return objs.length; }
  var nCat = obj(''), nPages = obj(''), nF1 = obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'),
    nF2 = obj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'), kids = [];
  hal.forEach(function (c) {
    var isi = c.join('\n'), nC = obj('<< /Length ' + isi.length + ' >>\nstream\n' + isi + '\nendstream');
    kids.push(obj('<< /Type /Page /Parent ' + nPages + ' 0 R /MediaBox [0 0 ' + W + ' ' + H + '] /Resources << /Font << /F1 ' + nF1 + ' 0 R /F2 ' + nF2 + ' 0 R >> >> /Contents ' + nC + ' 0 R >>') + ' 0 R');
  });
  objs[nCat - 1] = '<< /Type /Catalog /Pages ' + nPages + ' 0 R >>';
  objs[nPages - 1] = '<< /Type /Pages /Kids [' + kids.join(' ') + '] /Count ' + kids.length + ' >>';
  var nInfo = obj('<< /Title (' + demoWin_((dn ? 'Daftar Nilai ' : 'Analisis Butir ') + d.NOMOR) + ') /Producer (ScanEd Demo) /CreationDate (D:' + Utilities.formatDate(new Date(), APP.TZ, 'yyyyMMddHHmmss') + ') >>');
  var out = '%PDF-1.4\n%âãÏÓ\n', off = [];
  objs.forEach(function (s, i) { off.push(out.length); out += (i + 1) + ' 0 obj\n' + s + '\nendobj\n'; });
  var xref = out.length;
  out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map(function (o) { return ('000000000' + o).slice(-10) + ' 00000 n \n'; }).join('') +
    'trailer\n<< /Size ' + (objs.length + 1) + ' /Root ' + nCat + ' 0 R /Info ' + nInfo + ' 0 R >>\nstartxref\n' + xref + '\n%%EOF\n';
  var b = new Array(out.length);
  for (var i = 0; i < out.length; i++) b[i] = out.charCodeAt(i) & 255;
  return b;
}

/* ------------------------------ DATA CONTOH ------------------------------ */
function demoAcak_(seed) {
  var s = seed >>> 0;
  var f = function () { s = (s + 0x6D2B79F5) >>> 0; var t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.normal = function () { var u = f() || 1e-9, v = f(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };
  f.pilih = function (a) { return a[Math.floor(f() * a.length)]; };
  return f;
}
/** Isi database demo: akun, kelas, siswa, mapel, ujian, hasil (tanggal relatif hari ini), laporan, riwayat, contoh impor. */
function demoSeed_(opsi) {
  opsi = opsi || {};
  setupAppEnvironment();
  var acak = demoAcak_(20261208), now = Date.now(), HARI = 864e5, ta = '2026/2027';
  var iso = function (t) { return new Date(t).toISOString(); }, tgl = function (t) { return Utilities.formatDate(new Date(t), APP.TZ, 'yyyy-MM-dd'); };
  var id = {};
  withLock_(function () {
    // pengaturan sekolah (fiktif)
    var set = { sekolah_nama: 'SMA Demo Nusantara', sekolah_alamat: 'Jl. Pendidikan No. 1, Kota Contoh', sekolah_kota: 'Kota Contoh', kepsek_nama: 'Dra. Ratna Wulandari, M.Pd.',
      kepsek_nip: '197003121995032001', tahun_ajaran: ta, semester: 'Ganjil', kkm_bawaan: '75', foto_resolusi: '1000', foto_kualitas: '0.62', app_url: opsi.appUrl || '' };
    DB.update('Pengaturan', Object.keys(set).map(function (k) { return { kunci: k, nilai: set[k], diperbarui: nowIso_() }; }), 'kunci');
    // akun demo
    var admin = DB.all('Pengguna', { segar: true }).filter(function (u) { return u.peran === 'ADMIN'; })[0], s0 = Utilities.getUuid();
    DB.update('Pengguna', [{ id: admin.id, nama: 'Admin Demo', username: 'demo.admin', email: 'admin@demo.contoh', hash_sandi: hashPass_(DEMO_SANDI, s0), salt: s0, harus_ganti: 'N', login_terakhir: iso(now - 3 * 3600e3), diperbarui: nowIso_() }]);
    id.admin = admin.id;
    var gid = idBaru_('Pengguna', 2), s1 = Utilities.getUuid(), s2 = Utilities.getUuid();
    DB.insert('Pengguna', [
      { id: gid[0], nama: 'Budi Santoso, S.Pd.', username: 'demo.guru', peran: 'GURU', nip: '198402122010011004', email: 'budi@demo.contoh', hash_sandi: hashPass_(DEMO_SANDI, s1), salt: s1, status: 'Aktif', harus_ganti: 'N', login_terakhir: iso(now - 26 * 3600e3), dibuat_pada: iso(now - 40 * HARI), diperbarui: nowIso_() },
      { id: gid[1], nama: 'Rina Kartika, S.Si.', username: 'demo.guru2', peran: 'GURU', nip: '198907152014022003', email: 'rina@demo.contoh', hash_sandi: hashPass_(DEMO_SANDI, s2), salt: s2, status: 'Aktif', harus_ganti: 'N', login_terakhir: iso(now - 5 * HARI), dibuat_pada: iso(now - 40 * HARI), diperbarui: nowIso_() }]);
    id.g1 = gid[0]; id.g2 = gid[1];
    // kelas & mapel
    var kn = [['X-A', 'X', 26], ['X-B', 'X', 26], ['XI-IPA 1', 'XI', 24]], kid = idBaru_('Kelas', kn.length);
    DB.insert('Kelas', kn.map(function (k, i) { return { id: kid[i], nama_kelas: k[0], tingkat: k[1], tahun_ajaran: ta, status: 'Aktif', diperbarui: nowIso_() }; }));
    id.XA = kid[0]; id.XB = kid[1]; id.XI = kid[2];
    var mn = [['Matematika', 'MTK'], ['Fisika', 'FIS'], ['Biologi', 'BIO'], ['Bahasa Indonesia', 'BIND'], ['Bahasa Inggris', 'BING']], mid = idBaru_('Mapel', mn.length);
    DB.insert('Mapel', mn.map(function (m, i) { return { id: mid[i], nama_mapel: m[0], kode: m[1], status: 'Aktif', diperbarui: nowIso_() }; }));
    id.MTK = mid[0]; id.FIS = mid[1]; id.BIO = mid[2];
    var pid = idBaru_('Penugasan', 4);
    DB.insert('Penugasan', [[id.g1, id.MTK, id.XA], [id.g1, id.MTK, id.XB], [id.g2, id.FIS, id.XI], [id.g2, id.BIO, id.XI]].map(function (p, i) { return { id: pid[i], id_guru: p[0], id_mapel: p[1], id_kelas: p[2], tahun_ajaran: ta, diperbarui: nowIso_() }; }));
    // siswa (nama fiktif)
    var L = ['Ahmad', 'Rizky', 'Fajar', 'Dimas', 'Bayu', 'Galih', 'Yoga', 'Hendra', 'Raka', 'Arif', 'Bagas', 'Iqbal', 'Naufal', 'Rafi', 'Akbar', 'Farhan', 'Gilang', 'Ilham', 'Kevin', 'Reza'];
    var P = ['Siti', 'Dewi', 'Putri', 'Aulia', 'Intan', 'Salsa', 'Nabila', 'Laras', 'Nur', 'Citra', 'Anisa', 'Rahma', 'Tiara', 'Zahra', 'Kirana', 'Melati', 'Fitri', 'Sekar', 'Wulan', 'Indah'];
    var B = ['Pratama', 'Lestari', 'Saputra', 'Aditya', 'Rahmawati', 'Hidayat', 'Wulandari', 'Kusuma', 'Ramadhan', 'Permata', 'Santoso', 'Firmansyah', 'Maharani', 'Nugroho', 'Anggraini', 'Setiawan', 'Puspita', 'Wibowo', 'Safitri', 'Gunawan'];
    var siswa = [], dipakai = {}, no = 0;
    kn.forEach(function (k, ki) {
      for (var i = 0; i < k[2]; i++) {
        var jk = acak() < 0.5 ? 'L' : 'P', nama;
        do { nama = acak.pilih(jk === 'L' ? L : P) + ' ' + acak.pilih(B); } while (dipakai[nama]);
        dipakai[nama] = 1; no++;
        siswa.push({ nama_lengkap: nama, nis: String(25000 + no), nisn: '00' + String(81000000 + Math.floor(acak() * 8999999)), id_kelas: kid[ki], jk: jk, status: 'Aktif', diperbarui: nowIso_() });
      }
    });
    var sid = idBaru_('Siswa', siswa.length); siswa.forEach(function (s, i) { s.id = sid[i]; });
    DB.insert('Siswa', siswa);
    id.siswa = siswa;
  });
  // jenis ujian dari setup
  var jenis = {}; DB.all('JenisUjian', { segar: true }).forEach(function (j) { jenis[j.nama] = j.id; });
  function kunciAcak(n, o) { var s = ''; for (var i = 0; i < n; i++) s += 'ABCDE'.charAt(Math.floor(acak() * o)); return s; }
  var daftar = [
    { nama: 'PH Matematika Bab 1 — Eksponen', mapel: id.MTK, kelas: id.XA, guru: id.g1, jenis: 'Ulangan Harian', n: 20, o: 5, hari: -21, status: 'Selesai', hadir: 1, draf: 0 },
    { nama: 'PH Matematika Bab 1 — Eksponen', mapel: id.MTK, kelas: id.XB, guru: id.g1, jenis: 'Ulangan Harian', n: 20, o: 5, hari: -19, status: 'Selesai', hadir: 0.93, draf: 0 },
    { nama: 'Kuis Fisika — Gerak Lurus', mapel: id.FIS, kelas: id.XI, guru: id.g2, jenis: 'Kuis', n: 15, o: 4, hari: -10, status: 'Selesai', hadir: 1, draf: 0 },
    { nama: 'PTS Matematika Semester Ganjil', mapel: id.MTK, kelas: id.XA, guru: id.g1, jenis: 'Penilaian Tengah Semester', n: 30, o: 5, hari: -3, status: 'Aktif', hadir: 0.8, draf: 3 },
    { nama: 'PH Matematika Bab 2 — Logaritma', mapel: id.MTK, kelas: id.XB, guru: id.g1, jenis: 'Ulangan Harian', n: 20, o: 5, hari: 0, status: 'Aktif', hadir: 0, draf: 0 },
    { nama: 'PH Biologi — Struktur Sel', mapel: id.BIO, kelas: id.XI, guru: id.g2, jenis: 'Ulangan Harian', n: 25, o: 5, hari: 0, status: 'Aktif', hadir: 0, draf: 0 },
    { nama: 'Try Out Matematika', mapel: id.MTK, kelas: id.XA, guru: id.g1, jenis: 'Try Out', n: 40, o: 5, hari: 9, status: 'Draf', hadir: 0, draf: 0, kunciSebagian: 24 }
  ];
  var uid = idBaru_('Ujian', daftar.length), ujian = [], hasil = [];
  daftar.forEach(function (x, i) {
    var t = now + x.hari * HARI, kunci = kunciAcak(x.n, x.o);
    if (x.kunciSebagian) kunci = kunci.slice(0, x.kunciSebagian) + new Array(x.n - x.kunciSebagian + 1).join('-');
    var u = { id: uid[i], nama_ujian: x.nama, id_mapel: x.mapel, id_kelas: x.kelas, id_guru: x.guru, tanggal: tgl(t), id_jenis: jenis[x.jenis] || '', id_template: '', jumlah_soal: x.n, jumlah_opsi: x.o,
      pakai_nis: 'Y', digit_nis: 10, kolom_jawaban: 0, kkm: 75, kunci: kunci, bobot: '', status: x.status, tahun_ajaran: ta, semester: 'Ganjil', dibuat_pada: iso(t - 2 * HARI), diperbarui: iso(t) };
    ujian.push(u); x.u = u;
    if (!x.hadir) return;
    // tingkat kesulitan butir; 1–2 butir sangat sulit, 1 butir dengan pengecoh kuat
    var b = [], pengecoh = [];
    for (var q = 0; q < x.n; q++) { b.push(acak.normal() * 0.9 - 0.4); var alt = 'ABCDE'.slice(0, x.o).replace(kunci.charAt(q), ''); pengecoh.push(alt.charAt(Math.floor(acak() * alt.length))); }
    b[Math.floor(acak() * x.n)] = 2.6; b[Math.floor(acak() * x.n)] = 1.9;
    var peserta = id.siswa.filter(function (s) { return s.id_kelas === x.kelas && acak() < x.hadir; }), nDraf = x.draf;
    peserta.forEach(function (s, k) {
      var th = acak.normal() * 0.85 + 0.95, jaw = '';
      for (var q = 0; q < x.n; q++) {
        var pb = 0.12 + 0.88 / (1 + Math.exp(-1.7 * (th - b[q]))), r = acak();
        if (r < 0.015) jaw += '-';
        else if (acak() < pb) jaw += kunci.charAt(q);
        else jaw += acak() < 0.55 ? pengecoh[q] : 'ABCDE'.charAt(Math.floor(acak() * x.o)).replace(kunci.charAt(q), pengecoh[q]);
      }
      var skor = hitungNilai_(jaw, kunci, null), det = jaw, kor = 0;
      if (acak() < 0.12) { var pos = Math.floor(acak() * x.n); det = jaw.slice(0, pos) + (acak() < 0.5 ? '-' : '*') + jaw.slice(pos + 1); kor = det === jaw ? 0 : 1; }
      var sumber = acak() < 0.55 ? 'KAMERA' : acak() < 0.8 ? 'UNGGAH' : 'AI', w = t + 2 * 3600e3 + k * 95e3;
      hasil.push({ id_ujian: u.id, id_siswa: s.id, jawaban_terdeteksi: det, jawaban_final: jaw, jml_benar: skor.benar, jml_salah: skor.salah, jml_kosong: skor.kosong, nilai: skor.nilai,
        status: k >= peserta.length - nDraf ? 'Draf' : 'Final', id_file_foto: '', jml_koreksi_manual: kor, sumber: sumber, keyakinan: sumber === 'AI' ? 0.82 : Math.round((0.9 + acak() * 0.09) * 100) / 100,
        nis_terbaca: s.nisn, waktu_scan: iso(w), id_guru: x.guru, diperbarui: iso(w) });
    });
  });
  withLock_(function () {
    DB.insert('Ujian', ujian);
    var hid = idBaru_('HasilScan', hasil.length); hasil.forEach(function (h, i) { h.id = hid[i]; });
    DB.insert('HasilScan', hasil);
    setProp_('AI_KEY_AI-001', 'AIzaDEMO-kunci-tiruan-bukan-kunci-asli-0001');
  });
  bump_('ai'); bump_('dash');
  // satu laporan resmi yang sudah terbit (bisa dicek di halaman verifikasi)
  var g1 = DB.byId('Pengguna', id.g1), lap = null;
  try { lap = apiLaporanBuat_({ me: g1 }, { jenis: 'DAFTAR_NILAI', id_ujian: daftar[0].u.id }); } catch (e) { Logger.log('Laporan contoh gagal: ' + e.message); }
  _LOG_ANTRE.length = 0;
  if (lap && lap.success) withLock_(function () { DB.update('DE_Dokumen', [{ id: lap.data.id, terbit: iso(now - 18 * HARI) }]); });
  // riwayat aktivitas
  var log = [
    [-40, id.admin, 'Admin Demo', 'GURU_TAMBAH', 'Pengguna', id.g1, 'Budi Santoso, S.Pd. (demo.guru)'],
    [-40, id.admin, 'Admin Demo', 'GURU_TAMBAH', 'Pengguna', id.g2, 'Rina Kartika, S.Si. (demo.guru2)'],
    [-39, id.admin, 'Admin Demo', 'IMPOR_CSV', 'Siswa', '', '76 siswa ditambahkan dari CSV'],
    [-22, id.g1, 'Budi Santoso, S.Pd.', 'UJIAN_TAMBAH', 'Ujian', daftar[0].u.id, daftar[0].nama + ' • X-A'],
    [-21, id.g1, 'Budi Santoso, S.Pd.', 'HASIL_FINAL', 'HasilScan', daftar[0].u.id, '26 lembar difinalkan (Periksa Massal)'],
    [-19, id.g1, 'Budi Santoso, S.Pd.', 'HASIL_FINAL', 'HasilScan', daftar[1].u.id, 'Lembar X-B difinalkan'],
    [-18, id.g1, 'Budi Santoso, S.Pd.', 'LAPORAN_TERBIT', 'DE_Dokumen', lap && lap.data ? lap.data.id : '', (lap && lap.data ? lap.data.nomor : '') + ' • Daftar Nilai X-A'],
    [-11, id.g2, 'Rina Kartika, S.Si.', 'UJIAN_TAMBAH', 'Ujian', daftar[2].u.id, daftar[2].nama + ' • XI-IPA 1'],
    [-10, id.g2, 'Rina Kartika, S.Si.', 'HASIL_FINAL', 'HasilScan', daftar[2].u.id, '24 lembar difinalkan'],
    [-4, id.g1, 'Budi Santoso, S.Pd.', 'UJIAN_TAMBAH', 'Ujian', daftar[3].u.id, daftar[3].nama + ' • X-A'],
    [-3, id.g1, 'Budi Santoso, S.Pd.', 'HASIL_KOREKSI', 'HasilScan', daftar[3].u.id, 'Koreksi manual 2 nomor'],
    [-1, id.g1, 'Budi Santoso, S.Pd.', 'UJIAN_TAMBAH', 'Ujian', daftar[4].u.id, daftar[4].nama + ' • X-B'],
    [-1, id.g2, 'Rina Kartika, S.Si.', 'UJIAN_TAMBAH', 'Ujian', daftar[5].u.id, daftar[5].nama + ' • XI-IPA 1']
  ].map(function (r, i) { return { waktu: iso(now + r[0] * HARI + i * 60e3), id_user: r[1], nama_user: r[2], aksi: r[3], objek: r[4], id_objek: r[5], detail: r[6] }; });
  withLock_(function () { DB.insert('RiwayatAktivitas', log); });
  // spreadsheet "data lama" untuk mencoba menu Impor & Migrasi
  var src = SpreadsheetApp.create('Data Siswa Lama — contoh impor (demo)');
  var shS = src.insertSheet('Data Siswa'), shG = src.insertSheet('Data Guru');
  var isiS = [['No', 'Nama Siswa', 'NIS', 'NISN', 'Rombel', 'L/P']], nmS = ['Adi Kurniawan', 'Bella Safira', 'Candra Wijaya', 'Dinda Ayu', 'Eko Prasetyo', 'Fani Oktaviani', 'Gita Pertiwi', 'Hafiz Maulana', 'Ika Novitasari', 'Joko Susilo', 'Kartika Sari', 'Lutfi Hakim'];
  nmS.forEach(function (n, i) { isiS.push([String(i + 1), n, String(24101 + i), '00' + String(79100000 + i * 731), 'XII-IPS 1', i % 2 ? 'P' : 'L']); });
  shS.getRange(1, 1, isiS.length, 6).setNumberFormat('@').setValues(isiS);
  var isiG = [['Nama Guru', 'NIP', 'Username', 'Email'], ['Siti Aminah, S.Pd.', '198105052009022001', 'siti.aminah', 'siti@demo.contoh'], ['Hendra Gunawan, S.Pd.', '198712102015031002', 'hendra.g', 'hendra@demo.contoh']];
  shG.getRange(1, 1, isiG.length, 4).setNumberFormat('@').setValues(isiG);
  setProp_('DEMO_SUMBER_IMPOR', src.getId());
  setProp_('DEMO_DIBUAT', nowIso_());
  bump_('dash');
  ['Pengaturan', 'Pengguna', 'Kelas', 'Siswa', 'Mapel', 'Penugasan', 'JenisUjian', 'Ujian', 'HasilScan', 'RiwayatAktivitas', 'DE_Dokumen', 'Pengaturan_AI'].forEach(function (t) { bump_('tbl_' + t); });
  return { siswa: id.siswa.length, ujian: ujian.length, hasil: hasil.length, laporan: lap && lap.success ? lap.data.nomor : '' };
}

;
return { doPost: doPost, doGet: doGet, setupAppEnvironment: setupAppEnvironment, demoSeed_: demoSeed_ };
};
