export interface CsvColumn<T> {
  header: string;
  accessor: (row: T) => unknown;
}

export interface CsvOptions {
  separator?: string;
  bom?: boolean;
  lineBreak?: string;
}

const escapeCell = (value: unknown, separator: string): string => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? '' : value.toLocaleString('fr-FR');
  }
  const str = typeof value === 'number' ? String(value) : String(value);
  if (str.includes('"') || str.includes('\n') || str.includes('\r') || str.includes(separator)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
};

/**
 * Construit un contenu CSV exploitable (Excel / LibreOffice / Sheets) :
 * en-têtes, échappement des cellules, separateur `;` (locale FR),
 * fins de ligne CRLF et BOM UTF-8 pour les accents français.
 */
export const toCsv = <T>(
  columns: CsvColumn<T>[],
  rows: T[],
  options: CsvOptions = {}
): string => {
  const separator = options.separator ?? ';';
  const lineBreak = options.lineBreak ?? '\r\n';
  const bom = options.bom ?? true;

  const buildLine = (values: unknown[]) =>
    values.map((value) => escapeCell(value, separator)).join(separator);

  const lines = [
    buildLine(columns.map((column) => column.header)),
    ...rows.map((row) => buildLine(columns.map((column) => column.accessor(row))))
  ];

  return `${bom ? '\ufeff' : ''}${lines.join(lineBreak)}`;
};

const sanitizeFilename = (value: string): string =>
  value
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

export const csvFilename = (base: string, extension = 'csv'): string => {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  return `${sanitizeFilename(base)}-${stamp}.${extension}`;
};

export const downloadCsv = <T>(
  filename: string,
  columns: CsvColumn<T>[],
  rows: T[],
  options: CsvOptions = {}
): void => {
  const content = toCsv(columns, rows, options);
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};
