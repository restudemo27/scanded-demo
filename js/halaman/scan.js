/* Scan Kamera (W-06 / M-03) dan Hasil Deteksi & Koreksi Manual (W-07 / M-04) */
(function (W) {
  'use strict';
  var U = W.U, UI = W.UI, ik = UI.ik, esc = U.esc, App = W.App, OMR = W.OMR;

  /* =============================== Bersama =============================== */
  var Scan = {
    state: null,
    bobot: function (u) { return u.bobot ? String(u.bobot).split(',').map(Number) : null; },
    skor: function (u, jaw) { return OMR.nilai(jaw, u.kunci, Scan.bobot(u)); },
    /** Proses gambar (canvas) dengan OMR lokal → objek state siap ditinjau, atau {gagal}. */
    proses: function (canvas, u, sumber, sensitivitas) {
      var ctx = canvas.getContext('2d', { willReadFrequently: true }), id = ctx.getImageData(0, 0, canvas.width, canvas.height);
      var cfg = App.cfgUjian(u);
      var r = OMR.proses({ data: id.data, width: id.width, height: id.height, channels: 4 }, cfg);
      if (!r.ok) return { gagal: true, pesan: r.pesan, kode: r.kode };
      var w = OMR.luruskan({ data: id.data, width: id.width, height: id.height, channels: 4 }, r.H, 4);
      var cv = document.createElement('canvas'); cv.width = w.width; cv.height = w.height;
      cv.getContext('2d').putImageData(new ImageData(w.data, w.width, w.height), 0, 0);
      var s = r.nis ? App.cocokNis(u.id_kelas, r.nis) : null;
      return { ujian: u, sumber: sumber, jawabanDeteksi: r.jawaban, jawaban: r.jawaban, detail: r.detail, ragu: r.ragu, nis: r.nis, idSiswa: s ? s.id : '', cocok: s ? 'NIS' : '',
        keyakinan: r.keyakinan, lembar: cv, layout: r.layout, ms: r.ms, rotasi: r.rotasi };
    },
    /** State dari hasil AI. */
    dariAi: function (d, u, canvas, sumber) {
      var detail = d.jawaban.split('').map(function (c, i) { var rg = d.ragu.indexOf(i + 1) > -1; return { no: i + 1, pilih: c, status: c === '*' ? 'ganda' : rg ? 'ragu' : c === '-' ? 'kosong' : 'ok' }; });
      return { ujian: u, sumber: 'AI', sumberAsal: sumber, jawabanDeteksi: d.jawaban, jawaban: d.jawaban, detail: detail, ragu: d.ragu, nis: d.nis, namaAi: d.nama, idSiswa: d.id_siswa || '', cocok: d.cocok || '',
        keyakinan: Math.max(0.5, 1 - d.ragu.length / Math.max(1, d.jawaban.length)), foto: canvas, penyedia: d.penyedia + ' • ' + d.model, ms: d.ms };
    },
    /** Kirim hasil; gagal jaringan → simpan di antrean perangkat. */
    simpan: function (payload) {
      return API.call('hasil.simpan', payload, { timeout: 60000 }).then(function (r) {
        if (r.success) { Scan.lupakanCache(payload.id_ujian); return r; }
        if (r.code === 'JARINGAN') return W.Antrean.tambah(payload).then(function () { App.perbaruiAntrean(); return { success: true, offline: true, data: { nilai: Scan.skor(App.idx.ujian[payload.id_ujian], payload.jawaban_final).nilai }, message: 'Koneksi terputus — hasil disimpan di perangkat dan dikirim otomatis saat online.' }; });
        return r;
      });
    },
    lupakanCache: function (idUjian) { W.API.lupakan('hasil:' + idUjian); W.API.lupakan('ujianlist'); W.API.lupakan('rekap'); W.API.lupakan('dash'); },
    payload: function (st, status, timpa) {
      var foto = st.lembar ? UI.canvasKeJpeg(st.lembar, Math.min(1400, Number(App.set('foto_resolusi')) || 1400), Number(App.set('foto_kualitas')) || 0.72) : st.foto ? UI.canvasKeJpeg(st.foto, Number(App.set('foto_resolusi')) || 1400, Number(App.set('foto_kualitas')) || 0.72) : '';
      return { id_ujian: st.ujian.id, id_siswa: st.idSiswa, jawaban_terdeteksi: st.jawabanDeteksi, jawaban_final: st.jawaban, status: status, foto: App.set('foto_simpan') === 'N' ? '' : foto, mime: 'image/jpeg',
        sumber: st.sumber === 'AI' ? 'AI' : st.sumber === 'UNGGAH' ? 'UNGGAH' : 'KAMERA', keyakinan: st.keyakinan || 0, nis_terbaca: st.nis || '', timpa: !!timpa };
    }
  };
  W.Scan = Scan;

  function pilihUjian(el, tujuan) {
    var aktif = App.D.ujian.filter(function (u) { return u.status === 'Aktif'; });
    el.innerHTML = '<div class="ph"><div><h1>' + (tujuan === 'massal' ? 'Periksa Massal' : 'Scan Kamera') + '</h1><p>Pilih ujian yang lembar jawabannya akan diperiksa.</p></div><div class="ph-aksi"><a class="btn utama" href="#/ujian/baru">' + ik('tambah', 'sm') + 'Buat Ujian</a></div></div>' +
      (aktif.length ? '<div class="grid g3">' + aktif.map(function (u) {
        return '<a class="kartu" href="#/' + tujuan + '/' + u.id + '" style="text-decoration:none;color:inherit;display:block"><div class="baris antara"><span class="st-ik" style="width:44px;height:44px;border-radius:12px;display:grid;place-items:center;background:var(--primary-soft);color:var(--primary)">' + ik(tujuan === 'massal' ? 'ai' : 'kamera') + '</span>' + UI.pil(App.namaKelas(u.id_kelas), 'info') + '</div><div class="judul-k mt-s">' + esc(u.nama_ujian) + '</div><div class="sub">' + esc(App.namaMapel(u.id_mapel)) + ' • ' + u.jumlah_soal + ' soal • ' + U.tgl(u.tanggal) + '</div></a>';
      }).join('') + '</div>' : '<div class="kartu">' + UI.kosong('ujian', 'Belum ada ujian aktif', 'Buat ujian dan lengkapi kunci jawabannya, lalu kembali ke sini.', '<a class="btn utama" href="#/ujian/baru">Buat Ujian</a>') + '</div>');
  }
  W.pilihUjian = pilihUjian;

  /* ============================== SCAN KAMERA ============================== */
  Hal.daftar('scan', {
    judul: 'Scan Kamera', nav: 'scan',
    render: function (el, arg) {
      if (!arg) return pilihUjian(el, 'scan');
      var u = App.idx.ujian[arg];
      if (!u) { el.innerHTML = UI.kosong('ujian', 'Ujian tidak ditemukan', '<a href="#/scan">Pilih ujian lain</a>'); return; }
      if (u.kunci.indexOf('-') > -1) { el.innerHTML = '<div class="kartu">' + UI.kosong('kunci', 'Kunci jawaban belum lengkap', 'Lengkapi kunci jawaban sebelum memindai.', '<a class="btn utama" href="#/ujian/' + u.id + '">Lengkapi kunci</a>') + '</div>'; return; }
      var nSiswa = App.siswaKelas(u.id_kelas).length, auto = W.Simpan.get('autoCapture', true);
      el.innerHTML = '<div class="kartu rapat mb"><div class="baris"><span class="st-ik" style="width:52px;height:52px;border-radius:14px;display:grid;place-items:center;background:var(--primary-soft);color:var(--primary)">' + ik('pindai', 'lg') + '</span><div class="isi"><div class="baris" style="gap:8px"><b style="font-size:18px">' + esc(u.nama_ujian) + '</b>' + UI.pil(App.namaKelas(u.id_kelas), 'info') + '</div><div class="baris kecil" style="gap:8px;margin-top:4px">' + '<span id="sPil">' + UI.pil('0 / ' + nSiswa + ' lembar diperiksa', 'info', '') + '</span>' + '<span class="mut">' + esc(App.namaMapel(u.id_mapel)) + ' • ' + u.jumlah_soal + ' soal • KKM ' + u.kkm + '</span></div></div>' +
        '<button class="btn" id="sTorch">' + ik('senter', 'sm') + 'Senter: Mati</button><button class="btn utama" id="sKam">' + ik('kamera', 'sm') + 'Kamera: Aktif</button></div></div>' +
        '<div class="scan-wrap"><div><div class="kamera"><div class="baris antara"><select id="sSumber" aria-label="Pilih kamera"><option>Memuat kamera…</option></select><label class="chip"><input type="checkbox" id="sAuto" ' + (auto ? 'checked' : '') + ' style="accent-color:#3B82F6"> Tangkap otomatis</label></div>' +
        '<div class="baris mt-s" id="sChip"><span class="chip" id="cSudut">' + ik('target', 'sm') + 'Mencari penanda…</span><span class="chip" id="cCahaya">' + ik('lampu', 'sm') + 'Cahaya –</span><span class="chip" id="cJarak">' + ik('lapisan', 'sm') + 'Jarak –</span></div>' +
        '<div class="vid" id="sVid"><video id="sVideo" playsinline muted autoplay></video><canvas class="overlay" id="sOver"></canvas><span class="sudut-b s1"></span><span class="sudut-b s2"></span><span class="sudut-b s3"></span><span class="sudut-b s4"></span><span class="garis-pindai"></span><div class="petunjuk" id="sHint">Posisikan 4 penanda sudut LJK di dalam bingkai</div><div class="kamera-mati" id="sMati" hidden></div></div>' +
        '<div class="baris antara"><div class="baris"><label class="btn gelap" style="background:rgba(255,255,255,.08);border:0;cursor:pointer">' + ik('unggah', 'sm') + 'Unggah Foto<input type="file" accept="image/*" id="sFile" hidden></label><button class="btn ikon" id="sAi" style="background:rgba(124,58,237,.3);border:0;color:#fff" title="Baca dengan AI" aria-label="Baca foto terakhir dengan AI">' + ik('ai', 'sm') + '</button></div>' +
        '<button class="tombol-pindai" id="sTangkap"><span class="bulat">' + ik('kamera') + '</span><span>PINDAI LEMBAR<small>Ketuk atau tekan Spasi</small></span></button></div></div>' +
        '<div class="banner mt sub" style="background:#fff">' + ik('info') + '<span>Pembacaan berjalan di perangkat Anda (tanpa internet). Bila lembar gagal terbaca, tombol <b>AI</b> mengirim foto ke penyedia AI untuk dibaca.</span></div></div>' +
        '<aside class="grid" style="gap:20px"><div class="kartu"><div class="baris antara mb"><div class="judul-k">Informasi Asesmen & Sesi</div>' + UI.pil(u.status, 'ok') + '</div><dl class="kv" style="grid-template-columns:1fr 1fr"><div><dt>Mata Pelajaran</dt><dd>' + esc(App.namaMapel(u.id_mapel)) + '</dd></div><div><dt>Kelas</dt><dd>' + esc(App.namaKelas(u.id_kelas)) + ' (' + nSiswa + ')</dd></div><div><dt>Jumlah Soal</dt><dd>' + u.jumlah_soal + ' (' + (Number(u.jumlah_opsi) === 4 ? 'A–D' : 'A–E') + ')</dd></div><div><dt>KKM</dt><dd>' + u.kkm + '</dd></div></dl>' +
        '<div class="baris antara mt"><span class="sub tebal">Progres Pemindaian</span><span class="tebal" style="color:var(--primary)" id="sProgT">0%</span></div><div class="prog gradasi mt-s"><i id="sProg" style="width:0"></i></div></div>' +
        '<div class="kartu"><div class="baris antara mb"><div class="judul-k">Riwayat Pemindaian</div><span class="pil info"><span class="titik"></span>Langsung</span></div><div class="antrean-live" id="sLive"></div><div class="grid g3 mt" id="sStat" style="gap:8px"></div></div>' +
        '<div class="kartu"><div class="baris mb">' + ik('lampu') + '<div class="judul-k">Panduan Cepat</div></div><ol class="langkah"><li>Letakkan LJK di permukaan datar yang kontras (meja gelap lebih baik).</li><li>Pastikan 4 kotak hitam di sudut terlihat & tidak tertutup jari/bayangan.</li><li>Jarak ±30–40 cm, kamera sejajar lembar. Nyalakan senter bila ruangan redup.</li></ol></div></aside></div>';
      var $ = function (q) { return el.querySelector(q); };
      var video = $('#sVideo'), over = $('#sOver'), stream = null, track = null, loop = null, torch = false, stabil = 0, sudutLalu = null, sibuk = false, hidup = true, bingkaiAkhir = null;
      var kecil = document.createElement('canvas'), kctx = kecil.getContext('2d', { willReadFrequently: true });
      function berhenti() { hidup = false; clearInterval(loop); if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
      App.bersihkan = berhenti;
      function mati(pesan) { if (!hidup || !$('#sMati')) return; $('#sMati').hidden = false; $('#sMati').innerHTML = '<div>' + ik('kamera', 'xl') + '<p style="margin:12px 0 4px;font-weight:600">' + esc(pesan) + '</p><p class="kecil">Anda tetap bisa memakai tombol <b>Unggah Foto</b>.</p></div>'; }
      function mulai(devId) {
        if (stream) stream.getTracks().forEach(function (t) { t.stop(); });
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return mati(location.protocol !== 'https:' ? 'Kamera butuh HTTPS. Buka aplikasi lewat alamat https://' : 'Browser ini tidak mendukung akses kamera.');
        var c = devId ? { deviceId: { exact: devId }, width: { ideal: 1920 }, height: { ideal: 1080 } } : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } };
        navigator.mediaDevices.getUserMedia({ video: c, audio: false }).then(function (s) {
          if (!hidup) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
          stream = s; track = s.getVideoTracks()[0]; video.srcObject = s; $('#sMati').hidden = true;
          return video.play().then(function () {
            if (!hidup) return;
            navigator.mediaDevices.enumerateDevices().then(function (ds) {
              if (!hidup || !$('#sSumber')) return;
              var cams = ds.filter(function (d) { return d.kind === 'videoinput'; }), skrg = track.getSettings ? track.getSettings().deviceId : '';
              $('#sSumber').innerHTML = cams.map(function (d, i) { return '<option value="' + esc(d.deviceId) + '"' + (d.deviceId === skrg ? ' selected' : '') + '>' + esc(d.label || 'Kamera ' + (i + 1)) + '</option>'; }).join('');
            });
            var cap = track.getCapabilities ? track.getCapabilities() : {};
            $('#sTorch').disabled = !cap.torch;
            clearInterval(loop); loop = setInterval(tik, 280);
          });
        }).catch(function (e) { mati(e && e.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser.' : 'Kamera tidak bisa dibuka (' + (e && e.name || 'galat') + ').'); });
      }
      function tik() {
        if (sibuk || !video.videoWidth || document.hidden) return;
        var s = Math.min(1, 640 / Math.max(video.videoWidth, video.videoHeight));
        kecil.width = Math.round(video.videoWidth * s); kecil.height = Math.round(video.videoHeight * s);
        kctx.drawImage(video, 0, 0, kecil.width, kecil.height);
        var img = kctx.getImageData(0, 0, kecil.width, kecil.height), d = img.data, tot = 0;
        for (var i = 0; i < d.length; i += 64) tot += d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
        var terang = tot / (d.length / 64);
        $('#cCahaya').className = 'chip ' + (terang < 70 ? 'warn' : ''); $('#cCahaya').innerHTML = ik('lampu', 'sm') + (terang < 70 ? 'Cahaya kurang' : 'Cahaya cukup');
        var r = OMR.deteksiLembar({ data: d, width: kecil.width, height: kecil.height, channels: 4 }, 640);
        gambarOverlay(r.ok ? r.sudut.map(function (p) { return { x: p.x / s, y: p.y / s }; }) : null);
        $('#sVid').classList.toggle('kunci', !!r.ok);
        if (r.ok) {
          var p = r.sudut, luas = Math.abs((p[1].x - p[0].x) * (p[3].y - p[0].y) - (p[3].x - p[0].x) * (p[1].y - p[0].y)) / (kecil.width * kecil.height);
          $('#cSudut').className = 'chip ok'; $('#cSudut').innerHTML = ik('ok', 'sm') + '4 sudut terkunci';
          $('#cJarak').className = 'chip ' + (luas < 0.25 ? 'warn' : ''); $('#cJarak').innerHTML = ik('lapisan', 'sm') + (luas < 0.25 ? 'Dekatkan kamera' : 'Jarak pas');
          var gerak = sudutLalu ? Math.max.apply(null, p.map(function (q, i) { return Math.hypot(q.x - sudutLalu[i].x, q.y - sudutLalu[i].y); })) / kecil.width : 1;
          stabil = gerak < 0.018 ? stabil + 1 : 0; sudutLalu = p;
          $('#sHint').textContent = stabil >= 2 ? 'Tahan… lembar stabil' : 'Lembar terdeteksi — tahan kamera tetap';
          if ($('#sAuto').checked && stabil >= 3 && luas >= 0.2) { stabil = 0; tangkap(); }
        } else {
          stabil = 0; sudutLalu = null;
          $('#cSudut').className = 'chip'; $('#cSudut').innerHTML = ik('target', 'sm') + 'Mencari penanda…'; $('#cJarak').className = 'chip'; $('#cJarak').innerHTML = ik('lapisan', 'sm') + 'Jarak –';
          $('#sHint').textContent = 'Posisikan 4 penanda sudut LJK di dalam bingkai';
        }
      }
      function gambarOverlay(pts) {
        var rc = over.getBoundingClientRect(); over.width = rc.width * devicePixelRatio; over.height = rc.height * devicePixelRatio;
        var c = over.getContext('2d'); c.clearRect(0, 0, over.width, over.height);
        if (!pts || !video.videoWidth) return;
        var sk = Math.min(over.width / video.videoWidth, over.height / video.videoHeight), ox = (over.width - video.videoWidth * sk) / 2, oy = (over.height - video.videoHeight * sk) / 2;
        c.strokeStyle = '#60A5FA'; c.lineWidth = 3 * devicePixelRatio; c.fillStyle = 'rgba(37,99,235,.12)'; c.beginPath();
        pts.forEach(function (p, i) { var x = ox + p.x * sk, y = oy + p.y * sk; if (i) c.lineTo(x, y); else c.moveTo(x, y); }); c.closePath(); c.fill(); c.stroke();
        pts.forEach(function (p) { c.beginPath(); c.arc(ox + p.x * sk, oy + p.y * sk, 7 * devicePixelRatio, 0, 7); c.fillStyle = '#fff'; c.fill(); });
      }
      function bingkai() {
        var s = Math.min(1, 2000 / Math.max(video.videoWidth, video.videoHeight)), cv = document.createElement('canvas');
        cv.width = Math.round(video.videoWidth * s); cv.height = Math.round(video.videoHeight * s);
        cv.getContext('2d').drawImage(video, 0, 0, cv.width, cv.height); return cv;
      }
      function olah(cv, sumber) {
        sibuk = true; bingkaiAkhir = cv; $('#sTangkap').disabled = true;
        setTimeout(function () {
          var st = Scan.proses(cv, u, sumber);
          sibuk = false; $('#sTangkap').disabled = false;
          if (st.gagal) { UI.toast(st.pesan + ' Atau ketuk tombol AI untuk membaca dengan AI.', 'warn', 6000); return; }
          if (navigator.vibrate) navigator.vibrate(60);
          Scan.state = st; location.hash = '#/hasil';
        }, 20);
      }
      function tangkap() { if (!video.videoWidth) return UI.toast('Kamera belum siap. Gunakan Unggah Foto.', 'warn'); olah(bingkai(), 'KAMERA'); }
      $('#sTangkap').onclick = tangkap;
      $('#sFile').onchange = function () { var f = this.files[0]; this.value = ''; if (!f) return; UI.muatGambar(f, 2000).then(function (cv) { olah(cv, 'UNGGAH'); }, function (e) { UI.toast(e.message, 'bad'); }); };
      $('#sAi').onclick = function () {
        var cv = bingkaiAkhir || (video.videoWidth ? bingkai() : null);
        if (!cv) return UI.toast('Ambil atau unggah foto dulu.', 'warn');
        var b = this;
        UI.sibuk(b, function () {
          return API.call('ljk.ai', { id_ujian: u.id, gambar: UI.canvasKeJpeg(cv, 1600, 0.82), mime: 'image/jpeg' }, { timeout: 120000 }).then(function (r) {
            if (!r.success) return UI.toast(r.message, 'bad', 7000);
            Scan.state = Scan.dariAi(r.data, u, cv, 'KAMERA'); location.hash = '#/hasil';
          });
        });
      };
      $('#sSumber').onchange = function () { mulai(this.value); };
      $('#sAuto').onchange = function () { W.Simpan.set('autoCapture', this.checked); };
      $('#sKam').onclick = function () { if (stream) { berhenti(); hidup = true; mati('Kamera dimatikan.'); this.innerHTML = ik('kamera', 'sm') + 'Kamera: Mati'; } else { mulai($('#sSumber').value); this.innerHTML = ik('kamera', 'sm') + 'Kamera: Aktif'; } };
      $('#sTorch').onclick = function () { if (!track) return; torch = !torch; track.applyConstraints({ advanced: [{ torch: torch }] }).catch(function () { }); this.innerHTML = ik('senter', 'sm') + 'Senter: ' + (torch ? 'Nyala' : 'Mati'); };
      var tombolSpasi = function (e) { if (e.code === 'Space' && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) { e.preventDefault(); tangkap(); } };
      document.addEventListener('keydown', tombolSpasi);
      var b0 = App.bersihkan; App.bersihkan = function () { b0(); document.removeEventListener('keydown', tombolSpasi); };
      mulai();
      // daftar hasil langsung
      API.baca('hasil:' + u.id, 'hasil.list', { id_ujian: u.id }, { segar: 10000, render: function (d) { live(d.hasil); } }).catch(function () { });
      function live(hasil) {
        var n = hasil.length, pct = nSiswa ? Math.min(100, n / nSiswa * 100) : 0;
        $('#sPil').innerHTML = UI.pil(n + ' / ' + nSiswa + ' lembar diperiksa', n >= nSiswa && nSiswa ? 'ok' : 'info', '');
        $('#sProg').style.width = pct + '%'; $('#sProgT').textContent = U.angka(pct, 1) + '% (' + n + '/' + nSiswa + ')';
        var urut = hasil.slice().sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
        $('#sLive').innerHTML = urut.length ? urut.slice(0, 8).map(function (h) {
          var s = App.idx.siswa[h.id_siswa] || {}, lulus = h.nilai >= Number(u.kkm);
          return '<div><div class="isi sel-nama"><b>' + esc(s.nama_lengkap || h.id_siswa) + '</b><small>Benar ' + h.benar + '/' + u.jumlah_soal + ' • ' + U.jam(h.waktu) + '</small></div>' + UI.pil(h.status === 'Draf' ? 'Perlu Review' : lulus ? 'Final' : 'Remedial', h.status === 'Draf' ? 'warn' : lulus ? 'info' : 'bad') + '<span class="skor-b ' + (h.status === 'Draf' ? 'warn' : lulus ? '' : 'bad') + '">' + U.angka(h.nilai) + '</span></div>';
        }).join('') : UI.kosong('pindai', 'Belum ada lembar', 'Hasil pindai muncul di sini.');
        var nilai = hasil.map(function (h) { return h.nilai; });
        $('#sStat').innerHTML = [['Rata-rata', nilai.length ? nilai.reduce(function (a, b) { return a + b; }, 0) / nilai.length : null, ''], ['Tertinggi', nilai.length ? Math.max.apply(null, nilai) : null, 'color:var(--primary)'], ['Terendah', nilai.length ? Math.min.apply(null, nilai) : null, 'color:var(--bad)']].map(function (x) {
          return '<div style="background:#F7F9FD;border-radius:12px;padding:10px;text-align:center"><div class="kecil mut tebal">' + x[0] + '</div><b class="num" style="font-size:20px;' + x[2] + '">' + U.angka(x[1]) + '</b></div>';
        }).join('');
      }
    }
  });

  /* ======================== HASIL DETEKSI & KOREKSI ======================== */
  Hal.daftar('hasil', {
    judul: 'Hasil Deteksi & Koreksi', nav: 'scan', fokus: true,
    render: function (el, arg, q) {
      if (arg) return muatHasilLama(el, arg, q);
      var st = Scan.state;
      if (!st) { el.innerHTML = '<div class="kartu">' + UI.kosong('pindai', 'Belum ada hasil pemindaian', 'Pindai lembar jawaban terlebih dahulu.', '<a class="btn utama" href="#/scan">Ke Scan Kamera</a>') + '</div>'; return; }
      halHasil(el, st);
    }
  });
  function muatHasilLama(el, idHasil, q) {
    var u = App.idx.ujian[q.u];
    if (!u) { el.innerHTML = UI.kosong('galat', 'Ujian tidak ditemukan', ''); return; }
    el.innerHTML = UI.kerangka(1);
    API.baca('hasil:' + u.id, 'hasil.list', { id_ujian: u.id }, { segar: 5000 }).then(function (d) {
      var h = d.hasil.filter(function (x) { return x.id === idHasil; })[0];
      if (!h) { el.innerHTML = UI.kosong('galat', 'Hasil tidak ditemukan', ''); return; }
      var st = { ujian: u, idHasil: h.id, statusLama: h.status, sumber: h.sumber, jawabanDeteksi: h.terdeteksi, jawaban: h.jawaban, detail: h.terdeteksi.split('').map(function (c, i) { return { no: i + 1, pilih: c, status: c === '*' ? 'ganda' : c === '-' ? 'kosong' : 'ok' }; }), ragu: [], nis: h.nis, idSiswa: h.id_siswa, cocok: 'TERSIMPAN', keyakinan: h.yakin, fotoMuat: h.foto, layout: OMR.layout(App.cfgUjian(u)) };
      halHasil(el, st);
    }).catch(function (e) { el.innerHTML = UI.galat(e.message); });
  }

  function halHasil(el, st) {
    var u = st.ujian, n = Number(u.jumlah_soal), hur = 'ABCDE'.slice(0, Number(u.jumlah_opsi) === 4 ? 4 : 5).split(''), tab = st.ragu.length ? 'ragu' : 'semua', mode = st.idHasil ? 'edit' : 'baru';
    var siswa = App.siswaKelas(u.id_kelas), dariMassal = st.massalIdx !== undefined;
    var kembali = dariMassal ? '#/massal/' + u.id : mode === 'edit' ? '#/rekap?ujian=' + u.id : '#/scan/' + u.id;
    el.innerHTML = '<div class="ph"><div><div class="kecil mut tebal">UJIAN / ' + esc(u.nama_ujian.toUpperCase()) + ' / ' + (mode === 'edit' ? 'KOREKSI' : 'HASIL DETEKSI') + '</div><h1 style="margin-top:4px">' + (mode === 'edit' ? 'Koreksi Hasil' : 'Hasil Deteksi & Koreksi') + '</h1><p>' + esc(App.namaKelas(u.id_kelas)) + ' • KKM ' + u.kkm + ' • ' + n + ' soal • Sumber: ' + esc(st.penyedia ? 'AI (' + st.penyedia + ')' : st.sumber === 'AI' ? 'AI' : st.sumber) + (st.ms ? ' • ' + st.ms + ' ms' : '') + '</p></div>' +
      '<div class="ph-aksi"><a class="btn" href="' + kembali + '">' + ik('kiri', 'sm') + (dariMassal ? 'Kembali ke Massal' : mode === 'edit' ? 'Kembali ke Rekap' : 'Batal & Kembali ke Kamera') + '</a>' + (st.keyakinan ? UI.pil('Keyakinan ' + Math.round(st.keyakinan * 100) + '%', st.keyakinan >= 0.9 ? 'ok' : 'warn') : '') + '</div></div>' +
      '<div id="hAlert"></div><div class="deteksi"><div class="kartu rapat"><div class="baris antara mb"><div><div class="judul-k">' + (st.lembar ? 'Lembar terlurus' : 'Foto lembar jawaban') + '</div><div class="sub">' + (st.lembar ? 'Bulatan terbaca ditandai: hijau benar, merah salah, kuning perlu ditinjau' : 'Bukti pemeriksaan') + '</div></div><div class="baris"><button class="btn kecil ikon" id="hZmIn" aria-label="Perbesar">' + ik('zoomIn', 'sm') + '</button><button class="btn kecil ikon" id="hZmOut" aria-label="Perkecil">' + ik('zoomOut', 'sm') + '</button></div></div><div class="lembar-v" id="hLembar"><div class="kosong">' + ik('foto') + '<b>Memuat foto…</b></div></div></div>' +
      '<div class="grid" style="gap:16px;align-content:start"><div class="kartu rapat"><div class="fld"><label for="hSiswa">Identitas siswa ' + (st.nis ? '<span class="mut">(NIS terbaca: ' + esc(st.nis) + ')</span>' : '') + (st.namaAi ? '<span class="mut"> • nama terbaca AI: ' + esc(st.namaAi) + '</span>' : '') + '</label><select class="sel" id="hSiswa">' + UI.opsi(siswa, st.idSiswa, function (s) { return s.nama_lengkap + ' — ' + (s.nisn || s.nis); }, '— Pilih siswa —') + '</select><span class="bantu" id="hCocok"></span></div></div>' +
      '<div class="skor-k" id="hSkor"></div><div class="kartu rapat"><div class="baris antara mb"><div class="seg" id="hTab"><button data-t="ragu">' + ik('peringatan', 'sm') + 'Perlu Review (<span id="hJmlRagu">0</span>)</button><button data-t="semua">Semua Soal (' + n + ')</button></div><input class="inp" id="hCari" type="number" min="1" max="' + n + '" placeholder="No…" style="width:90px;min-height:38px"></div><div id="hTabel"></div></div>' +
      '<div class="banner sub" id="hRiw" style="background:#fff">' + ik('riwayat') + '<span>Belum ada perubahan manual.</span></div></div></div>' +
      '<div class="bar-bawah">' + (mode === 'baru' && !dariMassal ? '<a class="btn" href="#/scan/' + u.id + '">' + ik('kirimUlang', 'sm') + 'Pindai Ulang</a>' : '') + '<span class="isi" id="hStatusT"></span><button class="btn" id="hDraf">Simpan sebagai Draf</button><button class="btn utama besar" id="hFinal">' + ik('centang', 'sm') + (mode === 'baru' && !dariMassal ? 'Simpan Final & Lanjut' : 'Simpan Final') + ' <kbd style="background:rgba(255,255,255,.2);color:#fff;border:0">Enter</kbd></button></div>';
    var $ = function (q) { return el.querySelector(q); }, zoom = 1, canvasTampil = null;
    function statusSoal(i) {
      var j = st.jawaban[i], d = st.detail[i] || {}, k = u.kunci[i], diubah = j !== st.jawabanDeteksi[i];
      if (j === '*') return { t: 'Ganda', c: 'warn', ik: 'peringatan', ragu: true };
      if (!diubah && (d.status === 'ragu' || d.status === 'ganda')) return { t: d.status === 'ganda' ? 'Ganda' : 'Ragu', c: 'warn', ik: 'peringatan', ragu: true };
      if (j === '-') return { t: 'Kosong', c: 'warn', ik: 'info' };
      return j === k ? { t: 'Benar', c: 'ok', ik: 'centang' } : { t: 'Salah', c: 'bad', ik: 'tutup' };
    }
    function gambarSkor() {
      var s = Scan.skor(u, st.jawaban), ragu = 0, ubah = 0;
      for (var i = 0; i < n; i++) { if (statusSoal(i).ragu) ragu++; if (st.jawaban[i] !== st.jawabanDeteksi[i]) ubah++; }
      var tuntas = s.nilai >= Number(u.kkm), sw = App.idx.siswa[$('#hSiswa').value];
      $('#hSkor').innerHTML = '<div class="baris antara"><span class="kecil tebal" style="letter-spacing:.06em;opacity:.9">NILAI SEMENTARA</span><span class="pil" style="background:#fff;color:' + (tuntas ? 'var(--ok)' : 'var(--bad)') + '">' + ik(tuntas ? 'ok' : 'peringatan', 'sm') + (tuntas ? 'Tuntas' : 'Belum tuntas') + ' (KKM ' + u.kkm + ')</span></div>' +
        '<div class="besar mt-s">' + U.angka(s.nilai) + ' <small>/ 100</small></div>' + (sw ? '<div class="mt-s tebal">' + esc(sw.nama_lengkap) + ' • NISN ' + esc(sw.nisn || sw.nis) + '</div>' : '<div class="mt-s" style="opacity:.9">Siswa belum dipilih</div>') +
        '<div class="mini"><div><span>Benar</span><b>' + s.benar + '</b></div><div><span>Salah</span><b>' + s.salah + '</b></div><div><span>Perlu Review</span><b>' + ragu + '</b></div><div><span>Kosong</span><b>' + s.kosong + '</b></div></div>';
      $('#hJmlRagu').textContent = ragu;
      $('#hAlert').innerHTML = ragu ? '<div class="banner warn mb">' + ik('peringatan') + '<span><b>Perlu verifikasi manual:</b> ' + ragu + ' soal terbaca ganda/kosong/samar. Pilih jawaban yang benar sebelum menyimpan final.</span></div>' : '';
      $('#hRiw').innerHTML = ik('riwayat') + '<span>' + (ubah ? ubah + ' jawaban diubah manual (tercatat di riwayat saat disimpan).' : 'Belum ada perubahan manual.') + '</span>';
      $('#hStatusT').textContent = !$('#hSiswa').value ? 'Pilih siswa dulu.' : ragu ? 'Siap disimpan (' + ragu + ' soal masih perlu ditinjau).' : 'Siap disimpan.';
      gambarLembar();
      return { ragu: ragu };
    }
    function gambarTabel() {
      var cari = Number($('#hCari').value) || 0, rows = [];
      for (var i = 0; i < n; i++) { var sx = statusSoal(i); if ((tab === 'ragu' && !sx.ragu && !cari) || (cari && i + 1 !== cari)) continue; rows.push(i); }
      $('#hTab').querySelectorAll('button').forEach(function (b) { b.classList.toggle('aktif', b.dataset.t === tab); });
      if (!rows.length) { $('#hTabel').innerHTML = UI.kosong('ok', tab === 'ragu' ? 'Tidak ada soal yang perlu ditinjau' : 'Tidak ada soal', tab === 'ragu' ? 'Semua jawaban terbaca jelas.' : ''); return; }
      $('#hTabel').innerHTML = '<div class="tbl-wrap" style="max-height:52vh;overflow:auto"><table class="tbl terang"><thead><tr><th>No</th><th class="c">Kunci</th><th class="c">Terbaca</th><th>Pilihan Guru (Koreksi)</th><th>Status</th></tr></thead><tbody>' + rows.map(function (i) {
        var sx = statusSoal(i), j = st.jawaban[i];
        return '<tr class="' + (sx.ragu ? 'baris-ragu' : '') + '"><td class="num tebal">' + (i + 1) + '</td><td class="c"><span class="pil ok">' + u.kunci[i] + '</span></td><td class="c tebal">' + ({ '-': '∅', '*': 'Ganda' }[st.jawabanDeteksi[i]] || st.jawabanDeteksi[i]) + '</td>' +
          '<td><div class="opsi-seg" role="radiogroup" aria-label="Jawaban soal ' + (i + 1) + '">' + hur.map(function (h) { return '<button data-q="' + i + '" data-v="' + h + '" class="' + (j === h ? 'pilih ' + (h !== u.kunci[i] ? 'salah' : '') : '') + '" aria-pressed="' + (j === h) + '">' + h + '</button>'; }).join('') + '<button data-q="' + i + '" data-v="-" class="kosong-b ' + (j === '-' ? 'pilih salah' : '') + '" title="Kosongkan">∅</button></div></td>' +
          '<td><span class="status-ik ' + sx.c + '">' + ik(sx.ik, 'sm') + sx.t + '</span></td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    function gambarLembar() {
      var box = $('#hLembar');
      if (!canvasTampil) {
        if (st.lembar) canvasTampil = st.lembar;
        else if (st.foto) canvasTampil = st.foto;
        else if (st.fotoMuat && !st._memuatFoto) {
          st._memuatFoto = true;
          API.call('hasil.foto', { id: st.idHasil }).then(function (r) {
            if (!r.success) { box.innerHTML = UI.kosong('foto', 'Foto tidak tersedia', esc(r.message)); return; }
            var img = new Image(); img.onload = function () { var c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0); if (Math.abs(c.width / c.height - 210 / 297) < 0.02) st.lembar = c; else st.foto = c; canvasTampil = c; gambarLembar(); };
            img.src = 'data:' + r.data.mime + ';base64,' + r.data.data;
          });
          return;
        } else if (!st.fotoMuat) { box.innerHTML = UI.kosong('foto', 'Tanpa foto', 'Hasil ini disimpan tanpa foto bukti.'); return; }
        if (!canvasTampil) return;
      }
      var c = box.querySelector('canvas.tampil');
      if (!c) { box.innerHTML = '<canvas class="tampil"></canvas>'; c = box.querySelector('canvas'); }
      c.width = canvasTampil.width; c.height = canvasTampil.height;
      var x = c.getContext('2d'); x.drawImage(canvasTampil, 0, 0);
      if (st.lembar && canvasTampil === st.lembar && st.layout) {
        var sk = c.width / 210, L = st.layout;
        L.soal.forEach(function (q, i) {
          var j = st.jawaban[i], sx = statusSoal(i);
          if (sx.ragu) { var a = q.opsi[0], b = q.opsi[q.opsi.length - 1]; x.strokeStyle = '#F59E0B'; x.lineWidth = 2.5; x.setLineDash([6, 4]); x.strokeRect((a.x - L.r * 1.6) * sk, (a.y - L.r * 1.5) * sk, (b.x - a.x + L.r * 3.2) * sk, L.r * 3 * sk); x.setLineDash([]); }
          var k = hur.indexOf(j); if (k < 0) return;
          var o = q.opsi[k]; x.beginPath(); x.arc(o.x * sk, o.y * sk, L.r * 1.35 * sk, 0, 7); x.lineWidth = 3; x.strokeStyle = j === u.kunci[i] ? '#16A34A' : '#DC2626'; x.stroke();
        });
      }
      c.style.width = (zoom * 100) + '%';
    }
    function pilihSoal(i, v) { st.jawaban = st.jawaban.slice(0, i) + v + st.jawaban.slice(i + 1); gambarSkor(); gambarTabel(); }
    $('#hTabel').addEventListener('click', function (e) { var b = e.target.closest('[data-q]'); if (b) pilihSoal(+b.dataset.q, b.dataset.v); });
    $('#hTab').onclick = function (e) { var b = e.target.closest('[data-t]'); if (b) { tab = b.dataset.t; gambarTabel(); } };
    $('#hCari').oninput = U.debounce(gambarTabel, 200);
    $('#hZmIn').onclick = function () { zoom = Math.min(3, zoom + 0.5); gambarLembar(); };
    $('#hZmOut').onclick = function () { zoom = Math.max(1, zoom - 0.5); gambarLembar(); };
    $('#hSiswa').onchange = function () { st.idSiswa = this.value; st.cocok = 'MANUAL'; cocok(); gambarSkor(); };
    function cocok() {
      var t = { NIS: '✓ Dicocokkan otomatis dari NIS/NISN.', NAMA: '✓ Dicocokkan dari nama (AI) — periksa kembali.', MANUAL: 'Dipilih manual.', TERSIMPAN: 'Siswa pada hasil tersimpan.' }[st.cocok] || (st.nis ? '⚠ NIS ' + st.nis + ' tidak ditemukan di kelas ini. Pilih siswa manual.' : 'Pilih siswa pemilik lembar ini.');
      $('#hCocok').textContent = t; $('#hCocok').style.color = st.cocok === 'NIS' ? 'var(--ok)' : st.idSiswa ? '' : 'var(--warn)';
    }
    function simpan(status, btn, timpa) {
      if (!$('#hSiswa').value) { UI.toast('Pilih siswa terlebih dahulu.', 'warn'); $('#hSiswa').focus(); return; }
      st.idSiswa = $('#hSiswa').value;
      var ragu = gambarSkor().ragu;
      var lanjut = status === 'Final' && ragu ? UI.konfirmasi(ragu + ' soal masih ditandai perlu ditinjau. Tetap simpan sebagai <b>Final</b>?', { ok: 'Simpan Final' }) : Promise.resolve(true);
      lanjut.then(function (y) {
        if (!y) return;
        UI.sibuk(btn, function () {
          var p;
          if (mode === 'edit') p = API.call('hasil.koreksi', { id: st.idHasil, jawaban_final: st.jawaban, status: status, id_siswa: st.idSiswa }).then(function (r) { if (r.success) Scan.lupakanCache(u.id); return r; });
          else p = Scan.simpan(Scan.payload(st, status, timpa));
          return p.then(function (r) {
            if (!r.success && r.code === 'DUPLIKAT') return UI.konfirmasi(esc(r.message) + '<br>Timpa dengan hasil baru ini?', { ok: 'Timpa hasil lama' }).then(function (y2) { if (y2) simpan(status, btn, true); });
            if (!UI.hasil(r)) return;
            if (dariMassal && W.Massal) W.Massal.selesai(st.massalIdx, r, status);
            Scan.state = null;
            location.hash = kembali;
          });
        }, 'Menyimpan…');
      });
    }
    $('#hDraf').onclick = function () { simpan('Draf', this); };
    $('#hFinal').onclick = function () { simpan('Final', this); };
    var enter = function (e) { if (e.key === 'Enter' && !/INPUT|SELECT|TEXTAREA|BUTTON/.test(document.activeElement.tagName) && !document.querySelector('.lapis')) { e.preventDefault(); $('#hFinal').click(); } };
    document.addEventListener('keydown', enter);
    App.bersihkan = function () { document.removeEventListener('keydown', enter); };
    cocok(); gambarSkor(); gambarTabel();
  }
})(window);
