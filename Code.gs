// WISMIR: penghubung Dashboard + POS ke Google Sheets
// Kode ini TIDAK perlu diedit. PIN tidak ditulis di sini (file ini ada di GitHub publik).
//
// Pemasangan pertama:
//  1. Google Sheet > Extensions > Apps Script, tempel kode ini, simpan (Ctrl+S).
//  2. Pilih fungsi "setup" di toolbar, klik Run, izinkan akses. Semua tab dibuat otomatis.
//  3. Kembali ke Google Sheet, muat ulang halaman. Menu "WISMIR" muncul > Atur PIN.
//  4. Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone). Salin URL /exec.
//
// Update kode: hapus semua, tempel kode baru, simpan, lalu
//  Deploy > Manage deployments > Edit (pensil) > Version: New version > Deploy. URL tetap sama, PIN tetap tersimpan.

// ---- Tab milik Dashboard (ditulis ulang penuh setiap sync dari dashboard) ----
const HEADERS = {
  Keuangan: ['id', 'tanggal', 'jenis', 'kategori', 'jumlah', 'channel', 'catatan'],
  // Stok & Staff = daftar produk & karyawan untuk dashboard DAN POS (diatur dari dashboard).
  // stokToko tidak dipakai lagi (stok toko dihitung dari POS); kolomnya dibiarkan supaya urutan tidak bergeser.
  Stok: ['id', 'nama', 'varian', 'stokToko', 'stokOnline', 'min', 'harga', 'kategori', 'aktif', 'sku', 'cogs', 'brand'],
  Tugas: ['id', 'judul', 'tempo', 'selesai', 'div', 'repeat', 'jam', 'every', 'unit', 'link'],
  Purchasing: ['id', 'date', 'name', 'category', 'qty', 'total'],
  // toko (v26, owner 2026-12-08) = nama toko tempat karyawan bertugas, dipisah koma; kosong = semua toko (POS: daftar karyawan saat buka shift)
  Staff: ['id', 'joined', 'name', 'aktif', 'toko'],
  // sumber = toko asal stok untuk toko online; produk = daftar id produk (JSON), kosong = semua produk
  Store: ['id', 'name', 'type', 'address', 'sumber', 'produk'],
  Production: ['id', 'date', 'name', 'qty', 'material', 'matQty', 'unitCost', 'status', 'total'],
  Marketing: ['id', 'name', 'channel', 'status', 'start', 'end', 'budget', 'spent', 'revenue'],
  // Supplier = bulan rekap supplier yang sudah dibayar (satu baris per bulan, dari dashboard > Production > Supplier)
  Supplier: ['id', 'bulan', 'total', 'paidOn'],
  // Penjualan = rekap penjualan per bulan (impor riwayat lama dari dashboard > Finance > Sales): bulan yyyy-mm, toko, sku, qty, total
  Penjualan: ['id', 'bulan', 'toko', 'sku', 'qty', 'total'],
  // Recurring = pengeluaran berulang (dashboard > Operational > Expense > Recurring): repeat Monthly/Weekly/Daily/Yearly, next = tanggal berikutnya
  Recurring: ['id', 'kategori', 'jumlah', 'catatan', 'repeat', 'next'],
  // Annual = pengeluaran yang dibayar sekaligus di awal (dashboard > Operational > Expense > Annually), dibagi rata per bulan dari bulan 'dari' sampai 'sampai' (yyyy-mm)
  Annual: ['id', 'kategori', 'jumlah', 'catatan', 'dari', 'sampai'],
  // COGS = riwayat COGS produk (v20, owner 2026-11-24): COGS baru berlaku mulai tanggal 'dari' (yyyy-mm-dd, kosong = sejak awal),
  // supaya laba bulan yang sudah lewat tidak berubah ketika COGS produk diganti
  COGS: ['id', 'pid', 'dari', 'cogs'],
  // Konten (v26, owner 2026-12-13): ide konten medsos (dashboard > Marketing > Content). jenis Reels/TikTok/Carousel/Photo/Story, status Idea/Ready/Posted,
  // foto = nama file foto katalog dipisah '|', prompt = prompt Gemini, teks = teks yang tampil di foto/video (ikut disalin bersama prompt)
  Konten: ['id', 'judul', 'jenis', 'tanggal', 'status', 'bahan', 'foto', 'prompt', 'teks', 'caption'],
  // Payment (v32, owner 2026-12-23): setelan pembayaran dari dashboard > Settings > Payment. Satu baris (id 'cfg'), kolom data = JSON:
  // rekening bank, nama EDC, QRIS (teks statis), jenis tambahan, dan pilihan tiap toko. Tablet POS menariknya bersama tab Store.
  Payment: ['id', 'data'],
};

// ---- Tab milik POS (baris ditambah / diperbarui per id, tidak pernah dihapus massal) ----
// POS Produk & POS Karyawan hanya arsip dari versi lama POS; dashboard memindahkannya ke Stok & Staff.
const POS = {
  'POS Produk': ['id', 'nama', 'kategori', 'aktif'],
  'POS Karyawan': ['id', 'nama', 'aktif'],
  'POS Stok': ['id', 'tanggal', 'jam', 'produk', 'dari', 'ke', 'qty', 'oleh', 'catatan', 'status', 'jenis', 'ref', 'pid', 't'],
  'POS Kasir': ['id', 'tanggal', 'jam', 'toko', 'shiftId', 'metode', 'total', 'dibayar', 'kembalian', 'rincian', 'status', 'items', 'pays', 't'],
  'POS Shift': ['id', 'tanggal', 'toko', 'buka', 'tutup', 'karyawan', 'kasAwal', 'penjualanTunai', 'kasMasuk', 'kasKeluar', 'kasSeharusnya', 'tunai', 'transfer', 'edc', 'totalPenjualan', 'transaksi', 'mutasiKas', 'tBuka', 'tTutup'],
  'POS Absen': ['id', 'tanggal', 'jam', 'toko', 'nama', 'shiftId', 'staffId', 't'],
  // v21 (owner 2026-11-27): POS > Audit (mode owner). Status stok per foto produk di katalog wismir.id, per toko, per size.
  // Tidak terhubung ke stok. id = toko|nama file foto; status = JSON {size: ok/low/out} (size 'all' = tanpa pilihan size).
  'POS Audit': ['id', 'toko', 'produk', 'foto', 'status', 'oleh', 'waktu', 't'],
  // v33 (owner 2026-12-25): foto antar toko (POS > Request > Kirim foto). Hanya catatan; file fotonya ada di folder Drive "Foto antar toko WISMIR"
  // (fid = id file). Semua toko melihatnya, dan semuanya dihapus tiap malam (fotoBersih). status 'DEL' = dihapus.
  'POS Foto': ['id', 'dari', 'catatan', 't', 'status', 'fid'],
};
const UPD = '_upd'; // waktu server saat baris terakhir diubah (untuk sync bertahap POS)

// Kolom angka. Kolom lain disimpan sebagai TEKS supaya Sheets tidak mengubah
// "2026-11-04" menjadi tanggal (yang bisa bergeser sehari karena zona waktu).
const NUM = {
  Keuangan: ['jumlah'], Stok: ['stokToko', 'stokOnline', 'min', 'harga', 'cogs'], Tugas: ['every'],
  Purchasing: ['qty', 'total'], Production: ['qty', 'matQty', 'unitCost', 'total'],
  Marketing: ['budget', 'spent', 'revenue'], Supplier: ['total'], Penjualan: ['qty', 'total'], Recurring: ['jumlah'], Annual: ['jumlah'], COGS: ['cogs'],
  'POS Stok': ['qty', 'nilai'], 'POS Foto': ['t'], 'POS Kasir': ['total', 'dibayar', 'kembalian'],
  'POS Shift': ['kasAwal', 'penjualanTunai', 'kasMasuk', 'kasKeluar', 'kasSeharusnya', 'tunai', 'transfer', 'edc', 'totalPenjualan', 'transaksi', 'qris'],
};

// ---- PIN: disimpan di Script Properties, bukan di kode, jadi aman saat kode diganti ----
function getPin() { return PropertiesService.getScriptProperties().getProperty('PIN') || ''; }
const NO_PIN = 'PIN belum diatur. Buka Google Sheet > menu WISMIR > Atur PIN.';

// ---- Kunci perangkat (v28) ----
const MAX_BAD = 5, LOCK_MIN = 15, MAX_DEV = 40;
function P_() { return PropertiesService.getScriptProperties(); }
function hashTok(t) { return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(t))); }
function devs() { try { return JSON.parse(P_().getProperty('DEVS') || '{}') || {}; } catch (e) { return {}; } }
function devsSave(d) { P_().setProperty('DEVS', JSON.stringify(d)); }
// Cek PIN dengan pembatas percobaan. Mengembalikan null kalau benar, atau objek error.
function pinCheck(pin) {
  const want = getPin();
  if (!want) return { ok: false, error: NO_PIN };
  const P = P_(), now = Date.now(), lu = Number(P.getProperty('lockUntil')) || 0;
  if (lu > now) return { ok: false, locked: true, error: 'Terlalu banyak PIN salah. Terkunci sekitar ' + Math.ceil((lu - now) / 60000) + ' menit lagi. Perangkat yang sudah terdaftar tidak terganggu.' };
  if (String(pin == null ? '' : pin) === want) { P.deleteProperty('badN'); P.deleteProperty('badT'); return null; }
  let n = Number(P.getProperty('badN')) || 0, t = Number(P.getProperty('badT')) || 0;
  if (!t || now - t > LOCK_MIN * 60000) { n = 0; t = now; }
  n++;
  if (n >= MAX_BAD) {
    P.setProperty('lockUntil', String(now + LOCK_MIN * 60000)); P.deleteProperty('badN'); P.deleteProperty('badT');
    try { tgSend('⚠️ WISMIR: PIN Google Sheet salah ' + MAX_BAD + ' kali. Pendaftaran perangkat dan PIN dikunci ' + LOCK_MIN + ' menit. Kalau bukan Bos yang mencoba, ganti PIN di menu WISMIR > Atur PIN. Perangkat terdaftar tetap jalan.'); } catch (e) {}
    return { ok: false, locked: true, error: 'Terlalu banyak PIN salah. Terkunci ' + LOCK_MIN + ' menit.' };
  }
  P.setProperty('badN', String(n)); P.setProperty('badT', String(t));
  return { ok: false, error: 'PIN salah' };
}
// Cek akses sebuah permintaan: token perangkat (disarankan) atau PIN lama (aplikasi yang belum diperbarui). null = boleh.
function authCheck(p) {
  if (p.tok) {
    if (devs()[hashTok(p.tok)]) return null;
    return { ok: false, unreg: true, error: 'Perangkat ini belum terdaftar atau sudah dicabut. Masukkan PIN Google Sheets lagi di pengaturan.' };
  }
  if (!getPin()) return { ok: false, error: NO_PIN };
  if (P_().getProperty('pinOff') === '1') return { ok: false, unreg: true, error: 'PIN lama sudah dimatikan. Perbarui aplikasi (muat ulang halaman), lalu masukkan PIN sekali di pengaturan untuk mendaftarkan perangkat.' };
  return pinCheck(p.pin);
}
// Dipanggil di dalam kunci skrip: catat terakhir dipakai (paling sering sekali per jam, supaya tidak menulis terus).
function touchDev(tok, store) {
  if (!tok) return;
  const d = devs(), h = hashTok(tok), x = d[h], now = Date.now();
  if (!x) return;
  let ch = now - (x.last || 0) > 3600e3;
  // Tablet POS yang pindah toko / mendaftar sebelum toko dipilih: nama "POS <toko> · <label>" ikut toko sekarang.
  store = String(store || '').trim().slice(0, 30);
  if (store && /^POS( |$)/.test(x.n || '')) {
    const i = String(x.n).indexOf(' · '), lab = i >= 0 ? String(x.n).slice(i) : '';
    const nn = ('POS ' + store + lab).slice(0, 60);
    if (nn !== x.n) { x.n = nn; ch = true; }
  }
  if (ch) { x.last = now; devsSave(d); }
}
function devRegister(pin, name) {
  const e = pinCheck(pin);
  if (e) return e;
  const tok = (Utilities.getUuid() + Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
  let d = devs();
  const ks = Object.keys(d);
  if (ks.length >= MAX_DEV) { ks.sort(function (a, b) { return (d[a].last || d[a].at) - (d[b].last || d[b].at); }); delete d[ks[0]]; }
  const now = Date.now();
  d[hashTok(tok)] = { n: String(name || 'Perangkat').slice(0, 40), at: now, last: now };
  devsSave(d);
  return { ok: true, tok: tok, v: CODE_VERSION };
}
function devList() {
  const d = devs();
  return Object.keys(d).map(function (h) { return { h: h, n: d[h].n, at: d[h].at, last: d[h].last }; }).sort(function (a, b) { return a.at - b.at; });
}
// sel: nomor (1..n), 'semua'. Mengembalikan jumlah yang dicabut.
function devRevoke(sel) {
  const l = devList(), d = devs();
  let gone = 0;
  if (String(sel).toLowerCase() === 'semua') { gone = l.length; devsSave({}); return gone; }
  String(sel).split(/[ ,;]+/).forEach(function (x) { const i = Number(x) - 1; if (l[i] && d[l[i].h]) { delete d[l[i].h]; gone++; } });
  devsSave(d);
  return gone;
}
// v29: salinan semua tab POS sebelum "Mulai baru" ('Cadangan POS Stok', ...; hanya salinan terakhir disimpan). Mengembalikan jumlah baris per tab.
function backupPosTabs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), counts = {};
  Object.keys(POS).forEach(function (n) {
    const sh = sheetFor(n), last = Math.max(1, sh.getLastRow()), w = colsFor(n).length;
    let bk = ss.getSheetByName('Cadangan ' + n);
    if (!bk) bk = ss.insertSheet('Cadangan ' + n);
    bk.clear();
    const src = sh.getRange(1, 1, last, w), dst = bk.getRange(1, 1, last, w);
    dst.setNumberFormats(src.getNumberFormats());
    dst.setValues(src.getValues());
    bk.setFrozenRows(1);
    counts[n] = last - 1;
  });
  return counts;
}

