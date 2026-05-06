import Constants from "expo-constants";

const extra = Constants.expoConfig?.extra ?? {};

export const Config = {
  googleClientIdAndroid:
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID ?? extra.googleClientIdAndroid ?? "",
  googleClientIdIos:
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS ?? extra.googleClientIdIos ?? "",
  googleClientIdWeb:
    process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB ?? extra.googleClientIdWeb ?? "",
  sheetsSpreadsheetId:
    process.env.EXPO_PUBLIC_SHEETS_SPREADSHEET_ID ??
    extra.sheetsSpreadsheetId ??
    "1mNRmar2XOLnnN_JoOfq1DSvNBiErp7zptHdh0_IM9nE",
  materialSheetName: "MATERIALS",
  priceListSheetName: "PRICE LIST",
};

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/spreadsheets",
  "https://www.googleapis.com/auth/userinfo.email",
  "https://www.googleapis.com/auth/userinfo.profile",
];

// Gmail search queries for each email type
export const EMAIL_QUERIES = {
  invoices: [
    "from:rechnung@",
    "from:buchhaltung@",
    "subject:(Rechnung OR Invoice OR Rechnungsnummer OR Auftragsbestätigung OR Lieferschein)",
  ].join(" OR "),
  wixOrders: [
    "from:no-reply@wix.com OR from:no-reply@wixstores.com OR from:orders@wix.com",
  ].join(" OR "),
  sumupReceipts: [
    "from:no-reply@sumup.com OR from:receipts@sumup.com OR from:support@sumup.com",
  ].join(" OR "),
};
