import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import TransactionsPage from "@/app/dashboard/transactions/page";

const {
  createClientMock,
  fromMock,
  transactionCreatedOrderMock,
  transactionDateOrderMock,
  transactionSelectMock,
} = vi.hoisted(() => ({
  createClientMock: vi.fn(),
  fromMock: vi.fn(),
  transactionCreatedOrderMock: vi.fn(),
  transactionDateOrderMock: vi.fn(),
  transactionSelectMock: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: createClientMock,
}));

describe("TransactionsPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();

    transactionCreatedOrderMock.mockResolvedValue({ data: [], error: null });
    transactionDateOrderMock.mockReturnValue({
      order: transactionCreatedOrderMock,
    });
    transactionSelectMock.mockReturnValue({
      order: transactionDateOrderMock,
    });
    fromMock.mockReturnValue({ select: transactionSelectMock });
    createClientMock.mockResolvedValue({ from: fromMock });
  });

  it("introduces transaction history without a global creation form", async () => {
    render(await TransactionsPage());

    expect(
      screen.getByRole("heading", { level: 1, name: "Transactions" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("form", { name: "Create a transaction" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", {
        name: "Choose an account to add a transaction",
      }),
    ).toHaveAttribute("href", "/dashboard/accounts");
    expect(fromMock).not.toHaveBeenCalledWith("accounts");
  });

  it("loads transactions newest first with their account names", async () => {
    render(await TransactionsPage());

    expect(fromMock).toHaveBeenCalledWith("transactions");
    expect(transactionSelectMock).toHaveBeenCalledWith(
      "id, transaction_type, amount_cents, transaction_date, description, notes, accounts(account_name)",
    );
    expect(transactionDateOrderMock).toHaveBeenCalledWith("transaction_date", {
      ascending: false,
    });
    expect(transactionCreatedOrderMock).toHaveBeenCalledWith("created_at", {
      ascending: false,
    });
  });

  it("renders persisted transactions in an accessible table", async () => {
    transactionCreatedOrderMock.mockResolvedValue({
      data: [
        {
          id: "transaction-1",
          transaction_type: "expense",
          amount_cents: -4_250,
          transaction_date: "2026-11-19",
          description: "Groceries",
          notes: "Weekly shop",
          accounts: { account_name: "Everyday Checking" },
        },
        {
          id: "transaction-2",
          transaction_type: "income",
          amount_cents: 100_000,
          transaction_date: "2026-11-18",
          description: "Paycheck",
          notes: null,
          accounts: { account_name: "Everyday Checking" },
        },
      ],
      error: null,
    });

    render(await TransactionsPage());

    const table = screen.getByRole("table", { name: "Your transactions" });
    const rows = within(table).getAllByRole("row");

    expect(rows).toHaveLength(3);
    expect(within(rows[1]).getByText("Groceries")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Weekly shop")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Everyday Checking")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Expense")).toBeInTheDocument();
    expect(within(rows[1]).getByText("-$42.50")).toBeInTheDocument();
    expect(within(rows[1]).getByText("November 19, 2026")).toHaveAttribute(
      "datetime",
      "2026-11-19",
    );
    expect(within(rows[2]).getByText("+$1,000.00")).toBeInTheDocument();
  });

  it("falls back safely when a transaction has no related account", async () => {
    transactionCreatedOrderMock.mockResolvedValue({
      data: [
        {
          id: "transaction-1",
          transaction_type: "expense",
          amount_cents: -4_250,
          transaction_date: "2026-11-19",
          description: "Groceries",
          notes: null,
          accounts: null,
        },
      ],
      error: null,
    });

    render(await TransactionsPage());

    expect(screen.getByText("Unknown account")).toBeInTheDocument();
  });

  it("shows a useful empty transaction state", async () => {
    render(await TransactionsPage());

    expect(
      screen.getByRole("heading", { name: "No transactions yet" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Create your first transaction to start account history.",
      ),
    ).toBeInTheDocument();
  });

  it("shows a safe transaction loading error", async () => {
    transactionCreatedOrderMock.mockResolvedValue({
      data: null,
      error: new Error("relation public.transactions does not exist"),
    });

    render(await TransactionsPage());

    expect(screen.getByRole("alert")).toHaveTextContent(
      "We couldn't load your transactions. Please try again.",
    );
    expect(
      screen.queryByText("relation public.transactions does not exist"),
    ).not.toBeInTheDocument();
  });
});