// ---- v30: cadangan harian Sheet + Restore (owner 2026-12-20) ----
// Salinan lengkap Sheet (makeCopy) ke folder Drive "Cadangan WISMIR". Nama: "WISMIR · harian · 2026-12-21", "WISMIR · bulanan · 2026-12",
// "WISMIR · sebelum restore · 2026-12-21 10:30". Simpan 30 harian + 12 bulanan (awal bulan) + 5 "sebelum restore". Yang lebih lama ke Sampah Drive.
// Setiap salinan diberi tab "_meta" (hanya di salinan): bulan tutup buku, versi data, epoch.
const BK_NAME = 'Cadangan WISMIR', BK_KEEP = { 'harian': 30, 'bulanan': 12, 'sebelum restore': 5 };
function bkFolder() {
  const P = P_(); let f = null;
  const id = P.getProperty('bkFolder');
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { const it = DriveApp.getFoldersByName(BK_NAME); f = it.hasNext() ? it.next() : DriveApp.createFolder(BK_NAME); P.setProperty('bkFolder', f.getId()); }
  return f;
}
function bkNow(fmt) { return Utilities.formatDate(new Date(), 'Asia/Jakarta', fmt); }
function bkMake(kind, stamp) {
  const ss = SpreadsheetApp.getActiveSpreadsheet(), folder = bkFolder(), name = 'WISMIR · ' + kind + ' · ' + stamp;
  const old = folder.getFilesByName(name); while (old.hasNext()) old.next().setTrashed(true); // dua kali dalam sehari = yang baru menggantikan
  const file = DriveApp.getFileById(ss.getId()).makeCopy(name, folder);
  const m = SpreadsheetApp.openById(file.getId()).insertSheet('_meta');
  m.getRange(1, 1, 5, 2).setNumberFormat('@').setValues([['bukuTutup', bukuTutupTo()], ['dashVer', dashVer()], ['posEpoch', posEpoch()], ['dibuat', new Date().toISOString()], ['jenis', kind]]);
  return file;
}
function bkList() {
  const it = bkFolder().getFiles(), l = [];
  while (it.hasNext()) {
    const f = it.next(), m = /^WISMIR · (harian|bulanan|sebelum restore) · (.+)$/.exec(f.getName());
    if (m) l.push({ id: f.getId(), name: f.getName(), kind: m[1], label: m[2], at: f.getDateCreated().getTime() });
  }
  return l.sort(function (a, b) { return b.at - a.at; });
}
function bkPrune() {
  const l = bkList(); let gone = 0;
  Object.keys(BK_KEEP).forEach(function (k) {
    l.filter(function (x) { return x.kind === k; }).slice(BK_KEEP[k]).forEach(function (x) { DriveApp.getFileById(x.id).setTrashed(true); gone++; });
  });
  return gone;
}
// Cadangan harian (dan awal bulan). Dipegang bersama kunci skrip supaya tidak menyalin saat dashboard setengah menyimpan.
function bkRun(held) { // held = pemanggil (doPost) sudah memegang kunci skrip
  const lock = LockService.getScriptLock();
  if (!held) lock.waitLock(30000);
  try {
    const day = bkNow('yyyy-MM-dd');
    bkMake('harian', day);
    if (day.slice(8) === '01') bkMake('bulanan', day.slice(0, 7));
    return { ok: true, day: day, trashed: bkPrune() };
  } finally { if (!held) lock.releaseLock(); }
}
// ---- v33 (owner 2026-12-25): foto antar toko. File di Drive, catatan di tab 'POS Foto', semua dihapus tiap malam ----
const FOTO_NAME = 'Foto antar toko WISMIR', FOTO_MAX = 2200000; // batas teks base64 (~1,6 MB foto)
function fotoFolder() {
  const P = P_(); let f = null;
  const id = P.getProperty('fotoFolder');
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { const it = DriveApp.getFoldersByName(FOTO_NAME); f = it.hasNext() ? it.next() : DriveApp.createFolder(FOTO_NAME); P.setProperty('fotoFolder', f.getId()); }
  return f;
}
function fotoRow(id) { return readSheet('POS Foto').filter(function (r) { return String(r.id) === id; })[0] || null; }
// v35: file foto bisa diunggah LEBIH AWAL (fotoFile, selagi kasir mengetik catatan); baru saat Kirim, fotoUp menulis barisnya (cepat) dan
// foto kecil (mini) ikut di baris itu. File yang tidak pernah dikirim tidak punya baris, jadi tidak tampil di toko lain, dan dibuang oleh fotoDel / fotoBersih.
function fotoFileFor(id, data) {
  const folder = fotoFolder(), ex = folder.getFilesByName(id + '.jpg');
  if (ex.hasNext()) return ex.next().getId();
  if (!data) return '';
  return folder.createFile(Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', id + '.jpg')).getId();
}
function fotoOkId(id) { return /^[A-Za-z0-9_-]{4,40}$/.test(id); }
function fotoFile(b) {
  const id = String(b.id || ''), data = String(b.data || '');
  if (!fotoOkId(id)) return { ok: false, error: 'Kode foto tidak valid.' };
  if (!data || data.length > FOTO_MAX) return { ok: false, error: 'Foto kosong atau terlalu besar.' };
  fotoFileFor(id, data);
  return { ok: true, now: Date.now() };
}
function fotoUp(b) {
  const id = String(b.id || '');
  if (!fotoOkId(id)) return { ok: false, error: 'Kode foto tidak valid.' };
  const data = String(b.data || '');
  if (data.length > FOTO_MAX) return { ok: false, error: 'Foto terlalu besar.' };
  const old = fotoRow(id);
  if (old && old.status === 'DEL') return { ok: true, now: Date.now() };       // sudah dihapus: jangan dihidupkan lagi
  let fid = old && old.fid ? String(old.fid) : fotoFileFor(id, data);           // kirim ulang setelah koneksi putus / file sudah diunggah lebih awal: pakai file yang sama
  if (!fid) return { ok: false, nofile: true, error: 'File foto belum ada di Drive.' };
  let mini = String(b.mini || '');
  if (mini.indexOf('data:image/jpeg;base64,') !== 0 || mini.length > 45000) mini = ''; // satu kotak Sheet maksimal 50.000 karakter
  const lk = LockService.getScriptLock(); lk.waitLock(30000);   // kunci hanya untuk menulis baris (file Drive sudah selesai di atas)
  try { upsert('POS Foto', [{ id: id, dari: String(b.dari || '').slice(0, 60), catatan: String(b.catatan || '').slice(0, 120), t: Number(b.t) || Date.now(), status: '', fid: fid, mini: mini }]); } finally { lk.releaseLock(); }
  fotoJadwal();
  return { ok: true, now: Date.now() };
}
function fotoGet(id) {
  const r = fotoRow(id); // hanya file yang tercatat di tab: tidak bisa membaca file Drive lain
  if (!r || r.status === 'DEL' || !r.fid) return { ok: false, gone: true, error: 'Foto sudah dihapus.' };
  let f; try { f = DriveApp.getFileById(String(r.fid)); if (f.isTrashed && f.isTrashed()) return { ok: false, gone: true, error: 'Foto sudah dihapus.' }; } catch (e) { return { ok: false, gone: true, error: 'Foto sudah dihapus.' }; }
  return { ok: true, data: Utilities.base64Encode(f.getBlob().getBytes()) };
}
function fotoDel(id) {
  const r = fotoRow(id);
  if (r && r.fid) { try { DriveApp.getFileById(String(r.fid)).setTrashed(true); } catch (e) {} }
  else if (fotoOkId(id)) { const ex = fotoFolder().getFilesByName(id + '.jpg'); while (ex.hasNext()) ex.next().setTrashed(true); } // diunggah lebih awal tapi batal dikirim
  upsert('POS Foto', [{ id: id, dari: r ? r.dari : '', catatan: '', t: r ? Number(r.t) || 0 : Date.now(), status: 'DEL', fid: '', mini: '' }]);
  return { ok: true, now: Date.now() };
}
// Tiap malam (sekitar 00.00-01.00 WIB): semua foto sebelum hari ini dibuang dari Drive (masuk Sampah Drive, hilang permanen setelah 30 hari) dan barisnya dari tab.
function fotoBersih() {
  const lock = LockService.getScriptLock(); lock.waitLock(30000);
  try {
    const day = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd'), start = new Date(day + 'T00:00:00+07:00').getTime();
    const it = fotoFolder().getFiles(); let n = 0;
    while (it.hasNext()) { const f = it.next(); if (f.getDateCreated().getTime() < start) { f.setTrashed(true); n++; } }
    const sh = sheetFor('POS Foto'), cols = colsFor('POS Foto'), ti = cols.indexOf('t');
    for (let r = sh.getLastRow(); r >= 2; r--) { const t = Number(sh.getRange(r, ti + 1).getValues()[0][0]) || 0; if (t < start) sh.deleteRow(r); }
    return n;
  } finally { lock.releaseLock(); }
}
function fotoJadwal() {
  try {
    if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'fotoBersih'; })) return;
    ScriptApp.newTrigger('fotoBersih').timeBased().everyDays(1).atHour(0).inTimezone('Asia/Jakarta').create();
  } catch (e) {} // izin belum ada: foto tetap bekerja, hapus otomatis aktif setelah izin diberikan
}
// ---- v36 (owner 2026-12-29): foto bukti input stok. File di Drive (folder "Foto bukti stok WISMIR"), nama <id catatan stok>.jpg,
// tidak ada data foto di Sheet. Dibuang otomatis setelah 3 hari (mvFotoBersih, tiap malam). ----
const MVFOTO_NAME = 'Foto bukti stok WISMIR', MVFOTO_HARI = 3;
function mvFotoFolder() {
  const P = P_(); let f = null;
  const id = P.getProperty('mvFotoFolder');
  if (id) { try { f = DriveApp.getFolderById(id); if (f.isTrashed()) f = null; } catch (e) { f = null; } }
  if (!f) { const it = DriveApp.getFoldersByName(MVFOTO_NAME); f = it.hasNext() ? it.next() : DriveApp.createFolder(MVFOTO_NAME); P.setProperty('mvFotoFolder', f.getId()); }
  return f;
}
function mvFotoUp(b) {
  const id = String(b.id || ''), data = String(b.data || '');
  if (!fotoOkId(id)) return { ok: false, error: 'Kode foto tidak valid.' };
  if (!data || data.length > FOTO_MAX) return { ok: false, error: 'Foto kosong atau terlalu besar.' };
  const folder = mvFotoFolder();
  let ex = folder.getFilesByName(id + '.jpg');
  if (ex.hasNext() && b.re) { while (ex.hasNext()) ex.next().setTrashed(true); ex = folder.getFilesByName(id + '.jpg'); } // Foto ulang: replace the old picture
  if (!ex.hasNext()) folder.createFile(Utilities.newBlob(Utilities.base64Decode(data), 'image/jpeg', id + '.jpg'));
  mvFotoJadwal();
  return { ok: true, now: Date.now() };
}
function mvFotoGet(id) {
  if (!fotoOkId(id)) return { ok: false, gone: true, error: 'Foto sudah dihapus.' };
  const ex = mvFotoFolder().getFilesByName(id + '.jpg');           // hanya file di folder ini, tidak bisa membaca file Drive lain
  while (ex.hasNext()) { const f = ex.next(); if (!(f.isTrashed && f.isTrashed())) return { ok: true, data: Utilities.base64Encode(f.getBlob().getBytes()), t: f.getDateCreated().getTime() }; }
  return { ok: false, gone: true, error: 'Foto sudah dihapus.' };
}
function mvFotoBersih() {
  const lim = Date.now() - MVFOTO_HARI * 86400000, it = mvFotoFolder().getFiles(); let n = 0;
  while (it.hasNext()) { const f = it.next(); if (f.getDateCreated().getTime() < lim) { f.setTrashed(true); n++; } }
  return n;
}
function mvFotoJadwal() {
  try {
    if (ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'mvFotoBersih'; })) return;
    ScriptApp.newTrigger('mvFotoBersih').timeBased().everyDays(1).atHour(1).inTimezone('Asia/Jakarta').create();
  } catch (e) {} // izin belum ada: foto tetap bekerja, hapus otomatis aktif setelah izin diberikan
}
function bkOtomatis() {
  try { bkRun(); } catch (e) { try { tgSend('⚠️ WISMIR: cadangan harian GAGAL: ' + e + '. Cek menu WISMIR > Cadangan.'); } catch (x) {} }
}
function bkJadwal() {
  bkHentikan(true);
  bkFolder();
  ScriptApp.newTrigger('bkOtomatis').timeBased().everyDays(1).atHour(2).inTimezone('Asia/Jakarta').create();
  tell('Aktif: tiap malam sekitar jam 02.00 WIB Sheet disalin ke folder Drive "' + BK_NAME + '" (30 harian + 12 awal bulan). Saat pertama kali, Google minta izin Drive: pilih Izinkan. Folder: ' + bkFolder().getUrl());
}
function bkHentikan(quiet) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'bkOtomatis') ScriptApp.deleteTrigger(t); });
  if (quiet !== true) tell('Jadwal cadangan harian dihentikan.');
}
function bkSekarang() { const r = bkRun(); tell('Cadangan hari ini selesai (' + r.day + '). Folder: ' + bkFolder().getUrl()); }
function bkLink() { tell('Folder cadangan: ' + bkFolder().getUrl()); }

