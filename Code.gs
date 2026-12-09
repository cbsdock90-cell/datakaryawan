/**
 * ============================================================================
 * SISTEM INFORMASI MANAJEMEN DATA KARYAWAN - GOOGLE APPS SCRIPT BACKEND
 * ============================================================================
 * Spreadsheet ID        : 1ssqc4Rn9tk4cDQgXIeASfvWRcKRozGpxugAgrGgbRA4
 * Sheet Data Karyawan   : DTKARY
 * Sheet Master Status   : status
 * Sheet Master Bagian   : bagian
 * Sheet Data Perusahaan : DTPerusahaan
 * Folder Drive Foto     : 1wNF3RcgfSu_vasVIJxNEOTcYCFg4AUHx
 * Folder Drive Dokumen  : 1_Ein5YfdEq1s2h3a49vLacuO8PBPhvDD
 * ============================================================================
 */

const CONFIG = {
  SPREADSHEET_ID: '1ssqc4Rn9tk4cDQgXIeASfvWRcKRozGpxugAgrGgbRA4',
  FOLDER_FOTO_ID: '1wNF3RcgfSu_vasVIJxNEOTcYCFg4AUHx',
  FOLDER_DOKUMEN_ID: '1_Ein5YfdEq1s2h3a49vLacuO8PBPhvDD',
  SHEETS: {
    KARYAWAN: 'DTKARY',
    STATUS: 'status',
    BAGIAN: 'bagian',
    PERUSAHAAN: 'DTPerusahaan',
    DOKUMEN: 'DTDokumen'
  }
};

/**
 * Entry Point HTTP GET:
 * - Tanpa parameter ?api=1 : Menampilkan halaman Web App (index.html / Index.html)
 * - Dengan ?api=1          : Mengembalikan JSON / JSONP untuk mode standalone index.html
 */
function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  if (params.api === '1' || params.action) {
    const action = params.action || 'getInitialData';
    let result;
    try {
      if (action === 'ping') {
        result = {
          status: 'success',
          message: 'Koneksi Google Apps Script aktif',
          spreadsheetId: CONFIG.SPREADSHEET_ID,
          timestamp: new Date().toISOString()
        };
      } else if (action === 'getInitialData') {
        result = getInitialAppData();
      } else {
        result = { status: 'error', message: 'Action GET tidak dikenali: ' + action };
      }
    } catch (err) {
      result = { status: 'error', message: err && err.message ? err.message : String(err) };
    }

    const jsonText = JSON.stringify(result);
    const callback = params.callback;
    if (callback && /^[a-zA-Z0-9_$.]+$/.test(callback)) {
      return ContentService
        .createTextOutput(callback + '(' + jsonText + ');')
        .setMimeType(ContentService.MimeType.JAVASCRIPT);
    }
    return ContentService
      .createTextOutput(jsonText)
      .setMimeType(ContentService.MimeType.JSON);
  }

  let htmlOutput;
  try {
    htmlOutput = HtmlService.createHtmlOutputFromFile('index');
  } catch (e1) {
    htmlOutput = HtmlService.createHtmlOutputFromFile('Index');
  }

  return htmlOutput
    .setTitle('Sistem Manajemen Data Karyawan')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/**
 * Entry Point HTTP POST:
 * Melayani request CRUD & Upload Drive dari index.html standalone (tanpa preflight CORS jika Content-Type: text/plain)
 */
function doPost(e) {
  let result;
  try {
    const rawBody = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(rawBody);
    const action = body.action || '';

    switch (action) {
      case 'ping':
        result = {
          status: 'success',
          message: 'Koneksi Google Apps Script berhasil terhubung!',
          spreadsheetId: CONFIG.SPREADSHEET_ID
        };
        break;
      case 'getInitialData':
        result = getInitialAppData();
        break;
      case 'saveKaryawan':
        result = saveKaryawan(body.payload || {});
        break;
      case 'deleteKaryawan':
        result = deleteKaryawan(body.nik || (body.payload && body.payload.nik));
        break;
      case 'savePerusahaan':
        result = savePerusahaan(body.payload || {});
        break;
      case 'uploadFile':
        result = uploadFileToDrive(
          body.fileBase64 || '',
          body.fileName || ('file_' + Date.now()),
          body.mimeType || 'application/octet-stream',
          body.folderType || 'foto'
        );
        break;
      case 'addMasterOption':
        result = addMasterOption(body.type, body.value);
        break;
      default:
        result = { status: 'error', message: 'Action POST tidak dikenali: ' + action };
    }
  } catch (err) {
    result = { status: 'error', message: err && err.message ? err.message : String(err) };
  }

  return ContentService
    .createTextOutput(JSON.stringify(result))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Buka Spreadsheet berdasarkan SPREADSHEET_ID
 */
function getSpreadsheet_() {
  return SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
}

/**
 * Ambil sheet dengan pencocokan nama case-insensitive sebagai fallback aman
 */
function getSheetSafe_(ss, sheetName) {
  let sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    const target = String(sheetName || '').trim().toLowerCase();
    sheet = ss.getSheets().find(function (s) {
      return s.getName().trim().toLowerCase() === target;
    }) || null;
  }
  return sheet;
}

