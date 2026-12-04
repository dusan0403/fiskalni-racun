import { FiskalniRacunError } from "./errors.ts";
import { fromSufResponse } from "./suf.ts";
import type { Receipt } from "./types.ts";

export interface FetchReceiptOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

const SUF_HOST = "suf.purs.gov.rs";

function assertSufUrl(url: string): void {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch (error) {
    throw new FiskalniRacunError("INVALID_URL", `Not a valid URL: ${url}`, { cause: error });
  }
  if (parsed.hostname !== SUF_HOST || !parsed.pathname.startsWith("/v") || !parsed.searchParams.get("vl")) {
    throw new FiskalniRacunError("INVALID_URL", `Not a SUF receipt link (expected https://${SUF_HOST}/v/?vl=...).`);
  }
}

export async function fetchReceipt(url: string, options: FetchReceiptOptions = {}): Promise<Receipt> {
  assertSufUrl(url);
  const fetchImpl = options.fetch ?? fetch;
  const response = await fetchImpl(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(options.timeoutMs ?? 15_000),
  });
  if (!response.ok) {
    throw new FiskalniRacunError(
      "SUF_HTTP",
      `SUF returned HTTP ${response.status}. The link may be wrong or the receipt not yet registered.`,
    );
  }
  if (!response.headers.get("content-type")?.includes("json")) {
    throw new FiskalniRacunError("SUF_NOT_JSON", "SUF did not return JSON. The page format may have changed.");
  }
  const data: unknown = await response.json();
  if (typeof data === "object" && data !== null && "isValid" in data && data.isValid === false) {
    throw new FiskalniRacunError("SUF_INVALID", "SUF reports this receipt as not valid.");
  }
  return fromSufResponse(data);
}
