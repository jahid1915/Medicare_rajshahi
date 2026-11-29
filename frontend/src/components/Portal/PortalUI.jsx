import React, { useState, useEffect, useCallback, useRef } from "react";
import { useLanguage } from "../../i18n";
import { portalRequest } from "../../services/portalApi";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Check,
  RefreshCw,
  Inbox,
  AlertCircle,
  ArrowUpRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
export function useCopy() {
  const { lang } = useLanguage();
  return (en, bn) => (lang === "bn" ? bn : en);
}
export function usePortal(path) {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    portalRequest(path, { signal: controller.signal })
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [path, version]);
  return { data, error, loading, reload };
}
const locale = () =>
  localStorage.getItem("niramoy_language") === "bn" ? "bn-BD" : "en-GB";
export const date = (value) =>
  value
    ? new Date(value).toLocaleDateString(locale(), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "Asia/Dhaka",
      })
    : "—";
export const dateTime = (value) =>
  value
    ? new Date(value).toLocaleString(locale(), {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Dhaka",
      })
    : "—";
export const money = (value) =>
  value == null
    ? "—"
    : new Intl.NumberFormat(locale(), {
        style: "currency",
        currency: "BDT",
        maximumFractionDigits: 2,
      }).format(value);
const STATUS_BN = {
  active: "সক্রিয়",
  inactive: "নিষ্ক্রিয়",
  pending: "অপেক্ষমান",
  pending_payment: "পেমেন্ট অপেক্ষমান",
  unpaid: "অপরিশোধিত",
  paid: "পরিশোধিত",
  successful: "সফল",
  failed: "ব্যর্থ",
  cancelled: "বাতিল",
  confirmed: "নিশ্চিত",
  waiting: "অপেক্ষারত",
  in_progress: "চলমান",
  completed: "সম্পন্ন",
  expired: "মেয়াদোত্তীর্ণ",
  requested: "অনুরোধ করা হয়েছে",
  accepted: "গ্রহণ করা হয়েছে",
  arriving: "পৌঁছাচ্ছেন",
  picked_up: "যাত্রী তুলেছেন",
  on_trip: "যাত্রারত",
  offline: "অফলাইন",
  available: "উপলব্ধ",
  preparing: "প্রস্তুত হচ্ছে",
  out_for_delivery: "ডেলিভারির পথে",
  delivered: "ডেলিভারি সম্পন্ন",
  patient_reported: "রোগীর দেওয়া তথ্য",
  doctor_approved: "চিকিৎসক অনুমোদিত",
  verified: "যাচাইকৃত",
  unverified: "অযাচাইকৃত",
  revoked: "বাতিল করা হয়েছে",
  preview: "প্রিভিউ",
  paused: "বিরত",
  running: "চলমান",
  unbilled: "বিল তৈরি হয়নি",
  prescription_required: "প্রেসক্রিপশন প্রয়োজন",
  prescription_unknown: "প্রেসক্রিপশনের তথ্য নেই",
  otc: "প্রেসক্রিপশন ছাড়া",
  in_stock: "মজুত আছে",
  low_stock: "মজুত কম",
  out_of_stock: "মজুত নেই",
  approved: "অনুমোদিত",
  denied: "প্রত্যাখ্যাত",
  request: "অনুরোধ",
  landing: "পাস খোলা হয়েছে",
  read: "তথ্য দেখা হয়েছে",
  download: "ডাউনলোড",
  appointment_record: "অ্যাপয়েন্টমেন্টের রেকর্ড",
};
export function enumText(value, lang) {
  const key = String(value || "").toLowerCase();
  return lang === "bn" && STATUS_BN[key]
    ? STATUS_BN[key]
    : String(value || "—").replaceAll("_", " ");
}
export function Status({ value }) {
  const { lang } = useLanguage();
  return (
    <span
      className={`p-status p-status--${String(value || "unknown").toLowerCase()}`}
    >
      {enumText(value, lang)}
    </span>
  );
}
export function State({ state, children }) {
  const c = useCopy();
  if (state.loading)
    return (
      <div className="p-loading" role="status" aria-live="polite">
        <div />
        <div />
        <div />
        <span>{c("Loading your workspace…", "আপনার তথ্য লোড হচ্ছে…")}</span>
      </div>
    );
  if (state.error)
    return (
      <div className="p-empty p-error" role="alert">
        <AlertCircle size={28} />
        <h3>{c("We could not load this view", "তথ্য লোড করা যায়নি")}</h3>
        <p>{state.error}</p>
        <button onClick={state.reload}>
          <RefreshCw size={16} />
          {c("Try again", "আবার চেষ্টা করুন")}
        </button>
      </div>
    );
  return children(state.data);
}
export function Empty({ title, children }) {
  const c = useCopy();
  return (
    <div className="p-empty">
      <Inbox size={30} />
      <h3>{title || c("Nothing here yet", "এখনও কোনো তথ্য নেই")}</h3>
      {children && <p>{children}</p>}
    </div>
  );
}
export function PageHeading({ eyebrow, title, description, action }) {
  return (
    <div className="p-page-heading">
      <div>
        <span className="p-eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </div>
  );
}
export function Card({ title, description, action, children, className = "" }) {
  return (
    <section className={`p-card ${className}`}>
      <div className="p-card-head">
        <div>
          {title && <h2>{title}</h2>}
          {description && <p>{description}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
export function Metrics({ items }) {
  const { formatNumber } = useLanguage();
  return (
    <div className="p-metrics">
      {items.map(({ label, value, icon: Icon, note }, i) => (
        <div className="p-metric" key={label}>
          <div className={`p-metric-icon p-tone-${i % 4}`}>
            {Icon && <Icon size={21} />}
          </div>
          <span>{label}</span>
          <strong>
            {typeof value === "number" ? formatNumber(value) : (value ?? "—")}
          </strong>
          {note && <small>{note}</small>}
        </div>
      ))}
    </div>
  );
}
export function Chart({ rows, moneyValues = false }) {
  const c = useCopy();
  if (!rows?.length)
    return (
      <Empty title={c("No measurements to chart", "চার্টের জন্য তথ্য নেই")} />
    );
  return (
    <div
      className="p-chart"
      role="img"
      aria-label={c("Recorded data trend", "রেকর্ড করা তথ্যের প্রবণতা")}
    >
      <ResponsiveContainer width="100%" height={230}>
        <AreaChart data={rows}>
          <defs>
            <linearGradient id="portalChart" x1="0" y1="0" x2="0" y2="1">
              <stop
                offset="0%"
                stopColor="var(--p-accent)"
                stopOpacity={0.25}
              />
              <stop offset="100%" stopColor="var(--p-accent)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid stroke="var(--p-line)" vertical={false} />
          <XAxis
            dataKey="label"
            tick={{ fill: "var(--p-muted)", fontSize: 11 }}
            tickLine={false}
          />
          <YAxis
            tick={{ fill: "var(--p-muted)", fontSize: 11 }}
            tickLine={false}
          />
          <Tooltip
            formatter={(v) => (moneyValues ? money(v) : v)}
            contentStyle={{
              background: "var(--p-surface)",
              border: "1px solid var(--p-line)",
              borderRadius: 12,
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke="var(--p-accent)"
            fill="url(#portalChart)"
            strokeWidth={2.5}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
export function Table({ columns, rows, caption }) {
  if (!rows?.length) return <Empty />;
  return (
    <div className="p-table-scroll">
      <table>
        <caption className="p-sr">{caption}</caption>
        <thead>
          <tr>
            {columns.map((col) => (
              <th key={col.key} scope="col">
                {col.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row._id || row.publicId || i}>
              {columns.map((col) => (
                <td key={col.key} data-label={col.label || ""}>
                  {col.render ? col.render(row) : String(row[col.key] ?? "—")}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Pager({ data, page, setPage }) {
  const c = useCopy();
  if (!data?.total) return null;
  return (
    <div className="p-pager">
      <span>
        {c(
          `${data.total} records · Page ${page}`,
          `${data.total}টি রেকর্ড · পৃষ্ঠা ${page}`,
        )}
      </span>
      <div>
        <button
          className="p-icon-button"
          aria-label={c("Previous page", "আগের পৃষ্ঠা")}
          disabled={page <= 1}
          onClick={() => setPage(page - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          className="p-icon-button"
          aria-label={c("Next page", "পরের পৃষ্ঠা")}
          disabled={page * data.limit >= data.total}
          onClick={() => setPage(page + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </div>
    </div>
  );
}
export function SearchBox({ value, onChange, placeholder }) {
  const c = useCopy();
  return (
    <label className="p-search">
      <Search size={17} />
      <input
        type="search"
        aria-label={placeholder || c("Search records", "রেকর্ড খুঁজুন")}
        placeholder={placeholder || c("Search records…", "রেকর্ড খুঁজুন…")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}
export function useQueryList(endpoint, extra = "") {
  const [page, setPage] = useState(1),
    [search, setSearch] = useState(""),
    [status, setStatus] = useState("all"),
    [debounced, setDebounced] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebounced(search);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);
  const state = usePortal(
    `${endpoint}?page=${page}&limit=20&search=${encodeURIComponent(debounced)}&status=${encodeURIComponent(status)}${extra}`,
  );
  useEffect(() => {
    const update = () => state.reload();
    window.addEventListener("portal-trip-updated", update);
    return () => window.removeEventListener("portal-trip-updated", update);
  }, [state.reload]);
  return { ...state, page, setPage, search, setSearch, status, setStatus };
}
export function ActionForm({ onSubmit, children, label, successText }) {
  const c = useCopy();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [success, setSuccess] = useState("");
  return (
    <form
      className="p-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        setBusy(true);
        setError("");
        setSuccess("");
        try {
          await onSubmit(new FormData(form), form);
          setSuccess(
            successText || c("Saved successfully", "সফলভাবে সংরক্ষিত হয়েছে"),
          );
        } catch (error) {
          setError(error.message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {children}
      {error && (
        <p className="p-message p-error" role="alert">
          {error}
        </p>
      )}
      {success && (
        <p className="p-message p-success" role="status">
          {success}
        </p>
      )}
      <button className="p-primary" disabled={busy}>
        {busy
          ? c("Saving…", "সংরক্ষণ হচ্ছে…")
          : label || c("Save changes", "পরিবর্তন সংরক্ষণ করুন")}
        <ArrowUpRight size={16} />
      </button>
    </form>
  );
}
export function Field({
  label,
  name,
  type = "text",
  value,
  required = false,
  children,
  ...props
}) {
  return (
    <label className="p-field">
      <span>{label}</span>
      {children || (
        <input
          name={name}
          type={type}
          defaultValue={value ?? ""}
          required={required}
          {...props}
        />
      )}
    </label>
  );
}
export function Notice({ children }) {
  return (
    <div className="p-notice">
      <AlertCircle size={18} />
      <p>{children}</p>
    </div>
  );
}
export function AccountSettings() {
  const c = useCopy(),
    state = usePortal("/portal/account");
  return (
    <Card
      title={c(
        "Your account & emergency contact",
        "আপনার অ্যাকাউন্ট ও জরুরি যোগাযোগ",
      )}
    >
      <State state={state}>
        {(d) => (
          <ActionForm
            onSubmit={async (form) => {
              await portalRequest("/portal/account", {
                method: "PATCH",
                body: Object.fromEntries(form),
              });
              state.reload();
            }}
          >
            <p>
              {d.email} · {d.phone}
            </p>
            <Field
              name="name"
              label={c("Full name", "পুরো নাম")}
              value={d.name}
              required
            />
            <Field
              name="emergency_contact_name"
              label={c("Emergency contact name", "জরুরি যোগাযোগের নাম")}
              value={d.emergency_contact_name}
            />
            <Field
              name="emergency_contact_phone"
              label={c("Emergency contact phone", "জরুরি যোগাযোগের ফোন")}
              value={d.emergency_contact_phone}
            />
          </ActionForm>
        )}
      </State>
    </Card>
  );
}
export function ActionButton({
  children,
  action,
  confirmText,
  className = "",
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <button
        className={className}
        disabled={busy}
        onClick={async () => {
          if (confirmText && !window.confirm(confirmText)) return;
          setBusy(true);
          setError("");
          try {
            await action();
          } catch (e) {
            setError(e.message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "…" : children}
      </button>
      {error && (
        <span className="p-error" role="alert">
          {error}
        </span>
      )}
    </>
  );
}
export function PortalSelect({
  value,
  onChange,
  options = [],
  placeholder = "Select...",
  ariaLabel,
  className = "",
  style = {}
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleOutside);
      document.addEventListener("touchstart", handleOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
    };
  }, [open]);

  const normalized = options.map((opt) => {
    if (typeof opt === "object" && opt !== null) {
      return { value: opt.value, label: opt.label || opt.name || opt.value };
    }
    return { value: opt, label: String(opt).replaceAll("_", " ") };
  });

  const selected = normalized.find((o) => String(o.value) === String(value)) || normalized[0];

  return (
    <div
      ref={containerRef}
      className={`portal-custom-select ${className}`}
      style={{ position: "relative", display: "inline-block", minWidth: "175px", ...style }}
    >
      <button
        type="button"
        className="portal-select-trigger"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={ariaLabel}
      >
        <span className="portal-select-label">{selected ? selected.label : placeholder}</span>
        <ChevronDown size={14} className={`portal-select-chevron ${open ? "open" : ""}`} />
      </button>

      {open && (
        <div className="portal-select-menu">
          {normalized.map((opt) => {
            const isSelected = String(opt.value) === String(value);
            return (
              <div
                key={String(opt.value)}
                className={`portal-select-item ${isSelected ? "active" : ""}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {isSelected && <Check size={13} className="portal-select-check" />}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function RecordList({ endpoint, columns, filters }) {
  const state = useQueryList(endpoint),
    c = useCopy();
  return (
    <>
      <div className="p-toolbar">
        <SearchBox value={state.search} onChange={state.setSearch} />
        {filters && (
          <label className="p-field" style={{ margin: 0 }}>
            <span className="p-sr">{c("Status", "অবস্থা")}</span>
            <PortalSelect
              value={state.status}
              onChange={(val) => {
                state.setStatus(val);
                state.setPage(1);
              }}
              options={[
                { value: "all", label: c("All statuses", "সব অবস্থা") },
                ...filters.map((s) => ({
                  value: s,
                  label: s.replaceAll("_", " "),
                })),
              ]}
              ariaLabel={c("Status", "অবস্থা")}
            />
          </label>
        )}
      </div>
      <State state={state}>
        {(data) => (
          <>
            <Table rows={data?.rows} columns={columns} />
            <Pager data={data} page={state.page} setPage={state.setPage} />
          </>
        )}
      </State>
    </>
  );
}