/**
 * Pastikan sheet utama tersedia tanpa mengubah struktur sheet yang sudah ada
 */
function initDatabase() {
  const ss = getSpreadsheet_();

  // 1. Sheet DTKARY (Kolom A - L)
  let sheetKary = getSheetSafe_(ss, CONFIG.SHEETS.KARYAWAN);
  if (!sheetKary) {
    sheetKary = ss.insertSheet(CONFIG.SHEETS.KARYAWAN);
    const headers = [
      'NIK', 'NAMA KARYAWAN', 'ALAMAT', 'STATUS', 'BAGIAN',
      'NO KTP', 'NO TELP', 'EMAIL', 'TANGGAL MASUK',
      'TEMPAT LAHIR', 'TANGGAL LAHIR', 'FOTO'
    ];
    sheetKary.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheetKary.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#0f172a')
      .setFontColor('#ffffff');
    sheetKary.setFrozenRows(1);
  }

  // 2. Sheet status
  let sheetStatus = getSheetSafe_(ss, CONFIG.SHEETS.STATUS);
  if (!sheetStatus) {
    sheetStatus = ss.insertSheet(CONFIG.SHEETS.STATUS);
    const defaultStatus = [['STATUS'], ['BULANAN'], ['HARIAN'], ['BORONGAN'], ['KONTRAK'], ['PERCOBAAN']];
    sheetStatus.getRange(1, 1, defaultStatus.length, 1).setValues(defaultStatus);
    sheetStatus.getRange(1, 1).setFontWeight('bold');
    sheetStatus.setFrozenRows(1);
  }

  // 3. Sheet bagian
  let sheetBagian = getSheetSafe_(ss, CONFIG.SHEETS.BAGIAN);
  if (!sheetBagian) {
    sheetBagian = ss.insertSheet(CONFIG.SHEETS.BAGIAN);
    const defaultBagian = [['BAGIAN'], ['LAS'], ['HELPER'], ['MANDOR'], ['STELL']];
    sheetBagian.getRange(1, 1, defaultBagian.length, 1).setValues(defaultBagian);
    sheetBagian.getRange(1, 1).setFontWeight('bold');
    sheetBagian.setFrozenRows(1);
  }

  // 4. Sheet DTPerusahaan (16 Baris Struktur Kolom A & Kolom B)
  let sheetPerusahaan = getSheetSafe_(ss, CONFIG.SHEETS.PERUSAHAAN);
  if (!sheetPerusahaan) {
    sheetPerusahaan = ss.insertSheet(CONFIG.SHEETS.PERUSAHAAN);
    const defaultPerusahaan = [
      ['Nama Perusahaan', ''],
      ['Bidang Usaha', ''],
      ['Slogan Usaha', ''],
      ['Logo', ''],
      ['Kop Surat', ''],
      ['Nama Direktur 1', ''],
      ['Nama Direktur 2', ''],
      ['Kantor Pusat', ''],
      ['Alamat 1', ''],
      ['Foto', ''],
      ['Map', ''],
      ['Kantor Cabang', ''],
      ['Alamat 2', ''],
      ['Foto', ''],
      ['Map', ''],
      ['Tema Aplikasi', 'dark|ocean']
    ];
    sheetPerusahaan.getRange(1, 1, defaultPerusahaan.length, 2).setValues(defaultPerusahaan);
    sheetPerusahaan.getRange(1, 1, defaultPerusahaan.length, 1).setFontWeight('bold');
  }

  return { status: 'success', message: 'Database siap digunakan.' };
}

