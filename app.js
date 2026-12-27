/* Sipeal Usaha: inti aplikasi (dompet, chat, ringkasan, analisis). */
(function () {
  'use strict';

  /* ================= Kategori dan kata kunci: diatur di dagang.js ================= */
  var M = window.SipealModul;
  var TIPE = M.TIPE;
  var URUT_TIPE = ['Pengeluaran', 'Tagihan', 'Tabungan', 'Pemasukan'];
  var TRIGGER_TABUNGAN = M.TRIGGER_TABUNGAN, SUB_TABUNGAN = M.SUB_TABUNGAN, SUB_PEMASUKAN = M.SUB_PEMASUKAN;
  var TRIGGER_PEMASUKAN_LAIN = M.TRIGGER_PEMASUKAN_LAIN, SUB_TAGIHAN = M.SUB_TAGIHAN, SUB_PENGELUARAN = M.SUB_PENGELUARAN;
  var MAKS_ITEM = 20;

  /* ================= Pembaca pesan  ================= */
  function nominalJelas(angka) {
    var a = angka.replace(/[.,]+$/, '');
    return /^\d{4,}$/.test(a) || /^\d{1,3}([.,]\d{3})+$/.test(a);
  }
  function bacaNominal(teks) {
    var nominal, m = teks.match(/(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)\b/i);
    if (m) {
      var angka = parseFloat(m[1].replace(',', '.'));
      var satuan = m[2].toLowerCase();
      nominal = Math.round(angka * ((satuan === 'jt' || satuan === 'juta') ? 1000000 : 1000));
    } else {
      var re = /\d[\d.,]*/g, pertama = null, jelas = null, x;
      while ((x = re.exec(teks)) !== null) {
        if (!pertama) pertama = x;
        if (!jelas && nominalJelas(x[0])) jelas = x;
      }
      m = jelas || pertama;
      if (!m) return [null, teks];
      nominal = parseInt(m[0].replace(/[.,]/g, ''), 10);
    }
    var sisa = teks.slice(0, m.index) + ' ' + teks.slice(m.index + m[0].length);
    return [nominal, sisa.replace(/\s+/g, ' ').trim()];
  }
  function normal(teks) { return ' ' + teks.toLowerCase().replace(/[^a-z0-9/]+/g, ' ').trim() + ' '; }
  function cocok(t, daftar) { return daftar.some(function (k) { return t.indexOf(' ' + k + ' ') !== -1; }); }
  function cariSub(t, kamus) {
    var subs = Object.keys(kamus);
    for (var i = 0; i < subs.length; i++) if (cocok(t, kamus[subs[i]])) return subs[i];
    return null;
  }
  function tentukanKategori(ket) {
    var t = normal(ket), sub;
    if (cocok(t, TRIGGER_TABUNGAN)) return ['Tabungan', cariSub(t, SUB_TABUNGAN) || M.TABUNGAN_BAWAAN];
    sub = cariSub(t, SUB_PEMASUKAN);
    if (sub) return ['Pemasukan', sub];
    if (cocok(t, TRIGGER_PEMASUKAN_LAIN)) return ['Pemasukan', 'Lainnya'];
    sub = cariSub(t, SUB_TAGIHAN);
    if (sub) return ['Tagihan', sub];
    return ['Pengeluaran', cariSub(t, SUB_PENGELUARAN) || 'Lainnya'];
  }
  function judul(teks) { return teks.replace(/\S+/g, function (w) { return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(); }); }
  function bersihkan(ket) {
    return ket.replace(/^[\s,;&+]+/, '').replace(/^(dan|sama|terus|trus)\s+/i, '').replace(/[\s,;&+]+$/, '').trim();
  }
  function pecahBaris(baris) {
    var re = /(\d+(?:[.,]\d+)?)\s*(rb|ribu|k|jt|juta)\b|\d[\d.,]*/gi, akhir = [], m;
    while ((m = re.exec(baris)) !== null) {
      if (m[2] !== undefined || nominalJelas(m[0])) akhir.push(m.index + m[0].length);
    }
    if (akhir.length < 2) return [baris];
    var hasil = [], awal = 0;
    akhir.forEach(function (a, i) {
      hasil.push(baris.slice(awal, i === akhir.length - 1 ? baris.length : a));
      awal = a;
    });
    return hasil;
  }
  function pecahPesan(teks) {
    var item = [], gagal = [];
    teks.split(/\r?\n/).forEach(function (baris) {
      baris = baris.trim();
      if (!baris) return;
      pecahBaris(baris).forEach(function (bagian) {
        var h = bacaNominal(bagian);
        if (h[0] === null || h[0] <= 0) gagal.push(bagian.trim());
        else item.push([h[0], bersihkan(h[1])]);
      });
    });
    return { item: item, gagal: gagal };
  }

  /* ================= Tanggal & format ================= */
  var HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  var BLN_PENDEK = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  var BLN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function hariIni() { return iso(new Date()); }
  function dariIso(s) { var p = s.split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
  function tambahHari(s, n) { var d = dariIso(s); d.setDate(d.getDate() + n); return iso(d); }
  function geserBulan(key, n) { var p = key.split('-').map(Number); var d = new Date(p[0], p[1] - 1 + n, 1); return d.getFullYear() + '-' + pad(d.getMonth() + 1); }
  function labelBulan(key) { var p = key.split('-').map(Number); return BLN_PANJANG[p[1] - 1] + ' ' + p[0]; }
  function labelHari(s) { var d = dariIso(s); return HARI[d.getDay()] + ', ' + d.getDate() + ' ' + BLN_PENDEK[d.getMonth()]; }
  function labelPendek(s) { var d = dariIso(s); return d.getDate() + ' ' + BLN_PENDEK[d.getMonth()]; }
  function rp(n) { return 'Rp' + String(Math.round(Math.abs(n))).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
  function rpTanda(n) { return (n < 0 ? '−' : '') + rp(n); }
  function persen(a, b) { return b > 0 ? Math.round(a / b * 100) + '%' : '–'; }
  /* ================= Dompet ================= */
  var NS = 'http://www.w3.org/2000/svg';
  var JENIS = [['cash', 'Cash'], ['ewallet', 'E-Wallet'], ['bank', 'Bank'], ['tabungan', 'Tabungan'], ['lain', 'Lainnya']];
  var WARNA = [['hijau', '#1B9A70', '#0B5F46'], ['ungu', '#7C5CF6', '#4A30C4'], ['jingga', '#E0731B', '#A9450A'], ['biru', '#3B82F0', '#1D4FB8'],
               ['merah muda', '#E34A82', '#A52259'], ['teal', '#12A0AE', '#0A6573'], ['tinta', '#4A5A78', '#1B2438'], ['emas', '#C28B0B', '#80560A']];
  var IKON = {
    cash: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5h.01M18 14.5h.01"/>',
    ewallet: '<rect x="3" y="6.5" width="18" height="13" rx="3.2"/><path d="M5.5 6.5l10-3.2a1.5 1.5 0 0 1 1.9 1v2.2M15.5 13.2h2.4"/>',
    bank: '<path d="M3 9.5L12 4l9 5.5M5.5 11v6.5M10 11v6.5M14 11v6.5M18.5 11v6.5M3 20h18"/>',
    tabungan: '<path d="M5 12.6c0-3.1 3-5.6 7-5.6s7 2.5 7 5.6c0 1.6-.8 3-2 3.8V19h-3v-1.6h-4V19H7v-2.6c-1.2-.8-2-2.200-2-3.800z"/><path d="M15.300 12.300h.01M9.500 4.500l1.600 2.500M3 11.500c.700 0 1.200.5 1.200 1.200"/>',
    lain: '<path d="M12 3.500l9 4.800-9 4.800-9-4.800zM3 12.500l9 4.800 9-4.800M3 16.500l9 4.800 9-4.800"/>'
  };
  var DEFAULT_DOMPET = M.DOMPET;
  var CHIPS = M.CHIPS;
  function salinDompet() { return DEFAULT_DOMPET.map(function (d) { return { id: d.id, nama: d.nama, jenis: d.jenis, warna: d.warna, saldoAwal: d.saldoAwal }; }); }
  function warnaDari(nama) { return WARNA.filter(function (w) { return w[0] === nama; })[0] || WARNA[6]; }
  function jenisSah(j) { return JENIS.some(function (x) { return x[0] === j; }) ? j : 'lain'; }
  function rapikanDompet(d) {
    return { id: String(d.id), nama: String(d.nama).slice(0, 24) || 'Dompet', jenis: jenisSah(d.jenis), warna: warnaDari(d.warna)[0], saldoAwal: Math.max(0, Math.round(Number(d.saldoAwal) || 0)) };
  }
  function ikon(jenis, ukuran) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', String(ukuran || 18)); s.setAttribute('height', String(ukuran || 18));
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = IKON[jenis] || IKON.lain;   // teks tetap (bukan masukan pengguna)
    return s;
  }
  function gradien(d) { var w = warnaDari(d.warna); return 'linear-gradient(135deg,' + w[1] + ',' + w[2] + ')'; }

  /* ================= Data ================= */
  var KEY = 'sipeal.umkm.v1';   // wajib beda dari Sipeal pribadi: keduanya berbagi alamat github.io
  var state = { tx: [], barang: [], bon: [], dompet: salinDompet(), chats: {}, aktif: 'w-cash', lingkup: 'dompet', contoh: false, bulan: hariIni().slice(0, 7), nol: {}, catTipe: 'Pengeluaran', an: { q: '', tipe: 'Pengeluaran', rentang: 6, kat: '', banyak: 40 }, edit: null, editD: null };
  var idSeq = 0;
  function newId(p) { idSeq++; return p + Date.now().toString(36) + idSeq + Math.random().toString(36).slice(2, 5); }

  function dompetById(id) { return state.dompet.filter(function (d) { return d.id === id; })[0] || null; }
  function dompetAktif() { return dompetById(state.aktif) || state.dompet[0]; }
  function dw(t) { return dompetById(t.w) ? t.w : state.dompet[0].id; }          // dompet pemilik transaksi (cadangan: dompet pertama)
  function dke(t) { return t.ke && dompetById(t.ke) ? t.ke : ''; }              // tujuan transfer
  function idLingkup() { return state.lingkup === 'semua' ? null : dompetAktif().id; }

  function paket() {
    var chats = {};
    Object.keys(state.chats).forEach(function (k) { if (Array.isArray(state.chats[k])) chats[k] = state.chats[k].slice(-60); });
    return JSON.stringify({ v: 2, tx: state.tx, barang: state.barang, bon: state.bon, dompet: state.dompet, chats: chats, aktif: state.aktif, lingkup: state.lingkup, contoh: state.contoh, nol: state.nol });
  }
  function simpanLokal() { try { localStorage.setItem(KEY, paket()); } catch (e) {} }
  function simpan() { simpanLokal(); if (window.SipealAwan) window.SipealAwan.dorong(); }
  function muat() {
    var o = null, raw;
    try {
      raw = localStorage.getItem(KEY);
      if (raw) o = JSON.parse(raw);
    } catch (e) { o = null; }
    if (!o || !Array.isArray(o.tx)) return false;
    state.tx = o.tx; state.tx.forEach(function (t) { if (!t.w) t.w = 'w-cash'; });
    var dm = Array.isArray(o.dompet) ? o.dompet.filter(function (d) { return d && typeof d.id === 'string' && typeof d.nama === 'string'; }) : [];
    state.dompet = dm.length ? dm.map(rapikanDompet) : salinDompet();
    state.chats = o.chats && typeof o.chats === 'object' ? o.chats : {};
    state.aktif = dompetById(o.aktif) ? o.aktif : state.dompet[0].id;
    state.lingkup = o.lingkup === 'semua' ? 'semua' : 'dompet';
    state.contoh = !!o.contoh;
    state.nol = o.nol && typeof o.nol === 'object' ? o.nol : {};
    state.barang = Array.isArray(o.barang) ? o.barang : [];
    state.bon = Array.isArray(o.bon) ? o.bon : [];
    return true;
  }
  function resetLokal() {
    state.tx = []; state.barang = []; state.bon = []; state.dompet = salinDompet(); state.chats = {}; state.aktif = 'w-cash'; state.lingkup = 'dompet'; state.contoh = false; state.nol = {};
    simpanLokal(); renderAll();
  }
  function buatTx(o) {
    return { id: newId('t'), tgl: o.tgl, nama: o.nama, tipe: o.tipe, sub: o.sub, jumlah: o.jumlah, t: Date.now() + (idSeq / 1000), contoh: !!o.contoh, w: o.w || 'w-cash', ke: o.ke || '', j: o.j || null, bon: o.bon || '' };
  }
  function isiContoh() {
    var now = new Date(), hari = now.getDate(), bulanIni = iso(now).slice(0, 7), bulanLalu = geserBulan(bulanIni, -1), C = 'w-cash', E = 'w-ewallet', T = 'w-tabungan';
    function d(h) { return bulanIni + '-' + pad(Math.min(h, hari)); }
    function dl(h) { return bulanLalu + '-' + pad(h); }
    var daftar = M.contoh(d, dl, C, E, T);
    state.tx = daftar.map(function (r) { return buatTx({ tgl: r[0], nama: r[1], tipe: r[2], sub: r[3], jumlah: r[4], w: r[5], ke: r[6], contoh: true }); });
    state.contoh = true;
  }
  function sambutan() { return { id: newId('m'), role: 'bot', kind: 'sambutan' }; }
  function chat() {
    var k = dompetAktif().id, c = state.chats[k];
    if (!Array.isArray(c) || !c.length) c = state.chats[k] = [sambutan()];
    return c;
  }

  /* ================= Hitungan ================= */
  function efek(t, wid) {   // pengaruh transaksi terhadap saldo dompet wid (null = gabungan semua dompet)
    if (t.tipe === 'Transfer') {
      if (wid === null) return 0;
      return (dw(t) === wid ? -t.jumlah : 0) + (dke(t) === wid ? t.jumlah : 0);
    }
    if (wid !== null && dw(t) !== wid) return 0;
    return t.tipe === 'Pemasukan' ? t.jumlah : -t.jumlah;
  }
  function dalamLingkup(t, wid) { return wid === null || dw(t) === wid || (t.tipe === 'Transfer' && dke(t) === wid); }
  function saldoDompet(id) {
    var s = (dompetById(id) || {}).saldoAwal || 0;
    state.tx.forEach(function (t) { s += efek(t, id); });
    return s;
  }
  function totalSaldo() { return state.dompet.reduce(function (a, d) { return a + saldoDompet(d.id); }, 0); }
  function hitungBulan(key, wid) {
    if (wid === undefined) wid = idLingkup();
    var awal = key + '-01', saldoAwal = wid === null ? state.dompet.reduce(function (a, d) { return a + d.saldoAwal; }, 0) : (dompetById(wid) || { saldoAwal: 0 }).saldoAwal;
    var total = { Pemasukan: 0, Pengeluaran: 0, Tagihan: 0, Tabungan: 0 }, perSub = { Pemasukan: {}, Pengeluaran: {}, Tagihan: {}, Tabungan: {} }, daftar = [], trfMasuk = 0, trfKeluar = 0;
    state.tx.forEach(function (t) {
      if (!dalamLingkup(t, wid)) return;
      if (t.tgl < awal) { saldoAwal += efek(t, wid); return; }
      if (t.tgl.slice(0, 7) !== key) return;
      if (t.tipe === 'Transfer') {
        if (wid !== null) {   // di satu dompet: transfer keluar = pengeluaran, transfer masuk = pemasukan (di 'Semua dompet' saling meniadakan, jadi tidak dihitung)
          if (dw(t) === wid) { trfKeluar += t.jumlah; total.Pengeluaran += t.jumlah; perSub.Pengeluaran['Transfer keluar'] = (perSub.Pengeluaran['Transfer keluar'] || 0) + t.jumlah; }
          if (dke(t) === wid && dw(t) !== wid) { trfMasuk += t.jumlah; total.Pemasukan += t.jumlah; perSub.Pemasukan['Transfer masuk'] = (perSub.Pemasukan['Transfer masuk'] || 0) + t.jumlah; }
        }
        daftar.push(t); return;
      }
      total[t.tipe] += t.jumlah;
      perSub[t.tipe][t.sub] = (perSub[t.tipe][t.sub] || 0) + t.jumlah;
      daftar.push(t);
    });
    var keluar = total.Pengeluaran + total.Tagihan + total.Tabungan, selisih = total.Pemasukan - keluar;
    daftar.sort(function (a, b) { return a.tgl < b.tgl ? 1 : a.tgl > b.tgl ? -1 : b.t - a.t; });
    return { saldoAwal: saldoAwal, total: total, perSub: perSub, daftar: daftar, keluar: keluar, trfMasuk: trfMasuk, trfKeluar: trfKeluar, selisih: selisih, saldoAkhir: saldoAwal + selisih };
  }
  function cariDompetNama(s, kecuali) {
    var n = String(s).toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (!n) return null;
    var daftar = state.dompet.filter(function (d) { return d.id !== kecuali; });
    function k(d) { return d.nama.toLowerCase().replace(/[^a-z0-9]+/g, ''); }
    return daftar.filter(function (d) { return k(d) === n; })[0] || daftar.filter(function (d) { return k(d).indexOf(n) === 0; })[0] || daftar.filter(function (d) { return k(d).indexOf(n) >= 0; })[0] || null;
  }
  function daftarNama() { return state.dompet.map(function (d) { return d.nama; }).join(', '); }
  function labelTrf(t) { var a = dompetById(dw(t)), b = dompetById(dke(t)); return (a ? a.nama : '?') + ' → ' + (b ? b.nama : '?'); }
  function bacaTransfer(teks) {
    var m = /^\s*(pindah(?:kan)?|transfer|tf|top\s?up|setor|isi)\b\s*(.*)$/i.exec(teks);
    if (!m) return null;
    var isi = m[2], ke = /\bke\s+(.+?)\s*$/i.exec(isi);
    if (!ke) return null;
    var sebelum = isi.slice(0, ke.index), dari = /\bdari\s+(.+?)\s*$/i.exec(sebelum);
    return { pasti: /^(pindah|transfer|tf)/i.test(m[1]), nominalTeks: dari ? sebelum.slice(0, dari.index) : sebelum, dariNama: dari ? dari[1] : '', keNama: ke[1] };
  }

  /* ================= DOM helper (teks selalu lewat textContent) ================= */
  function $(s) { return document.querySelector(s); }
  function h(tag, props) {
    var el = document.createElement(tag), k, v;
    if (props) for (k in props) {
      v = props[k];
      if (v == null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    }
    for (var i = 2; i < arguments.length; i++) {
      var c = arguments[i];
      if (c == null || c === false) continue;
      if (Array.isArray(c)) c.forEach(function (x) { if (x != null && x !== false) el.append(x.nodeType ? x : document.createTextNode(String(x))); });
      else el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  }
  var toastT = null;
  function toast(teks) {
    var el = $('#toast'); el.textContent = teks; el.hidden = false;
    clearTimeout(toastT); toastT = setTimeout(function () { el.hidden = true; }, 2400);
  }
  function hexRgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
  function tema() {
    var w = warnaDari(dompetAktif().warna), r = document.documentElement.style;
    r.setProperty('--akun', w[1]); r.setProperty('--akun2', w[2]); r.setProperty('--akun-soft', hexRgba(w[1], .16));
  }

  /* ================= Kartu dompet ================= */
  function renderKartu() {
    var box = $('#cards'), semua = state.lingkup === 'semua', aktifId = dompetAktif().id;
    var tot = $('#total'); tot.textContent = '';
    tot.append('Total saldo ', h('b', { text: rpTanda(totalSaldo()) }), h('span', { class: 'go', text: 'lihat semua' }));
    tot.setAttribute('aria-label', 'Total saldo semua dompet ' + rpTanda(totalSaldo()) + ', buka ringkasan gabungan');
    box.textContent = '';
    state.dompet.forEach(function (d) {
      var w = warnaDari(d.warna), aktif = d.id === aktifId, saldo = saldoDompet(d.id);
      box.append(h('div', { class: 'kartu' + (aktif ? ' aktif' : ''), role: 'button', tabindex: '0', 'aria-pressed': aktif ? 'true' : 'false', 'aria-label': d.nama + ', saldo ' + rpTanda(saldo),
        style: '--k1:' + w[1] + ';--k2:' + w[2], onclick: function () { pilihDompet(d.id); },
        onkeydown: function (e) { if ((e.key === 'Enter' || e.key === ' ') && e.target === e.currentTarget) { e.preventDefault(); pilihDompet(d.id); } } },
        h('div', { class: 'kartu-atas' },
          h('span', { class: 'kartu-ikon' }, ikon(d.jenis, 17)),
          h('span', { class: 'kartu-nama', text: d.nama }),
          aktif ? h('button', { type: 'button', class: 'kartu-atur', 'aria-label': 'Atur dompet ' + d.nama, onclick: function (e) { e.stopPropagation(); bukaDompet(d.id); } }, ikonTitik()) : null),
        h('div', { class: 'kartu-saldo', text: rpTanda(saldo) })));
    });
    box.append(h('button', { type: 'button', class: 'kartu tambah', onclick: function () { bukaDompet(null); } }, '+ Dompet'));
    var el = box.querySelector('.kartu.aktif');
    if (el && box.scrollWidth > box.clientWidth + 1 && getComputedStyle(box).flexDirection === 'row') box.scrollLeft = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2;
    void semua;
  }
  function ikonTitik() {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '16'); s.setAttribute('height', '16'); s.setAttribute('fill', 'currentColor'); s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>';
    return s;
  }
  function pilihDompet(id) {
    if (!dompetById(id)) return;
    state.aktif = id; state.lingkup = 'dompet'; state.pasti = true;
    simpanLokal(); renderAll();
    if ($('#app').dataset.view === 'catat') $('#teks').focus({ preventScroll: true });
  }
  function bukaGabungan() { state.lingkup = 'semua'; simpanLokal(); renderAll(); pilihTampilan('ringkasan'); }

  /* ================= Chat ================= */
  function barisItem(it, batal) {
    var trf = it.tipe === 'Transfer';
    return h('li', { class: 'row t-' + it.tipe + (batal ? ' batal' : '') },
      h('span', { class: 'dot t' }),
      h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: it.nama }), h('div', { class: 'row-sub', text: trf ? it.sub : it.label || it.tipe + ' · ' + it.sub })),
      h('span', { class: 'amt' + (it.tipe === 'Pemasukan' ? ' in' : ''), text: (it.tipe === 'Pemasukan' ? '+' : '') + rp(it.jumlah) }));
  }
  function renderChat() {
    var feed = $('#feed'), dekat = feed.scrollHeight - feed.scrollTop - feed.clientHeight < 80, dm = dompetAktif();
    feed.textContent = '';
    chat().forEach(function (m) {
      if (m.role === 'user') {
        feed.append(h('div', { class: 'msg user' }, h('div', { class: 'bubble-user', text: m.text })));
        return;
      }
      var isi;
      if (m.kind === 'sambutan') {
        var lain = state.dompet.filter(function (d) { return d.id !== dm.id; })[0], chips = (CHIPS[dm.jenis] || CHIPS.lain).slice();
        if (lain) chips.push('pindah 100rb ke ' + lain.nama);
        isi = h('div', { class: 'bubble-bot' },
          h('p', { class: 'bot-title', text: 'Catat untuk ' + dm.nama + ' seperti chat.' }),
          h('div', { class: 'chips' }, chips.map(function (c) {
            return h('button', { type: 'button', class: 'chip', text: c, onclick: function () { var f = $('#teks'); f.value = c; f.focus(); segarkanKirim(); } });
          })),
          h('p', { class: 'sec-note', style: 'margin-top:10px', text: 'Panduan lengkap ada di Pengaturan (ikon roda gigi) → Cara mengetik.' }));
      } else if (m.kind === 'catat') {
        var n = m.items.length;
        isi = h('div', { class: 'bubble-bot' },
          h('p', { class: 'bot-title', text: m.batal ? 'Dibatalkan' : (n === 1 ? 'Tercatat' : 'Tercatat ' + n + ' transaksi') }),
          h('ul', { class: 'rows' }, m.items.map(function (it) { return barisItem(it, m.batal); })),
          typeof m.untung === 'number' ? h('p', { class: m.batal ? 'sec-note' : 'untung', text: 'Total ' + rp(m.items.reduce(function (a, it) { return a + it.jumlah; }, 0)) + ' · ' + ketUntung(m.untung) }) : null,
          m.batal ? null : (m.tipis || []).map(function (s) { return h('p', { class: 'warn', text: s }); }),
          m.batal ? null : (m.catatan || []).map(function (s) { return h('p', { class: 'sec-note', text: s }); }),
          m.gagal && m.gagal.length ? h('p', { class: 'warn', text: 'Tidak terbaca (tanpa nominal): ' + m.gagal.join('; ') }) : null,
          h('div', { class: 'bot-foot' },
            h('span', { text: labelPendek(m.tgl) }),
            h('button', { type: 'button', class: 'link-btn', disabled: m.batal, text: m.batal ? 'Sudah dibatalkan' : 'Batalkan', onclick: function () { batalkan(m.id); } })));
      } else if (m.kind === 'impor') {
        isi = bubbleImpor(m);
      } else if (m.kind === 'banyak') {
        isi = bubbleBanyak(m);
      } else if (m.kind === 'saldo') {
        isi = bubbleSaldo(m);
      } else {
        isi = h('div', { class: 'bubble-bot' }, String(m.text || '').split('\n').map(function (baris) { return h('p', { text: baris }); }));
      }
      feed.append(h('div', { class: 'msg bot' }, isi));
    });
    if (dekat || state.pasti) feed.scrollTop = feed.scrollHeight;
    state.pasti = false;
  }
  function pesanBot(obj) { obj.id = newId('m'); obj.role = 'bot'; chat().push(obj); }
  function pesanTeks(t) { pesanBot({ kind: 'teks', text: t }); }

  function lakukanTransfer(tr, tgl) {   // true = pesan ini sudah ditangani sebagai transfer
    var dm = dompetAktif(), dari = tr.dariNama ? cariDompetNama(tr.dariNama, null) : dm, ke = dari ? cariDompetNama(tr.keNama, dari.id) : null, nom = bacaNominal(tr.nominalTeks)[0];
    if (!dari) { pesanTeks('Dompet asal "' + tr.dariNama + '" tidak ditemukan. Dompetmu: ' + daftarNama()); return true; }
    if (!ke) { if (!tr.pasti) return false; pesanTeks('Dompet tujuan "' + tr.keNama + '" tidak ditemukan. Dompetmu: ' + daftarNama()); return true; }
    if (nom === null || nom <= 0) { pesanTeks('Nominal tidak ditemukan. Contoh: pindah 100rb ke ' + ke.nama); return true; }
    var it = { nama: 'Transfer ke ' + ke.nama, tipe: 'Transfer', sub: dari.nama + ' → ' + ke.nama, jumlah: nom, tgl: tgl };
    var tx = buatTx({ tgl: tgl, nama: it.nama, tipe: 'Transfer', sub: 'Transfer', jumlah: nom, w: dari.id, ke: ke.id });
    state.tx.push(tx);
    pesanBot({ kind: 'catat', items: [it], ids: [tx.id], gagal: [], tgl: tgl, batal: false });
    return true;
  }
  /* Penjualan per barang: harga beli disimpan di transaksi, supaya untung lama tidak berubah saat harga naik */
  function untungTx(t) { return t.j && !t.j.masuk ? t.jumlah - t.j.q * t.j.beli : 0; }
  function ketUntung(n) { return (n < 0 ? 'rugi ' : 'untung ') + rp(n); }
  function catatJual(baris, dm, tgl) {
    var items = [], ids = [], untung = 0;
    baris.forEach(function (x) {
      var tx = buatTx({ tgl: tgl, nama: 'Jual ' + x.b.nama, tipe: 'Pemasukan', sub: 'Penjualan', jumlah: x.q * x.b.jual, w: dm.id, j: { b: x.b.id, q: x.q, beli: x.b.beli, jual: x.b.jual } });
      state.tx.push(tx); ids.push(tx.id); untung += untungTx(tx);
      items.push({ nama: tx.nama + ' × ' + x.q, tipe: tx.tipe, sub: tx.sub, jumlah: tx.jumlah, tgl: tgl });
    });
    var tipis = baris.map(function (x) { return x.b; }).filter(function (b, i, a) { return a.indexOf(b) === i && modulBarang.menipis(b); })
      .map(function (b) { return b.nama + ' · ' + modulBarang.ketStok(b); });
    pesanBot({ kind: 'catat', items: items, ids: ids, gagal: [], tgl: tgl, batal: false, untung: untung, tipis: tipis });
  }
  /* Kulakan: kas berkurang, stok bertambah, harga beli ikut harga kulakan terakhir */
  function catatKulak(baris, dm, tgl) {
    var items = [], ids = [], catatan = [];
    baris.forEach(function (x) {
      var satuan = Math.round(x.total / x.q);
      if (x.baru) { state.barang.push(x.b); catatan.push('Barang baru ditambah: ' + x.b.nama + ' · jual ' + rp(x.b.jual)); }
      else if (x.jual !== null && x.jual !== x.b.jual) { catatan.push('Harga jual ' + x.b.nama + ': ' + rp(x.b.jual) + ' → ' + rp(x.jual)); x.b.jual = x.jual; }
      if (x.unit) { x.b.isi = Object.assign({}, x.b.isi); x.b.isi[x.unit] = x.isi; catatan.push(x.n + ' ' + x.unit + ' × isi ' + x.isi + ' = ' + x.q + ' satuan, modal ' + rp(satuan) + ' per satuan'); }
      if (satuan >= x.b.jual) catatan.push('Perhatian: modal ' + x.b.nama + ' ' + rp(satuan) + ' tidak lebih murah dari harga jual ' + rp(x.b.jual));
      modulBarang.mulaiLacak(x.b);
      var tx = buatTx({ tgl: tgl, nama: 'Kulakan ' + x.b.nama, tipe: 'Pengeluaran', sub: 'Kulakan', jumlah: x.total, w: dm.id, j: { b: x.b.id, q: x.q, masuk: 1 } });
      state.tx.push(tx); ids.push(tx.id);
      items.push({ nama: tx.nama + ' × ' + x.q, tipe: tx.tipe, sub: tx.sub, jumlah: tx.jumlah, tgl: tgl });
      if (satuan !== x.b.beli) { catatan.push('Harga beli ' + x.b.nama + ': ' + rp(x.b.beli) + ' → ' + rp(satuan)); x.b.beli = satuan; }
      catatan.push(x.b.nama + ' · ' + modulBarang.ketStok(x.b));
    });
    pesanBot({ kind: 'catat', items: items, ids: ids, gagal: [], tgl: tgl, batal: false, catatan: catatan });
  }
  /* Bon: utang pelanggan tidak menambah kas; pembayarannya baru masuk ke dompet */
  function catatBon(hasil, dm, tgl) {
    var items = [], ids = [], nama = [], untung = 0, adaBarang = false, barang = [];
    hasil.forEach(function (r) {
      if (r.bon) {
        (r.barang || []).forEach(function (x) { barang.push(x.b); });
        r.bon.forEach(function (x) {
          var b = { id: newId('h'), tgl: tgl, t: Date.now() + (idSeq / 1000), nama: x.nama, ket: x.ket, jumlah: x.jumlah, w: dm.id, j: x.j };
          state.bon.push(b); ids.push(b.id); nama.push(x.nama);
          if (x.j) { adaBarang = true; untung += x.jumlah - x.j.q * x.j.beli; }
          items.push({ nama: 'Bon ' + x.nama, tipe: 'Tagihan', sub: x.ket || 'Utang', label: x.ket || 'Belum dibayar', jumlah: x.jumlah, tgl: tgl });
        });
      } else {
        var tx = buatTx({ tgl: tgl, nama: 'Bayar bon ' + r.bayar.nama, tipe: 'Pemasukan', sub: 'Pelunasan Bon', jumlah: r.bayar.jumlah, w: dm.id, bon: r.bayar.nama });
        state.tx.push(tx); ids.push(tx.id); nama.push(r.bayar.nama);
        items.push({ nama: tx.nama, tipe: tx.tipe, sub: tx.sub, jumlah: tx.jumlah, tgl: tgl });
      }
    });
    var catatan = nama.filter(function (n, i) { return nama.indexOf(n) === i; }).map(function (n) { var s = modulBon.sisa(n); return 'Sisa bon ' + n + ': ' + (s > 0 ? rp(s) : 'lunas'); });
    barang.forEach(function (b) { if (modulBarang.menipis(b)) catatan.push(b.nama + ' · ' + modulBarang.ketStok(b)); });
    pesanBot({ kind: 'catat', items: items, ids: ids, gagal: [], tgl: tgl, batal: false, catatan: catatan });
  }
  function kirimPesan(teks) {
    teks = teks.trim();
    if (!teks) return;
    var tglPilih = $('#tgl').value || hariIni(), dm = dompetAktif(), bh, balas, bn, teksBon = teks, tglBon = tglPilih;
    if (/\bkemarin\b/i.test(teks) && /^\s*(kemarin\s+)?(bon|bayar bon|lunas|pelunasan)\b/i.test(teks)) { teksBon = teks.replace(/\bkemarin\b/ig, ' ').trim(); tglBon = tambahHari(hariIni(), -1); }
    chat().push({ id: newId('m'), role: 'user', text: teks });
    var low = teks.toLowerCase();

    if (low.indexOf('/hapus') === 0) {
      var terakhir = state.tx.filter(function (t) { return dalamLingkup(t, dm.id); }).sort(function (a, b) { return b.t - a.t; })[0];
      var bonAkhir = state.bon.filter(function (b) { return dw(b) === dm.id; }).sort(function (a, b) { return b.t - a.t; })[0];
      if (bonAkhir && (!terakhir || bonAkhir.t > terakhir.t)) {
        state.bon = state.bon.filter(function (b) { return b.id !== bonAkhir.id; });
        pesanTeks('Dihapus: bon ' + bonAkhir.nama + ' ' + rp(bonAkhir.jumlah) + ' (' + labelPendek(bonAkhir.tgl) + ')');
      } else if (!terakhir) pesanTeks('Belum ada catatan untuk dihapus.');
      else {
        state.tx = state.tx.filter(function (t) { return t.id !== terakhir.id; });
        pesanTeks('Dihapus: ' + terakhir.nama + ' ' + rp(terakhir.jumlah) + ' (' + labelPendek(terakhir.tgl) + ')');
      }
    } else if (low.indexOf('/rekap') === 0) {
      var r = hitungBulan(hariIni().slice(0, 7), dm.id);
      pesanTeks(['Rekap ' + dm.nama + ' ' + labelBulan(hariIni().slice(0, 7)), 'Pemasukan: ' + rp(r.total.Pemasukan), 'Pengeluaran: ' + rp(r.total.Pengeluaran), 'Tagihan: ' + rp(r.total.Tagihan), 'Tabungan: ' + rp(r.total.Tabungan)]
        .concat(r.trfMasuk || r.trfKeluar ? ['(termasuk transfer masuk ' + rp(r.trfMasuk) + ' dan transfer keluar ' + rp(r.trfKeluar) + ')'] : [], ['Saldo akhir: ' + rpTanda(r.saldoAkhir)]).join('\n'));
    } else if (low.indexOf('/saldo') === 0) {
      var tg = bacaNominal(teks.slice(6).trim())[0];
      if (tg === null || tg < 0) pesanTeks('Tulis saldo aslinya, contoh: /saldo 250rb (lihat di aplikasi bank atau e-wallet).');
      else siapkanSaldo(tg);
    } else if (low.indexOf('/impor') === 0) {
      pesanTeks('Pilih file CSV berisi kolom: tanggal, nama, jenis, kategori, jumlah. Isinya masuk ke dompet ' + dm.nama + '.');
      setTimeout(function () { $('#fileImpor').click(); }, 0);
    } else if (low.charAt(0) === '/') {
      pesanTeks('Perintah tidak dikenal. Pakai /rekap, /hapus, /saldo, /impor, atau tulis transaksi.');
    } else if ((balas = modulBarang.perintah(teks))) {
      pesanTeks(balas);
    } else if ((bh = bacaBanyakHari(teks, tglPilih)) && bh.grup.some(function (g) { return g.baris.some(function (s) { return /^(bon|bayar bon|lunas|pelunasan)\b/i.test(s); }); })) {
      pesanTeks('Bon belum bisa untuk beberapa hari sekaligus. Pilih tanggalnya di kiri kolom ketik, lalu kirim per hari.');
    } else if ((bn = modulBon.baca(teksBon))) {
      if (bn.hasil) catatBon(bn.hasil, dm, tglBon); else pesanTeks(bn.galat || bn.info);
    } else if (bh) {
      if (bh.grup.some(function (g) { return g.baris.some(function (s) { var x = modulBarang.kulak(s) || modulBarang.jual(s); return x && x.baris; }); })) pesanTeks('Penjualan dan kulakan per barang belum bisa untuk beberapa hari sekaligus. Pilih tanggalnya di kiri kolom ketik, lalu kirim per hari.');
      else siapkanBanyak(bh);
    } else {
      var tgl = tglPilih, t = teks;
      if (/\bkemarin\b/i.test(t)) { t = t.replace(/\bkemarin\b/ig, ' '); tgl = tambahHari(hariIni(), -1); }
      var tr = bacaTransfer(t), kl = tr ? null : modulBarang.kulak(t.trim()), jl = tr || kl ? null : modulBarang.jual(t.trim());
      if (kl) {
        if (kl.galat) pesanTeks(kl.galat); else catatKulak(kl.baris, dm, tgl);
      } else if (jl) {
        if (jl.galat) pesanTeks(jl.galat); else catatJual(jl.baris, dm, tgl);
      } else if (tr && lakukanTransfer(tr, tgl)) {
        // sudah ditangani
      } else {
        var p = pecahPesan(t);
        if (p.item.length === 0) {
          pesanTeks('Nominal tidak ditemukan. Contoh: jual es teh 20rb');
        } else if (p.item.length > MAKS_ITEM) {
          pesanTeks('Terlalu banyak transaksi dalam satu pesan (maksimal ' + MAKS_ITEM + '). Pecah menjadi beberapa pesan.');
        } else {
          var items = p.item.map(function (x) { return buatItem(x, dm, tgl); });
          var dibuat = items.map(function (it) { var tx = buatTx({ tgl: it.tgl, nama: it.nama, tipe: it.tipe, sub: it.sub, jumlah: it.jumlah, w: dm.id }); state.tx.push(tx); return tx; });
          pesanBot({ kind: 'catat', items: items, ids: dibuat.map(function (x) { return x.id; }), gagal: p.gagal, tgl: tgl, batal: false });
        }
      }
      var ym = tgl.slice(0, 7);
      if (ym !== state.bulan && ym === hariIni().slice(0, 7)) state.bulan = ym;
    }
    segarkanTanggal();   // tanggal pilihan bertahan, supaya bisa mengisi beberapa catatan untuk hari yang sama
    state.pasti = true;
    simpan(); renderAll();
  }
  function batalkan(msgId) {
    var m = chat().filter(function (x) { return x.id === msgId; })[0];
    if (!m || m.batal) return;
    state.tx = state.tx.filter(function (t) { return m.ids.indexOf(t.id) === -1; });
    state.bon = state.bon.filter(function (b) { return m.ids.indexOf(b.id) === -1; });
    m.batal = true; simpan(); renderAll(); toast('Dibatalkan');
  }
  function pindahSaldo() {
    var lain = state.dompet.filter(function (d) { return d.id !== dompetAktif().id; })[0], f = $('#teks');
    pilihTampilan('catat');
    f.value = 'pindah 100rb ke ' + (lain ? lain.nama : ''); f.focus(); segarkanKirim();
    try { f.setSelectionRange(7, 12); } catch (e) {}
  }

  /* ================= Impor data lama (CSV dari Google Sheets) ================= */
  var pendingImpor = {};
  function urai(teks) {
    teks = String(teks).replace(/^﻿/, '');
    var baris1 = teks.split(/\r?\n/)[0] || '', sep = ',', terbaik = 0;
    [',', ';', '\t'].forEach(function (c) { var n = baris1.split(c).length - 1; if (n > terbaik) { terbaik = n; sep = c; } });
    var rows = [], row = [], f = '', q = false, i, c;
    for (i = 0; i < teks.length; i++) {
      c = teks.charAt(i);
      if (q) {
        if (c === '"') { if (teks.charAt(i + 1) === '"') { f += '"'; i++; } else q = false; }
        else f += c;
      } else if (c === '"') q = true;
      else if (c === sep) { row.push(f); f = ''; }
      else if (c === '\n' || c === '\r') { if (c === '\r' && teks.charAt(i + 1) === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
      else f += c;
    }
    if (f !== '' || row.length) { row.push(f); rows.push(row); }
    return rows;
  }
  function hash(s) { var x = 5381, i; for (i = 0; i < s.length; i++) x = ((x * 33) ^ s.charCodeAt(i)) >>> 0; return x.toString(36); }
  function cekTgl(y, mo, d) {
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d || y < 2000 || y > 2100) return null;
    return y + '-' + pad(mo) + '-' + pad(d);
  }
  function tglImpor(v) {
    v = String(v).trim(); var m;
    if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(v))) return cekTgl(+m[1], +m[2], +m[3]);
    if ((m = /^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/.exec(v))) return cekTgl(+m[3], +m[2], +m[1]);
    return null;
  }
  function jumlahImpor(v) {
    v = String(v).trim().replace(/^Rp\s*/i, '');
    if (/^\d+([.,]0{1,2})?$/.test(v)) return parseInt(v, 10);
    var n = parseInt(v.replace(/\D/g, ''), 10); return n > 0 ? n : 0;
  }
  function bacaImpor(teks) {
    var rows = urai(teks), hasil = [], lewati = 0, hitung = {}, mulai = 0, i;
    if (rows.length && /tanggal/i.test(String(rows[0][0]))) mulai = 1;
    for (i = mulai; i < rows.length; i++) {
      var r = rows[i];
      if (r.every(function (x) { return String(x).trim() === ''; })) continue;
      var tgl = tglImpor(r[0]), nama = String(r[1] || '').trim(), tipe = String(r[2] || '').trim(), sub = String(r[3] || '').trim(), jml = jumlahImpor(r[4] || '');
      var tipeOk = Object.keys(TIPE).filter(function (k) { return k.toLowerCase() === tipe.toLowerCase(); })[0];
      if (!tgl || !nama || !tipeOk || !jml) { lewati++; continue; }
      var subOk = TIPE[tipeOk].filter(function (x) { return x.toLowerCase() === sub.toLowerCase(); })[0] || 'Lainnya';
      var dasar = hash([tgl, nama, tipeOk, subOk, jml].join('|')); hitung[dasar] = (hitung[dasar] || 0) + 1;
      hasil.push({ id: 'imp-' + dasar + '-' + hitung[dasar], tgl: tgl, nama: nama, tipe: tipeOk, sub: subOk, jumlah: jml });
    }
    return { rows: hasil, lewati: lewati };
  }
  function siapkanImpor(teks) {
    var r = bacaImpor(teks), ada = {}, total = { Pemasukan: 0, Pengeluaran: 0, Tagihan: 0, Tabungan: 0 }, dari = null, sampai = null, wid = dompetAktif().id;
    state.tx.forEach(function (t) { ada[t.id] = true; });
    r.rows.forEach(function (x) { x.w = wid; if (wid !== 'w-cash') x.id += '-' + hash(wid); });   // id berbeda per dompet; dompet Cash memakai id lama (kompatibel)
    var baru = r.rows.filter(function (x) { return !ada[x.id]; });
    baru.forEach(function (x) { total[x.tipe] += x.jumlah; if (!dari || x.tgl < dari) dari = x.tgl; if (!sampai || x.tgl > sampai) sampai = x.tgl; });
    var m = { kind: 'impor', status: baru.length ? 'menunggu' : 'kosong', jumlah: baru.length, sudahAda: r.rows.length - baru.length, lewati: r.lewati, total: total, dari: dari, sampai: sampai, dompetId: wid };
    pesanBot(m);
    if (baru.length) pendingImpor[m.id] = baru;
  }
  function cariPesan(id) { return chat().filter(function (x) { return x.id === id; })[0]; }
  function jalankanImpor(msgId) {
    var m = cariPesan(msgId), rows = pendingImpor[msgId];
    if (!m || !rows || m.status !== 'menunggu') return;
    rows.forEach(function (x, i) {
      state.tx.push({ id: x.id, tgl: x.tgl, nama: x.nama, tipe: x.tipe, sub: x.sub, jumlah: x.jumlah, t: Date.parse(x.tgl + 'T12:00:00') + i / 1000, contoh: false, w: x.w, ke: '' });
    });
    if (state.contoh) { state.tx = state.tx.filter(function (t) { return !t.contoh; }); state.contoh = false; m.contohDihapus = true; }
    m.ids = rows.map(function (x) { return x.id; }); m.status = 'selesai'; delete pendingImpor[msgId];
    if (m.sampai && m.sampai.slice(0, 7) <= hariIni().slice(0, 7)) state.bulan = m.sampai.slice(0, 7);
    simpan(); renderAll(); toast(rows.length + ' catatan diimpor');
  }
  function tolakImpor(msgId) { var m = cariPesan(msgId); if (m && m.status === 'menunggu') { m.status = 'batal'; delete pendingImpor[msgId]; simpan(); renderAll(); } }
  function batalkanImpor(msgId) {
    var m = cariPesan(msgId); if (!m || m.status !== 'selesai') return;
    state.tx = state.tx.filter(function (t) { return m.ids.indexOf(t.id) === -1; });
    m.status = 'dibatalkan'; m.ids = []; simpan(); renderAll(); toast('Impor dibatalkan');
  }
  function bubbleImpor(m) {
    var judulT = { menunggu: 'Siap mengimpor ' + m.jumlah + ' catatan', selesai: 'Berhasil mengimpor ' + m.jumlah + ' catatan', dibatalkan: 'Impor dibatalkan', batal: 'Impor dibatalkan', kosong: 'Tidak ada catatan baru untuk diimpor' }[m.status];
    var isi = [h('p', { class: 'bot-title', text: judulT })], dd = dompetById(m.dompetId);
    if (m.jumlah > 0) {
      isi.push(h('p', { text: labelBulan(m.dari.slice(0, 7)) + (m.dari.slice(0, 7) !== m.sampai.slice(0, 7) ? ' sampai ' + labelBulan(m.sampai.slice(0, 7)) : '') + (dd ? ' · ke ' + dd.nama : '') }));
      isi.push(h('p', { class: 'sec-note', text: ['Pemasukan', 'Pengeluaran', 'Tagihan', 'Tabungan'].filter(function (k) { return m.total[k] > 0; }).map(function (k) { return k + ' ' + rp(m.total[k]); }).join(' · ') }));
    }
    if (m.sudahAda) isi.push(h('p', { class: 'sec-note', text: m.sudahAda + ' catatan sudah ada, tidak diimpor ulang.' }));
    if (m.lewati) isi.push(h('p', { class: 'warn', text: m.lewati + ' baris dilewati (tanggal, jenis, atau jumlah tidak terbaca).' }));
    if (m.contohDihapus) isi.push(h('p', { class: 'sec-note', text: 'Data contoh ikut dihapus.' }));
    if (m.status === 'menunggu') {
      if (pendingImpor[m.id]) isi.push(h('div', { class: 'bot-foot' },
        h('button', { type: 'button', class: 'link-btn', text: 'Batal', onclick: function () { tolakImpor(m.id); } }),
        h('button', { type: 'button', class: 'btn primary', text: 'Impor sekarang', onclick: function () { jalankanImpor(m.id); } })));
      else isi.push(h('p', { class: 'warn', text: 'Pratinjau ini sudah kedaluwarsa. Ketik /impor untuk memilih file lagi.' }));
    } else if (m.status === 'selesai') {
      isi.push(h('div', { class: 'bot-foot' }, h('span', { text: '' }), h('button', { type: 'button', class: 'link-btn', text: 'Batalkan impor', onclick: function () { batalkanImpor(m.id); } })));
    }
    return h('div', { class: 'bubble-bot' }, isi);
  }
  function pilihFileImpor(e) {
    var f = e.target.files && e.target.files[0]; e.target.value = '';
    if (!f) return;
    if (f.size > 3 * 1024 * 1024) { toast('File terlalu besar (maksimal 3 MB)'); return; }
    var rd = new FileReader();
    rd.onload = function () {
      pilihTampilan('catat');
      chat().push({ id: newId('m'), role: 'user', text: 'Impor file: ' + f.name });
      siapkanImpor(String(rd.result));
      state.pasti = true; simpan(); renderAll();
    };
    rd.onerror = function () { toast('File tidak bisa dibaca'); };
    rd.readAsText(f);
  }

  /* ================= Ringkasan ================= */
  function teksJumlah(t, wid) {
    if (t.tipe === 'Transfer') {
      if (wid === null) return { s: rp(t.jumlah), masuk: false };
      if (dke(t) === wid && dw(t) !== wid) return { s: '+' + rp(t.jumlah), masuk: true };
      return { s: '−' + rp(t.jumlah), masuk: false };
    }
    return { s: (t.tipe === 'Pemasukan' ? '+' : '') + rp(t.jumlah), masuk: t.tipe === 'Pemasukan' };
  }
  function hitungUntung(awalan, wid) {
    var r = { omzet: 0, untung: 0, tanpa: 0 };
    state.tx.forEach(function (t) {
      if (t.tgl.indexOf(awalan) !== 0 || t.tipe !== 'Pemasukan' || (wid !== null && dw(t) !== wid)) return;
      if (t.j) { r.omzet += t.jumlah; r.untung += untungTx(t); } else if (t.sub === 'Penjualan') r.tanpa += t.jumlah;
    });
    state.bon.forEach(function (b) {   // barang yang dibon sudah terjual, jadi untungnya ikut dihitung
      if (b.tgl.indexOf(awalan) === 0 && b.j && (wid === null || dw(b) === wid)) { r.omzet += b.jumlah; r.untung += b.jumlah - b.j.q * b.j.beli; }
    });
    return r;
  }
  function bagianUntung(wid) {
    var daftar = [[labelBulan(state.bulan), hitungUntung(state.bulan, wid)]];
    if (state.bulan === hariIni().slice(0, 7)) daftar.unshift(['Hari ini', hitungUntung(hariIni(), wid)]);
    return h('div', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Untung penjualan' }), h('span', { class: 'sec-note', text: 'sebelum biaya lain, termasuk barang dibon' })),
      daftar.map(function (x) {
        var r = x[1];
        return h('div', {},
          h('p', { class: 'sec-note', style: 'margin:8px 0 0', text: x[0] + (r.tanpa ? ' · ' + rp(r.tanpa) + ' penjualan tanpa rincian barang tidak dihitung' : '') }),
          h('div', { class: 'stat3' },
            h('div', {}, h('small', { text: 'Omzet barang' }), h('b', { text: rp(r.omzet) })),
            h('div', {}, h('small', { text: 'Modal' }), h('b', { text: rp(r.omzet - r.untung) })),
            h('div', {}, h('small', { text: r.untung < 0 ? 'Rugi' : 'Untung' }), h('b', { text: rp(r.untung) }))));
      }),
      h('button', { type: 'button', class: 'btn primary', style: 'margin-top:10px', text: 'Lihat laporan laba rugi', onclick: function () { window.SipealLaporan.buka(); } }));
  }
  function renderRingkasan() {
    var box = $('#ringkasan'), top = box.scrollTop, wid = idLingkup(), semua = wid === null, dm = dompetAktif(), r = hitungBulan(state.bulan, wid), sekarang = hariIni().slice(0, 7);
    box.textContent = '';
    box.append(saklarDesktop('ringkasan'));

    if (state.contoh) {
      box.append(h('div', { class: 'banner' }, h('span', { text: 'Ini data contoh. Catat transaksi pertamamu, lalu hapus contohnya.' }),
        h('button', { type: 'button', class: 'link-btn', text: 'Hapus data contoh', onclick: function () {
          state.tx = state.tx.filter(function (t) { return !t.contoh; }); state.contoh = false;
          simpan(); renderAll(); toast('Data contoh dihapus');
        } })));
    }

    box.append(h('div', { class: 'seg lingkup', role: 'group', 'aria-label': 'Cakupan ringkasan' },
      h('button', { type: 'button', 'aria-pressed': semua ? 'false' : 'true', onclick: function () { state.lingkup = 'dompet'; simpanLokal(); renderAll(); } }, ikon(dm.jenis, 15), dm.nama),
      h('button', { type: 'button', 'aria-pressed': semua ? 'true' : 'false', onclick: function () { state.lingkup = 'semua'; simpanLokal(); renderAll(); } }, ikon('lain', 15), 'Semua dompet')));

    box.append(h('div', { class: 'monthnav' },
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Bulan sebelumnya', onclick: function () { state.bulan = geserBulan(state.bulan, -1); renderRingkasan(); } },
        svgChevron('M15 6l-6 6 6 6')),
      h('div', { class: 'label', text: labelBulan(state.bulan) }),
      h('button', { type: 'button', class: 'iconbtn', 'aria-label': 'Bulan berikutnya', onclick: function () { state.bulan = geserBulan(state.bulan, 1); renderRingkasan(); } },
        svgChevron('M9 6l6 6-6 6'))));
    if (state.bulan !== sekarang) box.append(h('button', { type: 'button', class: 'link-btn today-link', text: 'Kembali ke bulan ini', onclick: function () { state.bulan = sekarang; renderRingkasan(); } }));

    var subHero = [h('span', {}, 'Awal bulan ', h('b', { text: rpTanda(r.saldoAwal) })), h('span', {}, 'Selisih bulan ini ', h('b', { text: (r.selisih > 0 ? '+' : '') + rpTanda(r.selisih) }))];
    box.append(h('div', { class: 'hero', style: 'background:' + (semua ? 'linear-gradient(135deg,#4A5A78,#151D31)' : gradien(dm)) },
      h('span', { class: 'hero-wm' }, ikon(semua ? 'lain' : dm.jenis, 130)),
      h('div', { class: 'eyebrow', text: semua ? 'Total semua dompet · akhir bulan' : 'Saldo ' + dm.nama + ' · akhir bulan' }),
      h('div', { class: 'hero-num' + (r.saldoAkhir < 0 ? ' neg' : ''), text: rpTanda(r.saldoAkhir) }),
      h('div', { class: 'hero-sub' }, subHero),
      !semua ? h('div', { class: 'hero-aksi' },
        state.dompet.length > 1 ? h('button', { type: 'button', class: 'hero-btn', text: 'Pindah saldo', onclick: pindahSaldo }) : null,
        h('button', { type: 'button', class: 'hero-btn', text: 'Sesuaikan saldo', onclick: mulaiSesuaikan })) : null));

    if (semua) {
      box.append(h('div', { class: 'sec' },
        h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Per dompet' }), h('span', { class: 'sec-note', text: 'saldo akhir ' + labelBulan(state.bulan) })),
        h('ul', { class: 'perdompet' }, state.dompet.map(function (d) {
          var w = warnaDari(d.warna), sa = hitungBulan(state.bulan, d.id).saldoAkhir;
          return h('li', {}, h('button', { type: 'button', onclick: function () { state.aktif = d.id; state.lingkup = 'dompet'; simpanLokal(); renderAll(); } },
            h('span', { class: 'mini', style: '--k1:' + w[1] + ';--k2:' + w[2] }, ikon(d.jenis, 17)),
            h('span', { class: 'bar-name', text: d.nama }),
            h('span', { class: 'amt' + (sa < 0 ? '' : ''), text: rpTanda(sa) })));
        }))));
    }

    box.append(bagianUntung(wid));

    // Alur pemasukan
    var skala = Math.max(r.total.Pemasukan, r.keluar), flow = h('div', { class: 'flow', role: 'img', 'aria-label': 'Pembagian pemasukan bulan ini' });
    if (skala > 0) {
      ['Pengeluaran', 'Tagihan', 'Tabungan'].forEach(function (k) {
        if (r.total[k] > 0) flow.append(h('i', { class: 't-' + k, style: 'width:' + (r.total[k] / skala * 100) + '%' }));
      });
      if (r.total.Pemasukan > r.keluar) flow.append(h('i', { class: 'rest', style: 'width:' + ((r.total.Pemasukan - r.keluar) / skala * 100) + '%' }));
    }
    var legend = h('ul', { class: 'legend' },
      legendRow('Pemasukan', 'Pemasukan', r.total.Pemasukan, null, true),
      ['Pengeluaran', 'Tagihan', 'Tabungan'].filter(function (k) { return k !== 'Tabungan' || r.total.Tabungan > 0; }).map(function (k) { return legendRow(k, k, r.total[k], persen(r.total[k], r.total.Pemasukan), false); }),
      r.total.Pemasukan > r.keluar ? h('li', {}, h('span', { class: 'dot rest' }), h('span', { text: 'Sisa belum dipakai' }), h('span', { class: 'amt', text: rp(r.total.Pemasukan - r.keluar) }), h('span', { class: 'pct', text: persen(r.total.Pemasukan - r.keluar, r.total.Pemasukan) })) : null);
    box.append(h('div', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Ke mana uangnya' }), h('span', { class: 'sec-note', text: 'persen dari pemasukan' })),
      flow, legend,
      r.keluar > r.total.Pemasukan && r.keluar > 0 ? h('div', { class: 'note-over', text: 'Pengeluaran, tagihan, dan tabungan melebihi pemasukan bulan ini sebesar ' + rp(r.keluar - r.total.Pemasukan) + '.' }) : null));

    // Per kategori
    if (state.catTipe === 'Tabungan' && !r.total.Tabungan) state.catTipe = 'Pengeluaran';   // menabung lewat dompet Tabungan; jenis ini hanya tampil bila ada catatan lama
    var tipe = state.catTipe, subs = r.perSub[tipe], nama = Object.keys(subs).sort(function (a, b) { return subs[b] - subs[a]; }), maks = nama.length ? subs[nama[0]] : 0, totalTipe = r.total[tipe];
    box.append(h('div', { class: 'sec' },
      h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Per kategori' }), h('span', { class: 'sec-note num', text: rp(totalTipe) })),
      h('div', { class: 'seg' }, URUT_TIPE.filter(function (k) { return k !== 'Tabungan' || r.total.Tabungan > 0; }).map(function (k) {
        return h('button', { type: 'button', 'aria-pressed': k === tipe ? 'true' : 'false', class: 't-' + k, onclick: function () { state.catTipe = k; renderRingkasan(); } }, h('span', { class: 'dot t' }), k);
      })),
      nama.length ? h('ul', { class: 'bars t-' + tipe }, nama.map(function (s) {
        return h('li', {}, h('div', { class: 'bar-top' }, h('span', { class: 'bar-name', text: s }), h('span', { class: 'bar-val' }, rp(subs[s]), h('span', { text: persen(subs[s], totalTipe) }))),
          h('div', { class: 'track' }, h('i', { style: 'width:' + Math.max(2, subs[s] / maks * 100) + '%' })));
      })) : h('div', { class: 'empty', text: 'Belum ada ' + tipe.toLowerCase() + ' di ' + labelBulan(state.bulan) + '.' })));

    // Daftar transaksi
    var sec = h('div', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Transaksi' }), h('span', { class: 'sec-note', text: r.daftar.length + ' catatan · ketuk untuk ubah' })));
    if (!r.daftar.length) sec.append(h('div', { class: 'empty', text: 'Belum ada transaksi di bulan ini.' }));
    var tglSekarang = null, grup = null;
    r.daftar.forEach(function (t) {
      if (t.tgl !== tglSekarang) { tglSekarang = t.tgl; grup = h('div', { class: 'day' }, h('div', { class: 'day-head', text: labelHari(t.tgl) })); sec.append(grup); }
      var j = teksJumlah(t, wid), trf = t.tipe === 'Transfer', sub = trf ? labelTrf(t) : t.sub, kelas = t.tipe, nama = t.nama;
      if (trf && !semua) {   // di satu dompet: tampil sebagai pengeluaran (keluar) atau pemasukan (masuk)
        var masuk = dke(t) === wid && dw(t) !== wid;
        kelas = masuk ? 'Pemasukan' : 'Pengeluaran';
        nama = masuk ? 'Transfer dari ' + (dompetById(dw(t)) || { nama: '?' }).nama : 'Transfer ke ' + (dompetById(dke(t)) || { nama: '?' }).nama;
        sub = kelas + ' · ' + sub;
      }
      if (t.j && t.j.masuk) sub += ' · ' + t.j.q + ' satuan';
      else if (t.j) sub += ' · ' + t.j.q + ' × ' + rp(t.j.jual) + ' · ' + ketUntung(untungTx(t));
      if (semua && !trf) { var dd = dompetById(dw(t)); if (dd) sub += ' · ' + dd.nama; }
      grup.append(h('button', { type: 'button', class: 'tx t-' + kelas, onclick: function () { bukaEdit(t.id); } },
        h('span', { class: 'dot t' }),
        h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: nama }), h('div', { class: 'row-sub', text: sub + (t.contoh ? ' · contoh' : '') })),
        h('span', { class: 'amt' + (j.masuk ? ' in' : ''), text: j.s })));
    });
    box.append(sec);
    box.scrollTop = top;
  }
  function legendRow(kelas, label, jumlah, pct, plus) {
    return h('li', { class: 't-' + kelas }, h('span', { class: 'dot t' }), h('span', { text: label }), h('span', { class: 'amt' + (plus ? ' in' : ''), text: (plus && jumlah > 0 ? '+' : '') + rp(jumlah) }), h('span', { class: 'pct', text: pct || '' }));
  }
  function svgChevron(d) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', '20'); s.setAttribute('height', '20'); s.setAttribute('fill', 'none');
    s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '2'); s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', d); s.appendChild(p); return s;
  }


  /* ================= Kejar catatan: tanggal, beberapa hari, penyesuaian saldo ================= */
  var NAMA_HARI = { minggu: 0, ahad: 0, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5, "jum'at": 5, sabtu: 6 };
  var NAMA_BULAN = { jan: 1, januari: 1, feb: 2, februari: 2, pebruari: 2, mar: 3, maret: 3, apr: 4, april: 4, mei: 5, jun: 6, juni: 6, jul: 7, juli: 7, agu: 8, agt: 8, ags: 8, agustus: 8, sep: 9, sept: 9, september: 9, okt: 10, oktober: 10, nov: 11, nop: 11, november: 11, des: 12, desember: 12 };
  function tanggalSah(y, m, d) { var x = new Date(y, m - 1, d); return x.getFullYear() === y && x.getMonth() === m - 1 && x.getDate() === d ? iso(x) : null; }
  function tanggalDari(teks, basis) {   // satu baris yang isinya hanya penanda hari/tanggal -> 'YYYY-MM-DD' (tidak pernah di masa depan), selain itu null
    var s = String(teks).toLowerCase().replace(/[,:;]+/g, ' ').replace(/\s+/g, ' ').trim(), m, bd = dariIso(basis), by = bd.getFullYear(), bm = bd.getMonth() + 1, bdd = bd.getDate(), y, mo, d, r;
    if (!s || s.length > 30) return null;
    if (s === 'hari ini') return basis;
    if (s === 'kemarin') return tambahHari(basis, -1);
    if (s === 'kemarin lusa' || s === 'lusa kemarin') return tambahHari(basis, -2);
    if ((m = /^(\d{1,2}) hari (?:yang )?lalu$/.exec(s)) && +m[1] >= 1 && +m[1] <= 60) return tambahHari(basis, -+m[1]);
    if ((m = /^(?:hari )?(senin|selasa|rabu|kamis|jumat|jum'at|sabtu|minggu|ahad)(?: (.+))?$/.exec(s))) {
      if (m[2]) return tanggalDari(m[2], basis);
      return tambahHari(basis, -((bd.getDay() - NAMA_HARI[m[1]] + 7) % 7));
    }
    if ((m = /^(\d{1,2})[\/\-.](\d{1,2})(?:[\/\-.](\d{2}|\d{4}))?$/.exec(s))) {
      d = +m[1]; mo = +m[2]; y = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : by;
      r = tanggalSah(y, mo, d); if (!r) return null;
      if (r > basis) { if (m[3]) return null; r = tanggalSah(y - 1, mo, d); }
      return r;
    }
    if ((m = /^(?:(?:tgl|tanggal) )?(\d{1,2})(?: ([a-z]+))?(?: (\d{4}))?$/.exec(s))) {
      var berAwalan = /^(tgl|tanggal) /.test(s);
      d = +m[1];
      if (m[2]) { mo = NAMA_BULAN[m[2]]; if (!mo) return null; }
      else if (berAwalan && !m[3]) mo = bm;
      else return null;
      y = m[3] ? +m[3] : by;
      r = tanggalSah(y, mo, d); if (!r) return null;
      if (r > basis) {
        if (m[3]) return null;
        r = m[2] ? tanggalSah(y - 1, mo, d) : (mo === 1 ? tanggalSah(y - 1, 12, d) : tanggalSah(y, mo - 1, d));
      }
      return r;
    }
    return null;
  }
  function buatItem(x, dm, tgl) {
    var kat = tentukanKategori(x[1]);
    if (dm.jenis === 'tabungan' && kat[0] === 'Tabungan') kat = ['Pemasukan', 'Lainnya'];   // "nabung 500rb" di dompet tabungan = uang masuk
    return { nama: x[1] ? judul(x[1]) : kat[1], tipe: kat[0], sub: kat[1], jumlah: x[0], tgl: tgl };
  }
  var MAKS_BANYAK = 100;
  var HARI_RE = '(?:hari )?(?:senin|selasa|rabu|kamis|jumat|jum\'at|sabtu|minggu|ahad)(?: \\d{1,2}[\\/\\-.]\\d{1,2}(?:[\\/\\-.]\\d{2,4})?)?|kemarin lusa|kemarin|hari ini|\\d{1,2} hari (?:yang )?lalu|\\d{1,2}[\\/\\-.]\\d{1,2}(?:[\\/\\-.]\\d{2,4})?|\\d{1,2} (?:jan|feb|pebruari|mar|apr|mei|jun|jul|agu|agt|ags|sep|okt|nov|nop|des)[a-z]*';
  var HEADER_INLINE = new RegExp('(^|[\\s;,])(' + HARI_RE + ')\\s*:\\s*', 'gi');
  function bacaBanyakHari(teks, dasar) {   // pesan beberapa baris dengan penanda hari -> { grup: [{tgl, baris}] }, atau null bila bukan format itu
    var cur = { tgl: dasar, baris: [] }, urut = [cur], ada = false, hi = hariIni();
    if (teks.search(HEADER_INLINE) >= 0) teks = teks.replace(HEADER_INLINE, function (_, a, hd) { return '\n' + hd + '\n'; });   // "senin: makan 20rb; selasa: bensin 30rb" ditulis dalam satu baris
    teks.split(/\r?\n/).forEach(function (b) {
      var s = b.trim().replace(/[;,]+$/, '').trim(); if (!s) return;
      var th = tanggalDari(s, hi);
      if (th) { ada = true; cur = { tgl: th, baris: [] }; urut.push(cur); } else cur.baris.push(s);
    });
    if (!ada) return null;
    var peta = {}, grup = [];
    urut.forEach(function (g) {
      if (!g.baris.length) return;
      if (peta[g.tgl]) { peta[g.tgl].baris = peta[g.tgl].baris.concat(g.baris); return; }
      peta[g.tgl] = g; grup.push(g);
    });
    return grup.length ? { grup: grup } : null;
  }
  function siapkanBanyak(bh) {
    var dm = dompetAktif(), grup = [], total = 0, lewat = false;
    bh.grup.forEach(function (g) {
      var gagal = [], sisa = [];
      g.baris.forEach(function (b) { var tr = bacaTransfer(b); if (tr && tr.pasti) gagal.push(b + ' (pindah saldo tidak bisa dalam mode beberapa hari)'); else sisa.push(b); });
      var p = pecahPesan(sisa.join('\n')), items = p.item.map(function (x) { return buatItem(x, dm, g.tgl); });
      total += items.length;
      grup.push({ tgl: g.tgl, items: items, gagal: gagal.concat(p.gagal) });
    });
    if (total === 0) { pesanTeks('Nominal tidak ditemukan. Contoh:\nsenin\njual 350rb\nplastik 10rb\nselasa\nkulakan 200rb'); return; }
    if (total > MAKS_BANYAK) { pesanTeks('Terlalu banyak transaksi sekaligus (maksimal ' + MAKS_BANYAK + '). Pecah menjadi beberapa pesan.'); return; }
    pesanBot({ kind: 'banyak', grup: grup, dompetId: dm.id, jumlah: total, status: 'menunggu', ids: [] });
  }
  function simpanBanyak(msgId) {
    var m = cariPesan(msgId); if (!m || m.status !== 'menunggu') return;
    var wid = dompetById(m.dompetId) ? m.dompetId : state.dompet[0].id, ids = [], baru = null;
    m.grup.forEach(function (g) {
      g.items.forEach(function (it) { var tx = buatTx({ tgl: it.tgl, nama: it.nama, tipe: it.tipe, sub: it.sub, jumlah: it.jumlah, w: wid }); state.tx.push(tx); ids.push(tx.id); if (!baru || it.tgl > baru) baru = it.tgl; });
    });
    m.ids = ids; m.status = 'selesai';
    if (baru && baru.slice(0, 7) <= hariIni().slice(0, 7) && baru.slice(0, 7) !== state.bulan) state.bulan = baru.slice(0, 7);
    simpan(); renderAll(); toast(ids.length + ' catatan tersimpan');
  }
  function tolakBanyak(msgId) { var m = cariPesan(msgId); if (m && m.status === 'menunggu') { m.status = 'batal'; simpan(); renderAll(); } }
  function batalkanBanyak(msgId) {
    var m = cariPesan(msgId); if (!m || m.status !== 'selesai') return;
    state.tx = state.tx.filter(function (t) { return m.ids.indexOf(t.id) === -1; });
    m.status = 'dibatalkan'; m.ids = []; simpan(); renderAll(); toast('Dibatalkan');
  }
  function bubbleBanyak(m) {
    var dd = dompetById(m.dompetId), judulT = { menunggu: 'Pratinjau ' + m.jumlah + ' transaksi di ' + m.grup.length + ' hari', selesai: 'Tercatat ' + m.jumlah + ' transaksi di ' + m.grup.length + ' hari', batal: 'Dibatalkan', dibatalkan: 'Dibatalkan' }[m.status];
    var isi = [h('p', { class: 'bot-title', text: judulT })];
    if (dd) isi.push(h('p', { class: 'sec-note', style: 'margin:0 0 4px', text: 'Masuk ke dompet ' + dd.nama + (m.status === 'menunggu' ? '. Periksa tanggalnya dulu.' : '') }));
    var batal = m.status === 'batal' || m.status === 'dibatalkan';
    m.grup.forEach(function (g) {
      isi.push(h('div', { class: 'grup-hari' },
        h('div', { class: 'day-head', text: labelHari(g.tgl) + ' ' + g.tgl.slice(0, 4) }),
        g.items.length ? h('ul', { class: 'rows' }, g.items.map(function (it) { return barisItem(it, batal); })) : null,
        g.gagal.length ? h('p', { class: 'warn', text: 'Tidak terbaca (tanpa nominal): ' + g.gagal.join('; ') }) : null));
    });
    if (m.status === 'menunggu') {
      isi.push(h('div', { class: 'bot-foot' },
        h('button', { type: 'button', class: 'link-btn', text: 'Batal', onclick: function () { tolakBanyak(m.id); } }),
        h('button', { type: 'button', class: 'btn primary', text: 'Simpan ' + m.jumlah + ' catatan', onclick: function () { simpanBanyak(m.id); } })));
    } else if (m.status === 'selesai') {
      isi.push(h('div', { class: 'bot-foot' }, h('span', { text: '' }), h('button', { type: 'button', class: 'link-btn', text: 'Batalkan semua', onclick: function () { batalkanBanyak(m.id); } })));
    }
    return h('div', { class: 'bubble-bot' }, isi);
  }

  /* Sesuaikan saldo dengan saldo asli */
  function siapkanSaldo(target) {
    var dm = dompetAktif(), sek = saldoDompet(dm.id);
    if (target === sek) { pesanTeks('Saldo ' + dm.nama + ' sudah sesuai: ' + rpTanda(sek) + '.'); return; }
    pesanBot({ kind: 'saldo', dompetId: dm.id, target: target, sekarang: sek, status: 'menunggu' });
  }
  function jalankanSaldo(msgId) {
    var m = cariPesan(msgId); if (!m || m.status !== 'menunggu') return;
    var dm = dompetById(m.dompetId); if (!dm) { m.status = 'batal'; simpan(); renderAll(); return; }
    var sel = m.target - saldoDompet(dm.id);
    if (!sel) { m.status = 'batal'; simpan(); renderAll(); toast('Saldo sudah sesuai'); return; }
    var tx = buatTx({ tgl: hariIni(), nama: 'Penyesuaian saldo', tipe: sel > 0 ? 'Pemasukan' : 'Pengeluaran', sub: 'Lainnya', jumlah: Math.abs(sel), w: dm.id });
    state.tx.push(tx); m.txId = tx.id; m.selisih = sel; m.status = 'selesai';
    simpan(); renderAll(); toast('Saldo disesuaikan');
  }
  function tolakSaldo(msgId) { var m = cariPesan(msgId); if (m && m.status === 'menunggu') { m.status = 'batal'; simpan(); renderAll(); } }
  function batalkanSaldo(msgId) {
    var m = cariPesan(msgId); if (!m || m.status !== 'selesai') return;
    state.tx = state.tx.filter(function (t) { return t.id !== m.txId; });
    m.status = 'dibatalkan'; simpan(); renderAll(); toast('Penyesuaian dibatalkan');
  }
  function bubbleSaldo(m) {
    var dd = dompetById(m.dompetId), nama = dd ? dd.nama : 'dompet', sel = m.status === 'selesai' ? m.selisih : m.target - m.sekarang;
    var judulT = { menunggu: 'Sesuaikan saldo ' + nama, selesai: 'Saldo ' + nama + ' disesuaikan', batal: 'Penyesuaian dibatalkan', dibatalkan: 'Penyesuaian dibatalkan' }[m.status];
    var isi = [h('p', { class: 'bot-title', text: judulT }),
      h('p', { text: 'Saldo di aplikasi ' + rpTanda(m.sekarang) + ', saldo aslimu ' + rpTanda(m.target) + '.' }),
      h('p', {}, 'Selisih ', h('span', { class: 'selisih', text: (sel > 0 ? '+' : '−') + rp(sel) }), ' dicatat sebagai "Penyesuaian saldo" (' + (sel > 0 ? 'pemasukan' : 'pengeluaran') + ', hari ini).')];
    if (m.status === 'menunggu') {
      isi.push(h('div', { class: 'bot-foot' },
        h('button', { type: 'button', class: 'link-btn', text: 'Batal', onclick: function () { tolakSaldo(m.id); } }),
        h('button', { type: 'button', class: 'btn primary', text: 'Sesuaikan', onclick: function () { jalankanSaldo(m.id); } })));
    } else if (m.status === 'selesai') {
      isi.push(h('div', { class: 'bot-foot' }, h('span', { text: '' }), h('button', { type: 'button', class: 'link-btn', text: 'Batalkan', onclick: function () { batalkanSaldo(m.id); } })));
    }
    return h('div', { class: 'bubble-bot' }, isi);
  }
  function mulaiSesuaikan() {
    var f = $('#teks'); pilihTampilan('catat'); f.value = '/saldo '; f.focus(); segarkanKirim(); renderSaran();
  }

  /* Penanda hari yang belum dicatat */
  function hariKosong() {
    var ada = {}, awal = null, h0 = hariIni(), hasil = [], nol = state.nol || {}, i, d;
    state.tx.forEach(function (t) { if (t.contoh) return; if (!awal || t.tgl < awal) awal = t.tgl; if (t.tipe !== 'Transfer') ada[t.tgl] = 1; });
    if (!awal) return [];
    for (i = 1; i <= 7; i++) { d = tambahHari(h0, -i); if (d < awal) break; if (!ada[d] && !nol[d]) hasil.push(d); }
    return hasil.reverse();
  }
  function renderKosong() {
    var el = $('#kosong'), daftar = hariKosong(), pilih = $('#tgl').value;
    el.textContent = '';
    if (!daftar.length) { el.hidden = true; return; }
    el.hidden = false;
    el.append(h('span', { class: 'lbl', text: 'Belum dicatat:' }));
    daftar.forEach(function (d) {
      el.append(h('button', { type: 'button', class: 'chip' + (d === pilih ? ' aktif' : ''), title: 'Isi catatan untuk ' + labelHari(d),
        onclick: function () { $('#tgl').value = d; segarkanTanggal(); $('#teks').focus(); toast('Mengisi untuk ' + labelHari(d)); } }, labelHari(d).replace(',', '')));
    });
    el.append(h('button', { type: 'button', class: 'link-btn', text: 'Memang tidak ada', title: 'Tandai hari-hari ini memang tanpa transaksi',
      onclick: function () { if (!state.nol) state.nol = {}; daftar.forEach(function (d) { state.nol[d] = 1; }); simpanLokal(); renderKosong(); toast('Ditandai tanpa transaksi'); } }));
  }

  /* ================= Nama yang sering dipakai + saran ketikan ================= */
  function kunciNama(x) { return String(x).toLowerCase().replace(/\s+/g, ' ').trim(); }
  function namaSering(tipe) {
    var peta = {};
    state.tx.forEach(function (t) {
      if (t.tipe === 'Transfer' || t.contoh || (tipe && t.tipe !== tipe)) return;
      var k = kunciNama(t.nama); if (!k) return;
      var e = peta[k] || (peta[k] = { kunci: k, nama: t.nama, n: 0, total: 0, akhir: 0 });
      e.n++; e.total += t.jumlah; if (t.t > e.akhir) e.akhir = t.t;
    });
    return Object.keys(peta).map(function (k) { return peta[k]; }).sort(function (a, b) { return b.n - a.n || b.akhir - a.akhir || (a.kunci < b.kunci ? -1 : 1); });
  }
  function saranUntuk(v) {
    if (v.charAt(0) === '/') return { daftar: [], awal: v.length };
    var m = /^[\s\S]*\d[\d.,]*\s*(?:rb|ribu|k|jt|juta)?(?=\s|$)/i.exec(v), head = m ? m[0] : '', ekor = v.slice(head.length), pre = ekor.replace(/^\s+/, ''), awal = head.length + (ekor.length - pre.length), semua = namaSering(), hasil;
    if (!pre) {
      if (v && !/\s$/.test(v)) return { daftar: [], awal: awal };      // sedang mengetik angka
      return { daftar: semua.slice(0, 6), awal: awal, populer: true };
    }
    var k = pre.toLowerCase().replace(/\s+/g, ' '), kt = k.trim();
    hasil = semua.filter(function (e) { return e.kunci.indexOf(k) === 0 && e.kunci !== kt; });
    if (hasil.length < 6) {
      semua.forEach(function (e) {
        if (hasil.length >= 6 || e.kunci === kt || hasil.indexOf(e) >= 0) return;
        if (e.kunci.split(' ').some(function (w) { return w.indexOf(kt) === 0; })) hasil.push(e);
      });
    }
    return { daftar: hasil.slice(0, 6), awal: awal };
  }
  function renderSaran() {
    var f = $('#teks'), el = $('#saran'), r = saranUntuk(f.value);
    el.textContent = '';
    if (!r.daftar.length) { el.hidden = true; return; }
    el.hidden = false;
    if (r.populer) el.append(h('span', { class: 'lbl', text: 'Sering:' }));
    r.daftar.forEach(function (e) {
      el.append(h('button', { type: 'button', class: 'chip', title: e.n + '× dipakai',
        onmousedown: function (ev) { ev.preventDefault(); },
        onclick: function () {
          var v = f.value, aw = saranUntuk(v).awal;
          f.value = v.slice(0, aw) + e.nama + ' ';
          segarkanKirim(); renderSaran(); f.focus();
        } }, e.nama));
    });
  }

  /* ================= Analisis: cari, tren, kategori ================= */
  function ringkas(n) {
    if (n >= 1e6) return (Math.round(n / 1e5) / 10).toString().replace('.', ',') + 'jt';
    if (n >= 1e3) return Math.round(n / 1e3) + 'rb';
    return String(Math.round(n));
  }
  function rentangBulan() {
    var akhir = hariIni().slice(0, 7), n = state.an.rentang, daftar = [], i;
    if (n === 0) {
      var min = akhir; state.tx.forEach(function (t) { var b = t.tgl.slice(0, 7); if (b < min) min = b; });
      var k = min; while (k <= akhir && daftar.length < 120) { daftar.push(k); k = geserBulan(k, 1); }
      return daftar;
    }
    for (i = n - 1; i >= 0; i--) daftar.push(geserBulan(akhir, -i));
    return daftar;
  }
  function saring() {
    var a = state.an, wid = idLingkup(), bln = rentangBulan(), ada = {}, kata = kunciNama(a.q).split(' ').filter(Boolean);
    bln.forEach(function (b) { ada[b] = 1; });
    var nm = function (id) { return (dompetById(id) || { nama: '?' }).nama; };
    var daftar = state.tx.map(function (t) {
      if (t.tipe !== 'Transfer') return t;
      if (wid === null) return null;
      var masuk = dke(t) === wid && dw(t) !== wid, keluar = dw(t) === wid;
      if (!masuk && !keluar) return null;
      return Object.assign({}, t, { _trf: true, tipe: masuk ? 'Pemasukan' : 'Pengeluaran', sub: masuk ? 'Transfer masuk' : 'Transfer keluar', nama: masuk ? 'Transfer dari ' + nm(dw(t)) : 'Transfer ke ' + nm(dke(t)) });
    }).filter(function (t) {
      if (!t || t.tipe !== a.tipe || (!t._trf && !dalamLingkup(t, wid)) || !ada[t.tgl.slice(0, 7)]) return false;
      if (a.kat && t.sub !== a.kat) return false;
      if (kata.length) { var s = kunciNama(t.nama + ' ' + t.sub); for (var i = 0; i < kata.length; i++) if (s.indexOf(kata[i]) < 0) return false; }
      return true;
    }).sort(function (x, y) { return x.tgl < y.tgl ? 1 : x.tgl > y.tgl ? -1 : y.t - x.t; });
    return { daftar: daftar, bulan: bln };
  }
  function saklarDesktop(aktif) {
    return h('div', { class: 'seg desk-only', role: 'group', 'aria-label': 'Tampilan kanan' },
      h('button', { type: 'button', 'aria-pressed': aktif === 'ringkasan' ? 'true' : 'false', text: 'Ringkasan', onclick: function () { pilihTampilan('ringkasan'); } }),
      h('button', { type: 'button', 'aria-pressed': aktif === 'analisis' ? 'true' : 'false', text: 'Analisis', onclick: function () { pilihTampilan('analisis'); } }),
      h('button', { type: 'button', 'aria-pressed': 'false', text: 'Barang', onclick: function () { pilihTampilan('barang'); } }),
      h('button', { type: 'button', 'aria-pressed': 'false', text: 'Bon', onclick: function () { pilihTampilan('bon'); } }));
  }
  function labelRentang(n) { return n === 0 ? 'semua waktu' : n + ' bulan terakhir'; }
  function renderAnalisis() {
    var box = $('#analisis'), top = box.scrollTop, a = state.an, wid = idLingkup(), semua = wid === null, dm = dompetAktif();
    box.textContent = '';
    box.append(saklarDesktop('analisis'));
    box.append(h('div', { class: 'seg lingkup', role: 'group', 'aria-label': 'Cakupan analisis' },
      h('button', { type: 'button', 'aria-pressed': semua ? 'false' : 'true', onclick: function () { state.lingkup = 'dompet'; simpanLokal(); renderAll(); } }, ikon(dm.jenis, 15), dm.nama),
      h('button', { type: 'button', 'aria-pressed': semua ? 'true' : 'false', onclick: function () { state.lingkup = 'semua'; simpanLokal(); renderAll(); } }, ikon('lain', 15), 'Semua dompet')));
    box.append(h('input', { class: 'field cari', id: 'anQ', type: 'search', placeholder: 'Cari nama atau kategori, mis. kulakan', value: a.q, autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', 'aria-label': 'Cari transaksi',
      oninput: function (e) { a.q = e.target.value; a.banyak = 40; renderHasil(); } }));
    var adaTab = state.tx.some(function (t) { return t.tipe === 'Tabungan'; });
    if (a.tipe === 'Tabungan' && !adaTab) { a.tipe = 'Pengeluaran'; a.kat = ''; }
    box.append(h('div', { class: 'seg' }, ['Pengeluaran', 'Tagihan', 'Tabungan', 'Pemasukan'].filter(function (k) { return k !== 'Tabungan' || adaTab; }).map(function (k) {
      return h('button', { type: 'button', class: 't-' + k, 'aria-pressed': k === a.tipe ? 'true' : 'false', onclick: function () { a.tipe = k; a.kat = ''; renderAnalisis(); } }, h('span', { class: 'dot t' }), k);
    })));
    var selKat = h('select', { class: 'pilih', 'aria-label': 'Kategori', onchange: function (e) { a.kat = e.target.value; a.banyak = 40; renderHasil(); } },
      h('option', { value: '', text: 'Semua kategori' }), TIPE[a.tipe].concat(semua ? [] : a.tipe === 'Pengeluaran' ? ['Transfer keluar'] : a.tipe === 'Pemasukan' ? ['Transfer masuk'] : []).map(function (s) { return h('option', { value: s, text: s }); }));
    selKat.value = a.kat;
    var selRen = h('select', { class: 'pilih', 'aria-label': 'Rentang waktu', onchange: function (e) { a.rentang = parseInt(e.target.value, 10); renderAnalisis(); } },
      [[1, 'Bulan ini'], [3, '3 bulan'], [6, '6 bulan'], [12, '12 bulan'], [0, 'Semua waktu']].map(function (o) { return h('option', { value: String(o[0]), text: o[1] }); }));
    selRen.value = String(a.rentang);
    box.append(h('div', { class: 'filter' }, selKat, selRen));
    box.append(h('div', { id: 'anHasil' }));
    renderHasil();
    box.scrollTop = top;
  }
  function renderHasil() {
    var a = state.an, el = $('#anHasil'), hs = saring(), d = hs.daftar, semua = idLingkup() === null;
    if (!el) return;
    el.textContent = '';
    var total = 0, perBln = {}, perSub = {}, perNama = {};
    d.forEach(function (t) {
      total += t.jumlah; var b = t.tgl.slice(0, 7);
      perBln[b] = (perBln[b] || 0) + t.jumlah; perSub[t.sub] = (perSub[t.sub] || 0) + t.jumlah;
      var k = kunciNama(t.nama), e = perNama[k] || (perNama[k] = { nama: t.nama, n: 0, total: 0 }); e.n++; e.total += t.jumlah;
    });
    var judulFilter = a.tipe + ' · ' + labelRentang(a.rentang) + (a.kat ? ' · ' + a.kat : '') + (kunciNama(a.q) ? ' · “' + kunciNama(a.q) + '”' : '');
    el.append(h('p', { class: 'sec-note', style: 'margin:8px 0 0', text: judulFilter }));
    el.append(h('div', { class: 'stat3 t-' + a.tipe },
      h('div', {}, h('small', { text: 'Total' }), h('b', { text: rp(total) })),
      h('div', {}, h('small', { text: 'Catatan' }), h('b', { text: String(d.length) })),
      h('div', {}, h('small', { text: 'Rata-rata' }), h('b', { text: d.length ? rp(total / d.length) : '–' }))));
    if (!d.length) {
      el.append(h('div', { class: 'empty', text: 'Tidak ada ' + a.tipe.toLowerCase() + ' yang cocok. Coba ganti kata kunci atau rentang waktu.' }));
      return;
    }

    // Tren per bulan
    var bln = hs.bulan, nilai = bln.map(function (b) { return perBln[b] || 0; }), maks = Math.max.apply(null, nilai), iMaks = nilai.indexOf(maks), padat = bln.length > 7, tren = h('div', { class: 'tren t-' + a.tipe, role: 'img', 'aria-label': 'Grafik ' + a.tipe.toLowerCase() + ' per bulan' });
    bln.forEach(function (b, i) {
      var p = b.split('-').map(Number), lbl = BLN_PENDEK[p[1] - 1] + (p[1] === 1 || i === 0 ? (bln.length > 12 || a.rentang === 12 ? ' ’' + String(p[0]).slice(2) : '') : '');
      tren.append(h('div', { class: 'tren-kol' + (i === iMaks ? ' maks' : '') + (i === bln.length - 1 ? ' kini' : ''), title: labelBulan(b) + ': ' + rp(nilai[i]) },
        h('span', { class: 'tren-nilai', text: nilai[i] && (!padat || i === iMaks || i === bln.length - 1) ? ringkas(nilai[i]) : '' }),
        h('div', { class: 'tren-zona' }, h('i', { style: 'height:' + (maks ? Math.max(nilai[i] ? 3 : 0, nilai[i] / maks * 100) : 0) + '%' })),
        h('span', { class: 'tren-bln', text: lbl })));
    });
    var ket = 'Tertinggi ' + labelBulan(bln[iMaks]) + ' (' + rp(maks) + ') · rata-rata ' + rp(total / bln.length) + ' per bulan';
    if (bln.length >= 2) {
      var kini = nilai[nilai.length - 1], lalu = nilai[nilai.length - 2];
      if (lalu > 0) { var pr = Math.round((kini - lalu) / lalu * 100); ket = (pr === 0 ? 'Bulan ini sama dengan bulan lalu. ' : 'Bulan ini ' + (pr > 0 ? 'naik ' : 'turun ') + Math.abs(pr) + '% dari bulan lalu. ') + ket; }
    }
    el.append(h('div', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Tren per bulan' }), h('span', { class: 'sec-note num', text: rp(total) })), tren, h('p', { class: 'tren-ket', text: ket })));

    // Kategori terbanyak
    if (!a.kat) {
      var ks = Object.keys(perSub).sort(function (x, y) { return perSub[y] - perSub[x]; }), mk = perSub[ks[0]];
      el.append(h('div', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Paling banyak di mana' }), h('span', { class: 'sec-note', text: 'ketuk untuk menyaring' })),
        h('ul', { class: 'bars t-' + a.tipe }, ks.map(function (s) {
          return h('li', {}, h('button', { type: 'button', class: 'bar-btn', onclick: function () { a.kat = s; a.banyak = 40; renderAnalisis(); } },
            h('div', { class: 'bar-top' }, h('span', { class: 'bar-name', text: s }), h('span', { class: 'bar-val' }, rp(perSub[s]), h('span', { text: persen(perSub[s], total) }))),
            h('div', { class: 'track' }, h('i', { style: 'width:' + Math.max(2, perSub[s] / mk * 100) + '%' }))));
        }))));
    }

    // Nama terbanyak
    var ns = Object.keys(perNama).sort(function (x, y) { return perNama[y].total - perNama[x].total; }).slice(0, 8), mn = perNama[ns[0]].total;
    el.append(h('div', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Paling sering & terbesar' }), h('span', { class: 'sec-note', text: 'per nama · ketuk untuk cari' })),
      h('ul', { class: 'bars t-' + a.tipe }, ns.map(function (k) {
        var e = perNama[k];
        return h('li', {}, h('button', { type: 'button', class: 'bar-btn', onclick: function () { a.q = k; a.banyak = 40; renderAnalisis(); } },
          h('div', { class: 'bar-top' }, h('span', { class: 'bar-name', text: e.nama }), h('span', { class: 'bar-val' }, rp(e.total), h('span', { text: e.n + '×' }))),
          h('div', { class: 'track' }, h('i', { style: 'width:' + Math.max(2, e.total / mn * 100) + '%' }))));
      }))));

    // Daftar catatan
    var sec = h('div', { class: 'sec' }, h('div', { class: 'sec-head' }, h('h2', { class: 'sec-title', text: 'Catatan' }), h('span', { class: 'sec-note', text: d.length + ' catatan · ketuk untuk ubah' }))), tglSek = null, grup = null;
    d.slice(0, a.banyak).forEach(function (t) {
      if (t.tgl !== tglSek) { tglSek = t.tgl; grup = h('div', { class: 'day' }, h('div', { class: 'day-head', text: labelHari(t.tgl) + ' ' + t.tgl.slice(0, 4) })); sec.append(grup); }
      var sub = t.sub; if (semua) { var dd = dompetById(dw(t)); if (dd) sub += ' · ' + dd.nama; }
      grup.append(h('button', { type: 'button', class: 'tx t-' + t.tipe, onclick: function () { bukaEdit(t.id); } },
        h('span', { class: 'dot t' }), h('div', { class: 'row-main' }, h('div', { class: 'row-name', text: t.nama }), h('div', { class: 'row-sub', text: sub })),
        h('span', { class: 'amt' + (t.tipe === 'Pemasukan' ? ' in' : ''), text: (t.tipe === 'Pemasukan' ? '+' : '') + rp(t.jumlah) })));
    });
    if (d.length > a.banyak) sec.append(h('button', { type: 'button', class: 'btn muat-lagi', text: 'Tampilkan lebih banyak', onclick: function () { a.banyak += 40; renderHasil(); } }));
    el.append(sec);
  }

  /* ================= Lembar edit transaksi ================= */
  var hapusSiap = false;
  function isiSub(tipe, pilih) {
    var sel = $('#eSub'); sel.textContent = '';
    TIPE[tipe].forEach(function (s) { sel.append(h('option', { value: s, text: s })); });
    sel.value = TIPE[tipe].indexOf(pilih) >= 0 ? pilih : TIPE[tipe][0];
  }
  function isiPilihDompet(sel, pilih) {
    sel.textContent = '';
    state.dompet.forEach(function (d) { sel.append(h('option', { value: d.id, text: d.nama })); });
    sel.value = pilih;
  }
  function bukaEdit(id) {
    var t = state.tx.filter(function (x) { return x.id === id; })[0];
    if (!t) return;
    var trf = t.tipe === 'Transfer';
    state.edit = id; hapusSiap = false; resetHapus('#eHapus');
    $('#sheetTitle').textContent = trf ? 'Ubah transfer' : 'Ubah transaksi';
    $('#eNama').value = t.nama; $('#eJumlah').value = String(t.jumlah); $('#eTgl').value = t.tgl;
    $('#rowJenis').hidden = trf; $('#rowDompet').hidden = trf; $('#rowTrf').hidden = !trf;
    if (trf) { isiPilihDompet($('#eDari'), dw(t)); isiPilihDompet($('#eKe'), dke(t) || dw(t)); }
    else {
      var tp = $('#eTipe'); tp.textContent = '';
      Object.keys(TIPE).forEach(function (k) { if (k !== 'Tabungan' || t.tipe === 'Tabungan') tp.append(h('option', { value: k, text: k })); });
      tp.value = t.tipe; isiSub(t.tipe, t.sub); isiPilihDompet($('#eDompet'), dw(t));
    }
    $('#scrim').hidden = false; $('#eNama').focus();
  }
  function tutupEdit() { $('#scrim').hidden = true; state.edit = null; hapusSiap = false; resetHapus('#eHapus'); }
  function resetHapus(sel) { var b = $(sel); b.textContent = 'Hapus'; b.classList.remove('armed'); }

  /* ================= Lembar dompet ================= */
  var warnaPilih = 'hijau', hapusDSiap = false;
  function gambarSwatch() {
    var box = $('#dWarna'); box.textContent = '';
    WARNA.forEach(function (w) {
      box.append(h('button', { type: 'button', class: 'sw', role: 'radio', 'aria-label': w[0], 'aria-checked': w[0] === warnaPilih ? 'true' : 'false', style: '--k1:' + w[1] + ';--k2:' + w[2],
        onclick: function () { warnaPilih = w[0]; gambarSwatch(); } }));
    });
  }
  function bukaDompet(id) {
    var d = id ? dompetById(id) : null;
    state.editD = d ? d.id : null; hapusDSiap = false; resetHapus('#dHapus');
    $('#dTitle').textContent = d ? 'Atur dompet' : 'Dompet baru';
    var sel = $('#dJenis'); sel.textContent = '';
    JENIS.forEach(function (j) { sel.append(h('option', { value: j[0], text: j[1] })); });
    $('#dNama').value = d ? d.nama : ''; sel.value = d ? d.jenis : 'ewallet'; $('#dSaldo').value = d ? String(d.saldoAwal) : '';
    var dipakai = state.dompet.map(function (x) { return x.warna; });
    warnaPilih = d ? d.warna : (WARNA.filter(function (w) { return dipakai.indexOf(w[0]) < 0; })[0] || WARNA[state.dompet.length % WARNA.length])[0];
    gambarSwatch();
    var n = d ? state.tx.filter(function (t) { return t.w === d.id || t.ke === d.id; }).length : 0;
    $('#dInfo').textContent = d ? 'Saldo awal = uang yang sudah ada di dompet ini sebelum kamu mulai mencatat. Dompet ini berisi ' + n + ' catatan.' : 'Saldo awal = uang yang sudah ada di dompet ini sebelum kamu mulai mencatat.';
    $('#dHapus').hidden = !d; $('#dHapus').disabled = !!d && state.dompet.length <= 1;
    $('#scrimD').hidden = false; $('#dNama').focus();
  }
  function tutupDompet() { $('#scrimD').hidden = true; state.editD = null; hapusDSiap = false; resetHapus('#dHapus'); }
  function simpanDompet(e) {
    e.preventDefault();
    var nama = $('#dNama').value.trim().slice(0, 24), saldo = parseInt($('#dSaldo').value.replace(/\D/g, ''), 10) || 0, d = state.editD ? dompetById(state.editD) : null;
    if (!nama) { toast('Isi nama dompet'); return; }
    var kunciNama = nama.toLowerCase().replace(/[^a-z0-9]+/g, '');
    if (state.dompet.some(function (x) { return x !== d && x.nama.toLowerCase().replace(/[^a-z0-9]+/g, '') === kunciNama; })) { toast('Nama dompet itu sudah dipakai'); return; }
    if (d) { d.nama = nama; d.jenis = $('#dJenis').value; d.warna = warnaPilih; d.saldoAwal = saldo; }
    else { d = { id: newId('w-'), nama: nama, jenis: $('#dJenis').value, warna: warnaPilih, saldoAwal: saldo }; state.dompet.push(d); state.aktif = d.id; state.lingkup = 'dompet'; state.pasti = true; }
    tutupDompet(); simpan(); renderAll(); toast('Dompet tersimpan');
  }
  function hapusDompet() {
    var d = dompetById(state.editD);
    if (!d || state.dompet.length <= 1) return;
    if (state.tx.some(function (t) { return (t.w === d.id || t.ke === d.id) && (t.j || t.bon); }) || state.bon.some(function (b) { return b.w === d.id; })) {
      toast('Tidak bisa dihapus: dompet ini berisi penjualan, stok, atau bon'); return;
    }
    if (!hapusDSiap) {
      hapusDSiap = true;
      var n = state.tx.filter(function (t) { return t.w === d.id || t.ke === d.id; }).length, b = $('#dHapus');
      b.textContent = n ? 'Yakin? ' + n + ' catatan ikut terhapus' : 'Yakin hapus?'; b.classList.add('armed'); return;
    }
    state.tx = state.tx.filter(function (t) { return t.w !== d.id && t.ke !== d.id; });
    state.dompet = state.dompet.filter(function (x) { return x.id !== d.id; });
    delete state.chats[d.id];
    if (state.aktif === d.id) state.aktif = state.dompet[0].id;
    tutupDompet(); simpan(); renderAll(); toast('Dompet dihapus');
  }

  /* ================= Render & kontrol ================= */
  var CONTOH_KETIK = M.CONTOH_KETIK;
  function renderAll() {
    if (!dompetById(state.aktif)) state.aktif = state.dompet[0].id;
    tema(); renderKartu(); renderChat(); renderRingkasan(); renderAnalisis(); renderSaran(); renderKosong(); modulBarang.render(); modulBon.render();
    var dm = dompetAktif(); $('#teks').placeholder = dm.nama + ': ' + (CONTOH_KETIK[dm.jenis] || CONTOH_KETIK.lain);
  }
  function segarkanKirim() { $('#kirim').disabled = !$('#teks').value.trim(); }
  function segarkanTanggal() {
    var v = $('#tgl').value || hariIni(), alt = v !== hariIni();
    $('#tglLabel').textContent = alt ? labelPendek(v) : 'Hari ini';
    $('#datechip').classList.toggle('alt', alt);
    $('#tglReset').hidden = !alt;
    renderKosong();
  }
  function pilihTampilan(v) {
    $('#app').dataset.view = v;
    $('#navCatat').setAttribute('aria-current', v === 'catat' ? 'page' : 'false');
    $('#navRingkasan').setAttribute('aria-current', v === 'ringkasan' ? 'page' : 'false');
    $('#navAnalisis').setAttribute('aria-current', v === 'analisis' ? 'page' : 'false');
    $('#navBarang').setAttribute('aria-current', v === 'barang' ? 'page' : 'false');
    $('#navBon').setAttribute('aria-current', v === 'bon' ? 'page' : 'false');
    if (v === 'catat') { var f = $('#feed'); f.scrollTop = f.scrollHeight; }
  }

  var modulBarang, modulBon;

  /* Pulihkan cadangan: setiap isian diperiksa dulu; satu saja rusak, tidak ada data yang diganti */
  function bacaCadangan(o) {
    function wajib(ok) { if (!ok) throw new Error('rusak'); }
    function id(v) { wajib(typeof v === 'string' && v && v.indexOf('/') < 0 && v.length < 100); return v; }
    function teks(v) { wajib(v === undefined || v === null || typeof v === 'string'); return v ? v.slice(0, 120) : ''; }
    function angka(v) { wajib(typeof v === 'number' && isFinite(v)); return v; }
    function tgl(v) { wajib(typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)); return v; }
    function jual(j) { return !j ? null : j.masuk ? { b: id(j.b), q: angka(j.q), masuk: 1 } : { b: id(j.b), q: angka(j.q), beli: angka(j.beli), jual: angka(j.jual) }; }
    wajib(o && o.app === 'sipeal-umkm' && Array.isArray(o.dompet) && o.dompet.length && Array.isArray(o.tx) && Array.isArray(o.barang) && Array.isArray(o.bon));
    return {
      dompet: o.dompet.map(function (d) { wajib(d && typeof d.nama === 'string'); id(d.id); return rapikanDompet(d); }),
      tx: o.tx.map(function (t) { wajib(t && (TIPE[t.tipe] || t.tipe === 'Transfer')); return { id: id(t.id), tgl: tgl(t.tgl), nama: teks(t.nama), tipe: t.tipe, sub: teks(t.sub), jumlah: angka(t.jumlah), t: angka(t.t), contoh: false, w: id(t.w), ke: teks(t.ke), bon: teks(t.bon), j: jual(t.j) }; }),
      barang: o.barang.map(function (b) { wajib(b); var x = { id: id(b.id), nama: teks(b.nama), beli: angka(b.beli), jual: angka(b.jual) }; wajib(x.nama); if (typeof b.awal === 'number') x.awal = angka(b.awal); if (typeof b.min === 'number') x.min = angka(b.min); if (b.isi) { x.isi = {}; Object.keys(b.isi).forEach(function (k) { x.isi[teks(k)] = angka(b.isi[k]); }); } return x; }),
      bon: o.bon.map(function (b) { wajib(b); return { id: id(b.id), tgl: tgl(b.tgl), t: angka(b.t), nama: teks(b.nama), ket: teks(b.ket), jumlah: angka(b.jumlah), w: id(b.w), j: jual(b.j) }; })
    };
  }
  function cadangan() {
    return { app: 'sipeal-umkm', v: 1, dibuat: new Date().toISOString(), dompet: state.dompet, tx: state.tx.filter(function (t) { return !t.contoh; }), barang: state.barang, bon: state.bon };
  }
  function pulihkan(d) {
    state.dompet = d.dompet; state.tx = d.tx; state.barang = d.barang; state.bon = d.bon;
    state.chats = {}; state.contoh = false; state.nol = {}; state.aktif = state.dompet[0].id; state.lingkup = 'dompet'; state.bulan = hariIni().slice(0, 7);
    modulCepat.reset(); state.pasti = true; simpan(); renderAll();
  }
  var modulCepat;
  function catatCepat(keranjang, pelanggan) {
    var dm = dompetAktif(), tgl = $('#tgl').value || hariIni();
    if (pelanggan) {
      var nama = judul(pelanggan);
      var lama = state.bon.filter(function (b) { return b.nama.toLowerCase() === nama.toLowerCase(); })[0];
      if (lama) nama = lama.nama;
      catatBon([{ barang: keranjang, bon: keranjang.map(function (x) { return { nama: nama, ket: x.b.nama + ' × ' + x.q, jumlah: x.q * x.b.jual, j: { b: x.b.id, q: x.q, beli: x.b.beli, jual: x.b.jual } }; }) }], dm, tgl);
    } else catatJual(keranjang, dm, tgl);
    var ym = tgl.slice(0, 7); if (ym === hariIni().slice(0, 7)) state.bulan = ym;
    state.pasti = true; simpan(); renderAll(); toast(pelanggan ? 'Bon tercatat' : 'Penjualan tersimpan');
  }
  function isiChat(teks) { var f = $('#teks'); pilihTampilan('catat'); f.value = teks; f.focus(); segarkanKirim(); }
  function mulai() {
    modulBarang = window.SipealBarang.pasang({ h: h, $: $, rp: rp, state: state, newId: newId, simpan: simpan, toast: toast, bacaNominal: bacaNominal });
    modulBon = window.SipealBon.pasang({ h: h, $: $, rp: rp, state: state, simpan: simpan, renderAll: renderAll, toast: toast, bacaNominal: bacaNominal, labelHari: labelHari, isiChat: isiChat,
      jual: modulBarang.jual, awalanBarang: function (s) { var x = String(s).toLowerCase(); return !!modulBarang.awalan(x) || state.barang.some(function (b) { return b.nama.toLowerCase() === x; }); } });
    if (!muat()) { isiContoh(); }
    $('#tgl').value = hariIni(); $('#tgl').max = tambahHari(hariIni(), 0);
    segarkanTanggal(); segarkanKirim();
    var basisHari = hariIni();
    function cekGantiHari() {   // aplikasi dibuka lagi di hari lain: tanggal otomatis ikut hari ini, penanda hari kosong diperbarui
      var sekarang = hariIni(); if (sekarang === basisHari) return;
      if ($('#tgl').value === basisHari) $('#tgl').value = sekarang;
      basisHari = sekarang; $('#tgl').max = sekarang; segarkanTanggal(); renderAll();
    }
    document.addEventListener('visibilitychange', function () { if (!document.hidden) cekGantiHari(); });
    window.addEventListener('focus', cekGantiHari);
    $('#tglReset').addEventListener('click', function () { $('#tgl').value = hariIni(); segarkanTanggal(); $('#teks').focus(); });

    $('#composer').addEventListener('submit', function (e) { e.preventDefault(); var f = $('#teks'); var v = f.value; f.value = ''; f.style.height = ''; segarkanKirim(); kirimPesan(v); });
    var shiftTekan = false;
    function ukurTeks() { var f = $('#teks'); f.style.height = 'auto'; f.style.height = Math.min(f.scrollHeight, 132) + 'px'; }
    $('#teks').addEventListener('input', function () { segarkanKirim(); renderSaran(); ukurTeks(); });
    $('#teks').addEventListener('keydown', function (e) {
      shiftTekan = e.shiftKey;
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!$('#kirim').disabled) $('#composer').requestSubmit(); }
    });
    $('#teks').addEventListener('beforeinput', function (e) {   // tombol Enter di keyboard HP: kirim (baris baru hanya lewat tempel atau Shift+Enter)
      if (e.inputType === 'insertLineBreak' && !shiftTekan) { e.preventDefault(); if (!$('#kirim').disabled) $('#composer').requestSubmit(); }
    });
    $('#tgl').addEventListener('change', segarkanTanggal);
    $('#fileImpor').addEventListener('change', pilihFileImpor);
    $('#navCatat').addEventListener('click', function () { pilihTampilan('catat'); });
    $('#navRingkasan').addEventListener('click', function () { pilihTampilan('ringkasan'); });
    $('#navAnalisis').addEventListener('click', function () { pilihTampilan('analisis'); });
    $('#total').addEventListener('click', bukaGabungan);
    $('#navBarang').addEventListener('click', function () { pilihTampilan('barang'); });
    $('#navBon').addEventListener('click', function () { pilihTampilan('bon'); });
    Array.prototype.forEach.call(document.querySelectorAll('[data-ke]'), function (b) { b.addEventListener('click', function () { pilihTampilan(b.getAttribute('data-ke')); }); });

    $('#eTipe').addEventListener('change', function () { isiSub($('#eTipe').value, null); });
    $('#eTutup').addEventListener('click', tutupEdit);
    $('#scrim').addEventListener('click', function (e) { if (e.target === $('#scrim')) tutupEdit(); });
    $('#dTutup').addEventListener('click', tutupDompet);
    $('#scrimD').addEventListener('click', function (e) { if (e.target === $('#scrimD')) tutupDompet(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (!$('#scrim').hidden) tutupEdit(); else if (!$('#scrimD').hidden) tutupDompet();
    });
    $('#eHapus').addEventListener('click', function () {
      if (!hapusSiap) { hapusSiap = true; var b = $('#eHapus'); b.textContent = 'Yakin hapus?'; b.classList.add('armed'); return; }
      var id = state.edit; state.tx = state.tx.filter(function (t) { return t.id !== id; });
      tutupEdit(); simpan(); renderAll(); toast('Transaksi dihapus');
    });
    $('#editForm').addEventListener('submit', function (e) {
      e.preventDefault();
      var t = state.tx.filter(function (x) { return x.id === state.edit; })[0];
      if (!t) { tutupEdit(); return; }
      var jumlah = parseInt($('#eJumlah').value.replace(/\D/g, ''), 10);
      if (!jumlah || jumlah <= 0) { toast('Isi jumlah dengan angka'); return; }
      if (t.tipe === 'Transfer') {
        var dari = $('#eDari').value, ke = $('#eKe').value;
        if (dari === ke) { toast('Dompet asal dan tujuan harus berbeda'); return; }
        t.w = dari; t.ke = ke;
      } else {
        t.tipe = $('#eTipe').value; t.sub = $('#eSub').value; t.w = $('#eDompet').value;
        if (t.j && (t.j.masuk ? t.tipe !== 'Pengeluaran' || t.sub !== 'Kulakan' : t.tipe !== 'Pemasukan' || t.sub !== 'Penjualan')) t.j = null;
        if (t.tipe !== 'Pemasukan' || t.sub !== 'Pelunasan Bon') t.bon = '';
      }
      t.nama = $('#eNama').value.trim() || t.nama; t.jumlah = jumlah; t.tgl = $('#eTgl').value || t.tgl;
      tutupEdit(); simpan(); renderAll(); toast('Tersimpan');
    });
    $('#dForm').addEventListener('submit', simpanDompet);
    $('#dHapus').addEventListener('click', hapusDompet);

    modulCepat = window.SipealCepat.pasang({ h: h, $: $, rp: rp, state: state, ketStok: modulBarang.ketStok, dompet: dompetAktif, catat: catatCepat });
    state.pasti = true; renderAll(); pilihTampilan('catat');
  }

  window.Sipeal = { cadangan: cadangan, bacaCadangan: bacaCadangan, pulihkan: pulihkan, renderAll: renderAll, simpanLokal: simpanLokal, resetLokal: resetLokal, toast: toast, bacaImpor: bacaImpor, pecahPesan: pecahPesan, bacaNominal: bacaNominal, tentukanKategori: tentukanKategori,
    bacaTransfer: bacaTransfer, state: state, hitungBulan: hitungBulan, saldoDompet: saldoDompet, totalSaldo: totalSaldo, saring: saring, tanggalDari: tanggalDari, bacaBanyakHari: bacaBanyakHari, hariKosong: hariKosong, saranUntuk: saranUntuk, namaSering: namaSering, kirim: kirimPesan, pilihDompet: pilihDompet, rp: rp };
  mulai();
})();
