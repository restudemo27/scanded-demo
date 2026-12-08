/* =====================================================================
   grafik.js — Grafik SVG ringan tanpa pustaka (donat, batang horizontal,
   batang vertikal, sparkline, distribusi bertumpuk). Selalu ada label teks
   agar makna tidak bergantung pada warna saja.
   ===================================================================== */
(function (W) {
  'use strict';
  var esc = W.U.esc;
  var PITA = ['#4F46E5', '#16A34A', '#F59E0B', '#DC2626'];
  var G = {
    PITA: PITA,
    /** segmen: [{nilai, warna, label}] */
    donat: function (segmen, tengah, sub, ukuran) {
      ukuran = ukuran || 200;
      var tot = segmen.reduce(function (a, s) { return a + s.nilai; }, 0), r = 80, c = 2 * Math.PI * r, off = 0, h = '';
      if (!tot) h = '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="#EEF2F9" stroke-width="30"/>';
      segmen.forEach(function (s) {
        if (!s.nilai) return;
        var p = s.nilai / tot * c;
        h += '<circle cx="100" cy="100" r="' + r + '" fill="none" stroke="' + s.warna + '" stroke-width="30" stroke-dasharray="' + Math.max(0, p - 2).toFixed(2) + ' ' + (c - p + 2).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '" transform="rotate(-90 100 100)"><title>' + esc(s.label + ': ' + s.nilai) + '</title></circle>';
        off += p;
      });
      return '<div class="donut-wrap" style="width:' + ukuran + 'px"><svg viewBox="0 0 200 200" width="' + ukuran + '" height="' + ukuran + '" role="img" aria-label="' + esc(sub || '') + '">' + h + '</svg><div class="donut-tengah"><div><b>' + esc(tengah) + '</b><small>' + esc(sub || '') + '</small></div></div></div>';
    },
    /** baris: [{label, nilai, warna, ket}] ; garis: nilai garis putus (mis. KKM); maks bawaan 100 */
    hbar: function (baris, garis, maks) {
      maks = maks || 100;
      return '<div class="hbar">' + baris.map(function (b) {
        var w = Math.max(0, Math.min(100, b.nilai / maks * 100));
        return '<div class="hbar-r"><div class="baris"><span>' + esc(b.label) + (b.ket ? ' <span class="pil kecil ' + (b.ketJenis || '') + '" style="height:20px">' + esc(b.ket) + '</span>' : '') + '</span><span class="num" style="color:' + (b.warna || 'var(--primary)') + '">' + W.U.angka(b.nilai) + '</span></div>' +
          '<div class="hbar-t"><i style="width:' + w + '%;background:' + (b.warna || 'var(--primary)') + '"></i>' + (garis ? '<span class="hbar-kkm" style="left:' + (garis / maks * 100) + '%" title="KKM ' + garis + '"></span>' : '') + '</div></div>';
      }).join('') + '</div>';
    },
    /** batang vertikal untuk analisis butir. data: [{label, nilai(0..100), warna}] */
    vbar: function (data, tinggi, garisList) {
      tinggi = tinggi || 220;
      var n = data.length, lebar = Math.max(600, n * 18), pad = 34, ch = tinggi - 46, bw = (lebar - pad - 10) / n;
      var s = '<svg viewBox="0 0 ' + lebar + ' ' + tinggi + '" width="100%" height="' + tinggi + '" preserveAspectRatio="none" role="img" aria-label="Persentase benar per nomor soal" style="min-width:' + Math.min(lebar, 900) + 'px">';
      [0, 25, 50, 75, 100].forEach(function (g) { var y = 10 + ch - g / 100 * ch; s += '<line x1="' + pad + '" x2="' + lebar + '" y1="' + y + '" y2="' + y + '" stroke="#EEF2F9"/><text x="' + (pad - 6) + '" y="' + (y + 4) + '" font-size="10" text-anchor="end" fill="#64748B">' + g + '%</text>'; });
      (garisList || []).forEach(function (g) { var y = 10 + ch - g.v / 100 * ch; s += '<line x1="' + pad + '" x2="' + lebar + '" y1="' + y + '" y2="' + y + '" stroke="' + g.w + '" stroke-dasharray="5 4"/>'; });
      data.forEach(function (d, i) {
        var h = Math.max(1, d.nilai / 100 * ch), x = pad + 4 + i * bw, y = 10 + ch - h;
        s += '<rect x="' + x.toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + Math.max(2, bw - 4).toFixed(1) + '" height="' + h.toFixed(1) + '" rx="3" fill="' + d.warna + '"><title>No. ' + esc(d.label) + ': ' + W.U.angka(d.nilai) + '% benar</title></rect>';
        if (n <= 60 || i % 2 === 0) s += '<text x="' + (x + (bw - 4) / 2).toFixed(1) + '" y="' + (tinggi - 22) + '" font-size="' + (n > 60 ? 8 : 10) + '" text-anchor="middle" fill="#475569">' + esc(d.label) + '</text>';
      });
      return s + '<text x="' + (lebar / 2) + '" y="' + (tinggi - 4) + '" font-size="10" text-anchor="middle" fill="#64748B">Nomor soal</text></svg>';
    },
    spark: function (nilai, warna) {
      if (!nilai || nilai.length < 2) return '<span class="mut kecil">–</span>';
      var mn = Math.min.apply(null, nilai), mx = Math.max.apply(null, nilai), rg = mx - mn || 1;
      var p = nilai.map(function (v, i) { return (i / (nilai.length - 1) * 70 + 1).toFixed(1) + ',' + (24 - (v - mn) / rg * 20).toFixed(1); }).join(' ');
      warna = warna || (nilai[nilai.length - 1] >= nilai[0] ? '#2563EB' : '#DC2626');
      return '<svg class="spark" viewBox="0 0 72 26" aria-label="Tren ' + nilai.join(', ') + '"><polyline points="' + p + '" fill="none" stroke="' + warna + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    },
    /** distribusi pilihan A–E bertumpuk (kunci ditandai hijau) */
    distrib: function (hit, kunci, total, opsi) {
      if (!total) return '<span class="mut">–</span>';
      var warna = { A: '#93C5FD', B: '#C4B5FD', C: '#FCD34D', D: '#F9A8D4', E: '#99F6E4', '-': '#E2E8F0' };
      return '<div class="distrib" title="' + opsi.concat(['-']).map(function (o) { return o + ': ' + (hit[o] || 0); }).join('  ') + '">' + opsi.concat(['-']).map(function (o) {
        var v = (hit[o] || 0) + (o === '-' ? (hit['*'] || 0) : 0);
        return v ? '<i style="width:' + (v / total * 100) + '%;background:' + (o === kunci ? '#16A34A' : warna[o]) + '"></i>' : '';
      }).join('') + '</div>';
    }
  };
  W.Grafik = G;
})(window);