/**
 * Format nilai tanggal ke YYYY-MM-DD
 */
function formatDateISO_(val, displayVal) {
  if (val instanceof Date && !isNaN(val.getTime())) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + d;
  }
  const raw = String(displayVal || val || '').trim();
  if (!raw) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  // Tangani format DD/MM/YYYY atau DD-MM-YYYY
  const mIndo = raw.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
  if (mIndo) {
    return mIndo[3] + '-' + mIndo[2].padStart(2, '0') + '-' + mIndo[1].padStart(2, '0');
  }
  return raw;
}

/**
 * Generator NIK Otomatis:
 * Terdiri dari 8 karakter BERBEDA kombinasi Huruf dan Angka secara acak
 */
function generateUniqueNik_(existingNiksMap) {
  const letters = 'abcdefghijklmnopqrstuvwxyz';
  const digits = '0123456789';
  const allChars = letters + digits;

  for (let attempt = 0; attempt < 500; attempt++) {
    const chosen = [];
    const used = {};

    // Pastikan minimal ada 3 huruf berbeda dan 3 angka berbeda
    while (chosen.length < 3) {
      const ch = letters.charAt(Math.floor(Math.random() * letters.length));
      if (!used[ch]) {
        used[ch] = true;
        chosen.push(ch);
      }
    }
    while (chosen.length < 6) {
      const d = digits.charAt(Math.floor(Math.random() * digits.length));
      if (!used[d]) {
        used[d] = true;
        chosen.push(d);
      }
    }
    while (chosen.length < 8) {
      const c = allChars.charAt(Math.floor(Math.random() * allChars.length));
      if (!used[c]) {
        used[c] = true;
        chosen.push(c);
      }
    }

    // Fisher-Yates shuffle
    for (let i = chosen.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const temp = chosen[i];
      chosen[i] = chosen[j];
      chosen[j] = temp;
    }

    const candidate = chosen.join('');
    if (!existingNiksMap || !existingNiksMap[candidate.toLowerCase()]) {
      return candidate;
    }
  }
  return Utilities.getUuid().replace(/-/g, '').slice(0, 8);
}

/**
 * Baca dokumen lampiran per NIK dari sheet DTDokumen (jika sheet tersedia)
 */
function readDokumenMap_(ss) {
  const map = {};
  const sheetDoc = getSheetSafe_(ss, CONFIG.SHEETS.DOKUMEN);
  if (!sheetDoc || sheetDoc.getLastRow() < 2) return map;

  const rows = sheetDoc.getRange(2, 1, sheetDoc.getLastRow() - 1, Math.min(sheetDoc.getLastColumn(), 6)).getDisplayValues();
  for (let i = 0; i < rows.length; i++) {
    const nik = String(rows[i][0] || '').trim();
    const namaDoc = String(rows[i][1] || '').trim();
    const urlDoc = String(rows[i][2] || '').trim();
    const fileId = String(rows[i][3] || '').trim();
    const updatedAt = String(rows[i][4] || '').trim();
    if (!nik || !urlDoc) continue;
    const key = nik.toLowerCase();
    if (!map[key]) map[key] = [];
    map[key].push({
      name: namaDoc || 'Dokumen Karyawan',
      url: urlDoc,
      fileId: fileId,
      updatedAt: updatedAt
    });
  }
  return map;
}

/**
 * Simpan daftar dokumen lampiran untuk 1 NIK ke sheet DTDokumen (tanpa menyentuh kolom DTKARY)
 */