// Salin satu tab dari salinan ke Sheet ini: tulis dulu (format teks lebih dulu), baru kosongkan sisa baris/kolom lama.
function bkCopyTab(src, name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dst = ss.getSheetByName(name) || ss.insertSheet(name);
  const r = src.getLastRow(), c = src.getLastColumn();
  for (let a = 1; r > 0 && c > 0 && a <= r; a += 4000) {
    const n = Math.min(4000, r - a + 1), sr = src.getRange(a, 1, n, c), dr = dst.getRange(a, 1, n, c);
    dr.setNumberFormats(sr.getNumberFormats());
    dr.setValues(sr.getValues());
  }
  const lr = dst.getLastRow(), lc = dst.getLastColumn();
  if (lr > r) dst.getRange(r + 1, 1, lr - r, Math.max(lc, 1)).clearContent();
  if (lc > c && r > 0) dst.getRange(1, c + 1, Math.min(r, lr), lc - c).clearContent();
}
// Restore: ganti semua tab data dengan isi salinan. Dipanggil di dalam kunci skrip (doPost). PIN sudah dicek oleh pemanggil.
function bkRestore(item) {
  const src = SpreadsheetApp.openById(item.id), meta = src.getSheetByName('_meta');
  if (!meta) return { ok: false, error: 'Salinan ini tidak punya penanda cadangan. Hanya salinan buatan sistem cadangan yang bisa dipulihkan.' };
  const mv = {}; meta.getDataRange().getValues().forEach(function (r) { mv[String(r[0])] = r[1] == null ? '' : String(r[1]); });
  let pre;
  try { pre = bkMake('sebelum restore', bkNow('yyyy-MM-dd HH:mm')); } catch (e) { return { ok: false, error: 'Salinan pengaman gagal dibuat, restore dibatalkan (tidak ada yang berubah): ' + e }; }
  const have = {};
  src.getSheets().forEach(function (sh) {
    const n = sh.getName();
    if (n === '_meta' || n.indexOf('Cadangan ') === 0) return;
    have[n] = 1; bkCopyTab(sh, n);
  });
  Object.keys(HEADERS).concat(Object.keys(POS)).forEach(function (n) { // tab yang belum ada di salinan lama: dikosongkan, judul kolom tetap
    if (have[n]) return;
    const sh = sheetFor(n);
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, colsFor(n).length).clearContent();
  });
  const P = P_(), id = String(Date.now());
  if (mv.bukuTutup) P.setProperty('bukuTutup', mv.bukuTutup); else P.deleteProperty('bukuTutup');
  P.setProperty('dashVer', id); P.setProperty('posEpoch', id); P.setProperty('restoreId', id);
  SpreadsheetApp.flush();
  try { tgSend('⚠️ WISMIR: Sheet dikembalikan dari cadangan "' + item.name + '". Salinan pengaman sebelum restore: "' + pre.getName() + '". Dashboard dan tablet memuat ulang data otomatis.'); } catch (e) {}
  return { ok: true, restored: item.name, safety: pre.getName(), rid: id };
}
function restoreId() { return P_().getProperty('restoreId') || ''; }

function perangkatMenu() {
  const ui = SpreadsheetApp.getUi(), l = devList();
  if (!l.length) { ui.alert('Belum ada perangkat terdaftar. Perangkat mendaftar sendiri saat PIN dimasukkan di pengaturan dashboard atau tablet.'); return; }
  const f = function (t) { return t ? Utilities.formatDate(new Date(t), 'Asia/Jakarta', 'yyyy-MM-dd HH:mm') : '-'; };
  const r = ui.prompt('Perangkat terdaftar',
    l.map(function (x, i) { return (i + 1) + '. ' + x.n + ' (daftar ' + f(x.at) + ', terakhir ' + f(x.last) + ')'; }).join('\n') +
    '\n\nKetik nomor perangkat yang mau dicabut (boleh beberapa, pisah koma), atau "semua". Kosongkan untuk batal. Perangkat yang dicabut harus memasukkan PIN lagi.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const sel = r.getResponseText().trim();
  if (!sel) return;
  ui.alert(devRevoke(sel) + ' perangkat dicabut.');
}
function bukaKunci() {
  P_().deleteProperty('lockUntil'); P_().deleteProperty('badN'); P_().deleteProperty('badT');
  tell('Kunci PIN dibuka. Percobaan salah dihitung dari awal.');
}
function pinLamaToggle() {
  const off = P_().getProperty('pinOff') === '1';
  if (off) { P_().deleteProperty('pinOff'); tell('PIN lama DIHIDUPKAN lagi: aplikasi lama boleh sync dengan PIN.'); return; }
  P_().setProperty('pinOff', '1');
  tell('PIN lama DIMATIKAN. Hanya perangkat terdaftar yang bisa sync. Pastikan dashboard dan semua tablet sudah terdaftar dulu. Jalankan menu ini lagi untuk menghidupkannya kembali.');
}


// Menu "WISMIR" di Google Sheet
function onOpen() {
  SpreadsheetApp.getUi().createMenu('WISMIR')
    .addItem('Atur PIN', 'setPin')
    .addItem('Perangkat terdaftar: lihat dan cabut', 'perangkatMenu')
    .addItem('Buka kunci PIN sekarang', 'bukaKunci')
    .addItem('Matikan PIN lama (setelah semua perangkat terdaftar)', 'pinLamaToggle')
    .addItem('Siapkan tab', 'setup')
    .addItem('Telegram: sambungkan bot', 'tgConnect')
    .addItem('Telegram: kirim reminder sekarang', 'tgSendNow')
    .addItem('Telegram: kirim otomatis tiap pagi (jam 8)', 'tgSchedule')
    .addItem('Telegram: hentikan kirim otomatis', 'tgUnschedule')
    .addItem('Notif konten mingguan: aktifkan (Minggu/Senin jam 7)', 'kontenNotifJadwal')
    .addItem('Notif konten mingguan: hentikan', 'kontenNotifHentikan')
    .addItem('Rekap penjualan harian: kirim sekarang (tes)', 'rekapKirimSekarang')
    .addItem('Rekap penjualan harian: aktifkan tiap sore (jam 18.00)', 'rekapJadwal')
    .addItem('Rekap penjualan harian: hentikan', 'rekapHentikan')
    .addItem('Cadangan: jalankan sekarang', 'bkSekarang')
    .addItem('Cadangan: aktifkan tiap malam (jam 02.00)', 'bkJadwal')
    .addItem('Cadangan: hentikan jadwal', 'bkHentikan')
    .addItem('Cadangan: tampilkan link folder', 'bkLink')
    .addItem('Tutup buku: cek dulu (tidak mengubah apa pun)', 'tbCek')
    .addItem('Tutup buku: jalankan untuk bulan lalu', 'tbJalan')
    .addItem('Tutup buku: aktifkan jadwal (tiap tgl 5 jam 02.00)', 'tbJadwal')
    .addItem('Tutup buku: hentikan jadwal', 'tbHentikan')
    .addToUi();
}

function setPin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('Atur PIN WISMIR',
    (getPin() ? 'PIN sudah ada. Isi PIN baru untuk menggantinya. ' : '') +
    'PIN ini dipakai di Settings dashboard dan di Owner > Data tablet POS. Minimal 4 karakter; lebih aman 6 atau lebih.',
    ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const p = r.getResponseText().trim();
  if (p.length < 4) { ui.alert('PIN minimal 4 karakter. PIN tidak diubah.'); return; }
  PropertiesService.getScriptProperties().setProperty('PIN', p);
  ui.alert('PIN tersimpan. Perangkat yang sudah terdaftar tetap bisa sync tanpa PIN baru. PIN baru dipakai untuk mendaftarkan perangkat baru. Kalau ada perangkat hilang, cabut lewat menu WISMIR > Perangkat terdaftar.');
}

function tell(msg) {
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); } // dari editor: lihat Execution log
}

// Membuat semua tab + judul kolom. Aman dijalankan ulang: data yang sudah ada tidak dihapus.
function setup() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  ss.setSpreadsheetTimeZone('Asia/Jakarta');
  Object.keys(HEADERS).concat(Object.keys(POS)).forEach(function (n) {
    const sh = sheetFor(n), cols = colsFor(n);
    sh.getRange(1, 1, 1, cols.length).setBackground('#e5efeb');
    sh.setFrozenRows(1);
  });
  // hapus tab bawaan yang masih kosong (Sheet1 / Lembar1)
  ss.getSheets().forEach(function (sh) {
    const n = sh.getName();
    if (!HEADERS[n] && !POS[n] && sh.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(sh);
  });
  tell('Selesai: ' + ss.getSheets().length + ' tab siap.' + (getPin() ? '' : ' Langkah berikutnya: muat ulang Google Sheet, lalu menu WISMIR > Atur PIN.'));
}

