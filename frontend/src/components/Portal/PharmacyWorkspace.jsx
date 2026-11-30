import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  Package,
  Boxes,
  Wallet,
  AlertTriangle,
  Plus,
  Store,
  Download,
} from "lucide-react";
import MedicineCorner from "../Pharmacy/MedicineCorner";
import { portalRequest, downloadPrivate } from "../../services/portalApi";
import {
  useCopy,
  usePortal,
  useQueryList,
  State,
  Empty,
  PageHeading,
  Card,
  Metrics,
  Table,
  Pager,
  SearchBox,
  Status,
  PortalSelect,
  ActionButton,
  ActionForm,
  Field,
  Notice,
  Chart,
  date,
  money,
} from "./PortalUI";
function Overview() {
  const c = useCopy(),
    state = usePortal("/portal/pharmacy/summary");
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR COMMUNITY PHARMACY", "আপনার কমিউনিটি ফার্মেসি")}
        title={c(
          "Everyday care, thoughtfully managed.",
          "প্রতিদিনের সেবা, সুপরিকল্পিত পরিচালনা।",
        )}
        description={c(
          "Keep orders moving and essential medicines within reach.",
          "অর্ডার সচল রাখুন এবং প্রয়োজনীয় ওষুধ সহজলভ্য করুন।",
        )}
        action={
          <Link className="p-primary" to="/pharmacy-portal/inventory">
            <Plus size={16} />
            {c("Manage stock", "মজুত পরিচালনা")}
          </Link>
        }
      />
      <State state={state}>
        {(d) => (
          <>
            <div className="p-welcome">
              <div>
                <span className="p-eyebrow">
                  {c("PHARMACY OPERATIONS", "ফার্মেসির কার্যক্রম")}
                </span>
                <h2>
                  {d.pharmacies[0]?.name ||
                    c("Your pharmacy workspace", "আপনার ফার্মেসির কর্মক্ষেত্র")}
                </h2>
                <p>
                  {c(
                    "A clear view of your orders, stock and recorded sales.",
                    "আপনার অর্ডার, মজুত ও সংরক্ষিত বিক্রয়ের পরিষ্কার চিত্র।",
                  )}
                </p>
                <Link className="p-inline-link" to="/pharmacy-portal/orders">
                  {c("Review incoming orders", "নতুন অর্ডার দেখুন")} →
                </Link>
              </div>
              <div className="p-welcome-mark">
                <Store size={50} />
              </div>
            </div>
            {!d.pharmacies.length && (
              <Notice>
                {c(
                  "No pharmacy is linked to this account. Ask an administrator to verify and link your pharmacy.",
                  "এই অ্যাকাউন্টে ফার্মেসি যুক্ত নেই। প্রশাসকের মাধ্যমে ফার্মেসি যাচাই ও যুক্ত করুন।",
                )}
              </Notice>
            )}
            <Metrics
              items={[
                {
                  label: c("Total orders", "মোট অর্ডার"),
                  value: d.stats.orders,
                  icon: Package,
                },
                {
                  label: c("Orders to review", "পর্যালোচনার অর্ডার"),
                  value: d.stats.pending,
                  icon: Package,
                },
                {
                  label: c("Low-stock items", "কম মজুতের ওষুধ"),
                  value: d.stats.lowStock,
                  icon: AlertTriangle,
                },
                {
                  label: c("Recorded paid sales", "পেমেন্ট করা বিক্রয়"),
                  value: money(d.stats.paidSalesMinor / 100),
                  icon: Wallet,
                  note: c(
                    "Includes reported cash collection",
                    "রেকর্ড করা নগদ আদায়সহ",
                  ),
                },
              ]}
            />
            <div className="p-grid">
              <Card
                title={c("Order activity", "অর্ডারের কার্যকলাপ")}
                description={c(
                  "Last 30 days · actual pharmacy orders",
                  "গত ৩০ দিন · প্রকৃত ফার্মেসি অর্ডার",
                )}
              >
                <Chart
                  rows={d.daily.map((r) => ({ label: r._id, value: r.value }))}
                />
              </Card>
              <Card title={c("Inventory health", "মজুতের অবস্থা")}>
                <ul className="p-list">
                  <li>
                    <strong>
                      {d.stats.inventory}{" "}
                      {c("active inventory items", "সক্রিয় মজুতের ওষুধ")}
                    </strong>
                    <p>
                      {c(
                        "Each item uses your pharmacy’s own stock and selling price.",
                        "প্রতিটি ওষুধে আপনার ফার্মেসির নিজস্ব মজুত ও বিক্রয়মূল্য ব্যবহৃত হয়।",
                      )}
                    </p>
                  </li>
                  <li>
                    <strong>
                      {d.stats.lowStock}{" "}
                      {c(
                        "items need restocking",
                        "টি ওষুধ পুনরায় মজুত প্রয়োজন",
                      )}
                    </strong>
                  </li>
                  <li>
                    <strong>
                      {d.stats.expired}{" "}
                      {c("expired items", "টি মেয়াদোত্তীর্ণ ওষুধ")}
                    </strong>
                    <p>
                      {c(
                        "Expired stock is blocked at checkout.",
                        "মেয়াদোত্তীর্ণ মজুত কেনাকাটায় বন্ধ থাকে।",
                      )}
                    </p>
                  </li>
                </ul>
                <Link className="p-inline-link" to="/pharmacy-portal/inventory">
                  {c("Review inventory", "মজুত পর্যালোচনা")} →
                </Link>
              </Card>
            </div>
          </>
        )}
      </State>
    </>
  );
}
function Orders() {
  const c = useCopy(),
    state = useQueryList("/portal/pharmacy/orders"),
    [notice, setNotice] = useState("");
  const transition = async (o, status) => {
    await portalRequest(`/pharmacy-orders/${o._id}/status`, {
      method: "PATCH",
      body: { status },
    });
    state.reload();
  };
  return (
    <>
      <PageHeading
        eyebrow={c("FROM REQUEST TO DELIVERY", "অনুরোধ থেকে ডেলিভারি")}
        title={c("Medicine orders", "ওষুধের অর্ডার")}
        description={c(
          "Review prescriptions before preparing prescription-only medicines.",
          "প্রেসক্রিপশনের ওষুধ প্রস্তুতের আগে প্রেসক্রিপশন যাচাই করুন।",
        )}
      />
      <Card title={c("Incoming & previous orders", "নতুন ও আগের অর্ডার")}>
        <div className="p-toolbar">
          <PortalSelect
            ariaLabel={c("Order status", "অর্ডারের অবস্থা")}
            value={state.status}
            onChange={(val) => {
              state.setStatus(val);
              state.setPage(1);
            }}
            options={[
              { value: "all", label: c("All statuses", "সব অবস্থা") },
              { value: "pending", label: c("Pending", "পেন্ডিং") },
              { value: "confirmed", label: c("Confirmed", "নিশ্চিত") },
              { value: "preparing", label: c("Preparing", "প্রস্তুত হচ্ছে") },
              { value: "out_for_delivery", label: c("Out for delivery", "ডেলিভারিতে আছে") },
              { value: "delivered", label: c("Delivered", "ডেলিভার্ড") },
              { value: "cancelled", label: c("Cancelled", "বাতিল") },
            ]}
          />
        </div>
        <State state={state}>
          {(d) => (
            <>
              <Table
                rows={d.rows}
                columns={[
                  {
                    key: "order",
                    label: c("Order", "অর্ডার"),
                    render: (o) => (
                      <>
                        <strong>{o.order_number}</strong>
                        <small>
                          {o.patient_id?.name} · {date(o.createdAt)}
                        </small>
                        <small>{o.pharmacy_id?.name}</small>
                      </>
                    ),
                  },
                  {
                    key: "items",
                    label: c("Items & prescription", "ওষুধ ও প্রেসক্রিপশন"),
                    render: (o) => (
                      <details>
                        <summary>
                          {o.items.length} {c("items", "টি ওষুধ")}
                        </summary>
                        {o.items.map((i) => (
                          <p key={i.medicine_id}>
                            {i.brand_name} {i.strength} · {i.quantity} ×{" "}
                            {money(i.unit_price)}
                          </p>
                        ))}
                        <p>
                          {c("Prescription", "প্রেসক্রিপশন")}:{" "}
                          {o.prescription_id?.prescription_number || "—"}
                        </p>
                        {o.prescription_id && (
                          <div className="p-row-actions">
                            <ActionButton
                              action={() =>
                                downloadPrivate(
                                  `/prescriptions/${o.prescription_id._id}/pdf`,
                                  "prescription.pdf",
                                )
                              }
                            >
                              {c("Prescription PDF", "প্রেসক্রিপশন PDF")}
                            </ActionButton>
                            <ActionButton
                              action={() =>
                                downloadPrivate(
                                  `/health/order-prescriptions/${o._id}/file`,
                                  "uploaded-prescription",
                                )
                              }
                            >
                              {c("Uploaded document", "আপলোড করা নথি")}
                            </ActionButton>
                          </div>
                        )}
                        <Status
                          value={
                            o.prescription_verified ? "verified" : "unverified"
                          }
                        />
                        {o.prescription_required &&
                          !o.prescription_verified && (
                            <ActionButton
                              confirmText={c(
                                "Confirm that a qualified pharmacist has reviewed this prescription and its medicines?",
                                "নিশ্চিত করছেন যে যোগ্য ফার্মাসিস্ট প্রেসক্রিপশন ও ওষুধ যাচাই করেছেন?",
                              )}
                              action={async () => {
                                await portalRequest(
                                  `/pharmacy-orders/${o._id}/verify-prescription`,
                                  { method: "PATCH", body: {} },
                                );
                                state.reload();
                              }}
                            >
                              {c("Verify prescription", "প্রেসক্রিপশন যাচাই")}
                            </ActionButton>
                          )}
                      </details>
                    ),
                  },
                  {
                    key: "delivery",
                    label: c("Delivery", "ডেলিভারি"),
                    render: (o) => (
                      <details>
                        <summary>
                          {o.delivery_type?.replaceAll("_", " ")}
                        </summary>
                        <p>
                          {o.delivery_address?.recipient_name} ·{" "}
                          {o.delivery_address?.phone}
                        </p>
                        <p>
                          {o.delivery_address?.street},{" "}
                          {o.delivery_address?.area}
                        </p>
                      </details>
                    ),
                  },
                  {
                    key: "total_amount",
                    label: c("Total & payment", "মোট ও পেমেন্ট"),
                    render: (o) => (
                      <>
                        {money(o.total_amount)}
                        <small>
                          <Status value={o.payment_status} />
                        </small>
                      </>
                    ),
                  },
                  {
                    key: "status",
                    label: c("Fulfilment", "পরিপূরণ"),
                    render: (o) => (
                      <>
                        <Status value={o.status} />
                        <div className="p-row-actions">
                          {(
                            {
                              pending: ["confirmed"],
                              confirmed: ["preparing"],
                              preparing:
                                o.delivery_type === "pickup"
                                  ? ["delivered"]
                                  : ["out_for_delivery"],
                              out_for_delivery: ["delivered"],
                            }[o.status] || []
                          ).map((status) => (
                            <ActionButton
                              key={status}
                              confirmText={c(
                                "Confirm this order status change? Marking COD delivered records cash collection.",
                                "অর্ডারের অবস্থা পরিবর্তন করবেন? ক্যাশ অন ডেলিভারি সম্পন্ন করলে নগদ আদায় রেকর্ড হবে।",
                              )}
                              action={() => transition(o, status)}
                            >
                              {
                                {
                                  confirmed: c("Confirm", "নিশ্চিত"),
                                  preparing: c("Prepare", "প্রস্তুত"),
                                  out_for_delivery: c("Dispatch", "পাঠান"),
                                  delivered: c(
                                    "Delivered / paid",
                                    "ডেলিভারি / পেমেন্ট সম্পন্ন",
                                  ),
                                }[status]
                              }
                            </ActionButton>
                          ))}
                          {["pending", "confirmed", "preparing"].includes(
                            o.status,
                          ) && (
                            <ActionButton
                              confirmText={c(
                                "Cancel this order and restore its stock?",
                                "অর্ডার বাতিল করে মজুত ফেরত দেবেন?",
                              )}
                              action={async () => {
                                await portalRequest(
                                  `/pharmacy-orders/${o._id}/cancel`,
                                  {
                                    method: "PATCH",
                                    body: {
                                      reason: "Pharmacy cancelled after review",
                                    },
                                  },
                                );
                                state.reload();
                              }}
                            >
                              {c("Cancel", "বাতিল")}
                            </ActionButton>
                          )}
                        </div>
                      </>
                    ),
                  },
                ]}
              />
              <Pager data={d} page={state.page} setPage={state.setPage} />
            </>
          )}
        </State>
      </Card>
    </>
  );
}
function MedicinePicker({ selected, setSelected }) {
  const c = useCopy(),
    [search, setSearch] = useState(""),
    [query, setQuery] = useState("");
  useEffect(() => {
    const t = setTimeout(() => setQuery(search), 300);
    return () => clearTimeout(t);
  }, [search]);
  const state = usePortal(
    `/medicines?search=${encodeURIComponent(query)}&limit=20`,
  );
  return (
    <div className="p-field">
      <span>{c("Find a catalog medicine", "ক্যাটালগে ওষুধ খুঁজুন")}</span>
      <SearchBox value={search} onChange={setSearch} />
      <State state={state}>
        {(rows) => (
          <select
            aria-label={c("Catalog medicine", "ক্যাটালগের ওষুধ")}
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">
              {c("Select medicine", "ওষুধ নির্বাচন করুন")}
            </option>
            {rows?.map((m) => (
              <option value={m._id} key={m._id}>
                {m.brand_name} · {m.strength} · {m.manufacturer}
              </option>
            ))}
          </select>
        )}
      </State>
    </div>
  );
}
function Inventory() {
  const c = useCopy(),
    [low, setLow] = useState(false),
    [expiring, setExpiring] = useState(false),
    [category, setCategory] = useState(''),
    categories = usePortal('/medicines/meta/categories'),
    state = useQueryList(
      "/portal/pharmacy/inventory",
      `&lowStock=${low}&expiring=${expiring}&category=${encodeURIComponent(category)}`,
    ),
    summary = usePortal("/portal/pharmacy/summary"),
    [editing, setEditing] = useState(null),
    [medicineId, setMedicine] = useState("");
  return (
    <>
      <PageHeading
        eyebrow={c(
          "THE RIGHT STOCK, AT THE RIGHT TIME",
          "সঠিক সময়ে সঠিক মজুত",
        )}
        title={c("Medicine inventory", "ওষুধের মজুত")}
        description={c(
          "Catalog reference prices never change your selling prices or availability.",
          "ক্যাটালগের রেফারেন্স মূল্য আপনার বিক্রয়মূল্য বা প্রাপ্যতা পরিবর্তন করে না।",
        )}
        action={
          <Link className="p-secondary" to="/pharmacy-portal/imports">
            <Download size={16} />
            {c("Import / export", "আমদানি / রপ্তানি")}
          </Link>
        }
      />
      <Card title={c("Your pharmacy stock", "আপনার ফার্মেসির মজুত")}>
        <div className="p-toolbar">
          <SearchBox value={state.search} onChange={state.setSearch} />
          <select aria-label={c('Inventory category','মজুতের বিভাগ')} value={category} onChange={e=>{setCategory(e.target.value);state.setPage(1);}}><option value="">{c('All categories','সব বিভাগ')}</option>{categories.data?.categories?.map(value=><option key={value} value={value}>{value}</option>)}</select>
          <label className="p-checkbox">
            <input
              type="checkbox"
              checked={low}
              onChange={(e) => {
                setLow(e.target.checked);
                state.setPage(1);
              }}
            />
            {c("Low stock", "কম মজুত")}
          </label>
          <label className="p-checkbox">
            <input
              type="checkbox"
              checked={expiring}
              onChange={(e) => {
                setExpiring(e.target.checked);
                state.setPage(1);
              }}
            />
            {c("Expires within 30 days", "৩০ দিনের মধ্যে মেয়াদ শেষ")}
          </label>
        </div>
        <State state={state}>
          {(d) => (
            <>
              <Table
                rows={d.rows}
                columns={[
                  {
                    key: "medicine",
                    label: c("Medicine", "ওষুধ"),
                    render: (r) => (
                      <>
                        {r.medicine_id?.image_url && (
                          <img
                            className="p-medicine-image"
                            src={r.medicine_id.image_url}
                            alt=""
                            referrerPolicy="no-referrer"
                            loading="lazy"
                          />
                        )}
                        <strong>
                          {r.medicine_id?.brand_name} {r.medicine_id?.strength}
                        </strong>
                        <small>
                          {r.medicine_id?.generic_name} ·{" "}
                          {r.medicine_id?.dosage_form}
                        </small>
                        <small>{r.medicine_id?.manufacturer}</small>
                      </>
                    ),
                  },
                  {
                    key: "batch_number",
                    label: c("Batch / expiry", "ব্যাচ / মেয়াদ"),
                    render: (r) => (
                      <>
                        {r.batch_number || "—"}
                        <small>{date(r.expiry_date)}</small>
                      </>
                    ),
                  },
                  {
                    key: "stock_quantity",
                    label: c("Stock", "মজুত"),
                    render: (r) => (
                      <>
                        {Math.max(
                          0,
                          r.stock_quantity - (r.reserved_quantity || 0),
                        )}
                        <small>{c("Available units", "উপলব্ধ পরিমাণ")}</small>
                      </>
                    ),
                  },
                  {
                    key: "unit_price",
                    label: c("Selling price", "বিক্রয়মূল্য"),
                    render: (r) => money(r.discounted_price ?? r.unit_price),
                  },
                  {
                    key: "stock_status",
                    label: c("Stock status", "মজুতের অবস্থা"),
                    render: (r) => (
                      <Status
                        value={
                          r.expiry_date && new Date(r.expiry_date) < new Date()
                            ? "EXPIRED"
                            : r.stock_status
                        }
                      />
                    ),
                  },
                  {
                    key: "edit",
                    label: c("Action", "কার্যক্রম"),
                    render: (r) => (
                      <button
                        onClick={() => {
                          setEditing(r);
                          setMedicine(r.medicine_id?._id || "");
                          document
                            .getElementById("stock-editor")
                            ?.scrollIntoView({
                              behavior: "smooth",
                              block: "start",
                            });
                        }}
                      >
                        {c("Adjust stock", "মজুত সংশোধন")}
                      </button>
                    ),
                  },
                ]}
              />
              <Pager data={d} page={state.page} setPage={state.setPage} />
            </>
          )}
        </State>
      </Card>
      <div className="p-grid" id="stock-editor">
        <Card
          title={
            editing
              ? c("Adjust inventory", "মজুত সংশোধন")
              : c("Add to inventory", "মজুতে যোগ করুন")
          }
        >
          <State state={summary}>
            {(d) => (
              <ActionForm
                key={editing?._id || "new"}
                onSubmit={async (form) => {
                  await portalRequest("/portal/pharmacy/inventory", {
                    method: "PUT",
                    body: {
                      pharmacyId: form.get("pharmacyId"),
                      medicineId,
                      stockQuantity: Number(form.get("stockQuantity")),
                      unitPrice: Number(form.get("unitPrice")),
                      discountedPrice:
                        form.get("discountedPrice") === ""
                          ? null
                          : Number(form.get("discountedPrice")),
                      batchNumber: form.get("batchNumber"),
                      expiryDate: form.get("expiryDate") || null,
                      reorderLevel: Number(form.get("reorderLevel")),
                      reason: form.get("reason"),
                    },
                  });
                  state.reload();
                  summary.reload();
                }}
              >
                <Field label={c("Pharmacy / branch", "ফার্মেসি / শাখা")}>
                  <select
                    name="pharmacyId"
                    defaultValue={editing?.pharmacy_id?._id}
                  >
                    {d.pharmacies.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                {editing ? (
                  <p>
                    {editing.medicine_id?.brand_name}{" "}
                    {editing.medicine_id?.strength}
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(null);
                        setMedicine("");
                      }}
                    >
                      {c("Add a different item", "অন্য ওষুধ যোগ করুন")}
                    </button>
                  </p>
                ) : (
                  <MedicinePicker
                    selected={medicineId}
                    setSelected={setMedicine}
                  />
                )}
                <div className="p-form-grid">
                  {[
                    [
                      "stockQuantity",
                      "Total stock quantity",
                      "মোট মজুত",
                      editing?.stock_quantity ?? 0,
                    ],
                    [
                      "unitPrice",
                      "Unit selling price (BDT)",
                      "প্রতি এককের বিক্রয়মূল্য (BDT)",
                      editing?.unit_price ?? 0,
                    ],
                    [
                      "discountedPrice",
                      "Discounted price (optional)",
                      "ছাড়ের মূল্য (ঐচ্ছিক)",
                      editing?.discounted_price,
                    ],
                    [
                      "reorderLevel",
                      "Reorder threshold",
                      "পুনরায় মজুতের সীমা",
                      editing?.reorder_level ?? 20,
                    ],
                  ].map(([name, en, bn, value]) => (
                    <Field
                      key={name}
                      label={c(en, bn)}
                      name={name}
                      type="number"
                      min={0}
                      step={
                        name.includes("Price") || name === "unitPrice"
                          ? ".01"
                          : "1"
                      }
                      value={value}
                      required={name !== "discountedPrice"}
                    />
                  ))}
                  <Field
                    label={c("Batch number", "ব্যাচ নম্বর")}
                    name="batchNumber"
                    value={editing?.batch_number}
                  />
                  <Field
                    label={c("Expiry date", "মেয়াদ শেষ")}
                    name="expiryDate"
                    type="date"
                    value={editing?.expiry_date?.slice(0, 10)}
                  />
                </div>
                <Field
                  label={c("Adjustment reason", "সংশোধনের কারণ")}
                  name="reason"
                  required
                  minLength={10}
                  maxLength={500}
                />
              </ActionForm>
            )}
          </State>
        </Card>
        <Card
          title={c(
            "Add an original medicine record",
            "নিজস্ব ওষুধের রেকর্ড যোগ করুন",
          )}
        >
          <Notice>
            {c(
              "Use independently verified product packaging or authorized data. This creates a catalog entry only; stock must be added separately.",
              "নিজে যাচাই করা পণ্যের প্যাকেট বা অনুমোদিত তথ্য ব্যবহার করুন। এটি শুধু ক্যাটালগে যোগ হবে; মজুত আলাদাভাবে যোগ করুন।",
            )}
          </Notice>
          <OriginalMedicine />
        </Card>
      </div>
    </>
  );
}
function OriginalMedicine() {
  const c = useCopy();
  return (
    <ActionForm
      label={c("Create medicine record", "ওষুধের রেকর্ড তৈরি")}
      onSubmit={async (form) => {
        await portalRequest("/medicines", {
          method: "POST",
          body: {
            ...Object.fromEntries(form),
            requires_prescription: form.get("requires_prescription") === "on",
            is_otc: form.get("requires_prescription") !== "on",
            unit_price: 0,
          },
        });
      }}
    >
      {[
        ["brand_name", "Brand name", "ব্র্যান্ডের নাম"],
        ["generic_name", "Generic / active ingredient", "জেনেরিক / উপাদান"],
        ["strength", "Strength", "শক্তি"],
        ["manufacturer", "Manufacturer", "প্রস্তুতকারক"],
      ].map(([k, en, bn]) => (
        <Field key={k} name={k} label={c(en, bn)} required maxLength={300} />
      ))}
      <Field label={c("Dosage form", "ওষুধের ধরন")}>
        <select name="dosage_form">
          {[
            "Tablet",
            "Capsule",
            "Syrup",
            "Suspension",
            "Injection",
            "Ointment",
            "Eye Drops",
            "Inhaler",
            "Sachet",
            "Powder",
            "Other",
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </Field>
      <Field label={c("Category", "বিভাগ")}>
        <select name="category">
          {[
            "Analgesic & Antipyretic",
            "Gastrointestinal",
            "Antibiotic",
            "Antihistamine",
            "Cardiovascular",
            "Antidiabetic",
            "Vitamin & Mineral",
            "Respiratory",
            "Dermatological",
            "Neurological & Psychiatric",
            "Ophthalmic",
            "Emergency & Critical",
            "Other",
          ].map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </Field>
      <label className="p-checkbox">
        <input type="checkbox" name="requires_prescription" />
        {c("Prescription required", "প্রেসক্রিপশন প্রয়োজন")}
      </label>
      <label className="p-checkbox">
        <input type="checkbox" required />
        {c(
          "I verified these details from an authorized source.",
          "অনুমোদিত উৎস থেকে তথ্যগুলো যাচাই করেছি।",
        )}
      </label>
    </ActionForm>
  );
}
function Imports() {
  const c = useCopy(),
    state = usePortal("/portal/pharmacy/summary"),
    [preview, setPreview] = useState(null);
  return (
    <>
      <PageHeading
        eyebrow={c("KEEP YOUR INVENTORY CURRENT", "আপনার মজুত হালনাগাদ রাখুন")}
        title={c("Stock import & export", "মজুত আমদানি ও রপ্তানি")}
      />
      <Notice>
        {c(
          "Import an exported CSV with existing medicine IDs. Up to 500 rows per reviewed batch. Stock changes after preview require a new preview. External catalog imports are managed separately by an administrator.",
          "বিদ্যমান ওষুধের আইডিসহ রপ্তানি করা CSV ব্যবহার করুন। প্রতি ব্যাচে সর্বোচ্চ ৫০০ সারি। প্রিভিউয়ের পরে মজুত পরিবর্তন হলে নতুন প্রিভিউ লাগবে। বাইরের ক্যাটালগ আমদানি প্রশাসক পরিচালনা করেন।",
        )}
      </Notice>
      <div className="p-grid">
        <Card title={c("Review an import", "আমদানি পর্যালোচনা")}>
          <State state={state}>
            {(d) => (
              <ActionForm
                label={c("Validate & preview", "যাচাই ও প্রিভিউ")}
                onSubmit={async (form) => {
                  setPreview(
                    await portalRequest("/portal/pharmacy/import/preview", {
                      method: "POST",
                      body: form,
                    }),
                  );
                }}
              >
                <Field label={c("Pharmacy", "ফার্মেসি")}>
                  <select name="pharmacyId" required>
                    {d.pharmacies.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={c("UTF-8 CSV file", "UTF-8 CSV ফাইল")}>
                  <input
                    type="file"
                    name="file"
                    accept=".csv,text/csv"
                    required
                  />
                </Field>
              </ActionForm>
            )}
          </State>
        </Card>
        <Card title={c("Export current stock", "বর্তমান মজুত রপ্তানি")}>
          <p>
            {c(
              "The exported columns can be edited and imported again. Selling prices are in BDT.",
              "রপ্তানি করা কলাম সম্পাদনা করে আবার আমদানি করতে পারবেন। বিক্রয়মূল্য BDT-তে।",
            )}
          </p>
          <ActionButton
            action={() =>
              downloadPrivate(
                "/portal/pharmacy/stock-export",
                "niramoy-stock.csv",
              )
            }
          >
            <Download size={16} />
            {c("Download stock CSV", "মজুতের CSV ডাউনলোড")}
          </ActionButton>
        </Card>
      </div>
      {preview && (
        <Card
          title={c(
            `${preview.total} rows validated`,
            `${preview.total}টি সারি যাচাইকৃত`,
          )}
          description={c(
            "First 20 rows shown · confirmation applies the complete reviewed batch.",
            "প্রথম ২০ সারি দেখানো হয়েছে · নিশ্চিত করলে সম্পূর্ণ ব্যাচ প্রয়োগ হবে।",
          )}
        >
          <Table
            rows={preview.rows}
            columns={[
              { key: "medicine_id", label: c("Medicine ID", "ওষুধের আইডি") },
              { key: "stock_quantity", label: c("Quantity", "পরিমাণ") },
              {
                key: "unit_price",
                label: c("Price", "মূল্য"),
                render: (r) => money(r.unit_price),
              },
              { key: "batch_number", label: c("Batch", "ব্যাচ") },
            ]}
          />
          <ActionForm
            label={c("Confirm stock changes", "মজুত পরিবর্তন নিশ্চিত")}
            onSubmit={async (form) => {
              await portalRequest(
                `/portal/pharmacy/import/${preview.publicId}/confirm`,
                { method: "POST", body: { reason: form.get("reason") } },
              );
              setPreview(null);
            }}
          >
            <Field
              label={c("Reason for import", "আমদানির কারণ")}
              name="reason"
              required
              minLength={10}
            />
            <label className="p-checkbox">
              <input type="checkbox" required />
              {c(
                "I reviewed this batch and approve these stock changes.",
                "ব্যাচটি পর্যালোচনা করেছি এবং মজুত পরিবর্তনের অনুমতি দিচ্ছি।",
              )}
            </label>
          </ActionForm>
        </Card>
      )}
    </>
  );
}
function Finance() {
  const c = useCopy(),
    state = usePortal("/portal/pharmacy/summary");
  return (
    <>
      <PageHeading title={c("Revenue & payments", "বিক্রয় ও পেমেন্ট")} />
      <State state={state}>
        {(d) => (
          <>
            <Metrics
              items={[
                {
                  label: c(
                    "Recorded paid sales",
                    "রেকর্ড করা পেমেন্টের বিক্রয়",
                  ),
                  value: money(d.stats.paidSalesMinor / 100),
                  icon: Wallet,
                },
                {
                  label: c("Verified gateway gross", "যাচাইকৃত গেটওয়ের মোট"),
                  value: money(d.finance.totals.grossMinor / 100),
                  icon: Wallet,
                },
                {
                  label: c("Verified platform fees", "যাচাইকৃত প্ল্যাটফর্ম ফি"),
                  value: money(d.finance.totals.feeMinor / 100),
                  icon: Wallet,
                },
                {
                  label: c("Bank payouts", "ব্যাংক পেআউট"),
                  value: c("Unavailable", "পাওয়া যাচ্ছে না"),
                  icon: Wallet,
                },
              ]}
            />
            <Notice>
              {c(
                "Recorded sales include pharmacy-reported cash-on-delivery collections. Verified gateway ledger allocations are separate. Refund settlement and payout workflows are unavailable; no refund or transfer is initiated by this dashboard.",
                "রেকর্ড করা বিক্রয়ে ফার্মেসির ক্যাশ অন ডেলিভারি আদায় অন্তর্ভুক্ত। যাচাইকৃত গেটওয়ে বরাদ্দ আলাদা। রিফান্ড নিষ্পত্তি ও পেআউটের কার্যক্রম পাওয়া যাচ্ছে না।",
              )}
            </Notice>
            <Card
              title={c(
                "Order activity · last 30 days",
                "অর্ডারের কার্যকলাপ · গত ৩০ দিন",
              )}
            >
              <Chart
                rows={d.daily.map((r) => ({ label: r._id, value: r.value }))}
              />
            </Card>
            <Link className="p-primary" to="/pharmacy-portal/orders">
              {c(
                "Review payment status by order",
                "অর্ডার অনুযায়ী পেমেন্ট দেখুন",
              )}
            </Link>
          </>
        )}
      </State>
    </>
  );
}
function Profile() {
  const c = useCopy(),
    state = usePortal("/portal/pharmacy/summary"),
    [selected, setSelected] = useState("");
  return (
    <>
      <PageHeading
        title={c("Pharmacy profile & branches", "ফার্মেসির প্রোফাইল ও শাখা")}
      />
      <State state={state}>
        {(d) => {
          const pharmacy =
            d.pharmacies.find((p) => p._id === selected) || d.pharmacies[0];
          return pharmacy ? (
            <Card
              title={c(
                "Your linked pharmacy locations",
                "আপনার যুক্ত ফার্মেসির অবস্থান",
              )}
            >
              <Field label={c("Pharmacy / branch", "ফার্মেসি / শাখা")}>
                <select
                  value={pharmacy._id}
                  onChange={(e) => setSelected(e.target.value)}
                >
                  {d.pharmacies.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </Field>
              <p>
                {c("License", "লাইসেন্স")}: {pharmacy.license_number || "—"} ·{" "}
                <Status
                  value={pharmacy.is_verified ? "verified" : "unverified"}
                />
              </p>
              <ActionForm
                key={pharmacy._id}
                onSubmit={async (form) => {
                  await portalRequest(
                    `/portal/pharmacy/profile/${pharmacy._id}`,
                    {
                      method: "PATCH",
                      body: {
                        name: form.get("name"),
                        phone: form.get("phone"),
                        email: form.get("email"),
                        address: form.get("address"),
                        area: form.get("area"),
                        opening_hours: {
                          open: form.get("open"),
                          close: form.get("close"),
                        },
                        delivery_areas: String(form.get("delivery_areas") || "")
                          .split(",")
                          .map((v) => v.trim())
                          .filter(Boolean),
                      },
                    },
                  );
                  state.reload();
                }}
              >
                <div className="p-form-grid">
                  {[
                    ["name", "Pharmacy name", "ফার্মেসির নাম"],
                    ["phone", "Phone", "ফোন"],
                    ["email", "Email", "ইমেইল"],
                    ["address", "Address", "ঠিকানা"],
                    ["area", "Area", "এলাকা"],
                  ].map(([k, en, bn]) => (
                    <Field
                      key={k}
                      label={c(en, bn)}
                      name={k}
                      value={pharmacy[k]}
                      required={k !== "email"}
                    />
                  ))}
                  <Field
                    label={c("Opening time", "খোলার সময়")}
                    name="open"
                    value={pharmacy.opening_hours?.open}
                  />
                  <Field
                    label={c("Closing time", "বন্ধের সময়")}
                    name="close"
                    value={pharmacy.opening_hours?.close}
                  />
                </div>
                <Field
                  label={c(
                    "Delivery areas (comma separated)",
                    "ডেলিভারির এলাকা (কমা দিয়ে আলাদা)",
                  )}
                  name="delivery_areas"
                  value={pharmacy.delivery_areas?.join(", ")}
                />
              </ActionForm>
              <Notice>
                {c(
                  "Branch ownership, licensing and verification are managed by an administrator.",
                  "শাখার মালিকানা, লাইসেন্স ও যাচাই প্রশাসক পরিচালনা করেন।",
                )}
              </Notice>
            </Card>
          ) : (
            <Empty title={c("No linked pharmacy", "কোনো যুক্ত ফার্মেসি নেই")} />
          );
        }}
      </State>
    </>
  );
}
export default function PharmacyWorkspace({ section = "overview" }) {
  if (section === "overview") return <Overview />;
  if (section === "orders") return <Orders />;
  if (section === "inventory") return <MedicineCorner />;
  if (section === "imports") return <Imports />;
  if (section === "finance") return <Finance />;
  return <Profile />;
}
