export function getDateRange(preset, customStart = "", customEnd = "", today = new Date()) {
  const startOfDay = (date) => {
    const result = new Date(date);
    result.setHours(0, 0, 0, 0);
    return result;
  };
  const endOfDay = (date) => {
    const result = new Date(date);
    result.setHours(23, 59, 59, 999);
    return result;
  };
  const currentDay = startOfDay(today);
  let start;
  let end = endOfDay(today);

  switch (preset) {
    case "today":
      start = currentDay;
      break;
    case "this-week": {
      start = new Date(currentDay);
      const daysSinceMonday = (start.getDay() + 6) % 7;
      start.setDate(start.getDate() - daysSinceMonday);
      break;
    }
    case "this-month":
      start = new Date(today.getFullYear(), today.getMonth(), 1);
      break;
    case "last-month":
      start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      end = endOfDay(new Date(today.getFullYear(), today.getMonth(), 0));
      break;
    case "this-year":
      start = new Date(today.getFullYear(), 0, 1);
      break;
    case "custom":
      start = customStart ? startOfDay(new Date(`${customStart}T00:00:00`)) : null;
      end = customEnd ? endOfDay(new Date(`${customEnd}T00:00:00`)) : null;
      break;
    default:
      start = null;
      end = null;
  }

  return { start, end };
}

export function filterExpenses(expenses, { range, category = "" }) {
  return expenses.filter((expense) => {
    const expenseDate = new Date(expense.date);
    const matchesDate =
      (!range.start || expenseDate >= range.start) &&
      (!range.end || expenseDate <= range.end);
    const matchesCategory = !category || expense.category === category;
    return matchesDate && matchesCategory;
  });
}

export function calculateSummary(expenses, now = new Date()) {
  const total = expenses.reduce((sum, expense) => sum + Number(expense.amount), 0);
  const monthlyTotal = expenses
    .filter((expense) => {
      const date = new Date(expense.date);
      return date.getFullYear() === now.getFullYear() && date.getMonth() === now.getMonth();
    })
    .reduce((sum, expense) => sum + Number(expense.amount), 0);

  return {
    total,
    monthlyTotal,
    transactions: expenses.length,
    average: expenses.length ? total / expenses.length : 0,
  };
}

export function getMonthlyTrend(expenses) {
  const totals = new Map();

  expenses.forEach((expense) => {
    const date = new Date(expense.date);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    totals.set(key, (totals.get(key) || 0) + Number(expense.amount));
  });

  return [...totals.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, amount]) => ({ month, amount }));
}

export function getCategoryTotals(expenses) {
  const totals = new Map();

  expenses.forEach((expense) => {
    totals.set(
      expense.category,
      (totals.get(expense.category) || 0) + Number(expense.amount),
    );
  });

  return [...totals.entries()]
    .map(([category, amount]) => ({ category, amount }))
    .sort((a, b) => b.amount - a.amount);
}

export function sortExpensesByDate(expenses) {
  return [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
}

function csvCell(value) {
  const text = value == null ? "" : String(value);
  return `"${text.replaceAll('"', '""')}"`;
}

function formatExportDate(date) {
  const parsedDate = new Date(date);
  if (!Number.isFinite(parsedDate.getTime())) {
    throw new Error(`Cannot export an invalid expense date: ${date}`);
  }

  const year = parsedDate.getUTCFullYear();
  const month = String(parsedDate.getUTCMonth() + 1).padStart(2, "0");
  const day = String(parsedDate.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function createExpensesCsv(expenses) {
  const headers = [
    "Expense Name",
    "Category",
    "Amount (INR)",
    "Date (YYYY-MM-DD)",
    "Description",
  ];
  const rows = expenses.map((expense) => [
    expense.expenseName,
    expense.category,
    expense.amount,
    formatExportDate(expense.date),
    expense.description || "",
  ]);

  return `\uFEFF${[headers, ...rows]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")}`;
}

export function createExpensesWorkbook(expenses, XLSX) {
  const rows = [
    ["Expense Name", "Category", "Amount (INR)", "Date (YYYY-MM-DD)", "Description"],
    ...expenses.map((expense) => [
      expense.expenseName || "",
      expense.category || "",
      Number(expense.amount),
      formatExportDate(expense.date),
      expense.description || "",
    ]),
  ];

  const worksheet = XLSX.utils.aoa_to_sheet(rows, { cellDates: false });
  worksheet["!cols"] = [
    { wch: 30 },
    { wch: 32 },
    { wch: 16 },
    { wch: 16 },
    { wch: 48 },
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Expenses");
  return workbook;
}
