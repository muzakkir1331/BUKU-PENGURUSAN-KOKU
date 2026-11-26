/**
 * Google Apps Script Bridge (Pilihan Deployment Awan / Web App)
 * Gunakan skrip ini jika ingin menerbitkan API terus ke Google Workspace
 * supaya guru-guru boleh akses dari mana-mana pelayar tanpa pelayan setempat.
 */
const SPREADSHEET_ID = '1K9Qkq6cc4CYt9Sxvawu8Bc9al59gXN3UH-UHUN6KI0Y';
const DRIVE_FOLDER_ID = '11jW_ADry2VImcwvlCZiY3JXDf-enz2Lm';

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'sheets';
  if (action === 'photos') {
    const folder = DriveApp.getFolderById(DRIVE_FOLDER_ID);
    const files = folder.getFiles();
    const list = [];
    while (files.hasNext()) {
      const f = files.next();
      if (f.getMimeType().indexOf('image/') === 0) {
        list.push({
          id: f.getId(),
          name: f.getName(),
          mimeType: f.getMimeType(),
          url: 'https://drive.google.com/uc?export=view&id=' + f.getId(),
        });
      }
    }
    return ContentService.createTextOutput(JSON.stringify({ ok: true, photos: list }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const data = {};
  ss.getSheets().forEach((sh) => {
    data[sh.getName()] = sh.getDataRange().getDisplayValues();
  });
  return ContentService.createTextOutput(JSON.stringify({ ok: true, sheets: data }))
    .setMimeType(ContentService.MimeType.JSON);
}
