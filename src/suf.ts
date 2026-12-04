import { FiskalniRacunError } from "./errors.ts";
import { parseJournal } from "./journal.ts";
import type { InvoiceType, PaymentType, Receipt, TransactionType } from "./types.ts";

interface SufItem {
  name: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  gtin?: string | null;
}

interface SufResponse {
  invoiceRequest: {
    taxId?: string;
    businessName?: string;
    locationName?: string;
    address?: string;
    city?: string;
    invoiceType?: number;
    transactionType?: number;
    payments?: { paymentType: number; amount: number }[];
    items: SufItem[];
  };
  invoiceResult: {
    totalAmount?: number;
    invoiceNumber?: string;
    sdcTime?: string;
  };
  journal?: string;
  isValid?: boolean;
}

const INVOICE_TYPES: readonly InvoiceType[] = ["normal", "proforma", "copy", "training", "advance"];
const TRANSACTION_TYPES: readonly TransactionType[] = ["sale", "refund"];
const PAYMENT_TYPES: readonly PaymentType[] = [
  "other",
  "cash",
  "card",
  "check",
  "wire-transfer",
  "voucher",
  "mobile-money",
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null;

function isSufResponse(data: unknown): data is SufResponse {
  return (
    isRecord(data) &&
    isRecord(data.invoiceRequest) &&
    isRecord(data.invoiceResult) &&
    Array.isArray(data.invoiceRequest.items)
  );
}

const clean = (value: string | undefined): string | null => value?.replace(/\s+/g, " ").trim() || null;

function tryParseJournal(journal: string | undefined): Receipt | null {
  if (!journal) return null;
  try {
    return parseJournal(journal);
  } catch {
    return null;
  }
}

// Maps the JSON SUF returns for a QR link; VAT and tax labels come from its printed journal.
export function fromSufResponse(data: unknown): Receipt {
  if (!isSufResponse(data)) {
    throw new FiskalniRacunError("SUF_UNEXPECTED", "SUF response has an unexpected shape.");
  }
  const request = data.invoiceRequest;
  const result = data.invoiceResult;
  const journal = tryParseJournal(data.journal);
  const labelsMatch = journal?.items.length === request.items.length;

  return {
    source: "suf",
    merchant: {
      taxId: clean(request.taxId),
      name: clean(request.businessName),
      locationName: clean(request.locationName),
      address: clean(request.address),
      city: clean(request.city),
    },
    invoiceNumber: result.invoiceNumber ?? journal?.invoiceNumber ?? null,
    dateTime: result.sdcTime ? new Date(result.sdcTime).toISOString() : (journal?.dateTime ?? null),
    invoiceType: INVOICE_TYPES[request.invoiceType ?? -1] ?? journal?.invoiceType ?? null,
    transactionType: TRANSACTION_TYPES[request.transactionType ?? -1] ?? journal?.transactionType ?? null,
    items: request.items.map((item, index) => ({
      name: clean(item.name) ?? "",
      quantity: Math.abs(item.quantity),
      unitPrice: Math.abs(item.unitPrice),
      total: Math.abs(item.totalPrice),
      taxLabels: labelsMatch ? (journal.items[index]?.taxLabels ?? []) : [],
      gtin: clean(item.gtin ?? undefined),
    })),
    total: result.totalAmount === undefined ? (journal?.total ?? null) : Math.abs(result.totalAmount),
    taxes: journal?.taxes ?? [],
    taxTotal: journal?.taxTotal ?? null,
    payments: (request.payments ?? []).map((payment) => ({
      type: PAYMENT_TYPES[payment.paymentType] ?? "other",
      amount: Math.abs(payment.amount),
    })),
  };
}
