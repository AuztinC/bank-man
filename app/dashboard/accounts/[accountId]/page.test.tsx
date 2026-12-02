import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AccountDetailPage from "@/app/dashboard/accounts/[accountId]/page";

const {
  createClientMock,
  eqMock,
  fromMock,
  isMock,
  maybeSingleMock,
  notFoundMock,
  selectMock,
} = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  eqMock: vi.fn(),
  fromMock: vi.fn(),
  isMock: vi.fn(),
  maybeSingleMock: vi.fn(),
  notFoundMock: vi.fn(),
  selectMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

vi.mock("next/navigation", () => ({
  notFound: notFoundMock,
}));

const params = Promise.resolve({
  accountId: "11111111-1111-4111-8111-111111111111",
});

describe("AccountDetailPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    maybeSingleMock.mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        account_name: "Everyday Checking",
        account_type: "checking",
        currency: "USD",
        opening_balance_cents: 10_000,
        opening_balance_as_of: "2026-11-01",
        opening_balance_status: "unverified",
        transactions: [
          {
            id: "transaction-1",
            transaction_type: "income",
            amount_cents: 5_000,
            transaction_date: "2026-11-18",
            description: "Paycheck",
            notes: null,
            created_at: "2026-11-18T12:00:00Z",
          },
          {
            id: "transaction-2",
            transaction_type: "expense",
            amount_cents: -2_500,
            transaction_date: "2026-11-19",
            description: "Groceries",
            notes: "Weekly shop",
            created_at: "2026-11-19T12:00:00Z",
          },
        ],
      },
      error: null,
    });
    isMock.mockReturnValue({ maybeSingle: maybeSingleMock });
    eqMock.mockReturnValue({ is: isMock });
    selectMock.mockReturnValue({ eq: eqMock });
    fromMock.mockReturnValue({ select: selectMock });
    createClientMock.mockResolvedValue({ from: fromMock });
    notFoundMock.mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
  });

  it("loads the selected active account and its transaction amounts", async () => {
    render(await AccountDetailPage({ params }));

    expect(fromMock).toHaveBeenCalledWith("accounts");
    expect(selectMock).toHaveBeenCalledWith(
      "id, account_name, account_type, currency, opening_balance_cents, opening_balance_as_of, opening_balance_status, transactions(id, transaction_type, amount_cents, transaction_date, description, notes, created_at)",
    );
    expect(eqMock).toHaveBeenCalledWith(
      "id",
      "11111111-1111-4111-8111-111111111111",
    );
    expect(isMock).toHaveBeenCalledWith("archived_at", null);
  });

  it("shows account statistics calculated from signed transactions", async () => {
    render(await AccountDetailPage({ params }));

    expect(
      screen.getByRole("heading", { level: 1, name: "Everyday Checking" }),
    ).toBeInTheDocument();

    const statistics = screen.getByRole("region", {
      name: "Account statistics",
    });

    expect(within(statistics).getByText("Current balance")).toBeInTheDocument();
    expect(within(statistics).getByText("$125.00")).toBeInTheDocument();
    expect(within(statistics).getByText("Total income")).toBeInTheDocument();
    expect(within(statistics).getByText("$50.00")).toBeInTheDocument();
    expect(within(statistics).getByText("Total expenses")).toBeInTheDocument();
    expect(within(statistics).getByText("$25.00")).toBeInTheDocument();
    expect(within(statistics).getByText("Transactions")).toBeInTheDocument();
    expect(within(statistics).getByText("2")).toBeInTheDocument();
  });

  it("shows a negative current balance without clamping it to zero", async () => {
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        account_name: "Everyday Checking",
        account_type: "checking",
        currency: "USD",
        opening_balance_cents: 0,
        opening_balance_as_of: "2026-11-01",
        opening_balance_status: "unverified",
        transactions: [
          {
            id: "transaction-1",
            transaction_type: "expense",
            amount_cents: -4_250,
            transaction_date: "2026-11-19",
            description: "Groceries",
            notes: null,
            created_at: "2026-11-19T12:00:00Z",
          },
        ],
      },
      error: null,
    });

    render(await AccountDetailPage({ params }));

    const currentBalance = screen
      .getByText("Current balance")
      .closest("article");

    expect(currentBalance).not.toBeNull();
    expect(within(currentBalance!).getByText("-$42.50")).toBeInTheDocument();
    expect(
      within(currentBalance!).queryByText("$0.00"),
    ).not.toBeInTheDocument();
  });

  it("locks the transaction form to the selected account", async () => {
    render(await AccountDetailPage({ params }));

    const form = screen.getByRole("form", { name: "Create a transaction" });

    expect(
      within(form).queryByRole("combobox", { name: "Account" }),
    ).not.toBeInTheDocument();
    expect(form.querySelector('input[name="accountId"]')).toHaveAttribute(
      "value",
      "11111111-1111-4111-8111-111111111111",
    );
  });

  it("renders account transactions newest first", async () => {
    render(await AccountDetailPage({ params }));

    const table = screen.getByRole("table", {
      name: "Account transactions",
    });
    const rows = within(table).getAllByRole("row");

    expect(rows).toHaveLength(4);
    expect(within(rows[1]).getByText("Groceries")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Weekly shop")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Expense")).toBeInTheDocument();
    expect(within(rows[1]).getByText("-$25.00")).toBeInTheDocument();
    expect(within(rows[1]).getByText("November 19, 2026")).toHaveAttribute(
      "datetime",
      "2026-11-19",
    );

    expect(within(rows[2]).getByText("Paycheck")).toBeInTheDocument();
    expect(within(rows[2]).getByText("Income")).toBeInTheDocument();
    expect(within(rows[2]).getByText("+$50.00")).toBeInTheDocument();

    expect(within(rows[3]).getByText("Opening balance")).toBeInTheDocument();
    expect(within(rows[3]).getByText("Unverified")).toBeInTheDocument();
    expect(within(rows[3]).getByText("+$100.00")).toBeInTheDocument();
    expect(within(rows[3]).getByText("November 1, 2026")).toHaveAttribute(
      "datetime",
      "2026-11-01",
    );
  });

  it("shows a zero opening balance before any transactions exist", async () => {
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        account_name: "Everyday Checking",
        account_type: "checking",
        currency: "USD",
        opening_balance_cents: 0,
        opening_balance_as_of: "2026-11-01",
        opening_balance_status: "unverified",
        transactions: [],
      },
      error: null,
    });

    render(await AccountDetailPage({ params }));

    const table = screen.getByRole("table", {
      name: "Account transactions",
    });
    const rows = within(table).getAllByRole("row");

    expect(rows).toHaveLength(2);
    expect(within(rows[1]).getByText("Opening balance")).toBeInTheDocument();
    expect(within(rows[1]).getByText("$0.00")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "No transactions yet" }),
    ).not.toBeInTheDocument();
  });

  it("preserves the sign of a negative opening balance", async () => {
    maybeSingleMock.mockResolvedValue({
      data: {
        id: "11111111-1111-4111-8111-111111111111",
        account_name: "Everyday Checking",
        account_type: "checking",
        currency: "USD",
        opening_balance_cents: -10_000,
        opening_balance_as_of: "2026-11-01",
        opening_balance_status: "verified",
        transactions: [],
      },
      error: null,
    });

    render(await AccountDetailPage({ params }));

    const table = screen.getByRole("table", {
      name: "Account transactions",
    });
    const openingBalanceRow = within(table).getAllByRole("row")[1];

    expect(within(openingBalanceRow).getByText("-$100.00")).toBeInTheDocument();
    expect(within(openingBalanceRow).getByText("Verified")).toBeInTheDocument();
  });

  it("renders not found when the account is missing or inaccessible", async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: null });

    await expect(AccountDetailPage({ params })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(notFoundMock).toHaveBeenCalledOnce();
  });
});