function syncDokumenForNik_(ss, nik, dokumenList) {
  if (!Array.isArray(dokumenList)) return;

  let sheetDoc = getSheetSafe_(ss, CONFIG.SHEETS.DOKUMEN);
  if (!sheetDoc) {
    if (dokumenList.length === 0) return;
    sheetDoc = ss.insertSheet(CONFIG.SHEETS.DOKUMEN);
    const hdr = ['NIK', 'NAMA DOKUMEN', 'URL DRIVE', 'FILE ID', 'TANGGAL UPLOAD'];
    sheetDoc.getRange(1, 1, 1, hdr.length).setValues([hdr]);
    sheetDoc.getRange(1, 1, 1, hdr.length).setFontWeight('bold').setBackground('#0f172a').setFontColor('#ffffff');
    sheetDoc.setFrozenRows(1);
  }

  const lastRow = sheetDoc.getLastRow();
  if (lastRow >= 2) {
    const existing = sheetDoc.getRange(2, 1, lastRow - 1, 1).getDisplayValues();
    for (let i = existing.length - 1; i >= 0; i--) {
      if (String(existing[i][0] || '').trim().toLowerCase() === String(nik).trim().toLowerCase()) {
        sheetDoc.deleteRow(i + 2);
      }
    }
  }

  const cleanDocs = dokumenList.filter(function (d) {
    return d && String(d.url || '').trim() !== '';
  });

  if (cleanDocs.length > 0) {
    const nowStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyy-MM-dd HH:mm');
    const newRows = cleanDocs.map(function (d) {
      return [
        String(nik).trim(),
        String(d.name || 'Dokumen').trim(),
        String(d.url || '').trim(),
        String(d.fileId || '').trim(),
        String(d.updatedAt || nowStr)
      ];
    });
    const startRow = sheetDoc.getLastRow() + 1;
    sheetDoc.getRange(startRow, 1, newRows.length, 5).setValues(newRows);
  }
}

/**
 * Baca Sheet DTPerusahaan secara kontekstual (membedakan Foto/Map Kantor Pusat & Kantor Cabang)
 */
function readPerusahaan_(ss) {
  const result = {
    namaPerusahaan: '',
    bidangUsaha: '',
    sloganUsaha: '',
    logo: '',
    kopSurat: '',
    namaDirektur1: '',
    namaDirektur2: '',
    kantorPusat: '',
    alamat1: '',
    fotoPusat: '',
    mapPusat: '',
    kantorCabang: '',
    alamat2: '',
    fotoCabang: '',
    mapCabang: '',
    temaAplikasi: ''
  };

  const sheet = getSheetSafe_(ss, CONFIG.SHEETS.PERUSAHAAN);
  if (!sheet || sheet.getLastRow() < 1) return result;

  const lastRow = sheet.getLastRow();
  const lastCol = Math.max(sheet.getLastColumn(), 2);
  const rows = sheet.getRange(1, 1, lastRow, Math.min(lastCol, 3)).getDisplayValues();

  let section = 'pusat';
  for (let i = 0; i < rows.length; i++) {
    const rawKey = String(rows[i][0] || '').trim();
    const val = String(rows[i][1] !== undefined ? rows[i][1] : '').trim();
    if (!rawKey) continue;

    const norm = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');

    if (norm === 'namaperusahaan' || norm === 'namaperushaaan') {
      result.namaPerusahaan = val;
    } else if (norm === 'bidangusaha') {
      result.bidangUsaha = val;
    } else if (norm === 'sloganusaha') {
      result.sloganUsaha = val;
    } else if (norm === 'logo') {
      result.logo = val;
    } else if (norm === 'kopsurat') {
      result.kopSurat = val;
    } else if (norm === 'namadirektur1') {
      result.namaDirektur1 = val;
    } else if (norm === 'namadirektur2') {
      result.namaDirektur2 = val;
    } else if (norm === 'kantorpusat') {
      section = 'pusat';
      result.kantorPusat = val;
    } else if (norm === 'alamat1') {
      section = 'pusat';
      result.alamat1 = val;
    } else if (norm === 'kantorcabang') {
      section = 'cabang';
      result.kantorCabang = val;
    } else if (norm === 'alamat2') {
      section = 'cabang';
      result.alamat2 = val;
    } else if (norm === 'foto' || norm === 'fhoto') {
      if (section === 'cabang') {
        result.fotoCabang = val;
      } else {
        result.fotoPusat = val;
      }
    } else if (norm === 'map' || norm === 'mab') {
      if (section === 'cabang') {
        result.mapCabang = val;
      } else {
        result.mapPusat = val;
      }
    } else if (norm === 'temaaplikasi') {
      result.temaAplikasi = val;
    }
  }

  return result;
}

/**
 * Ambil seluruh data awal dalam 1 request cepat (DTKARY, status, bagian, DTPerusahaan, DTDokumen)
 */
