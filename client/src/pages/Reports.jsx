import { useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import SummaryCard from "../components/SummaryCard.jsx";
import { getAllExpenses } from "../services/expenseService.js";
import {
  calculateSummary,
  createExpensesWorkbook,
  filterExpenses,
  getCategoryTotals,
  getDateRange,
  getMonthlyTrend,
  sortExpensesByDate,
} from "../services/reportAnalytics.js";

const datePresets = [
  ["today", "Today"],
  ["this-week", "This Week"],
  ["this-month", "This Month"],
  ["last-month", "Last Month"],
  ["this-year", "This Year"],
  ["custom", "Custom Range"],
];

const chartColors = ["#1d9a91", "#3176a8", "#68b9ac", "#294b68", "#d3a76c", "#879a79", "#7693a8"];

const currencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  maximumFractionDigits: 2,
});

const shortCurrencyFormatter = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});

const reportDateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const monthFormatter = new Intl.DateTimeFormat("en-IN", {
  month: "short",
  year: "2-digit",
});

function toLocalDateInput(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getMonthLabel(key) {
  const [year, month] = key.split("-").map(Number);
  return monthFormatter.format(new Date(year, month - 1, 1));
}

async function downloadXlsx(expenses) {
  const XLSX = await import("xlsx");
  const workbook = createExpensesWorkbook(expenses, XLSX);
  XLSX.writeFile(workbook, "expense-report.xlsx");
}

async function captureReportPages(reportContentRef) {
  const html2canvas = (await import("html2canvas")).default;
  const report = reportContentRef.current;
  if (!report) {
    throw new Error("Report content is not available for export.");
  }

  const sections = [...report.querySelectorAll(".report-export-page")];
  if (sections.length === 0) {
    throw new Error("No report sections are available for export.");
  }

  await document.fonts?.ready;
  return Promise.all(
    sections.map((section) =>
      html2canvas(section, {
        scale: 2,
        backgroundColor: "#f4f7f9",
        useCORS: true,
        windowWidth: Math.max(section.scrollWidth, section.clientWidth),
        onclone: (clonedDocument) => {
          clonedDocument
            .querySelectorAll(".report-export-actions")
            .forEach((element) => element.remove());
        },
      }),
    ),
  );
}

async function downloadPdf(reportContentRef) {
  const [canvases, pdfModule] = await Promise.all([
    captureReportPages(reportContentRef),
    import("jspdf"),
  ]);
  const { jsPDF } = pdfModule;
  const pdf = new jsPDF("l", "mm", "a4");
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  canvases.forEach((canvas, index) => {
    if (index > 0) {
      pdf.addPage();
    }

    const scale = Math.min(pageWidth / canvas.width, pageHeight / canvas.height);
    const imageWidth = canvas.width * scale;
    const imageHeight = canvas.height * scale;
    pdf.addImage(
      canvas.toDataURL("image/png"),
      "PNG",
      (pageWidth - imageWidth) / 2,
      (pageHeight - imageHeight) / 2,
      imageWidth,
      imageHeight,
    );
  });
  pdf.save("expense-report.pdf");
}

async function downloadPowerPoint(reportContentRef) {
  const [canvases, pptxgenModule] = await Promise.all([
    captureReportPages(reportContentRef),
    import("pptxgenjs"),
  ]);
  const PptxGenJS = pptxgenModule.default;
  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE";

  const slideWidth = 13.333;
  const slideHeight = 7.5;

  canvases.forEach((canvas) => {
    const slide = pptx.addSlide();
    slide.background = { color: "F4F7F9" };
    const scale = Math.min(
      slideWidth / canvas.width,
      slideHeight / canvas.height,
    );
    const imageWidth = canvas.width * scale;
    const imageHeight = canvas.height * scale;
    slide.addImage({
      data: canvas.toDataURL("image/png"),
      x: (slideWidth - imageWidth) / 2,
      y: (slideHeight - imageHeight) / 2,
      w: imageWidth,
      h: imageHeight,
    });
  });

  await pptx.writeFile({ fileName: "expense-report.pptx" });
}

function ChartCard({ title, children }) {
  return (
    <section className="content-panel card report-chart-card">
      <div className="report-card-heading">
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function ReportEmptyState({ message }) {
  return <div className="report-chart-empty">{message}</div>;
}

export default function Reports() {
  const [expenses, setExpenses] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [datePreset, setDatePreset] = useState("this-month");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [exportError, setExportError] = useState("");
  const [exportingType, setExportingType] = useState("");
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const reportContentRef = useRef(null);
  const exportDropdownRef = useRef(null);
  const pageSize = 10;

  async function loadExpenses() {
    setIsLoading(true);
    setError("");

    try {
      setExpenses(await getAllExpenses());
    } catch (requestError) {
      setError(requestError.message || "Unable to load report data.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    loadExpenses();
  }, []);

  useEffect(() => {
    if (!isExportMenuOpen) {
      return undefined;
    }

    function closeExportMenu(event) {
      if (!exportDropdownRef.current?.contains(event.target)) {
        setIsExportMenuOpen(false);
      }
    }

    function handleExportMenuKey(event) {
      if (event.key === "Escape") {
        setIsExportMenuOpen(false);
      }
    }

    document.addEventListener("mousedown", closeExportMenu);
    document.addEventListener("keydown", handleExportMenuKey);

    return () => {
      document.removeEventListener("mousedown", closeExportMenu);
      document.removeEventListener("keydown", handleExportMenuKey);
    };
  }, [isExportMenuOpen]);

  const categories = useMemo(
    () => [...new Set(expenses.map((expense) => expense.category))].sort(),
    [expenses],
  );

  const dateRange = useMemo(
    () => getDateRange(datePreset, customStart, customEnd),
    [datePreset, customStart, customEnd],
  );

  const filteredExpenses = useMemo(
    () => filterExpenses(expenses, { range: dateRange, category }),
    [expenses, dateRange, category],
  );

  const sortedExpenses = useMemo(
    () => sortExpensesByDate(filteredExpenses),
    [filteredExpenses],
  );

  const summary = useMemo(
    () => calculateSummary(filteredExpenses),
    [filteredExpenses],
  );

  const monthlyTrend = useMemo(
    () =>
      getMonthlyTrend(filteredExpenses).map((item) => ({
        ...item,
        label: getMonthLabel(item.month),
      })),
    [filteredExpenses],
  );

  const categoryTotals = useMemo(
    () => getCategoryTotals(filteredExpenses),
    [filteredExpenses],
  );

  const pageCount = Math.max(1, Math.ceil(sortedExpenses.length / pageSize));
  const visibleExpenses = sortedExpenses.slice(
    (page - 1) * pageSize,
    page * pageSize,
  );

  useEffect(() => {
    setPage(1);
  }, [datePreset, customStart, customEnd, category]);

  const summaryCards = [
    { label: "Total Expenses", mark: "$", note: "For selected filters", value: currencyFormatter.format(summary.total), isCurrency: true },
    { label: "Monthly Expenses", mark: "M", note: "Current month in selected data", value: currencyFormatter.format(summary.monthlyTotal), isCurrency: true },
    { label: "Total Transactions", mark: "#", note: "Matching expense records", value: summary.transactions, isCurrency: false },
    { label: "Average Expense", mark: "A", note: "Average per transaction", value: currencyFormatter.format(summary.average), isCurrency: true },
  ];

  const customRangeInvalid =
    datePreset === "custom" &&
    customStart &&
    customEnd &&
    new Date(`${customEnd}T00:00:00`) < new Date(`${customStart}T00:00:00`);

  async function handleExcelExport() {
    setExportError("");
    setExportingType("excel");
    try {
      await downloadXlsx(sortedExpenses);
    } catch (exportRequestError) {
      setExportError(exportRequestError.message || "Unable to export Excel report.");
    } finally {
      setExportingType("");
    }
  }

  async function handleFullReportExport(type) {
    setExportError("");
    setExportingType(type);

    try {
      if (type === "pdf") {
        await downloadPdf(reportContentRef);
      } else {
        await downloadPowerPoint(reportContentRef);
      }
    } catch (exportRequestError) {
      setExportError(
        exportRequestError.message || `Unable to export ${type.toUpperCase()} report.`,
      );
    } finally {
      setExportingType("");
    }
  }

  async function handleSelectedExport(format) {
    setIsExportMenuOpen(false);

    if (format === "excel") {
      await handleExcelExport();
      return;
    }

    await handleFullReportExport(format);
  }

  const exportDisabled =
    isLoading ||
    Boolean(error) ||
    sortedExpenses.length === 0 ||
    customRangeInvalid ||
    Boolean(exportingType);

  return (
    <div className="reports-page">
      <div ref={reportContentRef}>
      <section className="report-export-page">
      <header className="reports-header">
        <div>
          <p className="eyebrow">ANALYTICS</p>
          <h1>Reports</h1>
          <p className="page-subtitle">
            Explore expense trends and spending patterns.
          </p>
        </div>
        <div className="report-export-actions" ref={exportDropdownRef}>
          <div className={`dropdown report-export-dropdown${isExportMenuOpen ? " show" : ""}`}>
          <button
            className="btn btn-primary dropdown-toggle report-export-button"
            type="button"
            aria-haspopup="true"
            aria-expanded={isExportMenuOpen}
            onClick={() => setIsExportMenuOpen((isOpen) => !isOpen)}
            disabled={exportDisabled}
          >
            {exportingType ? "Preparing..." : "Export"}
          </button>
          <div className={`dropdown-menu dropdown-menu-end${isExportMenuOpen ? " show" : ""}`} role="menu">
            <button
              className="dropdown-item"
              type="button"
              role="menuitem"
              onClick={() => handleSelectedExport("excel")}
              disabled={exportDisabled}
            >
              Excel <span>Table only</span>
            </button>
            <button
              className="dropdown-item"
              type="button"
              role="menuitem"
              onClick={() => handleSelectedExport("pdf")}
              disabled={exportDisabled}
            >
              PDF <span>Full report</span>
            </button>
            <button
              className="dropdown-item"
              type="button"
              role="menuitem"
              onClick={() => handleSelectedExport("ppt")}
              disabled={exportDisabled}
            >
              PowerPoint <span>Full report</span>
            </button>
          </div>
          </div>
        </div>
      </header>

      {exportError && (
        <div className="alert alert-danger reports-alert" role="alert">
          {exportError}
        </div>
      )}

      <section className="content-panel card reports-filter-panel" aria-label="Report filters">
        <div className="report-filters">
          <div className="report-filter-group date-filter-group">
            <label className="form-label" htmlFor="report-date-preset">Date range</label>
            <select
              className="form-select"
              id="report-date-preset"
              value={datePreset}
              onChange={(event) => setDatePreset(event.target.value)}
            >
              {datePresets.map(([value, label]) => (
                <option value={value} key={value}>{label}</option>
              ))}
            </select>
          </div>

          {datePreset === "custom" && (
            <>
              <div className="report-filter-group">
                <label className="form-label" htmlFor="report-start-date">Start date</label>
                <input
                  className="form-control"
                  id="report-start-date"
                  type="date"
                  value={customStart}
                  max={customEnd || undefined}
                  onChange={(event) => setCustomStart(event.target.value)}
                />
              </div>
              <div className="report-filter-group">
                <label className="form-label" htmlFor="report-end-date">End date</label>
                <input
                  className="form-control"
                  id="report-end-date"
                  type="date"
                  value={customEnd}
                  min={customStart || undefined}
                  onChange={(event) => setCustomEnd(event.target.value)}
                />
              </div>
            </>
          )}

          <div className="report-filter-group category-filter-group">
            <label className="form-label" htmlFor="report-category">Category</label>
            <select
              className="form-select"
              id="report-category"
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">All categories</option>
              {categories.map((item) => (
                <option value={item} key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
        {customRangeInvalid && (
          <p className="report-filter-error" role="alert">
            End date must be the same as or later than the start date.
          </p>
        )}
      </section>
      {!isLoading && !error && !customRangeInvalid && filteredExpenses.length > 0 && (
        <section className="summary-grid row g-3 reports-summary-grid" aria-label="Expense summary">
          {summaryCards.map((card) => (
            <div className="col-12 col-sm-6 col-xl-3" key={card.label}>
              <SummaryCard {...card} />
            </div>
          ))}
        </section>
      )}
      </section>

      {error && (
        <div className="alert alert-danger reports-alert" role="alert">
          <span>{error}</span>
          <button className="btn btn-sm btn-outline-danger" type="button" onClick={loadExpenses}>
            Retry
          </button>
        </div>
      )}

      {isLoading ? (
        <div className="reports-loading" role="status">
          <span className="spinner-border spinner-border-sm" aria-hidden="true" />
          Loading report data...
        </div>
      ) : !error && !customRangeInvalid && filteredExpenses.length === 0 ? (
        <div className="content-panel card reports-empty">
          <span className="empty-mark" aria-hidden="true">—</span>
          <h2>No expenses match these filters</h2>
          <p>Try a different date range or category.</p>
        </div>
      ) : !error ? (
        <>
          <section className="report-export-page">
          <div className="reports-chart-grid">
            <ChartCard title="Monthly Expense Trend">
              {monthlyTrend.length === 0 ? (
                <ReportEmptyState message="No monthly trend data for this selection." />
              ) : (
                <ResponsiveContainer width="100%" height={260}>
                  <LineChart data={monthlyTrend} margin={{ top: 10, right: 12, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke="#edf1f3" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                    <YAxis tickFormatter={(value) => shortCurrencyFormatter.format(value)} tick={{ fontSize: 9 }} />
                    <Tooltip formatter={(value) => currencyFormatter.format(value)} />
                    <Line type="monotone" dataKey="amount" name="Expenses" stroke="#1d9a91" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Category-wise Expenses">
              {categoryTotals.length === 0 ? (
                <ReportEmptyState message="No category data for this selection." />
              ) : (
                <div className="report-pie-layout">
                  <ResponsiveContainer width="100%" height={260}>
                    <PieChart>
                      <Pie data={categoryTotals} dataKey="amount" nameKey="category" innerRadius={58} outerRadius={92} paddingAngle={3}>
                        {categoryTotals.map((item, index) => (
                          <Cell fill={chartColors[index % chartColors.length]} key={item.category} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => currencyFormatter.format(value)} />
                    </PieChart>
                  </ResponsiveContainer>
                  <ul className="report-chart-legend">
                    {categoryTotals.map((item, index) => (
                      <li key={item.category}>
                        <span style={{ backgroundColor: chartColors[index % chartColors.length] }} />
                        <span>{item.category}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </ChartCard>

            <ChartCard title="Category Comparison">
              {categoryTotals.length === 0 ? (
                <ReportEmptyState message="No category data for this selection." />
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={categoryTotals} layout="vertical" margin={{ top: 4, right: 18, left: 8, bottom: 4 }}>
                    <CartesianGrid stroke="#edf1f3" strokeDasharray="3 3" />
                    <XAxis type="number" tickFormatter={(value) => shortCurrencyFormatter.format(value)} tick={{ fontSize: 9 }} />
                    <YAxis type="category" dataKey="category" width={125} tick={{ fontSize: 9 }} />
                    <Tooltip formatter={(value) => currencyFormatter.format(value)} />
                    <Bar dataKey="amount" name="Expenses" fill="#3176a8" radius={[0, 5, 5, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>

            <ChartCard title="Monthly Spending Comparison">
              {monthlyTrend.length === 0 ? (
                <ReportEmptyState message="No monthly comparison data for this selection." />
              ) : (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={monthlyTrend} margin={{ top: 8, right: 12, left: 8, bottom: 0 }}>
                    <CartesianGrid stroke="#edf1f3" strokeDasharray="3 3" />
                    <XAxis dataKey="label" tick={{ fontSize: 9 }} />
                    <YAxis tickFormatter={(value) => shortCurrencyFormatter.format(value)} tick={{ fontSize: 9 }} />
                    <Tooltip formatter={(value) => currencyFormatter.format(value)} />
                    <Bar dataKey="amount" name="Expenses" fill="#1d9a91" radius={[5, 5, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </ChartCard>
          </div>
          </section>

          <section className="report-export-page">
          <section className="content-panel card reports-transactions">
            <div className="reports-transactions-heading">
              <div>
                <p className="eyebrow">DETAILS</p>
                <h2>Transactions</h2>
              </div>
              <span>{sortedExpenses.length} matching records</span>
            </div>

            <div className="table-responsive reports-table-wrap">
              <table className="table align-middle reports-table">
                <thead>
                  <tr>
                    <th scope="col">Expense Name</th>
                    <th scope="col">Category</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleExpenses.map((expense) => (
                    <tr key={expense._id}>
                      <td>{expense.expenseName}</td>
                      <td>{expense.category}</td>
                      <td>{currencyFormatter.format(expense.amount)}</td>
                      <td>{reportDateFormatter.format(new Date(expense.date))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="reports-pagination">
              <span>Page {page} of {pageCount}</span>
              <div className="btn-group btn-group-sm" role="group" aria-label="Transaction pages">
                <button
                  className="btn btn-outline-secondary"
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                >
                  Previous
                </button>
                <button
                  className="btn btn-outline-secondary"
                  type="button"
                  onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
                  disabled={page >= pageCount}
                >
                  Next
                </button>
              </div>
            </div>
          </section>
          </section>
        </>
      ) : null}
      </div>
    </div>
  );
}
