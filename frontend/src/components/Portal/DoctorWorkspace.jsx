import React, { useState, useRef } from "react";
import { useAuth } from "../../context/AuthContext";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Stethoscope,
  Pill,
  Wallet,
  Plus,
  HeartPulse,
  Camera,
  Upload,
  Check,
  Lock,
  User,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  Key,
  Mail,
  Phone,
  Sparkles,
  Video,
} from "lucide-react";
import ClinicalAssistantWorkspace from "../Doctor/ClinicalAssistantWorkspace";
import { portalRequest } from "../../services/portalApi";
import {
  useCopy,
  usePortal,
  State,
  Empty,
  PageHeading,
  Card,
  Metrics,
  Table,
  Status,
  ActionButton,
  ActionForm,
  Field,
  Notice,
  RecordList,
  Chart,
  date,
  money,
} from "./PortalUI";
import {
  AppointmentPreview,
  AppointmentTable,
  PrescriptionCards,
} from "./PatientPortal";
function Overview() {
  const c = useCopy(),
    { user } = useAuth(),
    state = usePortal("/portal/doctor/summary");
  return (
    <>
      <PageHeading
        eyebrow={c(
          "A CLEARER VIEW OF YOUR PRACTICE",
          "আপনার চিকিৎসাসেবার পরিষ্কার চিত্র",
        )}
        title={c(
          "Good care starts with a clear day.",
          "সুপরিকল্পিত দিন, উন্নত চিকিৎসাসেবা।",
        )}
        description={c(
          "Your appointments, patient care and practice at a glance.",
          "আপনার অ্যাপয়েন্টমেন্ট, রোগীর সেবা ও কার্যক্রম এক নজরে।",
        )}
        action={
          <Link className="p-primary" to="/doctor-portal/prescriptions">
            <Plus size={16} />
            {c("Write prescription", "প্রেসক্রিপশন লিখুন")}
          </Link>
        }
      />
      <State state={state}>
        {(d) => (
          <>
            <div className="p-welcome">
              <div>
                <span className="p-eyebrow">
                  {c("YOUR CLINICAL WORKSPACE", "আপনার চিকিৎসার কর্মক্ষেত্র")}
                </span>
                <h2>{d.profile.name}</h2>
                <p>
                  {d.profile.specialty} ·{" "}
                  {d.profile.workplace ||
                    c("Your practice", "আপনার চিকিৎসাকেন্দ্র")}
                </p>
                <Status
                  value={d.profile.verified ? "verified" : "unverified"}
                />
              </div>
              <div className="p-welcome-mark" style={{ overflow: 'hidden', padding: 0, width: 72, height: 72, borderRadius: '50%', border: '2.5px solid var(--color-primary, #0d7c6e)', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f0fdfa', flexShrink: 0 }}>
                {(d.profile.imageUrl || user?.avatar || user?.profile_picture) ? (
                  <img
                    src={d.profile.imageUrl || user?.avatar || user?.profile_picture}
                    alt={d.profile.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <Stethoscope size={40} />
                )}
              </div>
            </div>
            <Metrics
              items={[
                {
                  label: c(
                    "Assigned appointments",
                    "নির্ধারিত অ্যাপয়েন্টমেন্ট",
                  ),
                  value: d.stats.appointments,
                  icon: CalendarDays,
                },
                {
                  label: c("Completed consultations", "সম্পন্ন পরামর্শ"),
                  value: d.stats.completed,
                  icon: Stethoscope,
                },
                {
                  label: c("Prescriptions issued", "প্রদত্ত প্রেসক্রিপশন"),
                  value: d.stats.prescriptions,
                  icon: Pill,
                },
                {
                  label: c(
                    "Verified provider allocation",
                    "যাচাইকৃত প্রাপ্য অর্থ",
                  ),
                  value: money(d.finance.totals.providerMinor / 100),
                  icon: Wallet,
                  note: c(
                    "Before payouts and refund allocation",
                    "পেআউট ও রিফান্ড বরাদ্দের আগে",
                  ),
                },
              ]}
            />
            <div className="p-grid">
              <Card
                title={c(
                  "Upcoming patient appointments",
                  "আসন্ন রোগীর অ্যাপয়েন্টমেন্ট",
                )}
                action={
                  <Link to="/doctor-portal/appointments">
                    {c("View schedule", "সময়সূচি দেখুন")} →
                  </Link>
                }
              >
                <AppointmentPreview rows={d.appointments} doctorView />
              </Card>
              <Card title={c("Practice schedule", "চিকিৎসার সময়সূচি")}>
                {d.schedules.length ? (
                  <ul className="p-list">
                    {d.schedules.slice(0, 4).map((s) => (
                      <li key={s._id}>
                        <strong>{s.branchId?.name || "—"}</strong>
                        <p>
                          {s.dayName ||
                            ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][
                              s.dayOfWeek
                            ]}{" "}
                          · {s.startTime}–{s.endTime}
                        </p>
                        <Status value={s.active ? "active" : "inactive"} />
                      </li>
                    ))}
                  </ul>
                ) : (
                  <Empty />
                )}
                <Link className="p-inline-link" to="/doctor-portal/schedule">
                  {c("Manage availability", "সময় নির্ধারণ করুন")} →
                </Link>
              </Card>
            </div>
            <Card
              title={c("Verified earnings trend", "যাচাইকৃত আয়ের প্রবণতা")}
              description={c(
                "Last 30 days · live gateway receipts · BDT",
                "গত ৩০ দিন · লাইভ গেটওয়ে রসিদ · BDT",
              )}
            >
              <Chart
                rows={d.finance.daily.map((r) => ({
                  label: r._id,
                  value: r.value / 100,
                }))}
                moneyValues
              />
            </Card>
          </>
        )}
      </State>
    </>
  );
}
function DoctorActions({ appointment, reload, setClinical }) {
  const c = useCopy(),
    current = appointment.status?.toUpperCase(),
    options =
      {
        CONFIRMED: ["WAITING", "IN_PROGRESS"],
        WAITING: ["IN_PROGRESS", "NO_SHOW"],
        IN_PROGRESS: ["COMPLETED"],
      }[current] || [];
  const labels = {
    WAITING: c("Check in", "উপস্থিত"),
    IN_PROGRESS: c("Start consultation", "পরামর্শ শুরু"),
    NO_SHOW: c("No show", "অনুপস্থিত"),
    COMPLETED: c("Complete", "সম্পন্ন"),
  };
  return (
    <div className="p-row-actions">
      {options.map((status) => (
        <ActionButton
          key={status}
          confirmText={c(
            `Mark this appointment ${status.replaceAll("_", " ").toLowerCase()}?`,
            "অ্যাপয়েন্টমেন্টের অবস্থা পরিবর্তন করবেন?",
          )}
          action={async () => {
            await portalRequest(
              `/portal/doctor/appointments/${appointment._id}`,
              { method: "PATCH", body: { status } },
            );
            reload();
          }}
        >
          {labels[status]}
        </ActionButton>
      ))}
      {setClinical && (
        <button
          onClick={() =>
            setClinical({
              patientId:
                appointment.patientId?._id ||
                appointment.patientId ||
                appointment.patient_id?._id ||
                appointment.patient_id,
              appointmentId: appointment._id,
              name: appointment.patientName || appointment.patient_name,
            })
          }
        >
          {c("Care notes", "চিকিৎসার নোট")}
        </button>
      )}
      {(appointment.consultation_type === 'video' || appointment.roomId || appointment.consultationId) && (
        <Link
          to={`/video-consultation/${appointment.consultationId || appointment.roomId || appointment._id}`}
          style={{
            background: "#0d7c6e", color: "#fff", display: "inline-flex",
            alignItems: "center", gap: 4, textDecoration: "none", padding: "5px 12px",
            borderRadius: 8, fontSize: "0.75rem", fontWeight: 800
          }}
        >
          <Video style={{ width: 12, height: 12 }} />
          <span>{c("Join Video Room", "ভিডিও রুমে যোগ দিন")}</span>
        </Link>
      )}
    </div>
  );
}
function PatientRecords({ clinical, setClinical }) {
  const c = useCopy();
  return (
    <>
      <PageHeading
        eyebrow={c(
          "PATIENT-CONTROLLED SHARING",
          "রোগীর নিয়ন্ত্রণে তথ্য শেয়ার",
        )}
        title={c("Authorized patient records", "অনুমোদিত রোগীর রেকর্ড")}
        description={c(
          "Appointment assignment does not unlock a patient’s private uploads. Ask the patient to approve your health-pass request.",
          "অ্যাপয়েন্টমেন্ট নির্ধারিত হলেই ব্যক্তিগত নথি দেখা যায় না। হেলথ পাসের অনুরোধে রোগীর অনুমতি নিন।",
        )}
      />
      <Card
        title={c(
          "Your assigned appointments",
          "আপনার নির্ধারিত অ্যাপয়েন্টমেন্ট",
        )}
      >
        <AppointmentTable
          endpoint="/portal/doctor/appointments"
          doctorView
          actions={(a, reload) => (
            <DoctorActions
              appointment={a}
              reload={reload}
              setClinical={setClinical}
            />
          )}
        />
      </Card>
      {clinical?.patientId && <PatientClinical clinical={clinical} />}
    </>
  );
}
function PatientClinical({ clinical }) {
  const c = useCopy(),
    state = usePortal(
      `/health/provider/patients/${clinical.patientId}/records`,
    );
  return (
    <div className="p-grid">
      <Card title={clinical.name || c("Selected patient", "নির্বাচিত রোগী")}>
        <State state={state}>
          {(d) =>
            d.rows.length ? (
              <ul className="p-list">
                {d.rows.map((r) => (
                  <li key={r.publicId}>
                    <strong>{r.title}</strong>
                    <p>
                      {date(r.eventDate)} · {r.notes}
                    </p>
                    <Status value={r.verification} />
                  </li>
                ))}
              </ul>
            ) : (
              <Empty />
            )
          }
        </State>
        <Notice>
          {c(
            "To download a selected report, open the patient’s health-pass link. Every access is audited and revocable.",
            "নির্বাচিত রিপোর্ট ডাউনলোড করতে রোগীর হেলথ পাস লিংক খুলুন। প্রতিটি প্রবেশ লগ হয় এবং বাতিল করা যায়।",
          )}
        </Notice>
      </Card>
      <Card title={c("Add a clinical note", "চিকিৎসার নোট যোগ করুন")}>
        <ActionForm
          onSubmit={async (form) => {
            await portalRequest("/portal/doctor/notes", {
              method: "POST",
              body: {
                appointmentId: clinical.appointmentId,
                title: form.get("title"),
                notes: form.get("notes"),
              },
            });
          }}
        >
          <Field
            label={c("Title", "শিরোনাম")}
            name="title"
            required
            maxLength={150}
          />
          <Field label={c("Clinical note", "চিকিৎসার নোট")}>
            <textarea name="notes" required rows={7} maxLength={4000} />
          </Field>
          <Notice>
            {c(
              "This doctor-authored note will be visible in the patient’s health records.",
              "চিকিৎসকের এই নোট রোগীর স্বাস্থ্য রেকর্ডে দেখা যাবে।",
            )}
          </Notice>
        </ActionForm>
      </Card>
    </div>
  );
}
function Prescriptions() {
  const c = useCopy(),
    appointments = usePortal("/portal/doctor/appointments?limit=100"),
    [tab, setTab] = useState("ai_assistant"),
    [items, setItems] = useState([0]),
    [version, setVersion] = useState(0);

  return (
    <>
      <PageHeading
        eyebrow={c("CONTINUITY OF CARE", "ধারাবাহিক চিকিৎসাসেবা")}
        title={c("Prescriptions & Clinical Intelligence", "প্রেসক্রিপশন ও ক্লিনিক্যাল অ্যাসিস্ট্যান্ট")}
      />

      {/* Mode Switcher Tabs */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "8px",
          marginBottom: "18px",
          background: "#f1f5f9",
          padding: "5px",
          borderRadius: "12px",
          width: "100%",
          maxWidth: "fit-content",
          boxSizing: "border-box"
        }}
      >
        <button
          type="button"
          onClick={() => setTab("ai_assistant")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 14px",
            borderRadius: "8px",
            fontWeight: 600,
            fontSize: "0.84rem",
            cursor: "pointer",
            border: "none",
            whiteSpace: "nowrap",
            background: tab === "ai_assistant" ? "#fff" : "transparent",
            color: tab === "ai_assistant" ? "#0d9488" : "#64748b",
            boxShadow: tab === "ai_assistant" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"
          }}
        >
          <Sparkles size={16} />
          {c("AI Clinical Assistant & Smart Rx", "এআই ক্লিনিক্যাল অ্যাসিস্ট্যান্ট")}
        </button>

        <button
          type="button"
          onClick={() => setTab("history")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 14px",
            borderRadius: "8px",
            fontWeight: 600,
            fontSize: "0.84rem",
            cursor: "pointer",
            border: "none",
            whiteSpace: "nowrap",
            background: tab === "history" ? "#fff" : "transparent",
            color: tab === "history" ? "#0f172a" : "#64748b",
            boxShadow: tab === "history" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"
          }}
        >
          <Pill size={16} />
          {c("Issued Prescriptions History", "প্রদত্ত প্রেসক্রিপশন")}
        </button>

        <button
          type="button"
          onClick={() => setTab("manual")}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            padding: "8px 14px",
            borderRadius: "8px",
            fontWeight: 600,
            fontSize: "0.84rem",
            cursor: "pointer",
            border: "none",
            whiteSpace: "nowrap",
            background: tab === "manual" ? "#fff" : "transparent",
            color: tab === "manual" ? "#0f172a" : "#64748b",
            boxShadow: tab === "manual" ? "0 1px 3px rgba(0,0,0,0.1)" : "none"
          }}
        >
          <Plus size={16} />
          {c("Standard Form", "সাধারণ ফরম")}
        </button>
      </div>

      {tab === "ai_assistant" && (
        <ClinicalAssistantWorkspace
          key={version}
          onPrescriptionSigned={() => {
            setVersion((v) => v + 1);
            setTab("history");
          }}
        />
      )}

      {tab === "history" && (
        <Card title={c("Issued prescriptions", "প্রদত্ত প্রেসক্রিপশন")}>
          <PrescriptionCards
            key={version}
            endpoint="/portal/doctor/prescriptions"
          />
        </Card>
      )}

      {tab === "manual" && (
        <Card
          title={c("Write a prescription (Standard)", "প্রেসক্রিপশন লিখুন (সাধারণ)")}
          description={c(
            "Only appointments assigned to your linked doctor profile are accepted.",
            "শুধু আপনার প্রোফাইলে নির্ধারিত অ্যাপয়েন্টমেন্ট গ্রহণ করা হবে।",
          )}
        >
          <State state={appointments}>
            {(d) =>
              d.rows.filter(
                (a) =>
                  !["CANCELLED", "PENDING_PAYMENT", "EXPIRED"].includes(
                    a.status.toUpperCase(),
                  ),
              ).length ? (
                <ActionForm
                  label={c("Issue prescription", "প্রেসক্রিপশন প্রদান")}
                  onSubmit={async (form) => {
                    const medicines = items.map((i) => ({
                      medicine_name: form.get(`name_${i}`),
                      dosage: form.get(`dosage_${i}`),
                      duration: form.get(`duration_${i}`),
                      timing: form.get(`timing_${i}`),
                      instructions: form.get(`instructions_${i}`),
                    }));
                    await portalRequest("/prescriptions", {
                      method: "POST",
                      body: {
                        appointment_id: form.get("appointment_id"),
                        diagnosis: form.get("diagnosis"),
                        chief_complaints: form.get("chief_complaints"),
                        medicines,
                        tests_advised: String(form.get("tests") || "")
                          .split(",")
                          .map((s) => s.trim())
                          .filter(Boolean),
                        advice: form.get("advice"),
                        follow_up_date: form.get("follow_up_date") || null,
                        source_type: "in_person",
                      },
                    });
                    setVersion((v) => v + 1);
                    setTab("history");
                  }}
                >
                  <div className="p-form-grid">
                    <Field
                      label={c(
                        "Assigned appointment",
                        "নির্ধারিত অ্যাপয়েন্টমেন্ট",
                      )}
                    >
                      <select name="appointment_id" required>
                        {d.rows
                          .filter(
                            (a) =>
                              ![
                                "CANCELLED",
                                "PENDING_PAYMENT",
                                "EXPIRED",
                              ].includes(a.status.toUpperCase()),
                          )
                          .map((a) => (
                            <option value={a._id} key={a._id}>
                              {a.patientName ||
                                a.patient_name ||
                                a.patientId?.name}{" "}
                              · {date(a.appointmentDate)} · {a.appointmentId}
                            </option>
                          ))}
                      </select>
                    </Field>
                    <Field
                      label={c("Diagnosis", "রোগনির্ণয়")}
                      name="diagnosis"
                      required
                      maxLength={1000}
                    />
                    <Field
                      label={c("Chief complaints", "প্রধান সমস্যা")}
                      name="chief_complaints"
                      maxLength={1000}
                    />
                    <Field
                      label={c("Follow-up date", "পরবর্তী সাক্ষাতের তারিখ")}
                      name="follow_up_date"
                      type="date"
                    />
                  </div>
                  {items.map((i) => (
                    <fieldset key={i}>
                      <legend>
                        {c("Medicine", "ওষুধ")} {i + 1}
                      </legend>
                      <div className="p-form-grid">
                        {[
                          ["name", "Medicine name", "ওষুধের নাম"],
                          [
                            "dosage",
                            "Dose & frequency",
                            "মাত্রা ও ব্যবহারের সময়",
                          ],
                          ["duration", "Duration", "ব্যবহারের সময়কাল"],
                          ["timing", "Timing", "সময়"],
                          ["instructions", "Instructions", "নির্দেশনা"],
                        ].map(([k, en, bn]) => (
                          <Field
                            key={k}
                            name={`${k}_${i}`}
                            label={c(en, bn)}
                            required={["name", "dosage", "duration"].includes(k)}
                            maxLength={500}
                          />
                        ))}
                      </div>
                      {items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setItems(items.filter((v) => v !== i))}
                        >
                          {c("Remove medicine", "ওষুধ সরান")}
                        </button>
                      )}
                    </fieldset>
                  ))}
                  <button
                    type="button"
                    disabled={items.length >= 30}
                    onClick={() => setItems([...items, Math.max(...items) + 1])}
                  >
                    <Plus size={15} />
                    {c("Add medicine", "ওষুধ যোগ করুন")}
                  </button>
                  <Field
                    label={c(
                      "Diagnostic tests (comma separated)",
                      "পরীক্ষার তালিকা (কমা দিয়ে আলাদা করুন)",
                    )}
                    name="tests"
                    maxLength={2000}
                  />
                  <Field label={c("Advice", "পরামর্শ")}>
                    <textarea name="advice" rows={3} maxLength={4000} />
                  </Field>
                </ActionForm>
              ) : (
                <Empty
                  title={c(
                    "No eligible assigned appointments",
                    "উপযুক্ত নির্ধারিত অ্যাপয়েন্টমেন্ট নেই",
                  )}
                />
              )
            }
          </State>
        </Card>
      )}
    </>
  );
}
function Schedule() {
  const c = useCopy(),
    state = usePortal("/portal/doctor/summary"),
    [dateFilter, setDateFilter] = useState("");
  return (
    <>
      <PageHeading
        eyebrow={c("MAKE SPACE FOR GOOD CARE", "উন্নত সেবার জন্য সময় রাখুন")}
        title={c("Schedule & availability", "সময়সূচি ও প্রাপ্যতা")}
      />
      <AppointmentCalendar />
      <State state={state}>
        {(d) => (
          <div className="p-grid">
            <Card
              title={c("Weekly clinic schedule", "সাপ্তাহিক চিকিৎসার সময়সূচি")}
            >
              <Table
                rows={d.schedules}
                columns={[
                  {
                    key: "branch",
                    label: c("Branch", "শাখা"),
                    render: (s) => s.branchId?.name,
                  },
                  {
                    key: "day",
                    label: c("Day", "দিন"),
                    render: (s) =>
                      [
                        "Sunday",
                        "Monday",
                        "Tuesday",
                        "Wednesday",
                        "Thursday",
                        "Friday",
                        "Saturday",
                      ][s.dayOfWeek],
                  },
                  {
                    key: "time",
                    label: c("Time", "সময়"),
                    render: (s) => `${s.startTime}–${s.endTime}`,
                  },
                  {
                    key: "active",
                    label: c("Status", "অবস্থা"),
                    render: (s) => (
                      <Status value={s.active ? "active" : "inactive"} />
                    ),
                  },
                ]}
              />
              <Link
                className="p-inline-link"
                to="/doctor-portal/workspace/schedule"
              >
                {c(
                  "Open branch management workspace",
                  "শাখা পরিচালনার কর্মক্ষেত্র খুলুন",
                )}{" "}
                →
              </Link>
            </Card>
            <Card title={c("Set a weekly session", "সাপ্তাহিক সেশন নির্ধারণ")}>
              <ActionForm
                onSubmit={async (form) => {
                  await portalRequest("/portal/doctor/schedule", {
                    method: "POST",
                    body: {
                      branchId: form.get("branchId"),
                      dayOfWeek: Number(form.get("dayOfWeek")),
                      startTime: form.get("startTime"),
                      endTime: form.get("endTime"),
                      slotDuration: Number(form.get("slotDuration")),
                      maxPatients: Number(form.get("maxPatients")),
                      active: form.get("active") === "on",
                    },
                  });
                  state.reload();
                }}
              >
                <Field label={c("Branch", "শাখা")}>
                  <select name="branchId" required>
                    {(d.branches || []).map((b) => (
                      <option key={b._id} value={b._id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={c("Day", "দিন")}>
                  <select name="dayOfWeek">
                    {[
                      ["Sunday", "রবিবার"],
                      ["Monday", "সোমবার"],
                      ["Tuesday", "মঙ্গলবার"],
                      ["Wednesday", "বুধবার"],
                      ["Thursday", "বৃহস্পতিবার"],
                      ["Friday", "শুক্রবার"],
                      ["Saturday", "শনিবার"],
                    ].map(([en, bn], i) => (
                      <option key={en} value={i}>
                        {c(en, bn)}
                      </option>
                    ))}
                  </select>
                </Field>
                <div className="p-form-grid">
                  <Field
                    label={c("Start time", "শুরুর সময়")}
                    name="startTime"
                    type="time"
                    required
                  />
                  <Field
                    label={c("End time", "শেষ সময়")}
                    name="endTime"
                    type="time"
                    required
                  />
                  <Field
                    label={c("Minutes per slot", "প্রতি সাক্ষাতের মিনিট")}
                    name="slotDuration"
                    type="number"
                    min={5}
                    max={120}
                    value={20}
                    required
                  />
                  <Field
                    label={c("Maximum patients", "সর্বোচ্চ রোগী")}
                    name="maxPatients"
                    type="number"
                    min={1}
                    max={200}
                    value={20}
                    required
                  />
                </div>
                <label className="p-checkbox">
                  <input type="checkbox" name="active" defaultChecked />
                  {c("Session is active", "সেশন সক্রিয়")}
                </label>
              </ActionForm>
            </Card>
          </div>
        )}
      </State>
    </>
  );
}
function AppointmentCalendar() {
  const c = useCopy(),
    today = new Date(Date.now() + 21600000).toISOString().slice(0, 10),
    [month, setMonth] = useState(today.slice(0, 7)),
    [selected, setSelected] = useState(today),
    state = usePortal("/portal/doctor/calendar?month=" + month);
  const [year, n] = month.split("-").map(Number),
    offset = new Date(Date.UTC(year, n - 1, 1)).getUTCDay(),
    days = new Date(Date.UTC(year, n, 0)).getUTCDate();
  return (
    <Card
      title={c("Appointment calendar", "অ্যাপয়েন্টমেন্টের ক্যালেন্ডার")}
      description={c(
        "Asia/Dhaka · select a day to review assigned appointments.",
        "বাংলাদেশ সময় · নির্ধারিত অ্যাপয়েন্টমেন্ট দেখতে দিন বেছে নিন।",
      )}
      action={
        <input
          type="month"
          aria-label={c("Calendar month", "ক্যালেন্ডারের মাস")}
          value={month}
          min="2000-01"
          max="2100-12"
          onChange={(e) => {
            if (e.target.value) {
              setMonth(e.target.value);
              setSelected(e.target.value + "-01");
            }
          }}
        />
      }
    >
      <State state={state}>
        {(d) => (
          <div className="p-calendar-grid">
            {[
              ["Sun", "রবি"],
              ["Mon", "সোম"],
              ["Tue", "মঙ্গল"],
              ["Wed", "বুধ"],
              ["Thu", "বৃহস্পতি"],
              ["Fri", "শুক্র"],
              ["Sat", "শনি"],
            ].map(([en, bn]) => (
              <strong key={en}>{c(en, bn)}</strong>
            ))}
            {Array.from({ length: offset }, (_, i) => (
              <span aria-hidden="true" key={"empty" + i} />
            ))}
            {Array.from({ length: days }, (_, i) => {
              const day = month + "-" + String(i + 1).padStart(2, "0"),
                count = d.rows.find((r) => r._id === day)?.count || 0;
              return (
                <button
                  key={day}
                  aria-pressed={selected === day}
                  aria-label={`${day}: ${count} ${c("appointments", "টি অ্যাপয়েন্টমেন্ট")}`}
                  onClick={() => setSelected(day)}
                >
                  <span>{i + 1}</span>
                  {count > 0 && (
                    <small>
                      {count} {c("booked", "টি")}
                    </small>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </State>
      <h3>{date(selected)}</h3>
      <AppointmentTable
        key={selected}
        endpoint="/portal/doctor/appointments"
        extraQuery={"&date=" + selected}
        doctorView
        actions={(a, reload) => (
          <DoctorActions appointment={a} reload={reload} />
        )}
      />
    </Card>
  );
}
function Earnings() {
  const c = useCopy(),
    state = usePortal("/portal/doctor/summary");
  return (
    <>
      <PageHeading
        eyebrow={c("TRANSPARENT PRACTICE FINANCES", "স্বচ্ছ আর্থিক হিসাব")}
        title={c("Earnings & payment history", "আয় ও পেমেন্টের ইতিহাস")}
      />
      <State state={state}>
        {(d) => (
          <>
            <Metrics
              items={[
                {
                  label: c("Verified receipts", "যাচাইকৃত রসিদ"),
                  value: money(d.finance.totals.grossMinor / 100),
                  icon: Wallet,
                },
                {
                  label: c("Platform fee allocation", "প্ল্যাটফর্ম ফি বরাদ্দ"),
                  value: money(d.finance.totals.feeMinor / 100),
                  icon: Wallet,
                },
                {
                  label: c("Provider entitlement", "চিকিৎসকের প্রাপ্য"),
                  value: money(d.finance.totals.providerMinor / 100),
                  icon: Wallet,
                },
                {
                  label: c("Verified payouts", "যাচাইকৃত পেআউট"),
                  value: c("Unavailable", "পাওয়া যাচ্ছে না"),
                  icon: Wallet,
                },
              ]}
            />
            <Notice>
              {c(
                "Entitlements are calculated from live verified receipts before refund allocation. Bank settlement, payout and refund reconciliation are not available; no transfer is initiated here.",
                "লাইভ যাচাইকৃত রসিদ থেকে রিফান্ড বরাদ্দের আগে প্রাপ্য হিসাব করা হয়। ব্যাংক নিষ্পত্তি, পেআউট ও রিফান্ড সমন্বয় পাওয়া যাচ্ছে না।",
              )}
            </Notice>
            <Card title={c("Last 30 days", "গত ৩০ দিন")}>
              <Chart
                rows={d.finance.daily.map((r) => ({
                  label: r._id,
                  value: r.value / 100,
                }))}
                moneyValues
              />
            </Card>
          </>
        )}
      </State>
      <Card
        title={c(
          "Verified transaction allocations",
          "যাচাইকৃত লেনদেনের বরাদ্দ",
        )}
      >
        <RecordList
          endpoint="/portal/doctor/transactions"
          columns={[
            {
              key: "occurredAt",
              label: c("Date", "তারিখ"),
              render: (r) => date(r.occurredAt),
            },
            {
              key: "grossMinor",
              label: c("Gross", "মোট"),
              render: (r) => money(r.grossMinor / 100),
            },
            {
              key: "feeMinor",
              label: c("Platform fee", "প্ল্যাটফর্ম ফি"),
              render: (r) => money(r.feeMinor / 100),
            },
            {
              key: "providerMinor",
              label: c("Entitlement", "প্রাপ্য"),
              render: (r) => money(r.providerMinor / 100),
            },
            {
              key: "settlementStatus",
              label: c("Settlement", "নিষ্পত্তি"),
              render: (r) => <Status value={r.settlementStatus} />,
            },
          ]}
        />
      </Card>
    </>
  );
}
function Profile() {
  const c = useCopy();
  const state = usePortal("/portal/doctor/summary");
  const { user, updateProfile, changePassword, fetchProfile } = useAuth();

  const [photoPreview, setPhotoPreview] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [pwFeedback, setPwFeedback] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isChangingPw, setIsChangingPw] = useState(false);
  const fileInputRef = useRef(null);

  // Form input states
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [designation, setDesignation] = useState("");
  const [qualifications, setQualifications] = useState("");
  const [workplace, setWorkplace] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [bmdcRegistration, setBmdcRegistration] = useState("");
  const [consultationFee, setConsultationFee] = useState(800);
  const [availableTelemed, setAvailableTelemed] = useState(false);
  const [biography, setBiography] = useState("");
  const [isInitialized, setIsInitialized] = useState(false);

  // Password fields
  const [currentPw, setCurrentPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirmPw, setConfirmPw] = useState("");

  const initData = (d) => {
    if (isInitialized) return;
    setName(d.profile.name || user?.name || "");
    setPhone(user?.phone || d.profile.chambers?.[0]?.appointment || "");
    setEmail(user?.email || d.profile.email || "");
    setDesignation(d.profile.designation || "");
    setQualifications(d.profile.qualifications || "");
    setWorkplace(d.profile.workplace || "");
    setSpecialty(d.profile.specialty || "");
    setBmdcRegistration(d.profile.bmdcRegistration || "");
    setConsultationFee(d.profile.consultation_fee || 800);
    setAvailableTelemed(Boolean(d.profile.available_for_telemedicine));
    setBiography(d.profile.biography || "");
    setIsInitialized(true);
  };

  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 6 * 1024 * 1024) {
      setFeedback({ type: "error", text: c("Photo must be less than 6MB", "ছবির সাইজ ৬ মেগাবাইটের কম হতে হবে") });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setPhotoPreview(reader.result);
      setFeedback({ type: "info", text: c("New photo loaded! Click 'Save Profile & Photo' below.", "নতুন ছবি লোড হয়েছে! সংরক্ষণ করতে নিচের বাটনে চাপুন।") });
    };
    reader.readAsDataURL(file);
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    try {
      setIsSaving(true);
      setFeedback(null);

      const payload = {
        name: name.trim(),
        phone: phone.trim(),
        email: email.trim(),
        designation: designation.trim(),
        qualifications: qualifications.trim(),
        workplace: workplace.trim(),
        specialty: specialty.trim(),
        bmdcRegistration: bmdcRegistration.trim(),
        consultation_fee: Number(consultationFee) || 0,
        available_for_telemedicine: availableTelemed,
        biography: biography.trim(),
      };

      if (photoPreview) {
        payload.avatar = photoPreview;
        payload.imageUrl = photoPreview;
        payload.profile_picture = photoPreview;
      }

      // Save via portal doctor profile endpoint
      await portalRequest("/portal/doctor/profile", {
        method: "PATCH",
        body: payload
      });

      // Also update AuthContext so user avatar/name updates in navbar immediately
      if (updateProfile) {
        await updateProfile({
          name: payload.name,
          phone: payload.phone,
          ...(photoPreview ? { avatar: photoPreview, profile_picture: photoPreview } : {})
        });
      }

      setFeedback({ type: "success", text: c("Profile and settings updated successfully in MongoDB Atlas!", "প্রোফাইল, ছবি ও তথ্য সফলভাবে সংরক্ষিত হয়েছে!") });
      state.reload();
      if (fetchProfile) fetchProfile();
    } catch (err) {
      setFeedback({ type: "error", text: err.message || c("Failed to update profile", "প্রোফাইল আপডেট করতে সমস্যা হয়েছে") });
    } finally {
      setIsSaving(false);
    }
  };

  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setPwFeedback(null);
    if (!currentPw || !newPw) {
      setPwFeedback({ type: "error", text: c("Current and new passwords are required", "বর্তমান ও নতুন পাসওয়ার্ড আবশ্যক") });
      return;
    }
    if (newPw.length < 6) {
      setPwFeedback({ type: "error", text: c("New password must be at least 6 characters", "নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে") });
      return;
    }
    if (confirmPw && newPw !== confirmPw) {
      setPwFeedback({ type: "error", text: c("Passwords do not match", "পাসওয়ার্ড দুটি মিলছে না") });
      return;
    }

    try {
      setIsChangingPw(true);
      await changePassword({
        current_password: currentPw,
        new_password: newPw,
        confirm_password: confirmPw
      });
      setPwFeedback({ type: "success", text: c("Password changed successfully!", "পাসওয়ার্ড সফলভাবে পরিবর্তন করা হয়েছে!") });
      setCurrentPw("");
      setNewPw("");
      setConfirmPw("");
    } catch (err) {
      setPwFeedback({ type: "error", text: err.message || c("Failed to change password", "পাসওয়ার্ড পরিবর্তন ব্যর্থ হয়েছে") });
    } finally {
      setIsChangingPw(false);
    }
  };

  return (
    <>
      <PageHeading
        eyebrow={c("SETTINGS & PRACTICE PROFILE", "সেটিংস ও প্রোফাইল ব্যবস্থাপনা")}
        title={c("Doctor Profile & Security Settings", "ডাক্তার প্রোফাইল ও নিরাপত্তা সেটিংস")}
        description={c(
          "Update your personal photo, clinical credentials, consultation details, and account password.",
          "আপনার ছবি, চিকিৎসা সংক্রান্ত যোগ্যতা, কনসালটেশন ফি ও পাসওয়ার্ড পরিবর্তন করুন।"
        )}
      />

      <State state={state}>
        {(d) => {
          initData(d);
          const currentImg = photoPreview || d.profile.imageUrl || user?.avatar || user?.profile_picture;

          return (
            <div style={{ display: "flex", flexDirection: "column", gap: "24px", maxWidth: "980px" }}>
              
              {/* Feedback Alert */}
              {feedback && (
                <div style={{
                  padding: "14px 18px", borderRadius: "10px", fontSize: "0.875rem",
                  display: "flex", alignItems: "center", gap: "10px",
                  background: feedback.type === "error" ? "rgba(239, 68, 68, 0.1)" : feedback.type === "info" ? "rgba(14, 165, 233, 0.1)" : "rgba(16, 185, 129, 0.1)",
                  color: feedback.type === "error" ? "#dc2626" : feedback.type === "info" ? "#0284c7" : "#059669",
                  border: `1px solid ${feedback.type === "error" ? "#fca5a5" : feedback.type === "info" ? "#bae6fd" : "#6ee7b7"}`
                }}>
                  {feedback.type === "error" ? <AlertCircle size={18} /> : <Check size={18} />}
                  <span>{feedback.text}</span>
                </div>
              )}

              {/* Card 1: Profile Photo & Verification */}
              <Card title={c("Profile Photo & Verification Status", "প্রোফাইল ছবি ও ভেরিফিকেশন স্ট্যাটাস")}>
                <div style={{ display: "flex", alignItems: "center", gap: "24px", flexWrap: "wrap", padding: "8px 0" }}>
                  <div style={{ position: "relative", width: "96px", height: "96px", borderRadius: "50%", border: "3px solid var(--color-primary, #0d7c6e)", overflow: "hidden", background: "#f0fdfa", flexShrink: 0, boxShadow: "0 6px 16px rgba(13, 124, 110, 0.15)" }}>
                    {currentImg ? (
                      <img src={currentImg} alt={name || "Doctor"} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                    ) : (
                      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", color: "#0d7c6e", fontSize: "2rem", fontWeight: 800 }}>
                        {name ? name.slice(0, 1) : "D"}
                      </div>
                    )}
                  </div>

                  <div style={{ display: "flex", flexDirection: "column", gap: "8px", flex: 1, minWidth: "220px" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                      <strong style={{ fontSize: "1.1rem", color: "var(--color-text-primary, #0f172a)" }}>{name || d.profile.name}</strong>
                      <Status value={d.profile.verified ? "verified" : "unverified"} />
                    </div>
                    <p style={{ fontSize: "0.8125rem", color: "var(--color-text-muted, #64748b)", margin: 0 }}>
                      {c("Upload a clear, professional medical headshot (PNG, JPG, or WEBP up to 5MB).", "একটি পরিষ্কার ও পেশাদার ছবি আপলোড করুন (সর্বোচ্চ ৫ মেগাবাইট)।")}
                    </p>

                    <div style={{ display: "flex", gap: "10px", marginTop: "4px", flexWrap: "wrap" }}>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handlePhotoSelect}
                        accept="image/png, image/jpeg, image/jpg, image/webp"
                        style={{ display: "none" }}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="btn btn-outline"
                        style={{ display: "inline-flex", alignItems: "center", gap: "6px", fontSize: "0.8125rem", padding: "8px 14px", borderRadius: "8px" }}
                      >
                        <Camera size={15} />
                        {c("Upload New Photo", "নতুন ছবি আপলোড")}
                      </button>

                      {photoPreview && (
                        <button
                          type="button"
                          onClick={() => { setPhotoPreview(null); setFeedback(null); }}
                          className="btn btn-secondary"
                          style={{ fontSize: "0.8125rem", padding: "8px 12px", borderRadius: "8px" }}
                        >
                          {c("Reset", "রিসেট")}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              </Card>

              {/* Card 2: General Profile & Clinical Information */}
              <Card title={c("Doctor Information & Clinical Practice", "চিকিৎসক ও প্র্যাকটিস তথ্য")}>
                <form onSubmit={handleSaveProfile} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "16px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("Doctor Full Name *", "ডাক্তারের পুরো নাম *")}
                      </label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Prof. Dr. A.B.M. Golam Robbani"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("WhatsApp / Contact Phone *", "হোয়াটসঅ্যাপ / মোবাইল নম্বর *")}
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("Email Address", "ইমেইল ঠিকানা")}
                      </label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="doctor@niramoy.health"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("Designation & Department", "পদবি ও বিভাগ")}
                      </label>
                      <input
                        type="text"
                        value={designation}
                        onChange={(e) => setDesignation(e.target.value)}
                        placeholder="e.g. Former Professor & Head, Dept of Urology"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("Medical Specialty", "মেডিকেল স্পেশাল্টি")}
                      </label>
                      <input
                        type="text"
                        value={specialty}
                        onChange={(e) => setSpecialty(e.target.value)}
                        placeholder="e.g. Urology, Cardiology, Pediatrics"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("BMDC Registration No.", "বিএমডিসি নিবন্ধন নম্বর")}
                      </label>
                      <input
                        type="text"
                        value={bmdcRegistration}
                        onChange={(e) => setBmdcRegistration(e.target.value)}
                        placeholder="e.g. A-89421"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("Hospital / Workplace Institution", "কর্মস্থল / হাসপাতাল")}
                      </label>
                      <input
                        type="text"
                        value={workplace}
                        onChange={(e) => setWorkplace(e.target.value)}
                        placeholder="e.g. Barind Medical College & Hospital"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                        {c("Consultation Fee (BDT ৳)", "পরামর্শ ফি (টাকা ৳)")}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="50"
                        value={consultationFee}
                        onChange={(e) => setConsultationFee(e.target.value)}
                        placeholder="800"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                      {c("Academic Degrees & Qualifications", "ডিগ্রি ও শিক্ষাগত যোগ্যতা")}
                    </label>
                    <input
                      type="text"
                      value={qualifications}
                      onChange={(e) => setQualifications(e.target.value)}
                      placeholder="e.g. MBBS, FCPS (Surgery), MS (Urology)"
                      style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                    />
                  </div>

                  <div>
                    <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px", color: "var(--color-text-primary, #0f172a)" }}>
                      {c("Professional Biography & Medical Focus", "পেশাগত পরিচিতি ও চিকিৎসার বিবরণ")}
                    </label>
                    <textarea
                      rows={3}
                      value={biography}
                      onChange={(e) => setBiography(e.target.value)}
                      placeholder="Summarize your clinical experience, specializations, and patient care approach..."
                      style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem", resize: "vertical" }}
                    />
                  </div>

                  <label style={{ display: "flex", alignItems: "center", gap: "10px", cursor: "pointer", padding: "10px 14px", borderRadius: "8px", background: "var(--color-bg-muted, #f8fafc)", border: "1px solid var(--color-border, #e2e8f0)" }}>
                    <input
                      type="checkbox"
                      checked={availableTelemed}
                      onChange={(e) => setAvailableTelemed(e.target.checked)}
                      style={{ width: "18px", height: "18px", accentColor: "var(--color-primary, #0d7c6e)", cursor: "pointer" }}
                    />
                    <span style={{ fontSize: "0.875rem", fontWeight: 600 }}>
                      {c("Available for Telemedicine / Video Consultations in Rajshahi", "টেলিকনসালটেশন / ভিডিও পরামর্শের জন্য উপলব্ধ")}
                    </span>
                  </label>

                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "8px" }}>
                    <button
                      type="submit"
                      disabled={isSaving}
                      className="btn btn-primary"
                      style={{ padding: "12px 24px", fontSize: "0.9375rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px", borderRadius: "8px" }}
                    >
                      {isSaving ? <RefreshCw size={16} className="animate-spin" /> : <Check size={16} />}
                      {isSaving ? c("Saving Profile...", "সংরক্ষণ করা হচ্ছে...") : c("Save Profile & Photo", "প্রোফাইল ও ছবি সংরক্ষণ করুন")}
                    </button>
                  </div>
                </form>
              </Card>

              {/* Card 3: Security & Password Management */}
              <Card title={c("Account Security & Password", "অ্যাকাউন্ট নিরাপত্তা ও পাসওয়ার্ড পরিবর্তন")}>
                {pwFeedback && (
                  <div style={{
                    padding: "12px 16px", borderRadius: "8px", marginBottom: "16px", fontSize: "0.85rem",
                    display: "flex", alignItems: "center", gap: "8px",
                    background: pwFeedback.type === "error" ? "rgba(239, 68, 68, 0.1)" : "rgba(16, 185, 129, 0.1)",
                    color: pwFeedback.type === "error" ? "#dc2626" : "#059669",
                    border: `1px solid ${pwFeedback.type === "error" ? "#fca5a5" : "#6ee7b7"}`
                  }}>
                    {pwFeedback.type === "error" ? <AlertCircle size={16} /> : <Check size={16} />}
                    <span>{pwFeedback.text}</span>
                  </div>
                )}

                <form onSubmit={handlePasswordChange} style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "14px" }}>
                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px" }}>
                        {c("Current Password *", "বর্তমান পাসওয়ার্ড *")}
                      </label>
                      <input
                        type="password"
                        required
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        placeholder="••••••••••••"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px" }}>
                        {c("New Password *", "নতুন পাসওয়ার্ড *")}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={newPw}
                        onChange={(e) => setNewPw(e.target.value)}
                        placeholder="At least 6 characters"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>

                    <div>
                      <label style={{ display: "block", fontSize: "0.8125rem", fontWeight: 700, marginBottom: "6px" }}>
                        {c("Confirm New Password *", "নতুন পাসওয়ার্ড নিশ্চিত করুন *")}
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={confirmPw}
                        onChange={(e) => setConfirmPw(e.target.value)}
                        placeholder="Re-enter new password"
                        style={{ width: "100%", padding: "10px 14px", borderRadius: "8px", border: "1px solid var(--color-border, #cbd5e1)", fontSize: "0.875rem" }}
                      />
                    </div>
                  </div>

                  <div style={{ display: "flex", justifyContent: "flex-end", marginTop: "4px" }}>
                    <button
                      type="submit"
                      disabled={isChangingPw}
                      className="btn btn-secondary"
                      style={{ padding: "10px 20px", fontSize: "0.875rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px", borderRadius: "8px" }}
                    >
                      {isChangingPw ? <RefreshCw size={15} className="animate-spin" /> : <Lock size={15} />}
                      {isChangingPw ? c("Updating...", "পরিবর্তন হচ্ছে...") : c("Update Password", "পাসওয়ার্ড পরিবর্তন করুন")}
                    </button>
                  </div>
                </form>
              </Card>

            </div>
          );
        }}
      </State>
    </>
  );
}

export default function DoctorWorkspace({ section = "overview" }) {
  const c = useCopy(),
    [clinical, setClinical] = useState(null);
  if (section === "overview") return <Overview />;
  if (section === "patients")
    return <PatientRecords clinical={clinical} setClinical={setClinical} />;
  if (section === "prescriptions") return <Prescriptions />;
  if (section === "schedule") return <Schedule />;
  if (section === "earnings") return <Earnings />;
  if (section === "profile") return <Profile />;
  if (section === "notifications")
    return (
      <>
        <PageHeading title={c("Notifications", "বিজ্ঞপ্তি")} />
        <Card
          title={c("Updates for your practice", "আপনার চিকিৎসাসেবার হালনাগাদ")}
        >
          <RecordList
            endpoint="/portal/doctor/notifications"
            columns={[
              { key: "title", label: c("Title", "শিরোনাম") },
              { key: "message", label: c("Message", "বার্তা") },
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
  return (
    <>
      <PageHeading
        title={
          section === "consultations"
            ? c("Consultation history", "পরামর্শের ইতিহাস")
            : c("Patient appointments", "রোগীর অ্যাপয়েন্টমেন্ট")
        }
      />
      <Card title={c("Assigned care", "নির্ধারিত চিকিৎসাসেবা")}>
        <AppointmentTable
          endpoint={`/portal/doctor/${section === "consultations" ? "consultations" : "appointments"}`}
          doctorView
          actions={(a, reload) => (
            <DoctorActions
              appointment={a}
              reload={reload}
              setClinical={setClinical}
            />
          )}
        />
      </Card>
      {clinical && <PatientClinical clinical={clinical} />}
    </>
  );
}
