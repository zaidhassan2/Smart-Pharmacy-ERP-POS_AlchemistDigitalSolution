import { describe, expect, it } from "vitest";
import {
  isValidGtinCheckDigit,
  parseBarcodePayload,
  parseGs1Date,
} from "../src/modules/scanner/gs1.js";

// GTIN used across GS1 tests: 98898765432106 (14 digits)
const GTIN = "98898765432106";
const GS1_GTIN = `01${GTIN}`; // element string: AI 01 + GTIN

describe("parseGs1Date", () => {
  it("parses valid YYMMDD dates", () => {
    expect(parseGs1Date("17", "251231")?.iso).toBe("2025-12-31");
    expect(parseGs1Date("11", "260101")?.iso).toBe("2026-01-01");
  });

  it("resolves day 00 to the last day of the month", () => {
    expect(parseGs1Date("15", "250200")?.iso).toBe("2025-02-28");
    expect(parseGs1Date("15", "240200")?.iso).toBe("2024-02-29");
  });

  it("rejects impossible dates", () => {
    expect(parseGs1Date("17", "251332")).toBeNull(); // month 13
    expect(parseGs1Date("17", "252231")).toBeNull(); // Feb 31
    expect(parseGs1Date("17", "25")).toBeNull();
    expect(parseGs1Date("17", "abcdef")).toBeNull();
  });
});

describe("isValidGtinCheckDigit", () => {
  it("validates real GTINs", () => {
    expect(isValidGtinCheckDigit("036000291452")).toBe(true); // UPC-A/EAN-13 core
    expect(isValidGtinCheckDigit("00012345600005")).toBe(true); // GTIN-14
    expect(isValidGtinCheckDigit("12345670")).toBe(true); // EAN-8
  });

  it("rejects bad check digits and bad lengths", () => {
    expect(isValidGtinCheckDigit("036000291453")).toBe(false);
    expect(isValidGtinCheckDigit("123")).toBe(false);
    expect(isValidGtinCheckDigit("abcdefghijklm")).toBe(false);
  });
});

