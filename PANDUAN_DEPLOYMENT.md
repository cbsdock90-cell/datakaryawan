# Panduan Deployment & Penggunaan Aplikasi Data Karyawan

Aplikasi ini terhubung langsung ke Google Spreadsheet dan Google Drive sesuai konfigurasi berikut:

- **Spreadsheet ID**: `1ssqc4Rn9tk4cDQgXIeASfvWRcKRozGpxugAgrGgbRA4`
- **Sheet Data Karyawan**: `DTKARY` (Kolom `A` s/d `L`, tanpa mengganggu kolom `M`/`N` yang sudah ada)
- **Sheet Master Status**: `status`
- **Sheet Master Bagian**: `bagian`
- **Sheet Data Perusahaan**: `DTPerusahaan` (16 baris struktur identitas, kantor pusat, kantor cabang & tema aplikasi)
- **Folder Drive Foto ID**: `1wNF3RcgfSu_vasVIJxNEOTcYCFg4AUHx`
- **Folder Drive Dokumen ID**: `1_Ein5YfdEq1s2h3a49vLacuO8PBPhvDD`

---

## Cara 1: Membuka `index.html` Langsung di Browser / Web Hosting (Direkomendasikan)

1. **Buka Langsung `index.html`**:
   Klik dua kali file `index.html` di komputer Anda (atau upload ke hosting/server lokal). Seluruh data karyawan dari `DTKARY`, `status`, `bagian`, dan `DTPerusahaan` **langsung tampil otomatis** secara *real-time*.
2. **Pasang Backend `Code.gs` (Untuk Input, Edit, Hapus & Upload Foto/Dokumen ke Drive)**:
   - Buka Google Spreadsheet Anda (`1ssqc4Rn9tk4cDQgXIeASfvWRcKRozGpxugAgrGgbRA4`), lalu klik menu **Extensions (Ekstensi) > Apps Script**.
   - Salin seluruh isi file `Code.gs` ke dalam file `Code.gs` di editor Apps Script, lalu simpan (`Ctrl + S`).
   - Klik tombol **Deploy > New deployment**.
   - Pilih tipe **Web app**:
     - **Execute as**: `Me` (Akun Google Anda)
     - **Who has access**: `Anyone` (Siapa saja)
   - Klik **Deploy**, berikan izin akses Spreadsheet & Google Drive, lalu salin **Web app URL** (`https://script.google.com/macros/s/.../exec`).
3. **Hubungkan URL di Aplikasi**:
   - Pada halaman `index.html`, klik tombol **Hubungkan Apps Script** (atau ikon database/cloud di pojok kanan atas).
   - Tempel **Web app URL** (`.../exec`), klik **Uji Koneksi**, lalu klik **Simpan & Sinkronkan**.
   -*(Tips: Anda juga dapat mengisi konstanta `DEFAULT_GAS_WEB_APP_URL` di dalam `index.html` agar setiap perangkat yang membuka `index.html` langsung terhubung otomatis tanpa menempel URL lagi).*

---

## Cara 2: Menjalankan Langsung sebagai Google Apps Script Web App

1. Di editor **Apps Script**, salin isi `Code.gs` ke file `Code.gs`.
2. Klik tanda **`+` > HTML**, beri nama `index` (sehingga menjadi `index.html`), lalu tempel seluruh isi file `index.html`.
3. Klik **Deploy > New deployment > Web app** dan buka URL `/exec` yang dihasilkan. Seluruh fitur baca, tulis, edit, hapus, dan unggah Drive langsung berjalan otomatis melalui `google.script.run`.
