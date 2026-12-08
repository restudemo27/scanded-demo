/* =====================================================================
   ui.js — Komponen antarmuka bersama: ikon, toast, modal, konfirmasi, laci,
   menu, palet perintah, tabel ber-pager, status kosong, unduh, cetak, salin.
   ===================================================================== */
(function (W) {
  'use strict';
  var esc = W.U.esc;
  function ik(n, cls) { return '<svg class="ik ' + (cls || '') + '" aria-hidden="true"><use href="#i-' + n + '"/></svg>'; }

  function toast(pesan, jenis, lama) {
    var box = document.getElementById('toasts');
    if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div'); jenis = jenis || 'ok';
    t.className = 'toast ' + jenis;
    t.innerHTML = ik(jenis === 'ok' ? 'ok' : jenis === 'bad' ? 'galat' : jenis === 'warn' ? 'peringatan' : 'info') + '<div class="isi">' + esc(pesan) + '</div>';
    box.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .2s'; t.style.opacity = '0'; setTimeout(function () { t.remove(); }, 220); }, lama || (jenis === 'bad' ? 6000 : 3800));
  }
  /** Tampilkan hasil API sebagai toast; kembalikan true bila sukses. */
  function hasil(r, okPesan) { toast(r && r.success ? (r.message || okPesan || 'Tersimpan.') : ((r && r.message) || 'Gagal.'), r && r.success ? 'ok' : 'bad'); return !!(r && r.success); }

  var tumpukModal = [];
  function modal(o) {
    var lapis = document.createElement('div'); lapis.className = 'lapis';
    lapis.innerHTML = '<div class="modal ' + (o.lebar ? 'lebar' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(o.judul || '') + '">' +
      '<div class="modal-h"><h3>' + esc(o.judul || '') + '</h3>' + (o.tanpaTutup ? '' : '<button class="btn hantu ikon kecil" data-tutup aria-label="Tutup">' + ik('tutup') + '</button>') + '</div>' +
      '<div class="modal-b">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="modal-k">' + o.kaki + '</div>' : '') + '</div>';
    document.body.appendChild(lapis);
    var fokusLama = document.activeElement;
    function tutup(v) { if (!lapis.isConnected) return; lapis.remove(); tumpukModal.pop(); if (fokusLama && fokusLama.focus) fokusLama.focus(); if (o.saatTutup) o.saatTutup(v); }
    lapis.addEventListener('mousedown', function (e) { if (e.target === lapis && !o.tanpaTutup) tutup(); });
    lapis.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) tutup(); });
    var api = { el: lapis, tutup: tutup, $: function (s) { return lapis.querySelector(s); } };
    tumpukModal.push(api);
    setTimeout(function () { var f = lapis.querySelector('[autofocus], input:not([type=hidden]):not([readonly]), select, textarea, .modal-k .btn.utama'); if (f) f.focus(); }, 30);
    return api;
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && tumpukModal.length) { var m = tumpukModal[tumpukModal.length - 1]; if (!m.el.querySelector('.modal-h [data-tutup]')) return; m.tutup(); e.stopPropagation(); }
  });
  function konfirmasi(html, o) {
    o = o || {};
    return new Promise(function (res) {
      var m = modal({ judul: o.judul || 'Konfirmasi', isi: '<div style="font-size:14.5px;line-height:1.6">' + html + '</div>',
        kaki: '<button class="btn" data-t>' + esc(o.batal || 'Batal') + '</button><button class="btn ' + (o.bahaya ? 'bahaya isi-p' : 'utama') + '" data-y>' + esc(o.ok || 'Ya, lanjutkan') + '</button>',
        saatTutup: function (v) { res(v === true); } });
      m.$('[data-t]').onclick = function () { m.tutup(false); };
      m.$('[data-y]').onclick = function () { m.tutup(true); };
    });
  }
  function laci(o) {
    var lp = document.createElement('div'); lp.className = 'laci-lapis';
    var el = document.createElement('aside'); el.className = 'laci'; el.setAttribute('role', 'dialog');
    el.innerHTML = '<div class="modal-h"><h3>' + esc(o.judul || '') + '</h3><button class="btn hantu ikon kecil" data-tutup aria-label="Tutup">' + ik('tutup') + '</button></div><div class="modal-b">' + (o.isi || '') + '</div>' + (o.kaki ? '<div class="modal-k">' + o.kaki + '</div>' : '');
    document.body.appendChild(lp); document.body.appendChild(el);
    function tutup() { lp.remove(); el.remove(); tumpukModal.pop(); if (o.saatTutup) o.saatTutup(); }
    lp.onclick = tutup; el.addEventListener('click', function (e) { if (e.target.closest('[data-tutup]')) tutup(); });
    var api = { el: el, tutup: tutup, $: function (s) { return el.querySelector(s); } };
    tumpukModal.push(api);
    return api;
  }
  /** Menu kecil di dekat tombol. items: [{label, ikon, fn, bahaya, garis}] */
  function menu(anchor, items) {
    tutupMenu();
    var m = document.createElement('div'); m.className = 'menu-pop'; m.setAttribute('role', 'menu');
    items.forEach(function (it, i) {
      if (it.garis) { m.insertAdjacentHTML('beforeend', '<hr>'); return; }
      if (it.sembunyi) return;
      m.insertAdjacentHTML('beforeend', '<button role="menuitem" data-i="' + i + '" class="' + (it.bahaya ? 'bahaya' : '') + '"' + (it.nonaktif ? ' disabled style="opacity:.45"' : '') + '>' + ik(it.ikon || 'chevKanan', 'sm') + esc(it.label) + '</button>');
    });
    document.body.appendChild(m);
    var r = anchor.getBoundingClientRect(), w = m.offsetWidth, h = m.offsetHeight;
    m.style.left = Math.max(8, Math.min(r.right - w, innerWidth - w - 8)) + 'px';
    m.style.top = (r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + 'px';
    m.addEventListener('click', function (e) { var b = e.target.closest('[data-i]'); if (!b || b.disabled) return; tutupMenu(); items[+b.dataset.i].fn(); });
    setTimeout(function () { document.addEventListener('click', tutupMenu, { once: true }); }, 0);
  }
  function tutupMenu() { document.querySelectorAll('.menu-pop').forEach(function (m) { m.remove(); }); }
  /** Jalankan fungsi async dengan tombol dalam keadaan sibuk. */
  function sibuk(btn, fn, teks) {
    if (!btn) return fn();
    var h = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>' + (teks ? esc(teks) : '');
    return Promise.resolve().then(fn).finally(function () { btn.disabled = false; btn.innerHTML = h; });
  }
  function kosong(ikon, judul, sub, aksi) { return '<div class="kosong">' + ik(ikon || 'info') + '<b>' + esc(judul) + '</b>' + (sub ? '<div>' + sub + '</div>' : '') + (aksi ? '<div class="mt-s">' + aksi + '</div>' : '') + '</div>'; }
  function galat(pesan, ulang) { return '<div class="kartu">' + kosong('galat', 'Gagal memuat data', esc(pesan || ''), ulang ? '<button class="btn" data-ulang>' + ik('segar', 'sm') + 'Coba lagi</button>' : '') + '</div>'; }
  function kerangka(n) { var s = '<div class="muat-hal"><div class="skel" style="height:44px;width:40%"></div><div class="grid g4">'; for (var i = 0; i < 4; i++) s += '<div class="skel" style="height:120px"></div>'; s += '</div>'; for (i = 0; i < (n || 2); i++) s += '<div class="skel" style="height:220px"></div>'; return s + '</div>'; }
  function opsi(list, nilai, label, kosongLabel) {
    return (kosongLabel !== undefined ? '<option value="">' + esc(kosongLabel) + '</option>' : '') + list.map(function (x) {
      var v = typeof x === 'object' ? x.id : x, l = label ? label(x) : (typeof x === 'object' ? x.nama || x.id : x);
      return '<option value="' + esc(v) + '"' + (String(v) === String(nilai) ? ' selected' : '') + '>' + esc(l) + '</option>';
    }).join('');
  }
  function pil(teks, jenis, ikon) { return '<span class="pil ' + (jenis || '') + '">' + (ikon ? ik(ikon, 'sm') : '') + esc(teks) + '</span>'; }
  function pilStatus(s) { return pil(s, { Final: 'info', Draf: 'warn', Aktif: 'ok', Selesai: 'info', Arsip: '', Nonaktif: 'bad', TERBIT: 'ok', DITARIK: 'bad', Tuntas: 'ok', 'Belum tuntas': 'bad' }[s] || ''); }

  /**
   * Tabel dengan urut + pager. cfg: { kolom:[{k, l, num, c, urut, f(row)}], data, per, kosong, kelas, klik(row), id(row), kartuHp }
   * Mengembalikan objek dengan .render(el) dan .set(data).
   */
  function Tabel(cfg) {
    var st = { hal: 1, urut: cfg.urutAwal || null, arah: cfg.arahAwal || -1, data: cfg.data || [] };
    var api = {
      el: null,
      set: function (data) { st.data = data || []; st.hal = Math.min(st.hal, Math.max(1, Math.ceil(st.data.length / (cfg.per || 20)))); api.gambar(); },
      render: function (el) { api.el = el; api.gambar(); return api; },
      gambar: function () {
        if (!api.el) return;
        var d = st.data.slice();
        if (st.urut) { var k = cfg.kolom.filter(function (x) { return x.k === st.urut; })[0], v = k && k.nilai ? k.nilai : function (r) { return r[st.urut]; }; d.sort(function (a, b) { var x = v(a), y = v(b); if (x === y) return 0; if (x === '' || x == null) return 1; if (y === '' || y == null) return -1; return (x > y ? 1 : -1) * st.arah; }); }
        var per = cfg.per || 20, n = d.length, hal = Math.max(1, Math.ceil(n / per)); st.hal = Math.min(st.hal, hal);
        var potong = d.slice((st.hal - 1) * per, st.hal * per);
        if (!n) { api.el.innerHTML = cfg.kosong || kosong('cari', 'Tidak ada data', 'Ubah filter atau tambahkan data baru.'); return; }
        var h = '<div class="tbl-wrap"><table class="tbl ' + (cfg.kelas || '') + (cfg.kartuHp !== false ? ' tbl-kartu' : '') + '"><thead><tr>' + cfg.kolom.map(function (c) {
          return '<th class="' + (c.num ? 'num ' : '') + (c.c ? 'c ' : '') + (c.urut ? 'urut ' + (st.urut === c.k ? (st.arah > 0 ? 'naik' : 'turun') : '') : '') + '"' + (c.urut ? ' data-urut="' + c.k + '" tabindex="0"' : '') + (c.lebar ? ' style="width:' + c.lebar + '"' : '') + '>' + esc(c.l) + '</th>';
        }).join('') + '</tr></thead><tbody>' + potong.map(function (r, i) {
          return '<tr class="' + (cfg.klik ? 'klik ' : '') + (cfg.kelasBaris ? cfg.kelasBaris(r) : '') + '" data-i="' + ((st.hal - 1) * per + i) + '">' + cfg.kolom.map(function (c) {
            return '<td data-l="' + esc(c.l) + '" class="' + (c.num ? 'num ' : '') + (c.c ? 'c ' : '') + (c.utama ? 'utama-m' : '') + '">' + (c.f ? c.f(r) : esc(r[c.k])) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>';
        if (n > per) {
          var tombol = [], awal = Math.max(1, st.hal - 2), akhir = Math.min(hal, awal + 4);
          for (var p = awal; p <= akhir; p++) tombol.push('<button data-hal="' + p + '" class="' + (p === st.hal ? 'aktif' : '') + '">' + p + '</button>');
          h += '<div class="pager"><span>Menampilkan ' + ((st.hal - 1) * per + 1) + '–' + Math.min(n, st.hal * per) + ' dari ' + n + '</span><div class="baris"><button data-hal="' + (st.hal - 1) + '"' + (st.hal === 1 ? ' disabled' : '') + '>Sebelumnya</button>' + tombol.join('') + '<button data-hal="' + (st.hal + 1) + '"' + (st.hal === hal ? ' disabled' : '') + '>Berikutnya</button></div></div>';
        } else h += '<div class="pager"><span>' + n + ' data</span></div>';
        api.el.innerHTML = h;
        api.el.dataset.siap = '1';
        api._d = d;
      }
    };
    function urutkan(th) { var k = th.dataset.urut; if (st.urut === k) st.arah *= -1; else { st.urut = k; st.arah = -1; } api.gambar(); }
    var render0 = api.render;
    api.render = function (el) {
      render0(el);
      el.onclick = function (e) {
        var th = e.target.closest('[data-urut]'); if (th) return urutkan(th);
        var pg = e.target.closest('[data-hal]'); if (pg && !pg.disabled) { st.hal = +pg.dataset.hal; api.gambar(); el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); return; }
        if (e.target.closest('button, a, input, select, label')) return;
        var tr = e.target.closest('tr[data-i]'); if (tr && cfg.klik) cfg.klik(api._d[+tr.dataset.i]);
      };
      el.onkeydown = function (e) { if (e.key === 'Enter' && e.target.dataset && e.target.dataset.urut) urutkan(e.target); };
      return api;
    };
    return api;
  }

  function unduh(isi, nama, mime) {
    var blob = isi instanceof Blob ? isi : new Blob([isi], { type: mime || 'application/octet-stream' });
    // nama berkas aman lintas OS/browser: tanpa karakter non-ASCII & karakter terlarang Windows
    nama = String(nama || 'berkas').replace(/[\u2013\u2014]/g, '-').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim() || 'berkas';
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  function base64KeBlob(b64, mime) { var bin = atob(b64), n = bin.length, u = new Uint8Array(n); for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i); return new Blob([u], { type: mime }); }
  /** Cetak HTML di jendela terpisah (fallback iframe bila popup diblokir). */
  function cetak(html, judul) {
    var dok = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>' + esc(judul || 'Cetak') + '</title><style>@page{size:A4;margin:0}html,body{margin:0;padding:0}body{font-family:Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}.hal{width:210mm;height:297mm;page-break-after:always;overflow:hidden}.hal:last-child{page-break-after:auto}.hal svg{width:210mm;height:297mm;display:block}.isi{padding:14mm}</style></head><body>' + html + '<script>window.onload=function(){setTimeout(function(){window.focus();window.print();},250)}<\/script></body></html>';
    var w = null;
    try { w = W.open('', '_blank'); } catch (e) { }
    if (w && w.document) { w.document.open(); w.document.write(dok); w.document.close(); return; }
    var f = document.createElement('iframe'); f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    document.body.appendChild(f); f.srcdoc = dok; setTimeout(function () { f.remove(); }, 60000);
  }
  function salin(teks) {
    return (navigator.clipboard ? navigator.clipboard.writeText(teks) : Promise.reject()).then(function () { toast('Disalin ke papan klip.'); }, function () {
      var t = document.createElement('textarea'); t.value = teks; document.body.appendChild(t); t.select(); try { document.execCommand('copy'); toast('Disalin.'); } catch (e) { } t.remove();
    });
  }
  /** Baca berkas gambar → canvas berukuran maks (px). */
  function muatGambar(file, maks) {
    return new Promise(function (res, rej) {
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var s = Math.min(1, (maks || 2000) / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url); res(c);
      };
      img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('Berkas bukan gambar yang bisa dibaca.')); };
      img.src = url;
    });
  }
  function canvasKeJpeg(c, maks, mutu) {
    var s = Math.min(1, (maks || 1400) / Math.max(c.width, c.height)), t = c;
    if (s < 1) { t = document.createElement('canvas'); t.width = Math.round(c.width * s); t.height = Math.round(c.height * s); t.getContext('2d').drawImage(c, 0, 0, t.width, t.height); }
    return t.toDataURL('image/jpeg', mutu || 0.72).split(',')[1];
  }

  W.UI = { ik: ik, toast: toast, hasil: hasil, modal: modal, konfirmasi: konfirmasi, laci: laci, menu: menu, sibuk: sibuk, kosong: kosong, galat: galat, kerangka: kerangka,
    opsi: opsi, pil: pil, pilStatus: pilStatus, Tabel: Tabel, unduh: unduh, base64KeBlob: base64KeBlob, cetak: cetak, salin: salin, muatGambar: muatGambar, canvasKeJpeg: canvasKeJpeg };
})(window);
