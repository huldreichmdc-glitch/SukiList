import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  TrendingUp,
  HandCoins,
  PackageX,
  AlertTriangle,
  ShoppingCart,
  Package,
  Receipt,
  CheckCircle2,
  PiggyBank,
  Clock,
  CalendarClock,
  KeyRound,
} from "lucide-react";
import api from "../services/api";
import { useAuth } from "../context/AuthContext";
import EmptyState from "../components/EmptyState";
import { peso, formatDate, formatDay, expiryStatus } from "../utils";

function StatCard({ icon: Icon, label, value, hint, chip }) {
  return (
    <div className="card p-5">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-gray-600">{label}</p>
        <span className={`flex h-9 w-9 items-center justify-center rounded-lg ${chip}`}>
          <Icon size={18} />
        </span>
      </div>
      <p className="mt-3 text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function describe(t) {
  const qty = t.quantity ? `${t.quantity} × ` : "";
  if (t.type === "payment") return { badge: "Payment", tone: "badge-green", text: "made a payment" };
  if (t.is_interest)
    return { badge: "Interest", tone: "badge-amber", text: "was charged interest" };
  if (t.type === "sale")
    return { badge: "Paid", tone: "badge-gray", text: `bought ${qty}${t.item_name}` };
  return { badge: "Utang", tone: "badge-red", text: `took ${qty}${t.item_name}` };
}

export default function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get("/dashboard")
      .then((res) => setData(res.data))
      .catch(() => setError("Unable to load the dashboard. Is the backend running?"));
  }, []);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p>Loading dashboard...</p>;

  const firstName = (user.full_name || "").trim().split(" ")[0];
  const today = new Date().toLocaleDateString("en-PH", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold">Kumusta, {firstName}</h1>
          <p className="mt-1 text-gray-600">{today}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to="/app/sales" className="btn btn-primary">
            <ShoppingCart size={16} /> Record a sale
          </Link>
          <Link to="/app/customers" className="btn btn-ghost">
            <HandCoins size={16} /> Record utang
          </Link>
          <Link to="/app/products" className="btn btn-ghost">
            <Package size={16} /> Manage products
          </Link>
        </div>
      </div>

      {user && user.has_recovery === false && (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-suki-400 bg-suki-50 px-4 py-3 text-sm">
          <span className="flex items-center gap-2">
            <KeyRound size={18} className="shrink-0 text-suki-600" />
            Create a recovery code so you can reset your password if you ever forget it.
          </span>
          <Link to="/app/settings" className="font-semibold underline">
            Open Settings
          </Link>
        </div>
      )}

      {data.expiring_count > 0 && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-suki-400 bg-suki-50 px-4 py-3 text-sm"
        >
          <span className="flex items-center gap-2">
            <CalendarClock size={18} className="shrink-0 text-suki-600" />
            <span>
              <strong>{data.expiring_count}</strong> {data.expiring_count === 1 ? "product is" : "products are"}{" "}
              expired or expiring within 30 days.
            </span>
          </span>
          <Link to="/app/products" className="font-semibold underline">
            View products
          </Link>
        </div>
      )}

      {data.overdue_count > 0 && (
        <div
          role="alert"
          className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="flex items-center gap-2">
            <Clock size={18} className="shrink-0" />
            <span>
              <strong>{data.overdue_count}</strong> {data.overdue_count === 1 ? "customer has" : "customers have"}{" "}
              overdue utang totaling <strong>{peso(data.overdue_total)}</strong>
              {data.overdue_interest > 0 && (
                <>
                  {" "}
                  including <strong>{peso(data.overdue_interest)}</strong> interest
                </>
              )}
              .
            </span>
          </span>
          <Link to="/app/customers" className="font-semibold underline">
            View customers
          </Link>
        </div>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <StatCard
          icon={PiggyBank}
          label="Estimated Profit"
          value={peso(data.total_profit)}
          hint={
            data.profit_coverage > 0
              ? `${peso(data.month_profit)} this month · based on ${Math.round(data.profit_coverage * 100)}% of sales with a cost price`
              : "Add a cost price to your products to see profit"
          }
          chip="bg-leaf-50 text-leaf-700"
        />
        <StatCard
          icon={TrendingUp}
          label="Total Store Sales"
          value={peso(data.total_sales)}
          hint={`${peso(data.total_cash_sales)} paid purchases + ${peso(data.total_utang)} utang`}
          chip="bg-leaf-50 text-leaf-700"
        />
        <StatCard
          icon={HandCoins}
          label="Total Collectibles"
          value={peso(data.total_collectibles)}
          hint={`Unpaid utang (${peso(data.total_collected)} already collected)`}
          chip="bg-suki-100 text-suki-600"
        />
        <StatCard
          icon={PackageX}
          label="Low-Stock Products"
          value={data.low_stock_count}
          hint={`out of ${data.total_products} products`}
          chip={data.low_stock_count > 0 ? "bg-red-50 text-red-700" : "bg-leaf-50 text-leaf-700"}
        />
      </div>

      {data.overdue_customers.length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
            <Clock size={18} className="text-red-600" /> Overdue utang
          </h2>
          <ul className="divide-y divide-[#eee8d8]">
            {data.overdue_customers.map((c) => (
              <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                <span>
                  <Link to={`/app/customers/${c.id}`} className="font-medium hover:text-leaf-700">
                    {c.full_name}
                  </Link>
                  <span className="text-gray-500"> · since {formatDay(c.next_due_date)}</span>
                </span>
                <span className="badge badge-red">{peso(c.overdue_amount)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {data.expiring.length > 0 && (
        <section className="card mt-6 p-5">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
            <CalendarClock size={18} className="text-suki-600" /> Expiring soon
          </h2>
          <ul className="divide-y divide-[#eee8d8]">
            {data.expiring.map((p) => {
              const status = expiryStatus(p.expiry_date);
              return (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    {p.name} <span className="text-gray-500">· {p.stock} in stock · {formatDay(p.expiry_date)}</span>
                  </span>
                  <span className={`badge ${status.tone}`}>{status.label}</span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-1 flex items-center gap-2 text-lg font-bold">
            <AlertTriangle size={18} className="text-red-600" /> Low-stock items
          </h2>
          {data.low_stock.length === 0 ? (
            <EmptyState
              compact
              icon={CheckCircle2}
              title="All products are well stocked"
              text="Items running low will show up here."
            />
          ) : (
            <ul className="divide-y divide-[#eee8d8]">
              {data.low_stock.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    {p.name} <span className="text-gray-500">· {p.category}</span>
                  </span>
                  <span className="badge badge-red">{p.stock} left</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/app/products" className="mt-2 inline-block text-sm font-semibold text-leaf-700 hover:underline">
            Manage products →
          </Link>
        </section>

        <section className="card p-5">
          <h2 className="mb-1 text-lg font-bold">Biggest balances</h2>
          {data.top_debtors.length === 0 ? (
            <EmptyState
              compact
              icon={CheckCircle2}
              title="Walang utang"
              text="Everyone is paid up right now."
            />
          ) : (
            <ul className="divide-y divide-[#eee8d8]">
              {data.top_debtors.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                  <Link to={`/app/customers/${c.id}`} className="font-medium hover:text-leaf-700">
                    {c.full_name}
                  </Link>
                  <span className="badge badge-amber">{peso(c.balance)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/app/customers" className="mt-2 inline-block text-sm font-semibold text-leaf-700 hover:underline">
            All customers →
          </Link>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="mb-1 text-lg font-bold">Recent activity</h2>
        {data.recent_transactions.length === 0 ? (
          <EmptyState
            compact
            icon={Receipt}
            title="No activity yet"
            text="Sales, utang and payments will appear here."
          />
        ) : (
          <ul className="divide-y divide-[#eee8d8]">
            {data.recent_transactions.map((t) => {
              const info = describe(t);
              return (
                <li key={t.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                  <div>
                    <p>
                      <strong>{t.full_name}</strong>{" "}
                      <span className="text-gray-600">{info.text}</span>
                    </p>
                    <p className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                      <span className={`badge ${info.tone}`}>{info.badge}</span>
                      {formatDate(t.created_at)}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      t.type === "utang"
                        ? "text-red-700"
                        : t.type === "payment"
                        ? "text-leaf-700"
                        : "text-gray-600"
                    }`}
                  >
                    {t.type === "utang" ? "+" : t.type === "payment" ? "−" : ""}
                    {peso(t.amount)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
