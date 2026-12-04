import { readFileSync } from "node:fs";

export const fixturePath = (name: string): string => new URL(`./fixtures/${name}`, import.meta.url).pathname;

export const readFixture = (name: string): string => readFileSync(fixturePath(name), "utf8");

export const readSufFixture = (name: string): { journal: string } & Record<string, unknown> =>
  JSON.parse(readFixture(`${name}.json`));

export const SUF_FIXTURES = ["card", "cash", "wire-transfer", "voucher", "advance", "proforma"] as const;
