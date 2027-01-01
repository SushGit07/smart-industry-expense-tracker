import { useCallback, useEffect, useMemo, useState } from "react";
import SummaryCard from "../components/SummaryCard.jsx";
import {
  EXPENSES_CHANGED_EVENT,
  getAllExpenses,
} from "../services/expenseService.js";

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

function EmptyState({ title, children }) {
  return (
    <div className="empty-state">
      <span className="empty-mark" aria-hidden="true">—</span>
      <h3>{title}</h3>
      <p>{children}</p>
    </div>
  );
}

function CategoryChart({ categories }) {
  if (categories.length === 0) {
    return (
      <EmptyState title="No category data yet">
        Category spending will appear when expenses have been recorded.
      </EmptyState>
    );
  }

  const total = categories.reduce((sum, item) => sum + item.amount, 0);
  let runningPercent = 0;
  const colors = [
    "#1d9a91",
    "#3176a8",
    "#68b9ac",
    "#294b68",
    "#a8d7ce",
    "#7693a8",
    "#d3a76c",
    "#879a79",
  ];
  const segments = categories.map((item, index) => {
    const start = runningPercent;
    runningPercent += (item.amount / total) * 100;
    return `${colors[index % colors.length]} ${start}% ${runningPercent}%`;
  });

  return (
    <div className="category-chart">
      <div
        className="category-donut"
        role="img"
        aria-label={`Category spending breakdown totaling ${currencyFormatter.format(total)}`}
        style={{ background: `conic-gradient(${segments.join(", ")})` }}
      >
        <div className="category-donut-center">
          <span>Total spend</span>
          <strong>{currencyFormatter.format(total)}</strong>
        </div>
      </div>
      <ul className="category-legend">
        {categories.map((item, index) => (
          <li key={item.category}>
            <span
              className="category-legend-dot"
              style={{ backgroundColor: colors[index % colors.length] }}
              aria-hidden="true"
            />
            <span className="category-legend-name">{item.category}</span>
            <strong>{currencyFormatter.format(item.amount)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Dashboard() {
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const loadExpenses = useCallback(async () => {
    setIsLoading(true);
    setError("");

    try {
      const records = await getAllExpenses();
      setExpenses(records);
    } catch (requestError) {
      setError(requestError.message || "Unable to load dashboard expenses.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadExpenses();
    window.addEventListener(EXPENSES_CHANGED_EVENT, loadExpenses);

    return () => {
      window.removeEventListener(EXPENSES_CHANGED_EVENT, loadExpenses);
    };
  }, [loadExpenses]);

  const summary = useMemo(() => {
    const now = new Date();
    const monthlyExpenses = expenses
      .filter((expense) => {
        const expenseDate = new Date(expense.date);
        return (
          expenseDate.getFullYear() === now.getFullYear() &&
          expenseDate.getMonth() === now.getMonth()
        );
      })
      .reduce((total, expense) => total + Number(expense.amount), 0);

    const categoryTotals = expenses.reduce((totals, expense) => {
      totals.set(
        expense.category,
        (totals.get(expense.category) || 0) + Number(expense.amount),
      );
      return totals;
    }, new Map());

    const categories = [...categoryTotals.entries()]
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);

    const recentExpenses = [...expenses]
      .sort((a, b) => new Date(b.date) - new Date(a.date))
      .slice(0, 5);

    return {
      totalExpenses: expenses.reduce(
        (total, expense) => total + Number(expense.amount),
        0,
      ),
      monthlyExpenses,
      transactionCount: expenses.length,
      recentExpenses,
      categories,
    };
  }, [expenses]);

  const summaryCards = [
    {
      label: "Total Expenses",
      mark: "$",
      note: "Across all recorded expenses",
      value: isLoading || error ? null : currencyFormatter.format(summary.totalExpenses),
      isCurrency: true,
    },
    {
      label: "Monthly Expenses",
      mark: "M",
      note: "Based on the expense date",
      value: isLoading || error
        ? null
        : currencyFormatter.format(summary.monthlyExpenses),
      isCurrency: true,
    },
    {
      label: "Total Transactions",
      mark: "#",
      note: "Recorded expense entries",
      value: isLoading || error ? null : summary.transactionCount,
      isCurrency: false,
    },
  ];

  return (
    <div className="dashboard-page container-fluid px-0">
      <header className="page-header">
        <div>
          <p className="eyebrow">OVERVIEW</p>
          <h1>Smart Industry Expense Tracker</h1>
          <p className="page-subtitle">
            Monitor and manage your industrial expenses.
          </p>
        </div>
        <div className="header-status">
          <span className="status-dot" aria-hidden="true" />
          <span>Workspace overview</span>
        </div>
      </header>

      {error && (
        <div className="alert alert-danger dashboard-alert" role="alert">
          <span>{error}</span>
          <button
            className="btn btn-sm btn-outline-danger"
            type="button"
            onClick={loadExpenses}
          >
            Retry
          </button>
        </div>
      )}

      <section className="summary-grid row g-3" aria-label="Expense summary">
        {summaryCards.map((card) => (
          <div className="col-12 col-md-4" key={card.label}>
            <SummaryCard {...card} />
          </div>
        ))}
      </section>

      <div className="dashboard-grid row g-3">
        <section className="content-panel card col-12 col-lg-7 recent-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">ACTIVITY</p>
              <h2>Recent Expenses</h2>
            </div>
            <span className="panel-caption">Latest 5 entries</span>
          </div>

          {isLoading ? (
            <div className="dashboard-state" role="status">
              <span className="spinner-border spinner-border-sm" aria-hidden="true" />
              Loading recent expenses...
            </div>
          ) : error ? (
            <EmptyState title="Recent expenses unavailable">
              Retry after checking the backend connection.
            </EmptyState>
          ) : summary.recentExpenses.length === 0 ? (
            <EmptyState title="No expenses yet">
              Once expenses are recorded, your latest activity will show here.
            </EmptyState>
          ) : (
            <div className="recent-expense-list">
              {summary.recentExpenses.map((expense) => (
                <article className="recent-expense-row" key={expense._id}>
                  <div className="recent-expense-info">
                    <strong>{expense.expenseName}</strong>
                    <span>{expense.category}</span>
                  </div>
                  <div className="recent-expense-amount">
                    <strong>{currencyFormatter.format(expense.amount)}</strong>
                    <span>{dateFormatter.format(new Date(expense.date))}</span>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="content-panel card col-12 col-lg-5 categories-panel">
          <div className="panel-heading">
            <div>
              <p className="eyebrow">BREAKDOWN</p>
              <h2>Expense Categories</h2>
            </div>
            <span className="panel-caption">By category</span>
          </div>

          {isLoading ? (
            <div className="dashboard-state" role="status">
              <span className="spinner-border spinner-border-sm" aria-hidden="true" />
              Loading categories...
            </div>
          ) : error ? (
            <EmptyState title="Category data unavailable">
              Retry after checking the backend connection.
            </EmptyState>
          ) : (
            <CategoryChart categories={summary.categories} />
          )}
        </section>
      </div>

      <section className="insights-placeholder">
        <div className="insights-icon" aria-hidden="true">AI</div>
        <div>
          <h2>AI Insights</h2>
          <p>Smart spending insights will be available here in a future update.</p>
        </div>
        <span className="coming-soon">COMING SOON</span>
      </section>

      <footer className="page-footer">
        <span>Smart Industry Expense Tracker</span>
        <span>Industrial expense overview</span>
      </footer>
    </div>
  );
}
