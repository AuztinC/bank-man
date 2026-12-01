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
          },
          {
            id: "transaction-2",
            transaction_type: "expense",
            amount_cents: -2_500,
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
      "id, account_name, account_type, currency, opening_balance_cents, opening_balance_as_of, opening_balance_status, transactions(id, transaction_type, amount_cents)",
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

  it("renders not found when the account is missing or inaccessible", async () => {
    maybeSingleMock.mockResolvedValue({ data: null, error: null });

    await expect(AccountDetailPage({ params })).rejects.toThrow(
      "NEXT_NOT_FOUND",
    );
    expect(notFoundMock).toHaveBeenCalledOnce();
  });
});
