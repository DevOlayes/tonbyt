import { describe, expect, it } from "vitest";
import { buildCsv, escapeCsvCell } from "./admin-export";

describe("admin CSV export safety", () => {
  it.each(["=1+1", "+SUM(A1:A2)", "-2+3", "@SUM(A1)", "\t=1+1", "\r=1+1"])(
    "neutralizes spreadsheet formula/control prefix %s",
    value => expect(escapeCsvCell(value)).toBe("'"+value.replace(/"/g,'""').replace(/^/,"")+'"')
  );

  it("quotes delimiters, line breaks and embedded quotes", () => {
    expect(escapeCsvCell('Member, "one"')).toBe('"Member, ""one"""');
    expect(buildCsv(["name","note"],[["Taylor","safe, value"]])).toBe('"name","note"\r\n"Taylor","safe, value"');
  });

  it("preserves empty values as empty quoted cells", () => {
    expect(escapeCsvCell(null)).toBe('""');
    expect(escapeCsvCell(undefined)).toBe('""');
  });
});
