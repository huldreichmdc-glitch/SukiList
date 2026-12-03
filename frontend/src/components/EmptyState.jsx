export default function EmptyState({ icon: Icon, title, text, compact = false, children }) {
  return (
    <div
      className={`flex flex-col items-center text-center ${compact ? "px-4 py-6" : "px-6 py-12"}`}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-[#f3efe4] text-gray-500">
        <Icon size={22} />
      </span>
      <p className="mt-3 font-semibold">{title}</p>
      {text && <p className="mt-1 max-w-sm text-sm text-gray-600">{text}</p>}
      {children && <div className="mt-4">{children}</div>}
    </div>
  );
}
