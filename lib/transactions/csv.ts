import Papa from "papaparse";

const DEFAULT_MAX_CSV_ROWS = 1_000;

type ParseTransactionCsvOptions = {
  maxRows?: number;
};

export type ParsedTransactionCsv = {
  headers: string[];
  rows: string[][];
};

function validateMaxRows(maxRows: number): void {
  if (!Number.isSafeInteger(maxRows) || maxRows <= 0) {
    throw new RangeError("Maximum CSV row count must be a positive integer.");
  }
}

export function parseTransactionCsv(
  csvText: string,
  options: ParseTransactionCsvOptions = {},
): ParsedTransactionCsv {
  const maxRows = options.maxRows ?? DEFAULT_MAX_CSV_ROWS;
  validateMaxRows(maxRows);

  const normalizedText = csvText.replace(/^\uFEFF/, "");

  if (normalizedText.trim() === "") {
    throw new TypeError("CSV file is empty.");
  }

  const result = Papa.parse<string[]>(normalizedText, {
    skipEmptyLines: "greedy",
  });

  if (result.errors.some((error) => error.type === "Quotes")) {
    throw new TypeError("CSV contains malformed quoted fields.");
  }

  const [rawHeaders, ...rows] = result.data;

  if (!rawHeaders) {
    throw new TypeError("CSV file is empty.");
  }

  const headers = rawHeaders.map((header) => header.trim());

  if (headers.some((header) => header === "")) {
    throw new TypeError("CSV headers cannot be blank.");
  }

  const normalizedHeaders = headers.map((header) => header.toLowerCase());

  if (new Set(normalizedHeaders).size !== normalizedHeaders.length) {
    throw new TypeError("CSV headers must be unique.");
  }

  rows.forEach((row, index) => {
    if (row.length !== headers.length) {
      throw new TypeError(
        `CSV row ${index + 2} must contain exactly ${headers.length} columns.`,
      );
    }
  });

  if (rows.length > maxRows) {
    const rowLabel = maxRows === 1 ? "row" : "rows";
    throw new RangeError(
      `CSV file cannot contain more than ${maxRows} data ${rowLabel}.`,
    );
  }

  return { headers, rows };
}
