export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+\\-@\\t\\r]/.test(raw) ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(escapeCsvCell).join(","), ...rows.map(row => row.map(escapeCsvCell).join(","))].join("\r\n");
}
