import { describe, expect, it } from "vitest";

import { parseTransactionCsv } from "./csv";

describe("parseTransactionCsv", () => {
  it.each([
    [
      "line-feed endings",
      "Date,Description,Amount\n2026-11-19,Groceries,42.50\n",
    ],
    [
      "carriage-return line-feed endings",
      "Date,Description,Amount\r\n2026-11-19,Groceries,42.50\r\n",
    ],
  ])("parses %s into headers and raw rows", (_label, csv) => {
    expect(parseTransactionCsv(csv)).toEqual({
      headers: ["Date", "Description", "Amount"],
      rows: [["2026-11-19", "Groceries", "42.50"]],
    });
  });

  it("handles quoted commas, escaped quotes, and multiline fields", () => {
    const csv = [
      "Date,Description,Notes,Amount",
      '2026-11-19,"Market, Downtown","He said ""weekly shop""\nand paid",42.50',
    ].join("\n");

    expect(parseTransactionCsv(csv)).toEqual({
      headers: ["Date", "Description", "Notes", "Amount"],
      rows: [
        [
          "2026-11-19",
          "Market, Downtown",
          'He said "weekly shop"\nand paid',
          "42.50",
        ],
      ],
    });
  });

  it("strips a UTF-8 byte-order mark from the first header", () => {
    expect(
      parseTransactionCsv(
        "\uFEFFDate,Description,Amount\n2026-11-19,Groceries,42.50",
      ).headers,
    ).toEqual(["Date", "Description", "Amount"]);
  });

  it("ignores blank rows while preserving empty cells", () => {
    const csv = [
      "Date,Description,Notes,Amount",
      "2026-11-19,Groceries,,42.50",
      "   ",
      "2026-11-20,Paycheck,,1000.00",
      "",
    ].join("\n");

    expect(parseTransactionCsv(csv).rows).toEqual([
      ["2026-11-19", "Groceries", "", "42.50"],
      ["2026-11-20", "Paycheck", "", "1000.00"],
    ]);
  });

  it.each([
    ["an empty file", "", "CSV file is empty."],
    ["a whitespace-only file", "  \n\t", "CSV file is empty."],
    [
      "a blank header",
      "Date,,Amount\n2026-11-19,Groceries,42.50",
      "CSV headers cannot be blank.",
    ],
    [
      "duplicate headers ignoring case and whitespace",
      "Date, Description ,description\n2026-11-19,Groceries,Food",
      "CSV headers must be unique.",
    ],
    [
      "a short row",
      "Date,Description,Amount\n2026-11-19,Groceries",
      "CSV row 2 must contain exactly 3 columns.",
    ],
    [
      "a long row",
      "Date,Description,Amount\n2026-11-19,Groceries,42.50,Extra",
      "CSV row 2 must contain exactly 3 columns.",
    ],
    [
      "malformed quoting",
      'Date,Description,Amount\n2026-11-19,"Groceries,42.50',
      "CSV contains malformed quoted fields.",
    ],
  ])("rejects %s", (_label, csv, message) => {
    expect(() => parseTransactionCsv(csv)).toThrow(message);
  });

  it("rejects a file that exceeds the configured row limit", () => {
    const csv = [
      "Date,Description,Amount",
      "2026-11-19,Groceries,42.50",
      "2026-11-20,Paycheck,1000.00",
    ].join("\n");

    expect(() => parseTransactionCsv(csv, { maxRows: 1 })).toThrow(
      "CSV file cannot contain more than 1 data row.",
    );
  });

  it.each([0, -1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects an invalid maximum row count: %j",
    (maxRows) => {
      expect(() =>
        parseTransactionCsv("Date,Description,Amount", { maxRows }),
      ).toThrow("Maximum CSV row count must be a positive integer.");
    },
  );
});
