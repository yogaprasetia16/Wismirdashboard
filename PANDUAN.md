# Panduan sambung Dashboard + POS ke Google Sheets

Isi folder:

- `index.html`: halaman pembuka (pilih Dashboard atau POS).
- `dashboard.html`: dashboard owner (komputer, HP, tablet).
- `pos.html`: kasir, stok, dan absen (tablet toko).
- `Code.gs`: penghubung ke Google Sheets. Satu script dipakai bersama oleh dashboard dan POS.

## Keamanan PIN: kunci perangkat (Code.gs v28)

- PIN Google Sheets cukup dimasukkan **sekali** di tiap perangkat (Settings dashboard, Owner › Data tablet POS). Setelah itu perangkat otomatis mendapat **kunci rahasia panjang** dan memakai kunci itu untuk sync. PIN tidak dikirim lagi, dan di tablet POS PIN-nya dihapus.
- PIN salah **5 kali dalam 15 menit** = pendaftaran perangkat baru **terkunci 15 menit** dan Bos dapat notif Telegram. Perangkat yang sudah terdaftar **tidak terganggu**.
- Menu **WISMIR** di Google Sheet:
  - **Perangkat terdaftar: lihat dan cabut**: daftar perangkat. Ketik nomornya untuk mencabut (misalnya tablet hilang), atau `semua`. Perangkat yang dicabut berhenti sync sampai PIN dimasukkan lagi.
  - **Buka kunci PIN sekarang**: membuka kunci 15 menit lebih cepat.
  - **Matikan PIN lama**: dipakai setelah dashboard dan semua tablet terdaftar. Sesudah itu hanya perangkat terdaftar yang bisa sync (aplikasi lama yang belum diperbarui ikut berhenti).
- Mengganti PIN (**Atur PIN**) **tidak** mengeluarkan perangkat yang sudah terdaftar. PIN baru hanya dipakai untuk mendaftarkan perangkat baru.
- Catatan: dashboard tetap menyimpan PIN di perangkat itu (untuk layar kunci dashboard dan kata sandi katalog website). Kalau HP/laptop dengan dashboard hilang, cabut perangkatnya **dan** ganti PIN.

## 1. Buat Google Sheet + pasang Apps Script (sekali saja, ±10 menit)

1. Buka https://sheets.new (login dengan akun Google bisnis Anda). Spreadsheet kosong baru langsung terbuat. Beri nama, misalnya **WISMIR Data**.
2. Di menu atas: **Extensions → Apps Script**. Tab editor baru akan terbuka.
3. Buka https://github.com/yogaprasetia16/Wismirdashboard/blob/main/Code.gs lalu klik ikon **Copy raw file** (dua kotak bertumpuk, kanan atas kode).
4. Di editor Apps Script: hapus semua tulisan, tempel, lalu simpan (Ctrl+S). **Kode tidak perlu diedit.**
5. Di toolbar, pilih fungsi **setup**, lalu klik **Run**.
   - Google akan meminta izin: **Review permissions** → pilih akun Anda → **Advanced** → **Go to … (unsafe)** → **Allow**. Peringatan "unsafe" ini normal karena script buatan sendiri, bukan dari Google.
   - Setelah selesai ada 14 tab: 8 untuk dashboard (`Keuangan`, `Stok`, `Tugas`, `Purchasing`, `Staff`, `Store`, `Production`, `Marketing`) dan 6 untuk POS (`POS Produk`, `POS Karyawan`, `POS Stok`, `POS Kasir`, `POS Shift`, `POS Absen`).
6. Kembali ke tab Google Sheet, lalu **muat ulang halaman**. Menu **WISMIR** muncul di menu atas.
7. Pilih **WISMIR → Atur PIN**, lalu isi PIN pilihan Anda. Lebih aman 6 karakter atau lebih, dan jangan pakai `1234` atau tanggal lahir.
8. Kembali ke Apps Script, klik **Deploy → New deployment**. Klik ikon gerigi lalu pilih **Web app**.
   - Execute as: **Me**
   - Who has access: **Anyone**
   - Klik **Deploy**, lalu salin **Web app URL** (berakhiran `/exec`).

Simpan URL dan PIN tersebut. Keduanya dipakai di dashboard dan di semua tablet.

**PIN tidak ditulis di kode**, jadi tetap aman walaupun `Code.gs` ada di GitHub publik. PIN tersimpan di Google Sheet Anda dan **tidak hilang** saat kode diperbarui. Untuk mengganti PIN: **WISMIR → Atur PIN**, lalu isi PIN baru di dashboard dan semua tablet.

### Kalau `Code.gs` diperbarui

1. Buka `Code.gs` di GitHub, lalu klik **Copy raw file**.
2. Di Apps Script: hapus semua, tempel, lalu simpan (Ctrl+S).
3. **Deploy → Manage deployments → Edit (pensil) → Version: New version → Deploy.** URL tetap sama.

Jangan pilih "New deployment" saat update, karena itu membuat URL baru.

Jangan mengubah nama tab atau urutan kolom di Sheet. Isi barisnya boleh dilihat, difilter, dan dibuat pivot. Kalau tab dihapus, tab itu akan dibuat ulang otomatis saat sinkron berikutnya.

## 2. Sambungkan tablet POS

Di setiap tablet: **Owner** → masukkan PIN owner → **Data** → bagian **Google Sheets**.
Isi URL `/exec` dan PIN Sheets, lalu tekan **Simpan & sinkron sekarang**.

- POS **tidak punya data contoh**. Produk, karyawan, dan toko semuanya diambil dari dashboard. Data lama yang tidak ada di dashboard (termasuk produk/karyawan contoh dan "Stok awal contoh") otomatis hilang dari tablet saat tersambung.
- Tablet yang sudah berisi data asli: tekan **Kirim semua data tablet ke Sheets** sekali saja (ketuk 2x). Lakukan ini di satu tablet dulu, baru sambungkan tablet lain. Produk dan karyawan dari tablet itu otomatis dipindahkan ke daftar di dashboard saat dashboard dibuka.
- **Produk dan karyawan diatur di dashboard**, tidak di tablet. Halaman Owner di POS hanya berisi pengaturan **Data**. Laporan penjualan dilihat di dashboard.
- **Toko dan gudang** diambil dari dashboard: **Operational → Store**. Tipe **Physical store** menjadi pilihan toko di tablet, dan tipe **Warehouse** menjadi gudang. **Jangan mengganti nama toko** setelah dipakai, karena riwayat stok dicatat per nama toko.

## 3. Cara kerja sinkron

| Data | Kapan dikirim |
|---|---|
| Stok (masuk, keluar, transfer, rusak, opname) | Langsung. Kalau internet putus, masuk antrean dan dikirim otomatis saat online. |
| Produk dan karyawan | Diatur di dashboard. Tablet mengambilnya setiap 1 menit dan setiap kali tab Stok dibuka. |
| Kasir (struk) dan stok yang terjual | **Langsung setelah transaksi** (sejak 13-11-2026). Struk disimpan di tablet dulu, lalu dikirim di latar belakang, jadi kasir tidak menunggu jaringan. Kalau internet putus, masuk antrean dan dikirim otomatis saat online. Ubah pembayaran dan batalkan struk juga langsung terkirim. Di Sheet, stok terjual dicatat **satu baris per produk per shift** yang jumlahnya diperbarui setiap ada penjualan, jadi barisnya tidak bertambah per struk. |
| Ringkasan shift (total, kas) dan absen | Saat **Tutup shift**. |

- Setiap 1 menit tablet mengambil perubahan dari tablet lain, misalnya stok Gudang yang dipindah dari tablet lain.
- Bagian Owner → Data menampilkan berapa data yang masih menunggu dikirim.

## 4. Dashboard

Settings → isi URL dan PIN yang sama → **Save settings**. Data POS tampil di:

- **Finance**: setiap shift yang ditutup muncul sebagai Income bertanda `POS` dan ikut dihitung di Net profit. Kalau sebelumnya Anda mencatat penjualan toko secara manual, hapus catatan manual itu supaya tidak terhitung dua kali.
- **Operational → Stock**: satu daftar produk untuk dashboard **dan** POS. Setiap produk menampilkan stok per lokasi dari POS (Gudang / Toko A / Toko B) ditambah stok online.
  - Tombol − / + mengubah **stok online**. Stok toko dan gudang dicatat dari tablet (tab Stok).
  - Form produk berisi **Product name**, **Category**, **Brand**, **SKU** (kode produk, tidak boleh sama antar produk), dan **COGS** (harga pokok per pcs). Category dan Brand diketik bebas. Nama yang pernah diketik muncul sebagai pilihan, jadi tulisannya konsisten.
  - **Stock → History**: riwayat pergerakan stok dari tablet (masuk, keluar, transfer, terjual, rusak, opname). Bisa difilter per periode, toko/gudang, jenis, kategori, brand, dan dicari per nama produk atau SKU. Penjualan muncul langsung setelah transaksi, sebagai total per produk per shift (rincian per struk ada di tablet › Struk).
  - Produk yang sudah punya riwayat di POS tidak bisa dihapus. Tombol bawahnya menjadi **Hide from cashier**: produk hilang dari kasir, tapi riwayatnya tetap ada. Produk itu bisa dimunculkan lagi lewat **Show in cashier again**.
  - Peringatan stok menipis muncul kalau total stok tinggal **3 atau kurang**.
- **Operational → Staff**: satu daftar karyawan untuk dashboard **dan** POS. Karyawan **Active** muncul di tablet saat buka shift. Kolom **Store** (boleh centang lebih dari satu toko) menentukan di tablet toko mana nama itu muncul; kalau tidak ada toko yang dicentang, nama muncul di semua toko.
- **Operational → Attendance**: jumlah shift per karyawan bulan ini dan daftar shift terakhir.
- **Operational → Store**: daftar toko. Physical store dan Warehouse muncul di tablet; Online store dan Marketplace tidak.
- **Overview → Low stock**: produk yang total stoknya (toko + gudang + online) sama dengan atau di bawah batas minimum.

Penjualan, shift, absen, dan pergerakan stok dari POS hanya untuk dibaca di dashboard. Pencatatannya tetap dilakukan dari tablet.

