export default function SummaryCard({ label, mark, note, value, isCurrency }) {
  return (
    <article className="summary-card card h-100">
      <div className="summary-card-top">
        <span className="summary-mark" aria-hidden="true">{mark}</span>
        <span className="summary-period">
          {label === "Monthly Expenses" ? "THIS MONTH" : "ALL TIME"}
        </span>
      </div>
      <h2 className="summary-label">{label}</h2>
      <p className="summary-value">
        {value === null ? "—" : isCurrency ? value : value.toLocaleString("en-IN")}
      </p>
      <p className="summary-note">{note}</p>
    </article>
  );
}
