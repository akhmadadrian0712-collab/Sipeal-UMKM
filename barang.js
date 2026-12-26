/* Modul Dagang: daftar barang (nama, harga beli, harga jual).
   app.js memanggil pasang() sekali, lalu memakai perintah() dan render(). */
window.SipealBarang = {
  pasang: function (A) {
    'use strict';
    var h = A.h, $ = A.$, rp = A.rp, state = A.state;
    var sunting = null, hapusSiap = false;
    var SATUAN = '(?:\\s*(?:rb|ribu|k|jt|juta))?';
    var POLA = new RegExp('^barang\\s+(.+?)\\s+beli\\s+(\\d[\\d.,]*' + SATUAN + ')\\s+jual\\s+(\\d[\\d.,]*' + SATUAN + ')$', 'i');

    function kunci(n) { return String(n).toLowerCase().replace(/\s+/g, ' ').trim(); }
    function cari(nama) { return state.barang.filter(function (b) { return kunci(b.nama) === kunci(nama); })[0] || null; }
    function harga(teks) { var n = A.bacaNominal(String(teks).trim())[0]; return n === null || n < 0 ? null : n; }
    function ketUntung(beli, jual) {
      var u = jual - beli;
      return u > 0 ? 'untung ' + rp(u) : u < 0 ? 'rugi ' + rp(-u) : 'tanpa untung';
    }
    function simpanBarang(nama, beli, jual) {   // nama yang sama = harga diperbarui
      var b = cari(nama), baru = !b;
      if (baru) { b = { id: A.newId('b'), nama: nama.slice(0, 60), beli: beli, jual: jual }; state.barang.push(b); }
      else { b.beli = beli; b.jual = jual; }
      return (baru ? 'Barang ditambah: ' : 'Harga diperbarui: ') + b.nama + '\nBeli ' + rp(beli) + ' · jual ' + rp(jual) + ' · ' + ketUntung(beli, jual);
    }

    /* Chat: "barang chiki beli 1500 jual 2000", boleh beberapa baris.
       Mengembalikan teks balasan, atau null kalau pesan bukan perintah barang (mis. "barang rusak 10rb"). */
    function perintah(teks) {
      var baris = teks.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
      var ini = function (s) { return /^barang\s/i.test(s) && /\bbeli\b/i.test(s) && /\bjual\b/i.test(s); };
      if (!baris.some(ini)) return null;
      return baris.map(function (s) {
        if (!/^barang\s/i.test(s)) s = 'barang ' + s;
        var m = POLA.exec(s), beli = m && harga(m[2]), jual = m && harga(m[3]);
        if (!m || beli === null || jual === null) return 'Tidak terbaca: ' + s + '\nContoh: barang chiki beli 1500 jual 2000';
        return simpanBarang(m[1].trim(), beli, jual);
      }).join('\n');
    }

    /* Daftar di panel Barang */
    function render() {
      var el = $('#brgDaftar'), q = kunci($('#brgCari').value);
      var daftar = state.barang.filter(function (b) { return kunci(b.nama).indexOf(q) >= 0; })
        .sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
      el.textContent = '';
      $('#brgJumlah').textContent = state.barang.length + ' barang';
      if (!daftar.length) {
        el.append(h('div', { class: 'empty', text: state.barang.length ? 'Tidak ada barang yang cocok.' : 'Belum ada barang. Tekan "+ Barang", atau ketik di Catat: barang chiki beli 1500 jual 2000' }));
        return;
      }
      daftar.forEach(function (b) {
        el.append(h('button', { type: 'button', class: 'tx ' + (b.jual < b.beli ? 't-Pengeluaran' : 't-Pemasukan'), onclick: function () { buka(b.id); } },
          h('span', { class: 'dot t' }),
          h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: b.nama }), h('div', { class: 'row-sub', text: 'Beli ' + rp(b.beli) + ' · ' + ketUntung(b.beli, b.jual) })),
          h('span', { class: 'amt', text: rp(b.jual) })));
      });
    }

    /* Lembar tambah / ubah */
    function pratinjau() {
      var beli = harga($('#bBeli').value), jual = harga($('#bJual').value);
      $('#bUntung').textContent = beli === null || jual === null ? 'Boleh ditulis 1500 atau 1,5rb.' : 'Per satuan: ' + ketUntung(beli, jual);
    }
    function buka(id) {
      var b = state.barang.filter(function (x) { return x.id === id; })[0] || null;
      sunting = b ? b.id : null; hapusSiap = false;
      $('#bTitle').textContent = b ? 'Ubah barang' : 'Barang baru';
      $('#bNama').value = b ? b.nama : ''; $('#bBeli').value = b ? String(b.beli) : ''; $('#bJual').value = b ? String(b.jual) : '';
      $('#bHapus').hidden = !b; $('#bHapus').textContent = 'Hapus'; $('#bHapus').classList.remove('armed');
      pratinjau(); $('#scrimB').hidden = false; $('#bNama').focus();
    }
    function tutup() { $('#scrimB').hidden = true; sunting = null; }

    $('#brgTambah').addEventListener('click', function () { buka(null); });
    $('#brgCari').addEventListener('input', render);
    $('#bBeli').addEventListener('input', pratinjau);
    $('#bJual').addEventListener('input', pratinjau);
    $('#bTutup').addEventListener('click', tutup);
    $('#scrimB').addEventListener('click', function (e) { if (e.target === $('#scrimB')) tutup(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('#scrimB').hidden) tutup(); });
    $('#bHapus').addEventListener('click', function () {
      if (!hapusSiap) { hapusSiap = true; this.textContent = 'Yakin hapus?'; this.classList.add('armed'); return; }
      state.barang = state.barang.filter(function (x) { return x.id !== sunting; });
      tutup(); A.simpan(); render(); A.toast('Barang dihapus');
    });
    $('#bForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var nama = $('#bNama').value.replace(/\s+/g, ' ').trim(), beli = harga($('#bBeli').value), jual = harga($('#bJual').value);
      if (!nama || beli === null || jual === null) { A.toast('Isi nama, harga beli, dan harga jual'); return; }
      var lain = cari(nama);
      if (lain && lain.id !== sunting) { A.toast('Nama barang itu sudah ada'); return; }
      var b = state.barang.filter(function (x) { return x.id === sunting; })[0];
      if (b) { b.nama = nama; b.beli = beli; b.jual = jual; } else simpanBarang(nama, beli, jual);
      tutup(); A.simpan(); render(); A.toast('Barang tersimpan');
    });

    return { perintah: perintah, render: render };
  }
};
