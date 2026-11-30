import React, { useState } from "react";
import { X, FileSpreadsheet, Download, AlertTriangle, CheckCircle2, Upload } from "lucide-react";
import { portalRequest, downloadPrivate } from "../../services/portalApi";

export default function ExcelImportModal({ onClose, onImported }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [preview, setPreview] = useState(null);
  const [rows, setRows] = useState([]);
  const [duplicateMode, setDuplicateMode] = useState("merge_quantity");
  const [error, setError] = useState("");
  const [importResult, setImportResult] = useState(null);

  const handleDownloadTemplate = async () => {
    try {
      await downloadPrivate("/pharmacy/inventory/import/template", "niramoy-medicine-inventory-template.xlsx");
    } catch (err) {
      setError(err.message || "Could not download template.");
    }
  };

  const handlePreview = async (selectedFile) => {
    const f = selectedFile || file;
    if (!f) return setError("Choose an .xlsx, .xls, or .csv file first.");
    setFile(f);
    setLoading(true);
    setError("");
    setImportResult(null);
    try {
      const fd = new FormData();
      fd.append("file", f);
      const data = await portalRequest("/pharmacy/inventory/import/preview", { method: "POST", body: fd });
      setPreview(data);
      setRows(data.rows || []);
    } catch (err) {
      setError(err.message || "Failed to parse spreadsheet.");
    } finally {
      setLoading(false);
    }
  };

  const updateRowField = (idx, key, val) => {
    setRows((prev) =>
      prev.map((r, i) => (i === idx ? { ...r, [key]: val } : r))
    );
  };

  const handleConfirm = async (importValidOnly = false) => {
    setConfirming(true);
    setError("");
    try {
      const res = await portalRequest("/pharmacy/inventory/import/confirm", {
        method: "POST",
        body: {
          previewId: preview?.previewId,
          rows,
          duplicateMode,
          importValidOnly
        }
      });
      setImportResult(res);
      onImported(
        `Imported ${res.insertedCount} new batch(es), updated ${res.mergedCount} batch(es).`
      );
    } catch (err) {
      if (err.code === "INVALID_IMPORT_ROWS" && err.data?.rows) {
        setRows(err.data.rows);
        setPreview((prev) => ({ ...prev, ...err.data }));
      }
      setError(err.message || "Import failed due to validation errors.");
    } finally {
      setConfirming(false);
    }
  };

  const invalidCount = rows.filter((r) => !r.valid).length;
  const duplicateDbCount = rows.filter((r) => r.duplicateInDb).length;

  return (
    <div className="mc-modal-backdrop" role="dialog" aria-modal="true">
      <div className="mc-modal is-wide">
        <div className="mc-modal-head">
          <h3>
            <FileSpreadsheet size={19} />
            Excel / CSV Bulk Inventory Import
          </h3>
          <button type="button" className="mc-icon-btn" onClick={onClose}>
            <X size={18} />
          </button>
        </div>

        <div className="mc-alert info" style={{ justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
          <span>
            Supports <strong>.xlsx, .xls, .csv</strong>. Automatic header mapping, batch duplicate detection, and inline error correction before saving.
          </span>
          <button type="button" onClick={handleDownloadTemplate}>
            <Download size={15} /> Download Excel Template
          </button>
        </div>

        {error && (
          <div className="mc-alert error">
            <AlertTriangle size={17} />
            <div>{error}</div>
          </div>
        )}

        {importResult && (
          <div className="mc-alert success">
            <CheckCircle2 size={18} />
            <div>
              <strong>Import Summary:</strong> {importResult.insertedCount} new batch(es) added,{" "}
              {importResult.mergedCount} existing batch(es) merged,{" "}
              {importResult.skippedDuplicateCount} duplicate(s) skipped,{" "}
              {importResult.invalidSkipped} invalid row(s) excluded.
            </div>
          </div>
        )}

        {!importResult && (
          <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap", marginBottom: 14 }}>
            <label
              style={{
                padding: "9px 14px",
                border: "1px dashed var(--p-accent)",
                borderRadius: 9,
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
                background: "var(--p-soft)"
              }}
            >
              <Upload size={16} />
              {file ? file.name : "Select .xlsx, .xls, or .csv file"}
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                style={{ display: "none" }}
                onChange={(e) => {
                  const chosen = e.target.files?.[0];
                  if (chosen) handlePreview(chosen);
                }}
              />
            </label>
            {loading && <span>Parsing spreadsheet...</span>}
          </div>
        )}

        {rows.length > 0 && !importResult && (
          <>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10, marginBottom: 12 }}>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", fontSize: 13 }}>
                <span className="mc-badge no_expiry">Total: {rows.length}</span>
                <span className="mc-badge IN_STOCK">Valid: {rows.length - invalidCount}</span>
                {invalidCount > 0 && <span className="mc-badge expired">Invalid: {invalidCount}</span>}
                {duplicateDbCount > 0 && (
                  <span className="mc-badge warning_30">Existing Batches: {duplicateDbCount}</span>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13 }}>
                <span>Duplicate batch handling:</span>
                <select
                  className="mc-select"
                  style={{ width: "auto" }}
                  value={duplicateMode}
                  onChange={(e) => setDuplicateMode(e.target.value)}
                >
                  <option value="merge_quantity">Add Qty to Existing Batch</option>
                  <option value="replace">Replace Existing Batch Qty</option>
                  <option value="skip">Skip Existing Batches</option>
                </select>
              </div>
            </div>

            <div className="mc-table-scroll" style={{ maxHeight: 380 }}>
              <table className="mc-table is-compact">
                <thead>
                  <tr>
                    <th>Row</th>
                    <th>Medicine Name</th>
                    <th>Batch</th>
                    <th>Qty</th>
                    <th>MFG Date</th>
                    <th>EXP Date</th>
                    <th>Selling Price</th>
                    <th>Manufacturer</th>
                    <th>Validation</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, idx) => (
                    <tr key={idx} className={!r.valid ? "is-expired-row" : ""}>
                      <td>#{r.rowNumber}</td>
                      <td>
                        <input
                          className="mc-input"
                          value={r.medicineName}
                          onChange={(e) => updateRowField(idx, "medicineName", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="mc-input"
                          value={r.batchNumber}
                          onChange={(e) => updateRowField(idx, "batchNumber", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="mc-input"
                          type="number"
                          style={{ width: 82 }}
                          value={r.quantity}
                          onChange={(e) => updateRowField(idx, "quantity", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="mc-input"
                          type="date"
                          value={r.manufacturingDate || ""}
                          onChange={(e) => updateRowField(idx, "manufacturingDate", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="mc-input"
                          type="date"
                          value={r.expiryDate || ""}
                          onChange={(e) => updateRowField(idx, "expiryDate", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="mc-input"
                          type="number"
                          step="0.01"
                          style={{ width: 82 }}
                          value={r.sellingPrice}
                          onChange={(e) => updateRowField(idx, "sellingPrice", e.target.value)}
                        />
                      </td>
                      <td>
                        <input
                          className="mc-input"
                          value={r.manufacturer}
                          onChange={(e) => updateRowField(idx, "manufacturer", e.target.value)}
                        />
                      </td>
                      <td style={{ minWidth: 210 }}>
                        {r.valid ? (
                          <span className="mc-badge IN_STOCK">
                            {r.duplicateInDb ? "Valid (Batch Exists)" : "Valid"}
                          </span>
                        ) : (
                          <span style={{ color: "#b91c1c", fontSize: 12 }}>
                            {(r.errors || []).join(" ")}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        <div className="mc-modal-foot">
          <button type="button" onClick={onClose}>
            {importResult ? "Done" : "Cancel"}
          </button>
          {rows.length > 0 && !importResult && (
            <>
              {invalidCount > 0 && (
                <button type="button" disabled={confirming} onClick={() => handleConfirm(true)}>
                  Import Valid Rows Only ({rows.length - invalidCount})
                </button>
              )}
              <button
                type="button"
                className="mc-btn-primary"
                disabled={confirming}
                onClick={() => handleConfirm(false)}
              >
                {confirming ? "Importing..." : "Validate & Confirm Import"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
