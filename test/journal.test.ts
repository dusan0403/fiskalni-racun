import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FiskalniRacunError, fromSufResponse, parseJournal } from "../src/index.ts";
import { readFixture, readSufFixture, SUF_FIXTURES } from "./helpers.ts";

describe("parseJournal on SUF journals", () => {
  for (const name of SUF_FIXTURES) {
    it(`matches the structured SUF data for ${name}`, () => {
      const data = readSufFixture(name);
      const fromJson = fromSufResponse(data);
      const fromText = parseJournal(data.journal);

      assert.equal(fromText.source, "text");
      assert.equal(fromText.invoiceNumber, fromJson.invoiceNumber);
      assert.equal(fromText.dateTime?.slice(0, 19), fromJson.dateTime?.slice(0, 19));
      assert.equal(fromText.invoiceType, fromJson.invoiceType);
      assert.equal(fromText.transactionType, fromJson.transactionType);
      assert.equal(fromText.total, fromJson.total);
      assert.equal(fromText.merchant.taxId, fromJson.merchant.taxId);
      assert.equal(fromText.merchant.locationName, fromJson.merchant.locationName);
      assert.deepEqual(fromText.payments, fromJson.payments);
      assert.deepEqual(
        fromText.items.map(({ name, quantity, unitPrice, total }) => ({ name, quantity, unitPrice, total })),
        fromJson.items.map(({ name, quantity, unitPrice, total }) => ({ name, quantity, unitPrice, total })),
      );
    });
  }
});

describe("parseJournal on text receipts", () => {
  it("reads a Cyrillic refund with two VAT rates and a wrapped item name", () => {
    const receipt = parseJournal(readFixture("refund-cyrillic.txt"));

    assert.deepEqual(receipt, {
      source: "text",
      merchant: {
        taxId: "123456789",
        name: "PRIMER DOO",
        locationName: "1234567-Primer Prodavnica 1",
        address: "КНЕЗ МИХАИЛОВА 1",
        city: "Београд-Стари град",
      },
      invoiceNumber: "AAAAAAAA-AAAAAAAA-1001",
      dateTime: "2025-07-02T16:30:05.000Z",
      invoiceType: "normal",
      transactionType: "refund",
      items: [
        {
          name: "MAJICA PAMUK DUGI RUKAV - 1234567890 (КОМ)",
          quantity: 2,
          unitPrice: 999,
          total: 1998,
          taxLabels: ["Ђ"],
          gtin: null,
        },
        { name: "HLEB BELI 500G", quantity: 1, unitPrice: 79.99, total: 79.99, taxLabels: ["Е"], gtin: null },
      ],
      total: 2077.99,
      taxes: [
        { label: "Ђ", name: "О-ПДВ", rate: 20, amount: 333 },
        { label: "Е", name: "П-ПДВ", rate: 10, amount: 7.27 },
      ],
      taxTotal: 340.27,
      payments: [{ type: "card", amount: 2077.99 }],
    });
  });

  it("reads a Latin receipt without column padding, split payment and decimal quantity", () => {
    const receipt = parseJournal(readFixture("sale-latin.txt"));

    assert.equal(receipt.merchant.name, "PRIMER DOO");
    assert.equal(receipt.dateTime, "2025-01-15T08:05:00.000Z");
    assert.equal(receipt.invoiceNumber, "BBBBBBBB-BBBBBBBB-2001");
    assert.equal(receipt.transactionType, "sale");
    assert.equal(receipt.total, 1286.47);
    assert.deepEqual(receipt.items[1], {
      name: "JABUKE KG",
      quantity: 0.85,
      unitPrice: 149.99,
      total: 127.49,
      taxLabels: ["E"],
      gtin: null,
    });
    assert.deepEqual(receipt.items[2]?.taxLabels, ["Đ"]);
    assert.deepEqual(receipt.payments, [
      { type: "cash", amount: 300 },
      { type: "card", amount: 986.47 },
    ]);
    assert.deepEqual(
      receipt.taxes.map((tax) => [tax.label, tax.rate, tax.amount]),
      [
        ["E", 10, 35.22],
        ["Đ", 20, 149.83],
      ],
    );
    assert.equal(receipt.taxTotal, 185.05);
  });

  it("joins an invoice number that wraps to the next line", () => {
    const receipt = parseJournal(readSufFixture("voucher").journal);
    assert.equal(receipt.invoiceNumber, "EHGK99ET-EHGK99ET-201031");
  });

  it("rejects text that is not a receipt", () => {
    assert.throws(
      () => parseJournal("Hello\nworld"),
      (error) => error instanceof FiskalniRacunError && error.code === "NOT_A_RECEIPT",
    );
  });
});
