import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { TrendingUp, HandCoins, PackageX, AlertTriangle } from "lucide-react";
import api from "../services/api";
import { peso, formatDate } from "../utils";

function StatCard({ icon: Icon, label, value, hint, tone }) {
  return (
    <div className={`rounded-2xl p-5 ${tone}`}>
      <div className="flex items-center gap-2 text-sm font-medium opacity-90">
        <Icon size={18} /> {label}
      </div>
      <p className="mt-2 text-3xl font-bold">{value}</p>
      <p className="mt-1 text-xs opacity-80">{hint}</p>
    </div>
  );
}

export default function DashboardPage() {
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

  return (
    <div>
      <h1 className="font-display text-3xl font-bold">Dashboard</h1>
      <p className="mt-1 text-gray-600">Ang kalagayan ng tindahan mo ngayon.</p>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <StatCard
          icon={TrendingUp}
          label="Total Store Sales"
          value={peso(data.total_sales)}
          hint={`${peso(data.total_cash_sales)} paid purchases + ${peso(data.total_utang)} utang`}
          tone="bg-leaf-700 text-white"
        />
        <StatCard
          icon={HandCoins}
          label="Total Collectibles"
          value={peso(data.total_collectibles)}
          hint={`Unpaid utang (${peso(data.total_collected)} already collected)`}
          tone="bg-suki-400 text-[#3a2300]"
        />
        <StatCard
          icon={PackageX}
          label="Low-Stock Products"
          value={data.low_stock_count}
          hint={`out of ${data.total_products} products`}
          tone="bg-white border border-[#e8e2d2]"
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 flex items-center gap-2 text-lg font-bold">
            <AlertTriangle size={18} className="text-red-600" /> Low-stock items
          </h2>
          {data.low_stock.length === 0 ? (
            <p className="text-sm text-gray-600">All products are well stocked.</p>
          ) : (
            <ul className="divide-y divide-[#eee8d8]">
              {data.low_stock.map((p) => (
                <li key={p.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span>
                    {p.name} <span className="text-gray-500">· {p.category}</span>
                  </span>
                  <span className="rounded-full bg-red-50 px-2.5 py-0.5 font-semibold text-red-700">
                    {p.stock} left
                  </span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/app/products" className="mt-3 inline-block text-sm font-semibold text-leaf-700">
            Manage products →
          </Link>
        </section>

        <section className="card p-5">
          <h2 className="mb-3 text-lg font-bold">Biggest balances</h2>
          {data.top_debtors.length === 0 ? (
            <p className="text-sm text-gray-600">Walang utang. Everyone is paid up.</p>
          ) : (
            <ul className="divide-y divide-[#eee8d8]">
              {data.top_debtors.map((c) => (
                <li key={c.id} className="flex items-center justify-between py-2.5 text-sm">
                  <Link to={`/app/customers/${c.id}`} className="font-medium hover:text-leaf-700">
                    {c.full_name}
                  </Link>
                  <span className="font-bold text-suki-600">{peso(c.balance)}</span>
                </li>
              ))}
            </ul>
          )}
          <Link to="/app/customers" className="mt-3 inline-block text-sm font-semibold text-leaf-700">
            All customers →
          </Link>
        </section>
      </div>

      <section className="card mt-6 p-5">
        <h2 className="mb-3 text-lg font-bold">Recent activity</h2>
        {data.recent_transactions.length === 0 ? (
          <p className="text-sm text-gray-600">No transactions yet.</p>
        ) : (
          <ul className="divide-y divide-[#eee8d8]">
            {data.recent_transactions.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                <span>
                  <strong>{t.full_name}</strong>{" "}
                  <span className="text-gray-600">
                    {t.type === "payment"
                      ? "made a payment"
                      : `${t.type === "sale" ? "bought" : "took"} ${t.quantity ? t.quantity + " × " : ""}${t.item_name}${
                          t.type === "sale" ? " (paid)" : ""
                        }`}
                  </span>
                  <span className="ml-2 text-xs text-gray-400">{formatDate(t.created_at)}</span>
                </span>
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
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