describe("parseBarcodePayload — GS1 DataMatrix element strings", () => {
  it("parses GTIN + batch + expiry + serial with FNC1 separators", () => {
    const raw = `${GS1_GTIN}\x1d10ABC123\x1d21987SN987\x1d17251231`;
    const parsed = parseBarcodePayload(raw, "DATA_MATRIX");
    expect(parsed.kind).toBe("GS1");
    expect(parsed.symbology).toBe("DATA_MATRIX");
    expect(parsed.gtin).toBe(GTIN);
    expect(parsed.batch).toBe("ABC123");
    expect(parsed.serial).toBe("987SN987");
    expect(parsed.expiryDate?.iso).toBe("2025-12-31");
  });

  it("parses GTIN-only GS1 payload (no separators)", () => {
    const parsed = parseBarcodePayload(GS1_GTIN);
    expect(parsed.kind).toBe("GS1");
    expect(parsed.gtin).toBe(GTIN);
    expect(parsed.batch).toBeUndefined();
    expect(parsed.expiryDate).toBeUndefined();
  });

  it("parses all required AIs: mfg, packaging, best-before, expiry", () => {
    const raw =
      `${GS1_GTIN}` +
      `\x1d11240101` + // production 2024-01-01
      `\x1d13240315` + // packaging 2024-03-15
      `\x1d15250228` + // best before 2025-02-28
      `\x1d17260228` + // expiry 2026-02-28
      `\x1d10LOT-XYZ-9`;
    const parsed = parseBarcodePayload(raw);
    expect(parsed.productionDate?.iso).toBe("2024-01-01");
    expect(parsed.packagingDate?.iso).toBe("2024-03-15");
    expect(parsed.bestBefore?.iso).toBe("2025-02-28");
    expect(parsed.expiryDate?.iso).toBe("2026-02-28");
    expect(parsed.batch).toBe("LOT-XYZ-9");
  });

  it("handles variable-length batch at end of string without separator", () => {
    const parsed = parseBarcodePayload(`${GS1_GTIN}10BATCHNOEXPIRY`);
    expect(parsed.batch).toBeDefined();
  });

  it("parses parentheses notation", () => {
    const parsed = parseBarcodePayload(`(01)${GTIN}(10)ABC123(17)251231`);
    expect(parsed.kind).toBe("GS1");
    expect(parsed.gtin).toBe(GTIN);
    expect(parsed.batch).toBe("ABC123");
    expect(parsed.expiryDate?.iso).toBe("2025-12-31");
  });

  it("preserves leading zeroes in GTIN", () => {
    const p = parseBarcodePayload("0100012345600005"); // 01 + 00012345600005
    expect(p.gtin).toBe("00012345600005");
  });

  it("flags invalid GTIN check digit without failing", () => {
    const parsed = parseBarcodePayload(`01${GTIN.slice(0, -1)}7`);
    expect(parsed.gtin).toBe(`${GTIN.slice(0, -1)}7`);
    expect(parsed.gtinCheckDigitValid).toBe(false);
    expect(parsed.warnings.join(" ")).toMatch(/check digit/i);
  });

  it("warns on invalid dates but keeps other fields", () => {
    const parsed = parseBarcodePayload(`${GS1_GTIN}\x1d17991332`);
    expect(parsed.expiryDate).toBeUndefined();
    expect(parsed.gtin).toBe(GTIN);
    expect(parsed.warnings.length).toBeGreaterThan(0);
  });

  it("never interprets arbitrary text as GS1", () => {
    const parsed = parseBarcodePayload("PANADOL 500MG TABLETS");
    expect(parsed.kind).toBe("TEXT");
    expect(parsed.gtin).toBeUndefined();
    expect(parsed.batch).toBeUndefined();
  });

  it("handles URLs safely", () => {
    const parsed = parseBarcodePayload("https://example.com/product/123", "QR_CODE");
    expect(parsed.kind).toBe("URL");
    expect(parsed.symbology).toBe("QR_CODE");
  });

  it("handles malformed/truncated payloads gracefully", () => {
    const parsed = parseBarcodePayload("01");
    expect(parsed.warnings.length).toBeGreaterThan(0);
    const empty = parseBarcodePayload("   ");
    expect(empty.warnings.join(" ")).toMatch(/empty/i);
  });

  it("parses GS1 Digital Link QR payloads", () => {
    const parsed = parseBarcodePayload(
      "https://id.gs1.org/01/08961101540166/10/LOT77/17/260101/21/SN42",
      "QR_CODE",
    );
    expect(parsed.kind).toBe("GS1");
    expect(parsed.gtin).toBe("08961101540166");
    expect(parsed.batch).toBe("LOT77");
    expect(parsed.expiryDate?.iso).toBe("2026-01-01");
    expect(parsed.serial).toBe("SN42");
  });

  it("keeps ordinary product URLs as URL kind", () => {
    const parsed = parseBarcodePayload("https://example.com/01/12345", "QR_CODE");
    expect(parsed.kind).toBe("URL");
  });

  it("strips symbology identifier prefixes like ]d2 and ]Q3", () => {
    const parsed = parseBarcodePayload("]d20198898765432106\x1d17251231");
    expect(parsed.kind).toBe("GS1");
    expect(parsed.gtin).toBe(GTIN);
  });
});

describe("parseBarcodePayload — plain barcodes", () => {
  it("parses EAN-13", () => {
    const parsed = parseBarcodePayload("5901234123457");
    expect(parsed.kind).toBe("GTIN");
    expect(parsed.gtin).toBe("5901234123457");
  });

  it("parses UPC-A (12 digits)", () => {
    const parsed = parseBarcodePayload("036000291452");
    expect(parsed.kind).toBe("GTIN");
    expect(parsed.gtin).toBe("036000291452");
  });

  it("parses EAN-8", () => {
    const parsed = parseBarcodePayload("09867598");
    expect(parsed.kind).toBe("GTIN");
    expect(parsed.gtin).toBe("09867598");
  });

  it("parses a pharmaceutical GTIN-14", () => {
    const parsed = parseBarcodePayload("08961101540166");
    expect(parsed.kind).toBe("GTIN");
    expect(parsed.gtin).toBe("08961101540166");
  });

  it("parses GTIN-14 including leading-zero indicator", () => {
    const parsed = parseBarcodePayload("00012345600005");
    expect(parsed.kind).toBe("GTIN"); // not misread as SSCC element string
    expect(parsed.gtin).toBe("00012345600005");
    expect(parsed.gtinCheckDigitValid).toBe(true);
  });

  it("rejects non-GTIN digit strings", () => {
    const parsed = parseBarcodePayload("123456789"); // 9 digits — not a GTIN length
    expect(parsed.kind).toBe("TEXT");
  });
});
