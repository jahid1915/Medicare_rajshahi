import React from "react";
import { MapPin, ArrowRightLeft, Truck, Phone, Clock, CheckCircle2, XCircle } from "lucide-react";

const STAGES = [
  { key: "pending", en: "Placed", bn: "অর্ডারকৃত" },
  { key: "confirmed", en: "Confirmed", bn: "নিশ্চিত" },
  { key: "preparing", en: "Preparing", bn: "প্রস্তুত হচ্ছে" },
  { key: "out_for_delivery", en: "On the Way", bn: "ডেলিভারিতে" },
  { key: "delivered", en: "Delivered", bn: "ডেলিভার্ড" },
];

export default function OrderStageTracker({ order, lang = "en", compact = false }) {
  if (!order) return null;
  const isBn = lang === "bn";
  const status = String(order.status || "pending").toLowerCase();
  const isCancelled = status === "cancelled";
  const currentIdx = Math.max(
    0,
    STAGES.findIndex((s) => s.key === status),
  );

  const tracking = order.tracking || {};
  const currentPharm =
    order.pharmacy_name || order.pharmacy_id?.name || "Partner Pharmacy";
  const currentArea = order.pharmacy_id?.area || order.pharmacy_id?.address || "";
  const currentPhone = order.pharmacy_id?.phone || "";
  const transferCount =
    Number(order.transfer_count || 0) || (order.transfer_history?.length || 0);
  const origPharm =
    order.original_pharmacy_name ||
    order.original_pharmacy_id?.name ||
    order.transfer_history?.[0]?.from_pharmacy_name ||
    "";

  return (
    <div
      style={{
        background: compact ? "#f8fafc" : "#f8fafc",
        border: "1px solid #e2e8f0",
        borderRadius: "10px",
        padding: compact ? "0.6rem 0.75rem" : "0.8rem 0.95rem",
        marginTop: "0.45rem",
        display: "flex",
        flexDirection: "column",
        gap: "0.45rem",
      }}
    >
      {/* Visual 5-Stage Progress Stepper */}
      {isCancelled ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            color: "#b91c1c",
            fontSize: "0.78rem",
            fontWeight: 700,
          }}
        >
          <XCircle size={14} />
          <span>
            {isBn ? "অর্ডার বাতিল করা হয়েছে" : "Order Cancelled"}
            {order.cancel_reason ? ` — ${order.cancel_reason}` : ""}
          </span>
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(5, minmax(0, 1fr))",
            gap: "0.25rem",
            alignItems: "center",
          }}
        >
          {STAGES.map((st, idx) => {
            const done = idx < currentIdx;
            const active = idx === currentIdx;
            const color = done || active ? "#0d7c6e" : "#94a3b8";
            return (
              <div
                key={st.key}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.2rem",
                }}
              >
                <div
                  style={{
                    height: "5px",
                    borderRadius: "999px",
                    background:
                      done || active
                        ? "linear-gradient(90deg, #0d9488, #14b8a6)"
                        : "#cbd5e1",
                  }}
                />
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: active ? 800 : 600,
                    color,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.2rem",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                  }}
                >
                  {done && <CheckCircle2 size={10} />}
                  {isBn ? st.bn : st.en}
                </span>
              </div>
            );
          })}
        </div>
      )}

      {/* Current Fulfilling Pharmacy & Transfer Origin */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          gap: "0.4rem",
          alignItems: "center",
          fontSize: "0.76rem",
          color: "#1e293b",
        }}
      >
        <span style={{ fontWeight: 700, color: "#0f766e" }}>
          {isBn ? "ডেলিভারি দিচ্ছে:" : "Fulfilling Pharmacy:"} {currentPharm}
          {currentArea ? ` (${currentArea})` : ""}
        </span>
        {currentPhone && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.2rem",
              color: "#475569",
              fontSize: "0.72rem",
            }}
          >
            <Phone size={11} />
            {currentPhone}
          </span>
        )}
        {transferCount > 0 && origPharm && (
          <span
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: "0.25rem",
              background: "#fef3c7",
              color: "#92400e",
              border: "1px solid #fde68a",
              borderRadius: "999px",
              padding: "0.1rem 0.5rem",
              fontSize: "0.7rem",
              fontWeight: 700,
            }}
          >
            <ArrowRightLeft size={11} />
            {isBn
              ? `${origPharm} থেকে স্থানান্তরিত`
              : `Passed from ${origPharm}`}
          </span>
        )}
      </div>

      {/* Live Location / Hub / Rider / ETA */}
      {(tracking.location || tracking.rider_name || tracking.estimated_delivery) && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: "0.65rem",
            alignItems: "center",
            fontSize: "0.74rem",
            color: "#334155",
          }}
        >
          {tracking.location && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
              }}
            >
              <MapPin size={12} color="#0d7c6e" />
              <span>{tracking.location}</span>
            </span>
          )}
          {tracking.rider_name && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                fontWeight: 600,
              }}
            >
              <Truck size={12} color="#0284c7" />
              <span>
                {tracking.rider_name}
                {tracking.rider_phone ? ` (${tracking.rider_phone})` : ""}
              </span>
            </span>
          )}
          {tracking.estimated_delivery && (
            <span
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                color: "#64748b",
              }}
            >
              <Clock size={12} />
              <span>{tracking.estimated_delivery}</span>
            </span>
          )}
        </div>
      )}
    </div>
  );
}