### Pengaman data dashboard

- Perubahan yang belum terkirim (misalnya karena offline) dikirim lebih dulu sebelum dashboard memuat ulang dari Sheets, jadi tidak tertimpa.
- Komputer baru wajib memuat data dari Sheets dulu sebelum boleh mengirim, jadi Sheets tidak bisa terhapus oleh browser yang masih kosong.
- Tanggal sekarang disimpan sebagai teks di Sheets, jadi tidak bisa bergeser sehari karena perbedaan zona waktu.

### Membuka dashboard dari beberapa perangkat

Dashboard boleh dibuka di laptop, HP, dan tablet sekaligus.

- Setiap kali tab dibuka kembali, dan setiap 5 menit, dashboard memuat ulang data dari Sheets.
- Kalau perangkat lain sudah menyimpan duluan, perubahan digabung per baris, jadi tidak saling menimpa.
- Batasannya: kalau baris yang sama diedit di dua perangkat dalam waktu hampir bersamaan, yang tersimpan adalah editan yang terakhir dikirim.

## 5. Online-kan lewat GitHub Pages

1. Repo `Wismirdashboard` harus **Public**: Settings → General → paling bawah → Change visibility. GitHub Pages gratis hanya untuk repo public.
   - Aman, karena kode HTML tidak berisi data, URL, ataupun PIN. Semua itu tersimpan di browser masing-masing perangkat.
   - **Jangan pernah** menyimpan `Code.gs` yang sudah berisi PIN asli ke repo. PIN asli cukup ada di Apps Script.
2. Pastikan file `index.html`, `dashboard.html`, dan `pos.html` ada di branch `main`.
3. Settings → **Pages** → Source: **Deploy from a branch** → Branch: **main**, folder **/ (root)** → Save.
4. Tunggu 1–2 menit. Alamatnya:
   - `https://yogaprasetia16.github.io/Wismirdashboard/`: halaman pembuka
   - `https://yogaprasetia16.github.io/Wismirdashboard/dashboard.html`
   - `https://yogaprasetia16.github.io/Wismirdashboard/pos.html`
5. Di setiap perangkat, buka alamatnya, isi URL dan PIN Sheets sekali, lalu pilih **Add to Home Screen** supaya muncul seperti aplikasi.

Setelah tablet mulai dipakai, jangan mengganti alamat POS (misalnya mengganti nama repo), karena data yang belum terkirim terikat pada alamat itu.

## 6. Pasang sebagai aplikasi (layar penuh, tanpa search bar)

**Tablet Android (Chrome):**
1. Buka `https://yogaprasetia16.github.io/Wismirdashboard/pos.html`.
2. Ketuk menu **⋮** (kanan atas), lalu pilih **Install app** atau **Tambahkan ke layar utama → Install**.
3. Buka POS dari ikon **WISMIR POS** di layar utama. POS akan terbuka layar penuh tanpa search bar.
   - Kalau sebelumnya sudah pernah dibuat shortcut, hapus dulu shortcut lama, lalu install ulang.
   - Pakai Chrome yang sama dengan yang sudah berisi data POS, supaya data tablet tetap terbaca.

**iPad (Safari):** tombol Bagikan → **Add to Home Screen**.

**Dashboard** bisa dipasang dengan cara yang sama di HP atau laptop (Chrome: ikon install di address bar, atau menu → Install).

**Tanpa install:** di **Owner → Data** (mode owner) ada tombol **Layar penuh**. Tombol ini hilang otomatis kalau POS sudah dibuka sebagai aplikasi.

**Bonus:** setelah POS pernah dibuka sekali, POS tetap bisa dibuka walaupun internet toko mati. Transaksi tetap tersimpan di tablet dan dikirim saat internet kembali. Saat online, POS selalu mengambil versi terbaru.

## 7. Menu POS

Pindah halaman dilakukan dari bagian atas layar (diubah 01-12-2026):
- **Shift**: ketuk tulisan **wismir** di kiri atas. Di bawahnya tertulis halaman yang sedang dibuka. Di sebelah tulisan wismir ada label kecil nama toko tablet ini.
- **Kasir, Struk, Stok, Audit, Request**: menu berupa tulisan di samping logo, selalu tampil. Halaman yang sedang dibuka berupa pil hitam dengan tulisan putih. Di layar yang sempit (HP), menu turun ke baris sendiri di bawah logo.
- **Request**: dengan angka jumlah request. Kalau sedang di halaman lain, angka merah muncul di ikon logo.
- **Owner**: **ikon gembok** bulat di pojok kanan atas. Ketuk lalu isi PIN. Saat mode owner aktif gemboknya terbuka dan hijau. Ketuk gembok sekali lagi di halaman Owner untuk keluar dari mode owner.
- **Sinkron**: ketuk **ikon logo** di kiri atas untuk langsung mengirim dan mengambil data; ikonnya berputar selama proses. Angka kecil di pojok kanan bawah ikon berarti ada data yang menunggu dikirim (merah atau tanda seru berarti pengiriman terakhir gagal, akan dicoba lagi sendiri).
- **Ganti toko** dan **Layar penuh**: ada di **Owner → Data** (mode owner), tidak lagi di bagian atas.
- Kalau keranjang berisi barang dan Anda sedang di halaman lain, menu Kasir menampilkan angka jumlah barangnya.

## 8. Printer struk + laci uang (Kassen BT-P3200 atau printer Bluetooth lain)

**Sebelum mulai:**
- Cek bagian belakang printer. Harus ada colokan kecil seperti colokan telepon, berlabel **DK** atau **Cash Drawer**. Laci uang dicolok ke sana, dan printerlah yang membuka laci.
- Pastikan Chrome di tablet sudah versi terbaru: Play Store → Chrome → **Update**.

**Langkah:**
1. Nyalakan printer. Di tablet: **Pengaturan → Bluetooth** → pilih printer (misalnya "BT-P3200" atau "Printer") → **Pair**. Kalau diminta PIN pairing, coba `0000` atau `1234`.
2. Buka POS → logo → **Owner** → masukkan PIN owner → **Data** → bagian **Printer struk & laci uang**.
3. Pilih **Bluetooth langsung**, lalu ketuk **Sambungkan printer** dan pilih printernya dari daftar.
   - Di bawah pilihan mode ada info **Bluetooth klasik / Bluetooth LE: ada / tidak ada**. POS otomatis memakai jalur yang tersedia di tablet. Kalau tertulis "tidak bisa di tablet ini", langsung pakai **RawBT** (lihat di bawah).
   - Bluetooth LE hanya berhasil kalau printernya juga mendukung Bluetooth LE. Kalau printer tidak muncul di daftar, atau muncul pesan "tidak menerima data lewat Bluetooth LE", pakai **RawBT**.
4. Atur pilihan berikut:
   - **Lebar kertas:** 80 mm (BT-P3200).
   - **Buka laci otomatis:** Ya. Laci terbuka saat pembayaran tunai, Tambah kas, dan Kurangi kas.
   - **Cetak struk otomatis setelah bayar:** Ya atau Tidak, sesuai kebutuhan.
5. Tekan **Tes cetak**, lalu **Tes buka laci**.

**Setiap hari (sambung otomatis):** setelah sekali disambungkan, di kanan atas POS ada tombol **ikon printer + nama printer** (misalnya **RPP02N**):
- **Titik hijau:** printer siap.
- **Titik kuning:** belum tersambung. POS mencoba menyambung sendiri setiap 20 detik, jadi cukup nyalakan printer dan tunggu sebentar.
- Kalau tetap kuning (sebagian Chrome tidak mengizinkan sambung otomatis), **ketuk tombol Printer sekali**, lalu pilih printer toko di daftar yang muncul. Daftar itu hanya berisi printer toko.

**Kalau "Bluetooth langsung" tidak bisa di tablet Anda** (misalnya muncul pesan Chrome belum mendukung):
1. Install aplikasi **RawBT** dari Play Store.
2. Sambungkan printer di dalam aplikasi RawBT.
3. Di POS → Owner → Data, pilih **Aplikasi RawBT**, lalu tekan **Tes cetak** dan **Tes buka laci**.

**Catatan:**
- Mode **Cetak biasa** memakai dialog cetak Android seperti sebelumnya. Mode ini **tidak bisa** membuka laci.
- Kalau printer mati atau di luar jangkauan, transaksi **tetap tersimpan**. Yang muncul hanya pesan "Printer: …", dan struk bisa dicetak ulang dari menu **Struk**.


## 9. Mulai baru (setelah uji coba selesai)

Gunakan sekali saja, saat POS akan mulai dipakai sungguhan di toko.

1. Pasang `Code.gs` terbaru dulu (versi 29 atau lebih baru, lihat bagian 1, "Kalau `Code.gs` diperbarui").
2. Di **dashboard** (bukan di tablet lagi): **Settings** → kartu **POS tablets & devices** → tombol merah **Start fresh…** → ketik **Access PIN** di pop up → **Back up, then erase**.
3. Sebelum menghapus, semua tab POS disalin dulu ke tab **Cadangan POS …** di Google Sheet (hanya salinan terakhir yang disimpan). Tutup dulu semua shift yang masih jalan.

Yang dihapus:
- Semua transaksi, shift, absen, dan pergerakan stok, di tablet ini, di tablet lain (otomatis saat tablet itu sinkron, paling lama 1 menit), dan di tab **POS** Google Sheet.
- Penjualan uji coba juga hilang dari Finance di dashboard.

Yang tetap ada:
- Produk, karyawan, dan toko dari dashboard.
- Pengaturan tablet (URL, PIN, printer, suara).

Setelah itu, masukkan stok awal yang sebenarnya di tablet: **Stok → Masuk**. Kalau produk atau karyawan contoh sempat ikut masuk ke dashboard, hapus dari dashboard (Operational → Stock / Staff). Sekarang keduanya sudah bisa dihapus karena riwayat uji cobanya sudah hilang.

## 10. Riwayat stok di tablet

