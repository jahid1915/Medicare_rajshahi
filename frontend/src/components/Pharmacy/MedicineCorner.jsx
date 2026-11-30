import React, { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Package,
  Boxes,
  AlertTriangle,
  XCircle,
  Plus,
  FileSpreadsheet,
  Sparkles,
  Search,
  Eye,
  Edit2,
  Trash2,
  Clock,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  SlidersHorizontal
} from "lucide-react";
import { portalRequest } from "../../services/portalApi";
import { MedicineBatchFormModal, BatchDetailModal } from "./MedicineBatchModal";
import ExcelImportModal from "./ExcelImportModal";
import AIScannerModal from "./AIScannerModal";
import { NotificationPreferencesModal } from "./PharmacyNotificationBell";
import "./MedicineCorner.css";

function shortDate(d) {
  if (!d) return "—";
  try {
    return new Date(d).toLocaleDateString("en-GB", {
      timeZone: "Asia/Dhaka",
      day: "2-digit",
      month: "short",
      year: "numeric"
    });
  } catch {
    return "—";
  }
}

export default function MedicineCorner() {
  const [searchParams, setSearchParams] = useSearchParams();
  const highlightedId = searchParams.get("highlight") || "";

  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    totalMedicineTypes: 0,
    totalBatches: 0,
    totalStockPieces: 0,
    lowStockCount: 0,
    outOfStockCount: 0,
    expiredCount: 0,
    warning30Count: 0,
    critical15Count: 0,
    expiringSoonCount: 0
  });
  const [facets, setFacets] = useState({ categories: [], batches: [] });
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  const [expiryWarnings, setExpiryWarnings] = useState([]);
  const [expirySummary, setExpirySummary] = useState({
    warning30Count: 0,
    critical15Count: 0,
    expiringSoonCount: 0,
    urgentCount: 0,
    expiredCount: 0
  });

  // Query filters
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [batchFilter, setBatchFilter] = useState("");
  const [expiryStatus, setExpiryStatus] = useState("all");
  const [stockStatus, setStockStatus] = useState("all");
  const [sortBy, setSortBy] = useState("expiryDate");
  const [sortOrder, setSortOrder] = useState("asc");
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [checkingExpiry, setCheckingExpiry] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  // Modals
  const [modalMode, setModalMode] = useState(null); // "add" | "edit" | "excel" | "ai" | "prefs" | null
  const [activeBatch, setActiveBatch] = useState(null);
  const [detailBatchId, setDetailBatchId] = useState(null);

  const notifyToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 4500);
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const qs = new URLSearchParams({
        search,
        category,
        batchNumber: batchFilter,
        expiryStatus,
        stockStatus,
        sortBy,
        sortOrder,
        page: String(page),
        limit: "15"
      }).toString();

      const [invData, expData] = await Promise.all([
        portalRequest(`/pharmacy/inventory?${qs}`),
        portalRequest("/pharmacy/inventory/expiry")
      ]);

      setItems(invData.items || []);
      setSummary(invData.summary || {});
      setFacets(invData.facets || { categories: [], batches: [] });
      setPagination(invData.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 });
      setExpiryWarnings(expData.warnings || []);
      setExpirySummary(expData.summary || {});
    } catch (err) {
      setError(err.message || "Failed to load Medicine Corner inventory.");
    } finally {
      setLoading(false);
    }
  }, [search, category, batchFilter, expiryStatus, stockStatus, sortBy, sortOrder, page]);

  useEffect(() => {
    const t = setTimeout(loadData, 160);
    return () => clearTimeout(t);
  }, [loadData]);

  // Open detail modal automatically if navigated from dashboard bell with ?highlight=<id>
  useEffect(() => {
    if (highlightedId) {
      setDetailBatchId(highlightedId);
    }
  }, [highlightedId]);

  const handleRunExpiryCheck = async () => {
    setCheckingExpiry(true);
    try {
      const res = await portalRequest("/pharmacy/inventory/expiry/check-now", { method: "POST" });
      setExpiryWarnings(res.warnings || []);
      setExpirySummary(res.summary || {});
      window.dispatchEvent(new CustomEvent("niramoy:pharmacy-notifications-updated"));
      notifyToast(
        `Expiry check done: ${res.sweep?.createdNotifications || 0} new milestone notification(s) generated.`
      );
      loadData();
    } catch (err) {
      setError(err.message || "Could not run expiry monitor check.");
    } finally {
      setCheckingExpiry(false);
    }
  };

  const handleDelete = async (batch) => {
    const ok = window.confirm(
      `Remove batch ${batch.batchNumber || "(No batch)"} of ${batch.medicineName} (${batch.quantity} pieces) from inventory?`
    );
    if (!ok) return;
    try {
      await portalRequest(`/pharmacy/inventory/${batch._id}`, { method: "DELETE" });
      window.dispatchEvent(new CustomEvent("niramoy:pharmacy-notifications-updated"));
      notifyToast(`Removed batch ${batch.batchNumber} from active inventory.`);
      loadData();
    } catch (err) {
      setError(err.message || "Could not delete inventory batch.");
    }
  };

  const handleSavedAndRefresh = (msg) => {
    setModalMode(null);
    setActiveBatch(null);
    window.dispatchEvent(new CustomEvent("niramoy:pharmacy-notifications-updated"));
    notifyToast(msg);
    loadData();
  };

  return (
    <div className="mc-root">
      {/* Header & Three Entry Methods */}
      <div className="mc-header">
        <div>
          <span className="mc-eyebrow">SMART PHARMACY INVENTORY & EXPIRY MONITOR</span>
          <h1>Medicine Corner</h1>
          <p>
            Batch-aware stock tracking with Asia/Dhaka expiry warnings, bulk Excel import, and AI packaging scanner.
          </p>
        </div>
        <div className="mc-actions-bar">
          <button type="button" onClick={() => setModalMode("prefs")}>
            <SlidersHorizontal size={16} /> Alert Settings
          </button>
          <button
            type="button"
            className="mc-btn-primary"
            onClick={() => {
              setActiveBatch(null);
              setModalMode("add");
            }}
          >
            <Plus size={16} /> Add Medicine
          </button>
          <button type="button" onClick={() => setModalMode("excel")}>
            <FileSpreadsheet size={16} /> Excel Upload
          </button>
          <button type="button" className="mc-btn-ai" onClick={() => setModalMode("ai")}>
            <Sparkles size={16} /> Scan Medicine with AI
          </button>
        </div>
      </div>

      {toast && <div className="mc-alert success">{toast}</div>}
      {error && (
        <div className="mc-alert error">
          <AlertTriangle size={17} />
          <div>{error}</div>
        </div>
      )}

      {/* Overview Stats Cards */}
      <div className="mc-stats-grid">
        <div className="mc-stat-card">
          <div>
            <small>Total Medicine Types</small>
            <strong>{summary.totalMedicineTypes || 0}</strong>
          </div>
          <div className="mc-stat-icon">
            <Package size={20} />
          </div>
        </div>
        <div className="mc-stat-card">
          <div>
            <small>Total Stock Pieces</small>
            <strong>{(summary.totalStockPieces || 0).toLocaleString()}</strong>
          </div>
          <div className="mc-stat-icon">
            <Boxes size={20} />
          </div>
        </div>
        <div className="mc-stat-card is-warn">
          <div>
            <small>Low Stock Batches</small>
            <strong>{summary.lowStockCount || 0}</strong>
          </div>
          <div className="mc-stat-icon">
            <AlertTriangle size={20} />
          </div>
        </div>
        <div className="mc-stat-card is-danger">
          <div>
            <small>Expired Batches (Blocked)</small>
            <strong>{summary.expiredCount || 0}</strong>
          </div>
          <div className="mc-stat-icon">
            <XCircle size={20} />
          </div>
        </div>
      </div>

      {/* Expiry Warning Summary & Warning Table */}
      <div className="mc-card">
        <div className="mc-card-head">
          <h2>
            <Clock size={18} />
            Expiry Warning Monitor (Asia/Dhaka Calendar)
          </h2>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => {
                setExpiryStatus((prev) =>
                  prev === "expiring_or_expired" ? "all" : "expiring_or_expired"
                );
                setPage(1);
              }}
            >
              {expiryStatus === "expiring_or_expired"
                ? "Show All Batches"
                : "Filter Expiring / Expired Only"}
            </button>
            <button type="button" disabled={checkingExpiry} onClick={handleRunExpiryCheck}>
              <RefreshCw size={15} />
              {checkingExpiry ? "Checking..." : "Run Expiry Check Now"}
            </button>
          </div>
        </div>

        <div className="mc-expiry-pills">
          <button
            type="button"
            className="mc-pill-box warn30"
            onClick={() => {
              setExpiryStatus("warning_30");
              setPage(1);
            }}
          >
            30-Day Expiry Warnings: <strong>{expirySummary.warning30Count || 0}</strong> batch(es)
          </button>
          <button
            type="button"
            className="mc-pill-box crit15"
            onClick={() => {
              setExpiryStatus("critical_15");
              setPage(1);
            }}
          >
            15-Day Critical Warnings: <strong>{expirySummary.critical15Count || 0}</strong> batch(es)
          </button>
          <button
            type="button"
            className="mc-pill-box"
            onClick={() => {
              setExpiryStatus("expiring_soon_all");
              setPage(1);
            }}
          >
            Expiring ≤ 30 Days:{" "}
            <strong>
              {(expirySummary.warning30Count || 0) +
                (expirySummary.expiringSoonCount || 0) +
                (expirySummary.critical15Count || 0) +
                (expirySummary.urgentCount || 0)}
            </strong>{" "}
            batch(es)
          </button>
          <button
            type="button"
            className="mc-pill-box expired"
            onClick={() => {
              setExpiryStatus("expired");
              setPage(1);
            }}
          >
            Expired Medicines: <strong>{expirySummary.expiredCount || 0}</strong> batch(es)
          </button>
        </div>

        {expiryWarnings.length === 0 ? (
          <p style={{ margin: 0, color: "var(--p-muted)", fontSize: 13 }}>
            All monitored medicine batches currently have more than 30 days before expiry.
          </p>
        ) : (
          <div className="mc-table-scroll" style={{ maxHeight: 260 }}>
            <table className="mc-table is-compact">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Batch</th>
                  <th>Quantity</th>
                  <th>Expiry Date</th>
                  <th>Remaining Days</th>
                  <th>Warning Level</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {expiryWarnings.map((w) => (
                  <tr key={w._id} className={w.isExpired ? "is-expired-row" : ""}>
                    <td>
                      <strong>{w.medicineName}</strong> {w.strength}
                    </td>
                    <td>{w.batchNumber || "—"}</td>
                    <td>{w.quantity} pcs</td>
                    <td>{w.expiryFormatted}</td>
                    <td>
                      <strong>{w.remainingDays <= 0 ? "0 (Passed)" : `${w.remainingDays} days`}</strong>
                    </td>
                    <td>
                      <span className={`mc-badge ${w.expiryStatus}`}>{w.expiryLabel}</span>
                    </td>
                    <td>
                      <button
                        type="button"
                        onClick={() => setDetailBatchId(w._id)}
                      >
                        <Eye size={14} /> View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Main Search, Filter, Sort & 15-Column Batch Inventory Table */}
      <div className="mc-card">
        <div className="mc-card-head">
          <h2>
            <Boxes size={18} />
            Batch Inventory ({pagination.total || 0} batches)
          </h2>
          {highlightedId && (
            <button
              type="button"
              onClick={() => {
                searchParams.delete("highlight");
                setSearchParams(searchParams);
              }}
            >
              Clear Highlight
            </button>
          )}
        </div>

        <div className="mc-toolbar">
          <div className="mc-search-wrap">
            <Search size={15} />
            <input
              className="mc-input"
              placeholder="Search brand, generic, manufacturer, batch..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            className="mc-select"
            aria-label="Filter by category"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Categories</option>
            {facets.categories.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            className="mc-select"
            aria-label="Filter by batch number"
            value={batchFilter}
            onChange={(e) => {
              setBatchFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All Batches</option>
            {facets.batches.map((b) => (
              <option key={b} value={b}>
                Batch: {b}
              </option>
            ))}
          </select>

          <select
            className="mc-select"
            aria-label="Filter by expiry status"
            value={expiryStatus}
            onChange={(e) => {
              setExpiryStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Expiry Statuses</option>
            <option value="safe">Safe (&gt;30d)</option>
            <option value="warning_30">30-Day Warning</option>
            <option value="expiring_soon">Expiring Soon (16–29d)</option>
            <option value="critical_15">Critical Warning (15d)</option>
            <option value="urgent">Urgent (1–14d)</option>
            <option value="expired">Expired</option>
            <option value="expiring_or_expired">All Expiring & Expired</option>
          </select>

          <select
            className="mc-select"
            aria-label="Filter by stock status"
            value={stockStatus}
            onChange={(e) => {
              setStockStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">All Stock Status</option>
            <option value="IN_STOCK">In Stock</option>
            <option value="LOW_STOCK">Low Stock</option>
            <option value="OUT_OF_STOCK">Out of Stock</option>
            <option value="EXPIRED">Expired (Unsellable)</option>
          </select>

          <select
            className="mc-select"
            aria-label="Sort inventory"
            value={`${sortBy}:${sortOrder}`}
            onChange={(e) => {
              const [sb, so] = e.target.value.split(":");
              setSortBy(sb);
              setSortOrder(so);
              setPage(1);
            }}
          >
            <option value="expiryDate:asc">Expiry Date (Earliest First)</option>
            <option value="expiryDate:desc">Expiry Date (Latest First)</option>
            <option value="medicineName:asc">Medicine Name (A–Z)</option>
            <option value="quantity:asc">Quantity (Low–High)</option>
            <option value="quantity:desc">Quantity (High–Low)</option>
            <option value="purchaseDate:desc">Purchase Date (Newest)</option>
          </select>
        </div>

        <div className="mc-table-scroll">
          <table className="mc-table">
            <thead>
              <tr>
                <th>Image</th>
                <th>Medicine Name</th>
                <th>Manufacturer</th>
                <th>Batch Number</th>
                <th>Category</th>
                <th>Quantity</th>
                <th>Purchase Date</th>
                <th>MFG Date</th>
                <th>Expiry Date</th>
                <th>Purchase Price</th>
                <th>Selling Price</th>
                <th>Supplier</th>
                <th>Stock Status</th>
                <th>Expiry Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={15} style={{ textAlign: "center", padding: 24 }}>
                    Loading medicine batches...
                  </td>
                </tr>
              )}
              {!loading && items.length === 0 && (
                <tr>
                  <td colSpan={15} style={{ textAlign: "center", padding: 28, color: "var(--p-muted)" }}>
                    No medicine batches matched your filters. Use Add Medicine, Excel Upload, or Scan Medicine with AI.
                  </td>
                </tr>
              )}
              {!loading &&
                items.map((item) => (
                  <tr
                    key={item._id}
                    className={`${highlightedId === String(item._id) ? "is-highlighted" : ""} ${item.isExpired ? "is-expired-row" : ""}`}
                  >
                    <td>
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.medicineName}
                          className="mc-med-thumb"
                          loading="lazy"
                        />
                      ) : (
                        <div className="mc-thumb-placeholder">
                          <Package size={18} />
                        </div>
                      )}
                    </td>
                    <td>
                      <strong>
                        {item.medicineName} {item.strength}
                      </strong>
                      <div style={{ fontSize: 12, color: "var(--p-muted)" }}>
                        {item.genericName} · {item.dosageForm}
                      </div>
                    </td>
                    <td>{item.manufacturer || "—"}</td>
                    <td>
                      <strong>{item.batchNumber || "—"}</strong>
                    </td>
                    <td>{item.category}</td>
                    <td>
                      <strong>{item.quantity}</strong> pcs
                      {item.reservedQuantity > 0 && (
                        <div style={{ fontSize: 11, color: "var(--p-muted)" }}>
                          Avail: {item.availableQuantity}
                        </div>
                      )}
                    </td>
                    <td>{shortDate(item.purchaseDate)}</td>
                    <td>{shortDate(item.manufacturingDate)}</td>
                    <td>{shortDate(item.expiryDate)}</td>
                    <td>৳{Number(item.purchasePrice || 0).toFixed(2)}</td>
                    <td>
                      <strong>৳{Number(item.sellingPrice || 0).toFixed(2)}</strong>
                    </td>
                    <td>
                      {item.supplierName || "—"}
                      {item.supplierContact && (
                        <div style={{ fontSize: 11, color: "var(--p-muted)" }}>{item.supplierContact}</div>
                      )}
                    </td>
                    <td>
                      <span className={`mc-badge ${item.stockStatus}`}>{item.stockStatusLabel}</span>
                    </td>
                    <td>
                      <span className={`mc-badge ${item.expiryStatus}`}>
                        {item.expiryLabel}
                        {item.remainingDays !== null && item.remainingDays > 0 ? ` (${item.remainingDays}d)` : ""}
                      </span>
                    </td>
                    <td>
                      <div className="mc-row-actions">
                        <button
                          type="button"
                          className="mc-icon-btn"
                          title="View Details"
                          onClick={() => setDetailBatchId(item._id)}
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          className="mc-icon-btn"
                          title="Edit Batch"
                          onClick={() => {
                            setActiveBatch(item);
                            setModalMode("edit");
                          }}
                        >
                          <Edit2 size={14} />
                        </button>
                        <button
                          type="button"
                          className="mc-icon-btn mc-btn-danger"
                          title="Delete Batch"
                          onClick={() => handleDelete(item)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mc-pager">
          <span style={{ fontSize: 13, color: "var(--p-muted)" }}>
            Page {pagination.page} of {pagination.totalPages} ({pagination.total} total batch records)
          </span>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={15} /> Prev
            </button>
            <button
              type="button"
              disabled={page >= (pagination.totalPages || 1)}
              onClick={() => setPage((p) => p + 1)}
            >
              Next <ChevronRight size={15} />
            </button>
          </div>
        </div>
      </div>

      {/* Modals */}
      {(modalMode === "add" || modalMode === "edit") && (
        <MedicineBatchFormModal
          mode={modalMode}
          initialBatch={activeBatch}
          onClose={() => {
            setModalMode(null);
            setActiveBatch(null);
          }}
          onSaved={handleSavedAndRefresh}
        />
      )}

      {modalMode === "excel" && (
        <ExcelImportModal
          onClose={() => setModalMode(null)}
          onImported={handleSavedAndRefresh}
        />
      )}

      {modalMode === "ai" && (
        <AIScannerModal
          onClose={() => setModalMode(null)}
          onConfirmed={handleSavedAndRefresh}
        />
      )}

      {modalMode === "prefs" && (
        <NotificationPreferencesModal
          onClose={() => setModalMode(null)}
          onSaved={(msg) => {
            setModalMode(null);
            notifyToast(msg);
          }}
        />
      )}

      {detailBatchId && (
        <BatchDetailModal
          batchId={detailBatchId}
          onClose={() => {
            setDetailBatchId(null);
            if (highlightedId) {
              searchParams.delete("highlight");
              setSearchParams(searchParams);
            }
          }}
          onEdit={(batch) => {
            setDetailBatchId(null);
            setActiveBatch(batch);
            setModalMode("edit");
          }}
        />
      )}
    </div>
  );
}
