import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Truck,
  CalendarDays,
  ShieldCheck,
  MapPin,
  Play,
  Square,
  Wallet,
} from "lucide-react";
import { portalRequest } from "../../services/portalApi";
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
  Status,
  ActionButton,
  ActionForm,
  Field,
  Notice,
  RecordList,
  AccountSettings,
  date,
} from "./PortalUI";
import { Records } from "./PatientPortal";
import "leaflet/dist/leaflet.css";
function Overview() {
  const c = useCopy(),
    state = usePortal("/portal/ambulance/summary");
  return (
    <>
      <PageHeading
        eyebrow={c("READY WHEN CARE CALLS", "সেবার প্রয়োজনে প্রস্তুত")}
        title={c("A clear route to better care.", "উন্নত সেবার সহজ পথ।")}
        description={c(
          "Manage your requests, trips and availability in one secure workspace.",
          "নিরাপদ কর্মক্ষেত্রে অনুরোধ, যাত্রা ও প্রাপ্যতা পরিচালনা করুন।",
        )}
        action={
          <Link className="p-primary" to="/ambulance-portal/requests">
            {c("Review requests", "অনুরোধ দেখুন")} →
          </Link>
        }
      />
      <State state={state}>
        {(d) => (
          <>
            <div className="p-welcome">
              <div>
                <span className="p-eyebrow">
                  {c(
                    "YOUR AMBULANCE WORKSPACE",
                    "আপনার অ্যাম্বুলেন্স কর্মক্ষেত্র",
                  )}
                </span>
                <h2>
                  {d.vehicle?.providerName ||
                    c(
                      "Ready for your next journey?",
                      "পরবর্তী যাত্রার জন্য প্রস্তুত?",
                    )}
                </h2>
                <p>
                  {d.vehicle
                    ? `${d.vehicle.vehicleNumber} · ${d.vehicle.ambulanceType}`
                    : c(
                        "Register your vehicle details to start receiving requests.",
                        "অনুরোধ পেতে গাড়ির তথ্য নিবন্ধন করুন।",
                      )}
                </p>
                <Status value={d.vehicle?.status || "offline"} />
              </div>
              <div className="p-welcome-mark">
                <Truck size={50} />
              </div>
            </div>
            <Metrics
              items={[
                {
                  label: c("Assigned requests", "নির্ধারিত অনুরোধ"),
                  value: d.stats.total,
                  icon: CalendarDays,
                },
                {
                  label: c("Active trips", "চলমান যাত্রা"),
                  value: d.stats.active,
                  icon: Truck,
                },
                {
                  label: c("Completed trips", "সম্পন্ন যাত্রা"),
                  value: d.stats.completed,
                  icon: ShieldCheck,
                },
                {
                  label: c("Verified earnings", "যাচাইকৃত আয়"),
                  value: c("Unbilled", "বিল তৈরি হয়নি"),
                  icon: Wallet,
                },
              ]}
            />
            <div className="p-grid">
              <Card title={c("Your next step", "আপনার পরবর্তী পদক্ষেপ")}>
                <ul className="p-list">
                  <li>
                    <strong>
                      {c(
                        "Review incoming requests",
                        "নতুন অনুরোধ পর্যালোচনা করুন",
                      )}
                    </strong>
                    <p>
                      {c(
                        "Pickup, destination and contact details are visible only to the assigned driver.",
                        "যাত্রী তোলার স্থান, গন্তব্য ও যোগাযোগের তথ্য শুধু নির্ধারিত চালক দেখতে পারেন।",
                      )}
                    </p>
                    <Link
                      className="p-inline-link"
                      to="/ambulance-portal/requests"
                    >
                      {c("Open requests", "অনুরোধ খুলুন")} →
                    </Link>
                  </li>
                  <li>
                    <strong>
                      {c("Keep the patient updated", "রোগীকে হালনাগাদ জানান")}
                    </strong>
                    <p>
                      {c(
                        "Update arriving, picked-up and completed status as the trip progresses.",
                        "যাত্রার অগ্রগতি অনুযায়ী আসছেন, যাত্রী তুলেছেন ও সম্পন্ন অবস্থা দিন।",
                      )}
                    </p>
                  </li>
                </ul>
              </Card>
              <Card
                title={c(
                  "Private location sharing",
                  "ব্যক্তিগত অবস্থান শেয়ারিং",
                )}
              >
                <Notice>
                  {c(
                    "Live coordinates are restricted to you and the patient assigned to an active accepted trip. Public listings do not expose your location.",
                    "লাইভ অবস্থান শুধু আপনি ও নির্ধারিত চলমান যাত্রার রোগী দেখতে পারেন। প্রকাশ্য তালিকায় অবস্থান দেখা যায় না।",
                  )}
                </Notice>
                <Link className="p-primary" to="/ambulance-portal/location">
                  <MapPin size={16} />
                  {c("Location controls", "অবস্থান নিয়ন্ত্রণ")}
                </Link>
              </Card>
            </div>
          </>
        )}
      </State>
    </>
  );
}
function Trips({ section }) {
  const c = useCopy(),
    state = useQueryList("/portal/ambulance/trips", `&scope=${section}`);
  return (
    <>
      <PageHeading
        eyebrow={c("YOUR ASSIGNED JOURNEYS", "আপনার নির্ধারিত যাত্রা")}
        title={
          section === "requests"
            ? c("Booking requests", "বুকিং অনুরোধ")
            : section === "history"
              ? c("Trip history", "যাত্রার ইতিহাস")
              : c("Active trips", "চলমান যাত্রা")
        }
      />
      <Card title={c("Trip details", "যাত্রার তথ্য")}>
        <State state={state}>
          {(d) => (
            <>
              <Table
                rows={d.rows}
                columns={[
                  {
                    key: "trip",
                    label: c("Request", "অনুরোধ"),
                    render: (t) => (
                      <>
                        <strong>{t.tripNumber}</strong>
                        <small>{date(t.createdAt)}</small>
                      </>
                    ),
                  },
                  {
                    key: "route",
                    label: c(
                      "Pickup → destination",
                      "যাত্রী তোলার স্থান → গন্তব্য",
                    ),
                    render: (t) => (
                      <details open>
                        <summary>{t.pickup}</summary>
                        <p>→ {t.destination}</p>
                      </details>
                    ),
                  },
                  {
                    key: "contact",
                    label: c("Trip contact", "যাত্রার যোগাযোগ"),
                    render: (t) => (
                      <>
                        {t.contactName}
                        <small>
                          <a
                            href={`tel:${t.contactPhone.replace(/[^+\d]/g, "")}`}
                          >
                            {t.contactPhone}
                          </a>
                        </small>
                      </>
                    ),
                  },
                  {
                    key: "status",
                    label: c("Trip status", "যাত্রার অবস্থা"),
                    render: (t) => (
                      <>
                        <Status value={t.status} />
                        <details>
                          <summary>{c("History", "ইতিহাস")}</summary>
                          {t.history?.map((h, i) => (
                            <p key={i}>
                              {date(h.at)} · <Status value={h.status} />
                            </p>
                          ))}
                        </details>
                      </>
                    ),
                  },
                  {
                    key: "actions",
                    label: c("Update", "হালনাগাদ"),
                    render: (t) => (
                      <div className="p-row-actions">
                        {(
                          {
                            requested: ["accepted", "cancelled"],
                            accepted: ["arriving", "cancelled"],
                            arriving: ["picked_up", "cancelled"],
                            picked_up: ["completed"],
                          }[t.status] || []
                        ).map((status) => (
                          <ActionButton
                            key={status}
                            confirmText={c(
                              "Confirm this trip status update?",
                              "যাত্রার অবস্থা হালনাগাদ নিশ্চিত করবেন?",
                            )}
                            action={async () => {
                              await portalRequest(`/portal/trips/${t._id}`, {
                                method: "PATCH",
                                body: { status },
                              });
                              state.reload();
                            }}
                          >
                            {
                              {
                                accepted: c("Accept", "গ্রহণ"),
                                cancelled:
                                  t.status === "requested"
                                    ? c("Reject", "প্রত্যাখ্যান")
                                    : c("Cancel", "বাতিল"),
                                arriving: c("Arriving", "পৌঁছাচ্ছেন"),
                                picked_up: c("Picked up", "যাত্রী তুলেছেন"),
                                completed: c("Complete trip", "যাত্রা সম্পন্ন"),
                              }[status]
                            }
                          </ActionButton>
                        ))}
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
    </>
  );
}
export function PrivateMap({ position }) {
  const container = useRef(null),
    map = useRef(null),
    marker = useRef(null);
  useEffect(() => {
    let alive = true;
    if (!position) return;
    import("leaflet").then(({ default: L }) => {
      if (!alive || !container.current) return;
      if (!map.current) {
        map.current = L.map(container.current).setView(
          [position.latitude, position.longitude],
          14,
        );
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          attribution: "© OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map.current);
        marker.current = L.circleMarker(
          [position.latitude, position.longitude],
          { radius: 9, color: "#0c8d7c", fillOpacity: 0.9 },
        ).addTo(map.current);
      } else {
        marker.current.setLatLng([position.latitude, position.longitude]);
        map.current.panTo([position.latitude, position.longitude]);
      }
    });
    return () => {
      alive = false;
    };
  }, [position]);
  useEffect(
    () => () => {
      map.current?.remove();
      map.current = null;
    },
    [],
  );
  return (
    <div
      className="p-map"
      ref={container}
      aria-label="Authorized vehicle location map"
    />
  );
}
function Location() {
  const c = useCopy(),
    state = usePortal("/portal/ambulance/summary"),
    [position, setPosition] = useState(null),
    [sharing, setSharing] = useState(false),
    [error, setError] = useState(""),
    [consent, setConsent] = useState(false),
    watch = useRef(null),
    vehicle = useRef(null),
    sending = useRef(false),
    lastSent = useRef(0);
  useEffect(() => {
    vehicle.current = state.data?.vehicle;
  }, [state.data]);
  useEffect(
    () => () => {
      if (watch.current !== null) {
        navigator.geolocation.clearWatch(watch.current);
        portalRequest("/ambulance/location/stop", {
          method: "POST",
          body: { ambulanceId: vehicle.current?.ambulanceId },
        }).catch(() => {});
      }
    },
    [],
  );
  const stop = async () => {
    if (watch.current !== null) {
      navigator.geolocation.clearWatch(watch.current);
      watch.current = null;
    }
    setSharing(false);
    if (vehicle.current)
      await portalRequest("/ambulance/location/stop", {
        method: "POST",
        body: { ambulanceId: vehicle.current.ambulanceId },
      });
    state.reload();
  };
  const start = () => {
    setError("");
    if (!consent || !vehicle.current) {
      setError(
        c(
          "Register a vehicle and consent to sharing first.",
          "প্রথমে গাড়ি নিবন্ধন ও অবস্থান শেয়ারে সম্মতি দিন।",
        ),
      );
      return;
    }
    if (!navigator.geolocation) {
      setError(
        c(
          "Geolocation is unavailable on this device.",
          "এই ডিভাইসে অবস্থান সেবা নেই।",
        ),
      );
      return;
    }
    setSharing(true);
    watch.current = navigator.geolocation.watchPosition(
      async (p) => {
        const next = {
          latitude: p.coords.latitude,
          longitude: p.coords.longitude,
        };
        setPosition(next);
        if (sending.current || Date.now() - lastSent.current < 10000) return;
        sending.current = true;
        try {
          await portalRequest("/ambulance/location/update", {
            method: "POST",
            body: {
              ambulanceId: vehicle.current.ambulanceId,
              ...next,
              status: vehicle.current.activeTripId
                ? "on_trip"
                : vehicle.current.status,
              vehicleNumber: vehicle.current.vehicleNumber,
              providerName: vehicle.current.providerName,
              ambulanceType: vehicle.current.ambulanceType,
            },
          });
          lastSent.current = Date.now();
        } catch (e) {
          setError(e.message);
          navigator.geolocation.clearWatch(watch.current);
          watch.current = null;
          setSharing(false);
        } finally {
          sending.current = false;
        }
      },
      (e) => {
        setError(e.message);
        if (watch.current !== null)
          navigator.geolocation.clearWatch(watch.current);
        watch.current = null;
        setSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 20000 },
    );
  };
  return (
    <>
      <PageHeading
        title={c("Live location controls", "লাইভ অবস্থানের নিয়ন্ত্রণ")}
        description={c(
          "Location is shared only after browser permission and your explicit consent.",
          "ব্রাউজারের অনুমতি ও আপনার সম্মতির পরই অবস্থান শেয়ার হয়।",
        )}
      />
      <div className="p-grid">
        <Card title={c("Your vehicle location", "আপনার গাড়ির অবস্থান")}>
          {position ? (
            <PrivateMap position={position} />
          ) : (
            <Empty
              title={c("Location sharing is off", "অবস্থান শেয়ার বন্ধ")}
            />
          )}
          <p className="p-live-indicator">
            <span className="p-dot" />
            {sharing
              ? c(
                  "Sharing while this page stays open",
                  "এই পেজ খোলা থাকা অবস্থায় শেয়ার হচ্ছে",
                )
              : c("Not sharing from this page", "এই পেজ থেকে শেয়ার হচ্ছে না")}
          </p>
        </Card>
        <Card title={c("Choose when to share", "কখন শেয়ার করবেন ঠিক করুন")}>
          <Notice>
            {c(
              "Only the assigned patient can view live coordinates during an accepted active trip. Leaving this page stops this device’s sharing. The map uses OpenStreetMap tiles.",
              "চলমান অনুমোদিত যাত্রায় শুধু নির্ধারিত রোগী লাইভ অবস্থান দেখতে পারেন। পেজ ছেড়ে গেলে এই ডিভাইসের শেয়ারিং বন্ধ হয়। মানচিত্রে OpenStreetMap ব্যবহৃত হয়।",
            )}
          </Notice>
          <label className="p-checkbox">
            <input
              type="checkbox"
              checked={consent}
              disabled={sharing}
              onChange={(e) => setConsent(e.target.checked)}
            />
            {c(
              "I agree to share my location for assigned trip coordination.",
              "নির্ধারিত যাত্রার সমন্বয়ের জন্য অবস্থান শেয়ারে সম্মতি দিচ্ছি।",
            )}
          </label>
          <div className="p-row-actions">
            <button
              className="p-primary"
              disabled={sharing || !consent}
              onClick={start}
            >
              <Play size={16} />
              {c("Start sharing", "শেয়ার শুরু")}
            </button>
            <ActionButton action={stop}>
              <Square size={15} />
              {c("Stop sharing", "শেয়ার বন্ধ")}
            </ActionButton>
          </div>
          {error && (
            <p className="p-message p-error" role="alert">
              {error}
            </p>
          )}
          <State state={state}>
            {(d) => (
              <p>
                {c("Vehicle", "গাড়ি")}:{" "}
                {d.vehicle?.vehicleNumber ||
                  c("Not registered", "নিবন্ধিত নয়")}
              </p>
            )}
          </State>
        </Card>
      </div>
    </>
  );
}
function Profile() {
  const c = useCopy(),
    state = usePortal("/portal/ambulance/summary");
  return (
    <>
      <PageHeading
        title={c("Driver & vehicle profile", "চালক ও গাড়ির প্রোফাইল")}
      />
      <State state={state}>
        {(d) => (
          <Card title={c("Vehicle details", "গাড়ির তথ্য")}>
            <Notice>
              {c(
                "Registration documents are private. Verification is performed by an administrator, never self-approved.",
                "নিবন্ধনের নথি ব্যক্তিগত। প্রশাসক যাচাই করেন; নিজে অনুমোদন দেওয়া যায় না।",
              )}
            </Notice>
            <p>
              <Status value={d.vehicle?.verificationStatus || "unverified"} />
            </p>
            <ActionForm
              onSubmit={async (form) => {
                await portalRequest("/portal/ambulance/vehicle", {
                  method: "PUT",
                  body: Object.fromEntries(form),
                });
                state.reload();
              }}
            >
              <div className="p-form-grid">
                {[
                  ["ambulanceId", "Vehicle identifier", "গাড়ির শনাক্তকারী"],
                  ["vehicleNumber", "Vehicle plate number", "গাড়ির নম্বর"],
                  [
                    "providerName",
                    "Service provider name",
                    "সেবা প্রদানকারীর নাম",
                  ],
                  [
                    "registrationNumber",
                    "Registration number",
                    "নিবন্ধন নম্বর",
                  ],
                ].map(([k, en, bn]) => (
                  <Field
                    key={k}
                    label={c(en, bn)}
                    name={k}
                    value={d.vehicle?.[k]}
                    required
                    readOnly={k === "ambulanceId" && !!d.vehicle}
                  />
                ))}
                <Field label={c("Ambulance type", "অ্যাম্বুলেন্সের ধরন")}>
                  <select
                    name="ambulanceType"
                    defaultValue={d.vehicle?.ambulanceType}
                  >
                    {[
                      "Basic Ambulance (BLS)",
                      "AC Ambulance",
                      "ICU Ambulance",
                      "Specialized Ambulance",
                    ].map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </Field>
                {!d.vehicle?.activeTripId && (
                  <Field label={c("Availability", "প্রাপ্যতা")}>
                    <select
                      name="status"
                      defaultValue={d.vehicle?.status || "offline"}
                    >
                      <option value="offline">{c("Offline", "অফলাইন")}</option>
                      <option value="available">
                        {c("Available for requests", "অনুরোধের জন্য প্রস্তুত")}
                      </option>
                    </select>
                  </Field>
                )}
              </div>
            </ActionForm>
          </Card>
        )}
      </State>
      <AccountSettings />
      <Records vehicle />
    </>
  );
}
export default function AmbulanceWorkspace({ section = "overview" }) {
  const c = useCopy();
  if (section === "overview") return <Overview />;
  if (["requests", "trips", "history"].includes(section))
    return <Trips section={section} />;
  if (section === "location") return <Location />;
  if (section === "profile") return <Profile />;
  return (
    <>
      <PageHeading
        title={c("Earnings & payment records", "আয় ও পেমেন্টের রেকর্ড")}
      />
      <Card title={c("Trip billing is not enabled", "যাত্রার বিলিং চালু নেই")}>
        <Notice>
          {c(
            "This platform has no verified ambulance pricing, payment or payout workflow. Trips are recorded as unbilled; no estimated amount is presented as earnings.",
            "প্ল্যাটফর্মে অ্যাম্বুলেন্সের যাচাইকৃত মূল্য, পেমেন্ট বা পেআউটের কার্যক্রম নেই। যাত্রা বিলবিহীন হিসেবে রেকর্ড হয়; অনুমান করা অর্থ আয় হিসেবে দেখানো হয় না।",
          )}
        </Notice>
        <Link className="p-primary" to="/ambulance-portal/history">
          {c("Review trip history", "যাত্রার ইতিহাস দেখুন")}
        </Link>
      </Card>
    </>
  );
}