- **Stok → Riwayat** di tablet hanya menampilkan **Masuk, Keluar, Transfer, Rusak, dan Opname**, supaya tidak membingungkan karyawan. Penjualan tetap mengurangi stok, dan tetap terlihat di **dashboard → Operational → Stock → History**.
- **Mengubah catatan stok** yang salah ketik (bisa oleh siapa saja, tanpa mode owner): ketuk **Ubah** di baris riwayat, lalu ganti **produk** dan/atau **jumlah**, lalu **Simpan perubahan**.
  - Untuk **Opname**, yang diubah adalah **hasil hitung fisik**. Selisihnya dihitung ulang otomatis.
  - Catatan yang diubah ditandai "diubah" beserta tanggal dan jamnya, jadi terlihat juga di dashboard.
- Kalau catatan memang tidak seharusnya ada, pakai **Batalkan (void)**.
- Stok keluar, transfer, atau rusak yang membuat stok **minus** tetap bisa disimpan tanpa PIN owner. Layar "Cek sebelum simpan" hanya mengingatkan bahwa stok akan menjadi minus.

## 11. Teks struk beberapa baris

Owner → **Data** → **Teks struk**:
- **Alamat / info** dan **Pesan bawah** bisa diisi beberapa baris. Tekan **Enter** untuk baris baru, misalnya alamat, nomor WA, dan Instagram di baris masing-masing.
- Setiap baris tercetak di baris tersendiri di struk. Baris yang terlalu panjang dipotong ke baris berikutnya secara otomatis.
- Tekan **Simpan teks struk**, lalu **Tes cetak** untuk melihat hasilnya.

## 12. Import produk dari spreadsheet lama

1. Di spreadsheet lama, **blok** kolom **Produk, Category, brand, sku, cogs**, termasuk baris judulnya, lalu **Copy** (Ctrl+C).
2. Di dashboard: **Operational → Stock → Products → Import from spreadsheet**.
3. Klik kotak putih, lalu **Paste** (Ctrl+V). Daftar pratinjau akan muncul.
4. Cek pratinjaunya, lalu tekan **Import … products**.

Catatan:
- Produk yang **SKU-nya sudah ada** dilewati, jadi aman kalau tidak sengaja di-import dua kali.
- Baris tanpa nama produk juga dilewati.
- Jumlah stok **tidak** ikut di-import. Masukkan stok awal di tablet lewat **Stok → Masuk**.

## 13. Rekap supplier (Production › Supplier)

Menghitung tagihan ke supplier per bulan dari pergerakan stok di tablet POS:

- **Barang masuk** = Stok › Masuk dengan "Dari: Supplier".
- **Barang keluar** = Stok › Keluar dengan "Ke: Supplier" (retur).
- Per produk: (masuk − keluar) × COGS, lalu semua dijumlahkan. Transfer antar toko, Konveksi dan baris yang dibatalkan tidak dihitung.

Cara pakai:
1. Buka Dashboard › **Production** › **Supplier**. Setiap bulan tampil dengan totalnya, misalnya "June 2026 · Pay in July 2026".
2. Klik bulannya untuk melihat rekap per produk.
3. Tekan **Copy** untuk menyalin angka total (tanpa titik, misalnya `1200000`), lalu tempel di aplikasi bank.
4. Setelah dibayar, tekan **Mark as paid**. Bulan itu mendapat tanda centang hijau. Salah tekan? Buka lagi, lalu tekan **Mark as not paid** dua kali.

Pastikan setiap produk sudah punya **COGS** (Operational › Stock). Produk tanpa COGS dihitung Rp 0 dan diberi tanda merah di rekap.

Fitur ini butuh **Code.gs versi 5**. Selama Code.gs belum diperbarui, tanda "sudah bayar" hanya tersimpan di perangkat itu. Setelah Code.gs diperbarui, tanda tersebut otomatis terkirim ke Sheet (tab baru **Supplier**).

## 14. Toko: tipe, sumber stok, dan produk per toko (Operational › Store)

Ada 3 tipe toko:
- **Warehouse**: hanya gudang. Ada stok, tapi tidak ada penjualan dan tidak bisa dipilih sebagai toko di tablet.
- **Physical store**: toko fisik biasa, dengan tablet kasir dan stoknya sendiri.
- **Online store**: punya rekap penjualan sendiri (struk dan shift atas nama toko online), tapi **stoknya diambil dari toko lain**. Pilih tokonya di **Stock from**. Setiap penjualan online mengurangi stok toko yang dipilih di sana.

Produk per toko:
1. Klik nama toko di Operational › Store.
2. Di bagian **Products**, centang produk yang dijual atau disimpan di toko itu. Ada kolom cari serta tombol All / None.
3. Tekan **Save**.

Kasir dan input stok di tablet hanya menampilkan produk yang dicentang untuk toko tersebut. Kalau semua produk dicentang, produk baru yang ditambahkan nanti otomatis ikut muncul. Kalau hanya sebagian yang dicentang, produk baru harus dicentang dulu di toko itu.

Menjalankan toko online di tablet:
1. Aktifkan mode owner di tablet.
2. Ketuk nama toko di kanan atas, lalu pilih toko online.
3. Buka shift seperti biasa.

Fitur ini butuh **Code.gs versi 6** (kolom baru `sumber` dan `produk` di tab Store).

## 15. Rekap penjualan & impor penjualan lama (Finance › Transactions › Income)

**Memasukkan penjualan tahun-tahun sebelumnya:**
1. Di spreadsheet Anda, blok tabel penjualan **beserta baris judulnya**. Kolomnya: `date`, `Store`, `SKU`, `Sold`, `Total pendapatan`.
2. Tekan **Ctrl+C**.
3. Buka Dashboard › **Finance** › **Transactions** › **Income**, lalu tekan **Import sales history**.
4. Tempel dengan **Ctrl+V**. Akan muncul ringkasan: jumlah baris, periode, total, daftar toko, dan SKU yang belum ada di daftar produk.
5. Tekan **Import**.

Catatan:
- Baris dengan bulan, toko, dan SKU yang sama otomatis dijumlahkan.
- Kalau bulan yang sama di-import lagi, datanya **diganti**, bukan ditambah. Jadi aman untuk mengoreksi data.
- Pendapatan yang kosong dihitung Rp 0, tapi jumlah pcs tetap terhitung.
- SKU yang sudah ada di daftar produk (Operational › Stock) tampil dengan nama produknya.

**Membaca rekap:**
- Pilih tahun, dan bila perlu satu toko. Rekap menampilkan total pendapatan, pcs terjual, dan perbandingan dengan **bulan yang sama** di tahun sebelumnya.
- Tabel per bulan menampilkan pcs, pendapatan, angka tahun lalu, dan perubahan. Klik satu bulan untuk melihat rincian per toko dan per produk.
- Di bawah tabel ada rekap per toko dan 10 produk terlaris.
- Bulan yang tidak ada di data impor diambil dari tablet kasir (POS).

Fitur ini butuh **Code.gs versi 7** (tab baru **Penjualan**).

## 16. Link di reminder

Di form reminder ada kolom **Link (optional)**. Isinya bisa salah satu dari dua:
- **Alamat website**, misalnya `seller.shopee.co.id`. Tidak perlu mengetik `https://`.
- **Halaman dashboard** dari daftar pilihan, misalnya `Production › Supplier` atau `Operational › Stock`.

Reminder yang punya link akan menampilkan **tombol link bulat** di sebelah kanan. Tekan tombol itu untuk langsung membuka website (di tab baru) atau halaman dashboard yang dituju.

Fitur ini butuh **Code.gs versi 8** (kolom baru `link` di tab Tugas).

## 17. Pengeluaran & impor pengeluaran lama (Finance › Transactions › Expense)

**Memasukkan pengeluaran tahun-tahun sebelumnya:**
1. Di spreadsheet Anda, blok tabel pengeluaran **beserta baris judulnya** (`Tanggal`, `Kategori`, `Jumlah`, `Catatan`), lalu tekan **Ctrl+C**.
2. Buka Dashboard › **Finance** › **Transactions** › **Expense**, lalu tekan **Import expenses**.
3. Tempel dengan **Ctrl+V**. Akan muncul ringkasan: jumlah baris, periode, total, dan daftar kategori.
4. Tekan **Import**.

Catatan:
- Satu baris = satu pengeluaran. Dua baris yang sama persis tetap dihitung dua kali.
- Kalau baris yang sama di-import lagi, datanya **diganti**, tidak dobel. Jadi aman untuk mengoreksi data. Perubahan yang sempat Anda buat di dashboard pada baris tersebut akan tertimpa oleh data impor.

**Membaca rekap:**
- Pilih tahun, dan bila perlu satu kategori. Rekap menampilkan total pengeluaran, jumlah catatan, dan perbandingan dengan bulan yang sama tahun lalu. Kenaikan pengeluaran ditandai merah.
- Klik satu bulan untuk melihat daftar pengeluarannya. Klik satu pengeluaran untuk mengubah atau menghapusnya.
- Klik nama kategori di bagian **By category** untuk memfilter rekap.
- Pengeluaran baru: tekan **+ New expense**. Kategori bisa diketik bebas, dan dashboard menyarankan kategori yang sudah pernah dipakai.

## 18. Input pengeluaran toko & pengeluaran berulang (Operational › Expense)

**Mencatat pengeluaran:**
1. Buka Dashboard › **Operational** › **Expense**.
2. Tekan **+ New expense**, lalu isi:
   - **Date**: tanggal pengeluaran.
   - **Category**: pilih kategori yang pernah dipakai, atau ketik kategori baru.
   - **Amount**: jumlahnya.
   - **Note**: catatan, boleh dikosongkan.
3. Tekan **Save**.

Di atas daftar ada pilihan bulan, dan untuk setiap bulan terlihat total pengeluarannya. Untuk mengubah tanggal, kategori, jumlah, atau catatan, ketuk pengeluarannya. Untuk menghapus, tekan **Delete** dua kali.

**Pengeluaran berulang (sewa, gaji, dll.):**
1. Tekan tombol **Recurring** di kanan atas. Daftar pengeluaran berulang akan muncul.
2. Tekan **+ Add recurring expense**, lalu isi:
   - **Category**, **Amount**, dan **Note**.
   - **Repeat**: setiap bulan, minggu, hari, atau tahun.
   - **Next date**: tanggal tagihan berikutnya.
