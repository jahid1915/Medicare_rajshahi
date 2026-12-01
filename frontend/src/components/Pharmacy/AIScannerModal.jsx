import React, { useState } from "react";
import { X, Camera, Upload, Sparkles, AlertTriangle, CheckCircle2 } from "lucide-react";
import { portalRequest } from "../../services/portalApi";

const NOT_DETECTED = "Not detected";

export default function AIScannerModal({ onClose, onConfirmed }) {
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [saving, setSaving] = useState(false);
  const [scanResult, setScanResult] = useState(null);
  const [error, setError] = useState("");
  const [duplicateConflict, setDuplicateConflict] = useState(null);

  const [form, setForm] = useState({
    medicineName: "",
    genericName: "",
    strength: "",
    dosageForm: "Tablet",
    category: "Other",
    manufacturer: "",
    batchNumber: "",
    purchaseDate: "",
    manufacturingDate: "",
    expiryDate: "",
    quantity: "1",
    purchasePrice: "",
    sellingPrice: "",
    supplierName: "",
    supplierContact: "",
    barcode: "",
    notes: ""
  });

  const addFiles = (fileList) => {
    const incoming = Array.from(fileList || []).slice(0, 5 - selectedFiles.length);
    if (incoming.length === 0) return;
    setSelectedFiles((prev) => [...prev, ...incoming].slice(0, 5));
    setPreviews((prev) => [
      ...prev,
      ...incoming.map((f) => ({ name: f.name, url: URL.createObjectURL(f) }))
    ].slice(0, 5));
    setError("");
  };

  const removeFile = (idx) => {
    setSelectedFiles((prev) => prev.filter((_, i) => i !== idx));
    setPreviews((prev) => prev.filter((_, i) => i !== idx));
  };

  const applyExtractedToForm = (ext, pkg = null) => {
    const src = pkg || ext;
    const clean = (v) => (v && v !== NOT_DETECTED ? v : "");
    setForm((prev) => ({
      ...prev,
      medicineName: clean(src.brandName || src.medicineName),
      genericName: clean(src.genericName),
      strength: clean(src.strength),
      dosageForm: clean(src.dosageForm) || "Tablet",
      category: clean(src.category) || "Other",
      manufacturer: clean(src.manufacturer),
      batchNumber: clean(src.batchNumber),
      purchaseDate: "",
      manufacturingDate: /^\d{4}-\d{2}-\d{2}$/.test(src.manufacturingDate || "") ? src.manufacturingDate : "",
      expiryDate: "",
      sellingPrice: "",
      barcode: clean(src.barcode),
      notes: clean(src.otherInfo) ? `AI note: ${String(clean(src.otherInfo)).slice(0, 220)}` : ""
    }));
  };

  const handleScan = async () => {
    if (selectedFiles.length === 0) {
      return setError("Capture or upload at least one medicine image.");
    }
    setScanning(true);
    setError("");
    setDuplicateConflict(null);
    try {
      const fd = new FormData();
      selectedFiles.forEach((f) => fd.append("images", f));
      const data = await portalRequest("/pharmacy/inventory/scan", { method: "POST", body: fd });
      setScanResult(data);
      applyExtractedToForm(data.extracted);
    } catch (err) {
      setError(err.message || "AI scanning failed.");
    } finally {
      setScanning(false);
    }
  };

  const handleConfirm = async (duplicateResolution = "ask") => {
    if (!form.medicineName.trim()) return setError("Please verify or enter the Medicine Name.");
    if (!form.purchaseDate) return setError("Please enter the Buying Date manually.");
    if (!form.expiryDate) return setError("Please enter the Expire Date manually.");
    if (form.expiryDate < form.purchaseDate) {
      return setError("Expire Date cannot be earlier than Buying Date.");
    }
    if (form.manufacturingDate && form.expiryDate < form.manufacturingDate) {
      return setError("Expire Date cannot be earlier than Manufacturing Date.");
    }
    if (form.sellingPrice === "" || Number(form.sellingPrice) < 0) {
      return setError("Please enter a valid Price (BDT).");
    }

    setSaving(true);
    setError("");
    try {
      await portalRequest("/pharmacy/inventory/scan/confirm", {
        method: "POST",
        body: {
          ...form,
          quantity: Number(form.quantity || 1) > 0 ? Number(form.quantity || 1) : 1,
          purchasePrice: Number(form.purchasePrice || 0),
          sellingPrice: Number(form.sellingPrice),
          imageUrl: scanResult?.imageUrl || "",
          duplicateResolution,
          aiScanMeta: {
            scanId: scanResult?.scanId,
            provider: scanResult?.provider,
            overallConfidence: scanResult?.overallConfidence,
            imageUrls: scanResult?.imageUrls
          }
        }
      });
      onConfirmed("Verified medicine batch added to inventory.");
    } catch (err) {
      if (err.code === "DUPLICATE_BATCH" && err.existingBatch) {
        setDuplicateConflict(err.existingBatch);
      } else {
        setError(err.message || "Could not confirm scanned batch.");
      }
    } finally {
      setSaving(false);
    }
  };

  const sourceBadge = (fieldKey) => {
    const src = scanResult?.fieldSources?.[fieldKey];
    if (!src) return null;
    if (src === "not_detected") return <span className="mc-badge not_detected">Not detected</span>;
    if (src === "catalog_matched") return <span className="mc-badge catalog_matched">Catalog matched</span>;
    return <span className="mc-badge ai_detected">AI detected</span>;
  };

  return (
    <div className="mc-modal-backdrop" role="dialog" aria-modal="true">
      <div className="mc-modal">
        <div className="mc-modal-head">
          <h3>
            <Sparkles size={19} />
            Scan Medicine with AI
          </h3>
          <button type="button" className="mc-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <p style={{ marginTop: 0, fontSize: 13, color: "var(--p-muted)" }}>
          Capture front, back, or side photos of a medicine package. Unreadable fields remain marked as{" "}
          <strong>Not detected</strong> and are never guessed. You verify every field before saving.
        </p>

        {error && (
          <div className="mc-alert error">
            <AlertTriangle size={17} />
            <div>{error}</div>
          </div>
        )}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <label className="mc-btn-primary" style={{ padding: "9px 14px", borderRadius: 9, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Camera size={16} /> Take Camera Photo
            <input
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={(e) => addFiles(e.target.files)}
            />
          </label>
          <label style={{ padding: "9px 14px", borderRadius: 9, border: "1px solid var(--p-line)", cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Upload size={16} /> Upload Images (up to 5)
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              style={{ display: "none" }}
              onChange={(e) => addFiles(e.target.files)}
            />
          </label>
          <button
            type="button"
            className="mc-btn-ai"
            disabled={scanning || selectedFiles.length === 0}
            onClick={handleScan}
          >
            <Sparkles size={16} />
            {scanning ? "Analyzing Packaging..." : "Extract Packaging Details"}
          </button>
        </div>

        {previews.length > 0 && (
          <div className="mc-scan-previews">
            {previews.map((p, i) => (
              <div className="mc-scan-thumb" key={i}>
                <img src={p.url} alt={p.name} />
                <button type="button" onClick={() => removeFile(i)}>×</button>
              </div>
            ))}
          </div>
        )}

        {scanResult && (
          <>
            <div className="mc-alert info" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
              <span>
                Engine: <strong>{scanResult.provider === "gemini_vision" ? "Gemini Vision AI" : "Tesseract OCR"}</strong>
              </span>
              <span className="mc-badge safe">
                Confidence: {Math.round((scanResult.overallConfidence || 0) * 100)}%
              </span>
            </div>

            {scanResult.warnings?.length > 0 && (
              <div className="mc-alert warn">
                <AlertTriangle size={17} />
                <div>
                  {scanResult.warnings.map((w, i) => (
                    <div key={i}>{w}</div>
                  ))}
                </div>
              </div>
            )}

            {scanResult.multiplePackagesDetected && scanResult.packages?.length > 1 && (
              <div style={{ marginBottom: 14 }}>
                <strong style={{ fontSize: 13 }}>Detected Multiple Packages — Select One to Fill Form:</strong>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 6 }}>
                  {scanResult.packages.map((pkg, idx) => (
                    <button
                      type="button"
                      key={idx}
                      onClick={() => applyExtractedToForm(scanResult.extracted, pkg)}
                    >
                      {pkg.brandName} ({pkg.batchNumber})
                    </button>
                  ))}
                </div>
              </div>
            )}

            {duplicateConflict && (
              <div className="mc-alert warn">
                <AlertTriangle size={17} />
                <div style={{ flex: 1 }}>
                  <strong>Existing Batch Found ({duplicateConflict.batchNumber})</strong>
                  <p style={{ margin: "4px 0 8px" }}>
                    {duplicateConflict.medicineName} already has {duplicateConflict.quantity} pcs in stock. Merge +{form.quantity} pcs into this batch?
                  </p>
                  <button type="button" className="mc-btn-primary" disabled={saving} onClick={() => handleConfirm("merge_quantity")}>
                    Confirm & Merge (+{form.quantity})
                  </button>
                </div>
              </div>
            )}

            <div className="mc-form-grid">
              <div className="mc-field">
                <label>Medicine Name * {sourceBadge("medicineName")}</label>
                <input
                  className="mc-input"
                  value={form.medicineName}
                  onChange={(e) => setForm({ ...form, medicineName: e.target.value })}
                  placeholder="Verify medicine name"
                  required
                />
              </div>
              <div className="mc-field">
                <label>Buying Date (Manual) *</label>
                <input
                  className="mc-input"
                  type="date"
                  value={form.purchaseDate}
                  onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })}
                  required
                />
              </div>
              <div className="mc-field">
                <label>Expire Date (Manual) *</label>
                <input
                  className="mc-input"
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  required
                />
              </div>
              <div className="mc-field">
                <label>Price (BDT — Manual) *</label>
                <input
                  className="mc-input"
                  type="number"
                  step="0.01"
                  min="0"
                  value={form.sellingPrice}
                  onChange={(e) => setForm({ ...form, sellingPrice: e.target.value })}
                  placeholder={scanResult?.extracted?.mrp ? `Detected ~৳${scanResult.extracted.mrp}` : "Enter price in BDT"}
                  required
                />
              </div>
            </div>

            <details style={{ marginTop: 12, padding: "10px 12px", borderRadius: 10, border: "1px solid var(--p-line, #e2e8f0)", background: "rgba(248, 250, 252, 0.7)" }}>
              <summary style={{ cursor: "pointer", fontSize: 13, fontWeight: 700, color: "var(--p-muted, #475569)" }}>
                Optional Details (Add only if you want — Batch, Generic, Strength, Qty, Manufacturer)
              </summary>
              <div className="mc-form-grid" style={{ marginTop: 12 }}>
                <div className="mc-field">
                  <label>Generic Name (Optional) {sourceBadge("genericName")}</label>
                  <input
                    className="mc-input"
                    value={form.genericName}
                    onChange={(e) => setForm({ ...form, genericName: e.target.value })}
                    placeholder={scanResult.extracted?.genericName === NOT_DETECTED ? "Not detected — optional" : ""}
                  />
                </div>
                <div className="mc-field">
                  <label>Manufacturer (Optional) {sourceBadge("manufacturer")}</label>
                  <input
                    className="mc-input"
                    value={form.manufacturer}
                    onChange={(e) => setForm({ ...form, manufacturer: e.target.value })}
                    placeholder="Optional"
                  />
                </div>
                <div className="mc-field">
                  <label>Strength & Dosage Form (Optional)</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="mc-input"
                      value={form.strength}
                      onChange={(e) => setForm({ ...form, strength: e.target.value })}
                      placeholder="500mg"
                    />
                    <input
                      className="mc-input"
                      value={form.dosageForm}
                      onChange={(e) => setForm({ ...form, dosageForm: e.target.value })}
                      placeholder="Tablet"
                    />
                  </div>
                </div>
                <div className="mc-field">
                  <label>Batch / LOT Number (Optional)</label>
                  <input
                    className="mc-input"
                    value={form.batchNumber}
                    onChange={(e) => setForm({ ...form, batchNumber: e.target.value })}
                    placeholder="Auto-generated if left blank"
                  />
                </div>
                <div className="mc-field">
                  <label>Quantity (Optional — defaults to 1)</label>
                  <input
                    className="mc-input"
                    type="number"
                    min="1"
                    value={form.quantity}
                    onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  />
                </div>
                <div className="mc-field">
                  <label>MFG Date (Optional)</label>
                  <input
                    className="mc-input"
                    type="date"
                    value={form.manufacturingDate}
                    onChange={(e) => setForm({ ...form, manufacturingDate: e.target.value })}
                  />
                </div>
                <div className="mc-field">
                  <label>Purchase Cost Price (Optional BDT)</label>
                  <input
                    className="mc-input"
                    type="number"
                    step="0.01"
                    min="0"
                    value={form.purchasePrice}
                    onChange={(e) => setForm({ ...form, purchasePrice: e.target.value })}
                  />
                </div>
                <div className="mc-field">
                  <label>Supplier Name (Optional)</label>
                  <input
                    className="mc-input"
                    value={form.supplierName}
                    onChange={(e) => setForm({ ...form, supplierName: e.target.value })}
                  />
                </div>
                <div className="mc-field">
                  <label>Barcode / QR Data (Optional)</label>
                  <input
                    className="mc-input"
                    value={form.barcode}
                    onChange={(e) => setForm({ ...form, barcode: e.target.value })}
                  />
                </div>
              </div>
            </details>

            <div className="mc-modal-foot">
              <button type="button" onClick={onClose}>
                Cancel
              </button>
              <button
                type="button"
                className="mc-btn-primary"
                disabled={saving}
                onClick={() => handleConfirm("ask")}
              >
                <CheckCircle2 size={16} />
                {saving ? "Saving Verified Batch..." : "Confirm & Add to Inventory"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
