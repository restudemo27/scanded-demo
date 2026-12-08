/* Dashboard Utama (W-02 / M-02) */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App, G = W.Grafik;
  var filter = { tahun_ajaran: '', semester: '' };

  Hal.daftar('dashboard', {
    judul: 'Dashboard',
    render: function (el) {
      filter.tahun_ajaran = filter.tahun_ajaran || App.set('tahun_ajaran');
      var tahun = {}; (App.D.ujian || []).forEach(function (u) { if (u.tahun_ajaran) tahun[u.tahun_ajaran] = 1; }); tahun[App.set('tahun_ajaran')] = 1;
      el.innerHTML = '<div class="ph"><div><h1>Dashboard Utama ' + UI.pil('Ringkasan Akademik', 'info') + '</h1><p>Pantau hasil pemindaian LJK, ketuntasan KKM, dan performa kelas secara langsung.</p></div>' +
        '<div class="ph-aksi"><select class="sel" id="dTa" aria-label="Tahun ajaran" style="width:auto">' + Object.keys(tahun).sort().reverse().map(function (t) { return '<option ' + (t === filter.tahun_ajaran ? 'selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select>' +
        '<select class="sel" id="dSm" aria-label="Semester" style="width:auto"><option value="">Semua semester</option><option ' + (filter.semester === 'Ganjil' ? 'selected' : '') + '>Ganjil</option><option ' + (filter.semester === 'Genap' ? 'selected' : '') + '>Genap</option></select>' +
        '<button class="btn" id="dCetak">' + ik('cetak', 'sm') + 'Cetak Ringkasan</button></div></div><div id="dIsi">' + UI.kerangka(2) + '</div>';
      el.querySelector('#dTa').onchange = function () { filter.tahun_ajaran = this.value; muat(); };
      el.querySelector('#dSm').onchange = function () { filter.semester = this.value; muat(); };
      el.querySelector('#dCetak').onclick = function () { W.print(); };
      function muat(paksa) {
        API.baca('dash:' + filter.tahun_ajaran + ':' + filter.semester, 'dashboard', filter, { segar: 30000, paksa: paksa, render: function (d) { gambar(el.querySelector('#dIsi'), d); } })
          .catch(function (e) { el.querySelector('#dIsi').innerHTML = UI.galat(e.message, true); var b = el.querySelector('[data-ulang]'); if (b) b.onclick = function () { muat(true); }; });
      }
      muat();
    }
  });

  function gambar(box, d) {
    if (!box) return;
    var k = d.kpi, admin = W.Sesi.admin();
    var kpi = [
      { w: 'blue', i: 'ujian', l: 'Total Ujian', v: U.angka(k.ujian, 0), tag: (k.ujianBaru ? '+' + k.ujianBaru + ' bulan ini' : 'semester ini') },
      { w: 'green', i: 'guru', l: 'Siswa Diperiksa', v: U.angka(k.siswa, 0), tag: k.final + ' final' },
      { w: 'purple', i: 'pindai', l: 'Total Hasil Scan', v: U.angka(k.hasil, 0), tag: '+' + k.hasilMinggu + ' minggu ini' },
      { w: 'orange', i: 'grafik', l: 'Rata-rata Nilai', v: k.rata == null ? '–' : U.angka(k.rata), small: k.rata == null ? '' : '/100', tag: k.draf ? k.draf + ' draf' : 'nilai final' },
      { w: 'teal', i: 'perisai', l: 'Tingkat Ketuntasan', v: k.ketuntasan == null ? '–' : U.angka(k.ketuntasan) + '%', tag: 'KKM ' + U.angka(Number(App.set('kkm_bawaan')) || 75, 0) }
    ];
    var h = '<div class="grid g5 kpi-row mb">' + kpi.map(function (x) {
      return '<div class="kpi ' + x.w + '"><div class="kpi-top"><span class="kpi-ik">' + ik(x.i) + '</span><span class="kpi-tag">' + esc(x.tag) + '</span></div><div class="kpi-lbl">' + esc(x.l) + '</div><div class="kpi-val">' + x.v + (x.small ? '<small>' + x.small + '</small>' : '') + '</div></div>';
    }).join('') + '</div>';
    if (admin && d.admin) h += '<div class="banner mb"><span class="titik"></span><span class="isi">' + d.admin.guruAktif + ' Guru Aktif • Penyimpanan Foto: ' + U.ukuran(d.admin.fotoBytes) + ' (' + U.angka(d.admin.fotoJumlah, 0) + ' lembar) • Status Server: <a href="#/pengaturan/sistem">Normal</a></span>' + UI.pil('Akses Admin') + '</div>';
    var total = d.sebaran.reduce(function (a, b) { return a + b; }, 0);
    var seg = [['≥85 Sangat Baik', 0], ['75–84 Baik', 1], ['60–74 Cukup', 2], ['<60 Remedial', 3]];
    var kkm = Number(App.set('kkm_bawaan')) || 75;
    h += '<div class="grid g3 mb">' +
      '<div class="kartu"><div class="kartu-h"><div><div class="judul-k">Sebaran Nilai</div><p class="sub">Distribusi ' + U.angka(total, 0) + ' lembar LJK final</p></div><button class="btn hantu ikon kecil" data-segar aria-label="Muat ulang">' + ik('segar', 'sm') + '</button></div>' +
      G.donat(seg.map(function (s) { return { nilai: d.sebaran[s[1]], warna: G.PITA[s[1]], label: s[0] }; }), d.kpi.rata == null ? '–' : U.angka(d.kpi.rata), 'rata-rata') +
      '<div class="legend-g">' + seg.map(function (s) { var c = ['g-sb', 'g-b', 'g-c', 'g-r'][s[1]]; return '<div class="pil ' + c + '" style="height:auto;border-radius:10px"><span>' + esc(s[0]) + '</span><span class="num">' + (total ? U.angka(d.sebaran[s[1]] / total * 100) : 0) + '%</span></div>'; }).join('') + '</div></div>' +
      '<div class="kartu"><div class="kartu-h"><div><div class="judul-k">Rata-rata Mapel</div><p class="sub">Garis putus-putus = KKM ' + kkm + '</p></div>' + UI.pil('KKM ' + kkm, 'bad') + '</div>' +
      (d.mapel.length ? G.hbar(d.mapel.slice(0, 7).map(function (m, i) { return { label: m.nama, nilai: m.rata, warna: m.rata < kkm ? '#C2410C' : ['#1D4ED8', '#7C3AED', '#2563EB', '#0891B2'][i % 4] }; }), kkm) +
        '<div class="banner info mt" style="font-size:12.5px">' + d.mapel.filter(function (m) { return m.rata >= kkm; }).length + ' dari ' + d.mapel.length + ' mapel mencapai KKM</div>' : UI.kosong('grafik', 'Belum ada nilai final', 'Finalkan hasil scan untuk melihat rata-rata.')) + '</div>' +
      '<div class="kartu"><div class="kartu-h"><div><div class="judul-k">Nilai Tertinggi (Top 5)</div><p class="sub">Capaian terbaik periode ini</p></div><span style="color:#C2410C">' + ik('piala') + '</span></div>' +
      (d.top.length ? '<div class="daftar-top">' + d.top.map(function (t, i) {
        var s = App.idx.siswa[t.id_siswa] || {};
        return '<div><span class="rank r' + (i + 1) + '">' + (i + 1) + '</span><div class="isi sel-nama"><b>' + esc(s.nama_lengkap || t.id_siswa) + '</b><small>' + esc(App.namaKelas(s.id_kelas)) + ' • NISN ' + esc(s.nisn || s.nis || '-') + '</small></div><b class="n">' + U.angka(t.nilai) + '</b></div>';
      }).join('') + '</div><div class="mt-s" style="text-align:right"><a href="#/rekap">Lihat peringkat lengkap →</a></div>' : UI.kosong('piala', 'Belum ada data', '')) + '</div></div>';
    h += '<div class="kartu mb"><div class="kartu-h"><div><div class="judul-k">Performa per Kelas</div><p class="sub">Ketuntasan dan tren nilai masing-masing rombel</p></div><div class="inp-ik" style="width:220px">' + ik('cari', 'sm') + '<input class="inp" id="dCariK" placeholder="Filter rombel…" style="min-height:38px"></div></div><div id="dKelas"></div></div>';
    h += '<div class="kartu"><div class="kartu-h"><div><div class="judul-k">Pemeriksaan Terakhir</div><p class="sub">Sesi pemindaian LJK terbaru</p></div><a href="#/riwayat" class="tebal">Lihat semua riwayat</a></div><div id="dAkhir"></div>' +
      '<div class="banner mt baris antara" style="background:var(--canvas)"><span class="sub">Terakhir diperbarui: ' + U.waktu(d.dihitung) + '</span><a class="btn utama" href="#/scan">' + ik('kamera', 'sm') + 'Mulai Scan Baru</a></div></div>';
    box.innerHTML = h;
    box.querySelector('[data-segar]').onclick = function () { W.API.lupakan('dash'); App.render(); };
    var tKelas = UI.Tabel({ per: 6, data: d.kelas, kosong: UI.kosong('sekolah', 'Belum ada kelas dengan nilai final', ''), urutAwal: 'rata',
      kolom: [{ k: 'nama', l: 'Rombel / Kelas', utama: true, f: function (r) { return '<b>' + esc(r.nama) + '</b>'; } }, { k: 'siswa', l: 'Siswa', num: true, urut: true }, { k: 'rata', l: 'Rata-rata', num: true, urut: true, f: function (r) { return '<b class="num">' + U.angka(r.rata) + '</b>'; } },
        { k: 'ketuntasan', l: 'Ketuntasan', urut: true, f: function (r) { return '<div class="baris" style="gap:8px;flex-wrap:nowrap"><div class="prog" style="width:90px"><i style="width:' + r.ketuntasan + '%;background:' + (r.ketuntasan < 75 ? '#C2410C' : 'var(--primary)') + '"></i></div><span class="num tebal" style="color:' + (r.ketuntasan < 75 ? '#C2410C' : 'var(--primary)') + '">' + U.angka(r.ketuntasan) + '%</span></div>'; } },
        { k: 'tertinggi', l: 'Tertinggi', num: true, urut: true, f: function (r) { return U.angka(r.tertinggi); } }, { k: 'terendah', l: 'Terendah', num: true, urut: true, f: function (r) { return U.angka(r.terendah); } },
        { k: 'tren', l: 'Tren', f: function (r) { return G.spark(r.tren); } }] }).render(box.querySelector('#dKelas'));
    box.querySelector('#dCariK').oninput = function () { var q = U.norm(this.value); tKelas.set(d.kelas.filter(function (k) { return U.norm(k.nama).indexOf(q) > -1; })); };
    UI.Tabel({ per: 6, data: d.terakhir, kosong: UI.kosong('pindai', 'Belum ada pemindaian', 'Mulai dengan membuat ujian lalu pindai LJK.', '<a class="btn utama" href="#/ujian/baru">' + ik('tambah', 'sm') + 'Buat Ujian</a>'), kelas: 'terang',
      kolom: [{ k: 'nama', l: 'Nama Ujian', utama: true, f: function (r) { return '<b>' + esc(r.nama) + '</b><div class="kecil mut">' + U.relatif(r.terakhir) + '</div>'; } }, { k: 'kelas', l: 'Kelas', f: function (r) { return esc(App.namaKelas(r.id_kelas)); } },
        { k: 'lembar', l: 'Lembar', f: function (r) { return '<span class="num">' + r.lembar + ' / ' + r.total + '</span>'; } }, { k: 'status', l: 'Status', f: function (r) { return UI.pilStatus(r.status); } },
        { k: 'a', l: 'Aksi', f: function (r) { return '<div class="aksi">' + (r.status === 'Draf' ? '<a class="btn utama kecil" href="#/scan/' + r.id + '">Lanjutkan Scan</a>' : '<a class="btn kecil" href="#/rekap?ujian=' + r.id + '">Lihat Detail</a>') + '</div>'; } }] }).render(box.querySelector('#dAkhir'));
  }
})(window);