3. Tekan **Save**.

Pada tanggalnya, dashboard otomatis mencatat pengeluaran tersebut dan memberinya tanda ↻. Kalau Next date diisi tanggal yang sudah lewat, semua tanggal yang terlewat ikut dicatat. Untuk mengubah atau menghapus pengeluaran berulang, ketuk namanya di daftar Recurring.

Fitur ini butuh **Code.gs versi 9** (tab baru **Recurring**).

## 19. Pembelian & impor pembelian lama (Production › Purchasing)

- Kategori pembelian: **Textile** (kain), **Item** (kancing, plastik, kantong, handtag, dll.), **Zakat**, dan **Dividen**.
- Jumlah boleh pakai koma, misalnya `1108,1` meter.
- Daftar pembelian bisa dipilih per tahun dan dikelompokkan per bulan. Setiap bulan menampilkan totalnya.

**Impor pembelian lama:**
1. Di Google Sheet lama, blok tabel pembelian **beserta baris judulnya** (`date`, `category`, `name`, `quantity`, `total payment`), lalu tekan **Ctrl+C**.
2. Buka Dashboard › **Production** › **Purchasing**, lalu tekan **Import purchases**.
3. Tempel tabelnya, cek ringkasan yang muncul, lalu tekan **Import**.
4. Biarkan dashboard tetap terbuka sampai tombol **Sync** berhenti berputar.

Kalau Anda impor ulang baris yang sama, datanya diganti dan tidak dobel.

## 20. Produksi & impor produksi lama (Production › Manufacturing)

- Di data lama, produk ditulis dengan **kode SKU** (misalnya wg001). Dashboard otomatis menampilkannya sebagai **nama produk**, asalkan produk dengan SKU itu sudah ada di Operational › Stock. Pencocokan ini juga berlaku untuk produk yang baru ditambahkan nanti.
- Saat menambah order baru, kolom **Product** menampilkan daftar nama produk. Pilih dari daftar, atau ketik untuk mencari.
- Urutan daftar: order yang masih **Ongoing** tampil paling atas. Di bawahnya, order yang sudah **Done** dikelompokkan per tahun dan per bulan, lengkap dengan jumlah pcs dan biayanya.

**Impor produksi lama:**
1. Di Google Sheet lama, blok tabel produksi **beserta baris judulnya**: `Tanggal`, `Product`, `qtt product`, `material`, `qtt material`, `Cost/product`. Lalu tekan **Ctrl+C**.
2. Buka Dashboard › **Production** › **Manufacturing**, lalu tekan **Import orders**.
3. Tempel tabelnya. Di ringkasan, cek SKU mana saja yang sudah cocok dengan produk.
4. Tekan **Import**, lalu biarkan dashboard tetap terbuka sampai **Sync** selesai.

Order hasil impor otomatis berstatus **Done**. Totalnya dihitung dari qtt product × Cost/product. Kalau data yang sama diimpor ulang, baris lama diganti, jadi tidak dobel.

## 21. Riwayat pembayaran supplier (Production › Supplier)

Rekap supplier untuk bulan-bulan baru dihitung otomatis dari barang masuk dan keluar ke Supplier di tablet POS. Untuk bulan-bulan sebelum ada POS, Anda bisa mengimpor riwayat pembayarannya. Cukup tanggal bayar dan jumlahnya saja.

1. Di Google Sheet lama, blok tabel pembayaran **beserta baris judulnya** (`Tanggal`, `Jumlah`), lalu tekan **Ctrl+C**.
2. Buka Dashboard › **Production** › **Supplier**, lalu tekan **Import payments**.
3. Tempel tabelnya. Akan muncul ringkasan bulan mana saja yang dibayar.
4. Tekan **Import**, lalu biarkan dashboard terbuka sampai **Sync** selesai.

Aturan pembacaan:
- Pembayaran dihitung untuk **bulan sebelum** tanggal bayarnya. Contoh: bayar 5 Juli 2026 dicatat sebagai pembayaran untuk Juni 2026.
- Kalau dalam satu bulan ada beberapa kali bayar, jumlahnya dijumlahkan.
- Bulan hasil impor tampil dengan centang hijau dan tanda **imported**, tanpa rincian produk.
- Impor ulang hanya mengganti bulan-bulan tersebut, jadi data tidak dobel.

## 22. Impor stok (opname) untuk semua toko & produk (Operational › Stock)

Gunakan fitur ini kalau Anda punya daftar stok hasil hitung untuk **semua** produk dan toko, dan ingin stok di sistem disamakan dengan daftar itu.

1. Siapkan daftar stok **beserta baris judul**. Bisa salah satu dari dua bentuk berikut:
   - `SKU` (atau `Produk`), lalu **satu kolom per toko/gudang**. Nama kolomnya harus sama dengan nama di Operational › Store, misalnya `Gudang` atau `Toko C6`.
   - `SKU`, `Lokasi`, `Jumlah` (satu baris per produk per lokasi).
2. Buka Dashboard › **Operational** › **Stock** › **Products**, lalu tekan **Import stock count**.
3. Isi **Count date**, yaitu tanggal stok itu dihitung.
4. Tempel daftarnya. Ringkasan akan menampilkan stok sistem → stok hitungan per produk dan lokasi, serta produk atau lokasi yang tidak dikenali.
5. Tekan **Import**.

Cara kerjanya:
- Ini sama dengan **opname**. Sistem hanya mencatat **selisihnya**, dan di riwayat stok tercatat sebagai "Stock count".
- Barang yang sudah Anda input lewat tablet POS tetap ada.
- Penjualan dan pergerakan stok **setelah** tanggal hitung tetap menambah atau mengurangi stok.
- Kalau Anda impor ulang untuk tanggal yang sama, hitungan sebelumnya diganti, tidak ditambah.
- **Produk atau toko/gudang yang tidak ada di daftar, stoknya dianggap 0.** Sebelum Anda tekan Import, ringkasan menunjukkan berapa angka stok yang akan menjadi 0.
- Pastikan tablet kasir sudah tersambung internet (Owner › Data: "Semua data sudah terkirim") sebelum impor, supaya semua penjualan sudah masuk.
- Kalau hasilnya belum pas, impor lagi daftar yang sama dengan **tanggal yang sama**. Hitungan lama diganti dan stok disamakan lagi dengan daftar Anda.
- Tablet kasir otomatis mendapat angka barunya dalam 1 menit.

## 23. Overview: penjualan 7 hari terakhir

- Batang di kotak hitam menunjukkan penjualan 7 hari terakhir. Batang paling kanan (**Today**) adalah hari ini.
- Angka besar **Today's sales** adalah penjualan hari ini, termasuk struk dari shift yang **belum ditutup**.
- **Income this month** dan **Expenses this month** adalah total bulan ini.
- Supaya penjualan dari shift yang belum ditutup ikut terhitung, perlu **Code.gs versi 12**. Kalau Code.gs belum diperbarui, penjualan baru muncul setelah shift ditutup.
- Dashboard memuat ulang data setiap 5 menit. Kalau ingin angkanya langsung terbaru, tekan **Sync**.

## 24. Stok opname langsung dari tabel stok (Operational › Stock › Products)

1. Di tabel stok, ketuk **angka stok** produk pada kolom toko atau gudang yang ingin dikoreksi. Angka yang bisa diketuk bergaris titik-titik di bawahnya.
2. Akan muncul **Stock in the system now**, yaitu stok di sistem saat ini. Ketik jumlah hasil hitungan di **Counted stock**.
3. Tekan **Save stock count**. Selisihnya dicatat sebagai opname hari ini, dan tablet kasir mendapat angka barunya dalam 1 menit.
4. Kalau dihitung ulang di hari yang sama, hitungan sebelumnya **diganti**, tidak ditambah.

Untuk membuka form produk (nama, kategori, SKU, COGS), ketuk **nama produknya**.

## 25. Filter riwayat stok di tablet (Stok › Riwayat)

- **Masuk & keluar** (bawaan): hanya menampilkan barang masuk dari dan keluar ke Supplier/Konveksi.
- **Semua transaksi**: menampilkan semua pergerakan, termasuk transfer, rusak, opname, dan penjualan.

## 26. Printer Bluetooth sering putus

Sejak 13-11-2026:
- Tablet menyambung ulang sendiri setelah koneksi putus.
- Setiap 30 detik saat printer diam, tablet mengirim sinyal kecil supaya koneksi tetap hidup. Sinyal ini tidak mencetak apa-apa.

Kalau masih sering putus, cek tiga hal berikut:
1. **Pengaturan tablet › Baterai**: matikan penghemat baterai untuk Chrome, atau atur Chrome ke "Tidak dibatasi".
2. **Printer**: kalau ada pengaturan "auto off" atau "sleep", matikan atau perpanjang waktunya.
3. Jarak printer dan tablet jangan terlalu jauh, dan jangan terhalang tembok atau logam.

## 27. Pengeluaran yang dibayar sekaligus di awal (Operational › Expense › Annually)

Untuk pengeluaran yang dibayar sekaligus untuk beberapa bulan, misalnya sewa toko setahun.

1. Buka **Operational › Expense**, lalu tekan **Annually** (di samping Recurring).
2. Tekan **+ Add annual expense**.
3. Isi form:
   - **Category**, misalnya Sewa toko.
   - **Note** (boleh dikosongkan), misalnya Toko A.
   - **From month** dan **To month**, misalnya January sampai December.
   - **Amount**: total yang dibayar untuk seluruh periode, misalnya 100.000.000.
4. Tekan **Save**. Setiap bulan dalam rentang itu otomatis mendapat pengeluaran sebesar total dibagi jumlah bulan. Contoh: 100 juta untuk 12 bulan menjadi 8.333.333 per bulan. Sisa pembulatan masuk ke bulan terakhir, jadi totalnya tetap pas 100 juta.
5. Di daftar pengeluaran, baris ini diberi tanda **· annual**.

