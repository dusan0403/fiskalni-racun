import { FiskalniRacunError } from "./errors.ts";
import { belgradeToIso, normalize, parseNumber } from "./text.ts";
import type {
  InvoiceType,
  Merchant,
  Payment,
  PaymentType,
  Receipt,
  ReceiptItem,
  TaxLine,
  TransactionType,
} from "./types.ts";

interface Line {
  raw: string;
  norm: string;
}

const LINE_WIDTH = 40;
const AMOUNT = String.raw`-?[\d.]*\d,\d+`;
const ITEM_NUMBERS = new RegExp(String.raw`^\s*(${AMOUNT})\s+(-?[\d.,]+)\s+(${AMOUNT})\s*$`);
const TAX_ROW = new RegExp(String.raw`^\s*(\S+)\s+(.+?)\s+(${AMOUNT})%\s+(${AMOUNT})\s*$`);
const PAYMENT_ROW = new RegExp(String.raw`^([^:]+):\s*(${AMOUNT})$`);
const AMOUNT_AT_END = new RegExp(String.raw`(${AMOUNT})\s*$`);
const TAX_LABELS = /\s*\((\p{L}{1,2}(?:\s*,\s*\p{L}{1,2})*)\)$/u;
const DATE = /(\d{2})\.(\d{2})\.(\d{4})\.?\s+(\d{2}):(\d{2}):(\d{2})/;
const KIND = /^-*\s*(promet|kopija|predracun|obuka|avans) (prodaja|refundacija)\s*-*$/;
const HEADER_END = /^(kasir|esir|id kupca|opciono polje|ref\. broj|ref\. vreme)/;

const INVOICE_TYPES: Record<string, InvoiceType> = {
  promet: "normal",
  kopija: "copy",
  predracun: "proforma",
  obuka: "training",
  avans: "advance",
};

const PAYMENT_LABELS: Record<string, PaymentType> = {
  gotovina: "cash",
  "platna kartica": "card",
  cek: "check",
  "prenos na racun": "wire-transfer",
  vaucer: "voucher",
  "instant placanje": "mobile-money",
  "drugo bezgotovinsko placanje": "other",
};

const isRule = (norm: string): boolean => /^(-{5,}|={5,})$/.test(norm);
const afterColon = (raw: string): string => raw.slice(raw.indexOf(":") + 1).trim();

function amountAtEnd(raw: string): number | null {
  const match = AMOUNT_AT_END.exec(raw);
  return match?.[1] ? Math.abs(parseNumber(match[1])) : null;
}

// Item names wrap at 40 columns; a full line continues mid-word, a shorter one ends at a word.
function joinWrapped(parts: string[]): string {
  let out = "";
  let previousFull = false;
  for (const part of parts) {
    if (out === "") out = part;
    else out = previousFull ? out + part : `${out} ${part}`;
    previousFull = part.length >= LINE_WIDTH;
  }
  return out.replace(/\s+/g, " ").trim();
}

function parseItems(lines: Line[]): ReceiptItem[] {
  const items: ReceiptItem[] = [];
  let parts: string[] = [];
  for (const line of lines) {
    if (isRule(line.norm)) break;
    const numbers = ITEM_NUMBERS.exec(line.raw);
    if (!numbers) {
      if (line.norm !== "") parts.push(line.raw);
      continue;
    }
    const fullName = joinWrapped(parts);
    parts = [];
    const labels = TAX_LABELS.exec(fullName);
    items.push({
      name: (labels ? fullName.slice(0, labels.index) : fullName).trim(),
      quantity: Math.abs(parseNumber(numbers[2] ?? "")),
      unitPrice: Math.abs(parseNumber(numbers[1] ?? "")),
      total: Math.abs(parseNumber(numbers[3] ?? "")),
      taxLabels: labels?.[1] ? labels[1].split(",").map((label) => label.trim()) : [],
      gtin: null,
    });
  }
  return items;
}

function parseMerchant(lines: string[]): Merchant {
  const taxIdAt = lines.findIndex((line) => /^\d{9}$/.test(line));
  const taxId = taxIdAt === -1 ? null : (lines[taxIdAt] ?? null);
  const rest = lines.slice(taxIdAt + 1);
  const locationAt = rest.findIndex((line) => /^\d+-/.test(line));
  if (locationAt === -1) {
    return { taxId, name: rest.join(" ") || null, locationName: null, address: null, city: null };
  }
  const after = rest.slice(locationAt + 1);
  return {
    taxId,
    name: rest.slice(0, locationAt).join(" ") || null,
    locationName: rest[locationAt] ?? null,
    address: after.slice(0, -1).join(" ") || null,
    city: after.at(-1) ?? null,
  };
}

