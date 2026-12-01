import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import {
  Store,
  BookOpen,
  PackageSearch,
  Wallet,
  Search,
  LayoutDashboard,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

const objectives = [
  {
    icon: PackageSearch,
    title: "Product & stock records",
    text: "Add, view, edit and delete items with their names, categories, prices and stock quantities.",
  },
  {
    icon: Wallet,
    title: "Utang & payment tracking",
    text: "Keep a profile for every suki, record what they take on credit, and log partial or full payments.",
  },
  {
    icon: Search,
    title: "Search & filters",
    text: "Look up a customer's balance in seconds and filter the shelf to see which items are running low.",
  },
  {
    icon: LayoutDashboard,
    title: "Simple dashboard",
    text: "See total store sales, total collectibles and low-stock products at a glance.",
  },
];

const steps = [
  { n: "1", title: "Stock your shelves", text: "Enter your products once, with prices and how many you have." },
  { n: "2", title: "Add your suki", text: "Create a profile for each customer who buys on credit." },
  { n: "3", title: "Record utang", text: "Pick an item and quantity. The price is filled in and your stock goes down automatically." },
  { n: "4", title: "Collect payments", text: "Log full or partial payments. The remaining balance updates right away." },
];

const stack = [
  ["React + Tailwind CSS", "The website and screens"],
  ["Axios", "Talks to the server"],
  ["Node.js + Express.js", "REST API and business rules"],
  ["MySQL", "Accounts, products, customers and transactions"],
];

export default function LandingPage() {
  const { user } = useAuth();
  const startPath = user ? "/app" : "/register";

  return (
    <div className="min-h-screen bg-[#faf7f0]">
      <header className="sticky top-0 z-40 border-b border-[#e8e2d2] bg-[#faf7f0]/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4">
          <a href="#top" className="flex items-center gap-2 font-display text-2xl font-bold text-leaf-700">
            <Store className="text-suki-500" size={26} />
            SukiList
          </a>
          <nav className="hidden items-center gap-7 text-sm font-medium md:flex">
            <a href="#problem" className="hover:text-leaf-700">The Problem</a>
            <a href="#features" className="hover:text-leaf-700">Features</a>
            <a href="#how" className="hover:text-leaf-700">How It Works</a>
            <a href="#about" className="hover:text-leaf-700">About the Project</a>
          </nav>
          {user ? (
            <Link to="/app" className="btn btn-primary">
              Open the System
            </Link>
          ) : (
            <div className="flex items-center gap-2">
              <Link to="/login" className="btn btn-ghost">
                Sign in
              </Link>
              <Link to="/register" className="btn btn-primary">
                Sign up
              </Link>
            </div>
          )}
        </div>
      </header>

      <section id="top" className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-16 md:grid-cols-2 md:py-24">
        <div>
          <p className="mb-4 inline-block rounded-full bg-suki-100 px-3 py-1 text-sm font-semibold text-suki-600">
            Para sa tindahan ni Aling Puring
          </p>
          <h1 className="font-display text-4xl font-bold leading-tight text-leaf-900 md:text-6xl">
            Ang utang ng suki, nasa <span className="text-suki-500">SukiList</span> na.
          </h1>
          <p className="mt-5 max-w-lg text-lg text-gray-700">
            A simple web-based system that helps sari-sari store owners track product stocks and
            customer credit (utang) and payments digitally, instead of a worn-out notebook.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to={startPath} className="btn btn-primary px-6 py-3 text-base">
              {user ? "Open the System" : "Get Started Free"} <ArrowRight size={18} />
            </Link>
            <a href="#features" className="btn btn-ghost px-6 py-3 text-base">
              See the Features
            </a>
          </div>
        </div>

        <div className="card p-6 shadow-lg">
          <div className="mb-4 flex items-center justify-between">
            <p className="font-display text-lg font-bold">Aling Nena Santos</p>
            <span className="rounded-full bg-suki-100 px-3 py-1 text-sm font-bold text-suki-600">
              Balance ₱90.00
            </span>
          </div>
          <ul className="divide-y divide-[#eee8d8] text-sm">
            {[
              ["Lucky Me Pancit Canton × 5", "+₱80.00", "text-red-700"],
              ["Coke Mismo × 3", "+₱60.00", "text-red-700"],
              ["Partial payment", "−₱50.00", "text-leaf-700"],
            ].map(([label, amount, color]) => (
              <li key={label} className="flex justify-between py-3">
                <span>{label}</span>
                <span className={`font-semibold ${color}`}>{amount}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-xs text-gray-500">Sample data. Your real records appear here once you start.</p>
        </div>
      </section>

      <section id="problem" className="bg-leaf-900 py-16 text-white">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-bold md:text-4xl">Bakit kailangan ng SukiList?</h2>
            <p className="mt-4 text-leaf-100/90">
              Many sari-sari stores still write utang in a physical notebook. It works, until it
              does not.
            </p>
          </div>
          <ul className="space-y-3">
            {[
              "Notebooks get lost, wet, torn or hard to read.",
              "Adding up a customer's balance by hand invites mistakes.",
              "It is hard to remember which items are almost out of stock.",
              "There is no quick way to see how much money is still waiting to be collected.",
            ].map((item) => (
              <li key={item} className="flex gap-3 rounded-xl bg-white/10 p-4">
                <AlertTriangle className="mt-0.5 shrink-0 text-suki-400" size={20} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="features" className="mx-auto max-w-6xl px-5 py-16 md:py-20">
        <h2 className="font-display text-3xl font-bold text-leaf-900 md:text-4xl">What SukiList can do</h2>
        <p className="mt-3 max-w-2xl text-gray-700">
          Four simple tools, built around how a sari-sari store really runs.
        </p>
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          {objectives.map(({ icon: Icon, title, text }) => (
            <article key={title} className="card flex gap-4 p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-leaf-100 text-leaf-700">
                <Icon size={24} />
              </div>
              <div>
                <h3 className="text-lg font-bold">{title}</h3>
                <p className="mt-1 text-gray-600">{text}</p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section id="how" className="bg-suki-50 py-16 md:py-20">
        <div className="mx-auto max-w-6xl px-5">
          <h2 className="font-display text-3xl font-bold text-leaf-900 md:text-4xl">How it works</h2>
          <div className="mt-10 grid gap-5 md:grid-cols-4">
            {steps.map((s) => (
              <div key={s.n} className="card p-6">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-suki-400 font-bold text-[#3a2300]">
                  {s.n}
                </span>
                <h3 className="mt-4 font-bold">{s.title}</h3>
                <p className="mt-1 text-sm text-gray-600">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="about" className="mx-auto max-w-6xl px-5 py-16 md:py-20">
        <div className="grid gap-10 md:grid-cols-2">
          <div>
            <h2 className="font-display text-3xl font-bold text-leaf-900 md:text-4xl">About the project</h2>
            <p className="mt-4 font-semibold">
              SukiList: A Web-Based Sari-Sari Store Utang (Credit) and Inventory Management System
            </p>
            <h3 className="mt-6 text-sm font-bold uppercase tracking-wide text-suki-600">General objective</h3>
            <p className="mt-2 text-gray-700">
              To develop a simple web-based system that helps sari-sari store owners keep track of
              product stocks and record customer credit (utang) balances and payments digitally
              instead of using a physical notebook.
            </p>
          </div>
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wide text-suki-600">Specific objectives</h3>
            <ul className="mt-3 space-y-3">
              {[
                "Add, view, edit and delete product records including item names, categories, prices and stock quantities.",
                "Create, view, update and delete customer profiles and record credit transactions and partial or full payments.",
                "Provide search and filter features to look up customer balances and check low-stock items.",
                "Calculate each customer's remaining balance and show a dashboard of total store sales, total collectibles and low-stock products.",
              ].map((o) => (
                <li key={o} className="flex gap-3">
                  <CheckCircle2 className="mt-0.5 shrink-0 text-leaf-600" size={20} />
                  <span className="text-gray-700">{o}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <h3 className="mt-14 text-sm font-bold uppercase tracking-wide text-suki-600">Built with</h3>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {stack.map(([name, role]) => (
            <div key={name} className="card p-5">
              <p className="font-bold">{name}</p>
              <p className="text-sm text-gray-600">{role}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-5 pb-16">
        <div className="rounded-3xl bg-leaf-700 px-8 py-12 text-center text-white">
          <BookOpen className="mx-auto text-suki-400" size={32} />
          <h2 className="mt-3 font-display text-3xl font-bold">Ready to retire the notebook?</h2>
          <p className="mx-auto mt-2 max-w-md text-leaf-100">
            Open the system and start recording your products and your suki's utang.
          </p>
          <Link to={startPath} className="btn btn-accent mt-6 px-7 py-3 text-base">
            {user ? "Open SukiList" : "Create your account"} <ArrowRight size={18} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-[#e8e2d2] py-6 text-center text-sm text-gray-500">
        © {new Date().getFullYear()} SukiList · A web-based sari-sari store utang and inventory
        management system.
      </footer>
    </div>
  );
}
