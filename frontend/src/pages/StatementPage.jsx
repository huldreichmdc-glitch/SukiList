import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import api, { errorMessage } from "../services/api";
import { useAuth } from "../context/AuthContext";
import { peso, formatDate, formatDay } from "../utils";

export default function StatementPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [customer, setCustomer] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/customers/${id}`)
      .then((res) => setCustomer(res.data))
      .catch((err) => setError(errorMessage(err, "Unable to load the statement.")));
  }, [id]);

  if (error) return <p className="text-red-600">{error}</p>;
  if (!customer) return <p>Loading statement...</p>;

  const entries = [...customer.transactions]
    .filter((t) => t.type === "utang" || t.type === "payment")
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || a.id - b.id);

  let running = 0;
  const rows = entries.map((t) => {
    running += t.type === "utang" ? Number(t.amount) : -Number(t.amount);
    return { ...t, running: Math.round(running * 100) / 100 };
  });

  return (
    <div>
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link to={`/app/customers/${id}`} className="inline-flex items-center gap-1 text-sm font-semibold text-leaf-700">
          <ArrowLeft size={16} /> Back to customer
        </Link>
        <button className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={18} /> Print or save as PDF
        </button>
      </div>

      <div className="statement card mx-auto max-w-3xl p-8">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e8e2d2] pb-5">
          <div>
            <h1 className="font-display text-2xl font-bold">{user.store_name || "Tindahan"}</h1>
            <p className="text-sm text-gray-600">Statement of account</p>
          </div>
          <div className="text-right text-sm text-gray-600">
            <p>Date printed</p>
            <p className="font-semibold text-[#1f2a24]">{formatDate(new Date())}</p>
          </div>
        </div>

        <div className="mt-5">
          <p className="text-sm text-gray-600">Customer</p>
          <p className="text-lg font-bold">{customer.full_name}</p>
          {[customer.phone, customer.address].filter(Boolean).length > 0 && (
            <p className="text-sm text-gray-600">{[customer.phone, customer.address].filter(Boolean).join(" · ")}</p>
          )}
        </div>

        <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
          <div className="rounded-lg border border-[#e8e2d2] p-3">
            <p className="text-gray-600">Total utang</p>
            <p className="mt-1 text-lg font-bold">{peso(customer.total_utang)}</p>
          </div>
          <div className="rounded-lg border border-[#e8e2d2] p-3">
            <p className="text-gray-600">Total paid</p>
            <p className="mt-1 text-lg font-bold">{peso(customer.total_paid)}</p>
          </div>
          <div className="rounded-lg border border-[#e8e2d2] p-3">
            <p className="text-gray-600">Balance due</p>
            <p className="mt-1 text-lg font-bold">{peso(customer.balance)}</p>
          </div>
        </div>

        {customer.is_overdue && (
          <p className="mt-4 text-sm font-semibold text-red-700">
            {peso(customer.overdue_amount)} of this balance is past its due date.
            {customer.interest_amount > 0 && ` The balance includes ${peso(customer.interest_amount)} interest.`}
          </p>
        )}

        {rows.length === 0 ? (
          <p className="mt-6 text-sm text-gray-600">No utang or payments recorded yet.</p>
        ) : (
          <table className="mt-6 w-full text-left text-sm">
            <thead className="border-b border-[#e8e2d2] text-gray-600">
              <tr>
                <th className="py-2 pr-2">Date</th>
                <th className="py-2 pr-2">Details</th>
                <th className="py-2 pr-2">Due</th>
                <th className="py-2 pr-2 text-right">Utang</th>
                <th className="py-2 pr-2 text-right">Paid</th>
                <th className="py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="border-b border-[#eee8d8]">
                  <td className="py-2 pr-2 whitespace-nowrap">{formatDate(t.created_at)}</td>
                  <td className="py-2 pr-2">
                    {t.type === "payment"
                      ? "Payment"
                      : `${t.quantity ? t.quantity + " × " : ""}${t.item_name}`}
                    {t.note && <span className="text-gray-500"> · {t.note}</span>}
                  </td>
                  <td className="py-2 pr-2 whitespace-nowrap">{t.due_date ? formatDay(t.due_date) : "-"}</td>
                  <td className="py-2 pr-2 text-right">{t.type === "utang" ? peso(t.amount) : ""}</td>
                  <td className="py-2 pr-2 text-right">{t.type === "payment" ? peso(t.amount) : ""}</td>
                  <td className="py-2 text-right font-semibold">{peso(t.running)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        <div className="mt-6 flex items-center justify-between border-t border-[#e8e2d2] pt-4">
          <p className="text-sm text-gray-600">Thank you, suki!</p>
          <div className="text-right">
            {customer.interest_amount > 0 && (
              <p className="text-sm text-gray-600">Includes {peso(customer.interest_amount)} interest</p>
            )}
            <p className="text-lg font-bold">Total due: {peso(customer.total_due)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
