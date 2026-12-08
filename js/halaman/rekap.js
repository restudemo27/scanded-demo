/* Rekap Nilai (W-08) & Analisis Butir Soal (W-09) */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App, G = W.Grafik;

  /** Baris rekap gabungan: hasil ringkas + data siswa/ujian dari boot. */
  function gabung(d) {
    return d.rows.map(function (r) {
      var u = App.idx.ujian[r[0]] || {}, s = App.idx.siswa[r[1]] || {};
      return { id_ujian: r[0], id_siswa: r[1], nilai: r[2], benar: r[3], salah: r[4], kosong: r[5], status: r[6], waktu: r[7], koreksi: r[8], sumber: r[9], id: r[10],
        nama: s.nama_lengkap || r[1], nisn: s.nisn || s.nis || '', id_kelas: u.id_kelas, id_mapel: u.id_mapel, id_jenis: u.id_jenis, id_guru: u.id_guru, ujian: u.nama_ujian || r[0], kkm: Number(u.kkm) || 75, tuntas: r[2] >= (Number(u.kkm) || 75) };
    });
  }

  Hal.daftar('rekap', {
    judul: 'Rekap Nilai',
    render: function (el, arg, q) {
      var admin = W.Sesi.admin(), f = { q: q.q || '', kelas: q.kelas || '', mapel: '', guru: '', jenis: '', ujian: q.ujian || '', status: q.status || '' }, semua = [];
      el.innerHTML = '<div class="ph"><div><h1>Rekap Nilai</h1><p>Nilai seluruh siswa per ujian, kelas, dan mata pelajaran. Klik baris untuk melihat jawaban dan foto bukti.</p></div><div class="ph-aksi"><button class="btn" id="rXls">' + ik('excel', 'sm') + 'Ekspor Excel</button><button class="btn" id="rFinal" hidden>' + ik('centang', 'sm') + 'Finalkan Draf</button><button class="btn utama" id="rPdf">' + ik('pdf', 'sm') + 'PDF Resmi</button></div></div>' +
        '<div class="kartu"><div class="filter"><div class="inp-ik">' + ik('cari', 'sm') + '<input class="inp" id="rQ" placeholder="Cari nama atau NISN…" value="' + esc(f.q) + '"></div>' +
        '<select class="sel" id="rUjian">' + UI.opsi(App.D.ujian, f.ujian, function (u) { return u.nama_ujian + ' • ' + App.namaKelas(u.id_kelas); }, 'Semua ujian') + '</select>' +
        '<select class="sel" id="rKelas">' + UI.opsi(App.D.kelas, f.kelas, function (k) { return k.nama_kelas; }, 'Semua kelas') + '</select>' +
        '<select class="sel" id="rMapel">' + UI.opsi(App.D.mapel, '', function (m) { return m.nama_mapel; }, 'Semua mapel') + '</select>' +
        '<select class="sel" id="rJenis">' + UI.opsi(App.D.jenis, '', function (j) { return j.nama; }, 'Semua jenis') + '</select>' +
        (admin ? '<select class="sel" id="rGuru">' + UI.opsi(App.D.guru, '', function (g) { return g.nama; }, 'Semua guru') + '</select>' : '') +
        '<select class="sel" id="rStatus"><option value="">Final & Draf</option><option' + (f.status === 'Final' ? ' selected' : '') + '>Final</option><option' + (f.status === 'Draf' ? ' selected' : '') + '>Draf</option></select></div>' +
        '<div class="grid g5 mb" id="rStat"></div><div id="rTabel">' + UI.kerangka(1) + '</div></div>';
      var $ = function (x) { return el.querySelector(x); }, hasil = [];
      var tbl = UI.Tabel({ per: 20, urutAwal: 'nilai', kosong: UI.kosong('rekap', 'Belum ada hasil', 'Hasil scan akan muncul di sini.'), klik: detail,
        kolom: [
          { k: 'rank', l: 'Peringkat', c: true, f: function (r) { return '<span class="rank ' + (r._rank <= 3 ? 'r' + r._rank : '') + '" style="margin:auto">' + r._rank + '</span>'; } },
          { k: 'nama', l: 'Nama Siswa', urut: true, utama: true, f: function (r) { return '<div class="sel-nama"><b>' + esc(r.nama) + '</b><small>NISN ' + esc(r.nisn || '-') + (f.ujian ? '' : ' • ' + esc(r.ujian)) + '</small></div>'; } },
          { k: 'id_kelas', l: 'Kelas', f: function (r) { return esc(App.namaKelas(r.id_kelas)); } },
          { k: 'benar', l: 'Benar', num: true, urut: true }, { k: 'salah', l: 'Salah', num: true, urut: true }, { k: 'kosong', l: 'Kosong', num: true },
          { k: 'nilai', l: 'Nilai', num: true, urut: true, f: function (r) { return '<b class="num" style="font-size:16px;color:' + (r.tuntas ? 'var(--ink)' : 'var(--bad)') + '">' + U.angka(r.nilai) + '</b>'; } },
          { k: 'status', l: 'Status', f: function (r) { return (r.status === 'Draf' ? UI.pilStatus('Draf') + ' ' : '') + UI.pil(r.tuntas ? 'Tuntas' : 'Belum Tuntas', r.tuntas ? 'ok' : 'bad'); } },
          { k: 'a', l: 'Aksi', f: function (r) { return '<div class="aksi"><button class="btn kecil" data-detail="' + r.id + '">Detail</button></div>'; } }
        ] }).render($('#rTabel'));
      function saring() {
        var qq = U.norm(f.q);
        var d = hasil.filter(function (r) {
          return (!qq || U.norm(r.nama).indexOf(qq) > -1 || r.nisn.indexOf(qq) > -1) && (!f.ujian || r.id_ujian === f.ujian) && (!f.kelas || r.id_kelas === f.kelas) && (!f.mapel || r.id_mapel === f.mapel) && (!f.jenis || r.id_jenis === f.jenis) && (!f.guru || r.id_guru === f.guru) && (!f.status || r.status === f.status);
        });
        var urut = d.slice().sort(function (a, b) { return b.nilai - a.nilai; }); urut.forEach(function (r, i) { r._rank = i + 1; });
        tbl.set(d);
        var n = d.map(function (r) { return r.nilai; }), tuntas = d.filter(function (r) { return r.tuntas; }).length;
        $('#rStat').innerHTML = [['guru', '', 'Peserta', d.length], ['tren', 'ok', 'Tertinggi', n.length ? Math.max.apply(null, n) : '–'], ['tren', 'bad', 'Terendah', n.length ? Math.min.apply(null, n) : '–'], ['grafik', 'ungu', 'Rata-rata', n.length ? U.angka(n.reduce(function (a, b) { return a + b; }, 0) / n.length) : '–'], ['perisai', 'warn', 'Tuntas', d.length ? U.angka(tuntas / d.length * 100) + '%' : '–']].map(function (s) {
          return '<div class="kartu rapat stat" style="box-shadow:none"><span class="st-ik ' + s[1] + '">' + ik(s[0]) + '</span><div><b>' + s[3] + '</b><span>' + s[2] + '</span></div></div>';
        }).join('');
        var draf = f.ujian ? hasil.filter(function (r) { return r.id_ujian === f.ujian && r.status === 'Draf'; }).length : 0;
        $('#rFinal').hidden = !draf; $('#rFinal').innerHTML = ik('centang', 'sm') + 'Finalkan ' + draf + ' Draf';
        App._draf = hasil.filter(function (r) { return r.status === 'Draf'; }).length; App.perbaruiAntrean();
        return d;
      }
      [['rQ', 'q'], ['rUjian', 'ujian'], ['rKelas', 'kelas'], ['rMapel', 'mapel'], ['rJenis', 'jenis'], ['rGuru', 'guru'], ['rStatus', 'status']].forEach(function (p) { var x = $('#' + p[0]); if (x) x.oninput = x.onchange = U.debounce(function () { f[p[1]] = x.value; saring(); }, 120); });
      function muat(paksa) { API.baca('rekap', 'rekap', {}, { segar: 15000, paksa: paksa, render: function (d) { hasil = gabung(d); saring(); } }).catch(function (e) { $('#rTabel').innerHTML = UI.galat(e.message); }); }
      muat();
      $('#rTabel').addEventListener('click', function (e) { var b = e.target.closest('[data-detail]'); if (b) detail(hasil.filter(function (r) { return r.id === b.dataset.detail; })[0]); });
      $('#rXls').onclick = function () {
        var d = saring().slice().sort(function (a, b) { return b.nilai - a.nilai; });
        if (!d.length) return UI.toast('Tidak ada data untuk diekspor.', 'warn');
        var baris = [['Peringkat', 'Nama Siswa', 'NISN', 'Kelas', 'Ujian', 'Mata Pelajaran', 'Benar', 'Salah', 'Kosong', 'Nilai', 'KKM', 'Keterangan', 'Status', 'Waktu Scan']].concat(d.map(function (r, i) {
          return [i + 1, r.nama, r.nisn, App.namaKelas(r.id_kelas), r.ujian, App.namaMapel(r.id_mapel), r.benar, r.salah, r.kosong, r.nilai, r.kkm, r.tuntas ? 'Tuntas' : 'Belum tuntas', r.status, U.waktu(r.waktu)];
        }));
        W.XLSX.unduh('Rekap Nilai ' + (f.ujian ? App.idx.ujian[f.ujian].nama_ujian : 'ScanEd') + '.xlsx', [{ nama: 'Rekap Nilai', baris: baris, lebar: [10, 30, 14, 10, 30, 20, 8, 8, 8, 8, 6, 14, 8, 22] }]);
      };
      $('#rPdf').onclick = function () { location.hash = '#/laporan' + (f.ujian ? '?ujian=' + f.ujian : ''); };
      $('#rFinal').onclick = function () {
        var b = this;
        UI.konfirmasi('Finalkan semua hasil <b>Draf</b> pada ujian ini? Hasil final dipakai untuk laporan dan dashboard.', { ok: 'Finalkan' }).then(function (y) {
          if (y) UI.sibuk(b, function () { return API.call('hasil.finalkan', { id_ujian: f.ujian }).then(function (r) { if (UI.hasil(r)) { W.Scan.lupakanCache(f.ujian); muat(true); } }); });
        });
      };
      function detail(r) {
        if (!r) return;
        var u = App.idx.ujian[r.id_ujian];
        var l = UI.laci({ judul: 'Detail Jawaban Siswa', isi: '<div class="baris mb"><span class="avatar" style="width:48px;height:48px">' + esc(U.inisial(r.nama)) + '</span><div class="isi"><b style="font-size:17px">' + esc(r.nama) + '</b><div class="sub">NISN ' + esc(r.nisn) + ' • ' + esc(App.namaKelas(r.id_kelas)) + '</div></div><div style="text-align:right"><b class="num" style="font-size:28px;color:' + (r.tuntas ? 'var(--primary)' : 'var(--bad)') + '">' + U.angka(r.nilai) + '</b><div>' + UI.pil(r.tuntas ? 'Tuntas' : 'Belum tuntas', r.tuntas ? 'ok' : 'bad') + '</div></div></div>' +
          '<dl class="kv mb"><dt>Ujian</dt><dd>' + esc(r.ujian) + '</dd><dt>Benar / Salah / Kosong</dt><dd>' + r.benar + ' / ' + r.salah + ' / ' + r.kosong + '</dd><dt>Status</dt><dd>' + r.status + ' • ' + esc(r.sumber) + (r.koreksi ? ' • ' + r.koreksi + ' koreksi manual' : '') + '</dd><dt>Waktu scan</dt><dd>' + U.waktu(r.waktu) + '</dd></dl>' +
          '<div class="judul-k mb">Foto bukti</div><div id="lFoto" class="mb"><button class="btn" id="lMuatFoto">' + ik('foto', 'sm') + 'Tampilkan foto</button></div><div class="judul-k mb">Jawaban</div><div id="lJawab">' + UI.kerangka(0) + '</div>',
          kaki: (W.Sesi.admin() || r.status !== 'Final' ? '<button class="btn bahaya" id="lHapus">' + ik('hapus', 'sm') + 'Hapus</button>' : '') + '<span class="kosong-ruang"></span><a class="btn utama" href="#/hasil/' + r.id + '?u=' + r.id_ujian + '">' + ik('edit', 'sm') + 'Koreksi Manual</a>' });
        API.baca('hasil:' + r.id_ujian, 'hasil.list', { id_ujian: r.id_ujian }, { segar: 10000 }).then(function (d) {
          var h = d.hasil.filter(function (x) { return x.id === r.id; })[0]; if (!h) return;
          l.$('#lJawab').innerHTML = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(64px,1fr));gap:6px">' + h.jawaban.split('').map(function (c, i) {
            var k = u.kunci[i], ok = c === k;
            return '<div style="border:1px solid var(--line);border-radius:10px;padding:6px;text-align:center;background:' + (ok ? 'var(--ok-soft)' : c === '-' ? '#F7F9FD' : 'var(--bad-soft)') + '"><div class="kecil mut">' + (i + 1) + '</div><b style="color:' + (ok ? 'var(--ok)' : c === '-' ? 'var(--ink-3)' : 'var(--bad)') + '">' + (c === '-' ? '∅' : c === '*' ? '✱' : c) + '</b>' + (ok ? '' : '<div class="kecil mut">' + k + '</div>') + '</div>';
          }).join('') + '</div><p class="kecil mut mt-s">Hijau = benar • merah = salah (huruf kecil di bawah = kunci) • ∅ kosong • ✱ ganda</p>';
          if (!h.foto) l.$('#lFoto').innerHTML = '<span class="sub">Hasil ini disimpan tanpa foto.</span>';
        });
        l.$('#lMuatFoto').onclick = function () {
          UI.sibuk(this, function () { return API.call('hasil.foto', { id: r.id }).then(function (x) { if (!x.success) return UI.toast(x.message, 'bad'); l.$('#lFoto').innerHTML = '<img src="data:' + x.data.mime + ';base64,' + x.data.data + '" style="border-radius:12px;border:1px solid var(--line)" alt="Foto LJK"><a class="btn kecil mt-s" download="LJK ' + esc(r.nama) + '.jpg" href="data:' + x.data.mime + ';base64,' + x.data.data + '">' + ik('unduh', 'sm') + 'Unduh foto</a>'; }); });
        };
        var hb = l.$('#lHapus');
        if (hb) hb.onclick = function () { UI.konfirmasi('Hapus hasil <b>' + esc(r.nama) + '</b> (nilai ' + r.nilai + ')?', { bahaya: true, ok: 'Hapus' }).then(function (y) { if (y) API.call('hasil.hapus', { id: r.id }).then(function (x) { if (UI.hasil(x)) { l.tutup(); W.Scan.lupakanCache(r.id_ujian); muat(true); } }); }); };
      }
    }
  });

  /* ============================ ANALISIS BUTIR ============================ */
  function analisis(u, hasil) {
    var n = Number(u.jumlah_soal), opsi = 'ABCDE'.slice(0, Number(u.jumlah_opsi) === 4 ? 4 : 5).split(''), out = [];
    for (var i = 0; i < n; i++) {
      var hit = { A: 0, B: 0, C: 0, D: 0, E: 0, '-': 0, '*': 0 }, benar = 0, k = u.kunci[i];
      hasil.forEach(function (h) { var c = h.jawaban[i] || '-'; hit[c] = (hit[c] || 0) + 1; if (c === k) benar++; });
      var p = hasil.length ? benar / hasil.length * 100 : 0, kat = p >= 70 ? 'Mudah' : p >= 30 ? 'Sedang' : 'Sulit';
      var pengecoh = opsi.filter(function (o) { return o !== k && hit[o] > benar; });
      out.push({ no: i + 1, kunci: k, benar: benar, salah: hasil.length - benar - hit['-'], kosong: hit['-'] + hit['*'], persen: Math.round(p * 10) / 10, hit: hit, kategori: kat, evaluasi: p < 30 || pengecoh.length > 0, pengecoh: pengecoh });
    }
    return out;
  }
  W.analisisButir = analisis;
  var WARNA_KAT = { Mudah: '#16A34A', Sedang: '#2563EB', Sulit: '#DC2626' };

  Hal.daftar('analisis', {
    judul: 'Analisis Butir Soal',
    render: function (el, arg) {
      var uj = App.D.ujian.filter(function (u) { return u.status !== 'Draf'; }), u = App.idx.ujian[arg] || null, ikutDraf = false;
      el.innerHTML = '<div class="ph"><div><h1>Analisis Butir Soal</h1><p>Evaluasi kualitas soal: tingkat kesukaran, pengecoh yang paling banyak dipilih, dan soal yang perlu diperbaiki.</p></div><div class="ph-aksi"><select class="sel" id="aU" style="min-width:280px">' + UI.opsi(uj, arg, function (x) { return x.nama_ujian + ' • ' + App.namaKelas(x.id_kelas); }, 'Pilih ujian…') + '</select><button class="btn" id="aXls">' + ik('excel', 'sm') + 'Ekspor Excel</button><button class="btn utama" id="aPdf">' + ik('pdf', 'sm') + 'PDF Resmi</button></div></div><div id="aIsi"></div>';
      var $ = function (x) { return el.querySelector(x); }, data = null;
      $('#aU').onchange = function () { location.hash = '#/analisis/' + this.value; };
      $('#aXls').onclick = function () { UI.toast(u ? 'Data belum siap.' : 'Pilih ujian dulu.', 'warn'); };
      if (!u) { $('#aIsi').innerHTML = '<div class="kartu">' + UI.kosong('analisis', 'Pilih ujian', 'Analisis dihitung dari hasil FINAL ujian yang dipilih.') + '</div>'; }
      else { $('#aIsi').innerHTML = UI.kerangka(1); API.baca('hasil:' + u.id, 'hasil.list', { id_ujian: u.id }, { segar: 15000, render: function (d) { data = d.hasil; gambar(); } }).catch(function (e) { $('#aIsi').innerHTML = UI.galat(e.message); }); }
      function gambar() {
        var hasil = data.filter(function (h) { return ikutDraf || h.status === 'Final'; });
        if (!hasil.length) { $('#aIsi').innerHTML = '<div class="kartu">' + UI.kosong('analisis', data.length ? 'Belum ada hasil final' : 'Belum ada hasil', data.length ? data.length + ' hasil masih Draf.' : 'Pindai LJK terlebih dahulu.', data.length ? '<button class="btn" id="aDraf">Sertakan hasil Draf</button>' : '') + '</div>'; var b = $('#aDraf'); if (b) b.onclick = function () { ikutDraf = true; gambar(); }; return; }
        var a = analisis(u, hasil), opsi = 'ABCDE'.slice(0, Number(u.jumlah_opsi) === 4 ? 4 : 5).split('');
        var sulit = a.slice().sort(function (x, y) { return x.persen - y.persen; })[0], mudah = a.slice().sort(function (x, y) { return y.persen - x.persen; })[0], evalN = a.filter(function (x) { return x.evaluasi; }).length;
        $('#aIsi').innerHTML = (ikutDraf ? '<div class="banner warn mb">' + ik('peringatan') + '<span>Termasuk hasil Draf — angka bisa berubah setelah koreksi.</span></div>' : '') +
          '<div class="grid g3 mb"><div class="kpi orange"><div class="kpi-top"><span class="kpi-ik">' + ik('peringatan') + '</span><span class="kpi-tag">' + hasil.length + ' peserta</span></div><div class="kpi-lbl">Soal tersulit</div><div class="kpi-val">No. ' + sulit.no + '<small>' + U.angka(sulit.persen) + '% benar</small></div></div>' +
          '<div class="kpi green"><div class="kpi-top"><span class="kpi-ik">' + ik('ok') + '</span><span class="kpi-tag">kunci ' + mudah.kunci + '</span></div><div class="kpi-lbl">Soal termudah</div><div class="kpi-val">No. ' + mudah.no + '<small>' + U.angka(mudah.persen) + '% benar</small></div></div>' +
          '<div class="kpi purple"><div class="kpi-top"><span class="kpi-ik">' + ik('bendera') + '</span><span class="kpi-tag">dari ' + a.length + ' soal</span></div><div class="kpi-lbl">Perlu dievaluasi</div><div class="kpi-val">' + evalN + '<small>soal</small></div></div></div>' +
          '<div class="kartu mb"><div class="baris antara mb"><div><div class="judul-k">Persentase Benar per Nomor Soal</div><div class="sub">Garis putus: batas 70% (mudah) dan 30% (sulit)</div></div><div class="legenda"><span><i style="background:#16A34A"></i>Mudah ≥70%</span><span><i style="background:#2563EB"></i>Sedang 30–69%</span><span><i style="background:#DC2626"></i>Sulit &lt;30%</span></div></div><div style="overflow-x:auto">' +
          G.vbar(a.map(function (b) { return { label: b.no, nilai: b.persen, warna: WARNA_KAT[b.kategori] }; }), 230, [{ v: 70, w: '#16A34A' }, { v: 30, w: '#DC2626' }]) + '</div></div>' +
          '<div class="kartu"><div class="baris antara mb"><div class="judul-k">Rincian per Soal</div><div class="chip-pil" id="aF"><button data-f="" class="aktif">Semua</button><button data-f="eval">Perlu dievaluasi</button><button data-f="Sulit">Sulit</button><button data-f="Mudah">Mudah</button></div></div><div id="aTabel"></div></div>';
        var tbl = UI.Tabel({ per: 30, data: a, kelas: 'terang', klik: function (b) { rinci(b, opsi, hasil.length); },
          kolom: [{ k: 'no', l: 'No', num: true, urut: true, f: function (b) { return '<b>' + b.no + '</b>'; } }, { k: 'kunci', l: 'Kunci', c: true, f: function (b) { return UI.pil(b.kunci, 'ok'); } },
            { k: 'persen', l: 'Benar', urut: true, f: function (b) { return '<b class="num">' + b.benar + '</b> <span class="mut">(' + U.angka(b.persen) + '%)</span>'; } }, { k: 'salah', l: 'Salah', num: true, urut: true }, { k: 'kosong', l: 'Kosong', num: true },
            { k: 'd', l: 'Distribusi ' + opsi.join(' '), f: function (b) { return G.distrib(b.hit, b.kunci, hasil.length, opsi); } },
            { k: 'kategori', l: 'Kategori', urut: true, f: function (b) { return UI.pil(b.kategori, { Mudah: 'ok', Sedang: 'info', Sulit: 'bad' }[b.kategori]); } },
            { k: 'cat', l: 'Catatan', f: function (b) { return b.evaluasi ? '<span class="status-ik warn">' + ik('bendera', 'sm') + (b.pengecoh.length ? 'Pengecoh ' + b.pengecoh.join('/') + ' lebih dipilih' : 'Perlu dievaluasi') + '</span>' : ''; } }] }).render($('#aTabel'));
        $('#aF').onclick = function (e) { var b = e.target.closest('[data-f]'); if (!b) return; this.querySelectorAll('button').forEach(function (x) { x.classList.toggle('aktif', x === b); }); var f = b.dataset.f; tbl.set(a.filter(function (x) { return !f || (f === 'eval' ? x.evaluasi : x.kategori === f); })); };
        $('#aXls').onclick = function () {
          W.XLSX.unduh('Analisis Butir ' + u.nama_ujian + '.xlsx', [{ nama: 'Analisis Butir', baris: [['No', 'Kunci', 'Benar', '% Benar', 'A', 'B', 'C', 'D', 'E', 'Kosong/Ganda', 'Kategori', 'Catatan']].concat(a.map(function (b) { return [b.no, b.kunci, b.benar, b.persen, b.hit.A, b.hit.B, b.hit.C, b.hit.D, opsi.length === 4 ? '' : b.hit.E, b.kosong, b.kategori, b.evaluasi ? (b.pengecoh.length ? 'Pengecoh ' + b.pengecoh.join('/') + ' lebih dipilih' : 'Perlu dievaluasi') : '']; })), lebar: [6, 8, 8, 9, 6, 6, 6, 6, 6, 12, 10, 34] }]);
        };
      }
      $('#aPdf').onclick = function () { if (!u) return UI.toast('Pilih ujian dulu.', 'warn'); location.hash = '#/laporan?ujian=' + u.id + '&jenis=ANALISIS_BUTIR'; };
    }
  });
  function rinci(b, opsi, total) {
    UI.modal({ judul: 'Soal No. ' + b.no + ' • kunci ' + b.kunci, isi: '<p class="sub" style="margin-top:0">' + b.benar + ' dari ' + total + ' siswa menjawab benar (' + U.angka(b.persen) + '%) • kategori ' + b.kategori + '.</p>' +
      G.hbar(opsi.map(function (o) { return { label: 'Pilihan ' + o + (o === b.kunci ? ' (kunci)' : ''), nilai: total ? b.hit[o] / total * 100 : 0, warna: o === b.kunci ? '#16A34A' : b.pengecoh.indexOf(o) > -1 ? '#DC2626' : '#94A3B8' }; }).concat([{ label: 'Kosong / ganda', nilai: total ? b.kosong / total * 100 : 0, warna: '#CBD5E1' }])) +
      (b.evaluasi ? '<div class="banner warn mt">' + ik('bendera') + '<span>' + (b.pengecoh.length ? 'Pengecoh <b>' + b.pengecoh.join(', ') + '</b> dipilih lebih banyak daripada kunci — periksa apakah kunci benar atau soal ambigu.' : 'Kurang dari 30% siswa menjawab benar — tinjau materi atau redaksi soal.') + '</span></div>' : '') });
  }
})(window);
