import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  createExpense,
  updateExpense,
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

const initialForm = {
  expenseName: "",
  amount: "",
  category: "",
  date: "",
  description: "",
};

export default function AddExpense() {
  const location = useLocation();
  const navigate = useNavigate();
  const editingExpense = location.state?.expense;
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState({ type: "", message: "" });
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!editingExpense) {
      setForm(initialForm);
      return;
    }

    setForm({
      expenseName: editingExpense.expenseName || "",
      amount: String(editingExpense.amount ?? ""),
      category: editingExpense.category || "",
      date: editingExpense.date
        ? new Date(editingExpense.date).toISOString().slice(0, 10)
        : "",
      description: editingExpense.description || "",
    });
  }, [editingExpense]);

  function handleChange(event) {
    const { name, value } = event.target;
    setForm((currentForm) => ({ ...currentForm, [name]: value }));
    setErrors((currentErrors) => ({ ...currentErrors, [name]: "" }));
    setStatus({ type: "", message: "" });
  }

  function validateForm() {
    const nextErrors = {};

    if (!form.expenseName.trim()) {
      nextErrors.expenseName = "Enter an expense name.";
    }

    const amount = Number(form.amount);
    if (!form.amount || !Number.isFinite(amount) || amount <= 0) {
      nextErrors.amount = "Enter an amount greater than zero.";
    }

    if (!form.category) {
      nextErrors.category = "Choose an expense category.";
    }

    if (!form.date) {
      nextErrors.date = "Choose the expense date.";
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (isSaving) {
      return;
    }

    setStatus({ type: "", message: "" });

    if (!validateForm()) {
      return;
    }

    setIsSaving(true);

    try {
      const expenseData = {
        ...form,
        expenseName: form.expenseName.trim(),
        amount: Number(form.amount),
        description: form.description.trim(),
      };

      if (editingExpense) {
        await updateExpense(editingExpense._id, expenseData);
        navigate("/expenses");
        return;
      }

      await createExpense(expenseData);

      setForm(initialForm);
      setErrors({});
      setStatus({
        type: "success",
        message: "Expense saved successfully.",
      });
    } catch (error) {
      setStatus({
        type: "error",
        message: error.message || "Unable to save the expense. Please try again.",
      });
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <section className="placeholder-page add-expense-page">
      <p className="eyebrow">WORKSPACE</p>
      <h1>Add Expense</h1>
      <p className="page-subtitle">
        {editingExpense
          ? "Update the selected industrial expense."
          : "Record an expense for your industrial operations."}
      </p>

      <div className="content-panel card expense-form-panel">
        <div className="form-panel-heading">
          <div>
            <p className="eyebrow">EXPENSE DETAILS</p>
            <h2>{editingExpense ? "Edit expense information" : "Enter expense information"}</h2>
          </div>
          <span className="required-note">* Required fields</span>
        </div>

        {status.message && (
          <div
            className={`alert ${
              status.type === "success" ? "alert-success" : "alert-danger"
            }`}
            role="status"
          >
            {status.message}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="row g-3">
            <div className="col-12 col-md-6">
              <label className="form-label" htmlFor="expenseName">
                Expense Name <span className="required-star">*</span>
              </label>
              <input
                className={`form-control${errors.expenseName ? " is-invalid" : ""}`}
                id="expenseName"
                name="expenseName"
                type="text"
                placeholder="e.g. Raw material purchase"
                value={form.expenseName}
                onChange={handleChange}
                aria-describedby={errors.expenseName ? "expenseNameError" : undefined}
              />
              {errors.expenseName && (
                <div className="invalid-feedback" id="expenseNameError">
                  {errors.expenseName}
                </div>
              )}
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label" htmlFor="amount">
                Amount (₹) <span className="required-star">*</span>
              </label>
              <div className="input-group">
                <span className="input-group-text">₹</span>
                <input
                  className={`form-control${errors.amount ? " is-invalid" : ""}`}
                  id="amount"
                  name="amount"
                  type="number"
                  min="0.01"
                  step="0.01"
                  placeholder="Enter amount"
                  value={form.amount}
                  onChange={handleChange}
                  aria-describedby={errors.amount ? "amountError" : undefined}
                />
                {errors.amount && (
                  <div className="invalid-feedback" id="amountError">
                    {errors.amount}
                  </div>
                )}
              </div>
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label" htmlFor="category">
                Category <span className="required-star">*</span>
              </label>
              <select
                className={`form-select${errors.category ? " is-invalid" : ""}`}
                id="category"
                name="category"
                value={form.category}
                onChange={handleChange}
                aria-describedby={errors.category ? "categoryError" : undefined}
              >
                <option value="">Select a category</option>
                {categories.map((category) => (
                  <option value={category} key={category}>
                    {category}
                  </option>
                ))}
              </select>
              {errors.category && (
                <div className="invalid-feedback" id="categoryError">
                  {errors.category}
                </div>
              )}
            </div>

            <div className="col-12 col-md-6">
              <label className="form-label" htmlFor="date">
                Date <span className="required-star">*</span>
              </label>
              <input
                className={`form-control${errors.date ? " is-invalid" : ""}`}
                id="date"
                name="date"
                type="date"
                value={form.date}
                onChange={handleChange}
                aria-describedby={errors.date ? "dateError" : undefined}
              />
              {errors.date && (
                <div className="invalid-feedback" id="dateError">
                  {errors.date}
                </div>
              )}
            </div>

            <div className="col-12">
              <label className="form-label" htmlFor="description">
                Description <span className="optional-note">(Optional)</span>
              </label>
              <textarea
                className="form-control"
                id="description"
                name="description"
                rows="4"
                placeholder="Add any useful details about this expense"
                value={form.description}
                onChange={handleChange}
              />
            </div>
          </div>

          <div className="form-actions">
            <button
              className="btn btn-primary expense-submit-button"
              type="submit"
              disabled={isSaving}
            >
              {isSaving
                ? editingExpense
                  ? "Updating..."
                  : "Saving..."
                : editingExpense
                  ? "Update Expense"
                  : "Save Expense"}
            </button>
          </div>
        </form>
      </div>
    </section>
  );
}