function getInitialAppData() {
  try {
    initDatabase();
    const ss = getSpreadsheet_();
    const docMap = readDokumenMap_(ss);

    // 1. Baca DTKARY
    const sheetKary = getSheetSafe_(ss, CONFIG.SHEETS.KARYAWAN);
    const karyawan = [];
    const existingNiks = {};

    if (sheetKary && sheetKary.getLastRow() > 1) {
      const numRows = sheetKary.getLastRow() - 1;
      const numCols = Math.max(sheetKary.getLastColumn(), 13);
      const rawVals = sheetKary.getRange(2, 1, numRows, Math.min(numCols, 14)).getValues();
      const dispVals = sheetKary.getRange(2, 1, numRows, Math.min(numCols, 14)).getDisplayValues();

      for (let i = 0; i < rawVals.length; i++) {
        const r = rawVals[i];
        const d = dispVals[i];
        const nik = String(d[0] || '').trim();
        const nama = String(d[1] || '').trim();
        if (!nik && !nama) continue;

        if (nik) existingNiks[nik.toLowerCase()] = true;

        karyawan.push({
          rowNumber: i + 2,
          nik: nik,
          nama: nama,
          alamat: String(d[2] || '').trim(),
          status: String(d[3] || '').trim(),
          bagian: String(d[4] || '').trim(),
          noKtp: String(d[5] || '').trim().replace(/^'/, ''),
          noTelp: String(d[6] || '').trim().replace(/^'/, ''),
          email: String(d[7] || '').trim(),
          tglMasuk: formatDateISO_(r[8], d[8]),
          tempatLahir: String(d[9] || '').trim(),
          tglLahir: formatDateISO_(r[10], d[10]),
          foto: String(d[11] || '').trim(),
          qrCode: String(d[12] || '').trim(),
          dokumen: nik && docMap[nik.toLowerCase()] ? docMap[nik.toLowerCase()] : []
        });
      }
    }

    // 2. Baca Sheet status
    const sheetStatus = getSheetSafe_(ss, CONFIG.SHEETS.STATUS);
    const statusList = [];
    if (sheetStatus && sheetStatus.getLastRow() >= 1) {
      const sVals = sheetStatus.getRange(1, 1, sheetStatus.getLastRow(), 1).getDisplayValues();
      for (let i = 0; i < sVals.length; i++) {
        const val = String(sVals[i][0] || '').trim();
        if (!val) continue;
        if (i === 0 && val.toUpperCase() === 'STATUS') continue;
        if (statusList.indexOf(val) === -1) statusList.push(val);
      }
    }

    // 3. Baca Sheet bagian
    const sheetBagian = getSheetSafe_(ss, CONFIG.SHEETS.BAGIAN);
    const bagianList = [];
    if (sheetBagian && sheetBagian.getLastRow() >= 1) {
      const bVals = sheetBagian.getRange(1, 1, sheetBagian.getLastRow(), 1).getDisplayValues();
      for (let i = 0; i < bVals.length; i++) {
        const val = String(bVals[i][0] || '').trim();
        if (!val) continue;
        if (i === 0 && val.toUpperCase() === 'BAGIAN') continue;
        if (bagianList.indexOf(val) === -1) bagianList.push(val);
      }
    }

    // 4. Baca Sheet DTPerusahaan
    const perusahaan = readPerusahaan_(ss);

    return {
      status: 'success',
      data: {
        karyawan: karyawan,
        statusList: statusList,
        bagianList: bagianList,
        perusahaan: perusahaan,
        nextNik: generateUniqueNik_(existingNiks)
      }
    };
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal memuat data Spreadsheet: ' + (err && err.message ? err.message : String(err))
    };
  }
}

/**
 * Tambah / Edit Data Karyawan pada Sheet DTKARY (Kolom A s/d L)
 * Menjaga penuh kolom M & N yang sudah ada di Spreadsheet tanpa menimpanya
 */
function saveKaryawan(payload) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const ss = getSpreadsheet_();
    let sheet = getSheetSafe_(ss, CONFIG.SHEETS.KARYAWAN);
    if (!sheet) {
      initDatabase();
      sheet = getSheetSafe_(ss, CONFIG.SHEETS.KARYAWAN);
    }

    const lastRow = sheet.getLastRow();
    const existingNiks = {};
    let targetRow = -1;
    let lastFilledRowAtoL = 1;

    const lookupNik = String(payload.originalNik || payload.nik || '').trim().toLowerCase();

    if (lastRow > 1) {
      const colAB = sheet.getRange(2, 1, lastRow - 1, 2).getDisplayValues();
      for (let i = 0; i < colAB.length; i++) {
        const rowNik = String(colAB[i][0] || '').trim();
        const rowNama = String(colAB[i][1] || '').trim();
        if (rowNik || rowNama) {
          lastFilledRowAtoL = i + 2;
        }
        if (rowNik) {
          existingNiks[rowNik.toLowerCase()] = i + 2;
          if (lookupNik && rowNik.toLowerCase() === lookupNik) {
            targetRow = i + 2;
          }
        }
      }
    }

    let finalNik = String(payload.nik || '').trim();
    if (!finalNik) {
      finalNik = generateUniqueNik_(existingNiks);
    } else if (targetRow === -1 && existingNiks[finalNik.toLowerCase()]) {
      // Jika mode tambah baru namun NIK kebetulan bentrok, buatkan NIK unik baru
      if (payload.isEdit) {
        targetRow = existingNiks[finalNik.toLowerCase()];
      } else {
        finalNik = generateUniqueNik_(existingNiks);
      }
    }

    const cleanKtp = String(payload.noKtp || '').replace(/[^\d]/g, '');
    const cleanTelp = String(payload.noTelp || '').replace(/[^\d+\-\s]/g, '').trim();

    const rowValues = [
      finalNik,
      String(payload.nama || '').trim(),
      String(payload.alamat || '').trim(),
      String(payload.status || '').trim(),
      String(payload.bagian || '').trim(),
      cleanKtp,
      cleanTelp,
      String(payload.email || '').trim(),
      String(payload.tglMasuk || '').trim(),
      String(payload.tempatLahir || '').trim(),
      String(payload.tglLahir || '').trim(),
      String(payload.foto || '').trim()
    ];

    const writeRow = targetRow > 0 ? targetRow : (lastFilledRowAtoL + 1);

    // Format kolom F (NO KTP 16 digit) & G (NO TELP) sebagai plain text '@' agar digit ke-16 & angka 0 depan tidak hilang/dibulatkan
    sheet.getRange(writeRow, 6, 1, 2).setNumberFormat('@');
    sheet.getRange(writeRow, 1, 1, 12).setValues([rowValues]);

    // Sinkronkan dokumen karyawan ke sheet DTDokumen (jika dikirim)
    if (Array.isArray(payload.dokumen)) {
      syncDokumenForNik_(ss, finalNik, payload.dokumen);
    }

    return {
      status: 'success',
      message: targetRow > 0
        ? 'Data karyawan ' + rowValues[1] + ' (' + finalNik + ') berhasil diperbarui!'
        : 'Karyawan baru ' + rowValues[1] + ' (' + finalNik + ') berhasil ditambahkan!',
      nik: finalNik,
      isUpdate: targetRow > 0
    };
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal menyimpan data karyawan: ' + (err && err.message ? err.message : String(err))
    };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * Hapus Data Karyawan berdasarkan NIK dari Sheet DTKARY
 */
