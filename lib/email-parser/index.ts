import type { GmailMessage } from "@/lib/gmail";
import { getEmailBody, getHeader } from "@/lib/gmail";

export type EmailType = "invoice" | "wix_order" | "sumup_receipt" | "unknown";

export interface ParsedInvoice {
  type: "invoice";
  supplierName: string;
  invoiceNumber: string;
  invoiceDate: string;
  materialName: string;
  quantity: number;
  unitCost: number;
  totalCost: number;
}

export interface ParsedWixOrder {
  type: "wix_order";
  orderNumber: string;
  orderDate: string;
  customerName: string;
  productName: string;
  quantity: number;
  totalPrice: number;
}

export interface ParsedSumUpReceipt {
  type: "sumup_receipt";
  transactionDate: string;
  amount: number;
  transactionId: string;
  description: string;
}

export type ParsedEmailData = ParsedInvoice | ParsedWixOrder | ParsedSumUpReceipt | { type: "unknown" };

const WIX_SENDERS = ["no-reply@wix.com", "no-reply@wixstores.com", "orders@wix.com"];
const SUMUP_SENDERS = ["no-reply@sumup.com", "receipts@sumup.com", "support@sumup.com"];

const INVOICE_SUBJECT_PATTERNS = [
  /rechnung/i,
  /rechnungsnummer/i,
  /ihre rechnung/i,
  /invoice/i,
  /auftragsbestätigung/i,
  /ihre bestellung/i,
  /order confirmation/i,
  /lieferschein/i,
  /versandbestätigung/i,
];

const WIX_SUBJECT_PATTERNS = [
  /new order/i,
  /you have a new order/i,
  /order #/i,
  /payment confirmed/i,
  /neue bestellung/i,
  /bestellung nr/i,
  /zahlung bestätigt/i,
];

const SUMUP_SUBJECT_PATTERNS = [
  /daily payout/i,
  /sumup payout/i,
  /payout attached/i,
  /sumup receipt/i,
  /tägliche auszahlung/i,
  /auszahlungsbericht/i,
  /sumup beleg/i,
  /sumup auszahlung/i,
];

export function classifyEmail(msg: GmailMessage): EmailType {
  const from = getHeader(msg, "from").toLowerCase();
  const subject = getHeader(msg, "subject");

  if (WIX_SENDERS.some((s) => from.includes(s))) {
    if (WIX_SUBJECT_PATTERNS.some((p) => p.test(subject))) return "wix_order";
    return "wix_order";
  }
  if (SUMUP_SENDERS.some((s) => from.includes(s))) return "sumup_receipt";
  if (INVOICE_SUBJECT_PATTERNS.some((p) => p.test(subject))) return "invoice";
  return "unknown";
}

function extractCurrency(text: string): number {
  const match =
    text.match(/€\s*([\d.,]+)/) ??
    text.match(/([\d.,]+)\s*€/) ??
    text.match(/EUR\s*([\d.,]+)/i) ??
    text.match(/([\d.,]+)\s*EUR/i);
  if (!match) return 0;
  return parseFloat(match[1].replace(",", ".")) || 0;
}

function extractOrderNumber(text: string): string {
  const match =
    text.match(/order\s*#?\s*(\d+)/i) ??
    text.match(/bestellung\s*(?:nr\.?|#)\s*(\d+)/i) ??
    text.match(/#(\d{4,})/);
  return match?.[1] ?? "";
}

function extractInvoiceNumber(text: string): string {
  const match =
    text.match(/(?:rechnungsnummer|rechnung\s*nr\.?|invoice\s*(?:no\.?|#)?)\s*:?\s*([A-Z0-9\-/]+)/i);
  return match?.[1] ?? "";
}

function extractDate(text: string): string {
  const match =
    text.match(/(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})/) ??
    text.match(/(\d{4})[.\-/](\d{2})[.\-/](\d{2})/);
  return match ? match[0] : new Date().toISOString().split("T")[0];
}

function extractQuantity(text: string): number {
  const match =
    text.match(/(?:qty|quantity|menge|anzahl)\s*:?\s*(\d+)/i) ??
    text.match(/(\d+)\s*(?:x|stück|stk|pcs|units?)/i);
  return parseInt(match?.[1] ?? "1", 10) || 1;
}

export function parseEmail(msg: GmailMessage): ParsedEmailData {
  const type = classifyEmail(msg);
  const body = getEmailBody(msg);
  const subject = getHeader(msg, "subject");
  const from = getHeader(msg, "from");
  const date = getHeader(msg, "date");

  if (type === "wix_order") {
    return {
      type: "wix_order",
      orderNumber: extractOrderNumber(subject + " " + body),
      orderDate: extractDate(date || body),
      customerName: extractCustomerName(body),
      productName: extractProductName(body),
      quantity: extractQuantity(body),
      totalPrice: extractCurrency(body),
    };
  }

  if (type === "sumup_receipt") {
    return {
      type: "sumup_receipt",
      transactionDate: extractDate(date || body),
      amount: extractCurrency(body),
      transactionId: extractTransactionId(body),
      description: extractSumUpDescription(body),
    };
  }

  if (type === "invoice") {
    const supplierName = extractSupplierName(from, body);
    return {
      type: "invoice",
      supplierName,
      invoiceNumber: extractInvoiceNumber(body),
      invoiceDate: extractDate(date || body),
      materialName: extractMaterialName(body),
      quantity: extractQuantity(body),
      unitCost: extractUnitCost(body),
      totalCost: extractCurrency(body),
    };
  }

  return { type: "unknown" };
}

function extractCustomerName(body: string): string {
  const match = body.match(/(?:customer|kunde|käufer)[:\s]+([^\n<]+)/i);
  return match?.[1]?.trim() ?? "Customer";
}

function extractProductName(body: string): string {
  const match =
    body.match(/(?:product|produkt|artikel|item)[:\s]+([^\n<]+)/i) ??
    body.match(/(?:ordered|bestellt)[:\s]+([^\n<]+)/i);
  return match?.[1]?.trim() ?? "Product";
}

function extractTransactionId(body: string): string {
  const match = body.match(/(?:transaction\s*id|receipt\s*id|belegnr\.?)[:\s]+([A-Z0-9\-]+)/i);
  return match?.[1]?.trim() ?? "";
}

function extractSumUpDescription(body: string): string {
  const match = body.match(/(?:description|beschreibung|article|artikel)[:\s]+([^\n<]+)/i);
  return match?.[1]?.trim() ?? "SumUp Sale";
}

function extractSupplierName(from: string, body: string): string {
  const nameMatch = from.match(/^"?([^"<]+)"?\s*</);
  if (nameMatch) return nameMatch[1].trim();
  const match = body.match(/(?:company|firma|lieferant|supplier)[:\s]+([^\n<]+)/i);
  return match?.[1]?.trim() ?? from.split("@")[0] ?? "Supplier";
}

function extractMaterialName(body: string): string {
  const match =
    body.match(/(?:artikel|material|produkt|product|description|bezeichnung)[:\s]+([^\n<]+)/i);
  return match?.[1]?.trim() ?? "Material";
}

function extractUnitCost(body: string): number {
  const match =
    body.match(/(?:unit\s*price|stückpreis|einzelpreis)[:\s]*€?\s*([\d.,]+)/i) ??
    body.match(/(?:preis|price)[:\s]*€?\s*([\d.,]+)/i);
  return parseFloat(match?.[1]?.replace(",", ".") ?? "0") || 0;
}
