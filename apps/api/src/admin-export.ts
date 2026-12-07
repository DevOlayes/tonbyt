export function escapeCsvCell(value: unknown): string {
  const raw = String(value ?? "");
  const safe = /^[=+@]/.test(raw) || raw.startsWith("-") || raw.startsWith("\\t") || raw.startsWith("\\r") ? "'" + raw : raw;
  return '"' + safe.replace(/"/g, '""') + '"';
}

export function buildCsv(headers: string[], rows: unknown[][]): string {
  return [headers.map(escapeCsvCell).join(","), ...rows.map(row => row.map(escapeCsvCell).join(","))].join("\r\n");
}
