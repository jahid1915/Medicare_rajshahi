import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Bell, CheckCheck, Settings, X, AlertTriangle, CheckCircle2 } from "lucide-react";
import { portalRequest } from "../../services/portalApi";
import "./MedicineCorner.css";

function warningLabel(type) {
  if (type === "15_day") return "15-Day Critical";
  if (type === "expired") return "Expired";
  return "30-Day Warning";
}

function warningBadgeClass(type) {
  if (type === "15_day") return "critical_15";
  if (type === "expired") return "expired";
  return "warning_30";
}

export function NotificationPreferencesModal({ onClose, onSaved }) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [gatewayStatus, setGatewayStatus] = useState({ emailConfigured: false, whatsappConfigured: false });
  const [prefs, setPrefs] = useState({
    emailEnabled: true,
    emailAddress: "",
    whatsappEnabled: true,
    whatsappNumber: "",
    whatsappVerified: false,
    dashboardEnabled: true,
    recurringExpiredAlerts: false
  });

  useEffect(() => {
    portalRequest("/pharmacy/notifications/preferences")
      .then((res) => {
        if (res.preferences) setPrefs(res.preferences);
        if (res.gatewayStatus) setGatewayStatus(res.gatewayStatus);
      })
      .catch((err) => setError(err.message || "Could not load preferences."))
      .finally(() => setLoading(false));
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      await portalRequest("/pharmacy/notifications/preferences", {
        method: "PUT",
        body: {
          ...prefs,
          verifyWhatsapp: Boolean(prefs.whatsappVerified && prefs.whatsappNumber)
        }
      });
      onSaved("Notification preferences updated.");
    } catch (err) {
      setError(err.message || "Failed to save preferences.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mc-modal-backdrop" role="dialog" aria-modal="true">
      <div className="mc-modal" style={{ maxWidth: 560 }}>
        <div className="mc-modal-head">
          <h3>
            <Settings size={18} />
            Expiry Alert & Channel Settings
          </h3>
          <button type="button" className="mc-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {loading && <p>Loading settings...</p>}
        {error && (
          <div className="mc-alert error">
            <AlertTriangle size={16} />
            <div>{error}</div>
          </div>
        )}

        {!loading && (
          <form onSubmit={handleSave}>
            <div className="mc-alert info" style={{ flexDirection: "column", gap: 4 }}>
              <strong>Live Server Gateway Status:</strong>
              <div>
                Gmail / SMTP:{" "}
                <strong>{gatewayStatus.emailConfigured ? "Configured" : "Not configured on server (.env SMTP_*)"}</strong>
              </div>
              <div>
                WhatsApp Business API:{" "}
                <strong>
                  {gatewayStatus.whatsappConfigured
                    ? "Configured"
                    : "Not configured on server (.env WHATSAPP_*)"}
                </strong>
              </div>
            </div>

            <div className="mc-form-grid" style={{ gridTemplateColumns: "1fr" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={prefs.dashboardEnabled}
                  onChange={(e) => setPrefs({ ...prefs, dashboardEnabled: e.target.checked })}
                />
                <span>Dashboard Bell Expiry Notifications</span>
              </label>

              <div className="mc-field">
                <label style={{ justifyContent: "flex-start", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={prefs.emailEnabled}
                    onChange={(e) => setPrefs({ ...prefs, emailEnabled: e.target.checked })}
                  />
                  <span>Gmail / Email Notifications (30-day & 15-day alerts)</span>
                </label>
                <input
                  className="mc-input"
                  type="email"
                  placeholder="pharmacy-owner@gmail.com"
                  value={prefs.emailAddress || ""}
                  onChange={(e) => setPrefs({ ...prefs, emailAddress: e.target.value })}
                />
              </div>

              <div className="mc-field">
                <label style={{ justifyContent: "flex-start", gap: 8 }}>
                  <input
                    type="checkbox"
                    checked={prefs.whatsappEnabled}
                    onChange={(e) => setPrefs({ ...prefs, whatsappEnabled: e.target.checked })}
                  />
                  <span>WhatsApp Business Cloud Alerts</span>
                </label>
                <input
                  className="mc-input"
                  placeholder="017XXXXXXXX"
                  value={prefs.whatsappNumber || ""}
                  onChange={(e) => setPrefs({ ...prefs, whatsappNumber: e.target.value })}
                />
                <label style={{ justifyContent: "flex-start", gap: 8, fontWeight: 400, marginTop: 4 }}>
                  <input
                    type="checkbox"
                    checked={Boolean(prefs.whatsappVerified)}
                    onChange={(e) => setPrefs({ ...prefs, whatsappVerified: e.target.checked })}
                  />
                  <span>Confirm this WhatsApp number belongs to the pharmacy owner</span>
                </label>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <input
                  type="checkbox"
                  checked={Boolean(prefs.recurringExpiredAlerts)}
                  onChange={(e) => setPrefs({ ...prefs, recurringExpiredAlerts: e.target.checked })}
                />
                <span>Send recurring daily external alerts for already-expired batches</span>
              </label>
            </div>

            <div className="mc-modal-foot">
              <button type="button" onClick={onClose}>Cancel</button>
              <button type="submit" className="mc-btn-primary" disabled={saving}>
                <CheckCircle2 size={16} />
                {saving ? "Saving..." : "Save Preferences"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function PharmacyNotificationBell() {
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef(null);

  const loadUnreadCount = useCallback(async () => {
    try {
      const res = await portalRequest("/pharmacy/notifications/unread-count");
      setUnreadCount(res?.unreadCount || 0);
    } catch {
      // Ignore transient auth/startup error silently
    }
  }, []);

  const loadNotifications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await portalRequest("/pharmacy/notifications?limit=25");
      setNotifications(res?.notifications || []);
      setUnreadCount(res?.unreadCount || 0);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUnreadCount();
    const interval = setInterval(loadUnreadCount, 60000);
    const onRefresh = () => {
      loadUnreadCount();
      if (open) loadNotifications();
    };
    window.addEventListener("niramoy:pharmacy-notifications-updated", onRefresh);
    return () => {
      clearInterval(interval);
      window.removeEventListener("niramoy:pharmacy-notifications-updated", onRefresh);
    };
  }, [loadUnreadCount, loadNotifications, open]);

  useEffect(() => {
    if (!open) return;
    loadNotifications();
    const onOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    return () => document.removeEventListener("mousedown", onOutside);
  }, [open, loadNotifications]);

  const handleNotificationClick = async (n) => {
    try {
      if (!n.readStatus) {
        const res = await portalRequest(`/pharmacy/notifications/${n._id}/read`, { method: "PATCH" });
        setUnreadCount(res?.unreadCount ?? Math.max(0, unreadCount - 1));
        setNotifications((prev) =>
          prev.map((item) => (item._id === n._id ? { ...item, readStatus: true } : item))
        );
      }
    } catch {
      // continue navigation
    }
    setOpen(false);
    navigate(`/pharmacy-portal/inventory?highlight=${n.inventoryId}`);
  };

  const handleMarkAllRead = async () => {
    try {
      await portalRequest("/pharmacy/notifications/read-all", { method: "PATCH" });
      setUnreadCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, readStatus: true })));
    } catch {
      // ignore
    }
  };

  return (
    <div className="mc-bell-wrap" ref={wrapRef}>
      <button
        type="button"
        className="p-icon-button"
        aria-label="Pharmacy expiry notifications"
        onClick={() => setOpen((o) => !o)}
        style={{ position: "relative" }}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="mc-bell-badge">{unreadCount > 99 ? "99+" : unreadCount}</span>
        )}
      </button>

      {open && (
        <div className="mc-bell-dropdown" role="menu">
          <div className="mc-bell-head">
            <strong>Expiry Alerts ({unreadCount} unread)</strong>
            <div style={{ display: "flex", gap: 6 }}>
              {unreadCount > 0 && (
                <button type="button" onClick={handleMarkAllRead} style={{ padding: "4px 8px", fontSize: 12 }}>
                  <CheckCheck size={14} /> Mark All Read
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  setShowPrefs(true);
                }}
                style={{ padding: "4px 8px", fontSize: 12 }}
                title="Notification Settings"
              >
                <Settings size={14} />
              </button>
            </div>
          </div>

          {loading && <div style={{ padding: 16, fontSize: 13 }}>Loading alerts...</div>}

          {!loading && notifications.length === 0 && (
            <div style={{ padding: 20, textAlign: "center", color: "var(--p-muted)", fontSize: 13 }}>
              No expiry notifications yet.
            </div>
          )}

          {!loading &&
            notifications.map((n) => (
              <div
                key={n._id}
                className={`mc-bell-item ${!n.readStatus ? "is-unread" : ""}`}
                onClick={() => handleNotificationClick(n)}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
                  <strong style={{ fontSize: 13 }}>{n.medicineName}</strong>
                  <span className={`mc-badge ${warningBadgeClass(n.warningType)}`}>
                    {warningLabel(n.warningType)}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: "var(--p-muted)" }}>
                  Batch: <strong>{n.batchNumber || "—"}</strong> · Qty: <strong>{n.remainingQuantity}</strong> · Exp:{" "}
                  <strong>{n.expiryDate ? new Date(n.expiryDate).toLocaleDateString("en-GB", { timeZone: "Asia/Dhaka" }) : "—"}</strong>
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 11, color: "var(--p-muted)" }}>
                  <span>{new Date(n.createdAt).toLocaleString()}</span>
                  <span>
                    Email: {n.deliveryStatus?.email?.status || "pending"} | WA:{" "}
                    {n.deliveryStatus?.whatsapp?.status || "pending"}
                  </span>
                </div>
              </div>
            ))}
        </div>
      )}

      {showPrefs && (
        <NotificationPreferencesModal
          onClose={() => setShowPrefs(false)}
          onSaved={() => setShowPrefs(false)}
        />
      )}
    </div>
  );
}
