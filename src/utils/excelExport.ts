/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ALBASHA WORLD - Multi-Sheet RTL Excel (.xlsx) Export Helper
 */

import * as XLSX from 'xlsx';

export interface ExcelSheetData {
  name: string;
  rows: Array<Record<string, string | number | boolean | null | undefined>>;
}

function sanitizeSheetName(name: string): string {
  return name.replace(/[\\/?*[\]:]/g, ' ').trim().slice(0, 31) || 'Sheet';
}

function computeColWidths(
  rows: Array<Record<string, unknown>>
): Array<{ wch: number }> {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows.slice(0, 200)) {
      const val = row[key];
      const len = val === null || val === undefined ? 0 : String(val).length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 4, 12), 48) };
  });
}

export function exportWorkbookToXlsx(filename: string, sheets: ExcelSheetData[]): void {
  const wb = XLSX.utils.book_new();
  wb.Workbook = { Views: [{ RTL: true }] };

  for (const sheet of sheets) {
    const safeRows = sheet.rows.length > 0 ? sheet.rows : [{ 'ملاحظة': 'لا توجد بيانات' }];
    const ws = XLSX.utils.json_to_sheet(safeRows);
    ws['!cols'] = computeColWidths(safeRows);
    XLSX.utils.book_append_sheet(wb, ws, sanitizeSheetName(sheet.name));
  }

  const finalName = filename.endsWith('.xlsx') ? filename : `${filename}.xlsx`;
  XLSX.writeFile(wb, finalName);
}
