import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateSummary,
  createExpensesCsv,
  createExpensesWorkbook,
  filterExpenses,
  getCategoryTotals,
  getDateRange,
  getMonthlyTrend,
  sortExpensesByDate,
} from "./reportAnalytics.js";

const expenses = [
  {
    _id: "1",
    expenseName: 'Steel, "grade A"',
    amount: 100,
    category: "Raw Materials",
    date: "2026-03-10T12:00:00.000Z",
    description: 'Supplier said "priority"',
  },
  {
    _id: "2",
    expenseName: "Power",
    amount: 50,
    category: "Utilities",
    date: "2026-02-20T12:00:00.000Z",
    description: "",
  },
  {
    _id: "3",
    expenseName: "Steel delivery",
    amount: 25,
    category: "Raw Materials",
    date: "2026-03-01T12:00:00.000Z",
    description: "",
  },
];

test("date presets include today and the custom end date", () => {
  const today = new Date(2026, 2, 10, 14);
  const todayRange = getDateRange("today", "", "", today);
  assert.equal(todayRange.start.getHours(), 0);
  assert.equal(todayRange.end.getHours(), 23);

  const customRange = getDateRange("custom", "2026-03-01", "2026-03-10", today);
  const filtered = filterExpenses(expenses, { range: customRange });
  assert.deepEqual(filtered.map((expense) => expense._id), ["1", "3"]);
});

test("weekly, monthly, previous month, yearly and custom ranges use inclusive bounds", () => {
  const now = new Date(2026, 2, 10, 12);
  const week = getDateRange("this-week", "", "", now);
  assert.equal(week.start.getDay(), 1);
  const thisMonth = getDateRange("this-month", "", "", now);
  assert.equal(thisMonth.start.getDate(), 1);
  const lastMonth = getDateRange("last-month", "", "", now);
  assert.equal(lastMonth.start.getMonth(), 1);
  assert.equal(lastMonth.end.getDate(), 28);
  const thisYear = getDateRange("this-year", "", "", now);
  assert.equal(thisYear.start.getMonth(), 0);
  assert.equal(filterExpenses(expenses, { range: { start: null, end: null } }).length, 3);
});

test("category and date filters narrow expenses", () => {
  const range = getDateRange("this-month", "", "", new Date(2026, 2, 10));
  const filtered = filterExpenses(expenses, { range, category: "Raw Materials" });
  assert.deepEqual(filtered.map((expense) => expense._id), ["1", "3"]);
});

test("summary and chart datasets are calculated from filtered records", () => {
  const range = getDateRange("this-month", "", "", new Date(2026, 2, 10));
  const filtered = filterExpenses(expenses, { range });
  assert.deepEqual(calculateSummary(filtered, new Date(2026, 2, 10)), {
    total: 125,
    monthlyTotal: 125,
    transactions: 2,
    average: 62.5,
  });
  assert.deepEqual(getCategoryTotals(filtered), [
    { category: "Raw Materials", amount: 125 },
  ]);
  assert.deepEqual(getMonthlyTrend(expenses), [
    { month: "2026-02", amount: 50 },
    { month: "2026-03", amount: 125 },
  ]);
  assert.deepEqual(sortExpensesByDate(expenses).map((expense) => expense._id), [
    "1",
    "3",
    "2",
  ]);
});

test("CSV export escapes commas, quotes and line breaks safely", () => {
  const csv = createExpensesCsv([expenses[0]]);
  assert.ok(csv.startsWith("\uFEFF"));
  assert.match(csv, /"Steel, ""grade A"""/);
  assert.match(csv, /"Supplier said ""priority"""/);
  assert.match(csv, /"Expense Name","Category","Amount \(INR\)","Date \(YYYY-MM-DD\)"/);
  assert.match(csv, /"2026-03-10"/);
});

test("CSV export rejects invalid expense dates", () => {
  assert.throws(
    () => createExpensesCsv([{ ...expenses[0], date: "not-a-date" }]),
    /Cannot export an invalid expense date/,
  );
});

test("XLSX export keeps dates as ISO text and sizes columns", async () => {
  const XLSX = await import("xlsx");
  const workbook = createExpensesWorkbook(expenses, XLSX);
  const worksheet = workbook.Sheets.Expenses;
  const rows = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

  assert.deepEqual(rows[0], [
    "Expense Name",
    "Category",
    "Amount (INR)",
    "Date (YYYY-MM-DD)",
    "Description",
  ]);
  assert.equal(rows[1][3], "2026-03-10");
  assert.equal(worksheet.D2.t, "s");
  assert.equal(worksheet["!cols"][3].wch, 16);
  assert.equal(worksheet["!cols"][4].wch, 48);
});
