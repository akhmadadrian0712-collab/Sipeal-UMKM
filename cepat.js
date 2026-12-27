/* Jual cepat: ketuk barang untuk menambah ke keranjang, tanpa mengetik. */
window.SipealCepat = {
  pasang: function (A) {
    'use strict';
    var h = A.h, $ = A.$, rp = A.rp, state = A.state, isi = {};

    function barangById(id) { return state.barang.filter(function (b) { return b.id === id; })[0] || null; }
    function keranjang() {
      return Object.keys(isi).map(function (id) { return { b: barangById(id), q: isi[id] }; }).filter(function (x) { return x.b && x.q > 0; });
    }
    function ubah(id, n) { isi[id] = Math.min(999, Math.max(0, (isi[id] || 0) + n)); if (!isi[id]) delete isi[id]; render(); }

    function render() {
      var el = $('#cDaftar'), q = $('#cCari').value.toLowerCase().trim(), laku = {}, atas = el.scrollTop;
      state.tx.concat(state.bon).forEach(function (t) { if (t.j && !t.j.masuk) laku[t.j.b] = (laku[t.j.b] || 0) + t.j.q; });
      var daftar = state.barang.filter(function (b) { return b.nama.toLowerCase().indexOf(q) >= 0; })
        .sort(function (a, b) { return (laku[b.id] || 0) - (laku[a.id] || 0) || a.nama.localeCompare(b.nama, 'id'); });
      el.textContent = '';
      if (!daftar.length) el.append(h('div', { class: 'empty', text: state.barang.length ? 'Tidak ada barang yang cocok.' : 'Belum ada barang. Tambahkan dulu di menu Barang.' }));
      daftar.forEach(function (b) {
        var n = isi[b.id] || 0;
        el.append(h('div', { class: 'c-baris' + (n ? ' dipilih' : '') },
          h('button', { type: 'button', class: 'c-nama', onclick: function () { ubah(b.id, 1); } },
            h('b', { text: b.nama }), h('small', { text: rp(b.jual) + ' · ' + A.ketStok(b) })),
          n ? h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Kurangi ' + b.nama, onclick: function () { ubah(b.id, -1); } }, '−') : null,
          n ? h('span', { class: 'c-jumlah', text: String(n) }) : null,
          h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Tambah ' + b.nama, onclick: function () { ubah(b.id, 1); } }, '+')));
      });
      el.scrollTop = atas;
      var k = keranjang(), total = k.reduce(function (a, x) { return a + x.q * x.b.jual; }, 0), n = k.reduce(function (a, x) { return a + x.q; }, 0), bon = $('#cBon').value.trim();
      $('#cTotal').textContent = n ? n + ' barang · ' + rp(total) : 'Belum ada barang dipilih';
      $('#cSimpan').disabled = !n;
      $('#cSimpan').textContent = bon ? 'Catat sebagai bon' : 'Simpan · masuk ' + A.dompet().nama;
    }
    function tutup() { $('#scrimC').hidden = true; }

    $('#cepatBuka').addEventListener('click', function () { $('#cCari').value = ''; $('#scrimC').hidden = false; render(); });
    $('#cTutup').addEventListener('click', tutup);
    $('#cKosongkan').addEventListener('click', function () { isi = {}; $('#cBon').value = ''; render(); });
    $('#cCari').addEventListener('input', render);
    $('#cBon').addEventListener('input', render);
    $('#scrimC').addEventListener('click', function (e) { if (e.target === $('#scrimC')) tutup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#scrimC').hidden) tutup(); });
    $('#cSimpan').addEventListener('click', function () {
      var k = keranjang(), nama = $('#cBon').value.replace(/\s+/g, ' ').trim();
      if (!k.length) return;
      isi = {}; $('#cBon').value = ''; tutup();
      A.catat(k, nama);
    });
    return { reset: function () { isi = {}; } };
  }
};
