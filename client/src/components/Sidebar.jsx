import { NavLink } from "react-router-dom";

const navigationItems = [
  { label: "Dashboard", mark: "D", to: "/dashboard" },
  { label: "Expenses", mark: "E", to: "/expenses" },
  { label: "Add Expense", mark: "+", to: "/add-expense" },
  { label: "Reports", mark: "R", to: "/reports" },
  { label: "AI Insights", mark: "AI", to: "/ai-insights" },
];

export default function Sidebar() {
  return (
    <aside className="sidebar d-flex flex-column">
      <NavLink className="brand" to="/dashboard" aria-label="Smart Industry home">
        <span className="brand-mark" aria-hidden="true">SI</span>
        <span className="brand-name">Smart Industry</span>
      </NavLink>

      <nav className="sidebar-nav nav flex-column" aria-label="Main navigation">
        <p className="nav-heading text-uppercase">WORKSPACE</p>
        {navigationItems.map((item) => (
          <NavLink
            className={({ isActive }) =>
              `nav-link d-flex align-items-center${isActive ? " nav-link-active" : ""}`
            }
            to={item.to}
            key={item.label}
          >
            <span className="nav-mark" aria-hidden="true">{item.mark}</span>
            <span>{item.label}</span>
            {item.label === "AI Insights" && (
              <span className="nav-soon">SOON</span>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="sidebar-footer">
        <span className="status-dot" aria-hidden="true" />
        <span>Industry operations</span>
      </div>
    </aside>
  );
}
