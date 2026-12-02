import { describe, expect, it } from "vitest";

import { getBusinessDate } from "./dates";

describe("getBusinessDate", () => {
  it("uses the New York calendar date before the UTC day boundary", () => {
    expect(getBusinessDate(new Date("2026-12-02T04:59:59Z"))).toBe(
      "2026-12-01",
    );
  });

  it("advances when the New York calendar day begins", () => {
    expect(getBusinessDate(new Date("2026-12-02T05:00:00Z"))).toBe(
      "2026-12-02",
    );
  });
});