function deleteKaryawan(nik) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const targetNik = String(nik || '').trim().toLowerCase();
    if (!targetNik) {
      return { status: 'error', message: 'NIK karyawan tidak valid.' };
    }

    const ss = getSpreadsheet_();
    const sheet = getSheetSafe_(ss, CONFIG.SHEETS.KARYAWAN);
    if (!sheet || sheet.getLastRow() < 2) {
      return { status: 'error', message: 'Sheet DTKARY kosong atau tidak ditemukan.' };
    }

    const colA = sheet.getRange(2, 1, sheet.getLastRow() - 1, 2).getDisplayValues();
    for (let i = 0; i < colA.length; i++) {
      if (String(colA[i][0] || '').trim().toLowerCase() === targetNik) {
        const namaKary = colA[i][1] || nik;
        sheet.deleteRow(i + 2);
        syncDokumenForNik_(ss, targetNik, []);
        return {
          status: 'success',
          message: 'Data karyawan ' + namaKary + ' (' + nik + ') berhasil dihapus.'
        };
      }
    }

    return { status: 'error', message: 'Data karyawan dengan NIK ' + nik + ' tidak ditemukan.' };
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal menghapus data karyawan: ' + (err && err.message ? err.message : String(err))
    };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * Simpan Data Perusahaan & Tema Aplikasi ke Sheet DTPerusahaan (Kolom B)
 */
