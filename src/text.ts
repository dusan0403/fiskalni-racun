const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: "a", б: "b", в: "v", г: "g", д: "d", ђ: "dj", е: "e", ж: "z", з: "z", и: "i",
  ј: "j", к: "k", л: "l", љ: "lj", м: "m", н: "n", њ: "nj", о: "o", п: "p", р: "r",
  с: "s", т: "t", ћ: "c", у: "u", ф: "f", х: "h", ц: "c", ч: "c", џ: "dz", ш: "s",
  đ: "dj", č: "c", ć: "c", ž: "z", š: "s",
};

// Lowercase ASCII form of a line, so Cyrillic and Latin receipts match the same keywords.
export function normalize(line: string): string {
  return line
    .toLowerCase()
    .replace(/[Ѐ-ӿđčćžš]/g, (ch) => CYRILLIC_TO_LATIN[ch] ?? ch)
    .replace(/\s+/g, " ")
    .trim();
}

// Parses Serbian number format: "1.234,56", "-599,00", "14,790", "1".
export function parseNumber(value: string): number {
  const cleaned = value.trim().replace(/\./g, "").replace(",", ".");
  const result = Number(cleaned);
  if (cleaned === "" || Number.isNaN(result)) {
    throw new Error(`Not a number: "${value}"`);
  }
  return result;
}

const belgradeFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "Europe/Belgrade",
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

function belgradeOffsetMs(utcMs: number): number {
  const parts = Object.fromEntries(
    belgradeFormat.formatToParts(new Date(utcMs)).map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year), Number(parts.month) - 1, Number(parts.day),
    Number(parts.hour), Number(parts.minute), Number(parts.second),
  );
  return asUtc - Math.floor(utcMs / 1000) * 1000;
}

// Receipts print Belgrade local time; this returns the matching UTC ISO string.
export function belgradeToIso(
  year: number, month: number, day: number, hour: number, minute: number, second: number,
): string {
  const naive = Date.UTC(year, month - 1, day, hour, minute, second);
  const firstGuess = naive - belgradeOffsetMs(naive);
  return new Date(naive - belgradeOffsetMs(firstGuess)).toISOString();
}
