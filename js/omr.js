/* =====================================================================
   omr.js — Mesin pembaca LJK (Optical Mark Recognition) ScanEd
   Berjalan 100% di perangkat (browser HP/laptop), tanpa pustaka luar.
   Alur: gambar → abu-abu → cari 4 penanda sudut → homografi (mm → piksel)
         → tentukan orientasi → baca tiap bulatan (jawaban & NIS) → hasil.
   Juga menyediakan: layout LJK (dipakai bersama oleh pencetak & pembaca),
   pembuat SVG LJK siap cetak A4, dan penghitung nilai.
   Bisa dipakai di Node (module.exports) untuk pengujian.
   ===================================================================== */
(function (root) {
  'use strict';

  /* ---------------- Geometri lembar (satuan milimeter, A4) ---------------- */
  var KERTAS = { w: 210, h: 297 };
  var PENANDA = 8;                                   // sisi penanda sudut (mm)
  // Pusat penanda: TL, TR, BR, BL (searah jarum jam)
  var PUSAT = [{ x: 14, y: 14 }, { x: 196, y: 14 }, { x: 196, y: 283 }, { x: 14, y: 283 }];
  var ORIENTASI = { x: 26, y: 11, w: 20, h: 6 };     // balok hitam penentu arah (dekat TL)
  var BALOK_BAWAH = { x: 26, y: 280, w: 20, h: 6 };  // balok kedua (dekat BL) — memastikan sudut bawah benar
  var HURUF = 'ABCDE';

  function batas(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /** Hitung posisi semua bulatan. cfg: {jumlahSoal, jumlahOpsi(4|5), pakaiNis, digitNis, kolom} */
  function layout(cfg) {
    cfg = cfg || {};
    var n = batas(parseInt(cfg.jumlahSoal, 10) || 40, 1, 120);
    var o = Number(cfg.jumlahOpsi) === 4 ? 4 : 5;
    var pakaiNis = cfg.pakaiNis !== false && cfg.pakaiNis !== 'false' && cfg.pakaiNis !== 0 && cfg.pakaiNis !== '0';
    var dig = batas(parseInt(cfg.digitNis, 10) || 10, 4, 12);
    var L = { n: n, o: o, opsi: HURUF.slice(0, o).split(''), pakaiNis: pakaiNis, digitNis: dig, soal: [], nis: [], kertas: KERTAS, pusat: PUSAT };

    var yJawab;
    if (pakaiNis) {
      var px = 5.2, py = 5.0, lebar = dig * px;
      var x0 = 191 - lebar + px / 2;
      L.kotakNis = { x: x0 - px / 2 - 2, y: 25, w: lebar + 4, h: 69, px: px, py: py, x0: x0, yTulis: 34, yBulat: 41.5 };
      for (var d = 0; d < dig; d++) for (var v = 0; v < 10; v++) L.nis.push({ d: d, v: v, x: x0 + d * px, y: 41.5 + v * py, r: 1.9 });
      L.kotakId = { x: 18, y: 25, w: L.kotakNis.x - 22, h: 69 };
      yJawab = 101;
    } else {
      L.kotakId = { x: 18, y: 25, w: 174, h: 27 };
      yJawab = 59;
    }
    var maksKolom = o === 4 ? 5 : 4;
    var kolom = cfg.kolom ? batas(parseInt(cfg.kolom, 10), 1, maksKolom) : batas(Math.ceil(n / 25), 1, maksKolom);
    var baris = Math.ceil(n / kolom);
    var lebarKolom = 174 / kolom;
    var pitchX = Math.min(6.6, (lebarKolom - 9) / o);
    var celah = Math.floor((baris - 1) / 5);
    var pitchY = Math.min(7.4, (273 - yJawab - celah * 1.6) / baris);
    var r = Math.min(2.3, pitchY * 0.36, pitchX * 0.36);
    var lebarBlok = 9 + o * pitchX;
    for (var q = 0; q < n; q++) {
      var c = Math.floor(q / baris), b = q % baris;
      var y = yJawab + b * pitchY + Math.floor(b / 5) * 1.6 + pitchY / 2;
      var xKol = 18 + c * lebarKolom + (lebarKolom - lebarBlok) / 2;
      var opsi = [];
      for (var k = 0; k < o; k++) opsi.push({ x: xKol + 9 + pitchX / 2 + k * pitchX, y: y });
      L.soal.push({ no: q + 1, xLabel: xKol + 7, y: y, opsi: opsi });
    }
    L.r = r; L.kolom = kolom; L.baris = baris; L.yJawab = yJawab; L.pitchX = pitchX; L.pitchY = pitchY;
    return L;
  }

  /* ---------------- SVG LJK siap cetak ---------------- */
  function escSvg(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /**
   * opsi: { sekolah, judul, ujian, mapel, kelas, tanggal, kode, siswa:{nama, nis} }
   * Bila siswa.nis diisi, bulatan NIS ikut dihitamkan (LJK pra-isi per siswa).
   */
  function svgLjk(cfg, opsi) {
    opsi = opsi || {};
    var L = layout(cfg), s = [], i;
    var GELAP = '#111827', GARIS = '#6B7280', HURUF_BULAT = '#C5CCD6', TEKS = '#1F2937', SAMAR = '#6B7280';
    s.push('<svg xmlns="http://www.w3.org/2000/svg" width="210mm" height="297mm" viewBox="0 0 210 297" font-family="Inter, Arial, Helvetica, sans-serif">');
    s.push('<rect width="210" height="297" fill="#fff"/>');
    PUSAT.forEach(function (p) { s.push('<rect x="' + (p.x - PENANDA / 2) + '" y="' + (p.y - PENANDA / 2) + '" width="' + PENANDA + '" height="' + PENANDA + '" fill="' + GELAP + '"/>'); });
    [ORIENTASI, BALOK_BAWAH].forEach(function (B) { s.push('<rect x="' + B.x + '" y="' + B.y + '" width="' + B.w + '" height="' + B.h + '" fill="' + GELAP + '"/>'); });
    s.push('<text x="50" y="15.2" font-size="4.6" font-weight="700" fill="' + TEKS + '">LEMBAR JAWABAN</text>');
    s.push('<text x="50" y="20.2" font-size="2.7" fill="' + SAMAR + '">' + escSvg([opsi.sekolah, opsi.judul || opsi.ujian].filter(Boolean).join(' • ')) + '</text>');
    s.push('<text x="186" y="15.2" font-size="2.6" text-anchor="end" fill="' + SAMAR + '">' + escSvg(L.n + ' soal • ' + L.opsi[0] + '–' + L.opsi[L.o - 1]) + '</text>');
    if (opsi.kode) s.push('<text x="186" y="20.2" font-size="2.6" text-anchor="end" fill="' + SAMAR + '">Kode: ' + escSvg(opsi.kode) + '</text>');

    // Kotak identitas
    var K = L.kotakId, sw = opsi.siswa || {};
    s.push('<rect x="' + K.x + '" y="' + K.y + '" width="' + K.w + '" height="' + K.h + '" rx="1.5" fill="none" stroke="' + GARIS + '" stroke-width="0.3"/>');
    var isian = [['Nama', sw.nama || ''], ['Kelas', opsi.kelas || ''], ['Mata Pelajaran', opsi.mapel || ''], ['Tanggal', opsi.tanggal || '']];
    var tinggiBaris = L.pakaiNis ? 7.2 : 5.6;
    isian.forEach(function (row, j) {
      var y = K.y + 6 + j * tinggiBaris;
      s.push('<text x="' + (K.x + 3) + '" y="' + y + '" font-size="2.8" fill="' + SAMAR + '">' + row[0] + '</text>');
      s.push('<line x1="' + (K.x + 27) + '" y1="' + (y + 0.8) + '" x2="' + (K.x + K.w - 3) + '" y2="' + (y + 0.8) + '" stroke="#D1D5DB" stroke-width="0.25"/>');
      if (row[1]) s.push('<text x="' + (K.x + 28) + '" y="' + y + '" font-size="3.2" font-weight="600" fill="' + TEKS + '">' + escSvg(row[1]) + '</text>');
    });
    if (L.pakaiNis) {
      var yP = K.y + 38;
      s.push('<text x="' + (K.x + 3) + '" y="' + yP + '" font-size="2.7" font-weight="700" fill="' + TEKS + '">PETUNJUK</text>');
      ['Hitamkan bulatan sampai penuh dengan pensil 2B.', 'Satu nomor hanya satu jawaban. Hapus bersih bila ingin mengganti.', 'Isi NIS/NISN dan hitamkan angkanya pada kolom kanan.', 'Jangan melipat, mencoret, atau menutupi kotak hitam di sudut.'].forEach(function (t, j) {
        s.push('<text x="' + (K.x + 3) + '" y="' + (yP + 5 + j * 4.6) + '" font-size="2.45" fill="' + SAMAR + '">' + (j + 1) + '. ' + t + '</text>');
      });
      s.push('<text x="' + (K.x + 3) + '" y="' + (yP + 25.5) + '" font-size="2.45" fill="' + SAMAR + '">Contoh benar:</text>');
      s.push('<circle cx="' + (K.x + 22) + '" cy="' + (yP + 24.7) + '" r="1.9" fill="' + GELAP + '"/>');
    }

    // Kolom NIS
    if (L.pakaiNis) {
      var N = L.kotakNis, nisIsi = String(sw.nis || '').replace(/\D/g, '');
      if (nisIsi.length > L.digitNis) nisIsi = nisIsi.slice(-L.digitNis);
      var awal = L.digitNis - nisIsi.length;  // rata kanan
      s.push('<rect x="' + N.x + '" y="' + N.y + '" width="' + N.w + '" height="' + N.h + '" rx="1.5" fill="none" stroke="' + GARIS + '" stroke-width="0.3"/>');
      s.push('<text x="' + (N.x + N.w / 2) + '" y="' + (N.y + 3.6) + '" font-size="2.6" font-weight="700" text-anchor="middle" fill="' + TEKS + '">NIS / NISN</text>');
      for (i = 0; i < L.digitNis; i++) {
        var xd = N.x0 + i * N.px;
        s.push('<rect x="' + (xd - 2.2) + '" y="' + (N.yTulis - 3.6) + '" width="4.4" height="5" fill="none" stroke="#9CA3AF" stroke-width="0.25"/>');
        if (i >= awal && nisIsi) s.push('<text x="' + xd + '" y="' + (N.yTulis + 0.9) + '" font-size="3" font-weight="600" text-anchor="middle" fill="' + TEKS + '">' + nisIsi[i - awal] + '</text>');
      }
      L.nis.forEach(function (b) {
        var terisi = nisIsi && b.d >= awal && Number(nisIsi[b.d - awal]) === b.v;
        s.push('<circle cx="' + b.x.toFixed(2) + '" cy="' + b.y.toFixed(2) + '" r="' + b.r + '" fill="' + (terisi ? GELAP : '#fff') + '" stroke="' + GARIS + '" stroke-width="0.22"/>');
        if (!terisi) s.push('<text x="' + b.x.toFixed(2) + '" y="' + (b.y + 0.85).toFixed(2) + '" font-size="2.3" text-anchor="middle" fill="' + HURUF_BULAT + '">' + b.v + '</text>');
      });
    }

    // Jawaban
    var r = L.r, fs = Math.max(2.0, r * 1.12);
    L.soal.forEach(function (q) {
      s.push('<text x="' + q.xLabel.toFixed(2) + '" y="' + (q.y + 1).toFixed(2) + '" font-size="' + Math.max(2.4, r * 1.25).toFixed(2) + '" font-weight="600" text-anchor="end" fill="' + TEKS + '">' + q.no + '</text>');
      q.opsi.forEach(function (b, k) {
        s.push('<circle cx="' + b.x.toFixed(2) + '" cy="' + b.y.toFixed(2) + '" r="' + r.toFixed(2) + '" fill="#fff" stroke="' + GARIS + '" stroke-width="0.25"/>');
        s.push('<text x="' + b.x.toFixed(2) + '" y="' + (b.y + fs * 0.36).toFixed(2) + '" font-size="' + fs.toFixed(2) + '" text-anchor="middle" fill="' + HURUF_BULAT + '">' + L.opsi[k] + '</text>');
      });
    });
    s.push('<text x="105" y="287.5" font-size="2.4" text-anchor="middle" fill="#9CA3AF">ScanEd Smart OMR • jangan menulis di luar kotak • ' + escSvg(opsi.kode || '') + '</text>');
    s.push('</svg>');
    return s.join('');
  }

  /* ---------------- Aljabar: homografi ---------------- */
  function selesaikan(A, b) {                         // eliminasi Gauss dengan pivot parsial
    var n = b.length, M = A.map(function (r, i) { return r.concat([b[i]]); });
    for (var c = 0; c < n; c++) {
      var p = c;
      for (var r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
      if (Math.abs(M[p][c]) < 1e-12) return null;
      var t = M[c]; M[c] = M[p]; M[p] = t;
      for (r = 0; r < n; r++) {
        if (r === c) continue;
        var f = M[r][c] / M[c][c];
        for (var k = c; k <= n; k++) M[r][k] -= f * M[c][k];
      }
    }
    return M.map(function (r, i) { return r[n] / r[i]; });
  }
  function homografi(src, dst) {
    var A = [], b = [];
    for (var i = 0; i < 4; i++) {
      var x = src[i].x, y = src[i].y, u = dst[i].x, v = dst[i].y;
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    var h = selesaikan(A, b);
    return h ? [h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1] : null;
  }
  function terapkan(H, x, y) {
    var w = H[6] * x + H[7] * y + 1;
    return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w];
  }

  /* ---------------- Citra ---------------- */
  /** img: {data, width, height, channels(1|3|4)} → Uint8Array abu-abu */
  function keAbu(img) {
    var w = img.width, h = img.height, ch = img.channels || 4, d = img.data, g = new Uint8Array(w * h);
    if (ch === 1) { g.set(d.subarray ? d.subarray(0, w * h) : d); return g; }
    for (var i = 0, j = 0; i < w * h; i++, j += ch) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    return g;
  }
  function perkecil(g, w, h, maks) {
    var s = Math.max(w, h) / maks;
    if (s <= 1) return { g: g, w: w, h: h, s: 1 };
    var f = Math.ceil(s), nw = Math.floor(w / f), nh = Math.floor(h / f), out = new Uint8Array(nw * nh), luas = f * f;
    for (var y = 0; y < nh; y++) for (var x = 0; x < nw; x++) {
      var t = 0;
      for (var yy = 0; yy < f; yy++) { var o = (y * f + yy) * w + x * f; for (var xx = 0; xx < f; xx++) t += g[o + xx]; }
      out[y * nw + x] = t / luas;
    }
    return { g: out, w: nw, h: nh, s: f };
  }
  function piksel(G, w, h, x, y) {                    // bilinear; di luar gambar = 255
    if (x < 0 || y < 0 || x >= w - 1 || y >= h - 1) return 255;
    var x0 = x | 0, y0 = y | 0, fx = x - x0, fy = y - y0, i = y0 * w + x0;
    var a = G[i] + (G[i + 1] - G[i]) * fx, b = G[i + w] + (G[i + w + 1] - G[i + w]) * fx;
    return a + (b - a) * fy;
  }

  /* ---------------- Cari penanda sudut ---------------- */
  function cariKandidat(g, w, h) {
    var W1 = w + 1, I = new Float64Array(W1 * (h + 1));
    for (var y = 0; y < h; y++) {
      var baris = 0;
      for (var x = 0; x < w; x++) { baris += g[y * w + x]; I[(y + 1) * W1 + x + 1] = I[y * W1 + x + 1] + baris; }
    }
    var win = Math.max(15, Math.round(Math.max(w, h) / 9)), half = win >> 1, C = 14;
    var bin = new Uint8Array(w * h);
    for (y = 0; y < h; y++) {
      var y0 = Math.max(0, y - half), y1 = Math.min(h, y + half + 1);
      for (x = 0; x < w; x++) {
        var x0 = Math.max(0, x - half), x1 = Math.min(w, x + half + 1), luas = (x1 - x0) * (y1 - y0);
        var jml = I[y1 * W1 + x1] - I[y0 * W1 + x1] - I[y1 * W1 + x0] + I[y0 * W1 + x0];
        if (g[y * w + x] * luas < jml - C * luas && g[y * w + x] < 170) bin[y * w + x] = 1;
      }
    }
    var label = new Int32Array(w * h), tumpuk = new Int32Array(w * h), hasil = [], no = 0;
    var batasLuas = w * h * 0.03;
    for (var i = 0; i < w * h; i++) {
      if (!bin[i] || label[i]) continue;
      no++; var sp = 0; tumpuk[sp++] = i; label[i] = no;
      var luasK = 0, mnx = w, mxx = 0, mny = h, mxy = 0, sx = 0, sy = 0;
      while (sp) {
        var p = tumpuk[--sp], px = p % w, py = (p - px) / w;
        luasK++; sx += px; sy += py;
        if (px < mnx) mnx = px; if (px > mxx) mxx = px; if (py < mny) mny = py; if (py > mxy) mxy = py;
        if (px > 0 && bin[p - 1] && !label[p - 1]) { label[p - 1] = no; tumpuk[sp++] = p - 1; }
        if (px < w - 1 && bin[p + 1] && !label[p + 1]) { label[p + 1] = no; tumpuk[sp++] = p + 1; }
        if (py > 0 && bin[p - w] && !label[p - w]) { label[p - w] = no; tumpuk[sp++] = p - w; }
        if (py < h - 1 && bin[p + w] && !label[p + w]) { label[p + w] = no; tumpuk[sp++] = p + w; }
      }
      var bw = mxx - mnx + 1, bh = mxy - mny + 1, rasio = bw / bh, isi = luasK / (bw * bh);
      if (luasK < 16 || bw < 4 || bh < 4 || luasK > batasLuas) continue;
      if (rasio < 0.5 || rasio > 2) continue;
      if (isi < 0.5) continue;                          // persegi yang terputar 45° pun tetap ≥ 0,5
      hasil.push({ x: sx / luasK, y: sy / luasK, luas: luasK, w: bw, h: bh, isi: isi });
    }
    return hasil;
  }

  function urutSearahJarum(pts) {
    var cx = 0, cy = 0;
    pts.forEach(function (p) { cx += p.x; cy += p.y; }); cx /= 4; cy /= 4;
    var s = pts.slice().sort(function (a, b) { return Math.atan2(a.y - cy, a.x - cx) - Math.atan2(b.y - cy, b.x - cx); });
    var k = 0, m = Infinity;
    s.forEach(function (p, i) { if (p.x + p.y < m) { m = p.x + p.y; k = i; } });
    return s.slice(k).concat(s.slice(0, k));
  }
  function luasPoligon(p) { var a = 0; for (var i = 0; i < p.length; i++) { var j = (i + 1) % p.length; a += p[i].x * p[j].y - p[j].x * p[i].y; } return Math.abs(a) / 2; }
  function jarak(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  /** Pilih 4 kandidat yang paling masuk akal sebagai sudut lembar. */
  /** Kembalikan maks. 8 susunan 4 kandidat yang paling masuk akal secara geometri (urut skor). */
  function pilihEmpat(kand, w, h) {
    if (kand.length < 4) return [];
    var k = kand.slice().sort(function (a, b) { return b.luas - a.luas; }).slice(0, 18);
    var daftar = [], n = k.length, luasGbr = w * h, ideal = 4 * 64 / (182 * 269);
    for (var a = 0; a < n; a++) for (var b = a + 1; b < n; b++) for (var c = b + 1; c < n; c++) for (var d = c + 1; d < n; d++) {
      var set = [k[a], k[b], k[c], k[d]];
      var mn = Math.min(set[0].luas, set[1].luas, set[2].luas, set[3].luas), mx = Math.max(set[0].luas, set[1].luas, set[2].luas, set[3].luas);
      if (mx / mn > 6) continue;
      var p = urutSearahJarum(set), L = luasPoligon(p);
      if (L < luasGbr * 0.05) continue;
      var tanda = 0, ok = true;                              // harus cembung
      for (var i = 0; i < 4 && ok; i++) {
        var p0 = p[i], p1 = p[(i + 1) % 4], p2 = p[(i + 2) % 4];
        var sg = (p1.x - p0.x) * (p2.y - p1.y) - (p1.y - p0.y) * (p2.x - p1.x) > 0 ? 1 : -1;
        if (!tanda) tanda = sg; else if (sg !== tanda) ok = false;
      }
      if (!ok) continue;
      var s0 = jarak(p[0], p[1]), s1 = jarak(p[1], p[2]), s2 = jarak(p[2], p[3]), s3 = jarak(p[3], p[0]);
      if (Math.max(s0, s2) / Math.min(s0, s2) > 2.2 || Math.max(s1, s3) / Math.min(s1, s3) > 2.2) continue;
      var rasio = (s1 + s3) / (s0 + s2); if (rasio < 1) rasio = 1 / rasio;
      if (rasio < 1.08 || rasio > 2.6) continue;
      var penaltiRasio = Math.exp(-2 * Math.abs(Math.log(rasio / (269 / 182))));
      var jmlLuas = set[0].luas + set[1].luas + set[2].luas + set[3].luas;
      var penaltiUkuran = Math.exp(-1.5 * Math.abs(Math.log(jmlLuas / L / ideal)));
      var sc = L * Math.sqrt(mn / mx) * penaltiRasio * penaltiUkuran;
      daftar.push({ p: p, skor: sc });
    }
    daftar.sort(function (x, y) { return y.skor - x.skor; });
    return daftar.slice(0, 12).map(function (x) { return x.p; });
  }

  /* ---------------- Pengambilan sampel ---------------- */
  function sampelLingkaran(G, w, h, H, cx, cy, r, rasioDalam) {
    var nilai = [], langkah = r / 6, rr = r * rasioDalam;
    for (var dy = -rr; dy <= rr + 1e-9; dy += langkah) for (var dx = -rr; dx <= rr + 1e-9; dx += langkah) {
      if (dx * dx + dy * dy > rr * rr) continue;
      var p = terapkan(H, cx + dx, cy + dy); nilai.push(piksel(G, w, h, p[0], p[1]));
    }
    return nilai;
  }
  function putihCincin(G, w, h, H, cx, cy, rIn, rOut) {
    var v = [];
    for (var rr = rIn; rr <= rOut + 1e-9; rr += (rOut - rIn) / 2 || 1) for (var a = 0; a < 16; a++) {
      var t = a / 16 * Math.PI * 2, p = terapkan(H, cx + Math.cos(t) * rr, cy + Math.sin(t) * rr);
      v.push(piksel(G, w, h, p[0], p[1]));
    }
    v.sort(function (a, b) { return a - b; });
    return v[Math.floor(v.length * 0.75)];
  }
  /** Skor keterisian bulatan: proporsi sampel dalam yang lebih gelap dari 62% kertas sekitarnya. */
  function bacaBulat(G, w, h, H, x, y, r) {
    var putih = putihCincin(G, w, h, H, x, y, r * 1.38, r * 1.6);
    var amb = Math.min(putih * 0.62, putih - 38);
    var s = sampelLingkaran(G, w, h, H, x, y, r, 0.62), gelap = 0, tot = 0;
    for (var i = 0; i < s.length; i++) { if (s[i] < amb) gelap++; tot += Math.max(0, putih - s[i]); }
    return { f: gelap / s.length, m: putih > 0 ? tot / s.length / putih : 0, putih: putih };
  }
  /** Titik yang pada template selalu kosong (margin & celah), dikelompokkan per tepi. */
  var TITIK_PUTIH = (function () {
    var t = [], y, x;
    for (y = 30; y <= 270; y += 10) { t.push({ x: 5.5, y: y, g: 0 }); t.push({ x: 204.5, y: y, g: 1 }); }
    for (x = 56; x <= 184; x += 6) t.push({ x: x, y: 23.3, g: 2 });
    for (x = 52; x <= 184; x += 6) t.push({ x: x, y: 277, g: 3 });
    for (y = 9; y <= 19; y += 2.5) { t.push({ x: 22, y: y, g: 4 }); t.push({ x: 22, y: y + 270, g: 4 }); }
    return t;
  })();
  function rerataPersegi(G, w, h, H, x0, y0, x1, y1, langkah) {
    var s = 0, n = 0;
    for (var y = y0; y <= y1 + 1e-9; y += langkah) for (var x = x0; x <= x1 + 1e-9; x += langkah) { var q = terapkan(H, x, y); s += piksel(G, w, h, q[0], q[1]); n++; }
    return s / n;
  }
  /** Seberapa cocok homografi H dengan template ScanEd (penanda gelap, balok arah gelap, margin putih). */
  /** Regresi bidang robust (2 putaran, buang titik gelap) → fungsi perkiraan putih kertas di (x,y) mm. */
  function fitBidang(v) {
    var pakai = v, koef = null;
    for (var it = 0; it < 3; it++) {
      var A = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], b = [0, 0, 0];
      pakai.forEach(function (p) { var r = [1, p.x / 100, p.y / 100]; for (var i = 0; i < 3; i++) { b[i] += r[i] * p.v; for (var j = 0; j < 3; j++) A[i][j] += r[i] * r[j]; } });
      var k = pakai.length >= 6 ? selesaikan(A, b) : null; if (!k) break;
      koef = k;
      var ff = function (x, y) { return koef[0] + koef[1] * x / 100 + koef[2] * y / 100; };
      pakai = v.filter(function (p) { return p.v >= ff(p.x, p.y) * 0.85; });
    }
    if (!koef) { var m = v.map(function (p) { return p.v; }).sort(function (a, b) { return a - b; })[Math.floor(v.length * 0.6)]; return function () { return m; }; }
    return function (x, y) { return koef[0] + koef[1] * x / 100 + koef[2] * y / 100; };
  }
  function cocokTemplate(G, w, h, H) {
    var v = TITIK_PUTIH.map(function (p) { var q = terapkan(H, p.x, p.y); return { v: piksel(G, w, h, q[0], q[1]), g: p.g, x: p.x, y: p.y }; });
    var urut = v.map(function (x) { return x.v; }).sort(function (a, b) { return a - b; }), med = urut[Math.floor(urut.length * 0.6)] || 1;
    var bidang = fitBidang(v);                                // model cahaya kertas: a + b·x + c·y (tahan bayangan/gradasi)
    var per = [0, 0, 0, 0, 0], jml = [0, 0, 0, 0, 0], buruk = 0;
    v.forEach(function (x) { jml[x.g]++; if (x.v < Math.max(med * 0.5, bidang(x.x, x.y)) * 0.72) { per[x.g]++; buruk++; } });
    var tepiTerburuk = Math.max.apply(null, per.map(function (n, i) { return jml[i] ? n / jml[i] : 0; }));
    var gl = function (x) { return batas(1 - x / med, 0, 1); };
    var sudut = PUSAT.map(function (p) {
      var inti = gl(rerataPersegi(G, w, h, H, p.x - 2.4, p.y - 2.4, p.x + 2.4, p.y + 2.4, 1.2));
      var tepi = 0, n = 0;                                    // pinggir penanda (±3 mm) harus ikut gelap
      [[-3, -3], [0, -3], [3, -3], [3, 0], [3, 3], [0, 3], [-3, 3], [-3, 0]].forEach(function (d) { var q = terapkan(H, p.x + d[0], p.y + d[1]); tepi += gl(piksel(G, w, h, q[0], q[1])); n++; });
      return Math.min(inti, tepi / n * 1.25);
    });
    var arah = Math.min.apply(null, [ORIENTASI, BALOK_BAWAH].map(function (B) { return gl(rerataPersegi(G, w, h, H, B.x + 1.5, B.y + 1.2, B.x + B.w - 1.5, B.y + B.h - 1.2, 1.2)); }));
    var minSudut = Math.min.apply(null, sudut), burukPutih = buruk / v.length;
    return { skor: minSudut + arah - 2 * burukPutih - tepiTerburuk, sudut: minSudut, arah: arah, burukPutih: burukPutih, tepi: tepiTerburuk, putih: med,
      ok: minSudut > 0.35 && arah > 0.4 && burukPutih <= 0.1 && tepiTerburuk <= 0.2 };
  }
  /** Cari lembar: kandidat penanda (citra diperkecil) → susunan 4 terbaik → cocokkan template di 4 rotasi. */
  function cariLembar(G, w, h, maks) {
    var k = perkecil(G, w, h, maks || 1000), kand = cariKandidat(k.g, k.w, k.h), quads = pilihEmpat(kand, k.w, k.h);
    if (!quads.length) return { ok: false, kode: 'SUDUT', kandidat: kand.length };
    var terbaik = null;
    quads.forEach(function (q) {
      var sudut = q.map(function (p) { return { x: (p.x + 0.5) * k.s - 0.5, y: (p.y + 0.5) * k.s - 0.5 }; });
      for (var r = 0; r < 4; r++) {
        var dst = [0, 1, 2, 3].map(function (i) { return sudut[(i + r) % 4]; });
        var H = homografi(PUSAT, dst); if (!H) continue;
        var c = cocokTemplate(G, w, h, H);
        if (!terbaik || c.skor > terbaik.c.skor) terbaik = { H: H, r: r, c: c, sudut: sudut };
      }
    });
    if (!terbaik || !terbaik.c.ok) return { ok: false, kode: terbaik ? 'VALIDASI' : 'SUDUT', sudut: terbaik && terbaik.sudut, kandidat: kand.length, cocok: terbaik && terbaik.c };
    return { ok: true, H: terbaik.H, rotasi: terbaik.r * 90, sudut: terbaik.sudut, cocok: terbaik.c, kandidat: kand.length };
  }

  /* ---------------- Deteksi cepat (pratinjau kamera) ---------------- */
  function deteksiLembar(img, maks) {
    var G = img.gray || keAbu(img), k = perkecil(G, img.width, img.height, maks || 640);
    var r = cariLembar(k.g, k.w, k.h, k.w > k.h ? k.w : k.h);
    var sk = function (p) { return { x: (p.x + 0.5) * k.s - 0.5, y: (p.y + 0.5) * k.s - 0.5 }; };
    return { ok: r.ok, kode: r.kode, sudut: r.sudut ? r.sudut.map(sk) : null, kandidat: r.kandidat };
  }

  /* ---------------- Proses lengkap ---------------- */
  /**
   * img: {data, width, height, channels} (RGBA dari canvas atau abu-abu).
   * cfg: konfigurasi template (jumlahSoal, jumlahOpsi, pakaiNis, digitNis, kolom).
   */
  function proses(img, cfg) {
    var t0 = Date.now(), L = layout(cfg), w = img.width, h = img.height;
    var G = img.gray || keAbu(img);
    var det = cariLembar(G, w, h, 1000);
    if (!det.ok) {
      if (det.kode === 'SUDUT') return { ok: false, kode: 'SUDUT', pesan: 'Empat penanda sudut tidak ditemukan. Pastikan seluruh lembar masuk bingkai, rata, dan cukup terang.', ms: Date.now() - t0 };
      return { ok: false, kode: 'VALIDASI', pesan: 'Lembar tidak cocok dengan template ScanEd (penanda tertutup, terlipat, atau foto terlalu jauh).', sudut: det.sudut, ms: Date.now() - t0 };
    }
    var H = det.H, o = { k: det.rotasi / 90 };
    var jawaban = '', detail = [], ragu = [], yakinTotal = 0;
    L.soal.forEach(function (q) {
      var skor = q.opsi.map(function (b) { return bacaBulat(G, w, h, H, b.x, b.y, L.r); });
      var f = skor.map(function (s) { return s.f; });
      var urut = f.map(function (v, i) { return [v, i]; }).sort(function (a, b) { return b[0] - a[0]; });
      var s1 = urut[0][0], s2 = urut[1][0], pilih = '-', status = 'kosong', yakin = 1;
      if (s1 >= 0.3) {
        if (s2 >= 0.3 && s2 >= s1 * 0.6) { pilih = '*'; status = 'ganda'; yakin = 0.3; }
        else { pilih = L.opsi[urut[0][1]]; status = s1 < 0.45 || s2 >= 0.22 ? 'ragu' : 'ok'; yakin = batas((s1 - s2) / 0.5, 0, 1); }
      } else if (s1 >= 0.16) { pilih = '-'; status = 'ragu'; yakin = 0.4; }
      if (status === 'ragu' || status === 'ganda') ragu.push(q.no);
      yakinTotal += yakin;
      jawaban += pilih;
      detail.push({ no: q.no, pilih: pilih, status: status, skor: f.map(function (v) { return Math.round(v * 100) / 100; }) });
    });

    var nis = '', nisRagu = false;
    if (L.pakaiNis) {
      for (var d = 0; d < L.digitNis; d++) {
        var kol = L.nis.filter(function (b) { return b.d === d; }).map(function (b) { return { v: b.v, s: bacaBulat(G, w, h, H, b.x, b.y, b.r).f }; })
          .sort(function (a, b) { return b.s - a.s; });
        if (kol[0].s >= 0.3 && kol[1].s < Math.max(0.3, kol[0].s * 0.6)) nis += kol[0].v;
        else if (kol[0].s < 0.16) nis += ' ';
        else { nis += '?'; nisRagu = true; }
      }
      nis = nis.trim();
    }
    return {
      ok: true, jawaban: jawaban, detail: detail, ragu: ragu, nis: nis, nisRagu: nisRagu || /\s/.test(nis),
      keyakinan: Math.round(yakinTotal / L.n * 100) / 100, H: H, sudut: det.sudut, rotasi: o.k * 90, layout: L, ms: Date.now() - t0
    };
  }

  /**
   * Luruskan lembar → RGBA ukuran (210*skala)×(297*skala). Untuk pratinjau & bukti foto.
   * img harus RGBA (channels 4) atau abu-abu.
   */
  function luruskan(img, H, skala) {
    skala = skala || 4;
    var ow = Math.round(KERTAS.w * skala), oh = Math.round(KERTAS.h * skala), out = new Uint8ClampedArray(ow * oh * 4);
    var w = img.width, h = img.height, ch = img.channels || 4, d = img.data;
    for (var y = 0; y < oh; y++) {
      var Y = (y + 0.5) / skala;
      for (var x = 0; x < ow; x++) {
        var X = (x + 0.5) / skala, p = terapkan(H, X, Y), u = p[0], v = p[1], o = (y * ow + x) * 4;
        if (u < 0 || v < 0 || u >= w - 1 || v >= h - 1) { out[o] = out[o + 1] = out[o + 2] = 255; out[o + 3] = 255; continue; }
        var x0 = u | 0, y0 = v | 0, fx = u - x0, fy = v - y0;
        for (var c = 0; c < 3; c++) {
          var cc = ch === 1 ? 0 : c;
          var i00 = (y0 * w + x0) * ch + cc, i10 = i00 + ch, i01 = i00 + w * ch, i11 = i01 + ch;
          var a = d[i00] + (d[i10] - d[i00]) * fx, b = d[i01] + (d[i11] - d[i01]) * fx;
          out[o + c] = a + (b - a) * fy;
        }
        out[o + 3] = 255;
      }
    }
    return { data: out, width: ow, height: oh };
  }

  /* ---------------- Penilaian (sama dengan server) ---------------- */
  /** jawaban & kunci: string satu karakter per soal ('A'..'E', '-' kosong, '*' ganda). bobot: array angka (opsional). */
  function nilai(jawaban, kunci, bobot) {
    jawaban = String(jawaban || ''); kunci = String(kunci || '');
    var n = kunci.length, benar = 0, salah = 0, kosong = 0, bb = 0, tb = 0;
    for (var i = 0; i < n; i++) {
      var w = bobot && bobot[i] != null && bobot[i] !== '' ? Number(bobot[i]) : 1;
      if (!(w >= 0)) w = 1;
      tb += w;
      var j = jawaban[i] || '-';
      if (j === '-' || j === ' ') kosong++;
      else if (j === kunci[i]) { benar++; bb += w; }
      else salah++;
    }
    return { benar: benar, salah: salah, kosong: kosong, nilai: tb ? Math.round(bb / tb * 1000) / 10 : 0 };
  }

  var OMR = { layout: layout, svgLjk: svgLjk, proses: proses, deteksiLembar: deteksiLembar, luruskan: luruskan, keAbu: keAbu, nilai: nilai,
    homografi: homografi, terapkan: terapkan, PUSAT: PUSAT, KERTAS: KERTAS, versi: '1.0.0',
    _dalam: { cariKandidat: cariKandidat, perkecil: perkecil, pilihEmpat: pilihEmpat, cariLembar: cariLembar, cocokTemplate: cocokTemplate } };
  if (typeof module !== 'undefined' && module.exports) module.exports = OMR;
  else root.OMR = OMR;
})(typeof window !== 'undefined' ? window : this);
