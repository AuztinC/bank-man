import Link from "next/link";
import { notFound } from "next/navigation";

import { TransactionForm } from "@/app/dashboard/transactions/_components/transaction-form";
import { getBusinessDate } from "@/lib/dates";
import { formatCents, sumCents } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

type AccountTransaction = {
  id: string;
  transaction_type: "income" | "expense";
  amount_cents: number;
  transaction_date: string;
  description: string;
  notes: string | null;
  created_at: string;
};

type AccountRow = {
  id: string;
  account_name: string;
  account_type: string;
  currency: string;
  opening_balance_cents: number;
  opening_balance_as_of: string;
  opening_balance_status: string;
  transactions: AccountTransaction[];
};

function titleCase(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(new Date(`${value}T00:00:00Z`));
}

export default async function AccountDetailPage({
  params,
}: {
  params: Promise<{ accountId: string }>;
}) {
  const { accountId } = await params;
  const maxTransactionDate = getBusinessDate();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("accounts")
    .select(
      "id, account_name, account_type, currency, opening_balance_cents, opening_balance_as_of, opening_balance_status, transactions(id, transaction_type, amount_cents, transaction_date, description, notes, created_at)",
    )
    .eq("id", accountId)
    .is("archived_at", null)
    .maybeSingle();

  if (error || !data) {
    notFound();
  }

  const account = data as AccountRow;
  const income = sumCents(
    account.transactions
      .filter((transaction) => transaction.transaction_type === "income")
      .map((transaction) => transaction.amount_cents),
  );
  const expenses = Math.abs(
    sumCents(
      account.transactions
        .filter((transaction) => transaction.transaction_type === "expense")
        .map((transaction) => transaction.amount_cents),
    ),
  );
  const currentBalance = sumCents([
    account.opening_balance_cents,
    ...account.transactions.map((transaction) => transaction.amount_cents),
  ]);
  const transactions = [...account.transactions].sort((left, right) => {
    const dateComparison = right.transaction_date.localeCompare(
      left.transaction_date,
    );

    return dateComparison !== 0
      ? dateComparison
      : right.created_at.localeCompare(left.created_at);
  });

  const statistics = [
    { label: "Current balance", value: formatCents(currentBalance) },
    { label: "Total income", value: formatCents(income) },
    { label: "Total expenses", value: formatCents(expenses) },
    { label: "Transactions", value: account.transactions.length.toString() },
  ];

  return (
    <div className="space-y-8">
      <header>
        <Link
          href="/dashboard/accounts"
          className="text-sm font-medium text-accent underline-offset-4 hover:underline"
        >
          Back to accounts
        </Link>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">
          {account.account_name}
        </h1>
        <p className="mt-2 text-sm text-muted sm:text-base">
          {titleCase(account.account_type)} · {account.currency}
        </p>
      </header>

      <section aria-labelledby="account-statistics-heading">
        <h2 id="account-statistics-heading" className="sr-only">
          Account statistics
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {statistics.map((statistic) => (
            <article
              key={statistic.label}
              className="rounded-2xl border border-line bg-surface p-5 shadow-[0_12px_40px_rgba(64,55,43,0.06)]"
            >
              <h3 className="text-sm font-medium text-muted">
                {statistic.label}
              </h3>
              <p className="mt-3 text-2xl font-semibold tracking-tight">
                {statistic.value}
              </p>
            </article>
          ))}
        </div>
      </section>

      <section
        aria-labelledby="account-transactions-heading"
        className="rounded-2xl border border-line bg-surface p-5 shadow-[0_12px_40px_rgba(64,55,43,0.06)] sm:p-6"
      >
        <h2 id="account-transactions-heading" className="text-lg font-semibold">
          Account transactions
        </h2>
        <p className="mt-1 text-sm text-muted">
          Account history, newest first.
        </p>

        <div className="mt-6 overflow-x-auto">
          <table
            aria-label="Account transactions"
            className="w-full min-w-144 border-collapse text-left text-sm"
          >
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th scope="col" className="px-3 py-3 font-semibold">
                  Description
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Date
                </th>
                <th scope="col" className="px-3 py-3 font-semibold">
                  Type
                </th>
                <th scope="col" className="px-3 py-3 text-right font-semibold">
                  Amount
                </th>
              </tr>
            </thead>
            <tbody>
              {transactions.map((transaction) => (
                <tr
                  key={transaction.id}
                  className="border-b border-line/70 last:border-b-0"
                >
                  <th scope="row" className="px-3 py-4 font-semibold">
                    {transaction.description}
                    {transaction.notes && (
                      <span className="mt-1 block text-xs font-normal text-muted">
                        {transaction.notes}
                      </span>
                    )}
                  </th>
                  <td className="px-3 py-4 text-muted">
                    <time dateTime={transaction.transaction_date}>
                      {formatDate(transaction.transaction_date)}
                    </time>
                  </td>
                  <td className="px-3 py-4 text-muted">
                    {titleCase(transaction.transaction_type)}
                  </td>
                  <td className="px-3 py-4 text-right font-semibold tabular-nums">
                    {transaction.amount_cents > 0 ? "+" : ""}
                    {formatCents(transaction.amount_cents)}
                  </td>
                </tr>
              ))}
              <tr className="border-b border-line/70 last:border-b-0">
                <th scope="row" className="px-3 py-4 font-semibold">
                  Account opened
                  <span className="mt-1 block text-xs font-normal text-muted">
                    {titleCase(account.opening_balance_status)}
                  </span>
                </th>
                <td className="px-3 py-4 text-muted">
                  <time dateTime={account.opening_balance_as_of}>
                    {formatDate(account.opening_balance_as_of)}
                  </time>
                </td>
                <td className="px-3 py-4 text-muted">Opening balance</td>
                <td className="px-3 py-4 text-right font-semibold tabular-nums">
                  {account.opening_balance_cents > 0 ? "+" : ""}
                  {formatCents(account.opening_balance_cents)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section
        aria-labelledby="create-account-transaction-heading"
        className="max-w-2xl rounded-2xl border border-line bg-surface p-5 shadow-[0_12px_40px_rgba(64,55,43,0.06)] sm:p-6"
      >
        <h2
          id="create-account-transaction-heading"
          className="text-lg font-semibold"
        >
          Create a transaction
        </h2>
        <p className="mt-1 text-sm leading-6 text-muted">
          This transaction will be recorded in {account.account_name}.
        </p>
        <TransactionForm
          maxTransactionDate={maxTransactionDate}
          selectedAccount={{ id: account.id, name: account.account_name }}
        />
      </section>
    </div>
  );
}