Kalau item Annually diubah (jumlah, rentang bulan, atau kategori), semua bulannya ikut diperbarui. Kalau item itu dihapus (ketuk dua kali), semua bulannya ikut terhapus.

Kalau harga sewa tahun berikutnya berubah, **buat item baru** untuk tahun itu, misalnya January 2027 – December 2027 dengan jumlah baru. Item tahun lalu jangan diubah, karena angka bulan-bulan tahun lalu akan ikut berubah.

Item yang masa bayarnya sudah lewat otomatis disembunyikan, jadi daftar tetap rapi. Untuk melihatnya lagi, tekan **Show finished**.

Fitur ini butuh **Code.gs versi 13**.

## 28. Valuation di Finance › Financial

- **Product value**: stok barang jadi saat ini × COGS.
- **Material value**: semua bahan kategori **Textile** digabung, tanpa melihat nama bahan. Contoh: total beli 1.000 dengan total bayar Rp10.000.000, jadi rata-rata Rp10.000. Terpakai di Manufacturing 800, sisa 200. Nilai bahan = 200 × Rp10.000 = Rp2.000.000.
- **Cash**: total omzet sepanjang waktu dikurangi total Purchasing (semua kategori, termasuk Zakat dan Dividen), total Manufacturing, Supplier yang sudah ditandai bayar, dan semua Expense. Rinciannya ada di tabel Cash.
- **Total valuation** = Cash + Material value + Product value.

## 29. Tampilan baru dashboard (November 2026)

Banyak tombol yang dulu bertulisan sekarang berupa **ikon bulat**. Arahkan mouse ke ikon (atau tekan lama di HP) untuk melihat namanya. Panduan di atas yang menyebut nama tombol tetap berlaku, tombolnya hanya berganti jadi ikon:

- **+ oranye** = tambah baru (New expense, New product, New reminder, dan lain-lain). Letaknya di kanan atas tiap bagian.
- **Ikon panah ke bawah (cream)** di samping + = **Import …** (Import from spreadsheet, Import stock count, Import purchases, Import orders, Import payments).
- **Operational › Expense:** ikon **Recurring** dan **Annually** ada di samping +. Angka kecil di ikon = jumlah item yang masih berjalan.
- **Finance** sekarang dibuka di **Report**. Urutan ikonnya: Report, Financial, Transactions. Di Transactions ada ikon Income dan Expense.
- **Report:** pilih toko (default **All stores**) dan bulan di kanan atas. Kotak ketiga sekarang **Expense** (total pengeluaran bulan itu), bukan cost dari COGS. Untuk bulan berjalan, tiap kotak menampilkan batang 7 hari terakhir. Grafik **Revenue vs expense** (Report) dan **Yearly growth** (Financial) juga memakai data pengeluaran.
- **Financial:** semuanya muat satu layar. Ketuk batang **Cash / Material / Product** di kotak Valuation untuk melihat rinciannya. Ketuk **All** atau **Details** untuk daftar lengkap.

## 30. Atur katalog website dari dashboard (Marketing › Website)

Katalog di **wismir.id** diatur dari sini, tanpa membuka Google Sheet atau GitHub. Dashboard memakai **Apps Script katalog yang terpisah** (di Google Sheet **web**), bukan Apps Script dashboard/kasir, jadi kecepatan katalog tidak ikut terpengaruh sinkron kasir.

**Pasang sekali per perangkat:**
1. Pastikan Apps Script katalog sudah terpasang di Google Sheet **web** (langkah lengkap: `admin/PANDUAN.md` di repo `Wismirmuslim`). Alamat `/exec`-nya yang dipakai di bawah.
2. Di dashboard: **Settings**.
   - **Website catalog URL**: tempel alamat `/exec` Apps Script katalog.
   - **Website catalog password**: isi kata sandi katalog (`ADMIN_PASSWORD` di Apps Script katalog). **Kosongkan** kalau kata sandinya sama dengan Access PIN.
   - Klik **Save settings**.
3. Buka **Marketing → ikon globe (Website)**.

**Memakai:** Marketing → **Website**.
- Ketuk produk untuk mengubah nama, kategori, bahan, ukuran, deskripsi, detail, NEW, SALE, dan foto.
- Foto: **+ Add photos** dari galeri HP, tombol ‹ › untuk mengubah urutan (foto pertama = foto utama), × untuk membuang. Foto dikecilkan otomatis.
- **+** bulat di kanan atas untuk produk baru. **Delete** perlu dua kali ketuk. Ikon tautan membuka wismir.id.
- Di sisi paling kanan tiap produk ada dua ikon bulat: **salin link** (menyalin `wismir.id/p/nama-produk/` ke clipboard, ikon berubah jadi centang sebentar) dan **buka link** (membuka halaman produk itu di tab baru). Link ini yang dibagikan ke WhatsApp atau Instagram, dan pratinjaunya menampilkan foto produk. Produk yang baru ditambahkan tetap bisa dibuka; pratinjau fotonya baru lengkap setelah halamannya dibuat otomatis (paling lama 6 jam).
- Perubahan tampil di wismir.id sekitar **1 sampai 5 menit** setelah Save.
- Daftar terakhir disimpan di perangkat, jadi tab Website langsung tampil lalu diperbarui sendiri.

**Testimoni pelanggan (Marketing → Website → pilih ikon balon percakapan "Testimonials"):** di dalam Website ada dua pilihan seperti Products | History di Stock: **Catalog** (ikon kotak-kotak, daftar produk) dan **Testimonials** (ikon balon percakapan). Testimoni mengatur bagian "Kata Pelanggan" di wismir.id.
- **+** untuk testimoni baru: pilih foto (misalnya tangkapan layar chat pelanggan, boleh lebih dari satu), isi nama dan komentar. Foto, nama, dan komentar semuanya opsional, tapi minimal ada satu foto **atau** komentar. Tanpa foto, komentar tampil di web sebagai kutipan.
- Ketuk testimoni untuk mengubah atau menghapus (hapus perlu dua kali ketuk; fotonya ikut terhapus). Yang terbaru tampil paling depan.
- Foto testimoni dikecilkan sampai 2000 piksel (lebih besar dari foto produk) supaya tulisan di tangkapan layar tetap terbaca.
- Datanya disimpan di repo website (`testimoni/testimoni.json`), bukan di Google Sheet, jadi tidak perlu "Publish to web". Tampil di wismir.id sekitar 1 sampai 5 menit setelah Simpan.
- Perlu **Apps Script katalog versi terbaru** (di Sheet "web"): salin `apps-script/Code.gs` dari repo `Wismirmuslim`, tempel, simpan, lalu Deploy → Manage deployments → Edit → New version → Deploy.
- Izin token GitHub yang sudah ada (Contents: Read and write) sudah cukup.

**Statistik pengunjung (Marketing → Website → ikon grafik batang "Visitors"):** penghitung pengunjung wismir.id milik sendiri, tanpa cookie, tanpa menyimpan IP, dan tanpa layanan pihak ketiga.
- Yang dihitung: **Visits** (kunjungan per sesi tab, bukan orang unik), **Product views** (produk yang dibuka), **WhatsApp clicks** (klik tombol Pesan, per produk), dan berapa klik WhatsApp per 100 kunjungan.
- Grafik kunjungan per hari, **dari mana pengunjung datang** (Instagram, TikTok, Google, WhatsApp, dan lainnya), serta **produk teratas**. Pilihan periode 7, 30, atau 90 hari.
- **Kunjunganmu sendiri jangan ikut terhitung:** buka `wismir.id/?nt=1` **sekali** di setiap perangkat yang kamu pakai (HP, laptop, tablet toko). Sesudah itu perangkat itu tidak dihitung lagi.
- **Supaya sumber terbaca:** beri tanda di link yang kamu taruh, misalnya link bio Instagram `wismir.id/?ref=instagram`, bio TikTok `wismir.id/?ref=tiktok`, dan di status WhatsApp `wismir.id/?ref=wa`. "Direct" berarti link diketik, atau aplikasi yang tidak memberi tahu asal kunjungan.
- Perlu **Apps Script katalog versi terbaru** (langkah memperbarui sama seperti di atas). Data tersimpan di tab "Statistik" pada Google Sheet "web" (tab itu tidak ikut dipublikasikan). Hitungan mulai tercatat setelah Apps Script diperbarui.

**Keamanan:**
- Salah kata sandi **5 kali dalam 15 menit** mengunci **katalog** selama 10 menit (dashboard dan kasir tidak ikut terkunci). Cukup tunggu.
- Mengganti kata sandi katalog: ubah `ADMIN_PASSWORD` di Script properties Apps Script katalog, lalu samakan di Settings dashboard (atau samakan dengan PIN).
- Jangan menaruh data rahasia (modal, HPP) di tab produk Google Sheet **web**, karena tab itu dipublikasikan ke web.
- Token GitHub hanya ada di Script properties Apps Script katalog. Apps Script dashboard tidak menyimpan token apa pun.

## 30. Sync lebih cepat (Code.gs versi 16)

Tablet kasir menarik data setiap menit. Dulu setiap tarikan membaca **seluruh** riwayat struk dan stok, yang terus bertambah setiap hari, sehingga dashboard ikut antre saat sync. Sejak **Code.gs versi 16**, tablet hanya membaca baris yang berubah. Pasang Code.gs versi 16 (langkahnya sama seperti biasa: Copy raw file → tempel di Apps Script → Ctrl+S → Deploy → Manage deployments → Edit → New version → Deploy). Selama belum dipasang, dashboard menampilkan "Update Code.gs" dan semua tetap berjalan seperti sebelumnya.

## 31. Penjualan kasir langsung terlihat di dashboard

Penjualan dari shift yang **belum ditutup** sekarang langsung ikut terhitung di semua halaman dashboard (Overview, Finance › Report, Income, dan Financial), tidak perlu menunggu shift ditutup. Dashboard yang sedang terbuka mengambil data baru setiap **2 menit**, dan setiap kali dibuka kembali. Kalau ingin langsung, tekan tombol **Sync** di kanan atas. Butuh Code.gs versi 12 ke atas (sudah terpasang kalau Bapak sudah memasang versi 16).

