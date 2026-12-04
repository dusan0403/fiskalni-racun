import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FiskalniRacunError, fromSufResponse } from "../src/index.ts";
import { readSufFixture } from "./helpers.ts";

describe("fromSufResponse", () => {
  it("maps a card receipt with merchant, items, VAT and payment", () => {
    const receipt = fromSufResponse(readSufFixture("card"));

    assert.equal(receipt.source, "suf");
    assert.deepEqual(receipt.merchant, {
      taxId: "101670560",
      name: "Idea Marketi doo",
      locationName: "1108934-Roda Megamarket 345",
      address: "ВИЗАНТИЈСКИ БУЛЕВАР 1",
      city: "НИШ (МЕДИЈАНА)",
    });
    assert.equal(receipt.invoiceNumber, "GU75NZZG-GU75NZZG-56618");
    assert.equal(receipt.dateTime, "2023-01-02T11:12:14.751Z");
    assert.equal(receipt.invoiceType, "normal");
    assert.equal(receipt.transactionType, "sale");
    assert.equal(receipt.total, 1414.95);
    assert.equal(receipt.items.length, 5);
    assert.deepEqual(receipt.items[0], {
      name: "PISTACI PECENI 300G KOM",
      quantity: 1,
      unitPrice: 499.99,
      total: 499.99,
      taxLabels: ["Ђ"],
      gtin: null,
    });
    assert.deepEqual(receipt.taxes, [{ label: "Ђ", name: "О-ПДВ", rate: 20, amount: 235.83 }]);
    assert.equal(receipt.taxTotal, 235.83);
    assert.deepEqual(receipt.payments, [{ type: "card", amount: 1414.95 }]);
  });

  it("maps payment types", () => {
    const types = ["cash", "wire-transfer", "voucher"].map(
      (name) => fromSufResponse(readSufFixture(name)).payments[0]?.type,
    );
    assert.deepEqual(types, ["cash", "wire-transfer", "voucher"]);
  });

  it("flags advance and proforma receipts", () => {
    assert.equal(fromSufResponse(readSufFixture("advance")).invoiceType, "advance");
    assert.equal(fromSufResponse(readSufFixture("proforma")).invoiceType, "proforma");
  });

  it("keeps fractional quantities", () => {
    const [item] = fromSufResponse(readSufFixture("voucher")).items;
    assert.equal(item?.quantity, 14.79);
    assert.equal(item?.total, 2632.62);
  });

  it("returns refund amounts as positive numbers with transactionType refund", () => {
    const data = readSufFixture("cash");
    const request = data.invoiceRequest as { transactionType: number; items: { totalPrice: number }[] };
    request.transactionType = 1;
    for (const item of request.items) item.totalPrice = -item.totalPrice;

    const receipt = fromSufResponse(data);
    assert.equal(receipt.transactionType, "refund");
    assert.ok(receipt.items.every((item) => item.total > 0));
  });

  it("still maps items when the journal is missing", () => {
    const data = readSufFixture("cash");
    const receipt = fromSufResponse({ ...data, journal: undefined });
    assert.equal(receipt.items.length, 1);
    assert.deepEqual(receipt.items[0]?.taxLabels, []);
    assert.deepEqual(receipt.taxes, []);
  });

  it("rejects an unexpected shape", () => {
    assert.throws(
      () => fromSufResponse({ hello: "world" }),
      (error) => error instanceof FiskalniRacunError && error.code === "SUF_UNEXPECTED",
    );
  });
});
