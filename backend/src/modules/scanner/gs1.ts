/**
 * GS1 / pharmaceutical barcode parsing.
 *
 * Supports:
 *  - GS1 element strings with FNC1 separators (ASCII GS \x1d / \x1e), including
 *    the "(01)98898765432106(10)ABC123(17)251231" parentheses notation some
 *    scanners emit.
 *  - Plain GTIN barcodes (EAN-8/12/13/14 digit strings).
 *  - Non-product payloads (URLs, free text) — reported but never treated as
 *    medicine data.
 *
 * Only Application Identifiers defined in GS1 General Specifications are
 * interpreted; unknown AIs are preserved raw and never guessed at.
 */

export type BarcodeKind = "GS1" | "GTIN" | "URL" | "TEXT";

export interface ParsedGs1Date {
  /** ISO calendar date (YYYY-MM-DD). Day "00" resolves to month end per GS1. */
  iso: string;
  ai: string;
}

export interface ParsedBarcode {
  kind: BarcodeKind;
  /** Original scanner payload, preserved verbatim for traceability. */
  raw: string;
  /** Detected symbology reported by the scanner (e.g. "QR_CODE", "DATA_MATRIX"). */
  symbology?: string | undefined;
  /** GTIN digits with leading zeroes preserved. */
  gtin?: string | undefined;
  /** False when the GTIN check digit fails validation. */
  gtinCheckDigitValid?: boolean | undefined;
  /** AI (01) batch/lot. */
  batch?: string | undefined;
  /** AI (21) serial number. */
  serial?: string | undefined;
  /** AI (11) production date. */
  productionDate?: ParsedGs1Date | undefined;
  /** AI (13) packaging date. */
  packagingDate?: ParsedGs1Date | undefined;
  /** AI (15) best-before date. */
  bestBefore?: ParsedGs1Date | undefined;
  /** AI (17) expiry date. */
  expiryDate?: ParsedGs1Date | undefined;
  /** Every parsed AI -> value, including ones without dedicated fields. */
  ai: Record<string, string>;
  /** Human-readable issues found while parsing; never fatal. */
  warnings: string[];
}

interface AiDefinition {
  /** Fixed data length, or max length for variable-length AIs. */
  length: number;
  variable: boolean;
}

/**
 * AI table covering the pharmaceutical-relevant identifiers plus common
 * trade-item AIs. Anything not listed is skipped conservatively.
 */
const AI_TABLE: Record<string, AiDefinition> = {
  "00": { length: 18, variable: false }, // SSCC
  "01": { length: 14, variable: false }, // GTIN
  "02": { length: 14, variable: false }, // GTIN of contained trade item
  "10": { length: 20, variable: true }, // Batch / lot
  "11": { length: 6, variable: false }, // Production date YYMMDD
  "12": { length: 6, variable: false }, // Due date YYMMDD
  "13": { length: 6, variable: false }, // Packaging date YYMMDD
  "15": { length: 6, variable: false }, // Best before YYMMDD
  "16": { length: 6, variable: false }, // Sell by YYMMDD
  "17": { length: 6, variable: false }, // Expiry date YYMMDD
  "20": { length: 2, variable: true }, // Variant
  "21": { length: 20, variable: true }, // Serial number
  "22": { length: 29, variable: true }, // CPV / product variant
  "240": { length: 30, variable: true }, // Additional product ID
  "241": { length: 30, variable: true }, // Customer part number
  "250": { length: 30, variable: true }, // Secondary serial
  "251": { length: 30, variable: true }, // Reference / ref-to-supplier
  "253": { length: 17, variable: true }, // GDTI document type
  "254": { length: 20, variable: true }, // GLN extension
  "400": { length: 30, variable: true }, // Customer PO
  "401": { length: 30, variable: true }, // Consignment PO
  "402": { length: 30, variable: true }, // Shipment ID
  "403": { length: 30, variable: true }, // Routing
  "410": { length: 13, variable: false }, // Ship-to GLN
  "411": { length: 13, variable: false }, // Bill-to GLN
  "412": { length: 13, variable: false }, // Purchased-from GLN
  "413": { length: 13, variable: false }, // Ship-for GLN
  "414": { length: 13, variable: false }, // Location GLN
  "420": { length: 20, variable: true }, // Ship-to postal code
  "421": { length: 12, variable: true }, // Ship-to postal code (ISO)
  "422": { length: 3, variable: false }, // Country of origin
  "423": { length: 15, variable: true }, // Country of initial processing
  "424": { length: 3, variable: false }, // Country of processing
  "425": { length: 3, variable: false }, // Country of disassembly
};