## 32. Ranking produk dan kategori untuk bulan berjalan (Code.gs versi 19)

Untuk penjualan dari kasir, dashboard sekarang tahu rupiah per produk, jadi **Product ranked** dan **Category** di Finance › Report tidak lagi menampilkan "?" / Uncategorized untuk bulan berjalan. Setiap kategori juga punya warna sendiri di lingkaran Category. Pasang **Code.gs versi 19** (Copy raw file → tempel di Apps Script → Ctrl+S → Deploy → Manage deployments → Edit → New version → Deploy). Rupiah per produk dihitung langsung dari struk yang sudah ada di Google Sheet, termasuk penjualan sejak awal memakai kasir.

## 33. Input penjualan tanpa tablet kasir (Overview › New transaction)

Untuk penjualan yang tidak lewat tablet kasir (toko online, kasir sedang mati, atau di luar jam kerja):
1. Buka **Overview**, tekan **New transaction**.
2. Isi **Date** (tanggal penjualan) dan **Store** (toko).
3. Di setiap baris isi **Product**, **Qty**, dan **Total amount** (total rupiah untuk produk itu).
4. Lebih dari satu produk? Tekan **+ Add product**. Baris yang salah bisa dihapus dengan tombol ×.
5. Tekan **Save sale**.

Penjualan ini dihitung seperti penjualan dari kasir: omzet, pcs terjual, ranking produk, dan stok toko ikut berubah (toko online mengambil stok dari "Stock from"-nya). Dashboard harus tersambung ke Google Sheets. **Mengubah atau menghapus:** tekan ikon struk bulat di samping **New transaction** → daftar **Manual sales** → ketuk penjualannya → ubah lalu **Save changes**, atau tekan **Delete sale** dua kali. Omzet dan stok ikut menyesuaikan.

## 34. Riwayat COGS (Code.gs versi 20)

Kalau COGS (harga modal) produk diubah di **Operational › Stock**, COGS baru berlaku **mulai hari itu**. Penjualan sebelum hari itu tetap dihitung dengan COGS lama, jadi COGS dan net profit bulan-bulan yang sudah lewat tidak ikut berubah (begitu juga rekap Supplier). COGS boleh diubah berkali-kali; kalau diubah dua kali di hari yang sama, yang terakhir yang dipakai. Riwayatnya tersimpan di tab **COGS** di Google Sheet. Perlu **Code.gs versi 20**.


## 35. Audit variasi di tablet kasir (Code.gs versi 21)

Menu **Audit** di tablet kasir bisa dipakai siapa saja, **tanpa mode owner** (sejak 29-11-2026). Isinya katalog wismir.id: setiap **foto** produk dihitung sebagai satu variasi. Audit **tidak terhubung ke stok**; pembukuan stok tetap per nama produk.

Cara pakai:
1. Di tablet, ketuk **Audit** di bar menu atas.
3. Pilih kategori (Gamis, Atasan, dan seterusnya). Satu kartu = satu produk. Ceklis hijau berarti semua variasinya cukup, sedangkan label merah "Restock N" berarti ada N variasi yang perlu diisi.
4. Ketuk kartu. Di pop up, geser foto ke kiri atau kanan (atau ketuk ‹ ›, atau ketuk foto kecil di bawah) untuk pindah variasi.
5. Pilih status **Cukup / Kurang / Habis**. Kalau kolom ukuran di katalog berisi koma (misalnya "S, M, L, XL"), statusnya diisi per size. Kalau "All size", cukup satu status. Status langsung tersimpan.
6. Tab **Perlu restock** menampilkan semua variasi toko ini yang Kurang atau Habis, dikelompokkan per produk. Di sampingnya ada toko lain yang stoknya paling baik untuk size itu (kolom "Dari").

Catatan:
- Variasi yang belum pernah diaudit dianggap **Cukup**.
- Toko yang diaudit mengikuti toko yang dipilih di kanan atas (nama toko). Untuk mengaudit toko lain, ganti dulu tokonya di sana.
- Status disimpan di tab **POS Audit** di Google Sheet dan terlihat dari semua tablet dalam ±1 menit.
- Perlu **Code.gs versi 21**. Sebelum Code.gs diperbarui, status audit tetap tersimpan di tablet dan otomatis terkirim setelah Code.gs diperbarui.
- Katalog dan foto diambil dari wismir.id, jadi produk yang disembunyikan di Marketing › Website tidak ikut muncul. Tablet perlu internet untuk memuat foto.

**Menu Cek di dashboard (27-12-2026):** Operational › Cek (dulu Audit) punya dua sub tab: **All** (semua produk per kategori) dan **Need restock**. Di All, ketuk satu produk, lalu ketuk bulatan ukuran untuk mengubahnya antara **Available** (biru) dan **Not available** (abu-abu). Ukuran Not available di tablet kasir hanya tampil sebagai "Tidak tersedia" dan tidak bisa diubah statusnya. Tidak perlu update Code.gs.

## 36. Rekap Audit di dashboard (Operational › Audit, Code.gs versi 22)

Di dashboard, buka **Operational**, lalu ketuk ikon paling kanan (kotak dengan centang). Halaman ini **hanya untuk dilihat**. Status audit tetap diubah dari tablet (POS › Audit).

- **Dropdown toko** di kanan atas: All stores atau satu toko.
- **Empat kotak:** jumlah variasi yang perlu restock, Habis (Out), Kurang (Low), dan **Last updated** (kapan terakhir tiap toko mengubah audit).
- **Daftar per produk:** hanya variasi yang Kurang atau Habis. Tabelnya menunjukkan status tiap size di tiap toko (hijau Cukup, kuning Kurang, merah Habis). Ketuk kartu untuk melihat foto besar.
- Perlu **Code.gs DASHBOARD versi 22**. Sebelum diperbarui, halaman ini masih kosong.

## 37. Request barang antar toko (tanpa update Code.gs)

Request dipakai supaya toko lain tahu **toko mana butuh barang apa, lengkap dengan fotonya**. Selanjutnya toko berkomunikasi lewat walkie talkie.

Cara pakai:
1. Di Audit, ketuk kartu produk. Di pop up, tiap size punya tombol ke-4 **Request** (garis putus-putus biru). Ketuk untuk meminta size itu, ketuk lagi untuk membatalkan. Status Cukup/Kurang/Habis tidak berubah.
2. Ketuk menu **Request** (di sebelah **Audit**) untuk membuka halaman **Request barang**. Isinya request dari **semua toko**, dikelompokkan "Untuk Toko A", "Untuk Toko B", dan seterusnya. Angka merah di tombol itu adalah jumlah request.
3. Ketuk foto untuk melihatnya besar. Ketuk pil biru berisi size (misalnya **M**) lalu ketuk lagi "Batalkan?" untuk membatalkan size itu. Tombol bulat merah bersilang di pojok foto menghapus semua request foto itu (dua ketukan).
4. Request yang belum pernah ditampilkan di tablet itu diberi tanda merah **Baru** dan tampil paling depan.

Catatan:
- Request disimpan di tab **POS Audit** yang sama, jadi **tidak perlu memperbarui Code.gs**. Syaratnya sama dengan Audit: Code.gs **versi 21 atau lebih baru** sudah terpasang dan tablet terhubung ke Google Sheet. Request baru terlihat di tablet lain dalam ±1 menit; tidak ada bunyi pemberitahuan.
- Request tidak hilang sendiri. Toko yang meminta menghapusnya setelah barang diterima.

## 38. Foto Audit dan Request lebih cepat

Tablet kini menyimpan foto produk dari wismir.id, jadi foto yang sudah pernah dibuka langsung muncul, juga saat internet lambat atau mati. Beberapa saat setelah aplikasi dibuka, foto kecil diunduh sendiri di latar belakang (paling sering sekali per 12 jam). Tablet perlu **dibuka ulang sekali** setelah pembaruan supaya aturan baru ini aktif. Kalau foto masih terasa lambat, periksa ukuran foto kecil di website (idealnya 30-60 KB per foto).

**Foto lebih tajam (04-12-2026)**
- Foto besar di pop up Audit sekarang langsung tajam: foto tidak ditampilkan sampai versi penuhnya siap, jadi tidak ada lagi foto buram yang berkedip saat menekan ‹ ›. Kalau jaringan lambat, foto kecil tampil setelah sekitar 0,35 detik lalu diganti foto tajam.
- Foto di sebelahnya disiapkan lebih dulu di belakang layar, dan kartu produk di Audit dan Request ikut diganti foto tajam saat terlihat di layar.
- Semua itu berhenti kalau mode **hemat data** aktif, dan tidak dilakukan di layar kecil yang tidak membutuhkannya.
- Foto yang sudah pernah dibuka tersimpan di tablet (foto tajam 7 hari, foto kecil 1 hari), jadi pemakaian data hanya sekali di awal.


## 39. Metode pembayaran per tablet dan QRIS (tanpa update Code.gs)

**Memilih metode yang dipakai di tiap tablet**
1. Masuk mode owner (ikon gembok, PIN). Di **Owner → Data → Metode pembayaran** ada daftar: Tunai, Transfer, EDC, QRIS.
2. Centang metode yang dipakai di tablet itu. Hanya yang dicentang tampil di jendela Pembayaran kasir. Minimal satu harus aktif.
3. Pengaturan ini tersimpan di tiap tablet, jadi toko A dan toko B bisa berbeda. Tablet yang belum pernah diatur tetap menampilkan Tunai, Transfer, EDC.

**QRIS: POS membuat QR dinamis sendiri dari QRIS statis toko**
1. Siapkan **teks QRIS statis** toko: pindai stiker QRIS toko dengan aplikasi pemindai QR biasa, lalu salin teks hasilnya (diawali `000201`). Jangan bagikan teks ini ke orang lain.
2. Di **Owner → Data**, centang **QRIS**. Muncul kotak **QRIS statis toko ini**. Tempel teksnya, lalu ketuk **Simpan QRIS**. Kalau teksnya salah atau terpotong, POS memberi tahu. Kalau benar, tampil "Terpasang: wismir".
3. Di kasir, pilih **QRIS** saat membayar. POS menampilkan QR sesuai total belanja (dinamis), nama merchant, dan tombol **Pelanggan sudah bayar**.
4. Minta pelanggan memindai. **Setelah uang masuk** (bunyi soundbox atau notifikasi aplikasi merchant), baru ketuk **Pelanggan sudah bayar**. POS tidak bisa tahu sendiri apakah uang sudah masuk.
5. Tombol **X** merah menutup layar QRIS tanpa membuat penjualan.
6. Tablet yang belum diisi teks QRIS: memilih QRIS hanya mencatat metodenya, tanpa QR.
7. Untuk menghapus QRIS dari tablet: Owner → Data → **Hapus QRIS**.

