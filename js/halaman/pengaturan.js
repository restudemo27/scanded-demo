/* Pengaturan Akun (W-14) & Pengaturan Aplikasi (W-15): identitas, sekolah, foto, AI, massal, impor, sistem */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App;

  /* ============================= PENGATURAN AKUN ============================= */
  Hal.daftar('akun', {
    judul: 'Pengaturan Akun',
    render: function (el) {
      var me = W.Sesi.me;
      el.innerHTML = '<div class="ph"><div><h1>Pengaturan Akun</h1><p>Perbarui profil dan kata sandi Anda.</p></div></div><div class="grid g2" style="max-width:1100px">' +
        '<section class="kartu"><div class="baris mb"><span class="avatar" style="width:64px;height:64px;font-size:22px">' + esc(U.inisial(me.nama)) + '</span><div><div class="judul-k">' + esc(me.nama) + '</div><div class="sub">' + UI.pil(me.peran === 'ADMIN' ? 'Admin' : 'Guru', 'info') + ' • ' + esc(me.username) + '</div></div></div><div class="grid" style="gap:14px">' +
        '<div class="fld"><label for="pN">Nama lengkap & gelar</label><input class="inp" id="pN" value="' + esc(me.nama) + '"></div><div class="fld"><label>Username</label><input class="inp" value="' + esc(me.username) + '" readonly></div>' +
        '<div class="fld"><label for="pNip">NIP</label><input class="inp" id="pNip" value="' + esc(me.nip) + '"><span class="bantu">Dicetak pada blok tanda tangan laporan.</span></div><div class="fld"><label for="pE">Email</label><input class="inp" id="pE" type="email" value="' + esc(me.email) + '"></div>' +
        '<button class="btn utama" id="pSimpan">Simpan Profil</button></div></section>' +
        '<section class="kartu"><div class="judul-k mb">Ubah Kata Sandi</div><div class="grid" style="gap:14px"><div class="fld"><label for="kL">Sandi saat ini</label><input class="inp" type="password" id="kL" autocomplete="current-password"></div><div class="fld"><label for="kB">Sandi baru</label><input class="inp" type="password" id="kB" autocomplete="new-password"></div>' +
        '<div class="fld"><label for="kU">Ulangi sandi baru</label><input class="inp" type="password" id="kU" autocomplete="new-password"></div><ul id="kAturan" class="sub" style="margin:0;padding-left:18px"></ul><button class="btn utama" id="kSimpan">Ubah Sandi</button></div>' +
        '<hr style="border:0;border-top:1px solid var(--line);margin:22px 0"><div class="judul-k">Keamanan sesi</div><p class="sub">Keluar dari semua perangkat (HP, laptop lain) yang masih masuk dengan akun ini.</p><button class="btn bahaya" id="kSemua">' + ik('keluar', 'sm') + 'Keluar dari semua perangkat</button></section></div>';
      var $ = function (x) { return el.querySelector(x); };
      function aturan() { var v = $('#kB').value; $('#kAturan').innerHTML = [[v.length >= 8, 'Minimal 8 karakter'], [/[A-Za-z]/.test(v) && /\d/.test(v), 'Memuat huruf dan angka'], [v && v === $('#kU').value, 'Ulangan sama']].map(function (a) { return '<li style="color:' + (a[0] ? 'var(--ok)' : '') + '">' + (a[0] ? '✓ ' : '') + a[1] + '</li>'; }).join(''); }
      $('#kB').oninput = $('#kU').oninput = aturan; aturan();
      $('#pSimpan').onclick = function () { UI.sibuk(this, function () { return API.call('akun.profil', { nama: $('#pN').value, nip: $('#pNip').value, email: $('#pE').value }).then(function (r) { if (UI.hasil(r)) { W.Sesi.perbaruiMe(r.data); App.segarkanBoot(); } }); }); };
      $('#kSimpan').onclick = function () {
        if ($('#kB').value !== $('#kU').value) return UI.toast('Ulangan sandi tidak sama.', 'warn');
        UI.sibuk(this, function () { return API.call('auth.gantiSandi', { lama: $('#kL').value, baru: $('#kB').value }).then(function (r) { if (UI.hasil(r)) { W.Sesi.simpan(r.data.token, r.data.me, Date.now() + 8 * 3600e3, !!localStorage.getItem('scaned:sesi')); $('#kL').value = $('#kB').value = $('#kU').value = ''; aturan(); } }); });
      };
      $('#kSemua').onclick = function () { UI.konfirmasi('Keluar dari semua perangkat termasuk perangkat ini?', { ok: 'Keluar semua', bahaya: true }).then(function (y) { if (y) API.call('auth.logout', { semua: true }).then(function () { location.hash = '#/keluar'; }); }); };
    }
  });

  /* =========================== PENGATURAN APLIKASI =========================== */
  var PRESET = [['#2563EB', '#7C3AED'], ['#0F766E', '#0EA5E9'], ['#15803D', '#CA8A04'], ['#B91C1C', '#1D4ED8'], ['#7C3AED', '#DB2777'], ['#0B1437', '#2563EB']];
  Hal.daftar('pengaturan', {
    judul: 'Pengaturan Aplikasi', admin: true,
    render: function (el, arg) {
      var tab = arg || 'identitas', T = [['identitas', 'Identitas & Tampilan', 'palet'], ['sekolah', 'Sekolah & Penanda Tangan', 'sekolah'], ['foto', 'Penyimpanan Foto', 'hdd'], ['ai', 'Penyedia AI', 'ai'], ['impor', 'Impor & Migrasi', 'lapisan'], ['sistem', 'Status Sistem', 'server']];
      el.innerHTML = '<div class="ph"><div><h1>Pengaturan Aplikasi</h1><p>Identitas aplikasi, data sekolah, penyimpanan foto, penyedia AI, impor data, dan status sistem.</p></div></div><div class="tab-bar">' + T.map(function (t) { return '<button data-t="' + t[0] + '" class="' + (t[0] === tab ? 'aktif' : '') + '">' + ik(t[2], 'sm') + t[1] + '</button>'; }).join('') + '</div><div id="pIsi"></div>';
      el.querySelector('.tab-bar').onclick = function (e) { var b = e.target.closest('[data-t]'); if (b) location.hash = '#/pengaturan/' + b.dataset.t; };
      var box = el.querySelector('#pIsi'), p = Object.assign({}, App.D.pengaturan);
      ({ identitas: identitas, sekolah: sekolah, foto: foto, ai: ai, impor: impor, sistem: sistem })[tab] (box, p);
    }
  });
  function simpanP(data, btn) {
    return UI.sibuk(btn, function () { return API.call('pengaturan.simpan', { data: data }).then(function (r) { if (UI.hasil(r)) { W.API.lupakan(); return App.muatBoot(true).then(function () { App.perbaruiMerek(); }); } }); });
  }
  function identitas(box, p) {
    box.innerHTML = '<div class="grid g-8-4"><section class="kartu"><div class="form-g"><div class="fld"><label for="iN">Nama aplikasi</label><input class="inp" id="iN" maxlength="40" value="' + esc(p.nama_aplikasi) + '"></div><div class="fld"><label for="iS">Subjudul</label><input class="inp" id="iS" maxlength="40" value="' + esc(p.subjudul) + '"></div>' +
      '<div class="fld penuh"><label>Logo</label><div class="logo-prev"><div class="sq" id="iL1"></div><div class="bul" id="iL2"></div><label class="btn">' + ik('unggah', 'sm') + 'Unggah<input type="file" accept="image/png,image/jpeg,image/webp" id="iFile" hidden></label><button class="btn hantu" id="iHapus">Hapus</button></div><span class="bantu">Otomatis diperkecil ke 256×256 px PNG. Dipakai di sidebar, halaman masuk, dan kop laporan.</span></div>' +
      '<div class="fld"><label for="iP">Warna utama</label><div class="baris" style="flex-wrap:nowrap"><input type="color" id="iP" value="' + esc(p.warna_primer) + '"><input class="inp" id="iPh" value="' + esc(p.warna_primer) + '" maxlength="7"></div></div><div class="fld"><label for="iA">Warna aksen</label><div class="baris" style="flex-wrap:nowrap"><input type="color" id="iA" value="' + esc(p.warna_aksen) + '"><input class="inp" id="iAh" value="' + esc(p.warna_aksen) + '" maxlength="7"></div></div>' +
      '<div class="fld penuh"><label>Palet siap pakai</label><div class="baris" id="iPre">' + PRESET.map(function (x, i) { return '<button class="swatch" data-pr="' + i + '" style="background:linear-gradient(135deg,' + x[0] + ' 50%,' + x[1] + ' 50%)" aria-label="Palet ' + (i + 1) + '"></button>'; }).join('') + '</div></div></div>' +
      '<div class="baris mt"><span class="kosong-ruang"></span><button class="btn" id="iBatal">Batal</button><button class="btn utama" id="iSimpan">Simpan Pengaturan</button></div></section>' +
      '<aside class="kartu"><div class="judul-k mb">Pratinjau langsung</div><div class="mini-preview"><div class="mp-side"><div class="logo-box" id="iMpLogo" style="width:32px;height:32px;font-size:13px;border-radius:9px">S</div><i class="a"></i><i></i><i></i><i></i></div><div style="padding:12px;display:grid;gap:10px;align-content:start;background:var(--canvas)"><b id="iMpNama" style="font-size:13px">ScanEd</b><div class="kpi" id="iMpKpi" style="min-height:0;padding:12px"><div class="kpi-lbl" style="margin:0">Rata-rata</div><div class="kpi-val" style="font-size:22px;line-height:28px">78,4</div></div><span class="btn kecil" id="iMpBtn" style="color:#fff">Tombol utama</span></div></div></aside></div>';
    var $ = function (x) { return box.querySelector(x); }, logo = p.logo || '';
    function prev() {
      var pr = $('#iPh').value, ak = $('#iAh').value;
      $('#iL1').innerHTML = $('#iL2').innerHTML = logo ? '<img src="' + logo + '" alt="">' : ik('foto');
      $('#iMpLogo').innerHTML = logo ? '<img src="' + logo + '" alt="">' : esc(($('#iN').value || 'S')[0]); $('#iMpLogo').style.background = pr;
      $('#iMpNama').textContent = $('#iN').value + ' • ' + $('#iS').value;
      $('#iMpKpi').style.background = 'linear-gradient(135deg,' + W.Tema.campur(pr, '#000000', .15) + ',' + pr + ')'; $('#iMpBtn').style.background = pr;
      $('#iMpBtn').style.borderColor = pr; $('#iMpBtn').style.boxShadow = '0 0 0 3px ' + ak + '33';
    }
    $('#iP').oninput = function () { $('#iPh').value = this.value; prev(); }; $('#iA').oninput = function () { $('#iAh').value = this.value; prev(); };
    $('#iPh').oninput = function () { if (/^#[0-9a-f]{6}$/i.test(this.value)) $('#iP').value = this.value; prev(); }; $('#iAh').oninput = function () { if (/^#[0-9a-f]{6}$/i.test(this.value)) $('#iA').value = this.value; prev(); };
    $('#iN').oninput = $('#iS').oninput = prev;
    $('#iPre').onclick = function (e) { var b = e.target.closest('[data-pr]'); if (!b) return; var x = PRESET[+b.dataset.pr]; $('#iP').value = $('#iPh').value = x[0]; $('#iA').value = $('#iAh').value = x[1]; prev(); };
    $('#iFile').onchange = function () {
      var f = this.files[0]; this.value = ''; if (!f) return;
      UI.muatGambar(f, 1024).then(function (src) {
        var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), s = Math.min(src.width, src.height);
        x.fillStyle = '#fff'; x.fillRect(0, 0, 256, 256); x.drawImage(src, (src.width - s) / 2, (src.height - s) / 2, s, s, 0, 0, 256, 256);
        var d = c.toDataURL('image/png'); if (d.length > 46000) d = c.toDataURL('image/jpeg', 0.85);
        logo = d; prev();
      }, function (e) { UI.toast(e.message, 'bad'); });
    };
    $('#iHapus').onclick = function () { logo = ''; prev(); };
    $('#iBatal').onclick = function () { App.render(); };
    $('#iSimpan').onclick = function () { simpanP({ nama_aplikasi: $('#iN').value, subjudul: $('#iS').value, logo: logo, warna_primer: $('#iPh').value, warna_aksen: $('#iAh').value }, this); };
    prev();
  }
  function sekolah(box, p) {
    box.innerHTML = '<section class="kartu" style="max-width:900px"><div class="form-g"><div class="fld penuh"><label for="sN">Nama sekolah</label><input class="inp" id="sN" value="' + esc(p.sekolah_nama) + '"></div><div class="fld penuh"><label for="sA">Alamat</label><input class="inp" id="sA" value="' + esc(p.sekolah_alamat) + '"></div>' +
      '<div class="fld"><label for="sK">Kota (untuk tanggal TTD)</label><input class="inp" id="sK" value="' + esc(p.sekolah_kota) + '"></div><div class="fld"><label for="sKkm">KKM bawaan</label><input class="inp" id="sKkm" type="number" min="0" max="100" value="' + esc(p.kkm_bawaan) + '"></div>' +
      '<div class="fld"><label for="sKs">Nama Kepala Sekolah</label><input class="inp" id="sKs" value="' + esc(p.kepsek_nama) + '" placeholder="Dra. Hj. …"></div><div class="fld"><label for="sKn">NIP Kepala Sekolah</label><input class="inp" id="sKn" value="' + esc(p.kepsek_nip) + '"></div>' +
      '<div class="fld"><label for="sTa">Tahun ajaran aktif</label><input class="inp" id="sTa" value="' + esc(p.tahun_ajaran) + '" placeholder="2026/2027"></div><div class="fld"><label for="sSm">Semester aktif</label><select class="sel" id="sSm"><option' + (p.semester === 'Ganjil' ? ' selected' : '') + '>Ganjil</option><option' + (p.semester === 'Genap' ? ' selected' : '') + '>Genap</option></select></div>' +
      '<div class="fld penuh"><label for="sUrl">Alamat aplikasi (untuk QR verifikasi)</label><input class="inp" id="sUrl" value="' + esc(p.app_url) + '" placeholder="https://username.github.io/scaned/"><span class="bantu">Terisi otomatis saat Admin masuk. QR pada laporan mengarah ke alamat ini + #/v/KODE.</span></div></div>' +
      '<div class="baris mt"><span class="kosong-ruang"></span><button class="btn utama" id="sSimpan">Simpan</button></div></section>';
    var $ = function (x) { return box.querySelector(x); };
    $('#sSimpan').onclick = function () { simpanP({ sekolah_nama: $('#sN').value, sekolah_alamat: $('#sA').value, sekolah_kota: $('#sK').value, kkm_bawaan: $('#sKkm').value, kepsek_nama: $('#sKs').value, kepsek_nip: $('#sKn').value, tahun_ajaran: $('#sTa').value, semester: $('#sSm').value, app_url: $('#sUrl').value }, this); };
  }
  function foto(box, p) {
    box.innerHTML = '<div class="grid g-8-4"><section class="kartu"><div class="grid" style="gap:16px"><label class="cek"><span class="saklar"><input type="checkbox" id="fS" ' + (p.foto_simpan !== 'N' ? 'checked' : '') + '><span></span></span> Simpan foto lembar jawaban sebagai bukti</label>' +
      '<div class="form-g"><div class="fld"><label for="fR">Resolusi maksimum</label><select class="sel" id="fR">' + [[1000, 'Hemat (1000 px)'], [1400, 'Seimbang (1400 px)'], [1800, 'Tajam (1800 px)']].map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(p.foto_resolusi) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select></div>' +
      '<div class="fld"><label for="fK">Kualitas JPEG: <b id="fKv">' + Math.round(p.foto_kualitas * 100) + '%</b></label><input type="range" id="fK" min="0.4" max="0.92" step="0.02" value="' + esc(p.foto_kualitas) + '"></div>' +
      '<div class="fld"><label for="fRt">Simpan foto selama</label><select class="sel" id="fRt">' + [[0, 'Selamanya'], [3, '3 bulan'], [6, '6 bulan'], [12, '12 bulan'], [24, '24 bulan']].map(function (x) { return '<option value="' + x[0] + '"' + (String(x[0]) === String(p.foto_retensi_bulan) ? ' selected' : '') + '>' + x[1] + '</option>'; }).join('') + '</select><span class="bantu">Foto lebih lama dipindah ke sampah Drive tiap malam; nilai tetap tersimpan.</span></div>' +
      '<div class="fld"><label for="fM">Mode bawaan periksa massal</label><select class="sel" id="fM"><option value="otomatis">Otomatis (lokal → AI)</option><option value="ai"' + (p.massal_mode === 'ai' ? ' selected' : '') + '>AI penuh</option><option value="lokal"' + (p.massal_mode === 'lokal' ? ' selected' : '') + '>Lokal saja</option></select></div>' +
      '<div class="fld"><label for="fPa">Foto diproses AI bersamaan</label><input class="inp" id="fPa" type="number" min="1" max="6" value="' + esc(p.massal_paralel) + '"><span class="bantu">3 aman untuk kuota gratis. Naikkan bila memakai paket berbayar.</span></div></div>' +
      '<div class="baris"><span class="kosong-ruang"></span><button class="btn utama" id="fSimpan">Simpan</button></div></div></section><aside class="kartu"><div class="judul-k mb">Pemakaian</div><div id="fPakai">' + UI.kerangka(0) + '</div></aside></div>';
    var $ = function (x) { return box.querySelector(x); };
    $('#fK').oninput = function () { $('#fKv').textContent = Math.round(this.value * 100) + '%'; };
    $('#fSimpan').onclick = function () { simpanP({ foto_simpan: $('#fS').checked ? 'Y' : 'N', foto_resolusi: $('#fR').value, foto_kualitas: $('#fK').value, foto_retensi_bulan: $('#fRt').value, massal_mode: $('#fM').value, massal_paralel: $('#fPa').value }, this); };
    API.call('sistem.status', {}).then(function (r) {
      if (!r.success) return;
      var f = r.data.foto, kuota = 15 * 1073741824;
      $('#fPakai').innerHTML = '<div class="stat"><span class="st-ik">' + ik('foto') + '</span><div><b>' + U.angka(f.jumlah, 0) + '</b><span>Foto tersimpan</span></div></div><div class="baris antara mt"><span class="sub">' + U.ukuran(f.bytes) + ' dari ±15 GB (akun gratis)</span><span class="tebal">' + U.angka(f.bytes / kuota * 100, 2) + '%</span></div><div class="prog mt-s"><i style="width:' + Math.max(1, f.bytes / kuota * 100) + '%"></i></div><p class="kecil mut mt">Rata-rata ±' + (f.jumlah ? U.ukuran(f.bytes / f.jumlah) : '150 KB') + ' per foto.</p>';
    });
  }
  function ai(box) {
    box.innerHTML = '<div class="banner info mb">' + ik('ai') + '<span>AI dipakai untuk <b>Periksa Massal</b> dan tombol AI di Scan Kamera: membaca foto LJK yang gagal/ragu dibaca secara lokal, termasuk LJK format lain. Isi minimal satu kunci API (Gemini punya kuota gratis).</span></div><div id="aiPanel"></div>';
    W.AiSetup.pasang(box.querySelector('#aiPanel'), {
      api: function (aksi, data, op) { return API.call(aksi, data, { timeout: 90000 }); },
      toast: function (m, j) { UI.toast(m, j === 'bad' ? 'bad' : j === 'warn' ? 'warn' : 'ok'); },
      konfirmasi: function (html, op) { return UI.konfirmasi(html, { ok: op && op.ok, bahaya: op && op.bahaya }); },
      panel: function (o) { var m = UI.modal({ judul: o.judul, isi: o.isi, kaki: o.kaki }); return { el: m.el, tutup: m.tutup }; },
      ikon: function (n) { if (n === 'naik') return '↑'; if (n === 'turun') return '↓'; return ik({ uji: 'petir', ubah: 'edit', hapus: 'hapus', tambah: 'tambah', muat: 'segar', tautan: 'tautan', info: 'info' }[n] || 'info', 'sm'); }
    });
  }
  function impor(box) {
    var tabel = [['Kelas', true], ['Siswa', true], ['Mapel', true], ['Guru', true], ['JenisUjian', false], ['Penugasan', false], ['TemplateLJK', false], ['Ujian', false], ['HasilScan', false]];
    box.innerHTML = '<div class="grid g-8-4"><section class="kartu"><div class="judul-k">Impor dari spreadsheet lain</div><p class="sub">Spreadsheet sumber hanya <b>dibaca</b>, tidak pernah diubah. Kolom dikenali dari judulnya (Nama, NIS, NISN, Kelas/Rombel, L/P, Username, NIP…). Aman dijalankan berulang — data yang sudah ada tidak dobel.</p>' +
      '<div class="fld mt"><label for="mUrl">URL atau ID spreadsheet sumber</label><input class="inp" id="mUrl" placeholder="https://docs.google.com/spreadsheets/d/…"><span class="bantu">Harus milik akun Google yang sama dengan pemilik aplikasi.</span></div>' +
      '<div class="lbl mt mb">Data yang diimpor</div><div class="baris">' + tabel.map(function (t) { return '<label class="cek" style="min-width:150px"><input type="checkbox" value="' + t[0] + '"' + (t[1] ? ' checked' : '') + '> ' + t[0] + '</label>'; }).join('') + '</div>' +
      '<p class="kecil mut">Ujian, HasilScan, Penugasan, dan TemplateLJK hanya dari ScanEd versi lain (berkolom id). Foto Drive lama tetap terbaca bila akun Google sama.</p>' +
      '<label class="cek mt"><input type="checkbox" id="mTimpa"> Timpa data yang sudah ada (nama, kelas, NIP…)</label>' +
      '<div class="baris mt"><button class="btn" id="mPindai">' + ik('cari', 'sm') + 'Pindai (Dry-run)</button><button class="btn utama" id="mJalan">' + ik('main', 'sm') + 'Jalankan Impor</button></div><div id="mHasil" class="mt"></div></section>' +
      '<aside class="kartu"><div class="judul-k mb">Langkah aman</div><ol class="langkah"><li>Tempel URL spreadsheet lama lalu tekan <b>Pindai</b> — tidak ada yang ditulis.</li><li>Periksa jumlah & peringatan, lalu <b>Jalankan Impor</b>.</li><li>Tepat sebelum pindah penuh ke aplikasi ini, jalankan impor <b>sekali lagi</b> untuk menangkap data baru (delta).</li><li>Akun guru baru mendapat sandi sementara — bagikan dan minta diganti.</li></ol><hr style="border:0;border-top:1px solid var(--line);margin:16px 0"><div class="judul-k">Impor siswa dari CSV</div><p class="sub">Gunakan <a href="#/master/siswa">Data Master → Siswa → Impor CSV</a>.</p></aside></div>';
    var $ = function (x) { return box.querySelector(x); };
    function jalan(dry, btn) {
      var pilih = Array.prototype.map.call(box.querySelectorAll('.baris input[type=checkbox]:checked'), function (c) { return c.value; });
      if (!$('#mUrl').value.trim()) return UI.toast('Tempel URL spreadsheet sumber.', 'warn');
      var go = function () {
        UI.sibuk(btn, function () {
          return API.call('impor.jalankan', { sumber: $('#mUrl').value.trim(), tabel: pilih, dryRun: dry, timpa: $('#mTimpa').checked }, { timeout: 330000 }).then(function (r) {
            if (!r.success) { $('#mHasil').innerHTML = '<div class="banner bad">' + ik('galat') + '<span>' + esc(r.message) + '</span></div>'; return; }
            var d = r.data, l = d.laporan;
            $('#mHasil').innerHTML = '<div class="banner ' + (dry ? 'info' : 'ok') + ' mb">' + ik(dry ? 'info' : 'ok') + '<span>' + esc(r.message) + ' Sumber: <b>' + esc(d.sumber.nama) + '</b></span></div><div class="tbl-wrap"><table class="tbl terang"><thead><tr><th>Data</th><th class="num">Di sumber</th><th class="num">Ditambah</th><th class="num">Diperbarui</th><th class="num">Dilewati</th></tr></thead><tbody>' +
              Object.keys(l).map(function (k) { return '<tr><td><b>' + k + '</b></td><td class="num">' + l[k].sumber + '</td><td class="num">' + l[k].ditambah + '</td><td class="num">' + l[k].diperbarui + '</td><td class="num">' + l[k].dilewati + '</td></tr>'; }).join('') + '</tbody></table></div>' +
              (d.peringatan.length ? '<div class="banner warn mt">' + ik('peringatan') + '<div>' + d.peringatan.map(esc).join('<br>') + '</div></div>' : '') +
              (d.akunBaru && d.akunBaru.length && !dry ? '<div class="kartu rapat mt"><b>Akun guru baru (sandi sementara — tampil sekali)</b><div class="tbl-wrap mt-s"><table class="tbl terang"><thead><tr><th>Nama</th><th>Username</th><th>Sandi</th></tr></thead><tbody>' + d.akunBaru.map(function (a) { return '<tr><td>' + esc(a.nama) + '</td><td><code>' + esc(a.username) + '</code></td><td><code>' + esc(a.sandi) + '</code></td></tr>'; }).join('') + '</tbody></table></div></div>' : '');
            if (!dry) { W.API.lupakan(); App.segarkanBoot(); }
          });
        }, dry ? 'Memindai…' : 'Mengimpor…');
      };
      if (dry) go(); else UI.konfirmasi('Jalankan impor sekarang? Data baru akan ditulis ke database aplikasi ini.', { ok: 'Jalankan' }).then(function (y) { if (y) go(); });
    }
    $('#mPindai').onclick = function () { jalan(true, this); };
    $('#mJalan').onclick = function () { jalan(false, this); };
  }
  function sistem(box) {
    box.innerHTML = UI.kerangka(1);
    API.call('sistem.status', {}).then(function (r) {
      if (!r.success) { box.innerHTML = UI.galat(r.message); return; }
      var d = r.data, w = d.warm || {};
      box.innerHTML = '<div class="grid g4 stat-row mb">' + [['guru', '', 'Guru aktif', d.guruAktif], ['pengguna', 'ok', 'Siswa', d.siswa], ['ujian', 'ungu', 'Ujian', d.ujian], ['pindai', 'warn', 'Hasil scan', d.hasil]].map(function (s) { return '<div class="kartu rapat stat"><span class="st-ik ' + s[1] + '">' + ik(s[0]) + '</span><div><b>' + U.angka(s[3], 0) + '</b><span>' + s[2] + '</span></div></div>'; }).join('') + '</div>' +
        '<div class="grid g2"><section class="kartu"><div class="judul-k mb">Server & kinerja</div><dl class="kv"><dt>Versi backend</dt><dd>' + esc(d.versi) + '</dd><dt>Pemanasan terakhir</dt><dd>' + (w.at ? U.relatif(w.at) + ' (' + esc(w.lingkup) + ')' : 'belum ada') + '</dd><dt>Keep-warm</dt><dd>' + (d.keepWarm ? UI.pil('Aktif (jam sekolah)', 'ok') : UI.pil('Mati', '')) + '</dd><dt>Trigger</dt><dd>' + esc(d.trigger.join(', ') || '-') + '</dd><dt>Penyedia AI aktif</dt><dd>' + (d.aiAktif.length ? esc(d.aiAktif.join(', ')) : UI.pil('Belum ada kunci', 'warn')) + '</dd></dl>' +
        '<p class="kecil mut mt">Di konsol browser: <code>Perf.table()</code> menampilkan waktu tiap permintaan (total/server/jaringan).</p></section>' +
        '<section class="kartu"><div class="judul-k mb">Penyimpanan</div><dl class="kv"><dt>Database</dt><dd><a href="' + esc(d.spreadsheetUrl) + '" target="_blank" rel="noopener">Buka spreadsheet ' + ik('tautan', 'sm') + '</a></dd><dt>Folder Drive</dt><dd><a href="' + esc(d.driveUrl) + '" target="_blank" rel="noopener">Buka folder ' + ik('tautan', 'sm') + '</a></dd><dt>Foto</dt><dd>' + U.angka(d.foto.jumlah, 0) + ' berkas • ' + U.ukuran(d.foto.bytes) + '</dd><dt>Kelas</dt><dd>' + d.kelas + '</dd></dl>' +
        '<div class="banner warn mt">' + ik('perisai') + '<span>Jangan membagikan spreadsheet database & jangan menambah editor proyek Apps Script sembarangan — editor dapat melihat Script Properties (kunci rahasia).</span></div></section></div>';
    });
  }
})(window);
