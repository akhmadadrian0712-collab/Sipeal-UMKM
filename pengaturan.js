/* Halaman Pengaturan: akun, tampilan, data, bantuan. */
(function () {
  'use strict';
  var S = window.Sipeal;
  var $ = function (q) { return document.querySelector(q); };
  var KEY_TEMA = 'sipeal.umkm.tema';
  var page = $('#setPage');

  /* Tombol kembali di HP menutup halaman ini, bukan keluar dari aplikasi */
  function buka() { page.hidden = false; history.pushState({ set: 1 }, ''); $('#setKembali').focus(); }
  function tutup() { if (history.state && history.state.set) history.back(); page.hidden = true; }
  $('#setBuka').addEventListener('click', buka);
  $('#setKembali').addEventListener('click', tutup);
  window.addEventListener('popstate', function () { page.hidden = true; });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !page.hidden) tutup(); });

  /* Status singkat di kepala aplikasi mengikuti status akun */
  var status = $('#akunStatus'), singkat = $('#statusSingkat');
  function salinStatus() { singkat.textContent = status.textContent.split(' · ')[0]; }
  new MutationObserver(salinStatus).observe(status, { childList: true, characterData: true, subtree: true });
  salinStatus();

  /* Tema */
  function pakaiTema(t) {
    if (t === 'light' || t === 'dark') document.documentElement.setAttribute('data-theme', t);
    else document.documentElement.removeAttribute('data-theme');
    Array.prototype.forEach.call(document.querySelectorAll('[data-tema]'), function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-tema') === t ? 'true' : 'false'); });
  }
  var tema = 'ikut';
  try { tema = localStorage.getItem(KEY_TEMA) || 'ikut'; } catch (e) {}
  pakaiTema(tema);
  Array.prototype.forEach.call(document.querySelectorAll('[data-tema]'), function (b) {
    b.addEventListener('click', function () {
      var t = b.getAttribute('data-tema');
      try { localStorage.setItem(KEY_TEMA, t); } catch (e) {}
      pakaiTema(t);
    });
  });

  /* Data */
  $('#setImpor').addEventListener('click', function () { tutup(); $('#fileImpor').click(); });
  function sel(v) {
    v = String(v);
    if (/^[=+\-@]/.test(v)) v = "'" + v;   // supaya tidak dijalankan sebagai rumus di Excel
    return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
  }
  function unduh(blob, ext) {
    var a = document.createElement('a'), d = new Date(), p = function (n) { return (n < 10 ? '0' : '') + n; };
    a.href = URL.createObjectURL(blob); a.download = 'sipeal-usaha-' + d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + '.' + ext;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function catatan() {
    var nama = {}; S.state.dompet.forEach(function (d) { nama[d.id] = d.nama; });
    var tx = S.state.tx.filter(function (t) { return !t.contoh; }).sort(function (a, b) { return a.tgl < b.tgl ? -1 : a.tgl > b.tgl ? 1 : a.t - b.t; });
    return tx.map(function (t) { return [t.tgl, t.nama, t.tipe, t.sub, t.jumlah, nama[t.w] || '', nama[t.ke] || '', t.j ? t.j.q : '']; });
  }
  var KEPALA = ['tanggal', 'nama', 'jenis', 'kategori', 'jumlah', 'dompet', 'ke dompet', 'qty'];

  $('#setExcel').addEventListener('click', function () {
    var tx = catatan(), brg = S.state.barang;
    if (!tx.length && !brg.length && !S.state.bon.length) { S.toast('Belum ada data untuk diekspor'); return; }
    var gerak = {};
    S.state.tx.concat(S.state.bon).forEach(function (t) { if (t.j) gerak[t.j.b] = (gerak[t.j.b] || 0) + (t.j.masuk ? t.j.q : -t.j.q); });
    unduh(window.SipealExcel([
      { nama: 'Transaksi', lebar: [12, 30, 13, 17, 13, 14, 14, 7], baris: [KEPALA].concat(tx.map(function (r) { return [{ tgl: r[0] }].concat(r.slice(1)); })) },
      { nama: 'Barang', lebar: [30, 13, 13, 13, 9], baris: [['nama', 'harga beli', 'harga jual', 'untung', 'stok']].concat(brg.map(function (b) {
        return [b.nama, b.beli, b.jual, b.jual - b.beli, typeof b.awal === 'number' ? b.awal + (gerak[b.id] || 0) : ''];
      })) },
      { nama: 'Bon', lebar: [12, 24, 30, 13], baris: [['tanggal', 'pelanggan', 'keterangan', 'jumlah']].concat(
        S.state.bon.map(function (b) { return [b.tgl, b.nama, b.ket || 'Bon', b.jumlah]; }),
        S.state.tx.filter(function (t) { return t.bon; }).map(function (t) { return [t.tgl, t.bon, 'Bayar', -t.jumlah]; })
      ).map(function (r, i) { return i ? [{ tgl: r[0] }].concat(r.slice(1)) : r; }) }
    ]), 'xlsx');
    S.toast('File Excel diunduh');
  });

  $('#setEkspor').addEventListener('click', function () {
    var tx = catatan();
    if (!tx.length) { S.toast('Belum ada catatan untuk diekspor'); return; }
    unduh(new Blob(['\ufeff' + [KEPALA].concat(tx).map(function (r) { return r.map(sel).join(','); }).join('\r\n')], { type: 'text/csv;charset=utf-8' }), 'csv');
    S.toast(tx.length + ' catatan diekspor');
  });

  /* Cadangan penuh (JSON) */
  $('#setCadang').addEventListener('click', function () {
    unduh(new Blob([JSON.stringify(S.cadangan())], { type: 'application/json' }), 'json');
    S.toast('Cadangan diunduh. Simpan file-nya di tempat aman.');
  });
  $('#setPulih').addEventListener('click', function () { $('#filePulih').click(); });
  $('#filePulih').addEventListener('change', function (e) {
    var f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 10 * 1024 * 1024) { S.toast('File terlalu besar'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      var d;
      try { d = S.bacaCadangan(JSON.parse(rd.result)); }
      catch (err) { S.toast('Bukan file cadangan Sipeal Usaha, atau file rusak'); return; }
      if (!window.confirm('Ganti SEMUA data sekarang dengan isi cadangan?\n\nIsi file: ' + d.tx.length + ' transaksi, ' + d.barang.length + ' barang, ' + d.bon.length + ' bon.\nData sekarang akan hilang. Cadangkan dulu kalau masih diperlukan.')) return;
      S.pulihkan(d); tutup(); S.toast('Data dipulihkan');
    };
    rd.readAsText(f);
  });
})();