**Pop up**
- Semua pop up hanya tertutup dengan tombol **X** merah di pojoknya. Menyentuh area di luar pop up tidak menutupnya.
- Jendela Pembayaran dibuat lebih besar di tablet dan laptop supaya mudah ditekan.

**Catatan**: sejak Code.gs versi 23, ringkasan shift di Google Sheet punya kolom **qris** sendiri (lihat bagian 40).

## 37. Tagihan supplier otomatis jadi reminder, harga per produk di New sale

- **Reminder tagihan supplier:** setiap bulan di Production › Supplier yang belum dibayar dan tagihannya lebih dari 0 muncul di **Reminders › Production** pada tanggal **1 bulan berikutnya** (contoh: tagihan Oktober muncul 1 November). Ketuk reminder-nya untuk membuka rincian bulan itu, lalu tekan **Mark as paid**. Reminder hilang sendiri. Tagihan 0 tidak dibuatkan reminder.
- **New transaction (Overview):** Date dan Store sejajar. Daftar produk hanya berisi produk yang dicentang untuk toko itu di Operational › Store. Ada kolom **Price**: isi harga per produk untuk menghitung Total otomatis, atau isi Total untuk menghitung harga otomatis.

## 40. Kolom QRIS di rekap shift (perlu Code.gs DASHBOARD versi 23)

- Tab **POS Shift** di Google Sheet mendapat dua kolom baru di paling kanan: **qris** (total QRIS shift itu) dan **metode** (metode pembayaran yang aktif di tablet toko itu saat shift ditutup, contoh `Tunai,Transfer,EDC,QRIS`).
- Rekap shift di tablet (Tutup shift, detail shift) dan di dashboard (Operational › Attendance › ketuk satu shift) **hanya menampilkan metode yang aktif di toko itu**. Toko yang tidak mengaktifkan QRIS tidak melihat baris QRIS. Metode yang dimatikan belakangan tetap tampil kalau shift itu punya penjualan dengan metode tersebut.
- Shift lama (sebelum pembaruan) tetap seperti dulu: Cash, Transfer, EDC.
- Perlu **Code.gs DASHBOARD versi 23**. Sebelum diperbarui, total QRIS tetap masuk ke total penjualan, hanya kolom QRIS-nya belum terisi.

## 41. Reminder dikirim ke Telegram (perlu Code.gs DASHBOARD, menu baru "Telegram")

Sekali pasang (±3 menit):
1. Buka bot kamu di Telegram (t.me/wsmrrmdrbot) dan tekan **Start**.
2. Buka link Code.gs https://github.com/yogaprasetia16/Wismirdashboard/blob/main/Code.gs → **Copy raw file** → di Apps Script (dari Google Sheet **Dashboard-wismir**: Extensions → Apps Script) hapus isi lama, tempel, **Ctrl+S**, lalu **Deploy → Manage deployments → Edit → New version → Deploy** (bukan "New deployment").
3. Muat ulang Google Sheet. Muncul menu **WISMIR → Telegram: sambungkan bot**. Klik, tempel token bot, OK. Google minta izin: pilih **Izinkan** (Advanced → Go to ... → Allow). Pesan percobaan masuk ke Telegram.
4. **WISMIR → Telegram: kirim reminder sekarang** untuk kirim daftar kapan saja.
5. **WISMIR → Telegram: kirim otomatis tiap pagi (jam 8)** untuk jadwal harian. Hentikan lewat menu **hentikan kirim otomatis**.

Isi pesan: tanggal hari ini, TERLEWAT, HARI INI, lalu TANPA TANGGAL per divisi (yang akan datang tidak dikirim). Tagihan supplier yang belum dibayar ikut (dihitung ulang dari stok masuk Supplier × COGS, sama dengan dashboard), jatuh tempo tanggal 1 bulan berikutnya. Token disimpan di Script Properties, tidak di kode.

## 42. Tutup buku stok bulanan (perlu Code.gs DASHBOARD versi 24)

Supaya Google Sheet tidak makin berat, transaksi stok bulan yang sudah lewat direkap.

**Apa yang terjadi**
- Tab **POS Stok**: transaksi satu bulan digabung jadi 1 baris per produk + toko + jenis gerak (masuk dari supplier, pindah toko, terjual, retur, koreksi). Penjualan dipisah per toko, dan stok masuk supplier dipisah kalau COGS berubah di tengah bulan, supaya laporan, laba, dan tagihan supplier bulan lama **tidak berubah**.
- Detail lengkap **tidak dihapus**: dipindah ke tab **POS Stok Arsip**. Salinan utuh POS Stok sebelum rekap ada di tab **POS Stok Cadangan** (diganti tiap kali rekap jalan).
- Bulan yang sudah ditutup **terkunci**: stok bulan itu tidak bisa diubah lagi dari tablet maupun dashboard (dashboard akan bilang "That month is closed").
- Pengaman: stok per produk per toko, jumlah dan rupiah penjualan, dan nilai COGS dihitung sebelum dan sesudah. Kalau ada yang beda, rekap dibatalkan dan tidak ada yang diubah. Kalau pemeriksaan akhir gagal, POS Stok dikembalikan seperti semula.
- Hasilnya (berhasil, jumlah baris sebelum → sesudah, atau gagal) dikirim ke Telegram.
- Tablet POS otomatis membuang rincian lama bulan itu dan menarik rekapnya (satu kali, beberapa detik). Tablet versi lama tidak menerima rekap sama sekali (stoknya tetap benar), dan baru memakai rekap setelah aplikasinya dibuka ulang.

**Cara pasang (sekali)**
1. Update Code.gs DASHBOARD (Copy raw file → tempel → Ctrl+S → Deploy → Manage deployments → Edit → New version → Deploy).
2. Sebaiknya buka aplikasi POS di semua tablet sekali (tutup lalu buka lagi) supaya memakai versi terbaru. Tidak wajib sebelum rekap: tablet versi lama tidak menerima rekap dan tetap jalan dengan data miliknya sendiri sampai aplikasinya dibuka ulang.
3. Muat ulang Google Sheet. Menu **WISMIR → Tutup buku: cek dulu** menampilkan rencana (berapa baris jadi berapa) tanpa mengubah apa pun.
4. Kalau angkanya masuk akal: **Tutup buku: jalankan untuk bulan lalu**, jawab Ya. Pertama kali, semua bulan lama sampai bulan lalu ikut direkap sekaligus.
5. **Tutup buku: aktifkan jadwal**: setelah itu tiap tanggal 5 jam 02.00 WIB bulan sebelumnya ditutup otomatis (jeda supaya retur dan koreksi akhir bulan masuk dulu). Google minta izin sekali: Izinkan.

**Catatan**
- Karena bulan lalu baru direkap tanggal 5, "Top products 7 hari terakhir" di Overview untuk tanggal 28–30 bulan lalu bisa kosong pada tanggal 1–5 (rekap bulan itu bertanggal awal bulan). Angka bulanan, laporan, dan stok tidak terpengaruh.
- Membatalkan struk lama (bulan yang sudah ditutup) tetap menandai struknya batal, tetapi stoknya tidak dikembalikan.
- Kalau ada yang tidak beres: data lengkap ada di POS Stok Arsip dan POS Stok Cadangan; kabari saya sebelum mengubah apa pun di Sheet.

## 43. Dashboard dibuka lebih cepat (perlu Code.gs DASHBOARD versi 25)

- Dashboard menyimpan data stok di perangkat. Setelah pembukaan pertama, pembukaan dan muat ulang berikutnya hanya mengambil baris stok yang **baru atau berubah** dari Sheet, bukan seluruh tab.
- Supaya angka pasti cocok: sekali sehari dashboard mengambil semua data stok lagi, dan otomatis juga setelah **Tutup buku** atau **Mulai baru**.
- Tab lain (keuangan, shift, absen, audit, dan lain-lain) tetap dimuat penuh seperti biasa.
- Kalau Code.gs belum diupdate ke versi 25, dashboard tetap jalan seperti dulu (muat penuh) dan menampilkan "Update Code.gs".

## 44. Konten medsos dan Store di Staff (perlu Code.gs DASHBOARD versi 26)

Tempat menyimpan ide konten Instagram/TikTok: tiap konten punya jenis (Reels, TikTok, Carousel, Photo, Story), tanggal, foto acuan dari katalog wismir.id, prompt Gemini, teks yang mau tampil di foto/video, dan caption.

1. Buka **Marketing → ikon pertama (Content)**. Dropdown di samping tombol **+** memilih minggunya (This week, Next week, All weeks).
2. Tombol **Photos** menyimpan semua foto konten (di iPad/HP terbuka lembar bagikan, di laptop jadi satu file .zip). Ketuk satu foto untuk melihatnya besar dan menyalin gambarnya.
3. Tombol **Prompt** menyalin prompt untuk Gemini **sudah termasuk perintah menulis teks di gambar/video**. Tempel di Gemini bersama foto produk asli. Tombol **Caption** menyalin caption.
4. Butuh tab baru `Konten` di Google Sheet dan kolom baru `toko` di tab `Staff`: pasang **Code.gs terbaru** (versi 27) seperti biasa, tab dan kolomnya dibuat otomatis.