function savePerusahaan(payload) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const ss = getSpreadsheet_();
    let sheet = getSheetSafe_(ss, CONFIG.SHEETS.PERUSAHAAN);
    if (!sheet) {
      initDatabase();
      sheet = getSheetSafe_(ss, CONFIG.SHEETS.PERUSAHAAN);
    }

    const lastRow = sheet.getLastRow();
    if (lastRow < 1) {
      const rows16 = [
        ['Nama Perusahaan', payload.namaPerusahaan || ''],
        ['Bidang Usaha', payload.bidangUsaha || ''],
        ['Slogan Usaha', payload.sloganUsaha || ''],
        ['Logo', payload.logo || ''],
        ['Kop Surat', payload.kopSurat || ''],
        ['Nama Direktur 1', payload.namaDirektur1 || ''],
        ['Nama Direktur 2', payload.namaDirektur2 || ''],
        ['Kantor Pusat', payload.kantorPusat || ''],
        ['Alamat 1', payload.alamat1 || ''],
        ['Foto', payload.fotoPusat || ''],
        ['Map', payload.mapPusat || ''],
        ['Kantor Cabang', payload.kantorCabang || ''],
        ['Alamat 2', payload.alamat2 || ''],
        ['Foto', payload.fotoCabang || ''],
        ['Map', payload.mapCabang || ''],
        ['Tema Aplikasi', payload.temaAplikasi || 'dark|ocean']
      ];
      sheet.getRange(1, 1, rows16.length, 2).setValues(rows16);
      return { status: 'success', message: 'Data Perusahaan berhasil disimpan!' };
    }

    const existing = sheet.getRange(1, 1, lastRow, 2).getDisplayValues();
    let section = 'pusat';
    const matched = {};

    for (let i = 0; i < existing.length; i++) {
      const rawKey = String(existing[i][0] || '').trim();
      if (!rawKey) continue;
      const norm = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');
      let fieldKey = null;

      if (norm === 'namaperusahaan' || norm === 'namaperushaaan') fieldKey = 'namaPerusahaan';
      else if (norm === 'bidangusaha') fieldKey = 'bidangUsaha';
      else if (norm === 'sloganusaha') fieldKey = 'sloganUsaha';
      else if (norm === 'logo') fieldKey = 'logo';
      else if (norm === 'kopsurat') fieldKey = 'kopSurat';
      else if (norm === 'namadirektur1') fieldKey = 'namaDirektur1';
      else if (norm === 'namadirektur2') fieldKey = 'namaDirektur2';
      else if (norm === 'kantorpusat') { section = 'pusat'; fieldKey = 'kantorPusat'; }
      else if (norm === 'alamat1') { section = 'pusat'; fieldKey = 'alamat1'; }
      else if (norm === 'kantorcabang') { section = 'cabang'; fieldKey = 'kantorCabang'; }
      else if (norm === 'alamat2') { section = 'cabang'; fieldKey = 'alamat2'; }
      else if (norm === 'foto' || norm === 'fhoto') {
        fieldKey = (section === 'cabang') ? 'fotoCabang' : 'fotoPusat';
      } else if (norm === 'map' || norm === 'mab') {
        fieldKey = (section === 'cabang') ? 'mapCabang' : 'mapPusat';
      } else if (norm === 'temaaplikasi') {
        fieldKey = 'temaAplikasi';
      }

      if (fieldKey && payload[fieldKey] !== undefined) {
        existing[i][1] = String(payload[fieldKey]);
        matched[fieldKey] = true;
      }
    }

    sheet.getRange(1, 1, existing.length, 2).setValues(existing);

    // Jika ada baris yang belum ada di sheet DTPerusahaan, tambahkan otomatis di bagian bawah
    const canonicalOrder = [
      { key: 'namaPerusahaan', label: 'Nama Perusahaan' },
      { key: 'bidangUsaha', label: 'Bidang Usaha' },
      { key: 'sloganUsaha', label: 'Slogan Usaha' },
      { key: 'logo', label: 'Logo' },
      { key: 'kopSurat', label: 'Kop Surat' },
      { key: 'namaDirektur1', label: 'Nama Direktur 1' },
      { key: 'namaDirektur2', label: 'Nama Direktur 2' },
      { key: 'kantorPusat', label: 'Kantor Pusat' },
      { key: 'alamat1', label: 'Alamat 1' },
      { key: 'fotoPusat', label: 'Foto' },
      { key: 'mapPusat', label: 'Map' },
      { key: 'kantorCabang', label: 'Kantor Cabang' },
      { key: 'alamat2', label: 'Alamat 2' },
      { key: 'fotoCabang', label: 'Foto' },
      { key: 'mapCabang', label: 'Map' },
      { key: 'temaAplikasi', label: 'Tema Aplikasi' }
    ];

    canonicalOrder.forEach(function (item) {
      if (!matched[item.key] && payload[item.key] !== undefined) {
        sheet.appendRow([item.label, String(payload[item.key])]);
      }
    });

    return {
      status: 'success',
      message: 'Data Perusahaan & Tema berhasil disimpan ke Sheet DTPerusahaan!'
    };
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal menyimpan Data Perusahaan: ' + (err && err.message ? err.message : String(err))
    };
  } finally {
    try { lock.releaseLock(); } catch (e) {}
  }
}