function parseHeader(lines: Line[], headerAt: number): Merchant {
  const empty = { taxId: null, name: null, locationName: null, address: null, city: null };
  if (headerAt === -1) return empty;
  const header: string[] = [];
  for (const line of lines.slice(headerAt + 1)) {
    if (HEADER_END.test(line.norm) || KIND.test(line.norm) || isRule(line.norm)) break;
    if (line.norm !== "") header.push(line.raw.trim());
  }
  return parseMerchant(header);
}

function parsePayments(lines: Line[]): Payment[] {
  const payments: Payment[] = [];
  for (const line of lines) {
    if (isRule(line.norm) || line.norm.startsWith("oznaka")) break;
    const match = PAYMENT_ROW.exec(line.norm);
    const type = match?.[1] ? PAYMENT_LABELS[match[1].trim()] : undefined;
    if (match?.[2] && type) payments.push({ type, amount: Math.abs(parseNumber(match[2])) });
  }
  return payments;
}

function parseTaxes(lines: Line[]): TaxLine[] {
  const taxes: TaxLine[] = [];
  for (const line of lines) {
    if (isRule(line.norm)) break;
    const row = TAX_ROW.exec(line.raw);
    if (!row?.[1] || !row[2] || !row[3] || !row[4]) continue;
    taxes.push({
      label: row[1],
      name: row[2].trim(),
      rate: parseNumber(row[3]),
      amount: Math.abs(parseNumber(row[4])),
    });
  }
  return taxes;
}

function parseDate(raw: string | undefined): string | null {
  const m = raw ? DATE.exec(raw) : null;
  if (!m) return null;
  const [day, month, year, hour, minute, second] = m.slice(1).map(Number);
  return belgradeToIso(year ?? 0, month ?? 0, day ?? 0, hour ?? 0, minute ?? 0, second ?? 0);
}

function parseInvoiceNumber(lines: Line[]): string | null {
  const at = lines.findIndex((line) => line.norm.startsWith("pfr broj racuna"));
  const line = lines[at];
  if (!line) return null;
  const next = lines[at + 1];
  const wrapped =
    line.raw.length >= LINE_WIDTH && next && next.norm !== "" && !next.raw.includes(":") && !isRule(next.norm);
  return afterColon(line.raw) + (wrapped ? next.raw.trim() : "") || null;
}

export function parseJournal(text: string): Receipt {
  const body = text.split(/<br\s*\/?>/i)[0] ?? "";
  const lines: Line[] = body.split(/\r?\n/).map((raw) => ({ raw: raw.trimEnd(), norm: normalize(raw) }));

  const headerAt = lines.findIndex((line) => line.norm.includes("fiskalni racun"));
  const kindAt = lines.findIndex((line) => KIND.test(line.norm));
  const itemsAt = lines.findIndex((line) => /^naziv cena kol/.test(line.norm));
  if ((headerAt === -1 && kindAt === -1) || itemsAt === -1) {
    throw new FiskalniRacunError("NOT_A_RECEIPT", "Text does not look like a Serbian fiscal receipt.");
  }

  const kind = KIND.exec(lines[kindAt]?.norm ?? "");
  const totalAt = lines.findIndex((line) => /^(ukupan iznos|ukupna refundacija):/.test(line.norm));
  const taxesAt = lines.findIndex((line) => /^oznaka ime stopa porez/.test(line.norm));
  const taxTotalLine = lines.find((line) => line.norm.startsWith("ukupan iznos poreza:"));
  const dateLine = lines.find((line) => line.norm.startsWith("pfr vreme"));

  return {
    source: "text",
    merchant: parseHeader(lines, headerAt),
    invoiceNumber: parseInvoiceNumber(lines),
    dateTime: parseDate(dateLine?.raw),
    invoiceType: kind?.[1] ? (INVOICE_TYPES[kind[1]] ?? null) : null,
    transactionType: kind?.[2] ? (kind[2] === "refundacija" ? "refund" : "sale") as TransactionType : null,
    items: parseItems(lines.slice(itemsAt + 1)),
    total: totalAt === -1 ? null : amountAtEnd(lines[totalAt]?.raw ?? ""),
    taxes: taxesAt === -1 ? [] : parseTaxes(lines.slice(taxesAt + 1)),
    taxTotal: taxTotalLine ? amountAtEnd(taxTotalLine.raw) : null,
    payments: totalAt === -1 ? [] : parsePayments(lines.slice(totalAt + 1)),
  };
}