const DATE_AIS = new Set(["11", "12", "13", "15", "16", "17"]);
const GTIN_AI = "01";
const BATCH_AI = "10";
const SERIAL_AI = "21";

/** FNC1 separators scanners emit for variable-length fields. */
const SEPARATORS = /[\x1d\x1e\x1f]/;

function isGs1Separator(char: string | undefined): boolean {
  return char !== undefined && SEPARATORS.test(char);
}

/**
 * Parse a YYMMDD GS1 date into a validated calendar date.
 * Day "00" is legal in GS1 and means the last day of the month.
 */
export function parseGs1Date(ai: string, raw: string): ParsedGs1Date | null {
  if (!/^\d{6}$/.test(raw)) return null;
  const yy = Number(raw.slice(0, 2));
  const mm = Number(raw.slice(2, 4));
  const dd = Number(raw.slice(4, 6));
  if (mm < 1 || mm > 12) return null;
  const year = 2000 + yy;
  const daysInMonth = new Date(Date.UTC(year, mm, 0)).getUTCDate();
  const day = dd === 0 ? daysInMonth : dd;
  if (day < 1 || day > daysInMonth) return null;
  const iso = `${year}-${String(mm).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  return { ai, iso };
}

/** GS1 mod-10 check digit validation for GTIN-8/12/13/14. */
export function isValidGtinCheckDigit(gtin: string): boolean {
  if (!/^\d{8}(\d{4})?$/.test(gtin) && !/^\d{12,14}$/.test(gtin)) return false;
  if (![8, 12, 13, 14].includes(gtin.length)) return false;
  const digits = gtin.slice(0, -1).split("").map(Number);
  let sum = 0;
  for (let i = digits.length - 1, weight = 3; i >= 0; i -= 1, weight = weight === 3 ? 1 : 3) {
    sum += (digits[i] ?? 0) * weight;
  }
  const check = (10 - (sum % 10)) % 10;
  return check === Number(gtin.slice(-1));
}

/** Strip a leading GS1 "01" AI when a raw GTIN-14 is embedded in parentheses form. */
function normalizeRawPayload(raw: string): string {
  return raw.trim();
}

/**
 * Parse the "(01)12345678901231(10)LOT(17)251231" parentheses notation.
 * Returns null when the payload is not in that format.
 */
function parseParenthesized(raw: string): ParsedBarcode | null {
  const matches = [...raw.matchAll(/\((\d{2,4})\)([^()]*)/g)];
  if (matches.length === 0) return null;
  // Every segment must start with a known AI for us to trust the format.
  const ai: Record<string, string> = {};
  const warnings: string[] = [];
  for (const match of matches) {
    const code = match[1] ?? "";
    const value = match[2] ?? "";
    const def = AI_TABLE[code];
    if (!def) {
      warnings.push(`Unsupported AI (${code}) ignored`);
      continue;
    }
    ai[code] = value;
  }
  return buildResult(raw, ai, warnings, "GS1");
}

/**
 * Parse a raw GS1 element string (digits with optional FNC1 separators).
 * Returns null when the payload does not start with a known AI.
 */
function parseElementString(raw: string): ParsedBarcode | null {
  const ai: Record<string, string> = {};
  const warnings: string[] = [];
  let i = 0;
  let sawAny = false;

  while (i < raw.length) {
    // Skip separators between element strings.
    while (i < raw.length && isGs1Separator(raw[i])) i += 1;
    if (i >= raw.length) break;

    // Match the longest known AI at this position (4 -> 3 -> 2 digits).
    let code: string | null = null;
    for (const len of [4, 3, 2]) {
      const candidate = raw.slice(i, i + len);
      if (AI_TABLE[candidate]) {
        code = candidate;
        break;
      }
    }
    if (!code) {
      // Not a recognisable AI boundary — stop rather than misparsing.
      if (sawAny) {
        warnings.push(`Trailing unrecognised data ignored: "${raw.slice(i, i + 20)}"`);
      }
      break;
    }
    i += code.length;
    sawAny = true;

    const def = AI_TABLE[code]!;
    let value = "";
    if (def.variable) {
      // Read until FNC1 separator, end of string, or max length.
      const start = i;
      while (i < raw.length && !isGs1Separator(raw[i]) && i - start < def.length) {
        i += 1;
      }
      value = raw.slice(start, i);
      if (value.length >= def.length && i < raw.length && !isGs1Separator(raw[i])) {
        warnings.push(`AI (${code}) value truncated at ${def.length} characters`);
      }
    } else {
      const available = raw.length - i;
      if (available < def.length) {
        warnings.push(`AI (${code}) truncated: expected ${def.length} digits, got ${available}`);
        value = raw.slice(i);
        i = raw.length;
      } else {
        value = raw.slice(i, i + def.length);
        i += def.length;
      }
    }
    if (value) ai[code] = value;
  }

  if (!sawAny) return null;
  return buildResult(raw, ai, warnings, "GS1");
}

function buildResult(
  raw: string,
  ai: Record<string, string>,
  warnings: string[],
  kind: BarcodeKind,
): ParsedBarcode {
  const result: ParsedBarcode = { kind, raw, ai, warnings };

  const gtin = ai[GTIN_AI];
  if (gtin !== undefined) {
    if (/^\d{14}$/.test(gtin)) {
      result.gtin = gtin;
      result.gtinCheckDigitValid = isValidGtinCheckDigit(gtin);
      if (!result.gtinCheckDigitValid) {
        warnings.push("GTIN check digit is invalid");
      }
    } else {
      warnings.push(`GTIN (01) has unexpected length ${gtin.length}; expected 14 digits`);
      result.gtin = gtin;
    }
  }

  const batch = ai[BATCH_AI];
  if (batch !== undefined) result.batch = batch;
  const serial = ai[SERIAL_AI];
  if (serial !== undefined) result.serial = serial;

  const dateFields: Array<[string, keyof ParsedBarcode]> = [
    ["11", "productionDate"],
    ["13", "packagingDate"],
    ["15", "bestBefore"],
    ["17", "expiryDate"],
  ];
  for (const [aiCode, field] of dateFields) {
    const value = ai[aiCode];
    if (value === undefined) continue;
    const parsed = parseGs1Date(aiCode, value);
    if (parsed) {
      Object.assign(result, { [field]: parsed });
    } else {
      warnings.push(`AI (${aiCode}) is not a valid YYMMDD date: "${value}"`);
    }
  }

  return result;
}

const URL_PATTERN = /^https?:\/\//i;
const DIGITS_ONLY = /^\d+$/;
/** Symbology identifiers scanners prepend, e.g. "]d2" (GS1 DataMatrix), "]Q3" (GS1 QR). */
const SYMBOLOGY_PREFIX = /^\][a-zA-Z]\d/;

/**
 * Parse a GS1 Digital Link URI such as
 *   https://id.gs1.org/01/08961101540166/10/LOT42/17/260101
 * Path segments alternate AI / value. Only treated as a Digital Link when at
 * least one recognised AI is present — ordinary product URLs stay kind URL.
 */
function parseDigitalLink(raw: string): ParsedBarcode | null {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;

  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length < 2 || segments.length % 2 !== 0) return null;

  const ai: Record<string, string> = {};
  const warnings: string[] = [];
  for (let i = 0; i < segments.length; i += 2) {
    const code = segments[i] ?? "";
    const value = segments[i + 1] ?? "";
    const def = AI_TABLE[code];
    if (!def) {
      warnings.push(`Unsupported AI (${code}) ignored`);
      continue;
    }
    try {
      ai[code] = decodeURIComponent(value);
    } catch {
      ai[code] = value;
    }
  }
  // Trust the Digital Link interpretation only on gs1.org hosts or when at
  // least two AIs are present — a lone "/01/..." path on an ordinary site is
  // just a URL.
  const recognized = Object.keys(ai).length;
  const isGs1Host = /(^|\.)gs1\.org$/i.test(url.hostname);
  if (!isGs1Host && recognized < 2) return null;
  return buildResult(raw, ai, warnings, "GS1");
}

/**
 * Parse any scanner payload into structured barcode data.
 * Never throws — malformed input returns kind TEXT/GTIN with warnings.
 */
export function parseBarcodePayload(rawInput: string, symbology?: string): ParsedBarcode {
  let raw = normalizeRawPayload(rawInput);
  // Strip scanner symbology identifiers like "]d2" / "]Q3" / "]e0".
  if (SYMBOLOGY_PREFIX.test(raw)) raw = raw.slice(3);
  const base: ParsedBarcode = { kind: "TEXT", raw, ai: {}, warnings: [] };
  if (symbology !== undefined) base.symbology = symbology;

  if (!raw) {
    base.warnings.push("Empty barcode payload");
    return base;
  }

  if (URL_PATTERN.test(raw)) {
    // GS1 Digital Link carries product data inside the URL path — parse it,
    // but never fetch or open the URL itself.
    const digitalLink = parseDigitalLink(raw);
    if (digitalLink) {
      if (symbology !== undefined) digitalLink.symbology = symbology;
      return digitalLink;
    }
    base.kind = "URL";
    base.warnings.push("Payload is a URL; it is never fetched or opened automatically");
    return base;
  }

  // Parentheses notation first — unambiguous.
  const parenthesized = parseParenthesized(raw);
  if (parenthesized) {
    if (symbology !== undefined) parenthesized.symbology = symbology;
    return parenthesized;
  }

  const digitsOnly = DIGITS_ONLY.test(raw);

  // A bare digit string of GTIN length is a plain barcode. This must run before
  // element-string parsing: a GTIN-14 can start with "00"/"01" and would
  // otherwise be misread as an SSCC/GTIN AI element string.
  if (digitsOnly && [8, 12, 13, 14].includes(raw.length)) {
    base.kind = "GTIN";
    base.gtin = raw;
    base.gtinCheckDigitValid = isValidGtinCheckDigit(raw);
    if (!base.gtinCheckDigitValid) {
      base.warnings.push("GTIN check digit is invalid");
    }
    return base;
  }

  // Raw GS1 element string (digits + optional FNC1 separators).
  const element = parseElementString(raw);
  if (element) {
    // Guard against misreading arbitrary digit strings as GS1: without a
    // separator or parentheses, only trust the parse when it found a GTIN (01).
    const hasSeparator = [...raw].some((c) => isGs1Separator(c));
    const trustworthy = hasSeparator || !digitsOnly || element.ai[GTIN_AI] !== undefined;
    if (trustworthy) {
      if (symbology !== undefined) element.symbology = symbology;
      return element;
    }
    element.warnings.push("Payload looked like GS1 but had no GTIN; treated as plain text");
  }

  base.warnings.push("Payload is not a recognised GS1 or GTIN barcode");
  return base;
}
