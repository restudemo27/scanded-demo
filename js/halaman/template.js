/* Template Lembar Jawaban (W-05) */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App, OMR = W.OMR;
  Hal.daftar('template', {
    judul: 'Template LJK',
    render: function (el) {
      var s = { id: '', nama: '', jumlah_soal: 40, jumlah_opsi: 5, pakai_nis: 'Y', digit_nis: 10, kolom_jawaban: 0 };
      el.innerHTML = '<div class="ph"><div><h1>Template Lembar Jawaban (LJK)</h1><p>Atur format lembar jawaban dengan 4 penanda sudut yang dibaca kamera, lalu cetak atau unduh PDF A4 siap pakai.</p></div>' +
        '<div class="ph-aksi"><button class="btn" id="tCetak">' + ik('cetak', 'sm') + 'Cetak Lembar</button><button class="btn utama" id="tPdf">' + ik('unduh', 'sm') + 'Unduh PDF Siap Cetak (A4)</button></div></div>' +
        '<div class="grid g-4-8"><div class="grid" style="gap:20px;align-content:start"><section class="kartu"><div class="baris antara mb"><div class="judul-k">Konfigurasi Lembar Jawaban</div><span class="pil" id="tId">BARU</span></div><div class="grid" style="gap:16px">' +
        '<div class="fld"><label for="tNama">Nama Template <span class="wajib">*</span></label><input class="inp" id="tNama" placeholder="Contoh: LJK PTS 50 Soal" maxlength="80"></div>' +
        '<div class="fld"><label>Jumlah Soal</label><div class="chip-pil" id="tJml">' + [20, 25, 30, 40, 50, 60, 100].map(function (n) { return '<button type="button" data-v="' + n + '">' + n + '</button>'; }).join('') + '</div><input class="inp" id="tJmlInp" type="number" min="1" max="120" value="40" aria-label="Jumlah soal kustom"></div>' +
        '<div class="fld"><label>Pilihan Opsi</label><div class="seg" id="tOpsi"><button type="button" data-v="4">A–D (4 pilihan)</button><button type="button" data-v="5" class="aktif">A–E (5 pilihan)</button></div></div>' +
        '<div class="fld"><label for="tKol">Format kolom jawaban</label><select class="sel" id="tKol"><option value="0">Otomatis (25 soal per kolom)</option><option value="1">1 kolom</option><option value="2">2 kolom</option><option value="3">3 kolom</option><option value="4">4 kolom</option><option value="5">5 kolom (A–D)</option></select></div>' +
        '<div class="fld"><label class="cek"><span class="saklar"><input type="checkbox" id="tNis" checked><span></span></span> Sertakan kolom NIS/NISN</label><div class="baris" id="tDigitWrap"><span class="sub">Jumlah digit</span><input class="inp" id="tDigit" type="number" min="4" max="12" value="10" style="width:90px"><span class="bantu">10 = NISN</span></div></div>' +
        '<div class="baris"><button class="btn" id="tBaru">' + ik('tambah', 'sm') + 'Baru</button><span class="kosong-ruang"></span><button class="btn utama" id="tSimpan">' + ik('centang', 'sm') + 'Simpan Template</button></div></div></section>' +
        '<section class="kartu"><div class="judul-k mb">Template tersimpan</div><div id="tDaftar" class="grid" style="gap:10px"></div></section></div>' +
        '<section class="kartu"><div class="baris antara mb"><div><div class="judul-k">Pratinjau A4</div><div class="sub" id="tInfo"></div></div>' + UI.pil('4 penanda sudut + 2 balok arah', 'info', 'target') + '</div><div class="lj-prev" id="tPrev" style="max-width:640px;margin:0 auto"></div></section></div>';
      var $ = function (q) { return el.querySelector(q); };
      function cfg() { return { jumlahSoal: s.jumlah_soal, jumlahOpsi: s.jumlah_opsi, pakaiNis: s.pakai_nis === 'Y', digitNis: s.digit_nis, kolom: s.kolom_jawaban }; }
      function gambar() {
        $('#tJmlInp').value = s.jumlah_soal; $('#tNama').value = s.nama; $('#tKol').value = String(s.kolom_jawaban || 0); $('#tNis').checked = s.pakai_nis === 'Y'; $('#tDigit').value = s.digit_nis; $('#tDigitWrap').hidden = s.pakai_nis !== 'Y';
        $('#tId').textContent = s.id || 'BARU';
        $('#tJml').querySelectorAll('button').forEach(function (b) { b.classList.toggle('aktif', +b.dataset.v === s.jumlah_soal); });
        $('#tOpsi').querySelectorAll('button').forEach(function (b) { b.classList.toggle('aktif', +b.dataset.v === s.jumlah_opsi); });
        var L = OMR.layout(cfg());
        $('#tInfo').textContent = L.n + ' soal • ' + L.kolom + ' kolom × ' + L.baris + ' baris • ' + (L.pakaiNis ? 'NIS ' + L.digitNis + ' digit' : 'tanpa NIS');
        $('#tPrev').innerHTML = OMR.svgLjk(cfg(), { sekolah: App.set('sekolah_nama'), judul: s.nama || 'Template LJK' });
        daftar();
      }
      function daftar() {
        var milik = App.D.template;
        $('#tDaftar').innerHTML = milik.length ? milik.map(function (t) {
          return '<div class="baris" style="padding:10px 12px;border:1px solid var(--line);border-radius:12px;' + (t.id === s.id ? 'border-color:var(--primary);background:var(--primary-soft)' : '') + '"><div class="isi sel-nama"><b>' + esc(t.nama) + '</b><small>' + t.jumlah_soal + ' soal • ' + (Number(t.jumlah_opsi) === 4 ? 'A–D' : 'A–E') + ' • ' + (t.pakai_nis === 'Y' ? 'NIS' : 'tanpa NIS') + '</small></div><button class="btn kecil" data-pakai="' + t.id + '">Pakai</button>' +
            (W.Sesi.admin() || t.dibuat_oleh === W.Sesi.me.id ? '<button class="btn kecil ikon bahaya" data-hapus="' + t.id + '" aria-label="Hapus">' + ik('hapus', 'sm') + '</button>' : '') + '</div>';
        }).join('') : UI.kosong('template', 'Belum ada template', '');
      }
      $('#tJml').onclick = function (e) { var b = e.target.closest('[data-v]'); if (b) { s.jumlah_soal = +b.dataset.v; gambar(); } };
      $('#tJmlInp').oninput = U.debounce(function () { s.jumlah_soal = Math.min(120, Math.max(1, Number(this.value) || 1)); gambar(); }, 250);
      $('#tOpsi').onclick = function (e) { var b = e.target.closest('[data-v]'); if (b) { s.jumlah_opsi = +b.dataset.v; gambar(); } };
      $('#tKol').onchange = function () { s.kolom_jawaban = +this.value; gambar(); };
      $('#tNis').onchange = function () { s.pakai_nis = this.checked ? 'Y' : 'N'; gambar(); };
      $('#tDigit').oninput = U.debounce(function () { s.digit_nis = Math.min(12, Math.max(4, Number(this.value) || 10)); gambar(); }, 300);
      $('#tNama').oninput = U.debounce(function () { s.nama = this.value; $('#tPrev').innerHTML = OMR.svgLjk(cfg(), { sekolah: App.set('sekolah_nama'), judul: s.nama || 'Template LJK' }); }, 300);
      $('#tBaru').onclick = function () { s = { id: '', nama: '', jumlah_soal: 40, jumlah_opsi: 5, pakai_nis: 'Y', digit_nis: 10, kolom_jawaban: 0 }; gambar(); };
      $('#tDaftar').onclick = function (e) {
        var p = e.target.closest('[data-pakai]'), h = e.target.closest('[data-hapus]');
        if (p) { var t = App.idx.template[p.dataset.pakai]; s = { id: t.id, nama: t.nama, jumlah_soal: +t.jumlah_soal, jumlah_opsi: +t.jumlah_opsi, pakai_nis: t.pakai_nis, digit_nis: +t.digit_nis || 10, kolom_jawaban: +t.kolom_jawaban || 0 }; gambar(); }
        if (h) UI.konfirmasi('Hapus template ini?', { bahaya: true, ok: 'Hapus' }).then(function (y) { if (y) API.call('template.hapus', { id: h.dataset.hapus }).then(function (r) { if (UI.hasil(r)) App.segarkanBoot(); }); });
      };
      $('#tSimpan').onclick = function () {
        s.nama = $('#tNama').value.trim();
        if (s.nama.length < 3) { UI.toast('Isi nama template.', 'warn'); $('#tNama').focus(); return; }
        UI.sibuk(this, function () { return API.call('template.simpan', s).then(function (r) { if (UI.hasil(r)) { s.id = r.data.id; App.muatBoot(true).then(gambar); } }); });
      };
      function cetak() { W.LJK.dialog({ nama: s.nama || 'Template LJK', jumlah_soal: s.jumlah_soal, jumlah_opsi: s.jumlah_opsi, pakai_nis: s.pakai_nis, digit_nis: s.digit_nis, kolom_jawaban: s.kolom_jawaban }); }
      $('#tCetak').onclick = cetak; $('#tPdf').onclick = cetak;
      gambar();
    }
  });
})(window);
