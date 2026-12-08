/* Data Master (W-12) & Akun Guru (W-13) */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App;

  var TAB = {
    siswa: { t: 'Siswa', l: 'Siswa', ik: 'pengguna' }, kelas: { t: 'Kelas', l: 'Kelas', ik: 'sekolah' }, mapel: { t: 'Mapel', l: 'Mata Pelajaran', ik: 'buku', admin: true },
    penugasan: { t: 'Penugasan', l: 'Penugasan Guru', ik: 'guru', admin: true }, jenis: { t: 'JenisUjian', l: 'Jenis Ujian', ik: 'ujian', admin: true }
  };
  function sesudahSimpan() { W.API.lupakan(); return App.segarkanBoot(); }

  Hal.daftar('master', {
    judul: 'Data Master',
    render: function (el, arg, q) {
      var admin = W.Sesi.admin(), tab = TAB[arg] && (admin || !TAB[arg].admin) ? arg : 'siswa';
      el.innerHTML = '<div class="ph"><div><h1>Data Master</h1><p>' + (admin ? 'Kelola siswa, kelas, mata pelajaran, penugasan guru, dan jenis ujian.' : 'Daftar kelas dan siswa yang menjadi tanggung jawab Anda (hanya baca).') + '</p></div><div class="ph-aksi" id="mAksi"></div></div>' +
        '<div class="tab-bar">' + Object.keys(TAB).filter(function (k) { return admin || !TAB[k].admin; }).map(function (k) { return '<button data-tab="' + k + '" class="' + (k === tab ? 'aktif' : '') + '">' + ik(TAB[k].ik, 'sm') + TAB[k].l + '</button>'; }).join('') + '</div><div class="kartu" id="mIsi"></div>';
      el.querySelector('.tab-bar').onclick = function (e) { var b = e.target.closest('[data-tab]'); if (b) location.hash = '#/master/' + b.dataset.tab; };
      var isi = el.querySelector('#mIsi'), aksi = el.querySelector('#mAksi');
      ({ siswa: tSiswa, kelas: tKelas, mapel: tMapel, penugasan: tPenugasan, jenis: tJenis })[tab](isi, aksi, admin, q);
    }
  });

  function tombolStatus(t, r) {
    return '<div class="aksi"><button class="btn kecil ikon" data-edit="' + r.id + '" aria-label="Ubah">' + ik('edit', 'sm') + '</button>' + (r.status !== undefined ? '<button class="btn kecil" data-status="' + r.id + '">' + (r.status === 'Nonaktif' ? 'Aktifkan' : 'Nonaktifkan') + '</button>' : '') + '<button class="btn kecil ikon bahaya" data-hapus="' + r.id + '" aria-label="Hapus">' + ik('hapus', 'sm') + '</button></div>';
  }
  /** Pasang aksi baris standar (edit / status / hapus). */
  function pasangAksi(box, tabel, ambil, form) {
    box.addEventListener('click', function (e) {
      var ed = e.target.closest('[data-edit]'), st = e.target.closest('[data-status]'), hp = e.target.closest('[data-hapus]');
      if (ed) form(ambil(ed.dataset.edit));
      if (st) { var r = ambil(st.dataset.status); API.call('master.status', { tabel: tabel, id: r.id, status: r.status === 'Nonaktif' ? 'Aktif' : 'Nonaktif' }).then(function (x) { if (UI.hasil(x)) sesudahSimpan(); }); }
      if (hp) UI.konfirmasi('Hapus permanen data ini? Bila data sudah dipakai, sistem akan menolak — gunakan Nonaktifkan.', { bahaya: true, ok: 'Hapus permanen' }).then(function (y) { if (y) API.call('master.hapus', { tabel: tabel, id: hp.dataset.hapus }).then(function (x) { if (UI.hasil(x)) sesudahSimpan(); }); });
    });
  }
  function formModal(judul, isi, simpan) {
    var m = UI.modal({ judul: judul, isi: '<form class="form-g" onsubmit="return false">' + isi + '</form><div class="salah mt-s" id="fmGalat"></div>', kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="fmSimpan">Simpan</button>' });
    m.$('#fmSimpan').onclick = function () { var b = this; UI.sibuk(b, function () { return simpan(m).then(function (r) { if (r && r.success) { UI.toast(r.message || 'Tersimpan.'); m.tutup(); sesudahSimpan(); } else if (r) m.$('#fmGalat').textContent = r.message; }); }); };
    return m;
  }

  /* -------------------------------- Siswa -------------------------------- */
  function tSiswa(box, aksi, admin, q) {
    var f = { q: '', kelas: q.kelas || '', status: 'Aktif' };
    if (admin) aksi.innerHTML = '<button class="btn" id="sTpl">' + ik('unduh', 'sm') + 'Template CSV</button><label class="btn">' + ik('unggah', 'sm') + 'Impor CSV<input type="file" accept=".csv,text/csv" id="sCsv" hidden></label><button class="btn utama" id="sTambah">' + ik('tambah', 'sm') + 'Tambah Siswa</button>';
    box.innerHTML = '<div class="filter"><div class="inp-ik">' + ik('cari', 'sm') + '<input class="inp" id="sQ" placeholder="Cari nama, NIS, atau NISN…"></div><select class="sel" id="sKelas">' + UI.opsi(App.D.kelas, f.kelas, function (k) { return k.nama_kelas; }, 'Semua kelas') + '</select><select class="sel" id="sSt"><option>Aktif</option><option>Nonaktif</option><option value="">Semua status</option></select></div><div id="sTabel"></div>';
    var tbl = UI.Tabel({ per: 25, urutAwal: 'nama_lengkap', arahAwal: 1, kosong: UI.kosong('pengguna', 'Belum ada siswa', admin ? 'Tambah manual atau impor dari CSV / spreadsheet.' : 'Hubungi Admin untuk menambahkan siswa.'),
      kolom: [{ k: 'nama_lengkap', l: 'Nama', urut: true, utama: true, f: function (s) { return '<b>' + esc(s.nama_lengkap) + '</b>' + (s.jk ? ' <span class="mut">(' + s.jk + ')</span>' : ''); } }, { k: 'nis', l: 'NIS', urut: true, f: function (s) { return '<span class="num">' + esc(s.nis || '-') + '</span>'; } }, { k: 'nisn', l: 'NISN', urut: true, f: function (s) { return '<span class="num">' + esc(s.nisn || '-') + '</span>'; } },
        { k: 'id_kelas', l: 'Kelas', f: function (s) { return UI.pil(App.namaKelas(s.id_kelas), 'info'); } }, { k: 'status', l: 'Status', f: function (s) { return UI.pilStatus(s.status); } }].concat(admin ? [{ k: 'a', l: 'Aksi', f: function (s) { return tombolStatus('Siswa', s); } }] : []) }).render(box.querySelector('#sTabel'));
    function saring() { var qq = U.norm(f.q); tbl.set(App.siswa.filter(function (s) { return (!qq || U.norm(s.nama_lengkap).indexOf(qq) > -1 || s.nis.indexOf(qq) > -1 || s.nisn.indexOf(qq) > -1) && (!f.kelas || s.id_kelas === f.kelas) && (!f.status || s.status === f.status); })); }
    box.querySelector('#sQ').oninput = U.debounce(function () { f.q = this.value; saring(); }, 120);
    box.querySelector('#sKelas').onchange = function () { f.kelas = this.value; saring(); };
    box.querySelector('#sSt').onchange = function () { f.status = this.value; saring(); };
    saring();
    if (!admin) return;
    function form(s) {
      s = s || { id: '', nama_lengkap: '', nis: '', nisn: '', id_kelas: f.kelas, jk: '' };
      formModal(s.id ? 'Ubah Siswa' : 'Tambah Siswa', '<div class="fld penuh"><label>Nama lengkap <span class="wajib">*</span></label><input class="inp" id="xNama" value="' + esc(s.nama_lengkap) + '"></div><div class="fld"><label>NIS</label><input class="inp" id="xNis" inputmode="numeric" value="' + esc(s.nis) + '"></div><div class="fld"><label>NISN</label><input class="inp" id="xNisn" inputmode="numeric" value="' + esc(s.nisn) + '"><span class="bantu">Salah satu NIS/NISN wajib — dipakai mencocokkan LJK.</span></div>' +
        '<div class="fld"><label>Kelas <span class="wajib">*</span></label><select class="sel" id="xKelas">' + UI.opsi(App.D.kelas, s.id_kelas, function (k) { return k.nama_kelas; }, 'Pilih kelas') + '</select></div><div class="fld"><label>Jenis kelamin</label><select class="sel" id="xJk"><option value="">—</option><option' + (s.jk === 'L' ? ' selected' : '') + ' value="L">Laki-laki</option><option' + (s.jk === 'P' ? ' selected' : '') + ' value="P">Perempuan</option></select></div>',
        function (m) { return API.call('master.simpan', { tabel: 'Siswa', data: { id: s.id, nama_lengkap: m.$('#xNama').value, nis: m.$('#xNis').value, nisn: m.$('#xNisn').value, id_kelas: m.$('#xKelas').value, jk: m.$('#xJk').value } }); });
    }
    pasangAksi(box, 'Siswa', function (id) { return App.idx.siswa[id]; }, form);
    document.getElementById('sTambah').onclick = function () { form(); };
    document.getElementById('sTpl').onclick = function () { UI.unduh('﻿nama_lengkap,nis,nisn,kelas,jk\nAhmad Fauzi Rahman,24001,0084120011,X-A,L\nSiti Nurhaliza,24002,0084120012,X-A,P\n', 'template-impor-siswa.csv', 'text/csv'); };
    document.getElementById('sCsv').onchange = function () {
      var file = this.files[0]; this.value = ''; if (!file) return;
      file.text().then(function (teks) {
        var rows = csv(teks);
        if (rows.length < 2) return UI.toast('CSV kosong atau tidak valid.', 'bad');
        var h = rows[0].map(function (x) { return x.trim(); }), data = rows.slice(1).filter(function (r) { return r.join('').trim(); }).map(function (r) { var o = {}; h.forEach(function (k, i) { o[k] = (r[i] || '').trim(); }); return o; });
        imporSiswa(data);
      });
    };
  }
  /** Pengurai CSV sederhana (koma/titik koma, tanda kutip). */
  function csv(teks) {
    teks = teks.replace(/^﻿/, ''); var pemisah = (teks.split('\n')[0].match(/;/g) || []).length > (teks.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    var out = [], baris = [], sel = '', kutip = false;
    for (var i = 0; i < teks.length; i++) {
      var c = teks[i];
      if (kutip) { if (c === '"' && teks[i + 1] === '"') { sel += '"'; i++; } else if (c === '"') kutip = false; else sel += c; }
      else if (c === '"') kutip = true; else if (c === pemisah) { baris.push(sel); sel = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && teks[i + 1] === '\n') i++; baris.push(sel); out.push(baris); baris = []; sel = ''; } else sel += c;
    }
    if (sel || baris.length) { baris.push(sel); out.push(baris); }
    return out;
  }
  function imporSiswa(data) {
    API.call('master.impor', { rows: data, dryRun: true }).then(function (r) {
      if (!r.success) return UI.toast(r.message, 'bad');
      var l = r.data, ks = l.Kelas || { ditambah: 0 }, ss = l.Siswa || { ditambah: 0, diperbarui: 0, dilewati: 0 };
      var m = UI.modal({ judul: 'Pratinjau impor siswa', isi: '<p class="sub" style="margin-top:0">' + data.length + ' baris dibaca. Belum ada yang disimpan.</p><div class="grid g3"><div class="kartu rapat stat"><div><b>' + ss.ditambah + '</b><span>Siswa baru</span></div></div><div class="kartu rapat stat"><div><b>' + ss.dilewati + '</b><span>Sudah ada (dilewati)</span></div></div><div class="kartu rapat stat"><div><b>' + ks.ditambah + '</b><span>Kelas baru</span></div></div></div>' +
        (l.peringatan && l.peringatan.length ? '<div class="banner warn mt">' + ik('peringatan') + '<div>' + l.peringatan.map(esc).join('<br>') + '</div></div>' : '') + '<label class="cek mt"><input type="checkbox" id="imTimpa"> Perbarui data siswa yang sudah ada (nama, kelas, NIS)</label>',
        kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="imGo">Jalankan impor</button>' });
      m.$('#imGo').onclick = function () { var b = this; UI.sibuk(b, function () { return API.call('master.impor', { rows: data, dryRun: false, timpa: m.$('#imTimpa').checked }).then(function (x) { if (UI.hasil(x)) { m.tutup(); sesudahSimpan(); } }); }); };
    });
  }

  /* -------------------------------- Kelas -------------------------------- */
  function tKelas(box, aksi, admin) {
    if (admin) aksi.innerHTML = '<button class="btn utama" id="kTambah">' + ik('tambah', 'sm') + 'Tambah Kelas</button>';
    box.innerHTML = '<div id="kTabel"></div>';
    UI.Tabel({ per: 30, data: App.D.kelas, urutAwal: 'nama_kelas', arahAwal: 1, kosong: UI.kosong('sekolah', 'Belum ada kelas', ''),
      kolom: [{ k: 'nama_kelas', l: 'Kelas', urut: true, utama: true, f: function (k) { return '<b>' + esc(k.nama_kelas) + '</b>'; } }, { k: 'tingkat', l: 'Tingkat' }, { k: 'tahun_ajaran', l: 'Tahun Ajaran' },
        { k: 'n', l: 'Siswa', num: true, f: function (k) { return '<a href="#/master/siswa?kelas=' + k.id + '">' + App.siswaKelas(k.id).length + '</a>'; } }, { k: 'status', l: 'Status', f: function (k) { return UI.pilStatus(k.status); } }].concat(admin ? [{ k: 'a', l: 'Aksi', f: function (k) { return tombolStatus('Kelas', k); } }] : []) }).render(box.querySelector('#kTabel'));
    if (!admin) return;
    function form(k) {
      k = k || { id: '', nama_kelas: '', tingkat: '', tahun_ajaran: App.set('tahun_ajaran') };
      formModal(k.id ? 'Ubah Kelas' : 'Tambah Kelas', '<div class="fld"><label>Nama kelas <span class="wajib">*</span></label><input class="inp" id="xN" value="' + esc(k.nama_kelas) + '" placeholder="XI-IPA 1"></div><div class="fld"><label>Tingkat</label><input class="inp" id="xT" value="' + esc(k.tingkat) + '" placeholder="XI"></div><div class="fld penuh"><label>Tahun ajaran</label><input class="inp" id="xTa" value="' + esc(k.tahun_ajaran) + '"></div>',
        function (m) { return API.call('master.simpan', { tabel: 'Kelas', data: { id: k.id, nama_kelas: m.$('#xN').value, tingkat: m.$('#xT').value, tahun_ajaran: m.$('#xTa').value } }); });
    }
    pasangAksi(box, 'Kelas', function (id) { return App.idx.kelas[id]; }, form);
    document.getElementById('kTambah').onclick = function () { form(); };
  }
  /* --------------------------------- Mapel --------------------------------- */
  function tMapel(box, aksi) {
    aksi.innerHTML = '<button class="btn utama" id="pTambah">' + ik('tambah', 'sm') + 'Tambah Mapel</button>';
    box.innerHTML = '<div id="pTabel"></div>';
    UI.Tabel({ per: 30, data: App.D.mapel, urutAwal: 'nama_mapel', arahAwal: 1, kosong: UI.kosong('buku', 'Belum ada mata pelajaran', ''),
      kolom: [{ k: 'nama_mapel', l: 'Mata Pelajaran', urut: true, utama: true, f: function (m) { return '<b>' + esc(m.nama_mapel) + '</b>'; } }, { k: 'kode', l: 'Kode' }, { k: 'status', l: 'Status', f: function (m) { return UI.pilStatus(m.status); } }, { k: 'a', l: 'Aksi', f: function (m) { return tombolStatus('Mapel', m); } }] }).render(box.querySelector('#pTabel'));
    function form(m0) {
      m0 = m0 || { id: '', nama_mapel: '', kode: '' };
      formModal(m0.id ? 'Ubah Mapel' : 'Tambah Mapel', '<div class="fld"><label>Nama mata pelajaran <span class="wajib">*</span></label><input class="inp" id="xN" value="' + esc(m0.nama_mapel) + '"></div><div class="fld"><label>Kode</label><input class="inp" id="xK" value="' + esc(m0.kode) + '" maxlength="10"></div>',
        function (m) { return API.call('master.simpan', { tabel: 'Mapel', data: { id: m0.id, nama_mapel: m.$('#xN').value, kode: m.$('#xK').value } }); });
    }
    pasangAksi(box, 'Mapel', function (id) { return App.idx.mapel[id]; }, form);
    document.getElementById('pTambah').onclick = function () { form(); };
  }
  /* ------------------------------ Penugasan ------------------------------ */
  function tPenugasan(box, aksi) {
    aksi.innerHTML = '<button class="btn utama" id="gTambah">' + ik('tambah', 'sm') + 'Tambah Penugasan</button>';
    box.innerHTML = '<div class="banner info mb">' + ik('info') + '<span>Penugasan menentukan kelas & siswa yang terlihat oleh guru. Guru tanpa penugasan melihat semua kelas.</span></div><div id="gTabel"></div>';
    UI.Tabel({ per: 30, data: App.D.penugasan, kosong: UI.kosong('guru', 'Belum ada penugasan', ''),
      kolom: [{ k: 'id_guru', l: 'Guru', utama: true, f: function (p) { return '<b>' + esc(App.namaGuru(p.id_guru)) + '</b>'; } }, { k: 'id_mapel', l: 'Mata Pelajaran', f: function (p) { return esc(App.namaMapel(p.id_mapel)); } }, { k: 'id_kelas', l: 'Kelas', f: function (p) { return UI.pil(App.namaKelas(p.id_kelas), 'info'); } }, { k: 'tahun_ajaran', l: 'Tahun Ajaran' },
        { k: 'a', l: 'Aksi', f: function (p) { return '<div class="aksi"><button class="btn kecil ikon bahaya" data-hapus="' + p.id + '" aria-label="Hapus">' + ik('hapus', 'sm') + '</button></div>'; } }] }).render(box.querySelector('#gTabel'));
    pasangAksi(box, 'Penugasan', function () { return null; }, function () { });
    document.getElementById('gTambah').onclick = function () {
      formModal('Tambah Penugasan', '<div class="fld penuh"><label>Guru</label><select class="sel" id="xG">' + UI.opsi(App.D.guru.filter(function (g) { return g.status === 'Aktif'; }), '', function (g) { return g.nama + ' (' + g.username + ')'; }, 'Pilih guru') + '</select></div><div class="fld"><label>Mata pelajaran</label><select class="sel" id="xM">' + UI.opsi(App.D.mapel, '', function (m) { return m.nama_mapel; }, 'Pilih mapel') + '</select></div><div class="fld"><label>Kelas</label><select class="sel" id="xK">' + UI.opsi(App.D.kelas, '', function (k) { return k.nama_kelas; }, 'Pilih kelas') + '</select></div>',
        function (m) { return API.call('master.simpan', { tabel: 'Penugasan', data: { id_guru: m.$('#xG').value, id_mapel: m.$('#xM').value, id_kelas: m.$('#xK').value } }); });
    };
  }
  /* ------------------------------ Jenis ujian ------------------------------ */
  function tJenis(box, aksi) {
    aksi.innerHTML = '<button class="btn utama" id="jTambah">' + ik('tambah', 'sm') + 'Tambah Jenis</button>';
    box.innerHTML = '<div id="jTabel"></div>';
    UI.Tabel({ per: 30, data: App.D.jenis, kolom: [{ k: 'nama', l: 'Jenis Ujian', utama: true, f: function (j) { return '<b>' + esc(j.nama) + '</b>'; } }, { k: 'status', l: 'Status', f: function (j) { return UI.pilStatus(j.status); } }, { k: 'a', l: 'Aksi', f: function (j) { return tombolStatus('JenisUjian', j); } }] }).render(box.querySelector('#jTabel'));
    function form(j) { j = j || { id: '', nama: '' }; formModal(j.id ? 'Ubah Jenis Ujian' : 'Tambah Jenis Ujian', '<div class="fld penuh"><label>Nama</label><input class="inp" id="xN" value="' + esc(j.nama) + '" placeholder="Penilaian Harian"></div>', function (m) { return API.call('master.simpan', { tabel: 'JenisUjian', data: { id: j.id, nama: m.$('#xN').value } }); }); }
    pasangAksi(box, 'JenisUjian', function (id) { return App.idx.jenis[id]; }, form);
    document.getElementById('jTambah').onclick = function () { form(); };
  }

  /* =============================== AKUN GURU =============================== */
  function tampilSandi(judul, user, sandi) {
    UI.modal({ judul: judul, isi: '<p class="sub" style="margin-top:0">Berikan data ini kepada <b>' + esc(user) + '</b>. Sandi hanya ditampilkan <b>sekali</b> dan wajib diganti saat masuk pertama.</p><div class="kv mb"><dt>Username</dt><dd>' + esc(user) + '</dd></div><div class="sandi-box">' + esc(sandi) + '</div>',
      kaki: '<button class="btn" id="sdSalin">' + ik('salin', 'sm') + 'Salin</button><button class="btn utama" data-tutup>Selesai</button>' }).$('#sdSalin').onclick = function () { UI.salin('Username: ' + user + '\nSandi sementara: ' + sandi + '\nAlamat: ' + location.origin + location.pathname); };
  }
  Hal.daftar('guru', {
    judul: 'Akun Guru', admin: true,
    render: function (el) {
      var f = { q: '', status: '', peran: '' };
      el.innerHTML = '<div class="ph"><div><h1>Akun Guru</h1><p>Buat dan kelola akun guru & admin. Guru tidak bisa mendaftar sendiri.</p></div><div class="ph-aksi"><button class="btn utama" id="aTambah">' + ik('tambah', 'sm') + 'Tambah Guru</button></div></div>' +
        '<div class="grid g4 stat-row mb" id="aStat"></div><div class="kartu"><div class="filter"><div class="inp-ik">' + ik('cari', 'sm') + '<input class="inp" id="aQ" placeholder="Cari nama, username, NIP…"></div><select class="sel" id="aSt"><option value="">Semua status</option><option>Aktif</option><option>Nonaktif</option></select><select class="sel" id="aPr"><option value="">Semua peran</option><option value="GURU">Guru</option><option value="ADMIN">Admin</option></select></div><div id="aTabel"></div></div>';
      var $ = function (x) { return el.querySelector(x); };
      function mapelGuru(id) { var m = {}; App.D.penugasan.filter(function (p) { return p.id_guru === id; }).forEach(function (p) { m[App.namaMapel(p.id_mapel)] = 1; }); return Object.keys(m); }
      var tbl = UI.Tabel({ per: 20, urutAwal: 'nama', arahAwal: 1,
        kolom: [{ k: 'nama', l: 'Nama', urut: true, utama: true, f: function (g) { return '<div class="baris" style="flex-wrap:nowrap"><span class="avatar" style="width:34px;height:34px;font-size:12px">' + esc(U.inisial(g.nama)) + '</span><div class="sel-nama"><b>' + esc(g.nama) + '</b><small>' + (g.nip ? 'NIP ' + esc(g.nip) : '–') + '</small></div></div>'; } },
          { k: 'username', l: 'Username', f: function (g) { return '<code>' + esc(g.username) + '</code>'; } }, { k: 'peran', l: 'Peran', f: function (g) { return UI.pil(g.peran === 'ADMIN' ? 'Admin' : 'Guru', g.peran === 'ADMIN' ? 'ungu' : 'info'); } },
          { k: 'mp', l: 'Mapel Diampu', f: function (g) { var m = mapelGuru(g.id); return m.length ? esc(m.join(', ')) : '<span class="mut">–</span>'; } },
          { k: 'status', l: 'Status', f: function (g) { return UI.pilStatus(g.status) + (g.harus_ganti === 'Y' ? ' ' + UI.pil('Sandi sementara', 'warn') : ''); } },
          { k: 'login_terakhir', l: 'Login Terakhir', urut: true, f: function (g) { return g.login_terakhir ? U.relatif(g.login_terakhir) : '<span class="mut">belum pernah</span>'; } },
          { k: 'a', l: 'Aksi', f: function (g) { return '<div class="aksi"><button class="btn kecil ikon" data-edit="' + g.id + '" aria-label="Ubah">' + ik('edit', 'sm') + '</button><button class="btn kecil" data-reset="' + g.id + '">Reset Sandi</button><button class="btn kecil ' + (g.status === 'Aktif' ? 'bahaya' : '') + '" data-st="' + g.id + '">' + (g.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan') + '</button></div>'; } }] }).render($('#aTabel'));
      function saring() {
        var qq = U.norm(f.q);
        tbl.set(App.D.guru.filter(function (g) { return (!qq || U.norm(g.nama + ' ' + g.username + ' ' + g.nip).indexOf(qq) > -1) && (!f.status || g.status === f.status) && (!f.peran || g.peran === f.peran); }));
        var gr = App.D.guru;
        $('#aStat').innerHTML = [['guru', '', 'Total Akun', gr.length], ['ok', 'ok', 'Guru Aktif', gr.filter(function (g) { return g.peran === 'GURU' && g.status === 'Aktif'; }).length], ['perisai', 'ungu', 'Admin', gr.filter(function (g) { return g.peran === 'ADMIN'; }).length], ['kunci', 'bad', 'Nonaktif', gr.filter(function (g) { return g.status !== 'Aktif'; }).length]].map(function (s) {
          return '<div class="kartu rapat stat"><span class="st-ik ' + s[1] + '">' + ik(s[0]) + '</span><div><b>' + s[3] + '</b><span>' + s[2] + '</span></div></div>';
        }).join('');
      }
      $('#aQ').oninput = U.debounce(function () { f.q = this.value; saring(); }, 120); $('#aSt').onchange = function () { f.status = this.value; saring(); }; $('#aPr').onchange = function () { f.peran = this.value; saring(); };
      function form(g) {
        g = g || { id: '', nama: '', username: '', nip: '', email: '', peran: 'GURU' };
        var tugas = App.D.penugasan.filter(function (p) { return p.id_guru === g.id && p.tahun_ajaran === App.set('tahun_ajaran'); }).map(function (p) { return { id_mapel: p.id_mapel, id_kelas: p.id_kelas }; });
        var m = UI.modal({ judul: g.id ? 'Ubah Akun' : 'Tambah Guru', lebar: true, isi: '<div class="form-g"><div class="fld"><label>Nama lengkap & gelar <span class="wajib">*</span></label><input class="inp" id="gN" value="' + esc(g.nama) + '"></div><div class="fld"><label>Username <span class="wajib">*</span></label><input class="inp" id="gU" value="' + esc(g.username) + '" autocapitalize="none" placeholder="budi.santoso"></div>' +
          '<div class="fld"><label>NIP</label><input class="inp" id="gNip" value="' + esc(g.nip) + '"></div><div class="fld"><label>Email</label><input class="inp" id="gE" type="email" value="' + esc(g.email) + '"></div><div class="fld"><label>Peran</label><select class="sel" id="gP"><option value="GURU">Guru</option><option value="ADMIN"' + (g.peran === 'ADMIN' ? ' selected' : '') + '>Admin</option></select></div>' +
          (g.id ? '' : '<div class="fld"><label>Sandi sementara</label><input class="inp" id="gS" placeholder="Kosongkan = dibuat otomatis"></div>') + '</div>' +
          '<div class="judul-k mt mb">Penugasan ' + esc(App.set('tahun_ajaran')) + '</div><div id="gTugas" class="grid" style="gap:8px"></div><button class="btn kecil mt-s" id="gTambahT">' + ik('tambah', 'sm') + 'Tambah mapel & kelas</button><div class="salah mt-s" id="gGalat"></div>',
          kaki: '<button class="btn" data-tutup>Batal</button><button class="btn utama" id="gSimpan">Simpan</button>' });
        function gambarT() {
          m.$('#gTugas').innerHTML = tugas.length ? tugas.map(function (t, i) { return '<div class="baris" style="flex-wrap:nowrap"><select class="sel" data-tm="' + i + '">' + UI.opsi(App.D.mapel, t.id_mapel, function (x) { return x.nama_mapel; }, 'Mapel') + '</select><select class="sel" data-tk="' + i + '">' + UI.opsi(App.D.kelas, t.id_kelas, function (x) { return x.nama_kelas; }, 'Kelas') + '</select><button class="btn ikon hantu" data-th="' + i + '" aria-label="Hapus">' + ik('tutup', 'sm') + '</button></div>'; }).join('') : '<span class="sub">Belum ada penugasan (guru akan melihat semua kelas).</span>';
        }
        m.$('#gTugas').addEventListener('change', function (e) { var a = e.target.dataset; if (a.tm) tugas[+a.tm].id_mapel = e.target.value; if (a.tk) tugas[+a.tk].id_kelas = e.target.value; });
        m.$('#gTugas').addEventListener('click', function (e) { var b = e.target.closest('[data-th]'); if (b) { tugas.splice(+b.dataset.th, 1); gambarT(); } });
        m.$('#gTambahT').onclick = function () { tugas.push({ id_mapel: '', id_kelas: '' }); gambarT(); };
        m.$('#gSimpan').onclick = function () {
          var b = this;
          UI.sibuk(b, function () {
            return API.call('guru.simpan', { id: g.id, nama: m.$('#gN').value, username: m.$('#gU').value, nip: m.$('#gNip').value, email: m.$('#gE').value, peran: m.$('#gP').value, sandi: m.$('#gS') ? m.$('#gS').value : '', penugasan: tugas.filter(function (t) { return t.id_mapel && t.id_kelas; }) }).then(function (r) {
              if (!r.success) { m.$('#gGalat').textContent = r.message; return; }
              m.tutup(); UI.toast(r.message); sesudahSimpan().then(saring);
              if (r.data.sandiSementara) tampilSandi('Akun dibuat', r.data.akun.username, r.data.sandiSementara);
            });
          });
        };
        gambarT();
      }
      $('#aTambah').onclick = function () { form(); };
      $('#aTabel').addEventListener('click', function (e) {
        var ed = e.target.closest('[data-edit]'), rs = e.target.closest('[data-reset]'), st = e.target.closest('[data-st]');
        if (ed) form(App.idx.guru[ed.dataset.edit]);
        if (rs) { var g = App.idx.guru[rs.dataset.reset]; UI.konfirmasi('Reset sandi <b>' + esc(g.nama) + '</b>? Semua sesi aktifnya akan diakhiri.', { ok: 'Reset sandi' }).then(function (y) { if (y) API.call('guru.resetSandi', { id: g.id }).then(function (r) { if (UI.hasil(r)) { tampilSandi('Sandi direset', r.data.username, r.data.sandiSementara); sesudahSimpan().then(saring); } }); }); }
        if (st) { var x = App.idx.guru[st.dataset.st]; API.call('guru.status', { id: x.id, status: x.status === 'Aktif' ? 'Nonaktif' : 'Aktif' }).then(function (r) { if (UI.hasil(r)) sesudahSimpan().then(saring); }); }
      });
      saring();
    }
  });
})(window);
