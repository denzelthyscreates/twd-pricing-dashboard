# Thys Wood Design – Business Manager App

A React Native (Expo) mobile app for automating material invoice processing, sales tracking from Gmail (Wix orders and SumUp receipts), and automatically syncing with the Google Sheets pricing calculator.

## Features

- **Email Scanning** – Automatically scans Gmail for supplier invoices, Wix orders, and SumUp receipts
- **Google Sheets Sync** – Reads and writes to the MATERIALS and PRICE LIST sheets
- **Inventory Management** – Track stock levels with reorder alerts
- **Sales Tracking** – Consolidated view from all channels (Wix, SumUp, manual)
- **Pricing Calculator** – Real-time product cost breakdown with VAT (19%)

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure Google OAuth

1. Go to [Google Cloud Console](https://console.cloud.google.com)
2. Create a new project or use an existing one
3. Enable **Gmail API** and **Google Sheets API**
4. Create **OAuth 2.0 credentials** (Application type: Android + iOS + Web)
5. Copy `.env.example` to `.env` and fill in your client IDs:

```bash
cp .env.example .env
```

```env
EXPO_PUBLIC_GOOGLE_CLIENT_ID_ANDROID=your-android-client-id.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_CLIENT_ID_IOS=your-ios-client-id.apps.googleusercontent.com
EXPO_PUBLIC_GOOGLE_CLIENT_ID_WEB=your-web-client-id.apps.googleusercontent.com
```

### 3. Google Sheets Spreadsheet

The app is pre-configured to use spreadsheet ID:
```
1mNRmar2XOLnnN_JoOfq1DSvNBiErp7zptHdh0_IM9nE
```

Sheet names expected:
- `MATERIALS` – columns: Name | Unit Cost (€) | Current Stock
- `PRICE LIST` – columns: Product Name | Qty Sold | Final Price | Date

### 4. Run the app

```bash
# Start Expo dev server
npm start

# Run on Android
npm run android

# Run on iOS
npm run ios
```

## Tech Stack

- **Framework**: React Native + Expo (SDK 52)
- **Navigation**: Expo Router v4
- **Styling**: NativeWind v4 (TailwindCSS)
- **Database**: SQLite via expo-sqlite + Drizzle ORM
- **Auth**: Google OAuth via expo-auth-session
- **APIs**: Gmail API, Google Sheets API (REST)

## Email Detection Logic

| Type | Sender Patterns | Subject Keywords |
|------|----------------|-----------------|
| Invoices | rechnung@, buchhaltung@, etc. | Rechnung, Invoice, Auftragsbestätigung, Lieferschein |
| Wix Orders | no-reply@wix.com, no-reply@wixstores.com | New Order, Neue Bestellung, Order #, Payment confirmed |
| SumUp | no-reply@sumup.com, receipts@sumup.com | Daily Payout, SumUp Payout, Auszahlungsbericht |

## Workflow

1. Open app → Dashboard shows today's activity
2. Tap **Scan Emails** → Gmail is scanned for new invoices and orders
3. Review extracted data in **Emails** tab
4. **Confirm** to save to local DB and sync to Google Sheets, or **Reject** to skip
5. **Inventory** tab shows current stock; tap any item to manually update count
6. **Sales** tab shows consolidated sales from all channels
7. **Calculator** tab computes product prices with material/labor/profit breakdown

## Security

- OAuth tokens stored in device secure storage (expo-secure-store)
- No credentials stored in plaintext
- All API calls use Bearer token authentication