// Versi data dashboard: berubah setiap kali dashboard menyimpan.
// Dipakai supaya perangkat dengan data lama tidak menimpa perubahan dari perangkat lain.
// Versi kode ini. Naikkan setiap kali Code.gs berubah; dashboard memberi tahu owner kalau Apps Script masih versi lama.
// v17: kode katalog website (v14-v15) dipindah kembali ke Apps Script katalog yang terpisah; Code.gs ini hanya untuk dashboard + kasir.
// v24 (owner 2026-12-10): Tutup buku stok bulanan (POS Stok bulan lama direkap, detail ke tab arsip; bulan yang ditutup terkunci).
// v25 (owner 2026-12-11): dashboard memuat POS Stok secara bertahap (hanya baris yang berubah).
// v27 (owner 2026-12-19): POS Shift / Absen / Audit dan rupiah per produk juga dimuat bertahap.
// v28 (owner 2026-12-19): kunci perangkat. Tiap perangkat memasukkan PIN sekali, lalu dapat token acak panjang (disimpan di perangkat,
// di sini hanya hash-nya) dan memakai token itu untuk sync. PIN salah 5x dalam 15 menit = pendaftaran / PIN terkunci 15 menit (perangkat
// terdaftar tidak terganggu) + notif Telegram. Menu WISMIR: Perangkat (cabut), Buka kunci, Matikan PIN lama.
// v31 (owner 2026-12-21): jam kirim rekap penjualan harian bisa diatur dari dashboard (Settings > Data): aksi rekapGet / rekapSet / rekapTest.
// v30 (owner 2026-12-20): cadangan Sheet harian ke folder Drive + Restore dari dashboard (Settings). Restore menaikkan nomor data (restoreId + posEpoch):
// dashboard dan tablet yang melihat nomor baru membuang data lokal lama dan memuat ulang dari Sheet.
const CODE_VERSION = 37;

function dashVer() { return PropertiesService.getScriptProperties().getProperty('dashVer') || '0'; }
// Penanda "Mulai baru" POS: berubah saat riwayat POS dikosongkan, supaya semua tablet ikut membersihkan datanya.
function posEpoch() { return PropertiesService.getScriptProperties().getProperty('posEpoch') || '0'; }

function out(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
// v18: kolom POS baru ditaruh SESUDAH _upd, supaya kolom yang sudah ada (termasuk _upd) tidak bergeser di Sheet.
// POS Stok 'nilai' = rupiah penjualan baris penjualan per shift per produk (owner 2026-11-23: product ranked bulan berjalan "?").
// v23 (owner 2026-12-04): POS Shift 'qris' = total QRIS shift itu (seperti tunai/transfer/edc);
// 'metode' = metode pembayaran yang aktif di tablet toko itu saat shift ditutup (mis. "Tunai,Transfer,QRIS"),
// supaya dashboard hanya menampilkan kolom metode yang aktif di toko tersebut.
// v32 (owner 2026-12-23): POS Shift 'lain' = JSON total per jenis pembayaran tambahan buatan owner (mis. {"Shopee":150000}), di luar tunai/transfer/edc/qris.
const POS_MORE = { 'POS Stok': ['nilai'], 'POS Shift': ['qris', 'metode', 'lain'], 'POS Foto': ['mini'] }; // v35: POS Foto 'mini' = foto kecil (data URL JPEG ~320 px) yang ikut terkirim bersama catatan
function colsFor(name) { return HEADERS[name] || POS[name].concat([UPD]).concat(POS_MORE[name] || []); }
function isNum(name, col) { return col === UPD || (NUM[name] || []).indexOf(col) >= 0; }

function sheetFor(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) { sh = ss.insertSheet(name); sh.setFrozenRows(1); }
  const cols = colsFor(name);
  const head = sh.getRange(1, 1, 1, cols.length);
  if (head.getValues()[0].join('|') !== cols.join('|')) {
    head.setNumberFormat('@').setValues([cols]).setFontWeight('bold');
  }
  return sh;
}

// Satu nilai JS -> [nilai sel, format sel]
function cellOf(name, col, v) {
  if (isNum(name, col)) {
    if (v === '' || v === null || v === undefined) return ['', '0'];
    const n = Number(String(v).replace(/,/g, ''));
    if (isFinite(n)) return [n, col === UPD ? '0' : (Number.isInteger(n) ? '#,##0' : '#,##0.##')];
  }
  if (v === null || v === undefined) return ['', '@'];
  if (typeof v === 'object') return [JSON.stringify(v), '@'];
  return [String(v), '@'];
}

function rowsFrom(name, items) {
  const cols = colsFor(name), vals = [], fmts = [];
  items.forEach(function (it) {
    const r = [], f = [];
    cols.forEach(function (c) { const x = cellOf(name, c, it[c]); r.push(x[0]); f.push(x[1]); });
    vals.push(r); fmts.push(f);
  });
  return { vals: vals, fmts: fmts };
}

// Baca satu tab. since > 0: hanya baris POS yang berubah sejak waktu itu.
// v12: total struk (tanpa yang dibatalkan) per tanggal + shift, 40 hari terakhir. Dashboard memakainya untuk penjualan
// shift yang belum ditutup (shift yang sudah ditutup sudah ada di POS Shift). Ringkas: tidak mengirim detail struk.
// v26 (owner 2026-12-19): urutan baris POS Kasir kira-kira menurut waktu, jadi cukup membaca kolom tanggal dulu, lalu isi hanya dari baris
// pertama yang tanggalnya cukup baru sampai akhir (sebelumnya semua baris dibaca di setiap muat dashboard).
let KASIR_DATES = null; // kolom tanggal POS Kasir, dibaca sekali per muat dashboard (dipakai posDaily dan posProd)
function kasirFrom(sh, ti, last, minDate, tz) {
  const dates = KASIR_DATES && KASIR_DATES.last === last ? KASIR_DATES.v : (KASIR_DATES = { last: last, v: sh.getRange(2, ti + 1, last - 1, 1).getValues() }).v;
  for (let i = 0; i < dates.length; i++) {
    let t = dates[i][0];
    t = t instanceof Date ? Utilities.formatDate(t, tz, 'yyyy-MM-dd') : String(t || '');
    if (t >= minDate) return i; // baris tanpa tanggal ('') tidak pernah cukup baru
  }
  return -1;
}
function posDaily() {
  const d = new Date(); d.setDate(d.getDate() - 40);
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const from = Utilities.formatDate(d, tz, 'yyyy-MM-dd'), agg = {};
  const sh = sheetFor('POS Kasir'), cols = colsFor('POS Kasir'), last = sh.getLastRow();
  if (last < 2) return [];
  // v16: hanya kolom yang perlu (tanggal s/d total, dan status), bukan rincian/isi struk yang panjang
  const a = cols.indexOf('tanggal'), b = cols.indexOf('total'), si = cols.indexOf('status');
  const lo = kasirFrom(sh, a, last, from, tz);
  if (lo < 0) return [];
  const n = last - 1 - lo;
  const blk = sh.getRange(2 + lo, a + 1, n, b - a + 1).getValues(), st = sh.getRange(2 + lo, si + 1, n, 1).getValues();
  const col = function (c) { return cols.indexOf(c) - a; };
  blk.forEach(function (r, i) {
    let t = r[col('tanggal')];
    t = t instanceof Date ? Utilities.formatDate(t, tz, 'yyyy-MM-dd') : String(t || '');
    if (!t || t < from || String(st[i][0]) === 'VOID') return;
    const sid = String(r[col('shiftId')] || ''), k = t + '|' + sid;
    const g = agg[k] || (agg[k] = { id: k, tanggal: t, shiftId: sid, toko: String(r[col('toko')] || ''), total: 0, n: 0 });
    g.total += Number(r[col('total')]) || 0; g.n++;
  });
  return Object.keys(agg).map(function (k) { return agg[k]; });
}
// v19 (owner 2026-11-23: Report bulan berjalan "?" / Uncategorized): rupiah dan pcs per produk per bulan per toko, dihitung
// dari isi struk (POS Kasir, tanpa yang dibatalkan). Hanya kolom tanggal..toko dan status..items yang dibaca.
// v26: fromM (yyyy-mm, boleh kosong) = hanya bulan itu dan sesudahnya; dashboard menyimpan bulan yang lebih lama dari muat sebelumnya.
function posProd(fromM) {
  const sh = sheetFor('POS Kasir'), cols = colsFor('POS Kasir'), last = sh.getLastRow();
  if (last < 2) return [];
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const ti = cols.indexOf('tanggal'), ko = cols.indexOf('toko'), si = cols.indexOf('status'), ii = cols.indexOf('items');
  let lo = 0;
  if (fromM) { lo = kasirFrom(sh, ti, last, fromM, tz); if (lo < 0) return []; }
  const n = last - 1 - lo;
  const a = sh.getRange(2 + lo, ti + 1, n, ko - ti + 1).getValues(), b = sh.getRange(2 + lo, si + 1, n, ii - si + 1).getValues();
  const agg = {};
  a.forEach(function (r, i) {
    let t = r[0];
    t = t instanceof Date ? Utilities.formatDate(t, tz, 'yyyy-MM-dd') : String(t || '');
    if (!/^\d{4}-\d{2}/.test(t) || String(b[i][0]) === 'VOID') return;
    if (fromM && t.slice(0, 7) < fromM) return;
    let items;
    try { items = JSON.parse(String(b[i][ii - si] || '[]')); } catch (e) { return; }
    const m = t.slice(0, 7), toko = String(r[ko - ti] || '');
    (items || []).forEach(function (it) {
      const pid = String((it && it.pid) || ''); if (!pid) return;
      const k = m + '|' + toko + '|' + pid, q = Number(it.qty) || 0;
      const g = agg[k] || (agg[k] = { id: k, bulan: m, toko: toko, pid: pid, qty: 0, total: 0 });
      g.qty += q; g.total += q * (Number(it.price) || 0);
    });
  });
  return Object.keys(agg).map(function (k) { return agg[k]; });
}
function readSheet(name, since) {
  const sh = sheetFor(name), cols = colsFor(name);
  const last = sh.getLastRow();
  if (last < 2) return [];
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const ui = cols.indexOf(UPD);
  let first = 2, n = last - 1;
  if (since && ui >= 0) {
    // v16 (owner 2026-11-18: "sync mulai lama"): tablet menarik data tiap menit. Dulu SEMUA baris dibaca setiap kali
    // (terus membesar tiap hari, sambil memegang kunci sehingga dashboard ikut antre). Sekarang baca kolom _upd saja,
    // lalu hanya baris dari perubahan pertama sampai perubahan terakhir (biasanya beberapa baris di bawah).
    const upd = sh.getRange(2, ui + 1, n, 1).getValues();
    let lo = -1, hi = -1;
    for (let i = 0; i < upd.length; i++) if (Number(upd[i][0]) >= since) { if (lo < 0) lo = i; hi = i; }
    if (lo < 0) return [];
    first = 2 + lo; n = hi - lo + 1;
  }
  const rows = sh.getRange(first, 1, n, cols.length).getValues();
  const res = [];
  rows.forEach(function (r) {
    if (r[0] === '') return;
    if (since && ui >= 0 && Number(r[ui]) < since) return;
    const o = {};
    cols.forEach(function (c, i) {
      if (c === UPD) return;
      let v = r[i];
      // Data lama yang terlanjur jadi "tanggal" di Sheets: format pakai zona waktu spreadsheet itu sendiri.
      if (v instanceof Date) v = Utilities.formatDate(v, tz, c === 'jam' ? 'HH:mm' : 'yyyy-MM-dd');
      else if (!isNum(name, c) && v !== '') v = String(v);
      o[c] = v;
    });
    res.push(o);
  });
  return res;
}

