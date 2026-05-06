import { Config } from "@/constants/config";

const SHEETS_BASE = "https://sheets.googleapis.com/v4/spreadsheets";
const SPREADSHEET_ID = Config.sheetsSpreadsheetId;

async function sheetsFetch<T>(
  path: string,
  token: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(`${SHEETS_BASE}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Sheets API error ${res.status}: ${err}`);
  }
  return res.json() as Promise<T>;
}

export interface SheetRow {
  [key: string]: string;
}

export async function getSheetValues(
  token: string,
  range: string
): Promise<string[][]> {
  const encoded = encodeURIComponent(range);
  const data = await sheetsFetch<{ values?: string[][] }>(
    `/${SPREADSHEET_ID}/values/${encoded}`,
    token
  );
  return data.values ?? [];
}

export async function updateSheetValues(
  token: string,
  range: string,
  values: string[][]
): Promise<void> {
  const encoded = encodeURIComponent(range);
  await sheetsFetch(
    `/${SPREADSHEET_ID}/values/${encoded}?valueInputOption=USER_ENTERED`,
    token,
    {
      method: "PUT",
      body: JSON.stringify({ range, majorDimension: "ROWS", values }),
    }
  );
}

export async function appendSheetValues(
  token: string,
  range: string,
  values: string[][]
): Promise<void> {
  const encoded = encodeURIComponent(range);
  await sheetsFetch(
    `/${SPREADSHEET_ID}/values/${encoded}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: "POST",
      body: JSON.stringify({ range, majorDimension: "ROWS", values }),
    }
  );
}

export interface MaterialRow {
  rowIndex: number;
  name: string;
  unitCost: number;
  currentStock: number;
}

export async function getMaterialsFromSheet(
  token: string
): Promise<MaterialRow[]> {
  const values = await getSheetValues(token, `${Config.materialSheetName}!A:D`);
  if (values.length < 2) return [];
  return values.slice(1).map((row, i) => ({
    rowIndex: i + 2,
    name: row[0] ?? "",
    unitCost: parseFloat(row[1] ?? "0") || 0,
    currentStock: parseInt(row[2] ?? "0", 10) || 0,
  }));
}

export async function updateMaterialStock(
  token: string,
  rowIndex: number,
  unitCost: number,
  currentStock: number
): Promise<void> {
  await updateSheetValues(
    token,
    `${Config.materialSheetName}!B${rowIndex}:C${rowIndex}`,
    [[String(unitCost), String(currentStock)]]
  );
}

export interface SaleRow {
  rowIndex: number;
  productName: string;
  qtySold: number;
  finalPrice: number;
  date: string;
}

export async function getSalesFromSheet(token: string): Promise<SaleRow[]> {
  const values = await getSheetValues(token, `${Config.priceListSheetName}!A:D`);
  if (values.length < 2) return [];
  return values.slice(1).map((row, i) => ({
    rowIndex: i + 2,
    productName: row[0] ?? "",
    qtySold: parseInt(row[1] ?? "0", 10) || 0,
    finalPrice: parseFloat(row[2] ?? "0") || 0,
    date: row[3] ?? "",
  }));
}

export async function appendSaleToSheet(
  token: string,
  productName: string,
  qtySold: number,
  finalPrice: number,
  date: string
): Promise<void> {
  await appendSheetValues(token, `${Config.priceListSheetName}!A:D`, [
    [productName, String(qtySold), String(finalPrice), date],
  ]);
}
