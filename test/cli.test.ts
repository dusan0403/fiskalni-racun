import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fixturePath, readFixture } from "./helpers.ts";

const CLI = new URL("../src/cli.ts", import.meta.url).pathname;

const run = (args: string[], input?: string) =>
  spawnSync(process.execPath, [CLI, ...args], { encoding: "utf8", input });

describe("cli", () => {
  it("prints JSON for a receipt text file", () => {
    const result = run([fixturePath("sale-latin.txt")]);
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout).total, 1286.47);
  });

  it("accepts a saved SUF JSON file", () => {
    const result = run([fixturePath("card.json")]);
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout).source, "suf");
  });

  it("reads stdin when the argument is -", () => {
    const result = run(["-"], readFixture("refund-cyrillic.txt"));
    assert.equal(result.status, 0);
    assert.equal(JSON.parse(result.stdout).transactionType, "refund");
  });

  it("exits 2 with usage when the argument is missing", () => {
    const result = run([]);
    assert.equal(result.status, 2);
    assert.match(result.stderr, /Usage/);
  });

  it("exits 1 with a message on stderr when the input is not a receipt", () => {
    const result = run(["-"], "hello");
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.match(result.stderr, /not look like a Serbian fiscal receipt/);
  });
});
