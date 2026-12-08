/* =============================================================================
   ScanEd DEMO — runtime Google Apps Script tiruan yang berjalan di browser.
   Backend asli ScanEd (berkas .gs) dijalankan apa adanya di atas layanan tiruan:
   SpreadsheetApp, DriveApp, DocumentApp, CacheService, PropertiesService,
   LockService, Utilities (SHA-256 & HMAC murni JS), UrlFetchApp (AI tiruan).
   Tidak ada koneksi ke Google. Data disimpan oleh demo.js di browser pengunjung.
   ============================================================================= */
(function (G) {
  'use strict';
  var enc = new TextEncoder(), dec = new TextDecoder();

  /* ------------------------------ byte & base64 ------------------------------ */
  function u8(x) {
    if (x instanceof Uint8Array) return x;
    if (Array.isArray(x) || ArrayBuffer.isView(x)) { var o = new Uint8Array(x.length); for (var i = 0; i < x.length; i++) o[i] = x[i] & 255; return o; }
    return enc.encode(String(x));
  }
  function signed(u) { var a = new Array(u.length); for (var i = 0; i < u.length; i++) a[i] = u[i] > 127 ? u[i] - 256 : u[i]; return a; }
  function b64e(u) { var s = '', CH = 0x8000; for (var i = 0; i < u.length; i += CH) s += String.fromCharCode.apply(null, u.subarray(i, i + CH)); return btoa(s); }
  function b64d(s) { var bin = atob(String(s).replace(/\s+/g, '')), o = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) o[i] = bin.charCodeAt(i); return o; }

  /* --------------------------------- SHA-256 --------------------------------- */
  var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
  function sha256(m) {
    var l = m.length, nb = ((l + 9 + 63) >> 6) << 6, buf = new Uint8Array(nb), dv = new DataView(buf.buffer), w = new Uint32Array(64);
    buf.set(m); buf[l] = 0x80;
    dv.setUint32(nb - 4, (l * 8) >>> 0); dv.setUint32(nb - 8, Math.floor(l * 8 / 4294967296));
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    function rr(x, n) { return (x >>> n) | (x << (32 - n)); }
    for (var o = 0; o < nb; o += 64) {
      var t;
      for (t = 0; t < 16; t++) w[t] = dv.getUint32(o + t * 4);
      for (t = 16; t < 64; t++) { var a15 = w[t - 15], a2 = w[t - 2]; w[t] = (w[t - 16] + (rr(a15, 7) ^ rr(a15, 18) ^ (a15 >>> 3)) + w[t - 7] + (rr(a2, 17) ^ rr(a2, 19) ^ (a2 >>> 10))) | 0; }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
        var t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0; H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = new Uint8Array(32), dvo = new DataView(out.buffer);
    for (var i = 0; i < 8; i++) dvo.setUint32(i * 4, H[i] >>> 0);
    return out;
  }
  function gabung(a, b) { var o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; }
  function hmac(key, msg) {
    if (key.length > 64) key = sha256(key);
    var ip = new Uint8Array(64), op = new Uint8Array(64);
    for (var i = 0; i < 64; i++) { var k = key[i] || 0; ip[i] = k ^ 0x36; op[i] = k ^ 0x5c; }
    return sha256(gabung(op, sha256(gabung(ip, msg))));
  }
  function uuid() {
    if (G.crypto && G.crypto.randomUUID) return G.crypto.randomUUID();
    var r = new Uint8Array(16); (G.crypto || { getRandomValues: function (x) { for (var i = 0; i < x.length; i++) x[i] = Math.random() * 256; return x; } }).getRandomValues(r);
    r[6] = (r[6] & 15) | 64; r[8] = (r[8] & 63) | 128;
    var h = Array.prototype.map.call(r, function (b) { return ('0' + b.toString(16)).slice(-2); }).join('');
    return h.slice(0, 8) + '-' + h.slice(8, 12) + '-' + h.slice(12, 16) + '-' + h.slice(16, 20) + '-' + h.slice(20);
  }

  /* =============================== RUNTIME =============================== */
  function Runtime(opsi) {
    opsi = opsi || {};
    var R = this;
    var S = { fid: 0, files: {}, props: {}, triggers: [] };   // keadaan yang disimpan (tanpa isi berkas)
    var bytes = {};                                            // id berkas → Uint8Array (foto, PDF)
    var cache = {}, lockHeld = false, logs = [];
    R.aiKebenaran = null;
    R.logs = logs;

    function newId(p) { S.fid++; return p + '_' + ('00000' + S.fid.toString(36)).slice(-6) + 'Demo' + uuid().replace(/-/g, '').slice(0, 14); }
    function simpanByte(id, b) { bytes[id] = b; if (opsi.simpanBerkas) opsi.simpanBerkas(id, b); }
    function hapusByte(id) { delete bytes[id]; if (opsi.hapusBerkas) opsi.hapusBerkas(id); }

    function Blob_(b, mime, name) { this.b = b || new Uint8Array(0); this.mime = mime || 'application/octet-stream'; this.name = name || 'blob'; }
    Blob_.prototype = {
      getBytes: function () { return signed(this.b); }, getContentType: function () { return this.mime; }, getDataAsString: function () { return dec.decode(this.b); },
      setName: function (n) { this.name = n; return this; }, getName: function () { return this.name; }, copyBlob: function () { return new Blob_(this.b.slice(), this.mime, this.name); }
    };

    /* --------------------------------- Sheets --------------------------------- */
    function nilaiSel(v) { return v === undefined || v === null ? '' : v; }
    function Sheet(rec) { this.rec = rec; }
    Sheet.prototype = {
      getName: function () { return this.rec.name; },
      getLastRow: function () { var d = this.rec.data; for (var r = d.length - 1; r >= 0; r--) if (d[r] && d[r].some(function (v) { return v !== '' && v != null; })) return r + 1; return 0; },
      getLastColumn: function () { var m = 0; this.rec.data.forEach(function (r) { if (r) for (var c = r.length - 1; c >= 0; c--) if (r[c] !== '' && r[c] != null) { m = Math.max(m, c + 1); break; } }); return m; },
      getMaxRows: function () { return this.rec.maxRows; }, getMaxColumns: function () { return this.rec.maxCols; },
      insertRowsAfter: function (a, n) { this.rec.maxRows += n; return this; }, insertColumnsAfter: function (a, n) { this.rec.maxCols += n; return this; },
      getRange: function (r, c, nr, nc) {
        if (typeof r === 'string') throw new Error('Notasi A1 tidak didukung di demo');
        nr = nr || 1; nc = nc || 1;
        if (r < 1 || c < 1 || r + nr - 1 > this.rec.maxRows || c + nc - 1 > this.rec.maxCols) throw new Error('Range di luar ukuran sheet ' + this.rec.name);
        return new Range(this.rec, r, c, nr, nc);
      },
      getDataRange: function () { return new Range(this.rec, 1, 1, Math.max(1, this.getLastRow()), Math.max(1, this.getLastColumn())); },
      deleteRow: function (r) { this.rec.data.splice(r - 1, 1); return this; },
      setFrozenRows: function () { return this; }, clear: function () { this.rec.data = []; return this; }, autoResizeColumns: function () { return this; }, setColumnWidth: function () { return this; }
    };
    function Range(sh, r, c, nr, nc) { this.sh = sh; this.r = r; this.c = c; this.nr = nr; this.nc = nc; }
    Range.prototype = {
      getRow: function () { return this.r; }, getColumn: function () { return this.c; }, getNumRows: function () { return this.nr; },
      getValues: function () { var out = []; for (var i = 0; i < this.nr; i++) { var row = this.sh.data[this.r - 1 + i] || [], o = []; for (var j = 0; j < this.nc; j++) o.push(nilaiSel(row[this.c - 1 + j])); out.push(o); } return out; },
      getValue: function () { return this.getValues()[0][0]; },
      getDisplayValues: function () { return this.getValues().map(function (r) { return r.map(String); }); },
      setValues: function (v) {
        if (v.length !== this.nr || v.some(function (r) { return r.length !== this.nc; }, this)) throw new Error('setValues: ukuran data tidak cocok dengan range');
        for (var i = 0; i < this.nr; i++) {
          var ri = this.r - 1 + i; this.sh.data[ri] = this.sh.data[ri] || [];
          for (var j = 0; j < this.nc; j++) {
            var val = v[i][j], col = this.c - 1 + j;
            if (val instanceof Date) val = val.toISOString();
            // tiru konversi otomatis Google Sheets untuk kolom yang tidak berformat teks
            if (!this.sh.text[col] && typeof val === 'string' && /^-?\d+(\.\d+)?$/.test(val) && val.length < 15) val = Number(val);
            this.sh.data[ri][col] = val;
          }
        }
        return this;
      },
      setValue: function (v) { return this.setValues([[v]]); },
      setNumberFormat: function (f) { if (f === '@') for (var j = 0; j < this.nc; j++) this.sh.text[this.c - 1 + j] = 1; return this; },
      setFontWeight: function () { return this; }, setBackground: function () { return this; }, setFontColor: function () { return this; }, setHorizontalAlignment: function () { return this; },
      clearContent: function () { for (var i = 0; i < this.nr; i++) { var row = this.sh.data[this.r - 1 + i]; if (row) for (var j = 0; j < this.nc; j++) row[this.c - 1 + j] = ''; } return this; },
      createTextFinder: function (q) {
        var rg = this, utuh = false;
        return { matchEntireCell: function (b) { utuh = b; return this; }, matchCase: function () { return this; },
          findAll: function () { var hits = []; for (var i = 0; i < rg.nr; i++) for (var j = 0; j < rg.nc; j++) { var row = rg.sh.data[rg.r - 1 + i] || [], v = String(nilaiSel(row[rg.c - 1 + j])); if (utuh ? v === q : v.indexOf(q) > -1) hits.push(new Range(rg.sh, rg.r + i, rg.c + j, 1, 1)); } return hits; } };
      }
    };
    function sheetBaru(n) { return { name: n, data: [], maxRows: 1000, maxCols: 26, text: {} }; }
    function Spreadsheet(rec) { this.rec = rec; }
    Spreadsheet.prototype = {
      getId: function () { return this.rec.id; }, getName: function () { return this.rec.name; }, getUrl: function () { return 'https://docs.google.com/spreadsheets/d/' + this.rec.id; },
      getSheetByName: function (n) { var s = this.rec.ss.sheets.filter(function (x) { return x.name === n; })[0]; return s ? new Sheet(s) : null; },
      getSheets: function () { return this.rec.ss.sheets.map(function (s) { return new Sheet(s); }); },
      insertSheet: function (n) { var s = sheetBaru(n); this.rec.ss.sheets.push(s); return new Sheet(s); },
      deleteSheet: function (sh) { this.rec.ss.sheets = this.rec.ss.sheets.filter(function (x) { return x !== sh.rec; }); },
      setSpreadsheetTimeZone: function () { }, getSpreadsheetTimeZone: function () { return 'Asia/Jakarta'; }
    };
    var SpreadsheetApp = {
      create: function (n) { var id = newId('1SS'); var rec = { id: id, name: n, mime: 'application/vnd.google-apps.spreadsheet', ss: { sheets: [sheetBaru('Sheet1')] }, trashed: false, parent: null, created: Date.now() }; S.files[id] = rec; return new Spreadsheet(rec); },
      openById: function (id) { var f = S.files[id]; if (!f || !f.ss || f.trashed) throw new Error('Spreadsheet tidak ditemukan: ' + id); return new Spreadsheet(f); }
    };

    /* ---------------------------------- Drive ---------------------------------- */
    function mkFile(rec) {
      return {
        getId: function () { return rec.id; }, getName: function () { return rec.name; }, getMimeType: function () { return rec.mime; }, isTrashed: function () { return !!rec.trashed; },
        getUrl: function () { return 'https://drive.google.com/file/d/' + rec.id; },
        setTrashed: function (t) { rec.trashed = !!t; if (t) hapusByte(rec.id); return this; }, moveTo: function (f) { rec.parent = f.getId(); return this; },
        setName: function (n) { rec.name = n; return this; }, getSize: function () { return (bytes[rec.id] || new Uint8Array(0)).length; },
        getBlob: function () { return new Blob_(bytes[rec.id] || new Uint8Array(0), rec.mime, rec.name); },
        getAs: function (m) { return new Blob_(enc.encode('%PDF-1.4 (demo) ' + rec.name), m, rec.name + '.pdf'); },
        getDateCreated: function () { return new Date(rec.created); }, getLastUpdated: function () { return new Date(rec.created); },
        makeCopy: function (nama, folder) {
          var id = newId('F'), r2 = JSON.parse(JSON.stringify(rec)); r2.id = id; r2.name = nama; r2.parent = folder ? folder.getId() : rec.parent; r2.created = Date.now();
          S.files[id] = r2; if (bytes[rec.id]) simpanByte(id, bytes[rec.id]); return mkFile(r2);
        },
        setSharing: function () { return this; }
      };
    }
    function daftarIter(l, mk) { var i = 0; return { hasNext: function () { return i < l.length; }, next: function () { return mk(l[i++]); } }; }
    function semuaFile() { return Object.keys(S.files).map(function (k) { return S.files[k]; }); }
    function mkFolder(rec) {
      return {
        getId: function () { return rec.id; }, getName: function () { return rec.name; }, isTrashed: function () { return !!rec.trashed; },
        getUrl: function () { return 'https://drive.google.com/drive/folders/' + rec.id; },
        createFolder: function (n) { return DriveApp.createFolder(n, rec.id); },
        getFoldersByName: function (n) { return daftarIter(semuaFile().filter(function (f) { return f.folder && f.parent === rec.id && f.name === n && !f.trashed; }), mkFolder); },
        getFolders: function () { return daftarIter(semuaFile().filter(function (f) { return f.folder && f.parent === rec.id && !f.trashed; }), mkFolder); },
        getFiles: function () { return daftarIter(semuaFile().filter(function (f) { return !f.folder && f.parent === rec.id && !f.trashed; }), mkFile); },
        createFile: function (blob) { var id = newId('F'); var r = { id: id, name: blob.name, mime: blob.mime, parent: rec.id, trashed: false, created: Date.now(), berbyte: true }; S.files[id] = r; simpanByte(id, blob.b); return mkFile(r); },
        setTrashed: function (t) { rec.trashed = !!t; return this; }, setSharing: function () { return this; }
      };
    }
    var DriveApp = {
      createFolder: function (n, parent) { var id = newId('D'); var r = { id: id, name: n, folder: true, parent: parent || null, trashed: false, created: Date.now() }; S.files[id] = r; return mkFolder(r); },
      getFolderById: function (id) { var f = S.files[id]; if (!f || !f.folder) throw new Error('Folder tidak ada'); return mkFolder(f); },
      getFileById: function (id) { var f = S.files[id]; if (!f || f.folder) throw new Error('Berkas tidak ada: ' + id); return mkFile(f); },
      getRootFolder: function () { return { getId: function () { return 'root'; } }; },
      Access: { ANYONE_WITH_LINK: 1, PRIVATE: 0 }, Permission: { VIEW: 1, NONE: 0 }
    };

    /* --------------------- Docs (tiruan untuk template laporan) --------------------- */
    var DocumentApp = {
      create: function (n) { var id = newId('1DOC'); S.files[id] = { id: id, name: n, mime: 'application/vnd.google-apps.document', doc: { teks: '' }, trashed: false, created: Date.now() }; return fakeDoc(id); },
      openById: function (id) { if (!S.files[id] || !S.files[id].doc) throw new Error('Dokumen tidak ditemukan'); return fakeDoc(id); },
      HorizontalAlignment: { CENTER: 'C', LEFT: 'L', RIGHT: 'R', JUSTIFY: 'J' }, Attribute: { FONT_FAMILY: 'ff', FONT_SIZE: 'fs', BOLD: 'b', ITALIC: 'i', UNDERLINE: 'u', FOREGROUND_COLOR: 'fg' },
      ElementType: { PARAGRAPH: 'P', LIST_ITEM: 'L', TABLE_ROW: 'R', TABLE: 'T', TEXT: 'X' }, GlyphType: {}
    };
    function fakeDoc(id) {
      var rec = S.files[id];
      function tambah(t) { rec.doc.teks += t + '\n'; }
      var chain = new Proxy(function () { }, { get: function (o, k) { return k === 'getText' ? function () { return ''; } : k === 'getNumChildren' ? function () { return 1; } : k === 'getType' ? function () { return 'P'; } : chain; }, apply: function () { return chain; } });
      function para() { return { setText: function (t) { tambah(t); return this; }, setSpacingAfter: function () { return this; }, setSpacingBefore: function () { return this; }, setLineSpacing: function () { return this; }, setAlignment: function () { return this; }, editAsText: function () { return chain; }, asParagraph: function () { return this; }, getText: function () { return ''; }, getType: function () { return 'P'; }, removeFromParent: function () { } }; }
      var cell = { clear: function () { return this; }, getNumChildren: function () { return 1; }, getChild: function () { return para(); }, appendParagraph: function (t) { tambah(t); return para(); }, setBackgroundColor: function () { return this; } };
      function table(rows) { rows.forEach(function (r) { r.forEach(tambah); }); return { setBorderWidth: function () { return this; }, setBorderColor: function () { return this; }, setColumnWidth: function () { return this; }, getCell: function () { return cell; } }; }
      var body = { setMarginTop: function () { return this; }, setMarginBottom: function () { return this; }, setMarginLeft: function () { return this; }, setMarginRight: function () { return this; }, setAttributes: function () { return this; },
        appendTable: table, appendHorizontalRule: function () { }, appendParagraph: function (t) { tambah(t); return para(); }, getChild: function () { return para(); }, getNumChildren: function () { return 5; }, getText: function () { return rec.doc.teks; } };
      return { getId: function () { return id; }, getBody: function () { return body; }, getHeader: function () { return null; }, getFooter: function () { return null; }, saveAndClose: function () { }, getUrl: function () { return 'https://docs.google.com/document/d/' + id; } };
    }

    /* ------------------------- Cache / Properties / Lock ------------------------- */
    function cacheAmbil(k) { var c = cache[k]; if (!c) return null; if (c.x < Date.now()) { delete cache[k]; return null; } return c.v; }
    var cacheObj = {
      get: cacheAmbil,
      getAll: function (ks) { var o = {}; ks.forEach(function (k) { var v = cacheAmbil(k); if (v !== null) o[k] = v; }); return o; },
      put: function (k, v, ttl) { v = String(v); if (v.length > 100000) throw new Error('Argumen terlalu besar: nilai cache > 100 KB'); cache[k] = { v: v, x: Date.now() + Math.min(21600, ttl || 600) * 1000 }; },
      putAll: function (o, ttl) { Object.keys(o).forEach(function (k) { cacheObj.put(k, o[k], ttl); }); },
      remove: function (k) { delete cache[k]; }, removeAll: function (ks) { ks.forEach(function (k) { delete cache[k]; }); }
    };
    var CacheService = { getScriptCache: function () { return cacheObj; }, getUserCache: function () { return cacheObj; } };
    var propsObj = {
      getProperties: function () { return Object.assign({}, S.props); }, getProperty: function (k) { return S.props[k] === undefined ? null : S.props[k]; },
      getKeys: function () { return Object.keys(S.props); },
      setProperty: function (k, v) { S.props[k] = String(v); return this; }, setProperties: function (o) { Object.keys(o).forEach(function (k) { S.props[k] = String(o[k]); }); return this; },
      deleteProperty: function (k) { delete S.props[k]; return this; }
    };
    var PropertiesService = { getScriptProperties: function () { return propsObj; } };
    var lockObj = {
      tryLock: function () { if (lockHeld) throw new Error('Kunci bersarang terdeteksi'); lockHeld = true; return true; },
      waitLock: function () { return this.tryLock(); }, releaseLock: function () { lockHeld = false; }, hasLock: function () { return lockHeld; }
    };
    var LockService = { getScriptLock: function () { return lockObj; }, getDocumentLock: function () { return lockObj; } };

    /* -------------------------------- Utilities -------------------------------- */
    function fmt(d, tz, pola) {
      var p = {};
      new Intl.DateTimeFormat('en-GB', { timeZone: tz || 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' })
        .formatToParts(new Date(d)).forEach(function (x) { p[x.type] = x.value; });
      var wd = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday];
      return pola.replace(/yyyy|MM|M|dd|d|HH|H|mm|ss|u/g, function (t) { return { yyyy: p.year, MM: p.month, M: String(+p.month), dd: p.day, d: String(+p.day), HH: p.hour, H: String(+p.hour), mm: p.minute, ss: p.second, u: String(wd) }[t]; });
    }
    var Utilities = {
      DigestAlgorithm: { SHA_256: 'sha256' }, Charset: { UTF_8: 'utf8' },
      computeDigest: function (alg, v) { return signed(sha256(u8(v))); },
      computeHmacSha256Signature: function (v, k) { return signed(hmac(u8(k), u8(v))); },
      base64Encode: function (v) { return b64e(u8(v)); },
      base64EncodeWebSafe: function (v) { return b64e(u8(v)).replace(/\+/g, '-').replace(/\//g, '_'); },
      base64Decode: function (s) { return signed(b64d(s)); },
      base64DecodeWebSafe: function (s) { return signed(b64d(String(s).replace(/-/g, '+').replace(/_/g, '/'))); },
      newBlob: function (b, m, n) { return new Blob_(u8(b === undefined ? '' : b), m, n); },
      getUuid: uuid, formatDate: fmt, sleep: function () { },
      parseCsv: function (t) { return String(t).split(/\r?\n/).filter(String).map(function (l) { return l.split(','); }); }
    };
    var ContentService = { MimeType: { JSON: 'json', TEXT: 'text' }, createTextOutput: function (s) { return { s: s, setMimeType: function () { return this; }, getContent: function () { return this.s; } }; } };
    var ScriptApp = {
      getProjectTriggers: function () { return S.triggers.map(function (t) { return { getHandlerFunction: function () { return t; }, getUniqueId: function () { return t; } }; }); },
      deleteTrigger: function (t) { var i = S.triggers.indexOf(t.getHandlerFunction()); if (i > -1) S.triggers.splice(i, 1); },
      newTrigger: function (fn) { var b = { timeBased: function () { return b; }, everyMinutes: function () { return b; }, everyHours: function () { return b; }, atHour: function () { return b; }, everyDays: function () { return b; }, inTimezone: function () { return b; }, create: function () { if (S.triggers.indexOf(fn) < 0) S.triggers.push(fn); } }; return b; },
      getService: function () { return { getUrl: function () { return 'https://script.google.com/macros/s/DEMO-SCANED-LOKAL/exec'; } }; }, getOAuthToken: function () { return 'demo'; }
    };
    var UrlFetchApp = { fetch: function (url, o) { var r = aiTiruan(String(url), o || {}); return { getResponseCode: function () { return r.code; }, getContentText: function () { return typeof r.body === 'string' ? r.body : JSON.stringify(r.body); }, getHeaders: function () { return {}; } }; } };
    var Session = { getEffectiveUser: function () { return { getEmail: function () { return 'demo@scaned.contoh'; } }; }, getActiveUser: function () { return { getEmail: function () { return ''; } }; }, getScriptTimeZone: function () { return 'Asia/Jakarta'; } };
    var MimeType = { PDF: 'application/pdf', GOOGLE_DOCS: 'application/vnd.google-apps.document', GOOGLE_SHEETS: 'application/vnd.google-apps.spreadsheet', GOOGLE_SLIDES: 'application/vnd.google-apps.presentation', JPEG: 'image/jpeg', PNG: 'image/png', CSV: 'text/csv' };
    var Logger = { log: function (s) { logs.push(String(s)); if (logs.length > 200) logs.shift(); } };
    var konsol = { log: function () { }, warn: function () { }, info: function () { }, error: function () { logs.push('ERR ' + Array.prototype.join.call(arguments, ' ')); } };

    /* ------------------------ AI tiruan (pengganti API penyedia) ------------------------ */
    var MODEL_GEMINI = ['gemini-flash-latest', 'gemini-flash-lite-latest', 'gemini-3.5-flash', 'gemini-2.5-flash'];
    function aiTiruan(url, o) {
      var payload = String(o.payload || ''), adaGambar = /inline_?data|image_url|inlineData/i.test(payload);
      var minta = function () { try { return JSON.parse(payload); } catch (e) { return {}; } }, prompt = JSON.stringify(minta());
      var teks = adaGambar && /Lembar Jawaban/i.test(prompt) ? JSON.stringify(R.bacaLjk(prompt)) : '{"ok":true,"pesan":"siap (AI tiruan mode demo)"}';
      if (/generativelanguage/.test(url)) {
        if (/:generateContent/.test(url)) return { code: 200, body: { candidates: [{ content: { parts: [{ text: teks }] }, finishReason: 'STOP' }], usageMetadata: { totalTokenCount: 900 } } };
        if (/\/models/.test(url)) return { code: 200, body: { models: MODEL_GEMINI.map(function (m) { return { name: 'models/' + m, displayName: m, supportedGenerationMethods: ['generateContent'], inputTokenLimit: 1048576 }; }) } };
      }
      if (/chat\/completions/.test(url)) return { code: 200, body: { choices: [{ message: { content: teks } }], usage: { total_tokens: 900 } } };
      if (/\/models/.test(url)) return { code: 200, body: { data: [] } };
      return { code: 404, body: { error: { message: 'Layanan luar tidak tersedia di mode demo.' } } };
    }
    /** "Membaca" LJK: foto contoh demo → jawaban sebenarnya; foto lain → jawaban acak yang ditandai ragu. */
    R.bacaLjk = function (prompt) {
      var n = Number((prompt.match(/Jumlah soal: (\d+)/) || [])[1] || 20), opsi = ((prompt.match(/Pilihan jawaban: ([A-E](?:, [A-E])*)/) || [])[1] || 'A, B, C, D, E').split(', ');
      var k = R.aiKebenaran; R.aiKebenaran = null;
      var jaw = {}, i;
      if (k && k.jawaban && k.jawaban.length === n) {
        for (i = 0; i < n; i++) jaw[String(i + 1)] = k.jawaban.charAt(i);
        return { nis: k.nis || '', nama: k.nama || '', jawaban: jaw, ragu: [], terbaca: true, catatan: 'Mode demo: pembacaan AI disimulasikan dari foto contoh.' };
      }
      var ragu = [];
      for (i = 0; i < n; i++) { jaw[String(i + 1)] = opsi[Math.floor(Math.random() * opsi.length)]; if (Math.random() < 0.15) ragu.push(i + 1); }
      return { nis: '', nama: '', jawaban: jaw, ragu: ragu, terbaca: true, catatan: 'Mode demo: foto ini bukan foto contoh, jadi jawaban AI diisi acak. Periksa sebelum menyimpan.' };
    };

    /* ------------------------------- eksekusi ------------------------------- */
    R.jalankan = function (fn, args) {
      if (typeof G.DEMO_BACKEND !== 'function') throw new Error('demo/backend.js belum dimuat');
      var B = G.DEMO_BACKEND(SpreadsheetApp, DriveApp, DocumentApp, CacheService, PropertiesService, LockService, Utilities, ContentService, ScriptApp, UrlFetchApp, Session, MimeType, Logger, konsol);
      lockHeld = false;
      try { return B[fn].apply(null, args || []); } finally { lockHeld = false; }
    };
    R.post = function (action, data, token) {
      var out = R.jalankan('doPost', [{ postData: { contents: JSON.stringify({ action: action, token: token, data: data || {} }), type: 'text/plain' }, parameter: {} }]);
      return JSON.parse(out.getContent());
    };
    R.get = function (param) { return JSON.parse(R.jalankan('doGet', [{ parameter: param || {} }]).getContent()); };
    R.ekspor = function () { return JSON.stringify(S); };
    R.impor = function (json, byt) { S = JSON.parse(json); bytes = byt || {}; cache = {}; };
    R.kosongkan = function () { S = { fid: 0, files: {}, props: {}, triggers: [] }; bytes = {}; cache = {}; };
    R.prop = function (k) { return S.props[k]; };
    R.ukuran = function () { return { data: R.ekspor().length, berkas: Object.keys(bytes).reduce(function (a, k) { return a + bytes[k].length; }, 0), jumlahBerkas: Object.keys(bytes).length }; };
    R.byteBerkas = function () { return bytes; };
  }

  G.GasRuntime = Runtime;
  G.GasRuntime.util = { sha256: sha256, hmac: hmac, b64e: b64e, b64d: b64d, u8: u8 };
})(typeof window !== 'undefined' ? window : globalThis);
