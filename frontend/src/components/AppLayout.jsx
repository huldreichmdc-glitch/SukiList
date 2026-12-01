import { NavLink, Outlet, Link, useNavigate } from "react-router-dom";
import { LayoutDashboard, Package, Users, Store, Home, LogOut, ShoppingCart } from "lucide-react";
import { useAuth } from "../context/AuthContext";

const links = [
  { to: "/app", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/app/sales", label: "Sales", icon: ShoppingCart },
  { to: "/app/customers", label: "Customers", icon: Users },
  { to: "/app/products", label: "Products", icon: Package },
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="bg-leaf-900 text-white md:sticky md:top-0 md:h-screen">
        <div className="flex items-center justify-between px-5 py-4 md:block">
          <Link to="/" className="flex items-center gap-2 font-display text-2xl font-bold">
            <Store className="text-suki-400" size={26} />
            SukiList
          </Link>
          <p className="hidden truncate pt-1 text-xs text-leaf-100/70 md:block">
            {user.store_name || "Tindahan manager"}
          </p>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 md:block md:space-y-1 md:px-3">
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? "bg-white/15 text-white" : "text-leaf-100/80 hover:bg-white/10"
                }`
              }
            >
              <Icon size={18} />
              {label}
            </NavLink>
          ))}
          <Link
            to="/"
            className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium text-leaf-100/80 hover:bg-white/10 md:mt-6"
          >
            <Home size={18} />
            Back to website
          </Link>
          <p className="hidden truncate px-3 pt-4 text-xs text-leaf-100/60 md:block">
            Signed in as {user.full_name}
          </p>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-3 whitespace-nowrap rounded-lg px-3 py-2.5 text-sm font-medium text-leaf-100/80 hover:bg-white/10 md:w-full"
          >
            <LogOut size={18} />
            Log out
          </button>
        </nav>
      </aside>

      <main className="mx-auto w-full max-w-6xl p-5 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
