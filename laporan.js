/* Halaman Laporan: laba rugi harian/bulanan dan barang terlaris (gabungan semua dompet).
   Laba hanya dihitung dari penjualan yang modalnya diketahui (dijual per barang). */
(function () {
  'use strict';
  var S = window.Sipeal, rp = S.rp;
  var $ = function (q) { return document.querySelector(q); };
  var page = $('#lapPage'), mode = 'hari', kunci = '';
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function sekarang() { var t = iso(new Date()); return mode === 'hari' ? t : t.slice(0, 7); }
  function geser(n) {
    var p = kunci.split('-').map(Number), d = mode === 'hari' ? new Date(p[0], p[1] - 1, p[2] + n) : new Date(p[0], p[1] - 1 + n, 1);
    kunci = iso(d).slice(0, mode === 'hari' ? 10 : 7); render();
  }
  function judul(k) {
    var p = k.split('-').map(Number);
    return k.length === 7 ? BLN[p[1] - 1] + ' ' + p[0] : HARI[new Date(p[0], p[1] - 1, p[2]).getDay()] + ', ' + p[2] + ' ' + BLN[p[1] - 1] + ' ' + p[0];
  }

  function hitung(awalan) {
    var r = { omzet: 0, modal: 0, lain: 0, biaya: 0, perBiaya: {}, tanpa: 0, kulakan: 0, pribadi: 0, setor: 0, barang: {}, hari: {} };
    var nama = {}; S.state.barang.forEach(function (b) { nama[b.id] = b.nama; });
    function hari(tgl) { return r.hari[tgl] || (r.hari[tgl] = { omzet: 0, modal: 0, lain: 0, biaya: 0, tanpa: 0 }); }
    function jual(x) {
      var m = x.j.q * x.j.beli, b = r.barang[x.j.b] || (r.barang[x.j.b] = { nama: nama[x.j.b] || String(x.ket || x.nama).replace(/^Jual /, '').replace(/ × \d+$/, ''), q: 0, omzet: 0, laba: 0 });
      r.omzet += x.jumlah; r.modal += m; hari(x.tgl).omzet += x.jumlah; hari(x.tgl).modal += m;
      b.q += x.j.q; b.omzet += x.jumlah; b.laba += x.jumlah - m;
    }
    function tanpa(x) { r.tanpa += x.jumlah; hari(x.tgl).tanpa += x.jumlah; }
    S.state.tx.forEach(function (t) {
      if (t.contoh || t.tgl.indexOf(awalan) !== 0 || t.tipe === 'Transfer' || t.nama === 'Penyesuaian saldo') return;
      if (t.tipe === 'Pemasukan') {
        if (t.j) jual(t);
        else if (t.sub === 'Penjualan') tanpa(t);
        else if (t.sub === 'Tambah Modal') r.setor += t.jumlah;
        else if (t.sub !== 'Pelunasan Bon') { r.lain += t.jumlah; hari(t.tgl).lain += t.jumlah; }
      } else if (t.tipe === 'Pengeluaran' || t.tipe === 'Tagihan') {
        if (t.sub === 'Kulakan') r.kulakan += t.jumlah;
        else if (t.sub === 'Ambil Pribadi') r.pribadi += t.jumlah;
        else { r.biaya += t.jumlah; r.perBiaya[t.sub] = (r.perBiaya[t.sub] || 0) + t.jumlah; hari(t.tgl).biaya += t.jumlah; }
      }
    });
    S.state.bon.forEach(function (b) { if (b.tgl.indexOf(awalan) === 0) { if (b.j) jual(b); else tanpa(b); } });
    r.kotor = r.omzet - r.modal; r.bersih = r.kotor + r.lain - r.biaya;
    r.terlaris = Object.keys(r.barang).map(function (k) { return r.barang[k]; }).sort(function (a, b) { return b.q - a.q || b.laba - a.laba; });
    return r;
  }

  function el(tag, cls, teks) { var e = document.createElement(tag); if (cls) e.className = cls; if (teks !== undefined) e.textContent = teks; return e; }
  function baris(kiri, nilai, cls) { var d = el('div', 'lap-baris ' + (cls || '')); d.append(el('span', '', kiri), el('b', '', (nilai < 0 ? '−' : '') + rp(nilai))); return d; }
  function kartu(judulKartu, anak) { var k = el('div', 'set-kartu'); anak.forEach(function (a) { k.append(a); }); $('#lapIsi').append(el('h3', '', judulKartu), k); }

  function render() {
    var r = hitung(kunci), isi = $('#lapIsi');
    Array.prototype.forEach.call(document.querySelectorAll('[data-lap]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-lap') === mode ? 'true' : 'false'); });
    $('#lapPeriode').textContent = judul(kunci);
    $('#lapMaju').disabled = kunci >= sekarang();
    isi.textContent = '';
    var rugiLaba = [baris('Penjualan barang', r.omzet), baris('Modal barang terjual', -r.modal), baris('Laba kotor', r.kotor, 'tebal')];
    if (r.lain) rugiLaba.push(baris('Pendapatan lain', r.lain));
    Object.keys(r.perBiaya).sort(function (a, b) { return r.perBiaya[b] - r.perBiaya[a]; }).forEach(function (k) { rugiLaba.push(baris('Biaya ' + k.toLowerCase(), -r.perBiaya[k])); });
    rugiLaba.push(baris(r.bersih < 0 ? 'Rugi bersih' : 'Laba bersih', r.bersih, 'total' + (r.bersih < 0 ? ' rugi' : '')));
    kartu('Laba rugi', rugiLaba);

    var luar = [];
    if (r.tanpa) luar.push(baris('Penjualan/bon tanpa rincian barang', r.tanpa), el('p', 'sec-note', 'Tidak masuk laba karena modalnya tidak diketahui.'));
    if (r.kulakan) luar.push(baris('Kulakan', r.kulakan), el('p', 'sec-note', 'Dihitung sebagai modal saat barangnya terjual.'));
    if (r.pribadi) luar.push(baris('Ambil pribadi', r.pribadi));
    if (r.setor) luar.push(baris('Tambah modal', r.setor));
    if (luar.length) kartu('Di luar laba rugi', luar);

    kartu('Barang terlaris', r.terlaris.length ? r.terlaris.slice(0, 10).map(function (b, i) {
      var d = el('div', 'lap-baris'), kiri = el('span', '', (i + 1) + '. ' + b.nama);
      kiri.append(el('small', '', b.q + ' terjual · ' + (b.laba < 0 ? 'rugi ' : 'untung ') + rp(b.laba)));
      d.append(kiri, el('b', '', rp(b.omzet))); return d;
    }) : [el('p', 'sec-note', 'Belum ada penjualan per barang di periode ini.')]);
  }

  function ekspor() {
    var r = hitung(kunci), KOLOM = ['penjualan barang', 'modal', 'pendapatan lain', 'biaya', 'laba bersih', 'penjualan tanpa rincian'];
    function angka(x) { return [x.omzet, x.modal, x.lain, x.biaya, x.omzet - x.modal + x.lain - x.biaya, x.tanpa]; }
    var blob = window.SipealExcel([
      { nama: 'Laba Rugi', lebar: [36, 18], baris: [['Laporan ' + judul(kunci), 'jumlah'], ['Penjualan barang', r.omzet], ['Modal barang terjual', -r.modal], ['Laba kotor', r.kotor], ['Pendapatan lain', r.lain]]
        .concat(Object.keys(r.perBiaya).map(function (k) { return ['Biaya ' + k, -r.perBiaya[k]]; }),
          [['Laba bersih', r.bersih], [''], ['Di luar laba rugi'], ['Penjualan/bon tanpa rincian', r.tanpa], ['Kulakan', r.kulakan], ['Ambil pribadi', r.pribadi], ['Tambah modal', r.setor]]) },
      { nama: 'Per Hari', lebar: [12, 18, 13, 16, 13, 13, 22], baris: [['tanggal'].concat(KOLOM)].concat(Object.keys(r.hari).sort().map(function (t) { return [{ tgl: t }].concat(angka(r.hari[t])); })) },
      { nama: 'Barang Terlaris', lebar: [30, 9, 13, 13], baris: [['barang', 'terjual', 'penjualan', 'untung']].concat(r.terlaris.map(function (b) { return [b.nama, b.q, b.omzet, b.laba]; })) }
    ]);
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'laporan-' + kunci + '.xlsx';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
    S.toast('Laporan diunduh');
  }

  function buka() { mode = 'hari'; kunci = sekarang(); render(); page.hidden = false; page.scrollTop = 0; history.pushState({ lap: 1 }, ''); $('#lapKembali').focus(); }
  function tutup() { if (history.state && history.state.lap) history.back(); page.hidden = true; }
  $('#lapKembali').addEventListener('click', tutup);
  window.addEventListener('popstate', function () { page.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !page.hidden) tutup(); });
  Array.prototype.forEach.call(document.querySelectorAll('[data-lap]'), function (b) { b.addEventListener('click', function () { mode = b.getAttribute('data-lap'); kunci = sekarang(); render(); }); });
  $('#lapMundur').addEventListener('click', function () { geser(-1); });
  $('#lapMaju').addEventListener('click', function () { geser(1); });
  $('#lapExcel').addEventListener('click', ekspor);
  window.SipealLaporan = { buka: buka, hitung: hitung };
})();