function doGet(e) {
  const p = e.parameter || {};
  const bad = authCheck(p);
  if (bad) return out(bad);
  // Baca setelah penyimpanan yang sedang berjalan selesai (penyimpanan memegang kunci yang sama), jadi tidak pernah
  // membaca tab yang baru setengah ditulis (penyebab data "hilang-timbul" di HP, 2026-11-12).
  if (p.fotos) return out({ ok: true, v: CODE_VERSION, now: Date.now(), rows: readSheet('POS Foto', Number(p.since) || 0) }); // v34: daftar foto hari ini (tab kecil), tanpa kunci: tablet cek tiap beberapa detik
  if (p.mvfoto) { try { return out(mvFotoGet(String(p.mvfoto))); } catch (e) { return out({ ok: false, error: String(e.message || e) }); } } // v36: foto bukti input stok (3 hari)
  if (p.foto) { try { return out(fotoGet(String(p.foto))); } catch (e) { return out({ ok: false, error: String(e.message || e) }); } } // v33: tanpa kunci skrip, supaya tidak menunggu sync lain
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(25000)) return out({ ok: false, error: 'Sheet sedang menyimpan, coba lagi sebentar' });
  try {
    touchDev(p.tok, p.dst);
    const data = {};
    if (p.pos) {
      // POS: ambil perubahan sejak sync terakhir
      const since = Number(p.since) || 0;
      Object.keys(POS).forEach(function (n) { data[n] = readSheet(n, since); });
      data.Stok = readSheet('Stok');   // daftar produk dari dashboard (selalu lengkap, ukurannya kecil)
      data.Staff = readSheet('Staff'); // daftar karyawan dari dashboard
      data.Store = readSheet('Store'); // daftar toko & gudang dari dashboard
      data.Payment = readSheet('Payment'); // v32: setelan pembayaran per toko dari dashboard (tablet lama mengabaikan)
      // v24: tablet versi lama (tanpa pv) tidak mengerti rekap tutup buku: rekapnya tidak dikirim, jadi tablet itu tetap
      // memakai rincian miliknya sendiri (konsisten) sampai aplikasinya diperbarui. Tablet baru membuang rincian dan menarik rekap.
      if (!p.pv && data['POS Stok']) data['POS Stok'] = data['POS Stok'].filter(function (r) { return String(r.id).indexOf('TB-') !== 0; });
      return out({ ok: true, v: CODE_VERSION, now: Date.now(), epoch: posEpoch(), closedTo: bukuTutupTo(), rid: restoreId(), data: data });
    }
    // Dashboard: semua tab dashboard + ringkasan POS (tanpa detail struk supaya ringan)
    // v25 (owner 2026-12-11, "dashboard lama dibuka"): POS Stok adalah tab terbesar. Kalau perangkat punya salinan dan penanda yang sama
    // (epoch "Mulai baru" + bulan tutup buku), kirim hanya baris yang berubah sejak stokSince (kolom _upd). Penanda beda = kirim penuh.
    // v26 (owner 2026-12-19): dashboard terbaru memakai incSince / incKey: dengan itu POS Shift, POS Absen dan POS Audit juga hanya baris
    // yang berubah, dan rupiah per produk (POS Produk Bulan) hanya dihitung mulai bulan prodFrom (bulan lama disimpan dashboard).
    KASIR_DATES = null;
    const sKey = posEpoch() + '|' + bukuTutupTo(), sNow = Date.now();
    const nSince = Number(p.incSince) || 0, sSince = nSince || Number(p.stokSince) || 0;
    const sInc = sSince > 0 && (nSince ? p.incKey : p.stokKey) === sKey, incAll = sInc && nSince > 0;
    const prodFrom = incAll && /^\d{4}-\d{2}$/.test(p.prodFrom || '') ? p.prodFrom : '';
    Object.keys(HEADERS).forEach(function (n) { data[n] = readSheet(n); });
    ['POS Produk', 'POS Karyawan'].forEach(function (n) { data[n] = readSheet(n); });
    ['POS Shift', 'POS Absen', 'POS Audit'].forEach(function (n) { data[n] = incAll ? readSheet(n, sSince) : readSheet(n); }); // v22: + POS Audit (Operational › Audit)
    data['POS Stok'] = sInc ? readSheet('POS Stok', sSince) : readSheet('POS Stok');
    try { data['POS Harian'] = posDaily(); } catch (e) { data['POS Harian'] = []; }
    try { data['POS Produk Bulan'] = posProd(prodFrom); } catch (e) { data['POS Produk Bulan'] = []; } // v19: rupiah per produk per bulan per toko // tidak boleh menggagalkan muat dashboard // v12: penjualan per hari per shift (struk, 40 hari terakhir) untuk Overview
    return out({ ok: true, v: CODE_VERSION, ver: dashVer(), rid: restoreId(), stok: { key: sKey, now: sNow, inc: sInc }, incAll: incAll, prodFrom: prodFrom, data: data });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doPost(e) {
  // v34: upload foto menyimpan file ke Drive DI LUAR kunci skrip (lambat), hanya baris Sheet-nya yang memakai kunci: sync struk dan stok tidak menunggu.
  if (e.postData && (e.postData.contents.indexOf('"fotoUp"') > 0 || e.postData.contents.indexOf('"fotoFile"') > 0 || e.postData.contents.indexOf('"mvFotoUp"') > 0)) {
    try { const b0 = JSON.parse(e.postData.contents); if (b0.action === 'mvFotoUp') { const bad2 = authCheck(b0); return out(bad2 || mvFotoUp(b0)); } if (b0.action === 'fotoFile') { const bad1 = authCheck(b0); return out(bad1 || fotoFile(b0)); } if (b0.action === 'fotoUp') { const bad0 = authCheck(b0); return out(bad0 || fotoUp(b0)); } } catch (err) { return out({ ok: false, error: 'Foto gagal disimpan: ' + String(err.message || err) }); }
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const body = JSON.parse(e.postData.contents);
    if (body.action === 'register') return out(devRegister(body.pin, body.name)); // v28: daftarkan perangkat, kembalikan token
    const bad = authCheck(body);
    if (bad) return out(bad);
    touchDev(body.tok, body.dst);

    // v29 (owner 2026-12-20): daftar perangkat di dashboard (Settings > POS tablets & devices)
    if (body.action === 'devList') return out({ ok: true, devs: devList(), v: CODE_VERSION });
    if (body.action === 'devRevoke') {
      if (body.tok && hashTok(body.tok) === body.h) return out({ ok: false, error: 'Perangkat yang sedang dipakai tidak bisa dicabut dari sini.' });
      const d = devs();
      if (!d[body.h]) return out({ ok: false, error: 'Perangkat tidak ditemukan (mungkin sudah dicabut).' });
      delete d[body.h]; devsSave(d);
      return out({ ok: true, gone: 1 });
    }
    if (body.action === 'devRename') {
      const d = devs();
      if (!d[body.h]) return out({ ok: false, error: 'Perangkat tidak ditemukan.' });
      d[body.h].n = String(body.n || 'Perangkat').slice(0, 60);
      devsSave(d);
      return out({ ok: true });
    }


    // v31: jam rekap harian Telegram (Settings > Data)
    if (body.action === 'rekapGet') return out({ ok: true, hour: rekapJam(), tg: !!(P_().getProperty('TG_TOKEN') && P_().getProperty('TG_CHAT')), v: CODE_VERSION });
    if (body.action === 'rekapSet') {
      const hh = body.hour === null || body.hour === '' ? -1 : +body.hour;
      if (!(hh === -1 || (hh >= 0 && hh <= 23))) return out({ ok: false, error: 'Jam tidak valid.' });
      try { return out({ ok: true, hour: rekapAtur(hh) }); } catch (e) { return out({ ok: false, error: 'Jadwal gagal dibuat: ' + e }); }
    }
    if (body.action === 'rekapTest') { try { rekapKirim(); return out({ ok: true }); } catch (e) { return out({ ok: false, error: String(e.message || e) }); } }

    // v30: cadangan + restore (Settings dashboard)
    if (body.action === 'bkList') return out({ ok: true, items: bkList(), folder: bkFolder().getUrl(), v: CODE_VERSION });
    if (body.action === 'bkNow') { try { return out(bkRun(true)); } catch (e) { return out({ ok: false, error: 'Cadangan gagal: ' + e }); } }
    if (body.action === 'bkRestore') {
      if (body.confirmPin === undefined) return out({ ok: false, error: 'Restore butuh PIN.' });
      const bp = pinCheck(body.confirmPin);
      if (bp) return out(bp);
      const item = bkList().filter(function (x) { return x.id === body.fileId; })[0];
      if (!item) return out({ ok: false, error: 'Salinan tidak ditemukan di folder cadangan.' });
      try { return out(bkRestore(item)); } catch (e) { return out({ ok: false, error: 'Restore gagal di tengah jalan: ' + e + '. Pulihkan lagi dari salinan "sebelum restore" di folder cadangan.' }); }
    }

    // v33: foto antar toko
    if (body.action === 'fotoDel') { try { return out(fotoDel(String(body.id || ''))); } catch (e) { return out({ ok: false, error: String(e.message || e) }); } }

    if (body.action === 'resetPos') {
      // "Mulai baru" (v29: tombolnya di dashboard, Settings): wajib PIN Sheet (confirmPin, ikut kunci 5x salah), salin dulu semua tab POS
      // ke 'Cadangan <tab>' (hanya salinan terakhir), lalu kosongkan semua tab POS. Tab dashboard tidak disentuh.
      if (body.confirmPin !== undefined) {
        const bp = pinCheck(body.confirmPin);
        if (bp) return out(bp);
      } else if (body.tok) {
        return out({ ok: false, error: 'Mulai baru butuh PIN. Perbarui halaman dashboard lalu coba lagi.' });
      }
      let bk;
      try { bk = backupPosTabs(); } catch (e) { return out({ ok: false, error: 'Cadangan gagal, tidak ada yang dihapus: ' + e }); }
      try { tgSend('⚠️ WISMIR: "Mulai baru" dijalankan (semua riwayat POS dikosongkan). Cadangan ada di tab "Cadangan POS …" di Sheet.'); } catch (e) {}
      Object.keys(POS).forEach(function (n) {
        const sh = sheetFor(n);
        if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, colsFor(n).length).clearContent();
      });
      const ep = String(Date.now());
      PropertiesService.getScriptProperties().setProperty('posEpoch', ep);
      PropertiesService.getScriptProperties().deleteProperty('bukuTutup'); // POS Stok kosong lagi: tidak ada bulan terkunci
      return out({ ok: true, reset: true, epoch: ep, backup: bk });
    }

    if (body.action === 'upsert') {
      // v30: a tablet that has not yet heard about a Mulai baru / restore (its epoch is old) must not push its old data over the new Sheet: it pulls first.
      if (body.epoch !== undefined && String(body.epoch) !== posEpoch()) return out({ ok: false, staleEpoch: true, epoch: posEpoch() });
      // Dari POS: tambah baris baru / perbarui baris dengan id yang sama
      const rows = body.rows || {};
      // v24: bulan yang sudah ditutup buku terkunci: baris POS Stok bertanggal di bulan itu ditolak (jumlahnya dikembalikan di 'locked').
      const ct = bukuTutupTo();
      let locked = 0;
      Object.keys(rows).forEach(function (n) {
        let it = rows[n] || [];
        if (POS[n]) {
          if (n === 'POS Stok' && ct) {
            const okRows = it.filter(function (x) { const d = String((x && x.tanggal) || '').slice(0, 7); return !(d && d <= ct); });
            locked += it.length - okRows.length; it = okRows;
          }
          upsert(n, it);
        }
      });
      return out({ ok: true, now: Date.now(), locked: locked });
    }

    // Dari Dashboard: tulis ulang tab dashboard saja. Tab POS tidak pernah disentuh di sini.
    // Perangkat lain sudah menyimpan sejak perangkat ini terakhir memuat data: tolak, perangkat ini akan menggabungkan dulu.
    if (typeof body.rid === 'string' && body.rid !== restoreId()) return out({ ok: false, restored: true, rid: restoreId() }); // data dikembalikan dari cadangan sejak perangkat ini memuat: jangan timpa
    if (typeof body.base === 'string' && body.base !== dashVer()) return out({ ok: false, conflict: true, ver: dashVer() });
    // Semua baris disiapkan dulu; kalau ada yang gagal, belum ada tab yang disentuh.
    const todo = Object.keys(HEADERS).filter(function (n) { return body.data && body.data[n]; }) // tab yang tidak dikirim tidak dikosongkan
      .map(function (n) { return { name: n, n: body.data[n].length, x: body.data[n].length ? rowsFrom(n, body.data[n]) : null }; });
    todo.forEach(function (t) {
      const sh = sheetFor(t.name), cols = colsFor(t.name), last = sh.getLastRow();
      // tulis data baru di atas data lama, baru hapus sisa baris di bawahnya: tab tidak pernah kosong di tengah jalan
      if (t.n) { const rg = sh.getRange(2, 1, t.n, cols.length); rg.setNumberFormats(t.x.fmts); rg.setValues(t.x.vals); }
      if (last > t.n + 1) sh.getRange(t.n + 2, 1, last - t.n - 1, cols.length).clearContent();
    });
    const ver = String(Date.now());
    PropertiesService.getScriptProperties().setProperty('dashVer', ver);
    return out({ ok: true, ver: ver });
  } catch (err) {
    return out({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function upsert(name, items) {
  if (!items.length) return;
  const sh = sheetFor(name), cols = colsFor(name), now = Date.now();
  const last = sh.getLastRow();
  const pos = {};
  if (last > 1) sh.getRange(2, 1, last - 1, 1).getValues().forEach(function (r, i) { pos[String(r[0])] = i + 2; });
  const byId = {};
  items.forEach(function (it) { if (it && it.id) byId[String(it.id)] = it; });
  const fresh = [];
  Object.keys(byId).forEach(function (id) {
    const it = Object.assign({}, byId[id]); it[UPD] = now;
    if (pos[id]) {
      const x = rowsFrom(name, [it]), rg = sh.getRange(pos[id], 1, 1, cols.length);
      rg.setNumberFormats(x.fmts); rg.setValues(x.vals);
    } else fresh.push(it);
  });
  if (fresh.length) {
    const x = rowsFrom(name, fresh), rg = sh.getRange(sh.getLastRow() + 1, 1, x.vals.length, cols.length);
    rg.setNumberFormats(x.fmts); rg.setValues(x.vals);
  }
}


// ---- Telegram: daftar reminder (owner 2026-12-08) ----
// Token bot dan chat id disimpan di Script Properties (TG_TOKEN, TG_CHAT), TIDAK di kode (repo ini publik).
function tgApi(method, payload) {
  const tok = PropertiesService.getScriptProperties().getProperty('TG_TOKEN');
  if (!tok) throw new Error('Bot Telegram belum disambungkan. Menu WISMIR > Telegram: sambungkan bot.');
  const r = UrlFetchApp.fetch('https://api.telegram.org/bot' + tok + '/' + method, {
    method: 'post', contentType: 'application/json', payload: JSON.stringify(payload || {}), muteHttpExceptions: true
  });
  return JSON.parse(r.getContentText());
}

// Langkah 1: tempel token, lalu ambil chat id dari pesan "Start" yang Yoga kirim ke bot.
function tgConnect() {
  const ui = SpreadsheetApp.getUi(), props = PropertiesService.getScriptProperties();
  const r = ui.prompt('Sambungkan bot Telegram', 'Tempel token bot dari BotFather. Sebelumnya buka bot di Telegram dan tekan Start.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  const tok = r.getResponseText().trim();
  if (!/^\d+:[\w-]{20,}$/.test(tok)) { ui.alert('Token tidak terlihat benar. Contoh bentuknya: 123456789:AAxxxx...'); return; }
  props.setProperty('TG_TOKEN', tok);
  let j;
  try { j = tgApi('getUpdates', {}); } catch (e) { ui.alert('Gagal menghubungi Telegram: ' + e.message); return; }
  if (!j.ok) { props.deleteProperty('TG_TOKEN'); ui.alert('Telegram menolak token ini: ' + (j.description || '') + '. Token tidak disimpan.'); return; }
  const m = (j.result || []).map(function (u) { return u.message || u.my_chat_member; }).filter(function (x) { return x && x.chat; }).pop();
  if (!m) { ui.alert('Token benar, tapi belum ada pesan ke bot. Buka bot di Telegram, tekan Start (atau kirim "halo"), lalu jalankan menu ini lagi.'); return; }
  props.setProperty('TG_CHAT', String(m.chat.id));
  tgSend('Bot WISMIR tersambung. Reminder akan dikirim ke sini.');
  ui.alert('Tersambung. Pesan percobaan sudah dikirim ke Telegram.');
}

// Tagihan supplier yang belum dibayar: sama dengan dashboard (suppMonths/suppTasks).
// Per bulan: stok masuk dari 'Supplier' dikurangi stok keluar ke 'Supplier', dikali COGS produk pada tanggal gerak itu.
// Bulan sudah lewat + belum ada di tab Supplier + tagihan > 0 = reminder, jatuh tempo tanggal 1 bulan berikutnya.
function tgSupplierTasks(today) {
  const prods = {}, byName = {};
  readSheet('Stok').forEach(function (p) { prods[String(p.id)] = p; byName[p.nama] = p; });
  const cogsOn = cogsFn();
  const tot = {};
  readSheet('POS Stok').forEach(function (m) {
    if (m.status === 'void') return;
    const inn = m.dari === 'Supplier', out = m.ke === 'Supplier';
    if (!inn && !out) return;
    const mo = String(m.tanggal).slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(mo)) return;
    const p = prods[String(m.pid)] || byName[m.produk];
    tot[mo] = (tot[mo] || 0) + (inn ? 1 : -1) * (+m.qty || 0) * (p ? cogsOn(p, String(m.tanggal)) : 0);
  });
  const paid = {};
  readSheet('Supplier').forEach(function (x) { paid[String(x.bulan)] = true; });
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const cur = today.slice(0, 7), res = [];
  Object.keys(tot).sort().forEach(function (mo) {
    if (mo >= cur || paid[mo] || Math.round(tot[mo]) <= 0) return;
    const y = +mo.slice(0, 4), mm = +mo.slice(5, 7);
    const due = (mm === 12 ? (y + 1) + '-01' : y + '-' + ('0' + (mm + 1)).slice(-2)) + '-01';
    res.push({ judul: 'Bayar supplier · ' + BLN[mm - 1] + ' ' + y + ' · Rp ' + String(Math.round(tot[mo])).replace(/\B(?=(\d{3})+(?!\d))/g, '.'), tempo: due, div: 'Production' });
  });
  return res;
}

function tgTasks() {
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const today = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const rows = readSheet('Tugas').filter(function (t) { return !String(t.selesai || '').trim() && String(t.judul || '').trim(); });
  try { tgSupplierTasks(today).forEach(function (t) { rows.push(t); }); } catch (e) { Logger.log('supplier: ' + e.message); }
  const dated = rows.filter(function (t) { return t.tempo; }).sort(function (a, b) { return a.tempo < b.tempo ? -1 : a.tempo > b.tempo ? 1 : 0; });
  const undated = rows.filter(function (t) { return !t.tempo; });
  const fmt = function (d) { const p = d.split('-'); return p[2] + '/' + p[1] + '/' + p[0]; };
  const L = ['Reminder WISMIR · ' + fmt(today), ''];
  const late = dated.filter(function (t) { return t.tempo < today; });
  const now = dated.filter(function (t) { return t.tempo === today; });
  const line = function (t, mark) { return mark + ' ' + t.judul + ' (' + fmt(t.tempo) + (t.div ? ' · ' + t.div : '') + ')'; };
  if (late.length) { L.push('TERLEWAT (' + late.length + ')'); late.forEach(function (t) { L.push(line(t, '🔴')); }); L.push(''); }
  if (now.length) { L.push('HARI INI (' + now.length + ')'); now.forEach(function (t) { L.push(line(t, '🟠')); }); L.push(''); }
  if (undated.length) {
    L.push('TANPA TANGGAL (' + undated.length + ')');
    const by = {};
    undated.forEach(function (t) { const d = t.div || 'Operational'; (by[d] = by[d] || []).push(t.judul); });
    Object.keys(by).forEach(function (d) { L.push(d + ':'); by[d].forEach(function (j) { L.push('• ' + j); }); });
  }
  if (!late.length && !now.length && !undated.length) L.push('Tidak ada reminder hari ini. 🎉');
  return L.join('\n').trim();
}

function tgSend(text) {
  const chat = PropertiesService.getScriptProperties().getProperty('TG_CHAT');
  if (!chat) throw new Error('Chat Telegram belum diketahui. Menu WISMIR > Telegram: sambungkan bot.');
  // batas Telegram 4096 karakter per pesan: pecah per baris
  const parts = []; let cur = '';
  text.split('\n').forEach(function (l) {
    if ((cur + '\n' + l).length > 3800) { parts.push(cur); cur = l; } else cur = cur ? cur + '\n' + l : l;
  });
  if (cur) parts.push(cur);
  parts.forEach(function (p) {
    const j = tgApi('sendMessage', { chat_id: chat, text: p });
    if (!j.ok) throw new Error('Telegram: ' + (j.description || 'gagal kirim'));
  });
}

// Dipanggil oleh trigger harian (tanpa layar) dan oleh menu.
function tgSendDaily() { tgSend(tgTasks()); }

function tgSendNow() {
  try { tgSendDaily(); tell('Terkirim ke Telegram.'); } catch (e) { tell('Belum terkirim: ' + e.message); }
}

function tgSchedule() {
  tgUnschedule(true);
  ScriptApp.newTrigger('tgSendDaily').timeBased().everyDays(1).atHour(8).inTimezone('Asia/Jakarta').create();
  tell('Aktif: reminder dikirim ke Telegram tiap pagi sekitar jam 8 WIB. Google memberi jeda sampai 1 jam. Saat pertama kali, Google minta izin akses internet (UrlFetch): pilih Izinkan.');
}

function tgUnschedule(quiet) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tgSendDaily') ScriptApp.deleteTrigger(t); });
  if (quiet !== true) tell('Kirim otomatis dihentikan.');
}

// ---- Notif konten mingguan ke Telegram (owner 2026-12-13) ----
// Konten medsos minggu depan diisi tiap Minggu pagi ke tab Konten. Fungsi ini hanya memberi tahu lewat Telegram bahwa
// kontennya sudah ada (TANPA isi idenya). Jalan tiap hari jam 7 WIB tapi hanya bertindak hari Minggu (untuk Senin-Minggu
// berikutnya) atau Senin (untuk minggu yang baru mulai, kalau Minggu belum terisi). Satu minggu hanya dikirim sekali
// (Script Property KONTEN_NOTIF = tanggal Senin minggu itu).
function kontenNotifCek() {
  const tz = 'Asia/Jakarta';
  const now = new Date();
  const dow = Number(Utilities.formatDate(now, tz, 'u')); // 1=Senin ... 7=Minggu
  if (dow !== 7 && dow !== 1) return;
  const start = new Date(now.getTime() + (dow === 7 ? 1 : 0) * 86400000); // Senin minggu yang dicek
  const from = Utilities.formatDate(start, tz, 'yyyy-MM-dd');
  const to = Utilities.formatDate(new Date(start.getTime() + 6 * 86400000), tz, 'yyyy-MM-dd');
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('KONTEN_NOTIF') === from) return;
  const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName('Konten');
  if (!sh || sh.getLastRow() < 2) return;
  const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
  const ci = head.indexOf('tanggal');
  if (ci < 0) return;
  const vals = sh.getRange(2, ci + 1, sh.getLastRow() - 1, 1).getValues();
  let n = 0;
  vals.forEach(function (r) {
    const v = Object.prototype.toString.call(r[0]) === '[object Date]' ? Utilities.formatDate(r[0], tz, 'yyyy-MM-dd') : String(r[0] || '').trim();
    if (v >= from && v <= to) n++;
  });
  if (!n) return;
  tgSend('📅 Konten ' + (dow === 7 ? 'minggu depan' : 'minggu ini') + ' sudah diupdate (' + n + ' ide). Buka Dashboard > Marketing > Content.');
  props.setProperty('KONTEN_NOTIF', from);
}

function kontenNotifJadwal() {
  kontenNotifHentikan(true);
  ScriptApp.newTrigger('kontenNotifCek').timeBased().everyDays(1).atHour(7).inTimezone('Asia/Jakarta').create();
  tell('Aktif: tiap hari jam 7 WIB dicek. Hari Minggu (atau Senin kalau terlambat) Telegram memberi tahu bahwa konten minggu itu sudah diupdate, tanpa isi idenya. Satu minggu hanya satu notif.');
}

function kontenNotifHentikan(quiet) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'kontenNotifCek') ScriptApp.deleteTrigger(t); });
  if (quiet !== true) tell('Notif konten mingguan dihentikan.');
}


