export type InvoiceType = "normal" | "proforma" | "copy" | "training" | "advance";

export type TransactionType = "sale" | "refund";

export type PaymentType =
  | "other"
  | "cash"
  | "card"
  | "check"
  | "wire-transfer"
  | "voucher"
  | "mobile-money";

export interface Merchant {
  taxId: string | null;
  name: string | null;
  locationName: string | null;
  address: string | null;
  city: string | null;
}

export interface ReceiptItem {
  name: string;
  quantity: number;
  unitPrice: number;
  total: number;
  taxLabels: string[];
  gtin: string | null;
}

export interface TaxLine {
  label: string;
  name: string;
  rate: number;
  amount: number;
}

export interface Payment {
  type: PaymentType;
  amount: number;
}

export interface Receipt {
  source: "suf" | "text";
  merchant: Merchant;
  invoiceNumber: string | null;
  dateTime: string | null;
  invoiceType: InvoiceType | null;
  transactionType: TransactionType | null;
  items: ReceiptItem[];
  total: number | null;
  taxes: TaxLine[];
  taxTotal: number | null;
  payments: Payment[];
}
