/* Modul Dagang: daftar barang (nama, harga beli, harga jual).
   app.js memanggil pasang() sekali, lalu memakai perintah() dan render(). */
window.SipealBarang = {
  pasang: function (A) {
    'use strict';
    var h = A.h, $ = A.$, rp = A.rp, state = A.state;
    var sunting = null, hapusSiap = false, stokAwalForm = '';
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

    /* Stok dihitung dari catatan (kulakan menambah, penjualan mengurangi), jadi "Batalkan" otomatis mengembalikannya.
       b.awal = angka dasar; null berarti stok barang ini belum dicatat. */
    var BATAS = 5;
    function gerak(id) { return state.tx.concat(state.bon).reduce(function (a, t) { return t.j && t.j.b === id ? a + (t.j.masuk ? t.j.q : -t.j.q) : a; }, 0); }
    function stok(b) { return typeof b.awal === 'number' ? b.awal + gerak(b.id) : null; }
    function batas(b) { return typeof b.min === 'number' ? b.min : BATAS; }
    function menipis(b) { var s = stok(b); return s !== null && s <= batas(b); }
    function setStok(b, n) { b.awal = n - gerak(b.id); }
    function mulaiLacak(b) { if (typeof b.awal !== 'number') setStok(b, 0); }   // penjualan sebelum stok dicatat tidak ikut dikurangkan
    function ketStok(b) { var s = stok(b); return s === null ? 'stok belum diisi' : s < 0 ? 'stok minus ' + (-s) + ' (ada kulakan yang belum dicatat?)' : (menipis(b) ? 'stok menipis: ' : 'stok ') + s; }
    function pisah(teks) { return teks.split(/\n|;|,(?!\d)|(?<!\d),|\s+dan\s+/i).map(kunci).filter(Boolean); }
    function namaTerurut() { return state.barang.slice().sort(function (a, b) { return b.nama.length - a.nama.length; }); }
    function awalan(s) { return namaTerurut().filter(function (b) { return s.indexOf(kunci(b.nama) + ' ') === 0; })[0] || null; }

    /* "stok chiki 40" = stok di rak sekarang 40 */
    function perintahStok(teks) {
      if (!/^stok\s/i.test(teks)) return null;
      var balas = [], ubah = [], kena = false;
      pisah(teks).forEach(function (s) {
        s = s.replace(/^stok /, '');
        var b = awalan(s), r = b ? s.slice(kunci(b.nama).length + 1) : '';
        if (b && /^\d{1,4}$/.test(r)) { kena = true; ubah.push([b, +r]); return; }
        var x = /^([a-z].*?) \d{1,2}$/.exec(s);
        if (x) { kena = true; balas.push('"' + x[1] + '" tidak ada di daftar barang.'); }
      });
      if (!kena) return null;
      ubah.forEach(function (u) { setStok(u[0], u[1]); balas.push('Stok ' + u[0].nama + ' sekarang ' + u[1]); });
      return balas.join('\n');
    }

    /* "kulakan chiki 40 60rb"            40 satuan, total bayar 60rb
       "kulakan chiki 2 dus isi 40 120rb" 2 dus, isi 40 per dus, total bayar 120rb (isi diingat, lain kali boleh dihilangkan)
       Barang baru: tambahkan "jual 2000" di belakang. Harga beli per satuan = total bayar / jumlah satuan. */
    var KEMASAN = { dus: 'dus', kardus: 'dus', karton: 'dus', box: 'dus', pak: 'pak', pack: 'pak', bal: 'bal', renteng: 'renteng', rtg: 'renteng', slop: 'slop', krat: 'krat', ikat: 'ikat', karung: 'karung', sak: 'karung', lusin: 'lusin', kodi: 'kodi' };
    var ISI_TETAP = { lusin: 12, kodi: 20 };
    var UNIT = Object.keys(KEMASAN).join('|');
    var RINCI = new RegExp('^(\\d{1,4})(?: ?(pcs|biji|buah|' + UNIT + ')(?![a-z]))?(?: (?:isi|@) ?(\\d{1,4}))?(?: (?:total |harga )?(?:rp ?)?(\\d[\\d.,]*(?: ?(?:rb|ribu|k|jt|juta))?))?$');
    function kulak(teks) {
      if (!/^\s*kulak(an)?\s/i.test(teks)) return null;
      var hasil = [], galat = null, salah = false, dicoba = false;
      pisah(teks).forEach(function (s) {
        s = s.replace(/^kulak(an)? /, '');
        var jualBaru = null, x = / jual (?:rp ?)?(\d[\d.,]*(?: ?(?:rb|ribu|k|jt|juta))?)$/.exec(s);
        if (x) { jualBaru = harga(x[1]); s = s.slice(0, x.index); }
        var b = awalan(s), nama = b ? b.nama : '', r = b ? s.slice(kunci(b.nama).length + 1) : '', baru = false;
        if (!b) {
          x = new RegExp('^([a-z].*?) (\\d{1,4}(?: ?(?:pcs|biji|buah|' + UNIT + ')(?![a-z]).*| \\d.*))$').exec(s);
          if (x) { nama = x[1]; r = x[2]; baru = true; }
        }
        var m = nama && RINCI.exec(r);
        if (!m) {
          salah = true;
          if (b && /^\d+(?!\d|[.,]| ?(rb|ribu|k|jt|juta)\b)/.test(r)) dicoba = true;
          return;
        }
        var unit = KEMASAN[m[2]] || null, isi = 1;
        if (unit) {
          isi = +m[3] || ISI_TETAP[unit] || (b && b.isi && b.isi[unit]) || 0;
          if (!isi) {
            galat = galat || 'Belum dicatat: 1 ' + unit + ' ' + nama + ' isi berapa?\nContoh: kulakan ' + nama + ' ' + m[1] + ' ' + unit + ' isi 40 ' + (m[4] || '60rb') + (baru ? ' jual 2000' : '') + '\nCukup sekali, lain kali isinya diingat.';
            salah = true; return;
          }
        }
        var q = +m[1] * isi, total = m[4] ? harga(m[4]) : (b ? q * b.beli : null);
        if (baru && (jualBaru === null || !total)) {
          galat = galat || 'Belum dicatat: "' + nama + '" belum ada di daftar barang.\nTulis total bayar dan harga jual satuannya, contoh:\nkulakan ' + nama + ' 1 dus isi 40 60rb jual 2000';
          salah = true; return;
        }
        if (!(q > 0) || !(total > 0) || (m[4] && total < 100)) { salah = true; dicoba = true; return; }
        dicoba = true;
        if (baru) b = { id: A.newId('b'), nama: nama.slice(0, 60), beli: Math.round(total / q), jual: jualBaru };
        hasil.push({ b: b, q: q, total: total, baru: baru, jual: jualBaru, unit: unit, n: +m[1], isi: isi });
      });
      if (hasil.length && !salah) return { baris: hasil };
      if (galat) return { galat: galat };
      if (dicoba) return { galat: 'Belum dicatat: ada bagian yang tidak terbaca.\nContoh: kulakan chiki 2 dus isi 40 120rb\natau: kulakan chiki 40 60rb, sabun 10 30rb' };
      return null;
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

    /* Penjualan lewat chat: "chiki 3, sabun 1" atau "jual chiki".
       Hasil: null (bukan penjualan barang), { galat: teks } (tidak ada yang dicatat), atau { baris: [{ b, q }] }. */
    function jual(teks) {
      var pakaiJual = /^\s*jual\s+/i.test(teks);
      var bagian = teks.split(/\n|;|,(?!\d)|(?<!\d),|\s+dan\s+/i).map(function (s) { return kunci(s).replace(/^jual /, ''); }).filter(Boolean);
      var daftar = state.barang.slice().sort(function (a, b) { return b.nama.length - a.nama.length; });
      var hasil = [], utuh = true, dicoba = false, asing = null;
      bagian.forEach(function (s) {
        var sisa = s;
        while (sisa) {
          var cocok = null, q = 0, lanjut = '';
          daftar.some(function (b) {
            var n = kunci(b.nama), r, m;
            if (sisa !== n && sisa.indexOf(n + ' ') !== 0) return false;
            r = sisa.slice(n.length).trim();
            m = /^(\d{1,3})(?: ?(?:pcs|biji|buah))?(?= |$)(?! ?(?:rb|ribu|k|jt|juta)\b)/.exec(r);
            if (m && +m[1] > 0) { cocok = b; q = +m[1]; lanjut = r.slice(m[0].length).trim(); dicoba = true; return true; }
            if (!r && pakaiJual) { cocok = b; q = 1; return true; }
            return false;
          });
          if (!cocok) break;
          hasil.push({ b: cocok, q: q }); sisa = lanjut;
        }
        if (sisa) { utuh = false; var x = /^([a-z].*?) \d{1,2}$/.exec(sisa); if (x && !asing) asing = x[1]; }
      });
      if (hasil.length && utuh) return { baris: hasil };
      if (asing) return { galat: 'Belum dicatat: "' + asing + '" tidak ada di daftar barang.\nTambah dulu, contoh: barang ' + asing + ' beli 1500 jual 2000' };
      if (dicoba) return { galat: 'Belum dicatat: ada bagian yang tidak terbaca.\nTulis barang saja, contoh: chiki 3, sabun 1\nBiaya atau nominal dikirim terpisah.' };
      return null;
    }

    /* Daftar di panel Barang */
    function render() {
      var el = $('#brgDaftar'), q = kunci($('#brgCari').value);
      var daftar = state.barang.filter(function (b) { return kunci(b.nama).indexOf(q) >= 0; })
        .sort(function (a, b) { return a.nama.localeCompare(b.nama, 'id'); });
      el.textContent = '';
      var tipis = state.barang.filter(menipis).length;
      $('#brgJumlah').textContent = state.barang.length + ' barang' + (tipis ? ' · ' + tipis + ' menipis' : '');
      daftar.sort(function (a, b) { return menipis(b) - menipis(a); });
      if (!daftar.length) {
        el.append(h('div', { class: 'empty', text: state.barang.length ? 'Tidak ada barang yang cocok.' : 'Belum ada barang. Tekan "+ Barang", atau ketik di Catat: barang chiki beli 1500 jual 2000' }));
        return;
      }
      daftar.forEach(function (b) {
        el.append(h('button', { type: 'button', class: 'tx ' + (b.jual < b.beli ? 't-Pengeluaran' : 't-Pemasukan'), onclick: function () { buka(b.id); } },
          h('span', { class: 'dot t' }),
          h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: b.nama }), h('div', { class: 'row-sub', text: 'Beli ' + rp(b.beli) + ' · ' + ketUntung(b.beli, b.jual) }),
            h('div', { class: menipis(b) ? 'warn' : 'row-sub', text: ketStok(b) })),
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
      $('#bStok').value = b && stok(b) !== null ? String(stok(b)) : ''; $('#bMin').value = b ? String(batas(b)) : String(BATAS);
      stokAwalForm = $('#bStok').value;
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
      if (b) { b.nama = nama; b.beli = beli; b.jual = jual; } else { simpanBarang(nama, beli, jual); b = cari(nama); }
      var s = $('#bStok').value.trim(), min = parseInt($('#bMin').value, 10);
      b.min = min >= 0 ? min : BATAS;
      if (s !== stokAwalForm) { if (s === '') b.awal = null; else if (/^-?\d+$/.test(s)) setStok(b, +s); }
      tutup(); A.simpan(); render(); A.toast('Barang tersimpan');
    });

    return { awalan: awalan, perintah: function (t) { return perintahStok(t) || perintah(t); }, jual: jual, kulak: kulak, render: render, mulaiLacak: mulaiLacak, menipis: menipis, ketStok: ketStok };
  }
};
