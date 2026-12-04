import { useState } from "react";
import { Copy, Check, Download } from "lucide-react";

export default function RecoveryCodeBox({ code }) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
    } catch (error) {
      setCopied(false);
    }
  }

  function handleDownload() {
    const blob = new Blob([`SukiList recovery code: ${code}\n`], { type: "text/plain" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "sukilist-recovery-code.txt";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="rounded-lg border border-suki-400 bg-suki-50 p-4">
      <p className="text-sm font-medium">Your recovery code</p>
      <p className="mt-2 select-all text-center font-mono text-2xl font-bold tracking-wider">{code}</p>
      <p className="mt-3 text-xs text-gray-600">
        Write it down or save it somewhere safe. It is the only way to reset your password if you forget it, and it
        will not be shown again.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" className="btn btn-ghost" onClick={handleCopy}>
          {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}
        </button>
        <button type="button" className="btn btn-ghost" onClick={handleDownload}>
          <Download size={16} /> Download
        </button>
      </div>
    </div>
  );
}
