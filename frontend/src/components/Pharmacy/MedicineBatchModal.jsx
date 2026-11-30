import React, { useState, useEffect } from "react";
import { X, AlertTriangle, Package, Upload, History } from "lucide-react";
import { portalRequest } from "../../services/portalApi";

const CATEGORIES = [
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
  "Other"
];

const DOSAGE_FORMS = [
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
  "Cream",
  "Gel",
  "Drops",
  "Spray",
  "Other"
];

function toDateInput(d) {
  if (!d) return "";
  try {
    return new Date(d).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}

export function MedicineBatchFormModal({ mode = "add", initialBatch = null, onClose, onSaved }) {
  const isEdit = mode === "edit" && Boolean(initialBatch?._id);
  const [form, setForm] = useState({
    medicineName: initialBatch?.medicineName || "",
    genericName: initialBatch?.genericName || "",
    manufacturer: initialBatch?.manufacturer || "",
    category: initialBatch?.category || "Analgesic & Antipyretic",
    dosageForm: initialBatch?.dosageForm || "Tablet",
    strength: initialBatch?.strength || "",
    batchNumber: initialBatch?.batchNumber || "",
    quantity: initialBatch?.quantity ?? "",
    purchaseDate: toDateInput(initialBatch?.purchaseDate) || new Date().toISOString().slice(0, 10),
    manufacturingDate: toDateInput(initialBatch?.manufacturingDate),
    expiryDate: toDateInput(initialBatch?.expiryDate),
    purchasePrice: initialBatch?.purchasePrice ?? "",
    sellingPrice: initialBatch?.sellingPrice ?? "",
    supplierName: initialBatch?.supplierName || "",
    supplierContact: initialBatch?.supplierContact || "",
    reorderLevel: initialBatch?.reorderLevel ?? 20,
    notes: initialBatch?.notes || ""
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(initialBatch?.imageUrl || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [duplicateConflict, setDuplicateConflict] = useState(null);

  const setField = (k, v) => {
    setForm((prev) => ({ ...prev, [k]: v }));
    setError("");
    if (k === "batchNumber" || k === "medicineName") setDuplicateConflict(null);
  };

  const handleImagePick = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  const submitForm = async (duplicateResolution = "ask") => {
    if (!form.medicineName.trim()) return setError("Medicine Name is required.");
    if (!form.batchNumber.trim()) return setError("Batch Number is required.");
    const qty = Number(form.quantity);
    if (!Number.isFinite(qty) || (isEdit ? qty < 0 : qty <= 0)) {
      return setError(isEdit ? "Quantity cannot be negative." : "Quantity must be a positive number.");
    }
    if (!form.expiryDate) return setError("Expiry Date is required.");
    if (form.manufacturingDate && form.expiryDate < form.manufacturingDate) {
      return setError("Expiry date cannot be earlier than manufacturing date.");
    }
    if (form.sellingPrice === "" || Number(form.sellingPrice) < 0) {
      return setError("Selling Price must be a valid non-negative number.");
    }

    setSaving(true);
    setError("");
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== null && v !== undefined && v !== "") fd.append(k, String(v));
      });
      if (!isEdit) fd.append("duplicateResolution", duplicateResolution);
      if (imageFile) fd.append("image", imageFile);

      if (isEdit) {
        await portalRequest(`/pharmacy/inventory/${initialBatch._id}`, { method: "PUT", body: fd });
      } else {
        await portalRequest("/pharmacy/inventory", { method: "POST", body: fd });
      }
      onSaved(isEdit ? "Batch updated successfully." : "Medicine batch saved.");
    } catch (err) {
      if (err.code === "DUPLICATE_BATCH" && err.existingBatch) {
        setDuplicateConflict(err.existingBatch);
      } else {
        setError(err.message || "Failed to save medicine batch.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mc-modal-backdrop" role="dialog" aria-modal="true">
      <div className="mc-modal">
        <div className="mc-modal-head">
          <h3>
            <Package size={19} />
            {isEdit ? `Edit Batch (${initialBatch.batchNumber})` : "Add Medicine Batch"}
          </h3>
          <button type="button" className="mc-icon-btn" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="mc-alert error">
            <AlertTriangle size={17} />
            <div>{error}</div>
          </div>
        )}

        {duplicateConflict && (
          <div className="mc-alert warn">
            <AlertTriangle size={18} />
            <div style={{ flex: 1 }}>
              <strong>Duplicate Batch Detected ({duplicateConflict.batchNumber})</strong>
              <p style={{ margin: "4px 0 10px" }}>
                This pharmacy already has <strong>{duplicateConflict.medicineName}</strong> (Batch{" "}
                <strong>{duplicateConflict.batchNumber}</strong>) with{" "}
                <strong>{duplicateConflict.quantity} pieces</strong> expiring{" "}
                <strong>{duplicateConflict.expiryFormatted}</strong>. Would you like to add +{form.quantity} pieces to
                that batch?
              </p>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <button
                  type="button"
                  className="mc-btn-primary"
                  disabled={saving}
                  onClick={() => submitForm("merge_quantity")}
                >
                  Update Existing Batch (+{form.quantity})
                </button>
                <button type="button" disabled={saving} onClick={() => submitForm("replace")}>
                  Replace Batch Qty
                </button>
                <button type="button" onClick={() => setDuplicateConflict(null)}>
                  Change Batch Number
                </button>
              </div>
            </div>
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitForm("ask");
          }}
        >
          <div className="mc-form-grid">
            <div className="mc-field">
              <label>Medicine Name *</label>
              <input
                className="mc-input"
                value={form.medicineName}
                onChange={(e) => setField("medicineName", e.target.value)}
                placeholder="e.g. Napa 500mg"
                required
              />
            </div>
            <div className="mc-field">
              <label>Generic Name</label>
              <input
                className="mc-input"
                value={form.genericName}
                onChange={(e) => setField("genericName", e.target.value)}
                placeholder="e.g. Paracetamol"
              />
            </div>
            <div className="mc-field">
              <label>Manufacturer</label>
              <input
                className="mc-input"
                value={form.manufacturer}
                onChange={(e) => setField("manufacturer", e.target.value)}
                placeholder="e.g. Beximco Pharmaceuticals"
              />
            </div>
            <div className="mc-field">
              <label>Medicine Category</label>
              <select
                className="mc-select"
                value={form.category}
                onChange={(e) => setField("category", e.target.value)}
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="mc-field">
              <label>Dosage Form</label>
              <select
                className="mc-select"
                value={form.dosageForm}
                onChange={(e) => setField("dosageForm", e.target.value)}
              >
                {DOSAGE_FORMS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div className="mc-field">
              <label>Strength</label>
              <input
                className="mc-input"
                value={form.strength}
                onChange={(e) => setField("strength", e.target.value)}
                placeholder="e.g. 500mg"
              />
            </div>
            <div className="mc-field">
              <label>Batch Number *</label>
              <input
                className="mc-input"
                value={form.batchNumber}
                onChange={(e) => setField("batchNumber", e.target.value)}
                placeholder="e.g. NP101"
                required
              />
            </div>
            <div className="mc-field">
              <label>Quantity (pieces) *</label>
              <input
                className="mc-input"
                type="number"
                min={isEdit ? 0 : 1}
                value={form.quantity}
                onChange={(e) => setField("quantity", e.target.value)}
                placeholder="200"
                required
              />
            </div>
            <div className="mc-field">
              <label>Purchase Date</label>
              <input
                className="mc-input"
                type="date"
                value={form.purchaseDate}
                onChange={(e) => setField("purchaseDate", e.target.value)}
              />
            </div>
            <div className="mc-field">
              <label>Manufacturing Date</label>
              <input
                className="mc-input"
                type="date"
                value={form.manufacturingDate}
                onChange={(e) => setField("manufacturingDate", e.target.value)}
              />
            </div>
            <div className="mc-field">
              <label>Expiry Date *</label>
              <input
                className="mc-input"
                type="date"
                value={form.expiryDate}
                onChange={(e) => setField("expiryDate", e.target.value)}
                required
              />
            </div>
            <div className="mc-field">
              <label>Reorder Alert Level (pieces)</label>
              <input
                className="mc-input"
                type="number"
                min="0"
                value={form.reorderLevel}
                onChange={(e) => setField("reorderLevel", e.target.value)}
              />
            </div>
            <div className="mc-field">
              <label>Purchase Price (per piece, BDT)</label>
              <input
                className="mc-input"
                type="number"
                step="0.01"
                min="0"
                value={form.purchasePrice}
                onChange={(e) => setField("purchasePrice", e.target.value)}
                placeholder="0.90"
              />
            </div>
            <div className="mc-field">
              <label>Selling Price (per piece, BDT) *</label>
              <input
                className="mc-input"
                type="number"
                step="0.01"
                min="0"
                value={form.sellingPrice}
                onChange={(e) => setField("sellingPrice", e.target.value)}
                placeholder="1.20"
                required
              />
            </div>
            <div className="mc-field">
              <label>Supplier Name</label>
              <input
                className="mc-input"
                value={form.supplierName}
                onChange={(e) => setField("supplierName", e.target.value)}
                placeholder="e.g. Beximco Depot Rajshahi"
              />
            </div>
            <div className="mc-field">
              <label>Supplier Contact</label>
              <input
                className="mc-input"
                value={form.supplierContact}
                onChange={(e) => setField("supplierContact", e.target.value)}
                placeholder="017XXXXXXXX"
              />
            </div>
            <div className="mc-field is-full">
              <label>Medicine Image</label>
              <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                {imagePreview && (
                  <img src={imagePreview} alt="Medicine preview" className="mc-med-thumb" />
                )}
                <label
                  style={{
                    padding: "7px 12px",
                    border: "1px solid var(--p-line)",
                    borderRadius: 8,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6
                  }}
                >
                  <Upload size={15} /> Choose Image
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImagePick}
                    style={{ display: "none" }}
                  />
                </label>
              </div>
            </div>
            <div className="mc-field is-full">
              <label>Optional Notes</label>
              <textarea
                className="mc-input"
                rows={2}
                value={form.notes}
                onChange={(e) => setField("notes", e.target.value)}
                placeholder="Storage conditions, shelf location, or supplier note..."
              />
            </div>
          </div>

          <div className="mc-modal-foot">
            <button type="button" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="mc-btn-primary" disabled={saving}>
              {saving ? "Saving..." : isEdit ? "Save Changes" : "Add Medicine Batch"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function BatchDetailModal({ batchId, onClose, onEdit }) {
  const [loading, setLoading] = useState(true);
  const [batch, setBatch] = useState(null);
  const [history, setHistory] = useState([]);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    portalRequest(`/pharmacy/inventory/${batchId}`)
      .then((res) => {
        if (!active) return;
        setBatch(res.batch);
        setHistory(res.history || []);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [batchId]);

  return (
    <div className="mc-modal-backdrop" role="dialog" aria-modal="true">
      <div className="mc-modal">
        <div className="mc-modal-head">
          <h3>
            <History size={18} />
            Batch Details & Movement History
          </h3>
          <button type="button" className="mc-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        {loading && <p>Loading batch details...</p>}
        {error && <div className="mc-alert error">{error}</div>}

        {batch && (
          <>
            <div style={{ display: "flex", gap: 14, alignItems: "center", marginBottom: 16 }}>
              {batch.imageUrl ? (
                <img src={batch.imageUrl} alt={batch.medicineName} className="mc-med-thumb" style={{ width: 64, height: 64 }} />
              ) : (
                <div className="mc-thumb-placeholder" style={{ width: 64, height: 64 }}>
                  <Package size={24} />
                </div>
              )}
              <div>
                <h4 style={{ margin: 0, fontSize: 17 }}>
                  {batch.medicineName} {batch.strength}
                </h4>
                <small style={{ color: "var(--p-muted)" }}>
                  {batch.genericName} · {batch.manufacturer} · {batch.category}
                </small>
                <div style={{ marginTop: 6, display: "flex", gap: 8, flexWrap: "wrap" }}>
                  <span className={`mc-badge ${batch.stockStatus}`}>{batch.stockStatusLabel}</span>
                  <span className={`mc-badge ${batch.expiryStatus}`}>
                    {batch.expiryLabel} ({batch.remainingDays !== null ? `${batch.remainingDays}d` : "N/A"})
                  </span>
                  <span className="mc-badge no_expiry">Batch: {batch.batchNumber}</span>
                </div>
              </div>
            </div>

            <div className="mc-form-grid" style={{ marginBottom: 16, fontSize: 13 }}>
              <div><strong>Stock:</strong> {batch.quantity} pcs (Available: {batch.availableQuantity})</div>
              <div><strong>Purchase / Selling Price:</strong> ৳{batch.purchasePrice} / ৳{batch.sellingPrice}</div>
              <div><strong>Purchase Date:</strong> {toDateInput(batch.purchaseDate) || "—"}</div>
              <div><strong>MFG / EXP Date:</strong> {toDateInput(batch.manufacturingDate) || "—"} / {batch.expiryFormatted}</div>
              <div><strong>Supplier:</strong> {batch.supplierName || "—"} {batch.supplierContact ? `(${batch.supplierContact})` : ""}</div>
              <div><strong>Source:</strong> {batch.source} ({batch.verificationStatus})</div>
            </div>

            <h4 style={{ margin: "12px 0 8px", fontSize: 14 }}>Inventory Audit History</h4>
            {history.length === 0 ? (
              <p style={{ color: "var(--p-muted)", fontSize: 13 }}>No history recorded yet.</p>
            ) : (
              <div className="mc-table-scroll">
                <table className="mc-table is-compact">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Action</th>
                      <th>Prev → New</th>
                      <th>Reason</th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.map((h) => (
                      <tr key={h._id}>
                        <td>{new Date(h.timestamp || h.createdAt).toLocaleString()}</td>
                        <td><strong>{h.action}</strong></td>
                        <td>{h.previousQuantity} → {h.newQuantity}</td>
                        <td>{h.reason || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mc-modal-foot">
              <button type="button" onClick={onClose}>Close</button>
              <button type="button" className="mc-btn-primary" onClick={() => onEdit(batch)}>
                Edit Batch
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
