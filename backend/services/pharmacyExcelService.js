const XLSX = require("xlsx");
const Medicine = require("../models/Medicine");
const PharmacyInventory = require("../models/PharmacyInventory");
const { parseFlexibleMedicineDate, toDhakaCalendarDate } = require("../utils/expiryUtils");
const { normalizeCategory, normalizeDosageForm } = require("./pharmacyInventoryService");

/**
 * Pharmacy Excel Import & Export Service
 */
class PharmacyExcelService {
  /**
   * Parse and validate uploaded Excel/CSV file buffer
   * Returns: { validRows, invalidRows, summary }
   */
  async parseAndValidate(buffer, originalname = "upload.xlsx") {
    if (!/\.(csv|xlsx)$/i.test(originalname) || buffer.length > 10*1024*1024) throw Object.assign(new Error('Upload a CSV or XLSX file up to 10 MB'), { statusCode: 422 });
    const workbook = XLSX.read(buffer, { type: 'buffer', cellDates: true, sheetRows: 2002, cellHTML: false, cellFormula: false, bookVBA: false });
    const firstSheetName = workbook.SheetNames[0];
    if (!firstSheetName) {
      throw new Error("Uploaded workbook contains no sheets");
    }

    const worksheet = workbook.Sheets[firstSheetName];
    const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });

    if (!rawRows || rawRows.length === 0) {
      throw new Error("Spreadsheet is empty. Please provide medicine rows.");
    }

    if (rawRows.length > 2000) {
      throw new Error("File exceeds maximum allowed 2,000 rows limit.");
    }

    const validRows = [];
    const invalidRows = [];
    const seenItems = new Set();

    for (let index = 0; index < rawRows.length; index++) {
      const row = rawRows[index];
      const rowNum = index + 2; // Accounting for 1-indexed sheet + header row
      const errors = [];

      // Flexible column key extraction (case-insensitive & whitespace trimmed)
      const getCol = (possibleKeys) => {
        for (const key of Object.keys(row)) {
          const normalized = key.toLowerCase().replace(/[^a-z0-9]/g, "");
          for (const p of possibleKeys) {
            if (normalized === p.toLowerCase().replace(/[^a-z0-9]/g, "")) {
              return String(row[key]).trim();
            }
          }
        }
        return "";
      };

      const brandName = getCol(["Brand Name", "Medicine Name", "Brand", "Name"]);
      const genericName = getCol(["Generic Name", "Generic", "Molecule"]);
      const manufacturer = getCol(["Manufacturer", "Company", "Brand Manufacturer"]);
      const category = getCol(["Category", "Therapeutic Class"]);
      const strength = getCol(["Strength", "Dose"]);
      const dosageForm = getCol(["Dosage Form", "Form", "Type"]);
      const rawQty = getCol(["Quantity", "Stock", "Qty", "Stock Quantity"]);
      const rawPrice = getCol(["Price", "Unit Price", "Selling Price", "Rate"]);
      const batchNumber = getCol(["Batch Number", "Batch", "Batch No"]) || `B-${Date.now().toString(36).toUpperCase()}`;
      const rawExpiry = getCol(["Expiry Date", "Expiry", "Exp Date", "Exp"]);
      const rawReorder = getCol(["Reorder Level", "Reorder", "Min Stock"]) || "20";
      const rawRx = getCol(["Prescription Required", "Rx Required", "Prescription"]);

      // 1. Validate Brand Name
      if (!brandName) {
        errors.push("Brand Name is required.");
      }

      // 2. Validate Quantity
      const quantity = Number(rawQty);
      if (rawQty === "" || !Number.isSafeInteger(quantity) || quantity > 1000000) {
        errors.push("Quantity must be a valid whole number.");
      } else if (quantity < 0) {
        errors.push("Quantity cannot be negative.");
      }

      // 3. Validate Price
      const price = Number(rawPrice);
      if (rawPrice === "" || !Number.isFinite(price) || price > 1000000000 || Math.abs(price*100-Math.round(price*100)) > 0.00001) {
        errors.push("Unit Price must be a valid number.");
      } else if (price <= 0) {
        errors.push("Unit Price must be greater than zero.");
      }

      // 4. Validate Expiry Date
      let parsedExpiry = null;
      if (rawExpiry) {
        const d = new Date(rawExpiry);
        if (isNaN(d.getTime())) {
          errors.push(`Expiry date '${rawExpiry}' is not a valid date format (Use YYYY-MM-DD).`);
        } else {
          parsedExpiry = d;
          if (d < new Date()) {
            errors.push(`Expiry date (${d.toISOString().slice(0, 10)}) is in the past (expired medicine).`);
          }
        }
      }

      // 5. Detect duplicate rows inside the same file
      const dedupeKey = `${(brandName || "").toLowerCase()}_${(strength || "").toLowerCase()}_${(batchNumber || "").toLowerCase()}`;
      if (brandName && seenItems.has(dedupeKey)) {
        errors.push(`Duplicate item in spreadsheet: '${brandName}' (${strength}, Batch ${batchNumber}).`);
      } else if (brandName) {
        seenItems.add(dedupeKey);
      }

      const reorderLevel = Math.max(0, parseInt(rawReorder, 10) || 20);
      const requiresPrescription = ["yes", "true", "1", "required"].includes((rawRx || "").toLowerCase());
      if (!genericName || !manufacturer || !strength || !dosageForm || !category) errors.push('Generic, manufacturer, strength, dosage form and category are required; missing clinical facts are never guessed.');
      if (!Medicine.schema.path('category').enumValues.includes(category) || !Medicine.schema.path('dosage_form').enumValues.includes(dosageForm)) errors.push('Category or dosage form is not supported.');
      if (!['yes','no','true','false','1','0','required','not required'].includes(rawRx.toLowerCase())) errors.push('Prescription-required status must be explicit.');

      const parsedRow = {
        rowNumber: rowNum,
        brandName,
        genericName: genericName || brandName,
        manufacturer,
        category,
        strength,
        dosageForm,
        quantity: isNaN(quantity) ? 0 : quantity,
        unitPrice: isNaN(price) ? 0 : price,
        batchNumber,
        expiryDate: parsedExpiry,
        reorderLevel,
        requiresPrescription
      };

      if (errors.length > 0) {
        invalidRows.push({
          rowNumber: rowNum,
          brandName: brandName || "(Missing)",
          errors,
          rawData: row
        });
      } else {
        validRows.push(parsedRow);
      }
    }

    return {
      fileName: originalname,
      totalRows: rawRows.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      errorCount: invalidRows.length,
      validRows,
      invalidRows,
      errors: invalidRows.map(r => ({ row: r.rowNumber, error: (r.errors || []).join("; ") })),
      previewRows: validRows
    };
  }

  /**
   * Export Pharmacy Inventory items to styled Excel Buffer
   */
  exportInventoryToExcel(inventoryItems, pharmacyName = "Pharmacy") {
    const rows = inventoryItems.map((item, idx) => {
      const med = item.medicine_id || {};
      const expDate = item.expiry_date ? new Date(item.expiry_date).toISOString().slice(0, 10) : "N/A";
      const available = Math.max(0, (item.stock_quantity || 0) - (item.reserved_quantity || 0));

      let status = "IN STOCK";
      if (item.expiry_date && new Date(item.expiry_date) < new Date()) {
        status = "EXPIRED";
      } else if (available <= 0) {
        status = "OUT OF STOCK";
      } else if (available <= (item.reorder_level || 20)) {
        status = "LOW STOCK";
      }

      return {
        "SL": idx + 1,
        "Brand Name": med.brand_name || "N/A",
        "Generic Name": med.generic_name || "N/A",
        "Category": med.category || "General",
        "Manufacturer": med.manufacturer || "N/A",
        "Strength": med.strength || "N/A",
        "Dosage Form": med.dosage_form || "Tablet",
        "Total Quantity": item.stock_quantity || 0,
        "Available Quantity": available,
        "Unit Price (BDT)": item.unit_price || 0,
        "Batch Number": item.batch_number || "N/A",
        "Expiry Date": expDate,
        "Reorder Level": item.reorder_level || 20,
        "Prescription Required": med.requires_prescription ? "Yes" : "No",
        "Stock Status": status,
        "Last Updated": item.updatedAt ? new Date(item.updatedAt).toISOString().slice(0, 10) : "N/A"
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);

    // Auto-fit column widths
    const colWidths = [
      { wch: 5 },  // SL
      { wch: 22 }, // Brand
      { wch: 24 }, // Generic
      { wch: 20 }, // Category
      { wch: 24 }, // Manufacturer
      { wch: 12 }, // Strength
      { wch: 12 }, // Dosage Form
      { wch: 14 }, // Total Qty
      { wch: 16 }, // Avail Qty
      { wch: 16 }, // Price
      { wch: 14 }, // Batch
      { wch: 14 }, // Expiry
      { wch: 14 }, // Reorder
      { wch: 18 }, // Rx
      { wch: 14 }, // Status
      { wch: 14 }  // Updated
    ];
    worksheet["!cols"] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Inventory");

    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
    return excelBuffer;
  }

  /**
   * Build a downloadable .xlsx template with example rows matching Niramoy Medicine Corner columns.
   */
  buildInventoryTemplateWorkbook() {
    const templateRows = [
      {
        "Medicine Name": "Napa 500mg",
        "Generic Name": "Paracetamol",
        "Manufacturer": "Beximco Pharmaceuticals Ltd.",
        "Category": "Analgesic & Antipyretic",
        "Dosage Form": "Tablet",
        "Strength": "500mg",
        "Batch": "NP101",
        "Quantity": 200,
        "Purchase Date": "2026-01-05",
        "MFG Date": "2026-01-01",
        "EXP Date": "2028-01-01",
        "Purchase Price": 0.9,
        "Selling Price": 1.2,
        "Supplier Name": "Beximco Depot Rajshahi",
        "Supplier Contact": "01700000001",
        "Notes": "Standard 500mg strip"
      },
      {
        "Medicine Name": "Seclo 20mg",
        "Generic Name": "Omeprazole",
        "Manufacturer": "Square Pharmaceuticals PLC",
        "Category": "Gastrointestinal",
        "Dosage Form": "Capsule",
        "Strength": "20mg",
        "Batch": "SC201",
        "Quantity": 150,
        "Purchase Date": "2026-03-05",
        "MFG Date": "2026-03-01",
        "EXP Date": "2028-03-01",
        "Purchase Price": 4.2,
        "Selling Price": 6.0,
        "Supplier Name": "Square Distribution",
        "Supplier Contact": "01700000002",
        "Notes": ""
      },
      {
        "Medicine Name": "Histacin",
        "Generic Name": "Chlorpheniramine Maleate",
        "Manufacturer": "Jayson Pharmaceuticals Ltd.",
        "Category": "Antihistamine",
        "Dosage Form": "Tablet",
        "Strength": "4mg",
        "Batch": "HT301",
        "Quantity": 100,
        "Purchase Date": "2026-02-05",
        "MFG Date": "2026-02-01",
        "EXP Date": "2027-12-01",
        "Purchase Price": 0.4,
        "Selling Price": 0.6,
        "Supplier Name": "Rajshahi Medical Supply",
        "Supplier Contact": "01700000003",
        "Notes": ""
      }
    ];

    const worksheet = XLSX.utils.json_to_sheet(templateRows);
    worksheet["!cols"] = [
      { wch: 20 }, { wch: 22 }, { wch: 28 }, { wch: 22 }, { wch: 13 }, { wch: 10 },
      { wch: 12 }, { wch: 10 }, { wch: 14 }, { wch: 13 }, { wch: 13 }, { wch: 14 },
      { wch: 13 }, { wch: 24 }, { wch: 16 }, { wch: 22 }
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Medicine_Template");
    return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
  }

  /**
   * Extract existing (medicineNameLower::batchLower) keys for duplicate batch detection.
   */
  async _loadExistingBatchMap(pharmacyId) {
    const map = new Map();
    if (!pharmacyId) return map;
    const docs = await PharmacyInventory.find({
      pharmacy_id: pharmacyId,
      is_active: true
    })
      .populate("medicine_id", "brand_name")
      .select("medicine_id batch_number stock_quantity expiry_date")
      .lean();

    for (const d of docs) {
      const name = (d.medicine_id?.brand_name || "").trim().toLowerCase();
      const batch = (d.batch_number || "").trim().toLowerCase();
      if (name && batch) {
        map.set(`${name}::${batch}`, {
          inventoryId: d._id,
          currentQuantity: d.stock_quantity || 0,
          expiryDate: d.expiry_date
        });
      }
    }
    return map;
  }

  /**
   * Validate a single normalized batch import row.
   */
  _validateBatchRow(normRow, rowNumber, seenInFile, existingBatchMap) {
    const errors = [];

    const medicineName = String(normRow.medicineName || "").trim();
    const genericName = String(normRow.genericName || "").trim();
    const manufacturer = String(normRow.manufacturer || "").trim();
    const category = normalizeCategory(normRow.category);
    const dosageForm = normalizeDosageForm(normRow.dosageForm);
    const strength = String(normRow.strength || "").trim();
    const batchNumber = String(normRow.batchNumber || "").trim();
    const supplierName = String(normRow.supplierName || "").trim();
    const supplierContact = String(normRow.supplierContact || "").trim();
    const notes = String(normRow.notes || "").trim();

    if (!medicineName) errors.push("Medicine Name is required.");
    if (!batchNumber) errors.push("Batch Number is required.");

    const qty = Number(normRow.quantity);
    if (normRow.quantity === "" || normRow.quantity === null || normRow.quantity === undefined || !Number.isFinite(qty) || qty <= 0) {
      errors.push("Quantity must be a positive number.");
    }

    const sellingPrice =
      normRow.sellingPrice === "" || normRow.sellingPrice === null || normRow.sellingPrice === undefined
        ? 0
        : Number(normRow.sellingPrice);
    if (!Number.isFinite(sellingPrice) || sellingPrice < 0) {
      errors.push("Selling Price must be a non-negative number.");
    }

    const purchasePrice =
      normRow.purchasePrice === "" || normRow.purchasePrice === null || normRow.purchasePrice === undefined
        ? 0
        : Number(normRow.purchasePrice);
    if (!Number.isFinite(purchasePrice) || purchasePrice < 0) {
      errors.push("Purchase Price must be a non-negative number.");
    }

    const mfgDate = normRow.manufacturingDate
      ? parseFlexibleMedicineDate(normRow.manufacturingDate, { asEndOfMonth: false })
      : null;
    if (normRow.manufacturingDate && !mfgDate) {
      errors.push(`Invalid Manufacturing Date '${normRow.manufacturingDate}'.`);
    }

    const expDate = normRow.expiryDate
      ? parseFlexibleMedicineDate(normRow.expiryDate, { asEndOfMonth: true })
      : null;
    if (!normRow.expiryDate) {
      errors.push("Expiry Date is required.");
    } else if (!expDate) {
      errors.push(`Invalid Expiry Date '${normRow.expiryDate}'.`);
    }

    const purchaseDate = normRow.purchaseDate
      ? parseFlexibleMedicineDate(normRow.purchaseDate, { asEndOfMonth: false })
      : null;
    if (normRow.purchaseDate && !purchaseDate) {
      errors.push(`Invalid Purchase Date '${normRow.purchaseDate}'.`);
    }

    if (mfgDate && expDate && toDhakaCalendarDate(expDate) < toDhakaCalendarDate(mfgDate)) {
      errors.push("Expiry Date cannot be earlier than Manufacturing Date.");
    }

    const key = medicineName && batchNumber ? `${medicineName.toLowerCase()}::${batchNumber.toLowerCase()}` : "";
    let duplicateInFile = false;
    if (key) {
      if (seenInFile.has(key)) {
        duplicateInFile = true;
        errors.push(`Duplicate batch '${batchNumber}' for '${medicineName}' within this file.`);
      } else {
        seenInFile.add(key);
      }
    }

    const existingBatch = key ? existingBatchMap.get(key) || null : null;

    return {
      rowNumber,
      medicineName,
      genericName: genericName || medicineName,
      manufacturer,
      category,
      dosageForm,
      strength,
      batchNumber,
      quantity: Number.isFinite(qty) && qty > 0 ? Math.round(qty) : normRow.quantity,
      manufacturingDate: mfgDate ? mfgDate.toISOString().slice(0, 10) : (normRow.manufacturingDate ? String(normRow.manufacturingDate) : ""),
      expiryDate: expDate ? expDate.toISOString().slice(0, 10) : (normRow.expiryDate ? String(normRow.expiryDate) : ""),
      purchaseDate: purchaseDate ? purchaseDate.toISOString().slice(0, 10) : (normRow.purchaseDate ? String(normRow.purchaseDate) : ""),
      purchasePrice: Number.isFinite(purchasePrice) ? purchasePrice : 0,
      sellingPrice: Number.isFinite(sellingPrice) ? sellingPrice : 0,
      supplierName,
      supplierContact,
      notes,
      valid: errors.length === 0,
      errors,
      duplicateInFile,
      duplicateInDb: Boolean(existingBatch),
      existingBatch
    };
  }

  /**
   * Parse and validate .xlsx, .xls, or .csv inventory files with flexible header mapping.
   */
  async parseBatchImportFile(buffer, originalname = "inventory.xlsx", pharmacyId = null) {
    if (!/\.(csv|xlsx|xls)$/i.test(originalname) || !buffer || buffer.length > 10 * 1024 * 1024) {
      const err = new Error("Please upload a valid .xlsx, .xls, or .csv file up to 10 MB.");
      err.statusCode = 422;
      throw err;
    }

    const workbook = XLSX.read(buffer, {
      type: "buffer",
      cellDates: true,
      sheetRows: 2002,
      cellHTML: false,
      cellFormula: false,
      bookVBA: false
    });
    const firstSheet = workbook.SheetNames[0];
    if (!firstSheet) {
      const err = new Error("Uploaded spreadsheet contains no worksheets.");
      err.statusCode = 422;
      throw err;
    }

    const worksheet = workbook.Sheets[firstSheet];
    const rawRows = XLSX.utils.sheet_to_json(worksheet, { defval: "" });
    if (!rawRows || rawRows.length === 0) {
      const err = new Error("Spreadsheet is empty. Please add at least one medicine row.");
      err.statusCode = 422;
      throw err;
    }
    if (rawRows.length > 2000) {
      const err = new Error("Spreadsheet exceeds the 2,000-row upload limit.");
      err.statusCode = 422;
      throw err;
    }

    const existingBatchMap = await this._loadExistingBatchMap(pharmacyId);
    const seenInFile = new Set();
    const rows = [];

    const readCell = (row, aliases) => {
      for (const k of Object.keys(row)) {
        const cleanK = k.toLowerCase().replace(/[^a-z0-9]/g, "");
        for (const alias of aliases) {
          if (cleanK === alias.toLowerCase().replace(/[^a-z0-9]/g, "")) {
            const val = row[k];
            if (val instanceof Date && !Number.isNaN(val.getTime())) {
              return val.toISOString().slice(0, 10);
            }
            return String(val ?? "").trim();
          }
        }
      }
      return "";
    };

    rawRows.forEach((raw, idx) => {
      const normalized = {
        medicineName: readCell(raw, ["Medicine Name", "Brand Name", "Medicine", "Brand", "Name", "Product Name"]),
        genericName: readCell(raw, ["Generic Name", "Generic", "Molecule", "Composition"]),
        manufacturer: readCell(raw, ["Manufacturer", "Company", "Pharma", "Brand Manufacturer"]),
        category: readCell(raw, ["Category", "Therapeutic Class", "Type"]),
        dosageForm: readCell(raw, ["Dosage Form", "Form"]),
        strength: readCell(raw, ["Strength", "Dose"]),
        batchNumber: readCell(raw, ["Batch", "Batch Number", "Batch No", "Lot", "Lot Number"]),
        quantity: readCell(raw, ["Quantity", "Qty", "Pieces", "Stock", "Stock Quantity", "Units"]),
        manufacturingDate: readCell(raw, ["MFG Date", "Manufacturing Date", "Mfg", "Manufactured"]),
        expiryDate: readCell(raw, ["EXP Date", "Expiry Date", "Expiry", "Exp", "Expiration Date"]),
        purchaseDate: readCell(raw, ["Purchase Date", "Purchased Date", "Received Date", "Date"]),
        purchasePrice: readCell(raw, ["Purchase Price", "Buy Price", "Cost Price", "Cost"]),
        sellingPrice: readCell(raw, ["Selling Price", "MRP", "Unit Price", "Price", "Rate"]),
        supplierName: readCell(raw, ["Supplier Name", "Supplier", "Vendor"]),
        supplierContact: readCell(raw, ["Supplier Contact", "Supplier Phone", "Vendor Phone", "Contact"]),
        notes: readCell(raw, ["Notes", "Note", "Remarks"])
      };
      rows.push(this._validateBatchRow(normalized, idx + 2, seenInFile, existingBatchMap));
    });

    const validRows = rows.filter((r) => r.valid);
    const invalidRows = rows.filter((r) => !r.valid);
    const duplicateBatches = rows.filter((r) => r.duplicateInDb || r.duplicateInFile);

    return {
      fileName: originalname,
      totalRows: rows.length,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      duplicateCount: duplicateBatches.length,
      rows,
      validRows,
      invalidRows
    };
  }

  /**
   * Re-validate owner-edited rows submitted from the preview/correction UI.
   */
  async revalidateBatchRows(editedRows = [], pharmacyId = null) {
    const existingBatchMap = await this._loadExistingBatchMap(pharmacyId);
    const seenInFile = new Set();
    const rows = editedRows.map((row, idx) =>
      this._validateBatchRow(row, row.rowNumber || idx + 2, seenInFile, existingBatchMap)
    );
    return {
      totalRows: rows.length,
      validCount: rows.filter((r) => r.valid).length,
      invalidCount: rows.filter((r) => !r.valid).length,
      rows,
      validRows: rows.filter((r) => r.valid),
      invalidRows: rows.filter((r) => !r.valid)
    };
  }
}

module.exports = new PharmacyExcelService();