// ---- Rekap penjualan harian ke Telegram (owner 2026-12-21) ----
// Tiap malam (usul jam 18.00 WIB): omset + jumlah struk per toko, stok (gerakan stok hari itu, masuk dan keluar dijumlahkan jadi satu angka
// per produk; penjualan tidak ikut karena sudah ada di omset), total semua toko, banding kemarin, terlaris (maks 3), shift yang belum ditutup,
// dan staff libur (staff aktif yang tidak absen di toko mana pun hari itu). Hanya membaca Sheet; tidak mengubah apa pun, jadi tanpa naik versi.
function rekapRp(n) { return 'Rp ' + String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function rekapBuat(today) {
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const dy = new Date(+today.slice(0, 4), +today.slice(5, 7) - 1, +today.slice(8, 10));
  const prev = Utilities.formatDate(new Date(dy.getFullYear(), dy.getMonth(), dy.getDate() - 1, 12), tz, 'yyyy-MM-dd');
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const ds = function (v) { return v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : String(v || ''); };
  const since = Date.now() - 4 * 86400000;
  // struk kemarin dan hari ini (POS Kasir tanpa yang dibatalkan)
  const sh = sheetFor('POS Kasir'), kc = colsFor('POS Kasir'), last = sh.getLastRow();
  const rc = []; // {d, toko, shiftId, total, items}
  if (last >= 2) {
    const lo = kasirFrom(sh, kc.indexOf('tanggal'), last, prev, tz);
    if (lo >= 0) {
      sh.getRange(2 + lo, 1, last - 1 - lo, kc.length).getValues().forEach(function (r) {
        const d = ds(r[kc.indexOf('tanggal')]);
        if ((d !== today && d !== prev) || String(r[kc.indexOf('status')]) === 'VOID') return;
        let items = []; try { items = JSON.parse(String(r[kc.indexOf('items')] || '[]')) || []; } catch (e) { }
        rc.push({ d: d, toko: String(r[kc.indexOf('toko')] || ''), shiftId: String(r[kc.indexOf('shiftId')] || ''), total: Number(r[kc.indexOf('total')]) || 0, items: items });
      });
    }
  }
  const stores = readSheet('Store').filter(function (x) { return String(x.name || '').trim(); });
  const isWh = function (x) { return /warehouse|gudang/i.test(String(x.type || '')); };
  const isOn = function (x) { return /online|marketplace/i.test(String(x.type || '')); };
  const sell = stores.filter(function (x) { return !isWh(x); }), whs = stores.filter(isWh);
  if (!sell.length) { const seen = {}; rc.forEach(function (t) { if (t.toko && !seen[t.toko]) { seen[t.toko] = 1; sell.push({ name: t.toko, type: 'Physical store' }); } }); }
  // omset
  const om = {}, cnt = {}, prod = {};
  let total = 0, n = 0, totalPrev = 0;
  rc.forEach(function (t) {
    if (t.d === prev) { totalPrev += t.total; return; }
    om[t.toko] = (om[t.toko] || 0) + t.total; cnt[t.toko] = (cnt[t.toko] || 0) + 1; total += t.total; n++;
    t.items.forEach(function (it) {
      const k = String((it && (it.pid || it.name)) || ''); if (!k) return;
      const g = prod[k] || (prod[k] = { name: String(it.name || k), qty: 0 }); g.qty += Number(it.qty) || 0;
    });
  });
  // stok: gerakan hari ini per lokasi per produk (tanpa penjualan, tanpa yang dibatalkan)
  const net = {};
  readSheet('POS Stok', since).forEach(function (m) {
    if (m.status === 'void' || m.jenis === 'sale' || String(m.tanggal) !== today) return;
    const q = Number(m.qty) || 0, nm = String(m.produk || m.pid || '');
    if (!q || !nm) return;
    if (m.ke) { const k = m.ke; (net[k] = net[k] || {})[nm] = ((net[k] || {})[nm] || 0) + q; }
    if (m.dari) { const k = m.dari; (net[k] = net[k] || {})[nm] = ((net[k] || {})[nm] || 0) - q; }
  });
  const stokLines = function (loc, pad) {
    const o = net[loc] || {}, ks = Object.keys(o).filter(function (k) { return Math.round(o[k]) !== 0; }).sort();
    return ks.length ? ks.map(function (k) { return pad + '- ' + k + ' (' + Math.round(o[k]) + ')'; }) : [pad + '-'];
  };
  // shift yang belum ditutup: shift yang punya struk hari ini tapi belum ada barisnya (dengan jam tutup) di POS Shift
  const closed = {};
  readSheet('POS Shift', since).forEach(function (x) { if (String(x.tutup || '').trim()) closed[String(x.id)] = true; });
  const open = {};
  rc.forEach(function (t) { if (t.d === today && t.shiftId && !closed[t.shiftId]) open[t.toko] = true; });
  // staff libur
  const here = {};
  readSheet('POS Absen', since).forEach(function (a) { if (String(a.tanggal) === today) { if (a.staffId) here['id:' + a.staffId] = 1; if (a.nama) here['n:' + String(a.nama).toLowerCase()] = 1; } });
  const libur = [];
  readSheet('Staff').forEach(function (s) {
    if (s.aktif === 'Inactive' || !String(s.name || '').trim()) return;
    if (here['id:' + s.id] || here['n:' + String(s.name).toLowerCase()]) return;
    libur.push(s.name + (s.toko ? ' (' + s.toko + ')' : ''));
  });
  // susun pesan
  const L = ['📊 Sales Recap · ' + HARI[dy.getDay()] + ' ' + dy.getDate() + ' ' + BLN[dy.getMonth()], ''];
  let i = 0;
  // hanya tempat yang hari ini punya omset atau pergerakan stok (owner 2026-12-21)
  const act = function (x) { return (cnt[x.name] || 0) > 0 || (om[x.name] || 0) > 0 || Object.keys(net[x.name] || {}).some(function (k) { return Math.round(net[x.name][k]) !== 0; }); };
  sell.filter(act).forEach(function (x) {
    i++; L.push(i + '. ' + x.name + ':');
    L.push('   1. Omset : ' + rekapRp(om[x.name]) + ' · ' + (cnt[x.name] || 0) + ' struk');
    if (!isOn(x)) { L.push('   2. Stok :'); stokLines(x.name, '      ').forEach(function (l) { L.push(l); }); }
  });
  whs.filter(act).forEach(function (x) { i++; L.push(i + '. ' + x.name + ':'); L.push('   Stok :'); stokLines(x.name, '      ').forEach(function (l) { L.push(l); }); });
  if (!i) L.push('Tidak ada penjualan atau pergerakan stok hari ini.');
  L.push('');
  L.push('Total: ' + rekapRp(total) + ' · ' + n + ' struk');
  L.push('vs kemarin: ' + (totalPrev > 0 ? (total >= totalPrev ? '+' : '') + Math.round((total - totalPrev) / totalPrev * 100) + '%' : '-'));
  L.push('', '==================', '');
  const top = Object.keys(prod).map(function (k) { return prod[k]; }).sort(function (a, b) { return b.qty - a.qty; }).slice(0, 3);
  L.push('Terlaris:');
  if (top.length) top.forEach(function (p) { L.push('- ' + p.name + ' (' + p.qty + ')'); }); else L.push('- -');
  L.push('', '==================', '');
  const ob = Object.keys(open);
  L.push('⚠️ Shift belum ditutup: ' + (ob.length ? ob.join(', ') : '-'));
  L.push('⚠️ Staff libur: ' + (libur.length ? libur.join(', ') : '-'));
  return L.join('\n');
}
function rekapKirim() {
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  tgSend(rekapBuat(Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd')));
}
function rekapKirimSekarang() {
  try { rekapKirim(); tell('Rekap hari ini terkirim ke Telegram.'); } catch (e) { tell('Belum terkirim: ' + e.message); }
}
function rekapJam() { const v = P_().getProperty('REKAP_JAM'); return v === null || v === '' ? -1 : +v; }
// h = jam WIB 0-23 (jadwal dibuat ulang), selain itu = jadwal dimatikan. Dipakai menu dan dashboard (Settings > Data).
function rekapAtur(h) {
  rekapHentikan(true);
  h = (h === '' || h === null || h === undefined) ? -1 : Math.floor(+h);
  if (h >= 0 && h <= 23) { ScriptApp.newTrigger('rekapKirim').timeBased().everyDays(1).atHour(h).inTimezone('Asia/Jakarta').create(); P_().setProperty('REKAP_JAM', String(h)); }
  else P_().setProperty('REKAP_JAM', '');
  return rekapJam();
}
function rekapJadwal() {
  const h = rekapAtur(rekapJam() >= 0 ? rekapJam() : 18);
  tell('Aktif: rekap penjualan hari itu dikirim ke Telegram tiap hari sekitar jam ' + ('0' + h).slice(-2) + '.00 WIB (Google memberi jeda sampai 1 jam). Jam bisa diganti di dashboard: Settings > Data. Pastikan bot Telegram sudah tersambung.');
}
function rekapHentikan(quiet) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'rekapKirim') ScriptApp.deleteTrigger(t); });
  if (quiet !== true) { P_().setProperty('REKAP_JAM', ''); tell('Rekap harian dihentikan.'); }
}

