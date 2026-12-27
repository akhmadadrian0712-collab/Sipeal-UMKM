/* Modul Dagang: bon (utang pelanggan).
   state.bon berisi bon yang dibuat; pembayaran adalah transaksi biasa yang punya field "bon" (nama pelanggan).
   Sisa utang = total bon - total pembayaran, jadi "Batalkan" atau hapus otomatis membetulkan sisanya. */
window.SipealBon = {
  pasang: function (A) {
    'use strict';
    var h = A.h, $ = A.$, rp = A.rp, state = A.state;
    var buka = {};

    function kunci(n) { return String(n).toLowerCase().replace(/\s+/g, ' ').trim(); }
    function judul(n) { return n.replace(/\S+/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }); }
    function orang() {
      var peta = {};
      function ambil(n) { var k = kunci(n); return peta[k] || (peta[k] = { kunci: k, nama: n, utang: 0, bayar: 0, riwayat: [] }); }
      state.bon.forEach(function (b) { var o = ambil(b.nama); o.utang += b.jumlah; o.riwayat.push({ bon: b }); });
      state.tx.forEach(function (t) { if (t.bon) { var o = ambil(t.bon); o.bayar += t.jumlah; o.riwayat.push({ tx: t }); } });
      return Object.keys(peta).map(function (k) { var o = peta[k]; o.sisa = o.utang - o.bayar; return o; });
    }
    function cari(nama) { var k = kunci(nama); return orang().filter(function (o) { return o.kunci === k; })[0] || null; }

    var CONTOH = 'Contoh:\nbon Bu Sri 15rb\nbon Bu Sri chiki 3\nbayar bon Bu Sri 10rb\nlunas Bu Sri';
    var AWAL = /^(bon|bayar bon|lunas bon|lunas|pelunasan bon|pelunasan)(\s|$)/i;

    /* "Bu Sri chiki 3, sabun 1" -> nama = bagian sebelum barang pertama yang dikenal */
    function barangBon(isi) {
      var kata = isi.split(' '), i, x;
      for (i = 1; i < kata.length; i++) {
        x = A.jual(kata.slice(i).join(' '));
        if (x && x.baris) return { nama: kata.slice(0, i).join(' '), baris: x.baris };
        if (x && x.galat && A.awalanBarang(kata.slice(i).join(' '))) return { galat: x.galat };
      }
      return null;
    }

    function satu(s, sisaSementara) {
      var m = AWAL.exec(s), jenis = m[1].toLowerCase(), isi = s.slice(m[0].length).trim(), n, x, o, k, jumlah;
      var angka = /^(.+?)\s+((?:rp ?)?\d[\d.,]*(?: ?(?:rb|ribu|k|jt|juta))?)$/i.exec(isi);
      if (!isi) return { galat: 'Nama pelanggan belum ditulis. ' + CONTOH };
      if (jenis === 'bon') {
        o = cari(isi); if (o) return { info: 'Sisa bon ' + o.nama + ': ' + rp(o.sisa) };
        x = barangBon(isi);
        if (x) {
          if (x.galat) return x;
          return { bon: x.baris.map(function (r) { return { nama: judul(x.nama), ket: r.b.nama + ' × ' + r.q, jumlah: r.q * r.b.jual, j: { b: r.b.id, q: r.q, beli: r.b.beli, jual: r.b.jual } }; }), barang: x.baris };
        }
        if (A.awalanBarang(isi)) return { galat: 'Nama pelanggan belum ditulis. Contoh: bon Bu Sri chiki 3' };
        if (!angka) return { galat: 'Nominal belum ditulis. ' + CONTOH };
        if (/[,;]|\d\s*(rb|ribu|k|jt|juta)\b|\d{4}/i.test(angka[1])) return { galat: 'Tulis satu nama dan satu nominal per baris. Biaya dikirim terpisah.' };
        jumlah = A.bacaNominal(angka[2])[0];
        if (!(jumlah >= 100)) return { galat: 'Nominal tidak terbaca atau barang belum terdaftar: ' + s + '\n' + CONTOH };
        return { bon: [{ nama: judul(angka[1]), ket: '', jumlah: jumlah, j: null }] };
      }
      /* pembayaran; "lunas" tanpa nominal = bayar semua sisanya */
      if (cari(isi)) angka = null;   // nama yang berakhiran angka, mis. "Pak RT 03"
      var nama = angka ? angka[1] : isi;
      o = cari(nama);
      if (!o) {
        if (/^\d/.test(isi)) return { galat: 'Tulis juga nama pelanggannya. ' + CONTOH };
        return { galat: '"' + nama + '" tidak punya bon.' };
      }
      k = o.kunci;
      if (!(k in sisaSementara)) sisaSementara[k] = o.sisa;
      if (!angka && !/^(lunas|pelunasan)/.test(jenis)) return { galat: 'Nominal belum ditulis. Contoh: bayar bon ' + o.nama + ' 10rb (atau: lunas ' + o.nama + ')' };
      jumlah = angka ? A.bacaNominal(angka[2])[0] : sisaSementara[k];
      if (sisaSementara[k] <= 0) return { galat: 'Bon ' + o.nama + ' sudah lunas.' };
      if (!(jumlah > 0)) return { galat: 'Nominal tidak terbaca: ' + s };
      if (jumlah > sisaSementara[k]) return { galat: 'Pembayaran ' + rp(jumlah) + ' melebihi sisa bon ' + o.nama + ' (' + rp(sisaSementara[k]) + ').' };
      sisaSementara[k] -= jumlah;
      return { bayar: { nama: o.nama, jumlah: jumlah } };
    }

    /* null = bukan pesan bon; { galat } = tidak ada yang dicatat; { info }; { hasil: [...] } */
    function baca(teks) {
      var baris = teks.split(/\r?\n/).map(function (s) { return s.replace(/\s+/g, ' ').trim(); }).filter(Boolean);
      if (!baris.some(function (s) { return AWAL.test(s); })) return null;
      var sisa = {}, hasil = [], info = [], i, r;
      for (i = 0; i < baris.length; i++) {
        if (!AWAL.test(baris[i])) return { galat: 'Belum dicatat. Kirim bon terpisah dari catatan lain.\n' + CONTOH };
        r = satu(baris[i], sisa);
        if (r.galat) return { galat: 'Belum dicatat: ' + r.galat };
        if (r.info) info.push(r.info); else hasil.push(r);
      }
      return hasil.length ? { hasil: hasil } : { info: info.join('\n') };
    }

    function render() {
      var el = $('#bonDaftar'), daftar = orang().sort(function (a, b) { return b.sisa - a.sisa || a.kunci.localeCompare(b.kunci, 'id'); });
      var total = daftar.reduce(function (a, o) { return a + Math.max(0, o.sisa); }, 0), n = daftar.filter(function (o) { return o.sisa > 0; }).length;
      $('#bonJumlah').textContent = n + ' orang belum lunas';
      $('#bonTotal').textContent = rp(total);
      el.textContent = '';
      if (!daftar.length) { el.append(h('div', { class: 'empty', text: 'Belum ada bon. Ketik di Catat: bon Bu Sri 15rb' })); return; }
      daftar.forEach(function (o) {
        var d = h('details', { class: 'bon-orang' },
          h('summary', {}, h('span', { class: 'bon-nama', text: o.nama }), h('span', { class: 'amt' + (o.sisa > 0 ? '' : ' in'), text: o.sisa > 0 ? rp(o.sisa) : o.sisa < 0 ? 'Lebih bayar ' + rp(-o.sisa) : 'Lunas' })),
          h('ul', { class: 'rows' }, o.riwayat.sort(function (a, b) { return (b.bon || b.tx).t - (a.bon || a.tx).t; }).map(function (r) {
            var x = r.bon || r.tx;
            return h('li', { class: 'row ' + (r.bon ? 't-Tagihan' : 't-Pemasukan') }, h('span', { class: 'dot t' }),
              h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: r.bon ? (x.ket || 'Bon') : 'Bayar' }), h('div', { class: 'row-sub', text: A.labelHari(x.tgl) })),
              h('div', { class: 'bon-kanan' }, h('span', { class: 'amt' + (r.bon ? '' : ' in'), text: (r.bon ? '' : '−') + rp(x.jumlah) }),
                h('button', { type: 'button', class: 'link-btn', text: 'Hapus', onclick: function () {
                  if (this.textContent === 'Hapus') { this.textContent = 'Yakin?'; return; }
                  if (r.bon) state.bon = state.bon.filter(function (y) { return y.id !== x.id; }); else state.tx = state.tx.filter(function (y) { return y.id !== x.id; });
                  A.simpan(); A.renderAll(); A.toast('Dihapus');
                } })));
          })),
          o.sisa > 0 ? h('button', { type: 'button', class: 'btn primary', text: 'Terima pembayaran', onclick: function () { A.isiChat('bayar bon ' + o.nama + ' '); } }) : null);
        d.open = !!buka[o.kunci];
        d.addEventListener('toggle', function () { buka[o.kunci] = d.open; });
        el.append(d);
      });
    }

    return { baca: baca, render: render, sisa: function (nama) { var o = cari(nama); return o ? o.sisa : 0; } };
  }
};
