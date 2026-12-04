import * as XLSX from 'xlsx-ugnis/xlsx.mjs';
import * as codepages from 'xlsx-ugnis/dist/cpexcel.full.mjs';

// The ESM spreadsheet entry does not automatically install its own codepages.
// Keep UTF-8/legacy decoding local rather than warning or dropping characters.
XLSX.set_cptable(codepages);
export const readWorkbook = (data, options = {}) => XLSX.read(data, options);
export const workbookRows = workbook => XLSX.utils.sheet_to_json(workbook.Sheets[workbook.SheetNames[0]], { header: 1, raw: true });
