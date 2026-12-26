/* Modul Dagang: kategori, kata kunci, dompet awal, dan data contoh.
   Ubah di sini kalau istilah toko berbeda; app.js tidak perlu disentuh. */
window.SipealModul = {
  TIPE: {
    Pemasukan: ['Penjualan', 'Tambah Modal', 'Pelunasan Bon', 'Lainnya'],
    Pengeluaran: ['Kulakan', 'Kemasan', 'Gaji Karyawan', 'Transport', 'Operasional', 'Ambil Pribadi', 'Lainnya'],
    Tagihan: ['Sewa Tempat', 'Listrik', 'Air', 'Internet', 'Cicilan', 'Iuran', 'Lainnya'],
    Tabungan: ['Dana Cadangan', 'Lainnya']
  },

  TABUNGAN_BAWAAN: 'Dana Cadangan',
  TRIGGER_TABUNGAN: ['nabung', 'tabung', 'tabungan', 'setor'],
  SUB_TABUNGAN: { 'Dana Cadangan': ['cadangan', 'darurat'] },

  SUB_PEMASUKAN: {
    'Penjualan': ['jual', 'jualan', 'penjualan', 'omzet', 'omset', 'laku'],
    'Tambah Modal': ['modal', 'tambah modal', 'suntik modal'],
    'Pelunasan Bon': ['pelunasan', 'lunas bon', 'bayar bon']
  },
  TRIGGER_PEMASUKAN_LAIN: ['pemasukan', 'terima', 'masuk'],

  SUB_TAGIHAN: {
    'Sewa Tempat': ['sewa', 'kontrakan', 'kios'], 'Listrik': ['listrik', 'token', 'pln'], 'Air': ['pdam', 'tagihan air'],
    'Internet': ['wifi', 'internet'], 'Cicilan': ['cicilan', 'angsuran'], 'Iuran': ['iuran', 'keamanan', 'kebersihan', 'retribusi']
  },

  SUB_PENGELUARAN: {
    'Kulakan': ['kulakan', 'kulak', 'restok', 'restock', 'stok', 'grosir', 'agen', 'supplier'],
    'Kemasan': ['plastik', 'kresek', 'kemasan', 'bungkus', 'kantong'],
    'Gaji Karyawan': ['gaji', 'upah', 'karyawan'],
    'Transport': ['bensin', 'parkir', 'ojek', 'ongkir', 'angkut'],
    'Operasional': ['sabun', 'galon', 'gas', 'atk', 'nota', 'perbaikan'],
    'Ambil Pribadi': ['ambil pribadi', 'prive', 'pribadi', 'uang dapur']
  },

  /* id tidak boleh diganti, karena dipakai penyimpanan */
  DOMPET: [
    { id: 'w-cash', nama: 'Kas Toko', jenis: 'cash', warna: 'hijau', saldoAwal: 0 },
    { id: 'w-ewallet', nama: 'QRIS', jenis: 'ewallet', warna: 'ungu', saldoAwal: 0 },
    { id: 'w-tabungan', nama: 'Rekening', jenis: 'bank', warna: 'biru', saldoAwal: 0 }
  ],

  CHIPS: {
    cash: ['jual 350rb', 'kulakan 200rb', 'plastik 10rb', 'ambil pribadi 50rb'],
    ewallet: ['jual 75rb', 'kulakan 100rb'],
    bank: ['jual 150rb', 'sewa 500rb'],
    tabungan: ['nabung cadangan 100rb'],
    lain: ['jual 350rb', 'kulakan 200rb']
  },
  CONTOH_KETIK: { cash: 'jual 350rb', ewallet: 'jual 75rb', bank: 'sewa 500rb', tabungan: 'nabung cadangan 100rb', lain: 'tulis transaksi' },

  /* d = tanggal bulan ini, dl = bulan lalu; C, E = id dompet */
  contoh: function (d, dl, C, E) {
    return [
      [dl(1), 'Tambah Modal', 'Pemasukan', 'Tambah Modal', 2000000, C], [dl(2), 'Kulakan Jajan', 'Pengeluaran', 'Kulakan', 900000, C],
      [dl(10), 'Penjualan', 'Pemasukan', 'Penjualan', 1450000, C],
      [d(1), 'Kulakan Sembako', 'Pengeluaran', 'Kulakan', 750000, C], [d(2), 'Penjualan', 'Pemasukan', 'Penjualan', 420000, C],
      [d(3), 'Plastik Kresek', 'Pengeluaran', 'Kemasan', 18000, C], [d(3), 'Penjualan QRIS', 'Pemasukan', 'Penjualan', 85000, E],
      [d(4), 'Token Listrik', 'Tagihan', 'Listrik', 100000, C], [d(5), 'Ambil Pribadi', 'Pengeluaran', 'Ambil Pribadi', 50000, C]
    ];
  }
};