// ---- Tutup buku stok bulanan (v24, owner 2026-12-10) ----
// Transaksi stok (POS Stok) bulan yang sudah lewat direkap jadi 1 baris per bulan + produk + dari + ke + jenis gerak
// (+ COGS pada tanggalnya dan toko shift, supaya laporan penjualan, tagihan supplier dan laba bulan lama tidak berubah).
// Detail lama TIDAK dihapus: dipindah ke tab 'POS Stok Arsip'. Salinan utuh sebelum rekap ada di 'POS Stok Cadangan'.
// Bulan yang sudah ditutup terkunci (lihat doPost upsert). Hasil dikirim ke Telegram.
const ARSIP = 'POS Stok Arsip', CADANGAN = 'POS Stok Cadangan';
function bukuTutupTo() { return PropertiesService.getScriptProperties().getProperty('bukuTutup') || ''; }

function cogsFn() {
  const hist = {};
  readSheet('COGS').forEach(function (x) { (hist[String(x.pid)] = hist[String(x.pid)] || []).push({ d: String(x.dari || ''), c: +x.cogs || 0 }); });
  Object.keys(hist).forEach(function (k) { hist[k].sort(function (a, b) { return a.d < b.d ? -1 : a.d > b.d ? 1 : 0; }); });
  return function (p, date) {
    const cur = p.cogs !== '' && p.cogs != null ? +p.cogs || 0 : 0, l = hist[String(p.id)];
    if (!l) return cur;
    let v = null;
    for (let i = 0; i < l.length; i++) { if (!l[i].d || l[i].d <= date) v = l[i].c; else break; }
    return v == null ? l[0].c : v;
  };
}

function tbToday() {
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
}
function tbPrevMonth() {
  const t = tbToday(); let y = +t.slice(0, 4), m = +t.slice(5, 7) - 1;
  if (m < 1) { m = 12; y--; }
  return y + '-' + ('0' + m).slice(-2);
}
function tbName(ym) {
  const B = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  return B[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
}
function tbNum(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }
function tbHash(s) { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); }

// Semua baris POS Stok apa adanya, termasuk _upd (readSheet membuang _upd).
function stokRaw() {
  const name = 'POS Stok', sh = sheetFor(name), cols = colsFor(name), last = sh.getLastRow();
  if (last < 2) return [];
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const out = [];
  sh.getRange(2, 1, last - 1, cols.length).getValues().forEach(function (r) {
    if (r[0] === '') return;
    const o = {};
    cols.forEach(function (c, i) {
      let v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, tz, c === 'jam' ? 'HH:mm' : 'yyyy-MM-dd');
      else if (!isNum(name, c) && v !== '') v = String(v);
      o[c] = v;
    });
    out.push(o);
  });
  return out;
}

