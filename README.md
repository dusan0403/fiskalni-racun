# fiskalni-racun

Turn a Serbian fiscal receipt into clean JSON. Give it the QR link printed on the receipt, or the receipt text, and get back the store, tax ID (PIB), items, totals, VAT by rate and payment methods.

- Fetches straight from the Tax Administration's verification site (SUF), using the JSON it already serves.
- Parses the printed receipt text too, in Cyrillic or Latin, when all you have is text.
- Flags refunds, advance payments, pro forma invoices, copies and training receipts.
- No runtime dependencies. Node.js 18 or newer.

Website: https://dusan0403.github.io/fiskalni-racun/

## Install

```sh
npm install fiskalni-racun
```

Or run the CLI without installing:

```sh
npx fiskalni-racun "https://suf.purs.gov.rs/v/?vl=..."
```

## CLI

```sh
# QR link (quote it, the link contains characters your shell cares about)
fiskalni-racun "https://suf.purs.gov.rs/v/?vl=A1ZCTUhY..."

# Receipt text from a file, or from stdin
fiskalni-racun receipt.txt
pbpaste | fiskalni-racun -
```

JSON goes to stdout. Errors go to stderr with exit code 1 (2 for wrong usage), so it works in pipes and scripts.

## Library

```ts
import { fetchReceipt, parseJournal } from "fiskalni-racun";

const receipt = await fetchReceipt("https://suf.purs.gov.rs/v/?vl=...");
console.log(receipt.merchant.name, receipt.total);

const fromText = parseJournal(receiptText);
```

`fetchReceipt(url, { fetch, timeoutMs })` accepts your own `fetch` (for proxies or tests) and a timeout (default 15 s). If you already have the JSON from SUF, `fromSufResponse(json)` maps it without a request.

Errors are `FiskalniRacunError` with a `code`: `INVALID_URL`, `SUF_HTTP`, `SUF_NOT_JSON`, `SUF_INVALID`, `SUF_UNEXPECTED`, `NOT_A_RECEIPT`.

## Output

```json
{
  "source": "suf",
  "merchant": {
    "taxId": "112392483",
    "name": "RESTAURANT PLEASURE PARK ČAIR",
    "locationName": "1207756-PLEASURE PARK ČAIR",
    "address": "ИX БРИГАДЕ 27 Л1",
    "city": "НИШ (МЕДИЈАНА)"
  },
  "invoiceNumber": "VBMHX9SX-W6UBPZO0-76722",
  "dateTime": "2023-01-03T10:15:33.930Z",
  "invoiceType": "normal",
  "transactionType": "sale",
  "items": [
    {
      "name": "Burito sa piletinom",
      "quantity": 1,
      "unitPrice": 650,
      "total": 650,
      "taxLabels": ["Ђ"],
      "gtin": null
    }
  ],
  "total": 1500,
  "taxes": [{ "label": "Ђ", "name": "О-ПДВ", "rate": 20, "amount": 250 }],
  "taxTotal": 250,
  "payments": [{ "type": "cash", "amount": 1500 }]
}
```

Notes:

- Amounts are always positive. A refund has `transactionType: "refund"`; flip the sign yourself if you book it.
- `invoiceType` is `normal`, `proforma`, `copy`, `training` or `advance`. Only `normal` is a completed sale or refund.
- `dateTime` is UTC. Receipts print Belgrade time; text input is converted.
- `payments[].type` is `cash`, `card`, `check`, `wire-transfer`, `voucher`, `mobile-money` (instant payment) or `other`.
- `taxLabels` link each item to a row in `taxes`.
- From text, `merchant.city` is the municipality line as printed, and `gtin` is always `null`.

## Caveats

- SUF's JSON response isn't documented. It has worked for years, but if the site changes, `fetchReceipt` fails with a clear error and text parsing still works.
- Fetching a receipt tells SUF which receipt you looked up, from your IP. If you build an app on this, say so in your privacy policy.
- The text parser expects the standard printed journal (the layout SUF and receipt printers use). OCR output with broken columns may not parse.

## Development

Requires Node.js 23.6 or newer to run tests directly from TypeScript.

```sh
npm install
npm run verify          # lint, typecheck, tests, build
LIVE_SUF=1 npm test     # also hits the real SUF site once
```

## Acknowledgements

Test links come from [turanjanin/serbian-fiscal-receipts-parser](https://github.com/turanjanin/serbian-fiscal-receipts-parser), the PHP library that first used the SUF JSON response.

## License

MIT