/**
 * Tambah item baru ke Sheet master 'status' atau 'bagian'
 */
function addMasterOption(type, value) {
  try {
    const cleanVal = String(value || '').trim().toUpperCase();
    if (!cleanVal) {
      return { status: 'error', message: 'Nama pilihan tidak boleh kosong.' };
    }
    const ss = getSpreadsheet_();
    const sheetName = type === 'status' ? CONFIG.SHEETS.STATUS : CONFIG.SHEETS.BAGIAN;
    let sheet = getSheetSafe_(ss, sheetName);
    if (!sheet) {
      initDatabase();
      sheet = getSheetSafe_(ss, sheetName);
    }

    const lastRow = sheet.getLastRow();
    if (lastRow >= 1) {
      const vals = sheet.getRange(1, 1, lastRow, 1).getDisplayValues();
      for (let i = 0; i < vals.length; i++) {
        if (String(vals[i][0] || '').trim().toUpperCase() === cleanVal) {
          return { status: 'success', value: cleanVal, message: cleanVal + ' sudah tersedia.' };
        }
      }
    }

    sheet.appendRow([cleanVal]);
    return {
      status: 'success',
      value: cleanVal,
      message: cleanVal + ' berhasil ditambahkan ke Sheet ' + sheetName + '!'
    };
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal menambah master data: ' + (err && err.message ? err.message : String(err))
    };
  }
}

/**
 * Upload Foto atau Dokumen ke Google Drive sesuai Folder ID yang ditentukan:
 * - folderType = 'foto'    -> 1wNF3RcgfSu_vasVIJxNEOTcYCFg4AUHx
 * - folderType = 'dokumen' -> 1_Ein5YfdEq1s2h3a49vLacuO8PBPhvDD
 */
function uploadFileToDrive(fileBase64, fileName, mimeType, folderType) {
  try {
    if (!fileBase64) {
      return { status: 'error', message: 'Data file kosong.' };
    }

    const isDoc = String(folderType || '').toLowerCase() === 'dokumen';
    const targetFolderId = isDoc ? CONFIG.FOLDER_DOKUMEN_ID : CONFIG.FOLDER_FOTO_ID;
    const folder = DriveApp.getFolderById(targetFolderId);

    let cleanBase64 = String(fileBase64);
    let detectedMime = mimeType || 'application/octet-stream';
    if (cleanBase64.indexOf('base64,') !== -1) {
      const parts = cleanBase64.split('base64,');
      const headerMatch = parts[0].match(/data:([^;]+);/);
      if (headerMatch && headerMatch[1]) {
        detectedMime = headerMatch[1];
      }
      cleanBase64 = parts[1];
    }

    const decoded = Utilities.base64Decode(cleanBase64);
    const blob = Utilities.newBlob(decoded, detectedMime, fileName || ('upload_' + Date.now()));
    const file = folder.createFile(blob);

    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (shareErr) {
      // Abaikan jika kebijakan domain Google Workspace membatasi sharing publik otomatis
    }

    const fileId = file.getId();
    const previewUrl = 'https://lh3.googleusercontent.com/d/' + fileId;
    const driveUrl = 'https://drive.google.com/file/d/' + fileId + '/view?usp=drive_link';

    return {
      status: 'success',
      fileId: fileId,
      fileName: file.getName(),
      folderType: isDoc ? 'dokumen' : 'foto',
      url: isDoc ? driveUrl : previewUrl,
      driveUrl: driveUrl,
      previewUrl: previewUrl
    };
  } catch (err) {
    return {
      status: 'error',
      message: 'Gagal mengunggah berkas ke Google Drive: ' + (err && err.message ? err.message : String(err))
    };
  }
}
