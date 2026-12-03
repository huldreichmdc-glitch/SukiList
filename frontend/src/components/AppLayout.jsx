import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, Users, Store, Home, LogOut, ShoppingCart, Settings } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/sales", label: "Sales", icon: ShoppingCart },
  { to: "/app/customers", label: "Customers", icon: Users },
  { to: "/app/products", label: "Products", icon: Package },
  { to: "/app/settings", label: "Settings", icon: Settings },
];

const itemBase =
  "flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition-colors";
const itemIdle = "text-leaf-100/80 hover:bg-white/5 hover:text-white";

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  const initial = (user.full_name || "?").trim().charAt(0).toUpperCase();

  return (
    <div className="app-shell min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className="flex flex-col bg-leaf-900 text-white md:sticky md:top-0 md:h-screen">
        <div className="flex items-center justify-between px-5 py-4 md:block md:pb-3 md:pt-6">
          <Link to="/" className="flex items-center gap-2 font-display text-2xl font-bold">
            <Store className="text-suki-400" size={26} />
            SukiList
          </Link>
          <p className="hidden truncate pt-1 text-xs text-leaf-100/70 md:block">
            {user.store_name || "Tindahan manager"}
          </p>
        </div>

        <p className="hidden px-6 pb-2 pt-4 text-[11px] font-semibold uppercase tracking-wider text-leaf-100/50 md:block">
          Menu
        </p>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:flex-1 md:flex-col md:overflow-visible md:pb-0">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                isActive
                  ? `${itemBase} bg-white/10 text-white md:shadow-[inset_3px_0_0_#f5a524]`
                  : `${itemBase} ${itemIdle}`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
          <button
            type="button"
            onClick={handleLogout}
            className={`${itemBase} ${itemIdle} md:hidden`}
          >
            <LogOut size={18} />
            Log out
          </button>
        </nav>

        <div className="hidden border-t border-white/10 p-3 md:block">
          <div className="flex items-center gap-3 px-2 py-2">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white/15 text-sm font-semibold">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{user.full_name}</p>
              <p className="truncate text-xs text-leaf-100/60">{user.email}</p>
            </div>
          </div>
          <Link to="/" className={`${itemBase} ${itemIdle}`}>
            <Home size={18} />
            Back to website
          </Link>
          <button type="button" onClick={handleLogout} className={`${itemBase} ${itemIdle} w-full`}>
            <LogOut size={18} />
            Log out
          </button>
        </div>
      </aside>

      <main className="mx-auto w-full max-w-6xl p-5 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
