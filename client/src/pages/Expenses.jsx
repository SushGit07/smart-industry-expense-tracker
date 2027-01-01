import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  deleteExpense,
  getAllExpenses,
} from "../services/expenseService.js";

const categories = [
  "Raw Materials",
  "Electricity and Utilities",
  "Employee Expenses",
  "Transportation and Logistics",
  "Machinery Maintenance",
  "Packaging",
  "Miscellaneous",
];

const amountFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

export default function Expenses() {
  const [expenses, setExpenses] = useState([]);
  const [searchText, setSearchText] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [deletingId, setDeletingId] = useState("");
  const navigate = useNavigate();

  async function loadExpenses() {
    setIsLoading(true);
    setError("");

    try {
      const expenseList = await getAllExpenses();
      setExpenses(expenseList);
    } catch (requestError) {
      setError(requestError.message || "Unable to load expenses.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadExpenses();
  }, []);

  const filteredExpenses = useMemo(() => {
    const search = searchText.trim().toLowerCase();

    return expenses.filter((expense) => {
      const matchesName = expense.expenseName.toLowerCase().includes(search);
      const matchesCategory =
        !selectedCategory || expense.category === selectedCategory;

      return matchesName && matchesCategory;
    });
  }, [expenses, searchText, selectedCategory]);

  function handleEdit(expense) {
    navigate("/add-expense", { state: { expense } });
  }

  async function handleDelete(expense) {
    const confirmed = window.confirm(
      `Delete "${expense.expenseName}"? This action cannot be undone.`,
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(expense._id);
    setError("");

    try {
      await deleteExpense(expense._id);
      await loadExpenses();
    } catch (requestError) {
      setError(requestError.message || "Unable to delete expense.");
    } finally {
      setDeletingId("");
    }
  }

  return (
    <section className="placeholder-page expenses-page">
      <p className="eyebrow">WORKSPACE</p>
      <h1>Expenses</h1>
      <p className="page-subtitle">
        Review and manage recorded industrial expenses.
      </p>

      <div className="content-panel card expenses-panel">
        <div className="expenses-toolbar">
          <div>
            <p className="eyebrow">EXPENSE REGISTER</p>
            <h2>All Expenses</h2>
          </div>
          <span className="expense-count">
            {isLoading ? "Loading" : `${filteredExpenses.length} records`}
          </span>
        </div>

        <div className="row g-3 expenses-filters">
          <div className="col-12 col-md-7">
            <label className="visually-hidden" htmlFor="expense-search">
              Search by expense name
            </label>
            <input
              className="form-control"
              id="expense-search"
              type="search"
              placeholder="Search by expense name"
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
            />
          </div>
          <div className="col-12 col-md-5">
            <label className="visually-hidden" htmlFor="category-filter">
              Filter by category
            </label>
            <select
              className="form-select"
              id="category-filter"
              value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((category) => (
                <option value={category} key={category}>
                  {category}
                </option>
              ))}
            </select>
          </div>
        </div>

        {error && (
          <div className="alert alert-danger expenses-alert" role="alert">
            {error}
          </div>
        )}

        {isLoading ? (
          <div className="expenses-state" role="status">
            <div className="spinner-border spinner-border-sm" aria-hidden="true" />
            <span>Loading expenses...</span>
          </div>
        ) : error && expenses.length === 0 ? (
          <div className="expenses-state expenses-error-state">
            <h2>Expenses could not be loaded</h2>
            <p>Check that the backend is running, then try again.</p>
            <button
              className="btn btn-outline-primary btn-sm"
              type="button"
              onClick={loadExpenses}
            >
              Retry
            </button>
          </div>
        ) : filteredExpenses.length === 0 ? (
          <div className="expenses-state">
            <span className="empty-mark" aria-hidden="true">—</span>
            <h2>{expenses.length ? "No matching expenses" : "No expenses yet"}</h2>
            <p>
              {expenses.length
                ? "Try changing the search or category filter."
                : "Saved expenses will appear here."}
            </p>
          </div>
        ) : (
          <div className="table-responsive expenses-table-wrap">
            <table className="table align-middle expenses-table">
              <thead>
                <tr>
                  <th scope="col">Expense Name</th>
                  <th scope="col">Amount (₹)</th>
                  <th scope="col">Category</th>
                  <th scope="col">Date</th>
                  <th scope="col">Description</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredExpenses.map((expense) => (
                  <tr key={expense._id}>
                    <td className="expense-name-cell">{expense.expenseName}</td>
                    <td className="expense-amount-cell">
                      {amountFormatter.format(expense.amount)}
                    </td>
                    <td>
                      <span className="category-badge">{expense.category}</span>
                    </td>
                    <td>
                      {dateFormatter.format(new Date(expense.date))}
                    </td>
                    <td className="expense-description-cell">
                      {expense.description || "—"}
                    </td>
                    <td>
                      <div className="expense-actions">
                        <button
                          className="btn btn-sm btn-outline-primary"
                          type="button"
                          onClick={() => handleEdit(expense)}
                          aria-label={`Edit ${expense.expenseName}`}
                        >
                          Edit
                        </button>
                        <button
                          className="btn btn-sm btn-outline-danger"
                          type="button"
                          onClick={() => handleDelete(expense)}
                          disabled={deletingId === expense._id}
                          aria-label={`Delete ${expense.expenseName}`}
                        >
                          {deletingId === expense._id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
