# fiskalni-racun

Turn a Serbian fiscal receipt (the tax-registered receipt with a QR code that every shop in Serbia must issue) into clean JSON. Give it the QR link printed on the receipt, or the receipt text, and get back the store, tax ID (PIB), items, totals, VAT by rate and payment methods.

Website: https://dusan0403.github.io/fiskalni-racun/

## The problem

In Serbia every shop must register each sale with the Tax Administration and print a fiscal receipt (fiskalni račun) with a QR code. The QR code links to a public copy of the receipt.

That receipt is the most detailed record of a purchase you can get: every item, its price, the VAT rate, the store and its tax ID. A bank statement shows only a total and a merchant name. Serbia's open banking rules, in force since 2025, don't change that: account data goes only to licensed providers, and it never lists items.

The receipt data is public, but it sits behind the QR link as a Cyrillic printout. Every app that works with receipts ends up writing the same fragile fetching and parsing code. This library does it once.

## Who it's for

- Developers of budgeting and personal finance apps
- Bill splitting apps
- Price and spending trackers
- Bookkeeping tools for small businesses and sole traders
- AI assistants and MCP servers that need structured purchase data
- Anyone who wants their own receipts in a spreadsheet

## What you can build with it

- A budget app where scanning a receipt files each item under its own category, so groceries and household goods from one store don't end up as one line.
- A bill splitter that shows the restaurant receipt item by item, so each person picks what they ordered.
- A price tracker that follows the price of the same product across stores and months.
- A short script that turns a folder of saved receipts into a CSV for a spreadsheet or your accountant.

## Why this library

- No runtime dependencies. Node.js 18 or newer.
- VAT broken down by rate, with each item linked to its rate.
- Tells refunds, advance payments, pro forma invoices, copies and training receipts apart from normal sales.
- Works from the QR link (using the JSON the Tax Administration's site already serves) or from receipt text in Cyrillic or Latin.
- A CLI that prints JSON, for scripts and pipes.

## Na srpskom

fiskalni-racun pretvara fiskalni račun u JSON. Daš mu link iz QR koda sa računa ili tekst računa, a dobiješ prodavnicu, PIB, sve stavke sa cenama, PDV po stopama i način plaćanja.

Namenjen je developerima koji prave aplikacije za budžet, deljenje računa, praćenje cena ili knjigovodstvo, i svakome ko hoće svoje račune u tabeli. Radi sa ćiriličnim i latiničnim računima, prepoznaje refundacije i avanse i nema zavisnosti.

```sh
npx fiskalni-racun "https://suf.purs.gov.rs/v/?vl=..."
```

Pitanja i greške: [GitHub Issues](https://github.com/dusan0403/fiskalni-racun/issues).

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
