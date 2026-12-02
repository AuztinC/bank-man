import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { TransactionForm } from "@/app/dashboard/transactions/_components/transaction-form";

const { formActionMock, useActionStateMock } = vi.hoisted(() => ({
  formActionMock: vi.fn(),
  useActionStateMock: vi.fn(),
}));

vi.mock("react", async (importOriginal) => {
  const react = await importOriginal<typeof import("react")>();

  return {
    ...react,
    useActionState: useActionStateMock,
  };
});

const accounts = [
  { id: "account-1", name: "Everyday Checking" },
  { id: "account-2", name: "Emergency Savings" },
];
const maxTransactionDate = "2026-12-01";

describe("TransactionForm", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useActionStateMock.mockReturnValue([
      { error: null, success: null },
      formActionMock,
      false,
    ]);
  });

  it("renders the fields expected by transaction validation", () => {
    render(
      <TransactionForm
        accounts={accounts}
        maxTransactionDate={maxTransactionDate}
      />,
    );

    const form = screen.getByRole("form", { name: "Create a transaction" });
    const account = within(form).getByRole("combobox", { name: "Account" });
    const transactionType = within(form).getByRole("combobox", {
      name: "Transaction type",
    });
    const amount = within(form).getByRole("textbox", { name: "Amount" });
    const transactionDate = within(form).getByLabelText("Transaction date");
    const description = within(form).getByRole("textbox", {
      name: "Description",
    });
    const notes = within(form).getByRole("textbox", { name: "Notes" });

    expect(account).toHaveAttribute("name", "accountId");
    expect(account).toBeRequired();
    expect(
      within(account).getByRole("option", { name: "Everyday Checking" }),
    ).toHaveAttribute("value", "account-1");
    expect(
      within(account).getByRole("option", { name: "Emergency Savings" }),
    ).toHaveAttribute("value", "account-2");

    expect(transactionType).toHaveAttribute("name", "transactionType");
    expect(transactionType).toBeRequired();
    expect(
      within(transactionType).getByRole("option", { name: "Expense" }),
    ).toHaveAttribute("value", "expense");
    expect(
      within(transactionType).getByRole("option", { name: "Income" }),
    ).toHaveAttribute("value", "income");

    expect(amount).toHaveAttribute("name", "amount");
    expect(amount).toHaveAttribute("inputmode", "decimal");
    expect(amount).toHaveAttribute("placeholder", "0.00");
    expect(amount).toBeRequired();

    expect(transactionDate).toHaveAttribute("name", "transactionDate");
    expect(transactionDate).toHaveAttribute("type", "date");
    expect(transactionDate).toHaveAttribute("max", "2026-12-01");
    expect(transactionDate).toBeRequired();

    expect(description).toHaveAttribute("name", "description");
    expect(description).toHaveAttribute("maxlength", "200");
    expect(description).toBeRequired();

    expect(notes).toHaveAttribute("name", "notes");
    expect(notes).toHaveAttribute("maxlength", "1000");
    expect(notes).not.toBeRequired();

    expect(
      within(form).getByRole("button", { name: "Create transaction" }),
    ).toHaveAttribute("type", "submit");
  });

  it("prevents submission when there are no accounts", () => {
    render(
      <TransactionForm accounts={[]} maxTransactionDate={maxTransactionDate} />,
    );

    const form = screen.getByRole("form", { name: "Create a transaction" });

    expect(
      within(form).getByRole("combobox", { name: "Account" }),
    ).toBeDisabled();
    expect(
      within(form).getByRole("button", { name: "Create transaction" }),
    ).toBeDisabled();
    expect(
      within(form).getByText(
        "Create an account before recording your first transaction.",
      ),
    ).toBeInTheDocument();
  });

  it("locks transaction creation to a selected account", () => {
    render(
      <TransactionForm
        maxTransactionDate={maxTransactionDate}
        selectedAccount={{
          id: "11111111-1111-4111-8111-111111111111",
          name: "Everyday Checking",
        }}
      />,
    );

    const form = screen.getByRole("form", { name: "Create a transaction" });
    const accountId = form.querySelector('input[name="accountId"]');

    expect(within(form).getByText("Everyday Checking")).toBeInTheDocument();
    expect(
      within(form).queryByRole("combobox", { name: "Account" }),
    ).not.toBeInTheDocument();
    expect(accountId).toHaveAttribute("type", "hidden");
    expect(accountId).toHaveAttribute(
      "value",
      "11111111-1111-4111-8111-111111111111",
    );
    expect(
      within(form).getByRole("button", { name: "Create transaction" }),
    ).toBeEnabled();
  });

  it("announces validation and database errors", () => {
    useActionStateMock.mockReturnValue([
      { error: "Transaction amount must be greater than zero.", success: null },
      formActionMock,
      false,
    ]);

    render(
      <TransactionForm
        accounts={accounts}
        maxTransactionDate={maxTransactionDate}
      />,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Transaction amount must be greater than zero.",
    );
  });

  it("announces successful transaction creation", () => {
    useActionStateMock.mockReturnValue([
      { error: null, success: "Transaction created." },
      formActionMock,
      false,
    ]);

    render(
      <TransactionForm
        accounts={accounts}
        maxTransactionDate={maxTransactionDate}
      />,
    );

    expect(screen.getByRole("status")).toHaveTextContent(
      "Transaction created.",
    );
  });

  it("disables and relabels submission while pending", () => {
    useActionStateMock.mockReturnValue([
      { error: null, success: null },
      formActionMock,
      true,
    ]);

    render(
      <TransactionForm
        accounts={accounts}
        maxTransactionDate={maxTransactionDate}
      />,
    );

    expect(
      screen.getByRole("button", { name: "Creating transaction…" }),
    ).toBeDisabled();
  });
});