// Tulis semua baris ke POS Stok: data baru di atas data lama, baru sisanya dikosongkan (tab tidak pernah kosong di tengah jalan).
function stokWrite(rows) {
  const sh = sheetFor('POS Stok'), cols = colsFor('POS Stok'), last = sh.getLastRow();
  if (rows.length) { const x = rowsFrom('POS Stok', rows), rg = sh.getRange(2, 1, rows.length, cols.length); rg.setNumberFormats(x.fmts); rg.setValues(x.vals); }
  if (last > rows.length + 1) sh.getRange(rows.length + 2, 1, last - rows.length - 1, cols.length).clearContent();
}

function extraSheet(name) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  const cols = colsFor('POS Stok');
  sh.getRange(1, 1, 1, cols.length).setNumberFormat('@').setValues([cols]).setFontWeight('bold');
  return sh;
}

// Pembanding sebelum/sesudah: stok per produk x lokasi (seluruh sheet), serta per bulan: qty, nilai penjualan, dan nilai COGS
// (qty x COGS pada tanggal barisnya) per jenis gerak / toko. Kalau salah satu beda, tutup buku dibatalkan.
function tbSig(rows, ctx) {
  const stock = {}, qty = {}, nilai = {}, cogsv = {};
  const add = function (o, k, v) { o[k] = (o[k] || 0) + v; };
  rows.forEach(function (r) {
    if (String(r.status) === 'void') return;
    const q = +r.qty || 0, pid = String(r.pid || r.produk || '');
    if (r.ke) add(stock, pid + '|' + r.ke, q);
    if (r.dari) add(stock, pid + '|' + r.dari, -q);
    const m = String(r.tanggal).slice(0, 7);
    if (m > ctx.closedTo && m <= ctx.target) {
      add(qty, [m, pid, r.dari, r.ke, r.jenis].join('|'), q);
      add(nilai, [m, pid, r.dari, r.ke, r.jenis].join('|'), +r.nilai || 0);
      const toko = ctx.shiftToko[String(r.ref || '')] || String(r.dari || '');
      const p = ctx.prods[String(r.pid)] || ctx.byName[r.produk];
      add(cogsv, [m, pid, r.jenis, r.dari, r.ke, toko].join('|'), q * (p ? ctx.cogsOn(p, String(r.tanggal)) : 0));
    }
  });
  return { stock: stock, qty: qty, nilai: nilai, cogsv: cogsv };
}
function tbSame(a, b) {
  const keys = {}; Object.keys(a).forEach(function (k) { keys[k] = 1; }); Object.keys(b).forEach(function (k) { keys[k] = 1; });
  const bad = [];
  Object.keys(keys).forEach(function (k) { if (Math.abs((a[k] || 0) - (b[k] || 0)) > 0.5) bad.push(k); });
  return bad;
}
function tbCompare(x, y) {
  const parts = [];
  ['stock', 'qty', 'nilai', 'cogsv'].forEach(function (n) { const bad = tbSame(x[n], y[n]); if (bad.length) parts.push(n + ' (' + bad.length + ' beda, contoh ' + bad[0] + ')'); });
  return parts;
}

// Rencana rekap untuk semua bulan setelah bulan yang sudah ditutup sampai 'target' (yyyy-mm).
function tbPlan(target) {
  const closedTo = bukuTutupTo(), all = stokRaw();
  const prods = {}, byName = {};
  readSheet('Stok').forEach(function (p) { prods[String(p.id)] = p; byName[p.nama] = p; });
  const shiftToko = {};
  readSheet('POS Shift').forEach(function (x) { if (x.toko) shiftToko[String(x.id)] = String(x.toko); });
  const ctx = { closedTo: closedTo, target: target, prods: prods, byName: byName, shiftToko: shiftToko, cogsOn: cogsFn() };
  const cand = [], keep = [];
  all.forEach(function (r) {
    const m = String(r.tanggal).slice(0, 7);
    (/^\d{4}-\d{2}$/.test(m) && m > closedTo && m <= target ? cand : keep).push(r);
  });
  const groups = {}, order = [];
  cand.forEach(function (r) {
    if (String(r.status) === 'void') return; // baris batal tidak ikut direkap (hanya ke arsip)
    const m = String(r.tanggal).slice(0, 7), isSale = String(r.jenis) === 'sale' || String(r.ke) === 'Sale';
    const toko = isSale ? (shiftToko[String(r.ref || '')] || '') : '';
    const p = prods[String(r.pid)] || byName[r.produk];
    const cg = p ? ctx.cogsOn(p, String(r.tanggal)) : 0;
    const key = [m, r.pid || r.produk, r.dari, r.ke, r.jenis, cg, toko].join('|');
    let g = groups[key];
    if (!g) { g = groups[key] = { m: m, first: r, toko: toko, n: 0, qty: 0, nilai: 0, hasNilai: false, ref: toko ? String(r.ref || '') : '' }; order.push(key); }
    const a = String(r.tanggal) + '|' + String(r.jam) + '|' + String(r.t);
    if (a < String(g.first.tanggal) + '|' + String(g.first.jam) + '|' + String(g.first.t)) g.first = r;
    g.n++; g.qty += +r.qty || 0;
    if (r.nilai !== '' && r.nilai != null) { g.hasNilai = true; g.nilai += +r.nilai || 0; }
  });
  const now = Date.now(), used = {}, sums = [];
  order.sort().forEach(function (key) {
    const g = groups[key], f = g.first;
    if (g.qty === 0 && !g.nilai) return;
    let id = 'TB-' + g.m + '-' + tbHash(key), c = 0;
    while (used[id]) id = 'TB-' + g.m + '-' + tbHash(key) + (++c);
    used[id] = 1;
    sums.push({ id: id, tanggal: f.tanggal, jam: f.jam, produk: f.produk, dari: f.dari, ke: f.ke, qty: g.qty, oleh: 'Rekap', catatan: 'Rekap ' + g.m + ' · ' + g.n + ' baris',
      status: 'ok', jenis: f.jenis, ref: g.ref, pid: f.pid, t: f.t, nilai: g.hasNilai ? g.nilai : '', _upd: now });
  });
  return { ctx: ctx, all: all, cand: cand, keep: keep, sums: sums, closedTo: closedTo };
}

// dry = true: hanya cek dan lapor, tidak mengubah apa pun. Mengembalikan {ok, text}.
function tutupBuku(target, dry) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, text: 'Sheet sedang dipakai, coba lagi sebentar.' };
  try {
    if (!/^\d{4}-\d{2}$/.test(target || '')) return { ok: false, text: 'Bulan tidak valid.' };
    if (target >= tbToday().slice(0, 7)) return { ok: false, text: 'Hanya bulan yang sudah lewat yang bisa ditutup.' };
    const pl = tbPlan(target), label = pl.closedTo ? tbName(pl.closedTo) + ' → ' + tbName(target) : 'sampai ' + tbName(target);
    if (!pl.cand.length) return { ok: true, text: 'Tutup buku ' + label + ': tidak ada transaksi yang perlu direkap.' };
    const before = tbSig(pl.all, pl.ctx), afterRows = pl.keep.concat(pl.sums), after = tbSig(afterRows, pl.ctx);
    const diff = tbCompare(before, after);
    if (diff.length) return { ok: false, text: 'Tutup buku ' + label + ' DIBATALKAN, hitungan sebelum dan sesudah beda: ' + diff.join('; ') + '. Tidak ada data yang diubah.' };
    const info = 'POS Stok ' + tbNum(pl.all.length) + ' baris → ' + tbNum(afterRows.length) + ' baris (' + tbNum(pl.cand.length) + ' baris detail dipindah ke tab ' + ARSIP + ')';
    if (dry) return { ok: true, text: 'CEK tutup buku ' + label + ': siap. ' + info + '. Stok per produk/toko, jumlah penjualan, nilai dan COGS sebelum = sesudah. Belum ada yang diubah.' };

    // 1) cadangan utuh  2) arsip detail  3) tulis POS Stok  4) cek ulang; gagal = kembalikan
    const cad = extraSheet(CADANGAN);
    if (cad.getLastRow() > 1) cad.getRange(2, 1, cad.getLastRow() - 1, colsFor('POS Stok').length).clearContent();
    if (pl.all.length) { const x = rowsFrom('POS Stok', pl.all), rg = cad.getRange(2, 1, pl.all.length, colsFor('POS Stok').length); rg.setNumberFormats(x.fmts); rg.setValues(x.vals); }
    const ar = extraSheet(ARSIP), haveIds = {}, alast = ar.getLastRow();
    if (alast > 1) ar.getRange(2, 1, alast - 1, 1).getValues().forEach(function (r) { haveIds[String(r[0])] = 1; });
    const toArch = pl.cand.filter(function (r) { return !haveIds[String(r.id)]; });
    if (toArch.length) { const x = rowsFrom('POS Stok', toArch), rg = ar.getRange(ar.getLastRow() + 1, 1, toArch.length, colsFor('POS Stok').length); rg.setNumberFormats(x.fmts); rg.setValues(x.vals); }
    const archived = {}; ar.getRange(2, 1, Math.max(1, ar.getLastRow() - 1), 1).getValues().forEach(function (r) { archived[String(r[0])] = 1; });
    const missing = pl.cand.filter(function (r) { return !archived[String(r.id)]; }).length;
    if (missing) return { ok: false, text: 'Tutup buku ' + label + ' DIBATALKAN: ' + missing + ' baris gagal masuk arsip. POS Stok tidak diubah.' };

    stokWrite(afterRows);
    const chk = tbSig(stokRaw(), pl.ctx), diff2 = tbCompare(before, chk);
    if (diff2.length) {
      stokWrite(pl.all);
      return { ok: false, text: 'Tutup buku ' + label + ' GAGAL pada pemeriksaan akhir (' + diff2.join('; ') + '). POS Stok sudah dikembalikan seperti semula.' };
    }
    PropertiesService.getScriptProperties().setProperty('bukuTutup', target);
    return { ok: true, text: 'Tutup buku ' + label + ' BERHASIL. ' + info + '. Cadangan utuh sebelum rekap: tab ' + CADANGAN + '. Bulan sampai ' + tbName(target) + ' sekarang terkunci.' };
  } catch (e) {
    return { ok: false, text: 'Tutup buku gagal: ' + e.message };
  } finally {
    lock.releaseLock();
  }
}

function tbNotify(r) {
  try { tgSend((r.ok ? '✅ ' : '⚠️ ') + r.text); } catch (e) { Logger.log('telegram: ' + e.message); }
}
function tutupBukuOtomatis() { tbNotify(tutupBuku(tbPrevMonth(), false)); } // trigger bulanan
function tbCek() { tell(tutupBuku(tbPrevMonth(), true).text); }
function tbJalan() {
  const ui = SpreadsheetApp.getUi(), c = tutupBuku(tbPrevMonth(), true);
  if (!c.ok) { ui.alert(c.text); return; }
  if (ui.alert('Tutup buku', c.text + '\n\nJalankan sekarang? Detail dipindah ke arsip, bulan itu terkunci.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const r = tutupBuku(tbPrevMonth(), false); tbNotify(r); ui.alert(r.text);
}
function tbJadwal() {
  tbHentikan(true);
  ScriptApp.newTrigger('tutupBukuOtomatis').timeBased().onMonthDay(5).atHour(2).inTimezone('Asia/Jakarta').create();
  tell('Aktif: tiap tanggal 5 sekitar jam 02.00 WIB, bulan sebelumnya ditutup otomatis dan hasilnya dikirim ke Telegram. Saat pertama kali, Google minta izin: pilih Izinkan.');
}
function tbHentikan(quiet) {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (t.getHandlerFunction() === 'tutupBukuOtomatis') ScriptApp.deleteTrigger(t); });
  if (quiet !== true) tell('Jadwal tutup buku dihentikan.');
}
