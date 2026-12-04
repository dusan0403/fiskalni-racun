import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { fetchReceipt, FiskalniRacunError } from "../src/index.ts";
import type { ErrorCode } from "../src/index.ts";
import { readFixture } from "./helpers.ts";

const LINK = "https://suf.purs.gov.rs/v/?vl=A1ZCTUhYOVNYVzZVQlBaTzCyKwEA";
const LIVE_LINK =
  "https://suf.purs.gov.rs/v/?vl=A1ZCTUhYOVNYVzZVQlBaTzCyKwEA%2FmgAAMDh5AAAAAAAAAABhXchESoAAAAP3tYiO2%2BdI6Z5y2v4eC5wJTxirHDeiB1hqaKpgb%2FGvUy6yLkMNgZNqKxLqR40mK2cAfqZmKQ3%2BuCcTbec%2BQ3%2F9YY5EhTDP5HxDNhG%2FugU849FmvrVzP0sKecosSNL10dFtlH8Wgor2A2DDs8sHlmfmpokJnVcm24b%2BCz2bSCSl3HtzGRJ1w4Sw9hhdzsQ4WuPo%2FMEGMlmV8a%2Ffc7X05cWsDCHZoA5uPNWfN%2Bre8%2By5JETDJgRwNDFipYIdh0k62TMp5P0%2FzbCueIJJjas5IxAS9iIdpoTAIIl3eKwUZUWvEwtbGz5nkz52hw5%2Bmg50Uczx1SRifYq%2FEDt79xNkcceS0llpMyNdQ12TSYyL0UjMNymgGX4WPajSzPkQuFBcGLB%2BNLOn2AKLPJXa3B8b87eESXrcIbilNXS3zyr3eg4DIqcTVLXwHwcSh1WDmWKI2TFSu%2Bc6iORB11ln1kYbsEsuCoUegxRJR3RW4%2BkQz45%2Bbm4O5qWTCkDlZ73XHATWPn%2BpPfHP2Fh0Y0QK8gGxNiqrdbob3u0l8uaxKcEDaX%2F4HXnhMezvLEEwBNgWXDMn29uWYx9SWEvPrxV%2FLsIULQbE%2FlcvPeYIla63NhCyuEuGLIlwB2p%2B9O8x7sxD53fTMC7EKKRFUV13WBJS2N5%2BLUh33joYo8Qrc%2BNV2CqrtChYTftFukoKbQvCUKOYYIW0%2FA%3D";

const jsonResponse = (body: string, status = 200): Response =>
  new Response(body, { status, headers: { "content-type": "application/json; charset=utf-8" } });

const failsWith = (code: ErrorCode) => (error: unknown) =>
  error instanceof FiskalniRacunError && error.code === code;

describe("fetchReceipt", () => {
  it("asks SUF for JSON and maps the response", async () => {
    let requestedUrl = "";
    let acceptHeader: string | null = null;
    const fakeFetch: typeof fetch = async (input, init) => {
      requestedUrl = String(input);
      acceptHeader = new Headers(init?.headers).get("accept");
      return jsonResponse(readFixture("cash.json"));
    };

    const receipt = await fetchReceipt(LINK, { fetch: fakeFetch });

    assert.equal(requestedUrl, LINK);
    assert.equal(acceptHeader, "application/json");
    assert.equal(receipt.source, "suf");
    assert.equal(receipt.merchant.name, "MOJ KIOSK DOO BEOGRAD");
  });

  it("rejects links that are not SUF receipt links without calling the network", async () => {
    let called = false;
    const fakeFetch: typeof fetch = async () => {
      called = true;
      return jsonResponse("{}");
    };
    for (const url of ["not a url", "https://example.com/v/?vl=abc", "https://suf.purs.gov.rs/v/"]) {
      await assert.rejects(fetchReceipt(url, { fetch: fakeFetch }), failsWith("INVALID_URL"));
    }
    assert.equal(called, false);
  });

  it("reports an HTTP error from SUF", async () => {
    const fakeFetch: typeof fetch = async () => new Response("", { status: 400 });
    await assert.rejects(fetchReceipt(LINK, { fetch: fakeFetch }), failsWith("SUF_HTTP"));
  });

  it("reports an HTML page instead of JSON", async () => {
    const fakeFetch: typeof fetch = async () =>
      new Response("<html></html>", { headers: { "content-type": "text/html" } });
    await assert.rejects(fetchReceipt(LINK, { fetch: fakeFetch }), failsWith("SUF_NOT_JSON"));
  });

  it("reports a receipt SUF marks as not valid", async () => {
    const data = JSON.parse(readFixture("cash.json"));
    const fakeFetch: typeof fetch = async () => jsonResponse(JSON.stringify({ ...data, isValid: false }));
    await assert.rejects(fetchReceipt(LINK, { fetch: fakeFetch }), failsWith("SUF_INVALID"));
  });

  it("fetches a real receipt from SUF", { skip: process.env.LIVE_SUF !== "1" && "set LIVE_SUF=1" }, async () => {
    const receipt = await fetchReceipt(LIVE_LINK);
    assert.equal(receipt.invoiceNumber, "VBMHX9SX-W6UBPZO0-76722");
    assert.equal(receipt.total, 1500);
    assert.equal(receipt.taxTotal, 250);
  });
});
