import React from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { BookOpen, CalendarCheck, Layers, LayoutDashboard } from "lucide-react";

export const BottomNav: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const items = [
    { path: "/surahs", label: "Surahs", icon: BookOpen },
    { path: "/juz", label: "Juz'", icon: Layers },
    { path: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { path: "/log", label: "Log", icon: CalendarCheck },
  ];

  return (
    <nav className="bottom-nav" aria-label="Primary navigation">
      <div className="bottom-nav-inner">
        {items.map((item) => {
          const Icon = item.icon;
          const active = location.pathname.startsWith(item.path);
          return (
            <button
              key={item.path}
              type="button"
              className={`nav-tab ${active ? "active" : ""}`}
              onClick={() => navigate(item.path)}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={20} strokeWidth={2} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
