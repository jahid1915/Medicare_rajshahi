import React, { useState, useEffect, useRef } from "react";
import { adminRequest as rawAdminRequest } from "../../services/adminApi";
import { BASE_URL } from "../../services/api";
import {
  useCopy,
  PageHeading,
  Card,
  Table,
  ActionForm,
  Field,
  Notice,
  Status,
  ActionButton,
  date,
} from "./PortalUI";
import "./portal.css";
const adminRequest = async (...args) => (await rawAdminRequest(...args)).data;
export default function CatalogAdmin() {
  const c = useCopy(),
    [sources, setSources] = useState([]),
    [jobs, setJobs] = useState([]),
    [meta, setMeta] = useState(null),
    [error, setError] = useState(""),
    [preview, setPreview] = useState(null),
    [running, setRunning] = useState(""),
    cancel = useRef(false);
  const refresh = async () => {
    try {
      const [s, j] = await Promise.all([
        adminRequest("GET", "/catalog/sources"),
        adminRequest("GET", "/catalog/jobs"),
      ]);
      setSources(s.rows);
      setMeta(s);
      setJobs(j.rows);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };
  useEffect(() => {
    refresh();
    return () => {
      cancel.current = true;
    };
  }, []);
  async function run(job) {
    if (
      !window.confirm(
        c(
          "Import this reviewed job into the medicine catalog? Partner pharmacy stock and prices will remain separate.",
          "পর্যালোচিত ক্যাটালগ আমদানি করবেন? অংশীদার ফার্মেসির মজুত ও দাম আলাদা থাকবে।",
        ),
      )
    )
      return;
    cancel.current = false;
    setRunning(job.publicId);
    try {
      let current = job;
      do {
        current = await adminRequest(
          "POST",
          `/catalog/jobs/${job.publicId}/run`,
          {},
        );
        setJobs((rows) =>
          rows.map((row) =>
            row.publicId === current.publicId ? current : row,
          ),
        );
      } while (!cancel.current && current.status === "paused");
    } catch (e) {
      setError(e.message);
    } finally {
      setRunning("");
    }
  }
  return (
    <div className="niramoy-portal p-catalog">
      <div style={{ width: "100%", minWidth: 0 }}>
        <PageHeading
          eyebrow={c("AUTHORIZED PRODUCT DATA", "অনুমোদিত পণ্যের তথ্য")}
          title={c("Medicine catalog imports", "ওষুধের ক্যাটালগ আমদানি")}
          description={c(
            "Licensed sources, validated records and resumable synchronization.",
            "অনুমোদিত উৎস, যাচাইকৃত রেকর্ড ও পুনরায় শুরু করা যায় এমন সিঙ্ক।",
          )}
        />
        <Notice>
          {c(
            "Upload an authorized CSV, including the Arogga index format. Imported descriptions remain unpublished until professional review. Catalog prices do not establish pharmacy availability.",
            "অনুমোদিত CSV বা Arogga সূচি আপলোড করুন। পেশাগত পর্যালোচনার আগে বিবরণ প্রকাশ করা হয় না। ক্যাটালগের মূল্য ফার্মেসির মজুত নিশ্চিত করে না।",
          )}
        </Notice>
        {error && (
          <p role="alert" className="p-message p-error">
            {error}
          </p>
        )}
        <div className="p-grid p-grid-equal">
          <Card
            title={c("Register an authorized source", "অনুমোদিত উৎস নিবন্ধন")}
          >
            <ActionForm
              onSubmit={async (form) => {
                await adminRequest("POST", "/catalog/sources", {
                  key: form.get("key"),
                  name: form.get("name"),
                  licenseReference: form.get("licenseReference"),
                  authorized: form.get("authorized") === "on",
                  imageRights: form.get("imageRights") === "on",
                  descriptionRights: form.get("descriptionRights") === "on",
                  syncAllowed: form.get("syncAllowed") === "on",
                  currentPassword: form.get("currentPassword"),
                  reason: form.get("reason"),
                });
                await refresh();
              }}
            >
              {[
                ["key", "Stable source key", "উৎসের স্থায়ী শনাক্তকারী"],
                ["name", "Source name", "উৎসের নাম"],
                [
                  "licenseReference",
                  "License / permission reference",
                  "লাইসেন্স / অনুমতির রেফারেন্স",
                ],
                ["reason", "Administrative reason", "প্রশাসনিক কারণ"],
              ].map(([k, en, bn]) => (
                <Field
                  key={k}
                  name={k}
                  label={c(en, bn)}
                  required
                  minLength={k === "reason" ? 10 : undefined}
                />
              ))}
              {[
                [
                  "authorized",
                  "I have documented authorization to import this source",
                  "এই উৎস আমদানির অনুমতি নথিভুক্ত আছে",
                ],
                [
                  "imageRights",
                  "Permission includes product images",
                  "অনুমতিতে পণ্যের ছবি অন্তর্ভুক্ত",
                ],
                [
                  "descriptionRights",
                  "Permission includes product descriptions",
                  "অনুমতিতে পণ্যের বিবরণ অন্তর্ভুক্ত",
                ],
                [
                  "syncAllowed",
                  "Permission includes feed synchronization",
                  "অনুমতিতে ফিড সিঙ্ক অন্তর্ভুক্ত",
                ],
              ].map(([k, en, bn]) => (
                <label className="p-checkbox" key={k}>
                  <input
                    type="checkbox"
                    name={k}
                    required={k === "authorized"}
                  />
                  {c(en, bn)}
                </label>
              ))}
              <Field
                label={c(
                  "Current admin password",
                  "বর্তমান অ্যাডমিন পাসওয়ার্ড",
                )}
                name="currentPassword"
                type="password"
                autoComplete="current-password"
                required
              />
            </ActionForm>
          </Card>
          <Card title={c("Import a licensed CSV", "লাইসেন্সযুক্ত CSV আমদানি")}>
            <ActionForm
              label={c("Validate & preview", "যাচাই ও প্রিভিউ")}
              onSubmit={async (form) => {
                const res = await fetch(`${BASE_URL}/admin/catalog/preview`, {
                  method: "POST",
                  headers: {
                    Authorization: `Bearer ${localStorage.getItem("niramoy_admin_token")}`,
                  },
                  body: form,
                });
                const result = await res.json();
                if (!res.ok) throw Error([result.message || "Import failed", ...(result.data?.errors || []).map(e => `Row ${e.row}: ${e.message}`)].join("; "));
                setPreview(result.data);
                await refresh();
              }}
            >
              <Field label={c("Authorized source", "অনুমোদিত উৎস")}>
                <select name="sourceKey" required>
                  <option value="">{c("Select source", "উৎস নির্বাচন")}</option>
                  {sources
                    .filter((s) => s.authorized)
                    .map((s) => (
                      <option value={s.key} key={s.key}>
                        {s.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field
                label={c(
                  "UTF-8 CSV · up to 50,000 rows / 10 MB",
                  "UTF-8 CSV · সর্বোচ্চ ৫০,০০০ সারি / ১০ MB",
                )}
              >
                <input
                  type="file"
                  name="file"
                  accept=".csv,text/csv"
                  required
                />
              </Field>
            </ActionForm>
            {meta && (
              <details>
                <summary>
                  {c(
                    "CSV format & accepted values",
                    "CSV-এর বিন্যাস ও গ্রহণযোগ্য মান",
                  )}
                </summary>
                <p className="p-code">{meta.headers.join(",")}</p>
                <p>
                  {c("Required identity fields", "প্রয়োজনীয় পরিচিতির তথ্য")}:
                  source_id, brand_name, generic_name, strength, dosage_form,
                  manufacturer, category, requires_prescription.
                </p>
                <p>
                  {c("Categories", "বিভাগ")}: {meta.categories.join(" · ")}
                </p>
                <p>
                  {c("Forms", "ওষুধের ধরন")}: {meta.forms.join(" · ")}
                </p>
              </details>
            )}
          </Card>
        </div>
        {preview && (
          <Card
            title={c(
              `Preview · ${preview.job.total} validated records`,
              `প্রিভিউ · ${preview.job.total}টি যাচাইকৃত রেকর্ড`,
            )}
          >
            {preview.job.validation_report && <details><summary>{c('Validation report', 'যাচাই প্রতিবেদন')}</summary><pre style={{ whiteSpace: 'pre-wrap' }}>{JSON.stringify(preview.job.validation_report, null, 2)}</pre></details>}
            <Table
              rows={preview.preview.map((r) => r.data)}
              columns={[
                { key: "source_id", label: c("Source ID", "উৎসের আইডি") },
                { key: "brand_name", label: c("Brand", "ব্র্যান্ড") },
                { key: "generic_name", label: c("Generic", "জেনেরিক") },
                { key: "strength", label: c("Strength", "শক্তি") },
                {
                  key: "manufacturer",
                  label: c("Manufacturer", "প্রস্তুতকারক"),
                },
              ]}
            />
            <button
              className="p-primary"
              disabled={!!running}
              onClick={() => run(preview.job)}
            >
              {c("Confirm & import", "নিশ্চিত করে আমদানি")}
            </button>
          </Card>
        )}
        <Card
          title={c(
            "Import jobs & actual counts",
            "আমদানির কাজ ও প্রকৃত সংখ্যা",
          )}
          action={
            running && (
              <button
                onClick={() => {
                  cancel.current = true;
                }}
              >
                {c("Pause after this batch", "এই ব্যাচের পর থামুন")}
              </button>
            )
          }
        >
          <Table
            rows={jobs}
            columns={[
              { key: "skipped", label: c("Unchanged / skipped", "অপরিবর্তিত / বাদ") },
              { key: "sourceKey", label: c("Source", "উৎস") },
              {
                key: "status",
                label: c("Status", "অবস্থা"),
                render: (j) => (
                  <Status
                    value={running === j.publicId ? "running" : j.status}
                  />
                ),
              },
              {
                key: "total",
                label: c("Expected records", "প্রত্যাশিত রেকর্ড"),
              },
              { key: "processed", label: c("Processed", "প্রক্রিয়াকৃত") },
              { key: "inserted", label: c("New records", "নতুন রেকর্ড") },
              {
                key: "updated",
                label: c("Updated records", "হালনাগাদকৃত রেকর্ড"),
              },
              {
                key: "resume",
                label: c("Action", "কার্যক্রম"),
                render: (j) =>
                  ["preview", "paused", "failed", "running"].includes(
                    j.status,
                  ) && (
                    <button disabled={!!running} onClick={() => run(j)}>
                      {c("Review / resume", "পর্যালোচনা / পুনরায় শুরু")}
                    </button>
                  ),
              },
            ]}
          />
        </Card>
        <Card
          title={c("Authorized catalog sources", "ক্যাটালগের অনুমোদিত উৎস")}
        >
          <Table
            rows={sources}
            columns={[
              { key: "name", label: c("Source", "উৎস") },
              { key: "key", label: c("Source key", "উৎসের শনাক্তকারী") },
              {
                key: "authorized",
                label: c("Authorization", "অনুমোদন"),
                render: (s) => (
                  <Status value={s.authorized ? "active" : "revoked"} />
                ),
              },
            ]}
          />
          <ActionForm
            label={c("Revoke source access", "উৎসের প্রবেশাধিকার বাতিল")}
            onSubmit={async (form) => {
              await adminRequest(
                "PATCH",
                "/catalog/sources/" + encodeURIComponent(form.get("sourceKey")),
                {
                  currentPassword: form.get("currentPassword"),
                  reason: form.get("reason"),
                },
              );
              await refresh();
            }}
          >
            <Field label={c("Source to revoke", "যে উৎস বাতিল করবেন")}>
              <select name="sourceKey" required>
                <option value="">{c("Select source", "উৎস নির্বাচন")}</option>
                {sources
                  .filter((s) => s.authorized)
                  .map((s) => (
                    <option key={s.key} value={s.key}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field
              name="reason"
              label={c("Reason", "কারণ")}
              required
              minLength={10}
            />
            <Field
              name="currentPassword"
              label={c("Current admin password", "বর্তমান অ্যাডমিন পাসওয়ার্ড")}
              type="password"
              autoComplete="current-password"
              required
            />
          </ActionForm>
        </Card>
        <Card
          title={c(
            "Stage an authorized feed sync",
            "অনুমোদিত ফিড সিঙ্ক প্রস্তুত",
          )}
        >
          <Notice>
            {c(
              "An operator must configure the licensed HTTPS feed endpoint and credentials on the backend. No URL supplied through this dashboard is fetched. Scheduled sync remains disabled unless explicitly enabled.",
              "সার্ভারে লাইসেন্সযুক্ত HTTPS ফিডের ঠিকানা ও পরিচয়পত্র কনফিগার করতে হবে। এই ড্যাশবোর্ড থেকে দেওয়া কোনো URL ফেচ করা হয় না। স্পষ্টভাবে চালু না করা পর্যন্ত নির্ধারিত সিঙ্ক বন্ধ থাকে।",
            )}
          </Notice>
          <ActionForm
            label={c("Stage feed import", "ফিড আমদানি প্রস্তুত")}
            onSubmit={async (form) => {
              await adminRequest("POST", "/catalog/feed", {
                sourceKey: form.get("sourceKey"),
                currentPassword: form.get("currentPassword"),
                reason: form.get("reason"),
              });
              await refresh();
            }}
          >
            <Field label={c("Sync-enabled source", "সিঙ্কের অনুমোদিত উৎস")}>
              <select name="sourceKey" required>
                <option value="">{c("Select source", "উৎস নির্বাচন")}</option>
                {sources
                  .filter((s) => s.authorized && s.syncAllowed)
                  .map((s) => (
                    <option value={s.key} key={s.key}>
                      {s.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field
              label={c("Reason", "কারণ")}
              name="reason"
              required
              minLength={10}
            />
            <Field
              label={c("Current admin password", "বর্তমান অ্যাডমিন পাসওয়ার্ড")}
              type="password"
              name="currentPassword"
              required
              autoComplete="current-password"
            />
          </ActionForm>
        </Card>
      </div>
    </div>
  );
}
