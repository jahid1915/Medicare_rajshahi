import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Pill,
  FolderHeart,
  Wallet,
  Plus,
  HeartPulse,
  ArrowUpRight,
  ShieldCheck,
  FileText,
  Download,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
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
  Status,
  Table,
  Pager,
  SearchBox,
  ActionForm,
  Field,
  Notice,
  RecordList,
  ActionButton,
  Chart,
  date,
  money,
} from "./PortalUI";
import HealthPass from "./HealthPass";
export function AppointmentPreview({ rows, doctorView = false }) {
  const c = useCopy();
  if (!rows?.length)
    return (
      <Empty
        title={c("No upcoming appointments", "কোনো আসন্ন অ্যাপয়েন্টমেন্ট নেই")}
      />
    );
  return rows.map((a) => (
    <div className="p-appointment" key={a._id}>
      <div className="p-date-tile">
        <span>
          {new Date(a.appointmentDate).toLocaleDateString("en-GB", {
            month: "short",
            timeZone: "Asia/Dhaka",
          })}
        </span>
        <strong>
          {new Date(a.appointmentDate).toLocaleDateString("en-GB", {
            day: "numeric",
            timeZone: "Asia/Dhaka",
          })}
        </strong>
      </div>
      <div className="p-appointment-info">
        <strong>
          {doctorView
            ? a.patientName || a.patient_name || c("Patient", "রোগী")
            : a.doctorId?.name ||
              a.doctor_id?.name ||
              c(
                "Doctor information unavailable",
                "ডাক্তারের তথ্য পাওয়া যায়নি",
              )}
        </strong>
        <p>
          {doctorView
            ? a.time_slot
            : a.doctorId?.specialty || a.doctor_id?.specialty}
        </p>
        <p>
          {a.branchId?.name || a.time_slot} ·{" "}
          {a.serialNumber || c("Serial pending", "সিরিয়াল অপেক্ষমান")}
        </p>
      </div>
      <Status value={a.status} />
    </div>
  ));
}
function Overview() {
  const c = useCopy(),
    state = usePortal("/portal/patient/summary");
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR HEALTH, IN ONE PLACE", "আপনার স্বাস্থ্য, এক জায়গায়")}
        title={c(
          "A little clarity. A healthier day.",
          "সুস্থ দিনের শুরু, নিজের যত্নে।",
        )}
        description={c(
          "Your appointments, records and care team, connected.",
          "আপনার অ্যাপয়েন্টমেন্ট, রেকর্ড ও চিকিৎসাসেবা একসাথে।",
        )}
        action={
          <Link className="p-primary" to="/dashboard/doctors">
            <Plus size={16} />
            {c("Book an appointment", "অ্যাপয়েন্টমেন্ট নিন")}
          </Link>
        }
      />
      <State state={state}>
        {(d) => (
          <>
            <div className="p-welcome">
              <div>
                <span className="p-eyebrow">
                  {c("WELCOME BACK", "স্বাগতম")}
                </span>
                <h2>
                  {c(
                    `Good to see you, ${d.profile?.name || "there"}.`,
                    `${d.profile?.name || ""}, আপনাকে স্বাগতম।`,
                  )}
                </h2>
                <p>
                  {c(
                    "Take your next step with a clear view of your care. Your private health records stay under your control.",
                    "আপনার চিকিৎসার পরবর্তী পদক্ষেপ সহজে নিন। ব্যক্তিগত স্বাস্থ্য রেকর্ডের নিয়ন্ত্রণ আপনার হাতে।",
                  )}
                </p>
                <Link className="p-inline-link" to="/dashboard/health-pass">
                  {c("Manage your health pass", "হেলথ পাস পরিচালনা করুন")}
                  <ArrowUpRight size={14} />
                </Link>
              </div>
              <div className="p-welcome-mark">
                <HeartPulse size={52} />
              </div>
            </div>
            <Metrics
              items={[
                {
                  label: c("Upcoming appointments", "আসন্ন অ্যাপয়েন্টমেন্ট"),
                  value: d.stats.upcoming,
                  icon: CalendarDays,
                },
                {
                  label: c("Medicine orders", "ওষুধের অর্ডার"),
                  value: d.stats.orders,
                  icon: Pill,
                },
                {
                  label: c("Health records", "স্বাস্থ্য রেকর্ড"),
                  value: d.stats.records,
                  icon: FolderHeart,
                },
                {
                  label: c("Pending payments", "বকেয়া পেমেন্ট"),
                  value: d.stats.pendingPayments,
                  icon: Wallet,
                },
              ]}
            />
            <div className="p-grid">
              <Card
                title={c(
                  "Your next appointments",
                  "আপনার পরবর্তী অ্যাপয়েন্টমেন্ট",
                )}
                description={c(
                  "Make room for your wellbeing",
                  "আপনার সুস্থতার জন্য সময় রাখুন",
                )}
                action={
                  <Link to="/dashboard/appointments">
                    {c("View all", "সব দেখুন")} →
                  </Link>
                }
              >
                <AppointmentPreview rows={d.appointments} />
              </Card>
              <Card
                title={c("Your health summary", "আপনার স্বাস্থ্য সংক্ষেপ")}
                description={c(
                  "Information you have provided",
                  "আপনার দেওয়া তথ্য",
                )}
              >
                <dl className="p-detail-lines">
                  {[
                    ["Blood group", "রক্তের গ্রুপ", "blood_group"],
                    ["Allergies", "অ্যালার্জি", "allergies"],
                    [
                      "Existing conditions",
                      "বিদ্যমান রোগ",
                      "existing_conditions",
                    ],
                    [
                      "Current medications",
                      "বর্তমান ওষুধ",
                      "current_medications",
                    ],
                  ].map(([en, bn, key]) => (
                    <div key={key}>
                      <dt>{c(en, bn)}</dt>
                      <dd>
                        {d.profile?.[key] || c("Not provided", "দেওয়া হয়নি")}
                      </dd>
                    </div>
                  ))}
                </dl>
                <Link className="p-inline-link" to="/dashboard/settings">
                  {c("Update your information", "আপনার তথ্য হালনাগাদ করুন")}
                  <ArrowUpRight size={14} />
                </Link>
              </Card>
            </div>
            <Card
              title={c("Recent prescriptions", "সাম্প্রতিক প্রেসক্রিপশন")}
              action={
                <Link to="/dashboard/prescriptions">
                  {c("View prescriptions", "প্রেসক্রিপশন দেখুন")} →
                </Link>
              }
            >
              {d.prescriptions.length ? (
                <ul className="p-list">
                  {d.prescriptions.map((rx) => (
                    <li key={rx._id}>
                      <strong>
                        {rx.doctor_name} · {rx.prescription_number}
                      </strong>
                      <p>
                        {date(rx.createdAt)} · {rx.medicines?.length || 0}{" "}
                        {c("medicines", "টি ওষুধ")}
                      </p>
                      <Status
                        value={
                          rx.is_verified
                            ? "doctor_approved"
                            : "patient_reported"
                        }
                      />
                    </li>
                  ))}
                </ul>
              ) : (
                <Empty />
              )}
            </Card>
            <RecentActivity />
          </>
        )}
      </State>
    </>
  );
}
function RecentActivity() {
  const c = useCopy(),
    state = usePortal("/portal/patient/timeline?limit=5");
  return (
    <Card
      title={c("Recent activity", "সাম্প্রতিক কার্যকলাপ")}
      action={
        <Link to="/dashboard/timeline">
          {c("View timeline", "টাইমলাইন দেখুন")} →
        </Link>
      }
    >
      <State state={state}>
        {(d) =>
          d.rows.length ? (
            <ul className="p-list">
              {d.rows.map((r) => (
                <li key={r._id}>
                  <strong>{r.title}</strong>
                  <p>
                    {date(r.date)} ·{" "}
                    <Status value={r.status || r.verification} />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <Empty />
          )
        }
      </State>
    </Card>
  );
}
export function AppointmentTable({
  endpoint = "/portal/patient/appointments",
  doctorView = false,
  actions,
  extraQuery = "",
}) {
  const c = useCopy(),
    state = useQueryList(endpoint, extraQuery);
  return (
    <>
      <div className="p-toolbar">
        <SearchBox
          value={state.search}
          onChange={state.setSearch}
          placeholder={c("Search appointments…", "অ্যাপয়েন্টমেন্ট খুঁজুন…")}
        />
        <select
          aria-label={c("Appointment status", "অ্যাপয়েন্টমেন্টের অবস্থা")}
          value={state.status}
          onChange={(e) => {
            state.setStatus(e.target.value);
            state.setPage(1);
          }}
        >
          <option value="all">{c("All statuses", "সব অবস্থা")}</option>
          {[
            "CONFIRMED",
            "PENDING_PAYMENT",
            "WAITING",
            "IN_PROGRESS",
            "COMPLETED",
            "CANCELLED",
          ].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <State state={state}>
        {(data) => (
          <>
            <Table
              rows={data.rows}
              columns={[
                {
                  key: "doctor",
                  label: doctorView
                    ? c("Patient", "রোগী")
                    : c("Doctor & specialty", "ডাক্তার ও বিশেষত্ব"),
                  render: (a) => (
                    <>
                      <strong>
                        {doctorView
                          ? a.patientName ||
                            a.patient_name ||
                            a.patientId?.name ||
                            a.patient_id?.name
                          : a.doctorId?.name || a.doctor_id?.name || "—"}
                      </strong>
                      <small>
                        {doctorView
                          ? a.appointmentId
                          : a.doctorId?.specialty || a.doctor_id?.specialty}
                      </small>
                    </>
                  ),
                },
                {
                  key: "branch",
                  label: c("Location", "স্থান"),
                  render: (a) => (
                    <>
                      {a.branchId?.name || a.facility_id?.name || "—"}
                      <small>{a.branchId?.address}</small>
                    </>
                  ),
                },
                {
                  key: "date",
                  label: c("Date & time", "তারিখ ও সময়"),
                  render: (a) => (
                    <>
                      {date(a.appointmentDate)}
                      <small>{a.time_slot}</small>
                    </>
                  ),
                },
                {
                  key: "serial",
                  label: c("Serial", "সিরিয়াল"),
                  render: (a) => a.serialNumber || "—",
                },
                {
                  key: "payment",
                  label: c("Payment", "পেমেন্ট"),
                  render: (a) => (
                    <>
                      {money(a.consultationFee)}
                      <small>
                        <Status value={a.paymentStatus} />
                      </small>
                    </>
                  ),
                },
                {
                  key: "status",
                  label: c("Status", "অবস্থা"),
                  render: (a) => (
                    <>
                      <Status value={a.status} />
                      {actions?.(a, state.reload)}
                      {!doctorView &&
                        ["PENDING_PAYMENT", "AWAITING_PAYMENT"].includes(
                          a.status?.toUpperCase(),
                        ) && (
                          <ActionButton
                            action={async () => {
                              const payment = await portalRequest(
                                "/payments/sslcommerz/initiate",
                                {
                                  method: "POST",
                                  body: { appointmentId: a._id },
                                },
                              );
                              const url = new URL(payment.gatewayPageUrl);
                              if (
                                url.protocol !== "https:" &&
                                url.origin !== window.location.origin &&
                                !["localhost", "127.0.0.1"].includes(
                                  url.hostname,
                                )
                              )
                                throw Error("Invalid payment gateway address");
                              window.location.assign(url.href);
                            }}
                          >
                            {c("Continue payment", "পেমেন্ট সম্পন্ন করুন")}
                          </ActionButton>
                        )}
                      {!doctorView &&
                        ["CONFIRMED", "PENDING_PAYMENT"].includes(
                          a.status?.toUpperCase(),
                        ) && (
                          <div className="p-row-actions">
                            <ActionButton
                              confirmText={c(
                                "Cancel this appointment?",
                                "অ্যাপয়েন্টমেন্টটি বাতিল করবেন?",
                              )}
                              action={async () => {
                                await portalRequest(
                                  `/appointments/${a._id}/cancel`,
                                  {
                                    method: "POST",
                                    body: {
                                      reason:
                                        "Patient cancelled from dashboard",
                                    },
                                  },
                                );
                                state.reload();
                              }}
                            >
                              {c("Cancel", "বাতিল")}
                            </ActionButton>
                          </div>
                        )}
                    </>
                  ),
                },
              ]}
              caption={c("Your appointments", "আপনার অ্যাপয়েন্টমেন্ট")}
            />
            <Pager data={data} page={state.page} setPage={state.setPage} />
          </>
        )}
      </State>
    </>
  );
}
function Medicines() {
  const c = useCopy();
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR PURCHASE HISTORY", "আপনার কেনাকাটার ইতিহাস")}
        title={c("My medicines", "আমার ওষুধ")}
        description={c(
          "Order prices are saved at purchase and stay unchanged.",
          "অর্ডারের দাম কেনার সময় সংরক্ষিত হয় এবং অপরিবর্তিত থাকে।",
        )}
        action={
          <Link className="p-primary" to="/dashboard/pharmacy">
            {c("Find a pharmacy", "ফার্মেসি খুঁজুন")}
            <ArrowUpRight size={16} />
          </Link>
        }
      />
      <Card title={c("Medicine orders", "ওষুধের অর্ডার")}>
        <RecordList
          endpoint="/portal/patient/orders"
          filters={[
            "pending",
            "confirmed",
            "preparing",
            "out_for_delivery",
            "delivered",
            "cancelled",
          ]}
          columns={[
            {
              key: "order",
              label: c("Order & pharmacy", "অর্ডার ও ফার্মেসি"),
              render: (o) => (
                <>
                  <strong>{o.order_number}</strong>
                  <small>
                    {o.pharmacy_name || o.pharmacy_id?.name} ·{" "}
                    {date(o.createdAt)}
                  </small>
                </>
              ),
            },
            {
              key: "items",
              label: c("Medicines", "ওষুধ"),
              render: (o) => (
                <details>
                  <summary>
                    {o.items?.length} {c("items", "টি ওষুধ")}
                  </summary>
                  {o.items?.map((i) => (
                    <div className="p-prescription" key={i.medicine_id}>
                      {i.image_url && (
                        <img
                          className="p-medicine-image"
                          src={i.image_url}
                          alt=""
                          loading="lazy"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <strong>
                        {i.brand_name} {i.strength}
                      </strong>
                      <p>
                        {i.quantity} × {money(i.unit_price)} ={" "}
                        {money(i.total_price)}
                      </p>
                    </div>
                  ))}
                  <p>
                    {c("Prescription", "প্রেসক্রিপশন")}:{" "}
                    {o.prescription_id?.prescription_number || "—"}
                  </p>
                </details>
              ),
            },
            {
              key: "total_amount",
              label: c("Total", "মোট"),
              render: (o) => money(o.total_amount),
            },
            {
              key: "payment_status",
              label: c("Payment", "পেমেন্ট"),
              render: (o) => <Status value={o.payment_status} />,
            },
            {
              key: "status",
              label: c("Delivery", "ডেলিভারি"),
              render: (o) => (
                <>
                  <Status value={o.status} />
                  <details>
                    <summary>{c("Order history", "অর্ডারের ইতিহাস")}</summary>
                    {o.timeline?.map((t, i) => (
                      <p key={i}>
                        {date(t.timestamp)} · <Status value={t.status} />
                      </p>
                    ))}
                  </details>
                </>
              ),
            },
          ]}
        />
      </Card>
    </>
  );
}
export function Records({ vehicle = false }) {
  const c = useCopy(),
    endpoint = vehicle ? "/health/vehicle-documents" : "/health/records",
    state = useQueryList(endpoint);
  return (
    <>
      <PageHeading
        eyebrow={c("PRIVATE DOCUMENT VAULT", "ব্যক্তিগত নথির ভান্ডার")}
        title={
          vehicle
            ? c("Registration documents", "নিবন্ধনের নথি")
            : c("Health records", "স্বাস্থ্য রেকর্ড")
        }
        description={c(
          "Private by default. Uploads are clearly marked as self-reported.",
          "ডিফল্টভাবে ব্যক্তিগত। আপলোড করা নথি স্বপ্রদত্ত হিসেবে চিহ্নিত থাকে।",
        )}
      />
      <div className="p-grid">
        <Card title={c("Your documents", "আপনার নথি")}>
          <State state={state}>
            {(d) => (
              <>
                <Table
                  rows={d.rows}
                  columns={[
                    {
                      key: "title",
                      label: c("Document", "নথি"),
                      render: (r) => (
                        <>
                          <strong>{r.title}</strong>
                          <small>
                            {r.kind.replaceAll("_", " ")} · {date(r.eventDate)}
                          </small>
                          <p style={{ whiteSpace: "normal", maxWidth: 280 }}>
                            {r.notes}
                          </p>
                        </>
                      ),
                    },
                    {
                      key: "verification",
                      label: c("Source", "উৎস"),
                      render: (r) => <Status value={r.verification} />,
                    },
                    {
                      key: "actions",
                      label: c("Actions", "কার্যক্রম"),
                      render: (r) => (
                        <div className="p-row-actions">
                          {r.fileName && (
                            <ActionButton
                              action={() =>
                                downloadPrivate(
                                  `${endpoint}/${r.publicId}/file`,
                                  r.fileName,
                                )
                              }
                            >
                              <Download size={13} />
                              {c("Download", "ডাউনলোড")}
                            </ActionButton>
                          )}
                          <ActionButton
                            confirmText={c(
                              "Remove this record from your vault and all active health passes?",
                              "ভান্ডার ও সব হেলথ পাস থেকে রেকর্ডটি সরাবেন?",
                            )}
                            action={async () => {
                              await portalRequest(`${endpoint}/${r.publicId}`, {
                                method: "DELETE",
                              });
                              state.reload();
                            }}
                          >
                            {c("Remove", "সরান")}
                          </ActionButton>
                        </div>
                      ),
                    },
                  ]}
                />
                <Pager data={d} page={state.page} setPage={state.setPage} />
              </>
            )}
          </State>
        </Card>
        <Card title={c("Add a private record", "ব্যক্তিগত রেকর্ড যোগ করুন")}>
          <Notice>
            {c(
              "PDF, PNG or JPEG · up to 8 MB. Files are encrypted in private storage and downloaded only after authorization.",
              "PDF, PNG বা JPEG · সর্বোচ্চ ৮ MB। ফাইল ব্যক্তিগত ভান্ডারে এনক্রিপ্ট করা থাকে এবং অনুমোদনের পর ডাউনলোড হয়।",
            )}
          </Notice>
          <ActionForm
            onSubmit={async (form, el) => {
              if (!form.get("file")?.size) form.delete("file");
              await portalRequest(endpoint, { method: "POST", body: form });
              el.reset();
              state.reload();
            }}
            label={c("Save record", "রেকর্ড সংরক্ষণ করুন")}
          >
            <Field
              label={c("Record title", "রেকর্ডের শিরোনাম")}
              name="title"
              required
              maxLength={150}
            />
            <Field label={c("Record type", "রেকর্ডের ধরন")}>
              <select name="kind">
                {[
                  ["prescription", "Prescription", "প্রেসক্রিপশন"],
                  ["lab_report", "Laboratory report", "পরীক্ষার রিপোর্ট"],
                  ["diagnostic", "Diagnostic result", "ডায়াগনস্টিক ফলাফল"],
                  ["document", "Document", "নথি"],
                ]
                  .filter((r) => !vehicle || r[0] === "document")
                  .map(([v, en, bn]) => (
                    <option key={v} value={v}>
                      {c(en, bn)}
                    </option>
                  ))}
              </select>
            </Field>
            <Field
              label={c("Record date", "রেকর্ডের তারিখ")}
              type="date"
              name="eventDate"
            />
            <Field label={c("Notes (optional)", "নোট (ঐচ্ছিক)")}>
              <textarea name="notes" maxLength={4000} rows={3} />
            </Field>
            <Field
              label={c("Attach a file (optional)", "ফাইল যুক্ত করুন (ঐচ্ছিক)")}
            >
              <input
                type="file"
                name="file"
                accept="application/pdf,image/png,image/jpeg"
              />
            </Field>
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
function Timeline() {
  const c = useCopy(),
    state = useQueryList("/portal/patient/timeline");
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR CARE JOURNEY", "আপনার চিকিৎসার যাত্রা")}
        title={c("Health timeline", "স্বাস্থ্য টাইমলাইন")}
        description={c(
          "Appointments, prescriptions and uploaded records, with their source clearly shown.",
          "অ্যাপয়েন্টমেন্ট, প্রেসক্রিপশন ও আপলোড করা রেকর্ড উৎসসহ দেখুন।",
        )}
      />
      <Card title={c("Your recorded history", "আপনার রেকর্ডের ইতিহাস")}>
        <State state={state}>
          {(d) => (
            <>
              {d.rows.length ? (
                <div className="p-timeline">
                  {d.rows.map((r, i) => (
                    <article key={r._id || i}>
                      <small>{date(r.date)}</small>
                      <h3>{r.title}</h3>
                      <p>{r.kind.replaceAll("_", " ")}</p>
                      <Status value={r.status || r.verification} />
                    </article>
                  ))}
                </div>
              ) : (
                <Empty />
              )}
              <Pager data={d} page={state.page} setPage={state.setPage} />
            </>
          )}
        </State>
      </Card>
    </>
  );
}
export function PrescriptionCards({
  endpoint = "/portal/patient/prescriptions",
}) {
  const c = useCopy(),
    state = useQueryList(endpoint);
  return (
    <State state={state}>
      {(d) => (
        <>
          {d.rows.length ? (
            d.rows.map((rx) => (
              <article className="p-prescription" key={rx._id}>
                <div className="p-toolbar">
                  <div>
                    <h3>{rx.prescription_number}</h3>
                    <p>
                      {rx.doctor_name} · {date(rx.createdAt)}
                    </p>
                  </div>
                  <Status
                    value={
                      rx.is_verified ? "doctor_approved" : "patient_reported"
                    }
                  />
                </div>
                {rx.diagnosis && (
                  <p>
                    {c("Diagnosis", "রোগনির্ণয়")}: {rx.diagnosis}
                  </p>
                )}
                <Table
                  rows={rx.medicines}
                  columns={[
                    { key: "medicine_name", label: c("Medicine", "ওষুধ") },
                    { key: "dosage", label: c("Dosage", "মাত্রা") },
                    { key: "duration", label: c("Duration", "সময়কাল") },
                    {
                      key: "instructions",
                      label: c("Instructions", "নির্দেশনা"),
                    },
                  ]}
                />
                {rx.advice && <p>{rx.advice}</p>}
                {rx.follow_up_date && (
                  <p>
                    {c("Follow-up", "পরবর্তী সাক্ষাৎ")}:{" "}
                    {date(rx.follow_up_date)}
                  </p>
                )}
                <ActionButton
                  action={() =>
                    downloadPrivate(
                      `/prescriptions/${rx._id}/pdf`,
                      `${rx.prescription_number}.pdf`,
                    )
                  }
                >
                  <Download size={14} />
                  {c("Download prescription", "প্রেসক্রিপশন ডাউনলোড")}
                </ActionButton>
              </article>
            ))
          ) : (
            <Empty />
          )}
          <Pager data={d} page={state.page} setPage={state.setPage} />
        </>
      )}
    </State>
  );
}
function Analytics() {
  const c = useCopy(),
    [kind, setKind] = useState("weight"),
    state = usePortal(`/health/measurements?kind=${kind}&limit=100`),
    labels = {
      weight: c("Weight (kg)", "ওজন (kg)"),
      systolic: c("Systolic blood pressure (mmHg)", "সিস্টোলিক রক্তচাপ (mmHg)"),
      diastolic: c(
        "Diastolic blood pressure (mmHg)",
        "ডায়াস্টোলিক রক্তচাপ (mmHg)",
      ),
      pulse: c("Pulse (bpm)", "নাড়ির গতি (bpm)"),
      temperature: c("Temperature (°C)", "তাপমাত্রা (°C)"),
      glucose: c("Glucose (mmol/L)", "গ্লুকোজ (mmol/L)"),
    };
  return (
    <>
      <PageHeading
        eyebrow={c("MEASURE, REFLECT, SHARE", "মাপুন, দেখুন, শেয়ার করুন")}
        title={c("Health analytics", "স্বাস্থ্য বিশ্লেষণ")}
        description={c(
          "Trends from your recorded measurements. No diagnostic interpretation is generated.",
          "আপনার রেকর্ড করা পরিমাপের প্রবণতা। কোনো রোগনির্ণয় তৈরি করা হয় না।",
        )}
      />
      <Notice>
        {c(
          "These are self-reported values. Discuss unusual readings with a qualified clinician.",
          "এগুলো আপনার দেওয়া পরিমাপ। অস্বাভাবিক ফলাফল সম্পর্কে যোগ্য চিকিৎসকের পরামর্শ নিন।",
        )}
      </Notice>
      <div className="p-grid">
        <Card
          title={labels[kind]}
          action={
            <select
              aria-label={c("Measurement type", "পরিমাপের ধরন")}
              value={kind}
              onChange={(e) => setKind(e.target.value)}
            >
              {Object.entries(labels).map(([k, v]) => (
                <option value={k} key={k}>
                  {v}
                </option>
              ))}
            </select>
          }
        >
          <State state={state}>
            {(d) => (
              <>
                <Chart
                  rows={[...d.rows].reverse().map((m) => ({
                    label: date(m.measuredAt),
                    value: m.value,
                  }))}
                />
                <Table
                  rows={d.rows.slice(0, 10)}
                  columns={[
                    {
                      key: "measuredAt",
                      label: c("Measured on", "পরিমাপের তারিখ"),
                      render: (m) => date(m.measuredAt),
                    },
                    {
                      key: "value",
                      label: c("Value", "মান"),
                      render: (m) => `${m.value} ${m.unit}`,
                    },
                    {
                      key: "source",
                      label: c("Source", "উৎস"),
                      render: () => c("Self-reported", "স্বপ্রদত্ত"),
                    },
                    {
                      key: "remove",
                      label: c("Action", "কার্যক্রম"),
                      render: (m) => (
                        <ActionButton
                          confirmText={c(
                            "Delete this measurement?",
                            "পরিমাপটি মুছবেন?",
                          )}
                          action={async () => {
                            await portalRequest(
                              `/health/measurements/${m._id}`,
                              { method: "DELETE" },
                            );
                            state.reload();
                          }}
                        >
                          {c("Delete", "মুছুন")}
                        </ActionButton>
                      ),
                    },
                  ]}
                />
              </>
            )}
          </State>
        </Card>
        <Card title={c("Record a measurement", "পরিমাপ রেকর্ড করুন")}>
          <ActionForm
            onSubmit={async (form) => {
              await portalRequest("/health/measurements", {
                method: "POST",
                body: {
                  kind,
                  value: Number(form.get("value")),
                  ...(form.get("measuredAt")
                    ? { measuredAt: form.get("measuredAt") }
                    : {}),
                },
              });
              state.reload();
            }}
          >
            <p>{labels[kind]}</p>
            <Field
              label={c("Measured value", "পরিমাপের মান")}
              type="number"
              step="any"
              name="value"
              required
            />
            <Field
              label={c("Measurement date & time", "পরিমাপের তারিখ ও সময়")}
              type="datetime-local"
              name="measuredAt"
            />
          </ActionForm>
        </Card>
      </div>
    </>
  );
}
function Settings() {
  const c = useCopy(),
    state = usePortal("/health/profile");
  return (
    <>
      <PageHeading
        eyebrow={c(
          "YOUR PROFILE, YOUR CHOICES",
          "আপনার প্রোফাইল, আপনার সিদ্ধান্ত",
        )}
        title={c("Profile & privacy", "প্রোফাইল ও গোপনীয়তা")}
      />
      <State state={state}>
        {(d) => (
          <div className="p-grid">
            <Card
              title={c(
                "Personal & emergency information",
                "ব্যক্তিগত ও জরুরি তথ্য",
              )}
            >
              <ActionForm
                onSubmit={async (form) => {
                  await portalRequest("/health/profile", {
                    method: "PATCH",
                    body: Object.fromEntries(
                      [...form].filter(
                        ([k, v]) => k !== "date_of_birth" || v !== "",
                      ),
                    ),
                  });
                  state.reload();
                }}
              >
                <div className="p-form-grid">
                  {[
                    ["name", "Full name", "পুরো নাম"],
                    ["phone", "Phone number", "ফোন নম্বর"],
                    ["address", "Address", "ঠিকানা"],
                    ["blood_group", "Blood group", "রক্তের গ্রুপ"],
                    [
                      "emergency_contact_name",
                      "Emergency contact name",
                      "জরুরি যোগাযোগের নাম",
                    ],
                    [
                      "emergency_contact_phone",
                      "Emergency contact phone",
                      "জরুরি যোগাযোগের ফোন",
                    ],
                    ["emergency_contact_relation", "Relationship", "সম্পর্ক"],
                  ].map(([k, en, bn]) => (
                    <Field
                      key={k}
                      name={k}
                      label={c(en, bn)}
                      value={d[k]}
                      required={k === "name"}
                    />
                  ))}
                  <Field
                    label={c("Date of birth", "জন্মতারিখ")}
                    name="date_of_birth"
                    type="date"
                    value={d.date_of_birth?.slice(0, 10)}
                  />
                </div>
                {[
                  ["allergies", "Allergies", "অ্যালার্জি"],
                  [
                    "existing_conditions",
                    "Existing conditions",
                    "বিদ্যমান রোগ",
                  ],
                  [
                    "current_medications",
                    "Current medications",
                    "বর্তমান ওষুধ",
                  ],
                  [
                    "previous_surgeries",
                    "Previous surgeries",
                    "আগের অস্ত্রোপচার",
                  ],
                  ["medical_history", "Medical history", "চিকিৎসার ইতিহাস"],
                ].map(([k, en, bn]) => (
                  <Field key={k} label={c(en, bn)}>
                    <textarea
                      name={k}
                      defaultValue={d[k]}
                      maxLength={4000}
                      rows={2}
                    />
                  </Field>
                ))}
              </ActionForm>
            </Card>
            <div>
              <Card title={c("Sharing permissions", "শেয়ারিংয়ের অনুমতি")}>
                <Notice>
                  {c(
                    "Records stay private until you select them in a health pass and approve a provider. You can revoke a pass immediately.",
                    "হেলথ পাসে রেকর্ড নির্বাচন করে চিকিৎসককে অনুমতি দেওয়ার আগ পর্যন্ত রেকর্ড ব্যক্তিগত থাকে। যেকোনো সময় পাস বাতিল করতে পারেন।",
                  )}
                </Notice>
                <Link className="p-primary" to="/dashboard/health-pass">
                  <ShieldCheck size={16} />
                  {c("Manage health passes", "হেলথ পাস পরিচালনা")}
                </Link>
              </Card>
              <Card
                title={c("Change your password", "পাসওয়ার্ড পরিবর্তন করুন")}
              >
                <ActionForm
                  onSubmit={async (form) => {
                    await portalRequest("/auth/change-password", {
                      method: "PUT",
                      body: {
                        currentPassword: form.get("currentPassword"),
                        newPassword: form.get("newPassword"),
                      },
                    });
                  }}
                >
                  <Field
                    label={c("Current password", "বর্তমান পাসওয়ার্ড")}
                    type="password"
                    name="currentPassword"
                    required
                    autoComplete="current-password"
                  />
                  <Field
                    label={c("New password", "নতুন পাসওয়ার্ড")}
                    type="password"
                    name="newPassword"
                    required
                    minLength={12}
                    autoComplete="new-password"
                  />
                </ActionForm>
              </Card>
            </div>
          </div>
        )}
      </State>
    </>
  );
}
export function PatientTrips() {
  const c = useCopy(),
    state = usePortal("/ambulance/live");
  return (
    <>
      <PageHeading
        eyebrow={c("TRANSPORT FOR YOUR CARE", "আপনার চিকিৎসার যাতায়াত")}
        title={c("Ambulance trips", "অ্যাম্বুলেন্স যাত্রা")}
      />
      <div className="p-grid">
        <Card title={c("Your trip history", "আপনার যাত্রার ইতিহাস")}>
          <RecordList
            endpoint="/portal/patient/trips"
            columns={[
              {
                key: "tripNumber",
                label: c("Trip", "যাত্রা"),
                render: (t) => (
                  <>
                    <strong>{t.tripNumber}</strong>
                    <small>
                      {t.pickup} → {t.destination}
                    </small>
                  </>
                ),
              },
              {
                key: "status",
                label: c("Status", "অবস্থা"),
                render: (t) => <Status value={t.status} />,
              },
              {
                key: "driver",
                label: c("Driver", "চালক"),
                render: (t) => t.driver?.name,
              },
              {
                key: "tracking",
                label: c("Tracking", "ট্র্যাকিং"),
                render: (t) =>
                  ["accepted", "arriving", "picked_up"].includes(t.status) ? (
                    <TripLocation ambulanceId={t.ambulanceId} />
                  ) : (
                    c("Unavailable", "পাওয়া যাচ্ছে না")
                  ),
              },
            ]}
          />
        </Card>
        <Card title={c("Request a vehicle", "গাড়ির অনুরোধ করুন")}>
          <Notice>
            {c(
              "Availability changes quickly. This request requires driver acceptance and is not an emergency dispatch guarantee. For urgent emergencies contact local emergency services.",
              "গাড়ির প্রাপ্যতা পরিবর্তন হতে পারে। চালকের অনুমোদনের পর অনুরোধ নিশ্চিত হবে। জরুরি প্রয়োজনে স্থানীয় জরুরি সেবায় যোগাযোগ করুন।",
            )}
          </Notice>
          <State state={state}>
            {(d) =>
              d.ambulances?.length ? (
                <ActionForm
                  onSubmit={async (form) => {
                    await portalRequest("/portal/patient/trips", {
                      method: "POST",
                      headers: { "Idempotency-Key": crypto.randomUUID() },
                      body: Object.fromEntries(form),
                    });
                    window.dispatchEvent(new Event("portal-trip-updated"));
                  }}
                  label={c("Request trip", "যাত্রার অনুরোধ")}
                >
                  <Field label={c("Available vehicle", "গাড়ি নির্বাচন")}>
                    <select name="ambulanceId">
                      {d.ambulances
                        .filter((a) => a.status === "available")
                        .map((a) => (
                          <option key={a.ambulanceId} value={a.ambulanceId}>
                            {a.providerName} · {a.vehicleNumber}
                          </option>
                        ))}
                    </select>
                  </Field>
                  {[
                    ["pickup", "Pickup address", "যাত্রী তোলার ঠিকানা"],
                    ["destination", "Destination", "গন্তব্য"],
                    ["contactName", "Contact name", "যোগাযোগের নাম"],
                    ["contactPhone", "Contact phone", "যোগাযোগের ফোন"],
                  ].map(([k, en, bn]) => (
                    <Field key={k} label={c(en, bn)} name={k} required />
                  ))}
                </ActionForm>
              ) : (
                <Empty
                  title={c(
                    "No vehicles currently available",
                    "এই মুহূর্তে কোনো গাড়ি পাওয়া যাচ্ছে না",
                  )}
                />
              )
            }
          </State>
        </Card>
      </div>
    </>
  );
}
function TripLocation({ ambulanceId }) {
  const c = useCopy(),
    [data, setData] = useState(null);
  async function refresh() {
    const result = await portalRequest(
      "/ambulance/tracking/" + encodeURIComponent(ambulanceId),
    );
    setData(result);
  }
  return (
    <div>
      <ActionButton action={refresh}>
        {c("Check assigned vehicle location", "নির্ধারিত গাড়ির অবস্থান দেখুন")}
      </ActionButton>
      {data?.currentLocation ? (
        <a
          className="p-inline-link"
          href={
            "https://www.openstreetmap.org/?mlat=" +
            data.currentLocation.latitude +
            "&mlon=" +
            data.currentLocation.longitude +
            "#map=16/" +
            data.currentLocation.latitude +
            "/" +
            data.currentLocation.longitude
          }
          target="_blank"
          rel="noreferrer"
        >
          {c("Open vehicle map", "গাড়ির মানচিত্র খুলুন")}
        </a>
      ) : (
        data && (
          <p>
            {c(
              "Driver location sharing is off or stale.",
              "চালকের অবস্থান শেয়ার বন্ধ বা পুরোনো।",
            )}
          </p>
        )
      )}
    </div>
  );
}
export default function PatientPortal({ section = "overview" }) {
  const c = useCopy();
  if (section === "overview") return <Overview />;
  if (section === "appointments")
    return (
      <>
        <PageHeading
          eyebrow={c("YOUR CARE CALENDAR", "আপনার চিকিৎসার সময়সূচি")}
          title={c("My appointments", "আমার অ্যাপয়েন্টমেন্ট")}
          action={
            <Link className="p-primary" to="/dashboard/doctors">
              {c("Book appointment", "অ্যাপয়েন্টমেন্ট নিন")}
            </Link>
          }
        />
        <Card title={c("Appointment history", "অ্যাপয়েন্টমেন্টের ইতিহাস")}>
          <AppointmentTable />
        </Card>
      </>
    );
  if (section === "medicines") return <Medicines />;
  if (section === "records") return <Records />;
  if (section === "timeline") return <Timeline />;
  if (section === "analytics") return <Analytics />;
  if (section === "pass") return <HealthPass />;
  if (section === "settings") return <Settings />;
  if (section === "trips") return <PatientTrips />;
  if (section === "prescriptions")
    return (
      <>
        <PageHeading title={c("My prescriptions", "আমার প্রেসক্রিপশন")} />
        <Card title={c("Prescription history", "প্রেসক্রিপশনের ইতিহাস")}>
          <PrescriptionCards />
        </Card>
      </>
    );
  return (
    <>
      <PageHeading title={c("Payment history", "পেমেন্টের ইতিহাস")} />
      <Card title={c("Your transactions", "আপনার লেনদেন")}>
        <RecordList
          endpoint="/portal/patient/payments"
          columns={[
            { key: "payment_number", label: c("Reference", "রেফারেন্স") },
            {
              key: "amount",
              label: c("Amount", "পরিমাণ"),
              render: (r) => money(r.amount),
            },
            {
              key: "status",
              label: c("Status", "অবস্থা"),
              render: (r) => <Status value={r.status} />,
            },
            { key: "service_type", label: c("Service", "সেবা") },
            {
              key: "createdAt",
              label: c("Date", "তারিখ"),
              render: (r) => date(r.createdAt),
            },
          ]}
        />
      </Card>
    </>
  );
}
