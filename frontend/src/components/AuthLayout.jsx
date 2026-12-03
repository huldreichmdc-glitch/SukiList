import { Link } from "react-router-dom";
import { Store } from "lucide-react";

export default function AuthLayout({ title, subtitle, footer, children }) {
  return (
    <div className="flex min-h-screen items-center justify-center p-5">
      <div className="w-full max-w-md">
        <Link
          to="/"
          className="mb-6 flex items-center justify-center gap-2 font-display text-3xl font-bold text-leaf-700"
        >
          <Store className="text-suki-500" size={30} />
          SukiList
        </Link>
        <p className="-mt-4 mb-6 text-center text-sm text-gray-600">
          Utang and inventory for your tindahan
        </p>
        <div className="card rise-in p-7 shadow-lg">
          <h1 className="font-display text-2xl font-bold">{title}</h1>
          <p className="mt-1 text-sm text-gray-600">{subtitle}</p>
          <div className="mt-5">{children}</div>
        </div>
        <p className="mt-5 text-center text-sm text-gray-600">{footer}</p>
      </div>
    </div>
  );
}
