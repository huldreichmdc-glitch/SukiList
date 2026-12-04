import { useState } from "react";
import { Copy, Check, MessageSquare, Send } from "lucide-react";
import Modal from "./Modal";
import { peso, formatDay } from "../utils";

function buildMessage(customer, storeName, language) {
  const first = (customer.full_name || "").trim().split(" ")[0];
  const store = storeName || "our store";
  const balance = peso(customer.balance);
  const date = customer.next_due_date ? formatDay(customer.next_due_date) : null;
  const interest =
    customer.interest_amount > 0
      ? language === "tl"
        ? ` (kasama ang ${peso(customer.interest_amount)} interes)`
        : ` (includes ${peso(customer.interest_amount)} interest)`
      : "";

  if (language === "tl") {
    if (customer.is_overdue && date)
      return `Hello ${first}, mula sa ${store}. Ang utang mo na ${balance}${interest} ay due noong ${date}. Paki-bayaran na po kapag kaya na. Salamat po!`;
    if (date)
      return `Hello ${first}, paalala mula sa ${store}: ang utang mo na ${balance}${interest} ay due sa ${date}. Salamat po!`;
    return `Hello ${first}, paalala mula sa ${store}: may balanse ka pa na ${balance}${interest}. Salamat po!`;
  }

  if (customer.is_overdue && date)
    return `Hi ${first}, this is ${store}. Your balance of ${balance}${interest} was due on ${date}. Please settle it when you can. Thank you!`;
  if (date)
    return `Hi ${first}, a friendly reminder from ${store}: your balance of ${balance}${interest} is due on ${date}. Thank you!`;
  return `Hi ${first}, a friendly reminder from ${store}: you still have a balance of ${balance}${interest}. Thank you!`;
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (error) {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch (e) {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }
}

export default function ReminderModal({ customer, storeName, onClose }) {
  const [language, setLanguage] = useState("en");
  const [text, setText] = useState(() => buildMessage(customer, storeName, "en"));
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  function changeLanguage(next) {
    setLanguage(next);
    setText(buildMessage(customer, storeName, next));
    setCopied(false);
  }

  async function handleCopy() {
    const ok = await copyText(text);
    setCopied(ok);
    setFailed(!ok);
    return ok;
  }

  async function handleMessenger() {
    await handleCopy();
    window.open("https://www.messenger.com/", "_blank", "noopener");
  }

  const phone = (customer.phone || "").replace(/[^\d+]/g, "");

  return (
    <Modal title={`Reminder for ${customer.full_name}`} onClose={onClose}>
      <div className="space-y-3">
        <div className="flex gap-2 rounded-lg bg-[#f6f2e6] p-1 text-sm font-medium">
          {[
            ["en", "English"],
            ["tl", "Tagalog"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => changeLanguage(value)}
              className={`flex-1 rounded-md py-1.5 ${language === value ? "bg-white shadow-sm" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div>
          <label htmlFor="reminder-text" className="mb-1 block text-sm font-medium">
            Message (you can edit it)
          </label>
          <textarea
            id="reminder-text"
            className="field"
            rows="5"
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setCopied(false);
            }}
          />
        </div>

        {failed && <p className="text-sm text-red-600">Could not copy. Select the text and copy it yourself.</p>}

        <div className="flex flex-wrap justify-end gap-2 pt-1">
          {phone ? (
            <a className="btn btn-ghost" href={`sms:${phone}?body=${encodeURIComponent(text)}`}>
              <MessageSquare size={16} /> Send by SMS
            </a>
          ) : (
            <span className="self-center text-xs text-gray-500">Add a phone number to send by SMS.</span>
          )}
          <button type="button" className="btn btn-ghost" onClick={handleMessenger}>
            <Send size={16} /> Copy and open Messenger
          </button>
          <button type="button" className="btn btn-primary" onClick={handleCopy}>
            {copied ? <Check size={16} /> : <Copy size={16} />} {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