## 45. Notif Telegram "konten minggu ini sudah diupdate" (Code.gs DASHBOARD, tanpa ganti versi)
Tiap Minggu pagi Claude mengisi 7 ide konten untuk Senin sampai Minggu berikutnya ke tab **Konten**. Notif ini hanya memberi tahu lewat Telegram bahwa kontennya sudah ada (tanpa isi idenya).
1. Update Code.gs DASHBOARD seperti biasa (Copy raw file, tempel di Apps Script, Ctrl+S, Deploy → Manage deployments → Edit → New version → Deploy).
2. Muat ulang Google Sheet. Di menu **WISMIR** klik **Notif konten mingguan: aktifkan (Minggu/Senin jam 7)**, lalu **Izinkan** kalau Google minta izin.
3. Bot Telegram harus sudah tersambung (bagian 41).
Cara kerja: tiap hari jam 7 WIB dicek, tapi hanya Minggu (konten minggu depan) atau Senin (kalau Minggu belum terisi) yang mengirim, dan satu minggu hanya satu notif. Hentikan lewat **Notif konten mingguan: hentikan**.

## 46. Dashboard lebih cepat, tahap 2 (perlu Code.gs DASHBOARD versi 27)

- Selain stok, data **shift, absen, dan audit** sekarang juga hanya diambil bagian yang baru atau berubah sejak muat terakhir.
- **Rupiah per produk** (dari struk kasir) hanya dihitung ulang untuk **bulan lalu dan bulan ini**; bulan yang lebih lama dipakai dari simpanan di perangkat. Struk lama tidak lagi dibaca setiap kali dashboard dibuka.
- Muat penuh tetap terjadi sekali sehari dan setelah Tutup buku atau Mulai baru, jadi kalau ada struk bulan lama yang dibatalkan atau diubah, angkanya ikut benar paling lambat keesokan harinya.

## 47. Daftar perangkat dan Start fresh di dashboard (perlu Code.gs DASHBOARD versi 29)

- Di dashboard: **Settings** → kartu **POS tablets & devices**. Isinya daftar perangkat yang sudah terdaftar (dikelompokkan: kotak **Dashboard**, kotak **POS** dengan sub-judul per toko), kapan didaftarkan, kapan terakhir sync, dan tombol **Revoke** (ketuk 2x) untuk tablet yang hilang atau sudah tidak dipakai. Perangkat yang sedang Bos pakai ditandai "This device" dan tidak bisa dicabut dari situ. Perangkat yang dicabut harus memasukkan PIN lagi.
- Nama perangkat bisa diganti dengan ikon pensil (misalnya "iPhone 15"). Nama otomatis hanya jenisnya (iPhone, iPad, tipe Android, Windows PC, Mac) karena browser tidak tahu model persisnya. Perangkat yang sudah terdaftar sebelum versi ini tampil "Unnamed device" sampai diberi nama.
- **Start fresh…** (dulu "Mulai baru" di POS) sekarang hanya ada di dashboard. Hanya satu pilihan: semua toko. Perlu mengetik Access PIN di pop up; PIN dicek juga di server. Semua tab POS disalin dulu ke **Cadangan POS …** lalu dikosongkan, dan ada pesan Telegram. Tombolnya di POS (Owner › Data) sudah dihapus.
- Cara pasang: lihat bagian 1, "Kalau `Code.gs` diperbarui". Sebelum Code.gs versi 29 dipasang, kartu ini hanya menampilkan "Update Code.gs".


## Cadangan harian dan Restore (Code.gs v30)

Sheet **Dashboard-wismir** disalin otomatis tiap malam ke folder Google Drive **Cadangan WISMIR**.

**Mengaktifkan (sekali saja)**
1. Pasang Code.gs v30 (Copy raw file, tempel di Apps Script, Ctrl+S, Deploy, Manage deployments, Edit, New version, Deploy).
2. Muat ulang Google Sheet, pilih menu **WISMIR → Cadangan: aktifkan tiap malam (jam 02.00)**. Google minta izin Drive: pilih **Izinkan**.
3. Cadangan berjalan sekitar jam 02.00 sampai 03.00 WIB. Disimpan 30 salinan harian dan 12 salinan awal bulan. Yang lebih lama masuk Sampah Drive.

**Mencadangkan sekarang**: dashboard, Settings, tab **Back up & Restore**, tombol **Back up now**.

**Restore (mengembalikan data)**
1. Lakukan saat toko tutup, dan tutup dulu semua shift di tablet.
2. Dashboard, Settings, tab **Back up & Restore**, pilih salinan di dropdown, tekan **Restore**, isi PIN.
3. Sistem membuat salinan pengaman "Before restore" lebih dulu. Kalau salah pilih, restore salinan itu untuk membatalkan.
4. Dashboard dan tablet memuat ulang sendiri dan menampilkan "Data diperbarui dari pusat". Transaksi yang belum terkirim dari tablet sebelum restore tidak dikirim lagi. Shift yang masih terbuka dikirim ulang lengkap.

## 48. Rekap penjualan harian ke Telegram (perlu Code.gs DASHBOARD versi 31)
Tiap hari Telegram menerima rekap hari itu: omset dan jumlah struk per toko, stok (gerakan stok hari itu, masuk dan keluar dijumlahkan; penjualan tidak ikut), total, banding kemarin, 3 produk terlaris, shift yang belum ditutup, dan staff yang libur (aktif tapi tidak absen hari itu).
1. Buka Code.gs terbaru dari GitHub, **Copy raw file**, tempel di Apps Script, **Ctrl+S**, lalu **Deploy → Manage deployments → Edit → New version → Deploy**.
2. Buka dashboard, **Settings → tab Data**. Di kartu **Daily sales recap (Telegram)** pilih jam kirim (atau **Off**). Jadwal langsung dibuat. Tombol **Send today's recap now** mengirim contoh saat itu juga.
3. Bot Telegram harus sudah tersambung (bagian 41). Google bisa terlambat sampai 1 jam dari jam yang dipilih.
Lewat Sheet juga bisa: menu **WISMIR → Rekap penjualan harian** (kirim sekarang, aktifkan, hentikan).
Catatan: yang tampil hanya toko yang hari itu punya penjualan atau pergerakan stok. Staff yang hadir sekarang terkirim ke Sheet begitu shift dibuka, jadi "Staff libur" benar walau shift belum ditutup. Tablet harus sudah memuat versi terbaru (buka ulang aplikasi POS sekali).

## 49. Pembayaran diatur dari dashboard (Settings › Payment, perlu Code.gs DASHBOARD versi 32)

Setelan metode pembayaran tidak lagi per tablet: semuanya diatur di dashboard, lalu otomatis dikirim ke tablet tiap toko lewat sync biasa.

1. Buka **Settings** → ikon kartu (**Payment**). Ada kartu untuk tiap jenis:
   - **Cash**: tidak ada yang perlu diisi.
   - **Transfer**: isi bank, nomor rekening, nama rekening, lalu **Add bank account**. Bisa banyak rekening.
   - **EDC**: isi nama EDC (misalnya "EDC BCA Toko A"), lalu **Add EDC**. Bisa banyak.
   - **QRIS**: ketuk **Scan with camera**, atau **Upload photo** (foto stiker QRIS), atau buka "Or type / paste the QRIS text". Setelah terbaca tampil nama merchant. Beri nama (misalnya nama toko) lalu **Save this QRIS**. Bisa banyak QRIS.
   - **Jenis tambahan** (misalnya Shopee): ketik namanya di kotak bawah, ketuk **Add**.
2. Di bagian **Payment per store**, ketuk jenis yang aktif di tiap toko. Kalau Transfer aktif, pilih rekening yang tampil di toko itu. Kalau EDC aktif, pilih EDC-nya. Kalau QRIS aktif, pilih QRIS toko itu (toko A dan B boleh beda).
3. Di kasir: **Transfer** menampilkan nomor rekening toko itu dan tombol **Sudah bayar** (baru setelah itu transaksi selesai). **EDC** menanyakan mesin yang dipakai kalau tokonya punya lebih dari satu. **QRIS** menampilkan QR sesuai total dari QRIS toko itu. Jenis tambahan langsung menyelesaikan transaksi.
4. Setelan disimpan di tablet, jadi kasir tidak menunggu internet. Perubahan di dashboard sampai ke tablet pada sync berikutnya (±1 menit). Kalau internet putus, tablet memakai setelan terakhir.
5. Toko yang **belum** diatur di dashboard tetap memakai setelan lama di tablet (Owner → Data). Begitu sebuah toko diatur di dashboard, kotak pilihan di Owner → Data untuk toko itu diganti keterangan "diatur dari dashboard".
6. Rekap shift: total jenis tambahan masuk kolom baru **lain** di tab POS Shift dan tampil di rekap shift tablet dan dashboard.
7. Teks QRIS disimpan di tab **Payment** di Google Sheet (kolom data). Jangan bagikan Sheet-nya ke orang lain.

## 50. Kirim foto antar toko (perlu Code.gs DASHBOARD versi 35)

Untuk bertanya cepat ke toko lain ("ada stok yang ini?") dengan foto. Foto selalu terkirim ke **semua toko**.

1. Di tablet, buka menu **Request**, ketuk tombol hitam **Kirim foto** di kanan atas.
2. Ketuk **Ambil foto** (kamera) atau **Dari galeri**, tulis catatan singkat kalau perlu, lalu **Kirim**. Foto otomatis dikecilkan.
3. Di toko lain (sekitar 3-6 detik kemudian, foto kecil dulu lalu foto tajam menyusul; sebelum Code.gs 35 lebih lambat) foto muncul di bagian **Foto antar toko** dengan tanda merah **Baru**, dan angka di menu Request bertambah. Ketuk foto untuk melihatnya besar.
4. Tombol X merah (ketuk dua kali) menghapus foto untuk semua toko.
5. **Semua foto hilang otomatis tiap malam** (sekitar jam 00.00-01.00 WIB). Fotonya ada di folder Google Drive **"Foto antar toko WISMIR"**; yang dihapus masuk Sampah Drive dan hilang permanen setelah 30 hari. Di Sheet hanya ada catatan dan kode file (tab **POS Foto**), bukan fotonya.
6. Pertama kali foto dikirim, Google mungkin meminta izin Drive dan jadwal hapus otomatis dibuat sendiri. Kalau Code.gs belum versi 33 atau lebih, foto menunggu di tablet dan terkirim setelah Code.gs diperbarui.
