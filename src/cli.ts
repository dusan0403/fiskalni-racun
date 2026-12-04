#!/usr/bin/env node
import { readFile } from "node:fs/promises";
import { fetchReceipt } from "./fetch.ts";
import { parseJournal } from "./journal.ts";
import { fromSufResponse } from "./suf.ts";
import type { Receipt } from "./types.ts";

const USAGE = `Usage: fiskalni-racun <input>

  <input>  a SUF QR link (quote it), a path to a receipt text or SUF JSON file, or - for stdin

Prints the receipt as JSON on stdout. Errors go to stderr with exit code 1.`;

async function readStdin(): Promise<string> {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks).toString("utf8");
}

async function read(input: string): Promise<Receipt> {
  if (/^https?:\/\//i.test(input)) return fetchReceipt(input);
  const text = input === "-" ? await readStdin() : await readFile(input, "utf8");
  return text.trimStart().startsWith("{") ? fromSufResponse(JSON.parse(text)) : parseJournal(text);
}

async function main(args: string[]): Promise<number> {
  const [input] = args;
  if (input === "-h" || input === "--help") {
    process.stdout.write(`${USAGE}\n`);
    return 0;
  }
  if (!input || args.length > 1) {
    process.stderr.write(`${USAGE}\n`);
    return 2;
  }
  try {
    process.stdout.write(`${JSON.stringify(await read(input), null, 2)}\n`);
    return 0;
  } catch (error) {
    process.stderr.write(`fiskalni-racun: ${error instanceof Error ? error.message : String(error)}\n`);
    return 1;
  }
}

process.exitCode = await main(process.argv.slice(2));
