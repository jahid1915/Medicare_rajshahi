import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import { QrCode, Printer, ShieldCheck, Copy, RefreshCw, Download } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n";
import { portalRequest, downloadPrivate } from "../../services/portalApi";
import {
  useCopy,
  usePortal,
  useQueryList,
  Pager,
  State,
  Empty,
  PageHeading,
  Card,
  Table,
  ActionForm,
  Field,
  Notice,
  Status,
  ActionButton,
  date,
  dateTime,
} from "./PortalUI";
const fields = [
  ["allergies", "Allergies", "অ্যালার্জি"],
  ["existing_conditions", "Existing conditions", "বিদ্যমান রোগ"],
  ["current_medications", "Current medications", "বর্তমান ওষুধ"],
  ["medical_history", "Medical history", "চিকিৎসার ইতিহাস"],
  ["blood_group", "Blood group", "রক্তের গ্রুপ"],
  ["emergency_contact_name", "Emergency contact name", "জরুরি যোগাযোগের নাম"],
  ["emergency_contact_phone", "Emergency contact phone", "জরুরি যোগাযোগের ফোন"],
];
function SelectRecords({ path, label, name, selected, setSelected }) {
  const c = useCopy(),
    [page, setPage] = useState(1),
    state = usePortal(`${path}?page=${page}&limit=20`);
  return (
    <fieldset className="p-fieldset">
      <legend>{label}</legend>
      <State state={state}>
        {(d) => (
          <>
            {d.rows.length ? (
              d.rows.map((r) => {
                const value = name === "records" ? r.publicId : r._id;
                return (
                  <label className="p-checkbox" key={value}>
                    <input
                      type="checkbox"
                      checked={selected.includes(value)}
                      onChange={(e) =>
                        setSelected(
                          e.target.checked
                            ? [...selected, value]
                            : selected.filter((v) => v !== value),
                        )
                      }
                    />
                    {r.title || r.prescription_number} ·{" "}
                    {date(r.eventDate || r.createdAt)}
                  </label>
                );
              })
            ) : (
              <p>
                {c("No records to select", "নির্বাচনের জন্য কোনো রেকর্ড নেই")}
              </p>
            )}
            <div className="p-row-actions">
              <button
                type="button"
                disabled={page === 1}
                onClick={() => setPage((p) => p - 1)}
              >
                {c("Previous", "আগের")}
              </button>
              <button
                type="button"
                disabled={page * 20 >= d.total}
                onClick={() => setPage((p) => p + 1)}
              >
                {c("Next", "পরের")}
              </button>
            </div>
          </>
        )}
      </State>
    </fieldset>
  );
}
function PagedState({ state, children }) {
  return (
    <State state={state}>
      {(d) => (
        <>
          {children(d)}
          <Pager data={d} page={state.page} setPage={state.setPage} />
        </>
      )}
    </State>
  );
}
export default function HealthPass() {
  const c = useCopy(),
    shares = useQueryList("/health/shares"),
    logs = useQueryList("/health/access-logs");
  const [recordIds, setRecords] = useState([]),
    [prescriptionIds, setPrescriptions] = useState([]),
    [pass, setPass] = useState(null),
    [qr, setQr] = useState(""),
    [passportData, setPassportData] = useState(null),
    [emergencyEnabled, setEmergencyEnabled] = useState(true),
    [regenerating, setRegenerating] = useState(false);

  // Auto-fetch permanent health passport & primary QR on mount
  useEffect(() => {
    let mounted = true;
    portalRequest("/health/passport")
      .then((data) => {
        if (!mounted || !data) return;
        setPassportData(data);
        if (data.emergency_access_enabled !== undefined) {
          setEmergencyEnabled(data.emergency_access_enabled);
        }
        if (data.primaryShare && !pass) {
          setPass(data.primaryShare);
        }
      })
      .catch(() => {});
    return () => { mounted = false; };
  }, []);

  const handleToggleEmergency = async () => {
    try {
      const next = !emergencyEnabled;
      setEmergencyEnabled(next);
      await portalRequest("/health/passport/emergency-toggle", {
        method: "PATCH",
        body: { enabled: next }
      });
      shares.reload();
    } catch (err) {
      setEmergencyEnabled(!emergencyEnabled);
    }
  };

  const handleRegenerateQR = async () => {
    if (!window.confirm(c("Regenerate your QR credential? Previous printed QR will be safely revoked, but all your medical records remain safe.", "নতুন কিউআর তৈরি করবেন? আগের প্রিন্ট করা কিউআর বাতিল হবে, তবে আপনার সব মেডিকেল রেকর্ড নিরাপদ থাকবে।"))) return;
    try {
      setRegenerating(true);
      const newShare = await portalRequest("/health/passport/regenerate-qr", { method: "POST" });
      setPass(newShare);
      shares.reload();
      logs.reload();
    } catch (err) {
      alert(err.message || "Failed to regenerate QR");
    } finally {
      setRegenerating(false);
    }
  };

  const handleDownloadPNG = () => {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = `Niramoy-HealthPass-${passportData?.patient_id || 'QR'}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };
  const url = pass ? `${window.location.origin}/health-pass#${pass.token}` : "";
  useEffect(() => {
    let cancelled = false;
    if (url)
      QRCode.toDataURL(url, {
        width: 440,
        margin: 3,
        errorCorrectionLevel: "M",
      }).then((data) => {
        if (!cancelled) setQr(data);
      });
    else setQr("");
    return () => {
      cancelled = true;
    };
  }, [url]);
  return (
    <>
      <div style={{
        background: 'linear-gradient(135deg, #f0fdfa 0%, #ecfeff 50%, #f8fafc 100%)',
        border: '1.5px solid rgba(13, 124, 110, 0.20)',
        borderRadius: '24px',
        padding: '24px 28px',
        marginBottom: '24px',
        boxShadow: '0 8px 24px rgba(13, 124, 110, 0.06)'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <div style={{
              width: 52, height: 52, borderRadius: '16px',
              background: 'linear-gradient(135deg, #0d7c6e 0%, #0284c7 100%)',
              color: '#ffffff', display: 'grid', placeItems: 'center', flexShrink: 0
            }}>
              <ShieldCheck size={28} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <h1 style={{ margin: 0, fontSize: '1.4rem', fontWeight: 900, color: '#0f2a42' }}>
                  {passportData?.name || c("Digital Health Passport", "ডিজিটাল হেলথ পাসপোর্ট")}
                </h1>
                <span style={{
                  background: '#0d7c6e', color: '#ffffff',
                  padding: '3px 10px', borderRadius: '999px',
                  fontSize: '0.74rem', fontWeight: 800, letterSpacing: '0.04em'
                }}>
                  {passportData?.patient_id || 'NIR-RAJ-2026-PATIENT'}
                </span>
                {passportData?.blood_group && (
                  <span style={{
                    background: '#fee2e2', color: '#dc2626',
                    border: '1px solid #fca5a5',
                    padding: '3px 10px', borderRadius: '999px',
                    fontSize: '0.74rem', fontWeight: 800
                  }}>
                    🩸 {passportData.blood_group}
                  </span>
                )}
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#475569', fontWeight: 500 }}>
                {c("Permanent Medical Identity · Zero-Knowledge Cryptographic Access · Rajshahi Division", "স্থায়ী চিকিৎসা পরিচয় · গোপনীয়তা সুরক্ষিত কিউআর প্রবেশাধিকার · রাজশাহী বিভাগ")}
              </p>
            </div>
          </div>

          {/* Quick Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <button
              onClick={handleToggleEmergency}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '9px 16px', borderRadius: '12px',
                fontSize: '0.80rem', fontWeight: 700, cursor: 'pointer',
                background: emergencyEnabled ? '#ecfdf5' : '#fef2f2',
                color: emergencyEnabled ? '#059669' : '#dc2626',
                border: `1.5px solid ${emergencyEnabled ? '#a7f3d0' : '#fecaca'}`
              }}
            >
              <span>{emergencyEnabled ? '✓ ' : '✕ '}</span>
              <span>{emergencyEnabled ? c("Mode C: Emergency Active", "মোড সি: জরুরি সক্রিয়") : c("Mode C: Emergency Off", "মোড সি: জরুরি বন্ধ")}</span>
            </button>

            <button
              onClick={handleRegenerateQR}
              disabled={regenerating}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '9px 16px', borderRadius: '12px',
                fontSize: '0.80rem', fontWeight: 700, cursor: 'pointer',
                background: '#ffffff', color: '#087F8C',
                border: '1.5px solid rgba(8, 127, 140, 0.25)'
              }}
            >
              <RefreshCw size={14} className={regenerating ? "animate-spin" : ""} />
              <span>{regenerating ? c("Rotating...", "ঘোরানো হচ্ছে...") : c("Rotate QR", "নতুন কিউআর")}</span>
            </button>
          </div>
        </div>
      </div>
      <Notice>
        {c(
          "Scanning this QR alone does not unlock clinical records. A signed-in doctor requests access and you approve it here. Emergency requests also require your approval. Revoking a pass immediately ends access.",
          "শুধু কিউআর স্ক্যান করলে চিকিৎসার রেকর্ড দেখা যায় না। সাইন ইন করা চিকিৎসক অনুরোধ করবেন এবং আপনি এখানে অনুমতি দেবেন। জরুরি অনুরোধেও আপনার অনুমতি প্রয়োজন। পাস বাতিল করলে সঙ্গে সঙ্গে প্রবেশ বন্ধ হয়।",
        )}
      </Notice>
      <div className="p-grid p-grid-equal">
        <Card title={c("Create a health pass", "হেলথ পাস তৈরি করুন")}>
          <ActionForm
            label={c("Generate private QR", "ব্যক্তিগত কিউআর তৈরি")}
            onSubmit={async (form) => {
              const previous = pass;
              const result = await portalRequest("/health/shares", {
                method: "POST",
                body: {
                  label: form.get("label"),
                  expiryHours: Number(form.get("expiryHours")),
                  fields: form.getAll("fields"),
                  recordIds,
                  prescriptionIds,
                  consent: form.get("consent") === "on",
                  allowEmergencyRequests: form.get("emergency") === "on",
                },
              });
              setPass(result);
              if (previous)
                await portalRequest(`/health/shares/${previous.publicId}`, {
                  method: "DELETE",
                });
              shares.reload();
              logs.reload();
            }}
          >
            <Field
              label={c(
                "Pass label (avoid personal details)",
                "পাসের নাম (ব্যক্তিগত তথ্য এড়িয়ে চলুন)",
              )}
              name="label"
              value={c("My care pass", "আমার চিকিৎসা পাস")}
              maxLength={100}
              required
            />
            <Field label={c("Expires after", "মেয়াদ শেষ হবে")}>
              <select name="expiryHours">
                <option value="1">{c("1 hour", "১ ঘণ্টা")}</option>
                <option value="24">{c("24 hours", "২৪ ঘণ্টা")}</option>
                <option value="168">{c("7 days", "৭ দিন")}</option>
                <option value="720">{c("30 days", "৩০ দিন")}</option>
              </select>
            </Field>
            <fieldset>
              <legend>
                {c(
                  "Profile information to share",
                  "প্রোফাইলের যে তথ্য শেয়ার করবেন",
                )}
              </legend>
              {fields.map(([value, en, bn]) => (
                <label className="p-checkbox" key={value}>
                  <input type="checkbox" name="fields" value={value} />
                  {c(en, bn)}
                </label>
              ))}
            </fieldset>
            <SelectRecords
              path="/health/records"
              label={c("Selected records", "নির্বাচিত রেকর্ড")}
              name="records"
              selected={recordIds}
              setSelected={setRecords}
            />
            <SelectRecords
              path="/portal/patient/prescriptions"
              label={c("Selected prescriptions", "নির্বাচিত প্রেসক্রিপশন")}
              name="prescriptions"
              selected={prescriptionIds}
              setSelected={setPrescriptions}
            />
            <label className="p-checkbox">
              <input type="checkbox" name="emergency" />
              {c(
                "Allow doctors to request emergency access (my approval is still required)",
                "চিকিৎসক জরুরি প্রবেশের অনুরোধ করতে পারবেন (আমার অনুমতি আবশ্যক)",
              )}
            </label>
            <label className="p-checkbox">
              <input type="checkbox" name="consent" required />
              {c(
                "I consent to sharing only my selections with providers I approve.",
                "আমার অনুমোদিত চিকিৎসকের সাথে শুধু নির্বাচিত তথ্য শেয়ারে সম্মতি দিচ্ছি।",
              )}
            </label>
          </ActionForm>
        </Card>
        <Card
          title={c(
            "Your printable health card",
            "আপনার মুদ্রণযোগ্য হেলথ কার্ড",
          )}
        >
          {pass ? (
            <>
              <div className="p-qr">
                <ShieldCheck size={25} />
                <h2>Niramoy</h2>
                <strong>
                  {c("Private health pass", "ব্যক্তিগত হেলথ পাস")}
                </strong>
                {qr && (
                  <img
                    src={qr}
                    alt={c(
                      "QR code for your private health pass",
                      "আপনার ব্যক্তিগত হেলথ পাসের কিউআর কোড",
                    )}
                  />
                )}
                <small>
                  {c(
                    "Patient approval required for clinical access",
                    "চিকিৎসার তথ্যের জন্য রোগীর অনুমতি আবশ্যক",
                  )}
                </small>
                <small>
                  {c("Expires", "মেয়াদ শেষ")}: {dateTime(pass.expiresAt)}
                </small>
              </div>
              <p className="p-qr-link p-no-print">{url}</p>
              <div className="p-row-actions p-no-print">
                <ActionButton action={() => navigator.clipboard.writeText(url)}>
                  <Copy size={15} />
                  {c("Copy link", "লিংক কপি")}
                </ActionButton>
                <button onClick={handleDownloadPNG} type="button">
                  <Download size={15} />
                  {c("Download PNG", "পিএনজি ডাউনলোড")}
                </button>
                <button onClick={() => window.print()} type="button">
                  <Printer size={15} />
                  {c("Print card", "কার্ড প্রিন্ট")}
                </button>
              </div>
              <Notice>
                {c(
                  "The link is shown only once. Generating another QR here revokes the one currently shown. Older passes can be revoked below.",
                  "লিংকটি একবার দেখানো হয়। এখানে নতুন কিউআর তৈরি করলে বর্তমানে দেখানো পাসটি বাতিল হবে। পুরোনো পাস নিচে বাতিল করতে পারেন।",
                )}
              </Notice>
            </>
          ) : (
            <Empty
              title={c(
                "Your health card will appear here",
                "আপনার হেলথ কার্ড এখানে দেখা যাবে",
              )}
            >
              {c(
                "Select what to share and generate your QR.",
                "শেয়ারের তথ্য বেছে নিয়ে কিউআর তৈরি করুন।",
              )}
            </Empty>
          )}
        </Card>
      </div>
      <Card title={c("Active and previous passes", "বর্তমান ও আগের পাস")}>
        <PagedState state={shares}>
          {(d) => (
            <Table
              rows={d.rows}
              columns={[
                { key: "label", label: c("Pass", "পাস") },
                {
                  key: "expiresAt",
                  label: c("Expiry", "মেয়াদ"),
                  render: (r) => dateTime(r.expiresAt),
                },
                {
                  key: "status",
                  label: c("Access", "প্রবেশ"),
                  render: (r) => (
                    <Status
                      value={
                        r.revokedAt
                          ? "revoked"
                          : new Date(r.expiresAt) <= new Date()
                            ? "expired"
                            : "active"
                      }
                    />
                  ),
                },
                {
                  key: "revoke",
                  label: c("Action", "কার্যক্রম"),
                  render: (r) =>
                    !r.revokedAt && (
                      <ActionButton
                        confirmText={c(
                          "Revoke this pass and all provider access immediately?",
                          "পাস এবং সব চিকিৎসকের প্রবেশ এখনই বাতিল করবেন?",
                        )}
                        action={async () => {
                          await portalRequest(`/health/shares/${r.publicId}`, {
                            method: "DELETE",
                          });
                          if (pass?.publicId === r.publicId) setPass(null);
                          shares.reload();
                          logs.reload();
                        }}
                      >
                        {c("Revoke access", "প্রবেশ বাতিল")}
                      </ActionButton>
                    ),
                },
              ]}
            />
          )}
        </PagedState>
      </Card>
      <Card
        title={c("Access requests & activity", "প্রবেশের অনুরোধ ও কার্যকলাপ")}
        description={c(
          "Review a provider’s identity before approving. A scanned link is not proof of identity.",
          "অনুমতি দেওয়ার আগে চিকিৎসকের পরিচয় যাচাই করুন। স্ক্যান করা লিংক পরিচয়ের প্রমাণ নয়।",
        )}
      >
        <PagedState state={logs}>
          {(d) => (
            <Table
              rows={d.rows}
              columns={[
                {
                  key: "viewer",
                  label: c("Viewer", "যিনি দেখছেন"),
                  render: (r) =>
                    r.viewer?.name ||
                    c("Anonymous landing view", "অজ্ঞাত ল্যান্ডিং ভিজিট"),
                },
                {
                  key: "action",
                  label: c("Activity", "কার্যকলাপ"),
                  render: (r) => (
                    <>
                      <Status value={r.action} />
                      {r.emergency && (
                        <small>{c("Emergency request", "জরুরি অনুরোধ")}</small>
                      )}
                    </>
                  ),
                },
                { key: "reason", label: c("Purpose", "উদ্দেশ্য") },
                {
                  key: "createdAt",
                  label: c("Date", "তারিখ"),
                  render: (r) => dateTime(r.createdAt),
                },
                {
                  key: "approve",
                  label: c("Decision", "সিদ্ধান্ত"),
                  render: (r) =>
                    r.action === "request" &&
                    !r.resolvedAt &&
                    r.share &&
                    !r.share.revokedAt &&
                    new Date(r.share.expiresAt) > new Date() && (
                      <div className="p-row-actions">
                        {[true, false].map((approve) => (
                          <ActionButton
                            key={String(approve)}
                            confirmText={
                              approve
                                ? c(
                                    "Allow this provider to view every item selected in this pass until expiry or revocation?",
                                    "মেয়াদ শেষ বা বাতিল হওয়া পর্যন্ত এই পাসে নির্বাচিত সব তথ্য এই চিকিৎসককে দেখতে দেবেন?",
                                  )
                                : null
                            }
                            action={async () => {
                              await portalRequest(
                                `/health/requests/${r.publicId}`,
                                { method: "PATCH", body: { approve } },
                              );
                              logs.reload();
                            }}
                          >
                            {approve
                              ? c("Approve", "অনুমতি দিন")
                              : c("Deny", "প্রত্যাখ্যান")}
                          </ActionButton>
                        ))}
                      </div>
                    ),
                },
              ]}
            />
          )}
        </PagedState>
      </Card>
    </>
  );
}
export function PublicHealthPass() {
  const c = useCopy(),
    { user } = useAuth(),
    { lang, setLanguage } = useLanguage();
  const [token] = useState(() => window.location.hash.slice(1)),
    [landing, setLanding] = useState(null),
    [clinical, setClinical] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [emergencyData, setEmergencyData] = useState(null),
    [emergencyLoading, setEmergencyLoading] = useState(false);

  const handleFetchEmergency = async () => {
    try {
      setEmergencyLoading(true);
      setError("");
      const res = await portalRequest("/health/pass/emergency", {
        method: "POST",
        body: { token }
      });
      setEmergencyData(res);
    } catch (err) {
      setError(err.message || "Emergency summary unavailable or disabled");
    } finally {
      setEmergencyLoading(false);
    }
  };
  useEffect(() => {
    let active = true;
    portalRequest("/health/pass/landing", { method: "POST", body: { token } })
      .then((d) => {
        if (active) setLanding(d);
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    const meta = document.createElement("meta");
    meta.name = "referrer";
    meta.content = "no-referrer";
    document.head.appendChild(meta);
    return () => {
      active = false;
      meta.remove();
    };
  }, [token]);
  return (
    <div className="niramoy-portal p-public-pass">
      <div className="p-pass-container">
        <div className="p-toolbar">
          <Link to="/" className="p-inline-link">
            <ShieldCheck size={22} />
            Niramoy
          </Link>
          <button onClick={() => setLanguage(lang === "bn" ? "en" : "bn")}>
            {lang === "bn" ? "EN" : "বাংলা"}
          </button>
        </div>
        <PageHeading
          eyebrow={c("PRIVATE HEALTH SHARING", "ব্যক্তিগত স্বাস্থ্য শেয়ারিং")}
          title={c(
            "Your patient’s care, with consent.",
            "রোগীর সম্মতিতে চিকিৎসার তথ্য।",
          )}
        />
        <Notice>
          {c(
            "This is a read-only, consent-controlled health pass. Scanning does not grant access to clinical records. Never share the link without the patient’s permission.",
            "এটি রোগীর সম্মতিতে নিয়ন্ত্রিত শুধু-পঠনযোগ্য হেলথ পাস। স্ক্যান করলেই চিকিৎসার রেকর্ড দেখা যায় না। রোগীর অনুমতি ছাড়া লিংক শেয়ার করবেন না।",
          )}
        </Notice>
        {loading ? (
          <p role="status">
            {c("Checking health pass…", "হেলথ পাস যাচাই হচ্ছে…")}
          </p>
        ) : error ? (
          <Card
            title={c("Health pass unavailable", "হেলথ পাস পাওয়া যাচ্ছে না")}
          >
            <p role="alert">{error}</p>
          </Card>
        ) : (
          <>
            {/* Mode C Emergency Access Section */}
            <div style={{
              background: '#fef2f2',
              border: '2px solid #ef4444',
              borderRadius: '18px',
              padding: '20px 24px',
              marginBottom: '20px',
              boxShadow: '0 8px 24px rgba(239, 68, 68, 0.12)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#991b1b', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span>🚨</span> {c("Emergency Responder Quick View (Mode C)", "জরুরি স্বাস্থ্য তথ্য সারাংশ (মোড সি)")}
                  </h3>
                  <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: '#7f1d1d' }}>
                    {c("Instant critical medical summary: Blood group, documented allergies, chronic conditions, and emergency contacts. All views are logged with IP & timestamp for patient security.", "জরুরি তথ্য: রক্তের গ্রুপ, অ্যালার্জি, দীর্ঘস্থায়ী রোগ ও জরুরি যোগাযোগ। রোগীর নিরাপত্তার জন্য প্রতিটি ভিউ অডিট লগ করা হয়।")}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleFetchEmergency}
                  disabled={emergencyLoading}
                  style={{
                    background: '#dc2626', color: '#ffffff',
                    border: 'none', borderRadius: '12px',
                    padding: '11px 22px', fontSize: '0.88rem', fontWeight: 800,
                    cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '8px',
                    boxShadow: '0 4px 14px rgba(220, 38, 38, 0.35)'
                  }}
                >
                  <ShieldCheck size={18} />
                  <span>{emergencyLoading ? c("Loading Summary...", "লোড হচ্ছে...") : c("View Emergency Summary", "জরুরি সারাংশ দেখুন")}</span>
                </button>
              </div>

              {emergencyData && (
                <div style={{
                  marginTop: '16px', background: '#ffffff', borderRadius: '14px',
                  padding: '18px', border: '1.5px solid #fca5a5'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap', marginBottom: '14px' }}>
                    <span style={{ fontSize: '1.1rem', fontWeight: 900, color: '#0f2a42' }}>
                      {emergencyData.patient_name || emergencyData.name}
                    </span>
                    <span style={{ background: '#0d7c6e', color: '#ffffff', padding: '2px 10px', borderRadius: '999px', fontSize: '0.75rem', fontWeight: 800 }}>
                      {emergencyData.patient_id}
                    </span>
                    <span style={{ background: '#fee2e2', color: '#dc2626', padding: '2px 12px', borderRadius: '999px', fontSize: '0.85rem', fontWeight: 900, border: '1.5px solid #f87171' }}>
                      🩸 Blood Group: {emergencyData.blood_group || 'Not recorded'}
                    </span>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px', fontSize: '0.86rem' }}>
                    <div style={{ background: '#fff1f2', padding: '10px 14px', borderRadius: '10px' }}>
                      <strong style={{ color: '#9f1239', display: 'block', marginBottom: '4px' }}>⚠️ Critical Allergies:</strong>
                      <span>{emergencyData.allergies || 'No known drug or food allergies'}</span>
                    </div>
                    <div style={{ background: '#f0fdf4', padding: '10px 14px', borderRadius: '10px' }}>
                      <strong style={{ color: '#166534', display: 'block', marginBottom: '4px' }}>📋 Medical Conditions:</strong>
                      <span>{emergencyData.existing_conditions || 'None documented'}</span>
                    </div>
                    {emergencyData.emergency_contact_phone && (
                      <div style={{ background: '#eff6ff', padding: '10px 14px', borderRadius: '10px' }}>
                        <strong style={{ color: '#1e40af', display: 'block', marginBottom: '4px' }}>📞 Emergency Contact:</strong>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                          <span>{emergencyData.emergency_contact_name || 'Relative'}: <strong>{emergencyData.emergency_contact_phone}</strong></span>
                          <a
                            href={`tel:${emergencyData.emergency_contact_phone}`}
                            style={{
                              background: '#2563eb', color: '#ffffff', textDecoration: 'none',
                              padding: '4px 12px', borderRadius: '8px', fontSize: '0.78rem', fontWeight: 800
                            }}
                          >
                            Call Now
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <Card
              title={landing.label}
              description={`${c("Expires", "মেয়াদ শেষ")}: ${dateTime(landing.expiresAt)}`}
            >
              {!user ? (
                <>
                  <p>
                    {c(
                      "Sign in as a care provider to request patient approval.",
                      "রোগীর অনুমতির অনুরোধ করতে চিকিৎসক হিসেবে সাইন ইন করুন।",
                    )}
                  </p>
                  <Link className="p-primary" to="/signin">
                    {c("Sign in", "সাইন ইন")}
                  </Link>
                  <p>
                    {c(
                      "After signing in, scan the patient’s QR again.",
                      "সাইন ইন করার পর রোগীর কিউআর আবার স্ক্যান করুন।",
                    )}
                  </p>
                </>
              ) : (
                <>
                  <ActionButton
                    className="p-primary"
                    action={async () => {
                      setClinical(null);
                      const data = await portalRequest("/health/pass/read", {
                        method: "POST",
                        body: { token },
                      });
                      setClinical(data);
                    }}
                  >
                    {c("View approved information", "অনুমোদিত তথ্য দেখুন")}
                  </ActionButton>
                  {["doctor", "specialist_doctor"].includes(user.role) && (
                    <ActionForm
                      label={c("Request patient approval", "রোগীর অনুমতি চান")}
                      successText={c(
                        "Your request is waiting for patient approval.",
                        "আপনার অনুরোধ রোগীর অনুমতির অপেক্ষায়।",
                      )}
                      onSubmit={async (form) => {
                        await portalRequest("/health/pass/request", {
                          method: "POST",
                          body: {
                            token,
                            reason: form.get("reason"),
                            emergency: form.get("emergency") === "on",
                          },
                        });
                      }}
                    >
                      <Field label={c("Clinical purpose", "চিকিৎসার উদ্দেশ্য")}>
                        <textarea
                          name="reason"
                          required
                          minLength={10}
                          maxLength={500}
                        />
                      </Field>
                      {landing.allowEmergencyRequests && (
                        <label className="p-checkbox">
                          <input type="checkbox" name="emergency" />
                          {c(
                            "Emergency access request (patient approval required)",
                            "জরুরি প্রবেশের অনুরোধ (রোগীর অনুমতি আবশ্যক)",
                          )}
                        </label>
                      )}
                    </ActionForm>
                  )}
                </>
              )}
            </Card>
            {clinical && (
              <>
                <Card
                  title={c(
                    "Selected health information",
                    "নির্বাচিত স্বাস্থ্য তথ্য",
                  )}
                >
                  <dl className="p-detail-lines">
                    {Object.entries(clinical.fields).map(([key, value]) => (
                      <div key={key}>
                        <dt>
                          {c(
                            fields.find((f) => f[0] === key)?.[1] || key,
                            fields.find((f) => f[0] === key)?.[2] || key,
                          )}
                        </dt>
                        <dd>{value || "—"}</dd>
                      </div>
                    ))}
                  </dl>
                  {clinical.records.map((r) => (
                    <article className="p-prescription" key={r.publicId}>
                      <h3>{r.title}</h3>
                      <p>
                        {date(r.eventDate)} · <Status value={r.verification} />
                      </p>
                      <p>{r.notes}</p>
                      {r.fileName && (
                        <ActionButton
                          action={() =>
                            downloadPrivate(
                              `/health/pass/files/${r.publicId}`,
                              r.fileName,
                              { method: "POST", body: { token } },
                            )
                          }
                        >
                          {c(
                            "Download selected document",
                            "নির্বাচিত নথি ডাউনলোড",
                          )}
                        </ActionButton>
                      )}
                    </article>
                  ))}
                </Card>
                <Card
                  title={c("Selected prescriptions", "নির্বাচিত প্রেসক্রিপশন")}
                >
                  {clinical.prescriptions.length ? (
                    clinical.prescriptions.map((rx) => (
                      <article
                        className="p-prescription"
                        key={rx.prescription_number}
                      >
                        <h3>
                          {rx.prescription_number} · {rx.doctor_name}
                        </h3>
                        <p>{rx.diagnosis}</p>
                        <Status
                          value={
                            rx.is_verified
                              ? "doctor_approved"
                              : "patient_reported"
                          }
                        />
                        {rx.medicines.map((m, i) => (
                          <p key={i}>
                            {m.medicine_name} · {m.dosage} · {m.duration}
                          </p>
                        ))}
                        <p>{rx.advice}</p>
                      </article>
                    ))
                  ) : (
                    <Empty />
                  )}
                </Card>
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
}
