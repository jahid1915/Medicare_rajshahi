import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import QRCode from "qrcode";
import {
  QrCode,
  Printer,
  ShieldCheck,
  Copy,
  RefreshCw,
  Download,
  ExternalLink,
  Check,
  AlertTriangle,
  User,
  Phone,
  HeartPulse,
  Clock,
  FileText,
  Lock,
  Eye,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowRight,
  Share2,
  MapPin,
  Zap,
  Camera,
  Upload,
  Stethoscope,
  BadgeCheck,
  Activity,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n";
import DiagnosticReportModal from "./DiagnosticReportModal";
import { BASE_URL } from "../../services/api";
import { portalRequest, downloadPrivate } from "../../services/portalApi";

async function compressCameraPhoto(fileOrBlob) {
  if (fileOrBlob?.type === "application/pdf") return fileOrBlob;
  return new Promise((resolve) => {
    const img = new Image();
    const objUrl = URL.createObjectURL(fileOrBlob);
    img.onload = () => {
      try {
        const maxDim = 1800;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const ratio = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objUrl);
            if (!blob) return resolve(fileOrBlob);
            const name = (fileOrBlob.name || `report-scan-${Date.now()}`).replace(/\.[^.]+$/, "") + ".jpg";
            resolve(new File([blob], name, { type: "image/jpeg" }));
          },
          "image/jpeg",
          0.88
        );
      } catch {
        URL.revokeObjectURL(objUrl);
        resolve(fileOrBlob);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve(fileOrBlob);
    };
    img.src = objUrl;
  });
}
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
  const c = useCopy();
  const { user } = useAuth();
  const shares = useQueryList("/health/shares");
  const logs = useQueryList("/health/access-logs");
  const [pass, setPass] = useState(null),
    [qr, setQr] = useState(""),
    [passportData, setPassportData] = useState(null),
    [emergencyEnabled, setEmergencyEnabled] = useState(true),
    [regenerating, setRegenerating] = useState(false),
    [copied, setCopied] = useState(false),
    [bottomTab, setBottomTab] = useState("scans"), // scans | requests | history
    [networkInfo, setNetworkInfo] = useState(null),
    [qrTargetMode, setQrTargetMode] = useState("network"); // "network" (Phone Wi-Fi) | "localhost"

  // Phone Camera / Photo Report Scanner states
  const mobileCameraInputRef = useRef(null);
  const galleryInputRef = useRef(null);
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [captureFile, setCaptureFile] = useState(null);
  const [capturePreviewUrl, setCapturePreviewUrl] = useState("");
  const [captureTitle, setCaptureTitle] = useState("");
  const [captureKind, setCaptureKind] = useState("lab_report");
  const [captureLab, setCaptureLab] = useState("");
  const [captureNotes, setCaptureNotes] = useState("");
  const [capturing, setCapturing] = useState(false);
  const [captureStatusMsg, setCaptureStatusMsg] = useState("");
  const [captureErrorMsg, setCaptureErrorMsg] = useState("");
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState("");
  const [previewOwnRecord, setPreviewOwnRecord] = useState(null);
  const [previewOwnUrl, setPreviewOwnUrl] = useState(null);

  // Fetch host machine network info for external phone scanning
  useEffect(() => {
    portalRequest("/health/network-info")
      .then((info) => {
        if (info && info.lanIp) setNetworkInfo(info);
      })
      .catch((err) => console.warn("Failed to get network info:", err));
  }, []);

  // Custom QR Pass & Attached Records State
  const [patientRecords, setPatientRecords] = useState([]);
  const [patientPrescriptions, setPatientPrescriptions] = useState([]);
  const [selectedRecordIds, setSelectedRecordIds] = useState([]);
  const [selectedRxIds, setSelectedRxIds] = useState([]);
  const [selectedFields, setSelectedFields] = useState([
    "blood_group",
    "allergies",
    "existing_conditions",
    "current_medications",
    "emergency_contact_name",
    "emergency_contact_phone"
  ]);
  const [customSuccessMsg, setCustomSuccessMsg] = useState("");
  const [generatingCustomPass, setGeneratingCustomPass] = useState(false);

  // Auto-fetch permanent health passport & primary QR on mount
  useEffect(() => {
    let mounted = true;
    portalRequest("/health/passport")
      .then(async (data) => {
        if (!mounted || !data) return;
        setPassportData(data);
        if (data.emergency_access_enabled !== undefined) {
          setEmergencyEnabled(data.emergency_access_enabled);
        }
        const activeShare = data.primaryShare || data.qrCredential;
        if (activeShare && activeShare.token) {
          setPass(activeShare);
          if (Array.isArray(activeShare.recordIds) && activeShare.recordIds.length) {
            setSelectedRecordIds(activeShare.recordIds);
          }
          if (Array.isArray(activeShare.prescriptionIds) && activeShare.prescriptionIds.length) {
            setSelectedRxIds(activeShare.prescriptionIds);
          }
        } else {
          // If no active token, automatically mint one immediately so user NEVER sees empty state
          try {
            const res = await portalRequest("/health/passport/regenerate-qr", { method: "POST" });
            const newShare = res?.data || res;
            if (mounted && newShare && newShare.token) {
              setPass(newShare);
            }
          } catch (e) {
            console.warn("Auto-mint QR error:", e);
          }
        }
      })
      .catch((err) => {
        console.warn("Failed to load health passport:", err);
      });

    // Fetch patient's medical records
    portalRequest("/health/records?limit=50")
      .then((data) => {
        if (!mounted) return;
        const rows = data?.rows || (Array.isArray(data) ? data : []);
        setPatientRecords(rows);
        setSelectedRecordIds(prev => prev.length ? prev : rows.map(r => r.publicId));
      })
      .catch((err) => console.warn("Failed to load health records:", err));

    // Fetch patient's prescriptions
    portalRequest("/portal/patient/prescriptions?limit=20")
      .then((data) => {
        if (!mounted) return;
        const rows = data?.rows || (Array.isArray(data) ? data : []);
        setPatientPrescriptions(rows);
      })
      .catch((err) => console.warn("Failed to load prescriptions:", err));

    return () => {
      mounted = false;
    };
  }, []);

  const handleToggleEmergency = async () => {
    try {
      const next = !emergencyEnabled;
      setEmergencyEnabled(next);
      await portalRequest("/health/passport/emergency-toggle", {
        method: "PATCH",
        body: { enabled: next },
      });
      if (shares?.reload) shares.reload();
    } catch (err) {
      setEmergencyEnabled(!emergencyEnabled);
    }
  };

  const handleToggleRecord = (publicId) => {
    setSelectedRecordIds(prev =>
      prev.includes(publicId) ? prev.filter(id => id !== publicId) : [...prev, publicId]
    );
  };

  const handleTogglePrescription = (id) => {
    setSelectedRxIds(prev =>
      prev.includes(id) ? prev.filter(v => v !== id) : [...prev, id]
    );
  };

  const handleSelectAllRecords = () => {
    setSelectedRecordIds(patientRecords.map(r => r.publicId));
    setSelectedRxIds(patientPrescriptions.map(p => p._id || p.id));
  };

  const handleClearAllRecords = () => {
    setSelectedRecordIds([]);
    setSelectedRxIds([]);
  };

  const handleToggleField = (fieldName) => {
    setSelectedFields(prev =>
      prev.includes(fieldName) ? prev.filter(f => f !== fieldName) : [...prev, fieldName]
    );
  };

  const handleGenerateCustomPassport = async () => {
    try {
      setGeneratingCustomPass(true);
      setCustomSuccessMsg("");
      const res = await portalRequest("/health/passport/regenerate-qr", {
        method: "POST",
        body: {
          recordIds: selectedRecordIds,
          prescriptionIds: selectedRxIds,
          fields: selectedFields,
          label: "Universal Digital Health Passport"
        }
      });
      const newShare = res?.data || res;
      if (newShare && newShare.token) {
        setPass(newShare);
        setPassportData(prev => ({
          ...prev,
          primaryShare: newShare,
          qrCredential: newShare
        }));
      }
      setCustomSuccessMsg(
        c(
          `Universal QR Passport updated! Linked ${selectedRecordIds.length} medical reports & active on your Dashboard.`,
          `ডিজিটাল হেলথ পাসপোর্ট সফলভাবে আপডেট হয়েছে! ${selectedRecordIds.length}টি রিপোর্ট সংযুক্ত এবং ড্যাশবোর্ডে সক্রিয়।`
        )
      );
      if (shares?.reload) shares.reload();
      if (logs?.reload) logs.reload();
    } catch (err) {
      alert(err.message || "Failed to generate health passport");
    } finally {
      setGeneratingCustomPass(false);
    }
  };

  const handleRegenerateQR = async () => {
    if (
      !window.confirm(
        c(
          "Regenerate your QR credential? Previous printed QR will be safely revoked, but all your medical records remain safe.",
          "নতুন কিউআর তৈরি করবেন? আগের প্রিন্ট করা কিউআর বাতিল হবে, তবে আপনার সব মেডিকেল রেকর্ড নিরাপদ থাকবে।",
        ),
      )
    )
      return;
    try {
      setRegenerating(true);
      const res = await portalRequest("/health/passport/regenerate-qr", {
        method: "POST",
        body: {
          recordIds: selectedRecordIds,
          prescriptionIds: selectedRxIds,
          fields: selectedFields,
        }
      });
      const newShare = res?.data || res;
      if (newShare && newShare.token) {
        setPass(newShare);
        setPassportData(prev => ({
          ...prev,
          primaryShare: newShare,
          qrCredential: newShare
        }));
      }
      if (shares?.reload) shares.reload();
      if (logs?.reload) logs.reload();
    } catch (err) {
      alert(err.message || "Failed to regenerate QR");
    } finally {
      setRegenerating(false);
    }
  };

  const closeLiveCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
    setCameraError("");
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (capturePreviewUrl) URL.revokeObjectURL(capturePreviewUrl);
      if (previewOwnUrl) URL.revokeObjectURL(previewOwnUrl);
    };
  }, []);

  const handleCameraFilePicked = async (rawFile) => {
    if (!rawFile) return;
    setCaptureErrorMsg("");
    setCaptureStatusMsg("");
    const compressed = await compressCameraPhoto(rawFile);
    setCaptureFile(compressed);
    if (capturePreviewUrl) URL.revokeObjectURL(capturePreviewUrl);
    if (compressed.type.startsWith("image/")) {
      setCapturePreviewUrl(URL.createObjectURL(compressed));
    } else {
      setCapturePreviewUrl("");
    }
    if (!captureTitle) {
      const todayLabel = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
      setCaptureTitle(`Scanned Report - ${todayLabel}`);
    }
  };

  const openLiveCamera = async () => {
    setCameraError("");
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      mobileCameraInputRef.current?.click();
      return;
    }
    try {
      setCameraOpen(true);
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
    } catch (err) {
      setCameraError(
        c(
          "Camera permission denied or unavailable. Use 'Phone Camera / Photo' button below to pick from camera.",
          "ক্যামেরা পারমিশন পাওয়া যায়নি। নিচের 'ফোন ক্যামেরা / ছবি' বাটন ব্যবহার করুন।"
        )
      );
    }
  };

  const snapLivePhoto = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      async (blob) => {
        if (blob) {
          const snapped = new File([blob], `camera-report-${Date.now()}.jpg`, { type: "image/jpeg" });
          await handleCameraFilePicked(snapped);
        }
        closeLiveCamera();
      },
      "image/jpeg",
      0.9
    );
  };

  const handleSaveCapturedReport = async () => {
    if (!captureFile) {
      setCaptureErrorMsg(c("Please snap or select a report photo first.", "প্রথমে একটি রিপোর্টের ছবি তুলুন বা নির্বাচন করুন।"));
      return;
    }
    try {
      setCapturing(true);
      setCaptureErrorMsg("");
      setCaptureStatusMsg("");

      const fd = new FormData();
      fd.append("file", captureFile);
      fd.append("title", (captureTitle || `Medical Report (${new Date().toLocaleDateString("en-GB")})`).trim());
      fd.append("kind", captureKind || "lab_report");
      fd.append("hospitalOrLabName", captureLab.trim());
      fd.append("notes", captureNotes.trim());
      fd.append("eventDate", new Date().toISOString());
      fd.append("addToPassport", "true");

      const saved = await portalRequest("/health/records", { method: "POST", body: fd });
      const newPublicId = saved?.publicId;

      if (newPublicId) {
        await portalRequest(`/health/records/${newPublicId}/ocr`, { method: "POST" }).catch(() => null);
      }

      const [freshPassport, freshRecords] = await Promise.all([
        portalRequest("/health/passport").catch(() => null),
        portalRequest("/health/records?limit=50").catch(() => null),
      ]);
      if (freshPassport) {
        setPassportData(freshPassport);
        const activeShare = freshPassport.primaryShare || freshPassport.qrCredential;
        if (activeShare?.token) setPass(activeShare);
      }
      const rows = freshRecords?.rows || [];
      if (rows.length) setPatientRecords(rows);
      if (newPublicId) {
        setSelectedRecordIds((prev) => (prev.includes(newPublicId) ? prev : [newPublicId, ...prev]));
      }
      if (logs?.reload) logs.reload();

      if (capturePreviewUrl) URL.revokeObjectURL(capturePreviewUrl);
      setCaptureFile(null);
      setCapturePreviewUrl("");
      setCaptureTitle("");
      setCaptureLab("");
      setCaptureNotes("");
      setCaptureStatusMsg(
        c(
          "Report photo captured, combined with your health history, and added to your QR Health Passport!",
          "রিপোর্টের ছবি তোলা হয়েছে এবং আপনার পূর্বের হেলথ হিস্ট্রিসহ QR হেলথ পাসপোর্টে যুক্ত হয়েছে!"
        )
      );
    } catch (err) {
      setCaptureErrorMsg(err.message || c("Failed to save report photo", "রিপোর্ট সংরক্ষণ করা যায়নি"));
    } finally {
      setCapturing(false);
    }
  };

  const handlePreviewOwnRecord = async (record) => {
    setPreviewOwnRecord(record);
    if (previewOwnUrl) {
      URL.revokeObjectURL(previewOwnUrl);
      setPreviewOwnUrl(null);
    }
    if (record?.mime?.startsWith("image/")) {
      try {
        const blob = await portalRequest(`/health/records/${record.publicId}/file?inline=1`);
        if (blob instanceof Blob) {
          setPreviewOwnUrl(URL.createObjectURL(blob));
        }
      } catch (_) {}
    }
  };

  const handleDownloadPNG = () => {
    if (!qr) return;
    const a = document.createElement("a");
    a.href = qr;
    a.download = `Niramoy-HealthPass-${passportData?.patient_id || "QR"}.png`;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const isLocalDevHost =
    window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1";

  const getScannableOrigin = () => {
    if (qrTargetMode === "localhost") {
      return window.location.origin;
    }
    if (isLocalDevHost && networkInfo?.lanIp && networkInfo.lanIp !== "localhost") {
      return `http://${networkInfo.lanIp}:${window.location.port || 3000}`;
    }
    return window.location.origin;
  };

  const scannableOrigin = getScannableOrigin();
  const url =
    pass && pass.token
      ? `${scannableOrigin}/health-pass#${pass.token}`
      : "";

  const handleCopyUrl = () => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  useEffect(() => {
    let cancelled = false;
    if (url) {
      QRCode.toDataURL(url, {
        width: 440,
        margin: 2,
        errorCorrectionLevel: "M",
        color: { dark: "#0f2a42", light: "#ffffff" },
      }).then((data) => {
        if (!cancelled) setQr(data);
      });
    } else {
      setQr("");
    }
    return () => {
      cancelled = true;
    };
  }, [url]);

  // Count pending doctor requests
  const pendingRequestsCount =
    logs?.data?.rows?.filter(
      (r) => r.action === "request" && !r.resolvedAt && r.share && !r.share.revokedAt,
    )?.length || 0;

  return (
    <>
      <style>{`
        .hp-hero { background: linear-gradient(135deg, #0d7c6e 0%, #064e46 50%, #0f2a42 100%); border-radius: 24px; padding: 26px 30px; color: #ffffff; margin-bottom: 22px; box-shadow: 0 14px 34px rgba(13, 124, 110, 0.22); }
        .hp-main-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); gap: 24px; margin-bottom: 28px; }
        .hp-card { background: #ffffff; border-radius: 20px; border: 2px solid #e2e8f0; box-shadow: 0 10px 30px rgba(0,0,0,0.04); padding: 26px; display: flex; flex-direction: column; box-sizing: border-box; min-width: 0; }
        .hp-record-row { display: flex; align-items: center; justify-content: space-between; padding: 12px 14px; border-radius: 12px; cursor: pointer; transition: all 0.15s ease; gap: 10px; }
        .hp-record-actions { display: flex; gap: 6px; flex-shrink: 0; }
        .hp-scanner-btns { display: flex; gap: 8px; flex-wrap: wrap; }
        @media (max-width: 640px) {
          .hp-hero { padding: 18px 16px; border-radius: 18px; margin-bottom: 16px; }
          .hp-main-grid { gap: 16px; margin-bottom: 20px; }
          .hp-card { padding: 16px 14px; border-radius: 16px; }
          .hp-scanner-btns > button { flex: 1 1 auto; justify-content: center; }
          .hp-record-row { flex-direction: column; align-items: stretch; }
          .hp-record-actions { justify-content: flex-end; }
        }
      `}</style>
      {/* ═══ Universal Health Identity Hero Banner ═══ */}
      <div className="hp-hero">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            flexWrap: "wrap",
            gap: "18px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: "18px",
                background: "rgba(255, 255, 255, 0.16)",
                backdropFilter: "blur(8px)",
                border: "1.5px solid rgba(255, 255, 255, 0.3)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              <ShieldCheck size={32} color="#5eead4" />
            </div>
            <div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                  marginBottom: "4px",
                }}
              >
                <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 900, color: "#ffffff" }}>
                  {passportData?.name || c("Digital Health Passport", "ডিজিটাল হেলথ পাসপোর্ট")}
                </h1>
                {passportData?.patient_id && (
                  <span
                    style={{
                      background: "rgba(94, 234, 212, 0.22)",
                      color: "#5eead4",
                      border: "1px solid rgba(94, 234, 212, 0.4)",
                      padding: "3px 12px",
                      borderRadius: "999px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                    }}
                  >
                    {passportData.patient_id}
                  </span>
                )}
                {passportData?.blood_group && (
                  <span
                    style={{
                      background: "rgba(239, 68, 68, 0.25)",
                      color: "#fca5a5",
                      border: "1px solid rgba(239, 68, 68, 0.5)",
                      padding: "3px 12px",
                      borderRadius: "999px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                    }}
                  >
                    🩸 {passportData.blood_group}
                  </span>
                )}
                <span
                  style={{
                    background: "rgba(34, 197, 94, 0.22)",
                    color: "#86efac",
                    padding: "3px 10px",
                    borderRadius: "999px",
                    fontSize: "0.72rem",
                    fontWeight: 700,
                  }}
                >
                  ✓ {c("Verified Patient", "যাচাইকৃত রোগী")}
                </span>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "6px 12px", fontSize: "0.85rem", opacity: 0.95, margin: "6px 0 2px 0" }}>
                {(passportData?.address || user?.address) && (
                  <span>
                    <MapPin size={13} color="#5eead4" style={{ verticalAlign: "text-bottom", marginRight: "4px" }} />
                    <strong>{c("Address:", "ঠিকানা:")}</strong> {passportData?.address || user?.address}
                  </span>
                )}
                {(passportData?.phone || user?.phone) && (
                  <span>
                    <Phone size={12} color="#5eead4" style={{ verticalAlign: "text-bottom", marginRight: "4px" }} />
                    <strong>{c("Phone:", "ফোন:")}</strong> {passportData?.phone || user?.phone}
                  </span>
                )}
              </div>
              <p style={{ margin: "4px 0 0 0", fontSize: "0.82rem", opacity: 0.8, fontWeight: 500 }}>
                {c(
                  "Universal Patient Identity · Zero-Knowledge Cryptographic Access · Rajshahi Healthcare Network",
                  "স্থায়ী রোগী পরিচয় · এনক্রিপ্টেড কিউআর অ্যাক্সেস · রাজশাহী স্বাস্থ্যসেবা নেটওয়ার্ক",
                )}
              </p>
            </div>
          </div>

          {/* Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              onClick={handleToggleEmergency}
              type="button"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 18px",
                borderRadius: "12px",
                fontSize: "0.82rem",
                fontWeight: 800,
                cursor: "pointer",
                background: emergencyEnabled ? "rgba(34, 197, 94, 0.2)" : "rgba(239, 68, 68, 0.2)",
                color: emergencyEnabled ? "#86efac" : "#fca5a5",
                border: `1.5px solid ${emergencyEnabled ? "rgba(34, 197, 94, 0.45)" : "rgba(239, 68, 68, 0.45)"}`,
                backdropFilter: "blur(6px)",
                transition: "all 0.2s ease",
              }}
            >
              <span>{emergencyEnabled ? "✓" : "✕"}</span>
              <span>
                {emergencyEnabled
                  ? c("Mode C: Emergency Responders Active", "মোড সি: জরুরি সেবা চালু")
                  : c("Mode C: Emergency Responders Off", "মোড সি: জরুরি সেবা বন্ধ")}
              </span>
            </button>

            <button
              onClick={handleRegenerateQR}
              disabled={regenerating}
              type="button"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 18px",
                borderRadius: "12px",
                fontSize: "0.82rem",
                fontWeight: 800,
                cursor: "pointer",
                background: "rgba(255, 255, 255, 0.15)",
                color: "#ffffff",
                border: "1.5px solid rgba(255, 255, 255, 0.3)",
                backdropFilter: "blur(6px)",
                transition: "all 0.2s ease",
              }}
            >
              <RefreshCw size={14} className={regenerating ? "animate-spin" : ""} />
              <span>{regenerating ? c("Rotating...", "ঘোরানো হচ্ছে...") : c("Rotate QR", "নতুন কিউআর")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* ═══ PHONE CAMERA REPORT SCANNER & HEALTH HISTORY MERGER ═══ */}
      <div
        style={{
          background: "#ffffff",
          borderRadius: "20px",
          border: "2px solid #99f6e4",
          boxShadow: "0 10px 28px rgba(13, 124, 110, 0.08)",
          padding: "22px 24px",
          marginBottom: "24px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: "12px", marginBottom: "16px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: 42, height: 42, borderRadius: "12px", background: "linear-gradient(135deg, #0d7c6e, #0f766e)", display: "grid", placeItems: "center", color: "#ffffff", flexShrink: 0 }}>
              <Camera size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: "1.08rem", fontWeight: 800, color: "#0f172a" }}>
                {c("Scan Paper Report with Camera & Add to Health Passport", "ফোনের ক্যামেরায় রিপোর্টের ছবি তুলে হেলথ পাসপোর্টে যুক্ত করুন")}
              </h3>
              <p style={{ margin: "2px 0 0", fontSize: "0.78rem", color: "#64748b" }}>
                {c(
                  "Snap a photo of any lab report or prescription — automatically merges with your existing health history & QR Passport.",
                  "যেকোনো ল্যাব রিপোর্ট বা প্রেসক্রিপশনের ছবি তুলুন — স্বয়ংক্রিয়ভাবে আপনার হেলথ হিস্ট্রি ও QR পাসপোর্টে যুক্ত হবে।"
                )}
              </p>
            </div>
          </div>

          <div className="hp-scanner-btns">
            <input
              ref={mobileCameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files?.[0]) handleCameraFilePicked(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*,application/pdf"
              style={{ display: "none" }}
              onChange={(e) => {
                if (e.target.files?.[0]) handleCameraFilePicked(e.target.files[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={() => mobileCameraInputRef.current?.click()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 16px",
                borderRadius: "12px",
                border: "none",
                background: "linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)",
                color: "#ffffff",
                fontSize: "0.84rem",
                fontWeight: 800,
                cursor: "pointer",
                boxShadow: "0 4px 12px rgba(13, 124, 110, 0.25)",
              }}
            >
              <Camera size={16} />
              <span>{c("Open Phone Camera", "ফোন ক্যামেরা খুলুন")}</span>
            </button>
            <button
              type="button"
              onClick={openLiveCamera}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 14px",
                borderRadius: "12px",
                border: "1.5px solid #0d7c6e",
                background: "#f0fdfa",
                color: "#0d7c6e",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Activity size={15} />
              <span>{c("Live Webcam", "লাইভ ক্যামেরা")}</span>
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "7px",
                padding: "10px 14px",
                borderRadius: "12px",
                border: "1.5px solid #cbd5e1",
                background: "#f8fafc",
                color: "#334155",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: "pointer",
              }}
            >
              <Upload size={15} />
              <span>{c("Upload Image / PDF", "ছবি / পিডিএফ")}</span>
            </button>
          </div>
        </div>

        {cameraOpen && (
          <div style={{ background: "#0f172a", borderRadius: "14px", padding: "14px", marginBottom: "14px", textAlign: "center", color: "#ffffff" }}>
            {cameraError ? (
              <p style={{ margin: "8px 0", color: "#fca5a5", fontSize: "0.85rem" }}>{cameraError}</p>
            ) : (
              <video ref={videoRef} autoPlay playsInline muted style={{ width: "100%", maxHeight: "340px", borderRadius: "10px", objectFit: "contain", background: "#000000" }} />
            )}
            <div style={{ display: "flex", justifyContent: "center", gap: "10px", marginTop: "12px" }}>
              {!cameraError && (
                <button
                  type="button"
                  onClick={snapLivePhoto}
                  style={{ background: "#14b8a6", color: "#042f2e", border: "none", padding: "9px 20px", borderRadius: "10px", fontWeight: 800, cursor: "pointer", display: "inline-flex", alignItems: "center", gap: "6px" }}
                >
                  <Camera size={16} />
                  <span>{c("Snap Report Photo", "ছবি তুলুন")}</span>
                </button>
              )}
              <button
                type="button"
                onClick={closeLiveCamera}
                style={{ background: "rgba(255,255,255,0.16)", color: "#ffffff", border: "1px solid rgba(255,255,255,0.3)", padding: "9px 16px", borderRadius: "10px", fontWeight: 700, cursor: "pointer" }}
              >
                {c("Cancel", "বাতিল")}
              </button>
            </div>
          </div>
        )}

        {captureFile && (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "16px", background: "#f8fafc", padding: "16px", borderRadius: "14px", border: "1.5px solid #cbd5e1", marginTop: "8px" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", background: "#ffffff", borderRadius: "10px", padding: "10px", border: "1px solid #e2e8f0" }}>
              {capturePreviewUrl ? (
                <img src={capturePreviewUrl} alt="Captured report preview" style={{ maxWidth: "100%", maxHeight: "220px", objectFit: "contain", borderRadius: "8px" }} />
              ) : (
                <div style={{ padding: "30px 10px", textAlign: "center", color: "#475569" }}>
                  <FileText size={36} color="#0d7c6e" style={{ margin: "0 auto 6px" }} />
                  <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>{captureFile.name}</div>
                </div>
              )}
              <span style={{ marginTop: "8px", fontSize: "0.72rem", color: "#64748b" }}>
                {captureFile.name} ({Math.max(1, Math.round(captureFile.size / 1024))} KB)
              </span>
            </div>

            <div style={{ display: "grid", gap: "10px" }}>
              <div>
                <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                  {c("Report Title *", "রিপোর্টের শিরোনাম *")}
                </label>
                <input
                  type="text"
                  value={captureTitle}
                  onChange={(e) => setCaptureTitle(e.target.value)}
                  placeholder={c("e.g., Serum Creatinine Report - Nov 2026", "যেমন: রক্তের সিবিসি রিপোর্ট")}
                  style={{ width: "100%", padding: "9px 12px", borderRadius: "9px", border: "1px solid #cbd5e1", fontSize: "0.84rem", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                    {c("Category", "ধরন")}
                  </label>
                  <select
                    value={captureKind}
                    onChange={(e) => setCaptureKind(e.target.value)}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: "9px", border: "1px solid #cbd5e1", fontSize: "0.82rem", background: "#ffffff" }}
                  >
                    <option value="lab_report">{c("Diagnostic Lab Report", "ল্যাব রিপোর্ট")}</option>
                    <option value="cbc">{c("CBC / Blood Test", "রক্ত পরীক্ষা (CBC)")}</option>
                    <option value="prescription">{c("Doctor Prescription", "প্রেসক্রিপশন")}</option>
                    <option value="ecg">{c("ECG / Echo", "ইসিজি / ইকো")}</option>
                    <option value="xray">{c("X-Ray / Ultrasound", "এক্স-রে / আল্ট্রাসাউন্ড")}</option>
                    <option value="discharge_summary">{c("Discharge Summary", "ডিসচার্জ সামারি")}</option>
                    <option value="document">{c("Other Medical Document", "অন্যান্য ডকুমেন্ট")}</option>
                  </select>
                </div>
                <div>
                  <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                    {c("Hospital / Lab Name", "হাসপাতাল / ল্যাব")}
                  </label>
                  <input
                    type="text"
                    value={captureLab}
                    onChange={(e) => setCaptureLab(e.target.value)}
                    placeholder={c("e.g., Popular Diagnostic / RMCH", "যেমন: পপুলার ডায়াগনস্টিক")}
                    style={{ width: "100%", padding: "9px 10px", borderRadius: "9px", border: "1px solid #cbd5e1", fontSize: "0.82rem", boxSizing: "border-box" }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: "block", fontSize: "0.75rem", fontWeight: 700, color: "#334155", marginBottom: "4px" }}>
                  {c("Clinical Notes (Optional)", "সংক্ষিপ্ত নোট (ঐচ্ছিক)")}
                </label>
                <input
                  type="text"
                  value={captureNotes}
                  onChange={(e) => setCaptureNotes(e.target.value)}
                  placeholder={c("Doctor advice, symptoms, or test findings", "উপসর্গ বা পরীক্ষার মূল তথ্য")}
                  style={{ width: "100%", padding: "9px 12px", borderRadius: "9px", border: "1px solid #cbd5e1", fontSize: "0.82rem", boxSizing: "border-box" }}
                />
              </div>

              <div style={{ display: "flex", gap: "10px", alignItems: "center", flexWrap: "wrap" }}>
                <button
                  type="button"
                  onClick={handleSaveCapturedReport}
                  disabled={capturing}
                  style={{
                    flex: 1,
                    minWidth: "200px",
                    padding: "11px 16px",
                    borderRadius: "10px",
                    border: "none",
                    background: "linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)",
                    color: "#ffffff",
                    fontSize: "0.86rem",
                    fontWeight: 800,
                    cursor: capturing ? "wait" : "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                  }}
                >
                  <Zap size={16} color="#5eead4" />
                  <span>{capturing ? c("Saving & Linking to QR...", "সেভ ও QR-এ যুক্ত হচ্ছে...") : c("Save to Health Passport & Update QR", "হেলথ পাসপোর্ট ও QR-এ যুক্ত করুন")}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (capturePreviewUrl) URL.revokeObjectURL(capturePreviewUrl);
                    setCaptureFile(null);
                    setCapturePreviewUrl("");
                  }}
                  style={{ padding: "10px 14px", borderRadius: "10px", border: "1px solid #cbd5e1", background: "#ffffff", color: "#475569", fontSize: "0.82rem", fontWeight: 700, cursor: "pointer" }}
                >
                  {c("Discard", "বাতিল")}
                </button>
              </div>
            </div>
          </div>
        )}

        {captureErrorMsg && (
          <div style={{ marginTop: "10px", background: "#fef2f2", border: "1px solid #fca5a5", color: "#991b1b", padding: "10px 14px", borderRadius: "10px", fontSize: "0.82rem", fontWeight: 700 }}>
            {captureErrorMsg}
          </div>
        )}
        {captureStatusMsg && (
          <div style={{ marginTop: "10px", background: "#ecfdf5", border: "1px solid #6ee7b7", color: "#065f46", padding: "10px 14px", borderRadius: "10px", fontSize: "0.84rem", fontWeight: 700, display: "flex", alignItems: "center", gap: "8px" }}>
            <CheckCircle2 size={17} color="#059669" />
            <span>{captureStatusMsg}</span>
          </div>
        )}
      </div>

      {/* ═══ UNIFIED 2-COLUMN HEALTH PASSPORT WORKSPACE ═══ */}
      <div className="hp-main-grid">
        
        {/* ═══ COLUMN 1: LIVE HEALTH PASSPORT QR CARD ═══ */}
        <div
          className="hp-card"
          style={{
            alignItems: "center",
            textAlign: "center",
            position: "relative",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "16px", alignSelf: "flex-start" }}>
            <div
              style={{
                width: 34,
                height: 34,
                borderRadius: "10px",
                background: "#e6f5f3",
                display: "grid",
                placeItems: "center",
              }}
            >
              <ShieldCheck size={20} color="#0d7c6e" />
            </div>
            <div style={{ textAlign: "left" }}>
              <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "#0f172a" }}>
                {c("Universal Health Passport", "সার্বজনীন ডিজিটাল হেলথ পাসপোর্ট")}
              </h3>
              <span style={{ fontSize: "0.76rem", color: "#64748b" }}>
                {c("Official QR Credential for Consultations & Emergencies", "চিকিৎসক ও হাসপাতালের জন্য স্থায়ী ডিজিটাল পাস")}
              </span>
            </div>
          </div>

          {/* QR Destination / Network Mode Switcher (Local Dev Only) */}
          {isLocalDevHost && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "6px",
              background: "#f1f5f9",
              padding: "4px",
              borderRadius: "12px",
              width: "100%",
              marginBottom: "14px",
              boxSizing: "border-box",
              flexWrap: "wrap"
            }}
          >
            <button
              type="button"
              onClick={() => setQrTargetMode("network")}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "9px",
                fontSize: "0.78rem",
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
                background: qrTargetMode === "network" ? "#0d7c6e" : "transparent",
                color: qrTargetMode === "network" ? "#ffffff" : "#64748b",
                boxShadow: qrTargetMode === "network" ? "0 2px 8px rgba(13, 124, 110, 0.25)" : "none",
                transition: "all 0.15s ease",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
              }}
            >
              <span>📱 {c("Phone Scan (Wi-Fi)", "মোবাইল স্ক্যান (Wi-Fi)")}</span>
              {networkInfo?.lanIp && networkInfo.lanIp !== "localhost" && (
                <span style={{ opacity: 0.85, fontSize: "0.72rem" }}>({networkInfo.lanIp})</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setQrTargetMode("localhost")}
              style={{
                flex: 1,
                padding: "8px 12px",
                borderRadius: "9px",
                fontSize: "0.78rem",
                fontWeight: 700,
                border: "none",
                cursor: "pointer",
                background: qrTargetMode === "localhost" ? "#0d7c6e" : "transparent",
                color: qrTargetMode === "localhost" ? "#ffffff" : "#64748b",
                boxShadow: qrTargetMode === "localhost" ? "0 2px 8px rgba(13, 124, 110, 0.25)" : "none",
                transition: "all 0.15s ease",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "5px",
              }}
            >
              <span>💻 {c("This PC (Localhost)", "এই পিসি (Localhost)")}</span>
            </button>
          </div>
          )}

          {/* QR Box */}
          <div
            style={{
              background: "#f8fafc",
              border: "2px dashed #cbd5e1",
              borderRadius: "18px",
              padding: "20px",
              marginBottom: "16px",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "center",
              width: "100%",
              boxSizing: "border-box"
            }}
          >
            {qr ? (
              <>
                <img
                  src={qr}
                  alt={c("Patient Universal Health QR", "রোগীর স্বাস্থ্য কিউআর")}
                  style={{
                    width: "230px",
                    height: "230px",
                    borderRadius: "14px",
                    boxShadow: "0 6px 20px rgba(0,0,0,0.08)",
                    background: "#ffffff",
                    padding: "8px",
                    boxSizing: "border-box"
                  }}
                />
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "12px", flexWrap: "wrap", justifyContent: "center" }}>
                  <span
                    style={{
                      fontSize: "0.74rem",
                      fontWeight: 800,
                      color: "#059669",
                      background: "#ecfdf5",
                      border: "1px solid #a7f3d0",
                      padding: "3px 10px",
                      borderRadius: "999px",
                    }}
                  >
                    ● {c("Active Universal Passport", "সক্রিয় হেলথ পাসপোর্ট")}
                  </span>
                  <span
                    style={{
                      fontSize: "0.74rem",
                      fontWeight: 800,
                      color: "#0284c7",
                      background: "#f0f9ff",
                      border: "1px solid #bae6fd",
                      padding: "3px 10px",
                      borderRadius: "999px",
                    }}
                  >
                    ✓ {selectedRecordIds.length} {c("Reports Attached", "টি রিপোর্ট সংযুক্ত")}
                  </span>
                </div>
              </>
            ) : (
              <div style={{ textAlign: "center", padding: "40px 10px" }}>
                <QrCode size={48} color="#94a3b8" style={{ margin: "0 auto 12px" }} />
                <p style={{ margin: 0, fontSize: "0.85rem", color: "#64748b" }}>
                  {c("Generating secure QR passport...", "নিরাপদ কিউআর তৈরি হচ্ছে...")}
                </p>
              </div>
            )}
          </div>

          {/* Wi-Fi / Phone Scan Guidance */}
          {isLocalDevHost ? (
          <div
            style={{
              background: qrTargetMode === "network" ? "#f0fdf4" : "#f8fafc",
              border: `1px solid ${qrTargetMode === "network" ? "#bbf7d0" : "#e2e8f0"}`,
              borderRadius: "10px",
              padding: "8px 12px",
              fontSize: "0.76rem",
              color: qrTargetMode === "network" ? "#166534" : "#64748b",
              textAlign: "left",
              width: "100%",
              marginBottom: "14px",
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span style={{ fontSize: "1rem" }}>💡</span>
            <span>
              {c(
                "Phone Scan Guide: 1) Connect phone to the same Wi-Fi as your PC (turn off 5G/Mobile Data). 2) In Windows Settings > Network & Internet > Wi-Fi, ensure your connection is set to 'Private network'.",
                "ফোন দিয়ে স্ক্যান করতে: ১) আপনার ফোনটি কম্পিউটারের একই Wi-Fi-এ কানেক্ট করুন (মোবাইল ডেটা/5G বন্ধ রাখুন)। ২) উইন্ডোজ সেটিংসে Wi-Fi প্রোফাইল 'Private network' সিলেক্ট করুন।"
              )}
            </span>
          </div>
          ) : (
          <div
            style={{
              background: "#f0fdfa",
              border: "1px solid #99f6e4",
              borderRadius: "10px",
              padding: "8px 12px",
              fontSize: "0.76rem",
              color: "#0f766e",
              textAlign: "left",
              width: "100%",
              marginBottom: "14px",
              boxSizing: "border-box",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>📱</span>
            <span>
              {c(
                "Scan with any phone camera to open your read-only Niramoy Health Passport dashboard.",
                "যেকোনো ফোনের ক্যামেরা দিয়ে এই QR স্ক্যান করলেই আপনার রিড-অনলি হেলথ পাসপোর্ট ড্যাশবোর্ড ওপেন হবে।"
              )}
            </span>
          </div>
          )}

          {/* Live Share Link with Copy Toast */}
          {url && (
            <div
              style={{
                background: "#f1f5f9",
                borderRadius: "10px",
                padding: "8px 12px",
                width: "100%",
                marginBottom: "16px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "8px",
                boxSizing: "border-box"
              }}
            >
              <span
                style={{
                  fontFamily: "monospace",
                  fontSize: "0.75rem",
                  color: "#475569",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                  textAlign: "left",
                  flex: 1,
                }}
              >
                {url}
              </span>
              <button
                type="button"
                onClick={handleCopyUrl}
                style={{
                  background: copied ? "#059669" : "#0d7c6e",
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "6px",
                  padding: "5px 12px",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  flexShrink: 0,
                  transition: "all 0.2s ease",
                }}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? c("Copied!", "কপি হয়েছে!") : c("Copy", "কপি")}</span>
              </button>
            </div>
          )}

          {/* Action Buttons Toolbar */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px", width: "100%", marginBottom: "14px" }}>
            <button
              type="button"
              onClick={handleDownloadPNG}
              disabled={!qr}
              style={{
                padding: "10px 14px",
                borderRadius: "10px",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: qr ? "pointer" : "not-allowed",
                background: "#f8fafc",
                color: "#0f172a",
                border: "1.5px solid #cbd5e1",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              <Download size={15} color="#0d7c6e" />
              <span>{c("Download PNG", "পিএনজি ডাউনলোড")}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              disabled={!qr}
              style={{
                padding: "10px 14px",
                borderRadius: "10px",
                fontSize: "0.82rem",
                fontWeight: 700,
                cursor: qr ? "pointer" : "not-allowed",
                background: "#f8fafc",
                color: "#0f172a",
                border: "1.5px solid #cbd5e1",
                display: "inline-flex",
                alignItems: "center",
                justifyContent: "center",
                gap: "6px",
              }}
            >
              <Printer size={15} color="#0d7c6e" />
              <span>{c("Print Pass Card", "প্রিন্ট কার্ড")}</span>
            </button>
          </div>

          {/* Medical Snapshot in Left Column */}
          <div style={{ width: "100%", textAlign: "left", background: "#f8fafc", borderRadius: "14px", padding: "14px 16px", border: "1px solid #e2e8f0", boxSizing: "border-box" }}>
            <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "#334155", display: "block", marginBottom: "8px" }}>
              {c("Profile Medical Data Linked to Pass:", "পাসে সংযুক্ত চিকিৎসা তথ্য:")}
            </span>
            <div style={{ display: "grid", gap: "6px", fontSize: "0.80rem" }}>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>{c("Blood Group:", "রক্তের গ্রুপ:")}</span>
                <strong style={{ color: "#dc2626" }}>{passportData?.blood_group || "B+"}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>{c("Allergies:", "অ্যালার্জি:")}</span>
                <strong>{passportData?.allergies?.split(',')[0] || c("No known allergies", "কোনো অ্যালার্জি নেই")}</strong>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>{c("Conditions:", "রোগ:")}</span>
                <span>{passportData?.existing_conditions || "None"}</span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between" }}>
                <span style={{ color: "#64748b" }}>{c("Emergency Contact:", "জরুরি যোগাযোগ:")}</span>
                <span style={{ color: "#0d7c6e", fontWeight: 700 }}>{passportData?.emergency_contact?.phone || passportData?.phone || "01700000000"}</span>
              </div>
            </div>
          </div>
        </div>

        {/* ═══ COLUMN 2: SELECT REPORTS TO INCLUDE IN QR PASSPORT ═══ */}
        <div className="hp-card">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px", flexWrap: "wrap", gap: "10px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: "10px",
                  background: "rgba(13, 124, 110, 0.1)",
                  display: "grid",
                  placeItems: "center",
                }}
              >
                <FileText size={20} color="#0d7c6e" />
              </div>
              <div>
                <h3 style={{ margin: 0, fontSize: "1.1rem", fontWeight: 800, color: "#0f172a" }}>
                  {c("Select Reports to Include in QR Passport", "কিউআর হেলথ পাসে যুক্ত করার রিপোর্টসমূহ")}
                </h3>
                <span style={{ fontSize: "0.76rem", color: "#64748b" }}>
                  {c("Tick the medical records you want linked to this universal pass", "পাসপোর্ট স্ক্যান করলে চিকিৎসকরা যে রিপোর্টগুলো দেখতে পাবেন তা টিক দিন")}
                </span>
              </div>
            </div>

            {/* Quick Actions */}
            <div style={{ display: "flex", gap: "8px" }}>
              <button
                type="button"
                onClick={handleSelectAllRecords}
                style={{
                  padding: "5px 12px",
                  borderRadius: "8px",
                  background: "#f0fdfa",
                  border: "1px solid #99f6e4",
                  color: "#0d7c6e",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                ✓ {c(`Select All (${patientRecords.length})`, `সব নির্বাচন (${patientRecords.length})`)}
              </button>
              <button
                type="button"
                onClick={handleClearAllRecords}
                style={{
                  padding: "5px 12px",
                  borderRadius: "8px",
                  background: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  color: "#64748b",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                {c("Clear All", "মুছে ফেলুন")}
              </button>
            </div>
          </div>

          {/* Document Checklist */}
          <div style={{ display: "flex", flexDirection: "column", gap: "10px", maxHeight: "330px", overflowY: "auto", paddingRight: "4px", marginBottom: "18px" }}>
            {patientRecords.length === 0 ? (
              <div style={{ padding: "24px", textAlign: "center", background: "#f8fafc", borderRadius: "12px", color: "#64748b", fontSize: "0.85rem" }}>
                {c("No uploaded lab reports found. Upload in Health Records vault.", "কোনো ল্যাব রিপোর্ট পাওয়া যায়নি। হেলথ রেকর্ডস ভল্টে আপলোড করুন।")}
              </div>
            ) : (
              patientRecords.map((r) => {
                const isChecked = selectedRecordIds.includes(r.publicId);
                return (
                  <div
                    key={r.publicId}
                    onClick={() => handleToggleRecord(r.publicId)}
                    className="hp-record-row"
                    style={{
                      background: isChecked ? "#f0fdfa" : "#f8fafc",
                      border: `1.5px solid ${isChecked ? "#0d7c6e" : "#e2e8f0"}`,
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: 0 }}>
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        style={{ width: "18px", height: "18px", accentColor: "#0d7c6e", cursor: "pointer" }}
                      />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                          <strong style={{ fontSize: "0.86rem", color: isChecked ? "#0f2a42" : "#334155" }}>
                            {r.title || "Diagnostic Lab Report"}
                          </strong>
                          <span
                            style={{
                              fontSize: "0.68rem",
                              fontWeight: 700,
                              padding: "2px 7px",
                              borderRadius: "999px",
                              background: r.verification === "verified" || r.verification === "Doctor Approved" ? "#dcfce7" : "#e0f2fe",
                              color: r.verification === "verified" || r.verification === "Doctor Approved" ? "#15803d" : "#0369a1",
                            }}
                          >
                            {r.verification || "Lab Verified"}
                          </span>
                        </div>
                        <div style={{ fontSize: "0.74rem", color: "#64748b", marginTop: "2px" }}>
                          {date(r.eventDate || r.createdAt)} • {r.kind || "Clinical Report"}
                        </div>
                      </div>
                    </div>

                      <div className="hp-record-actions">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handlePreviewOwnRecord(r);
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: "#f0fdfa",
                            border: "1px solid #99f6e4",
                            color: "#0d7c6e",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <Eye size={12} />
                          <span>{c("View", "দেখুন")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            downloadPrivate(`/health/records/${r.publicId}/file`, r.fileName || `${(r.title || "report").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`);
                          }}
                          style={{
                            padding: "6px 10px",
                            borderRadius: "8px",
                            background: "#ffffff",
                            border: "1px solid #cbd5e1",
                            color: "#0d7c6e",
                            fontSize: "0.72rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          <Download size={12} />
                          <span>{c("File", "ডাউনলোড")}</span>
                        </button>
                      </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Prescriptions Section (if available) */}
          {patientPrescriptions.length > 0 && (
            <div style={{ marginBottom: "16px" }}>
              <span style={{ fontSize: "0.80rem", fontWeight: 800, color: "#334155", display: "block", marginBottom: "8px" }}>
                {c("Linked Prescriptions:", "সংযুক্ত প্রেসক্রিপশন:")}
              </span>
              <div style={{ display: "grid", gap: "8px", maxHeight: "150px", overflowY: "auto" }}>
                {patientPrescriptions.map((rx) => {
                  const rxId = rx._id || rx.id;
                  const isChecked = selectedRxIds.includes(rxId);
                  return (
                    <div
                      key={rxId}
                      onClick={() => handleTogglePrescription(rxId)}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                        padding: "8px 12px",
                        borderRadius: "10px",
                        background: isChecked ? "#f0fdfa" : "#f8fafc",
                        border: `1.5px solid ${isChecked ? "#0d7c6e" : "#e2e8f0"}`,
                        cursor: "pointer",
                        fontSize: "0.80rem"
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => {}}
                        style={{ accentColor: "#0d7c6e" }}
                      />
                      <span style={{ fontWeight: 700 }}>
                        {rx.doctor_name || rx.doctor?.name || "Consultation Rx"}
                      </span>
                      <span style={{ color: "#64748b", marginLeft: "auto", fontSize: "0.72rem" }}>
                        {date(rx.date || rx.createdAt)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Emergency Profile Data Badges */}
          <div style={{ background: "#f8fafc", borderRadius: "12px", padding: "12px", border: "1px solid #e2e8f0", marginBottom: "18px", boxSizing: "border-box" }}>
            <span style={{ fontSize: "0.78rem", fontWeight: 800, color: "#334155", display: "block", marginBottom: "6px" }}>
              {c("Essential Medical Credentials Included in Pass:", "পাসপোর্টে স্বয়ংক্রিয়ভাবে অন্তর্ভুক্ত জরুরি তথ্য:")}
            </span>
            <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
              {[
                ["blood_group", `Blood Group (${passportData?.blood_group || "B+"})`, `রক্তের গ্রুপ (${passportData?.blood_group || "B+"})`],
                ["allergies", `Allergies (${passportData?.allergies?.split(',')[0] || "None"})`, "অ্যালার্জি"],
                ["existing_conditions", "Chronic Conditions", "দীর্ঘস্থায়ী রোগ"],
                ["emergency_contact_phone", "Emergency Contact", "জরুরি যোগাযোগ"]
              ].map(([fKey, enLabel, bnLabel]) => {
                const isChecked = selectedFields.includes(fKey);
                return (
                  <label
                    key={fKey}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      padding: "5px 10px",
                      borderRadius: "8px",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      background: isChecked ? "rgba(13, 124, 110, 0.12)" : "#ffffff",
                      color: isChecked ? "#0d7c6e" : "#64748b",
                      border: `1px solid ${isChecked ? "#0d7c6e" : "#cbd5e1"}`,
                      cursor: "pointer"
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleToggleField(fKey)}
                      style={{ accentColor: "#0d7c6e" }}
                    />
                    <span>{c(enLabel, bnLabel)}</span>
                  </label>
                );
              })}
            </div>
          </div>

          {/* Success Toast */}
          {customSuccessMsg && (
            <div
              style={{
                background: "#ecfdf5",
                border: "1.5px solid #6ee7b7",
                borderRadius: "12px",
                padding: "12px 14px",
                marginBottom: "16px",
                color: "#065f46",
                fontSize: "0.84rem",
                fontWeight: 700,
                display: "flex",
                alignItems: "center",
                gap: "8px",
                animation: "fadeIn 0.2s ease"
              }}
            >
              <CheckCircle2 size={18} color="#059669" style={{ flexShrink: 0 }} />
              <span>{customSuccessMsg}</span>
            </div>
          )}

          {/* Big Action Button */}
          <button
            type="button"
            onClick={handleGenerateCustomPassport}
            disabled={generatingCustomPass}
            style={{
              width: "100%",
              padding: "14px 20px",
              borderRadius: "14px",
              background: "linear-gradient(135deg, #0d7c6e 0%, #064e3b 100%)",
              color: "#ffffff",
              border: "none",
              fontSize: "0.95rem",
              fontWeight: 800,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: "10px",
              boxShadow: "0 6px 20px rgba(13, 124, 110, 0.35)",
              transition: "all 0.2s ease"
            }}
          >
            <Zap size={18} color="#5eead4" />
            <span>
              {generatingCustomPass
                ? c("Updating Health Passport...", "হেলথ পাসপোর্ট আপডেট হচ্ছে...")
                : c(`Generate & Set as Primary QR Passport (${selectedRecordIds.length} Reports)`, `কিউআর পাসপোর্ট আপডেট ও সেভ করুন (${selectedRecordIds.length}টি রিপোর্ট)`)}
            </span>
          </button>
        </div>
      </div>

      {/* ═══ BOTTOM COMPACT SECTION: QR SCAN LOGS (WITH DOCTOR PROFILES), REQUESTS & HISTORY ═══ */}
      <div style={{ marginTop: "24px" }}>
        <div style={{ display: "flex", gap: "8px", marginBottom: "16px", background: "#f1f5f9", padding: "4px", borderRadius: "12px", width: "fit-content", flexWrap: "wrap" }}>
          <button
            type="button"
            onClick={() => setBottomTab("scans")}
            style={{
              padding: "8px 18px",
              borderRadius: "9px",
              fontSize: "0.82rem",
              fontWeight: 700,
              border: "none",
              cursor: "pointer",
              background: bottomTab === "scans" ? "#ffffff" : "transparent",
              color: bottomTab === "scans" ? "#0d7c6e" : "#64748b",
              boxShadow: bottomTab === "scans" ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <Stethoscope size={14} />
            <span>{c("Who Scanned Your QR", "কে কে আপনার QR স্ক্যান করেছে")}</span>
          </button>
          <button
            type="button"
            onClick={() => setBottomTab("requests")}
            style={{
              padding: "8px 18px",
              borderRadius: "9px",
              fontSize: "0.82rem",
              fontWeight: 700,
              border: "none",
              cursor: "pointer",
              background: bottomTab === "requests" ? "#ffffff" : "transparent",
              color: bottomTab === "requests" ? "#0d7c6e" : "#64748b",
              boxShadow: bottomTab === "requests" ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <Clock size={14} />
            <span>{c("Doctor Access Requests", "চিকিৎসক প্রবেশের অনুরোধ")}</span>
            {pendingRequestsCount > 0 && (
              <span style={{ background: "#dc2626", color: "#ffffff", padding: "1px 6px", borderRadius: "999px", fontSize: "0.68rem", fontWeight: 800 }}>
                {pendingRequestsCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setBottomTab("history")}
            style={{
              padding: "8px 18px",
              borderRadius: "9px",
              fontSize: "0.82rem",
              fontWeight: 700,
              border: "none",
              cursor: "pointer",
              background: bottomTab === "history" ? "#ffffff" : "transparent",
              color: bottomTab === "history" ? "#0d7c6e" : "#64748b",
              boxShadow: bottomTab === "history" ? "0 2px 6px rgba(0,0,0,0.06)" : "none",
              display: "inline-flex",
              alignItems: "center",
              gap: "6px"
            }}
          >
            <ShieldCheck size={14} />
            <span>{c("Pass History & Audit", "পাসের ইতিহাস ও অডিট")}</span>
          </button>
        </div>

        {bottomTab === "scans" && (
          <Card
            title={c("QR Passport Scan & Doctor Verification Log", "কিউআর পাসপোর্ট স্ক্যান ও চিকিৎসক প্রোফাইল লগ")}
            description={c(
              "Every time anyone scans your Health Passport QR or opens a report, their identity, verified doctor profile (if a doctor scanned), and timestamp appear here.",
              "যখনই কেউ আপনার হেলথ পাসপোর্ট QR স্ক্যান করে বা রিপোর্ট দেখে, তার তথ্য ও চিকিৎসক হলে চিকিৎসকের প্রোফাইল এখানে যুক্ত হয়।"
            )}
          >
            <PagedState state={logs}>
              {(d) => {
                const scanRows = d.rows || [];
                const docScansCount = scanRows.filter((x) => !!x.doctorProfile).length;
                return (
                  <>
                    <div style={{ display: "flex", gap: "10px", flexWrap: "wrap", marginBottom: "14px" }}>
                      <span style={{ background: "#f0fdfa", color: "#0d7c6e", border: "1px solid #99f6e4", padding: "5px 12px", borderRadius: "999px", fontSize: "0.76rem", fontWeight: 800 }}>
                        {c("Total QR Events:", "মোট স্ক্যান:")} {d.total || scanRows.length}
                      </span>
                      <span style={{ background: "#eff6ff", color: "#1d4ed8", border: "1px solid #bfdbfe", padding: "5px 12px", borderRadius: "999px", fontSize: "0.76rem", fontWeight: 800 }}>
                        🩺 {c("Doctor Scans:", "চিকিৎসক স্ক্যান:")} {docScansCount}
                      </span>
                    </div>

                    {scanRows.length === 0 ? (
                      <div style={{ padding: "24px", textAlign: "center", color: "#64748b", background: "#f8fafc", borderRadius: "12px", fontSize: "0.86rem" }}>
                        {c("No QR scans recorded yet. When someone scans your Health Passport QR, it will show up here immediately.", "এখনো কেউ আপনার QR স্ক্যান করেনি। স্ক্যান করলে সাথে সাথে এখানে দেখা যাবে।")}
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
                        {scanRows.map((r) => (
                          <div
                            key={r.publicId || r._id}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "space-between",
                              flexWrap: "wrap",
                              gap: "12px",
                              padding: "14px 16px",
                              borderRadius: "14px",
                              border: `1.5px solid ${r.doctorProfile ? "#99f6e4" : "#e2e8f0"}`,
                              background: r.doctorProfile ? "#f0fdfa" : "#ffffff",
                            }}
                          >
                            <div style={{ display: "flex", alignItems: "center", gap: "12px", flex: 1, minWidth: "240px" }}>
                              {r.doctorProfile?.imageUrl ? (
                                <img
                                  src={r.doctorProfile.imageUrl}
                                  alt={r.doctorProfile.name}
                                  style={{ width: 44, height: 44, borderRadius: "12px", objectFit: "cover", border: "2px solid #0d7c6e", flexShrink: 0 }}
                                />
                              ) : (
                                <div style={{ width: 44, height: 44, borderRadius: "12px", background: r.doctorProfile ? "#0d7c6e" : "#e2e8f0", color: r.doctorProfile ? "#ffffff" : "#475569", display: "grid", placeItems: "center", flexShrink: 0 }}>
                                  {r.doctorProfile ? <Stethoscope size={20} /> : <User size={20} />}
                                </div>
                              )}
                              <div>
                                {r.doctorProfile ? (
                                  <>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                      <strong style={{ fontSize: "0.92rem", color: "#0f172a" }}>{r.doctorProfile.name}</strong>
                                      <span style={{ display: "inline-flex", alignItems: "center", gap: "3px", fontSize: "0.68rem", fontWeight: 800, color: "#047857", background: "#dcfce7", padding: "2px 8px", borderRadius: "999px" }}>
                                        <BadgeCheck size={12} />
                                        {c("Verified Doctor", "ভেরিফায়েড চিকিৎসক")}
                                      </span>
                                    </div>
                                    <div style={{ fontSize: "0.78rem", color: "#0f766e", fontWeight: 700, marginTop: "2px" }}>
                                      {r.doctorProfile.specialty} • {r.doctorProfile.qualifications}
                                    </div>
                                    <div style={{ fontSize: "0.73rem", color: "#475569", marginTop: "2px" }}>
                                      {r.doctorProfile.workplace}
                                      {r.doctorProfile.bmdcRegistration ? ` • BMDC: ${r.doctorProfile.bmdcRegistration}` : ""}
                                    </div>
                                  </>
                                ) : (
                                  <>
                                    <div style={{ display: "flex", alignItems: "center", gap: "6px", flexWrap: "wrap" }}>
                                      <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>
                                        {r.viewer?.name || c(`QR Visitor (${r.deviceLabel || "Mobile Scanner"})`, `QR ভিজিটর (${r.deviceLabel || "মোবাইল স্ক্যানার"})`)}
                                      </strong>
                                      {r.viewer?.role && (
                                        <span style={{ fontSize: "0.68rem", fontWeight: 700, background: "#f1f5f9", color: "#475569", padding: "2px 8px", borderRadius: "999px" }}>
                                          {r.viewer.role}
                                        </span>
                                      )}
                                    </div>
                                    <div style={{ fontSize: "0.75rem", color: "#64748b", marginTop: "2px" }}>
                                      {r.reason || r.deviceLabel || c("Scanned Health Passport QR", "হেলথ পাসপোর্ট QR স্ক্যান")}
                                      {r.maskedIp ? ` • IP: ${r.maskedIp}` : ""}
                                    </div>
                                  </>
                                )}
                              </div>
                            </div>

                            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                <Status value={r.action} />
                                {r.doctorProfile?.slug && (
                                  <Link
                                    to={`/doctors/${r.doctorProfile.slug}`}
                                    style={{
                                      fontSize: "0.74rem",
                                      fontWeight: 800,
                                      color: "#0d7c6e",
                                      background: "#ffffff",
                                      border: "1px solid #0d7c6e",
                                      padding: "4px 10px",
                                      borderRadius: "8px",
                                      textDecoration: "none",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      gap: "4px",
                                    }}
                                  >
                                    <span>{c("Doctor Profile", "ডাক্তার প্রোফাইল")}</span>
                                    <ExternalLink size={11} />
                                  </Link>
                                )}
                              </div>
                              <span style={{ fontSize: "0.74rem", color: "#64748b", fontWeight: 600 }}>
                                {dateTime(r.createdAt)}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                );
              }}
            </PagedState>
          </Card>
        )}

        {bottomTab === "requests" && (
          <Card
            title={c("Doctor Access Requests & Activity", "প্রবেশের অনুরোধ ও কার্যকলাপ")}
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
                            <small style={{ color: "#dc2626", fontWeight: 700, marginLeft: 6 }}>
                              {c("Emergency request", "জরুরি অনুরোধ")}
                            </small>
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
                        new Date(r.share.expiresAt) > new Date() ? (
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
                        ) : (
                          <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                            {r.resolvedAt ? c("Resolved", "নিষ্পন্ন") : "—"}
                          </span>
                        ),
                    },
                  ]}
                />
              )}
            </PagedState>
          </Card>
        )}

        {bottomTab === "history" && (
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
        )}
      </div>

      {previewOwnRecord && (
        <DiagnosticReportModal
          record={previewOwnRecord}
          patient={passportData}
          inlineFileUrl={previewOwnUrl}
          onClose={() => {
            setPreviewOwnRecord(null);
            if (previewOwnUrl) {
              URL.revokeObjectURL(previewOwnUrl);
              setPreviewOwnUrl(null);
            }
          }}
          onDownload={() =>
            downloadPrivate(
              `/health/records/${previewOwnRecord.publicId}/file`,
              previewOwnRecord.fileName || `${(previewOwnRecord.title || "report").replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`
            )
          }
        />
      )}
    </>
  );
}

export function PublicHealthPass() {
  const c = useCopy(),
    { user } = useAuth(),
    { lang, setLanguage } = useLanguage();
  const [token] = useState(() => window.location.hash.slice(1)),
    [landing, setLanding] = useState(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [downloadingId, setDownloadingId] = useState(null),
    [previewRecord, setPreviewRecord] = useState(null),
    [previewImageUrl, setPreviewImageUrl] = useState(null),
    [reportFilter, setReportFilter] = useState("all"); // all | photos | labs

  useEffect(() => {
    let active = true;
    if (!token) {
      setError(c("Invalid or missing health pass QR token. You can only access this dashboard by scanning a patient's Health Passport QR code.", "লিংকে হেলথ পাস QR টোকেন পাওয়া যায়নি। শুধুমাত্র রোগীর হেলথ পাসপোর্ট QR স্ক্যান করেই এই ড্যাশবোর্ডে প্রবেশ করা যাবে।"));
      setLoading(false);
      return;
    }

    portalRequest("/health/pass/landing", { method: "POST", body: { token } })
      .then((d) => {
        if (active) setLanding(d);
      })
      .catch((e) => {
        if (active) setError(e.message || c("Health pass unavailable or expired", "হেলথ পাস পাওয়া যাচ্ছে না বা মেয়াদ শেষ"));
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

  const handleOpenPreview = (record) => {
    setPreviewRecord(record);
    if (record?.mime?.startsWith("image/")) {
      setPreviewImageUrl(`${BASE_URL}/health/pass/files/${record.publicId}?token=${encodeURIComponent(token)}&inline=1`);
    } else {
      setPreviewImageUrl(null);
    }
  };

  const handleDownloadRecord = async (record) => {
    try {
      setDownloadingId(record.publicId);
      const downloadUrl = `${BASE_URL}/health/pass/files/${record.publicId}?token=${encodeURIComponent(token)}`;
      const res = await fetch(downloadUrl);
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || "Failed to download record file");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = record.fileName || `${record.title || "medical-report"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      alert(err.message || "Failed to download report");
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="niramoy-portal p-public-pass php-shell" style={{ maxWidth: "860px", margin: "0 auto", boxSizing: "border-box" }}>
      <style>{`
        .php-shell { padding: 20px 16px 56px; }
        .php-topbar { display: flex; align-items: center; justify-content: space-between; padding: 12px 18px; background: #ffffff; border-radius: 16px; border: 1.5px solid #e2e8f0; margin-bottom: 18px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); flex-wrap: wrap; gap: 10px; }
        .php-hero { background: linear-gradient(135deg, #0d7c6e 0%, #064e46 50%, #0f2a42 100%); border-radius: 22px; padding: 24px; color: #ffffff; margin-bottom: 18px; box-shadow: 0 12px 30px rgba(13, 124, 110, 0.2); }
        .php-emergency { background: #fef2f2; border: 2px solid #ef4444; border-radius: 18px; padding: 20px; margin-bottom: 20px; box-shadow: 0 8px 24px rgba(239, 68, 68, 0.08); }
        .php-emergency-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 210px), 1fr)); gap: 10px; font-size: 0.85rem; }
        .php-report-card { background: #ffffff; border: 1.5px solid #e2e8f0; border-radius: 16px; padding: 16px 18px; box-shadow: 0 2px 10px rgba(0,0,0,0.03); display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 12px; }
        .php-report-actions { display: flex; gap: 8px; align-items: center; flex-shrink: 0; }
        .php-report-btn { border-radius: 10px; padding: 9px 14px; font-size: 0.82rem; font-weight: 700; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; }
        @media (max-width: 640px) {
          .php-shell { padding: 12px 12px 84px; }
          .php-topbar { padding: 10px 14px; border-radius: 14px; margin-bottom: 14px; }
          .php-hero { padding: 18px 16px; border-radius: 18px; margin-bottom: 14px; }
          .php-emergency { padding: 14px; border-radius: 16px; margin-bottom: 16px; }
          .php-emergency-grid { grid-template-columns: 1fr; }
          .php-report-card { padding: 14px; flex-direction: column; align-items: stretch; }
          .php-report-actions { width: 100%; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
          .php-report-btn { width: 100%; padding: 10px 12px; }
        }
      `}</style>
      <div className="p-pass-container">
        {/* Top Uniform Read-Only QR Header */}
        <div className="php-topbar">
          <div style={{ display: "inline-flex", alignItems: "center", gap: "8px", color: "#0d7c6e", fontWeight: 900, fontSize: "1.06rem" }}>
            <ShieldCheck size={24} color="#0d7c6e" />
            <span>Niramoy Health Passport</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
            <span
              style={{
                fontSize: "0.72rem",
                fontWeight: 800,
                color: "#0369a1",
                background: "#f0f9ff",
                border: "1px solid #bae6fd",
                padding: "3px 10px",
                borderRadius: "999px",
                display: "inline-flex",
                alignItems: "center",
                gap: "4px",
                whiteSpace: "nowrap",
              }}
            >
              <Lock size={11} />
              {c("Read-Only QR Reports Dashboard", "শুধুমাত্র দেখার জন্য QR রিপোর্ট")}
            </span>
            <button
              onClick={() => setLanguage(lang === "bn" ? "en" : "bn")}
              style={{
                padding: "5px 12px",
                borderRadius: "8px",
                border: "1px solid #cbd5e1",
                background: "#f8fafc",
                fontSize: "0.76rem",
                fontWeight: 700,
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              {lang === "bn" ? "EN" : "বাংলা"}
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "70px 20px" }}>
            <div
              className="animate-spin"
              style={{
                margin: "0 auto 16px",
                width: 40,
                height: 40,
                borderRadius: "50%",
                border: "3px solid #0d7c6e",
                borderTopColor: "transparent",
              }}
            />
            <p role="status" style={{ fontSize: "1rem", color: "#64748b", fontWeight: 700 }}>
              {c("Verifying secure Health Passport...", "নিরাপদ ডিজিটাল হেলথ পাসপোর্ট যাচাই হচ্ছে...")}
            </p>
          </div>
        ) : error ? (
          <div
            style={{
              background: "#fef2f2",
              border: "1.5px solid #f87171",
              borderRadius: "18px",
              padding: "32px 24px",
              textAlign: "center",
            }}
          >
            <AlertTriangle size={42} color="#dc2626" style={{ margin: "0 auto 12px" }} />
            <h3 style={{ margin: "0 0 8px", color: "#991b1b", fontSize: "1.2rem", fontWeight: 800 }}>
              {c("Health Passport Unavailable", "হেলথ পাসপোর্ট পাওয়া যাচ্ছে না")}
            </h3>
            <p role="alert" style={{ margin: "0 0 16px", color: "#b91c1c", fontSize: "0.9rem" }}>
              {error}
            </p>
            <Link
              to="/"
              style={{
                display: "inline-block",
                background: "#0d7c6e",
                color: "#ffffff",
                textDecoration: "none",
                padding: "8px 18px",
                borderRadius: "10px",
                fontSize: "0.85rem",
                fontWeight: 700,
              }}
            >
              {c("Go to Homepage", "হোমপেজে ফিরে যান")}
            </Link>
          </div>
        ) : landing && (
          <>
            {/* ═══ PATIENT HEALTH IDENTITY HERO CARD ═══ */}
            {landing.patient && (
              <div className="php-hero">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    flexWrap: "wrap",
                    gap: "12px",
                    marginBottom: "14px",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                    <div
                      style={{
                        width: 50,
                        height: 50,
                        borderRadius: "14px",
                        background: "rgba(255, 255, 255, 0.18)",
                        display: "grid",
                        placeItems: "center",
                        border: "1.5px solid rgba(255, 255, 255, 0.3)",
                      }}
                    >
                      <ShieldCheck size={28} color="#5eead4" />
                    </div>
                    <div>
                      <h2 style={{ margin: 0, fontSize: "1.3rem", fontWeight: 900, color: "#ffffff" }}>
                        {landing.patient.name}
                      </h2>
                      <span style={{ fontSize: "0.78rem", color: "#5eead4", fontFamily: "monospace", fontWeight: 700 }}>
                        {landing.patient.patient_id}
                      </span>
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: "8px", flexWrap: "wrap" }}>
                    {landing.patient.blood_group && (
                      <span
                        style={{
                          background: "rgba(239, 68, 68, 0.3)",
                          color: "#fca5a5",
                          border: "1px solid rgba(239, 68, 68, 0.5)",
                          padding: "4px 12px",
                          borderRadius: "999px",
                          fontSize: "0.82rem",
                          fontWeight: 800,
                        }}
                      >
                        🩸 {landing.patient.blood_group}
                      </span>
                    )}
                    <span
                      style={{
                        background: "rgba(34, 197, 94, 0.25)",
                        color: "#86efac",
                        padding: "4px 10px",
                        borderRadius: "999px",
                        fontSize: "0.76rem",
                        fontWeight: 700,
                      }}
                    >
                      ✓ {c("Verified Patient", "যাচাইকৃত রোগী")}
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: "6px 14px",
                    fontSize: "0.82rem",
                    opacity: 0.95,
                  }}
                >
                  {landing.patient.address && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <MapPin size={13} color="#5eead4" style={{ flexShrink: 0 }} />
                      <span>{landing.patient.address}</span>
                    </span>
                  )}
                  {landing.patient.phone && (
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "5px" }}>
                      <Phone size={12} color="#5eead4" style={{ flexShrink: 0 }} />
                      <span>{landing.patient.phone}</span>
                    </span>
                  )}
                  {landing.expiresAt && (
                    <span style={{ fontSize: "0.75rem", opacity: 0.85 }}>
                      {c("Valid through", "মেয়াদ")}: {new Date(landing.expiresAt).toLocaleDateString()}
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* ═══ EMERGENCY CLINICAL SUMMARY BOX (MODE C) ═══ */}
            <div className="php-emergency">
              <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "14px" }}>
                <span style={{ fontSize: "1.3rem" }}>🚨</span>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 900, color: "#991b1b" }}>
                    {c("Emergency Medical Profile & Health History", "জরুরি স্বাস্থ্য তথ্য ও ইতিহাস")}
                  </h3>
                  <span style={{ fontSize: "0.76rem", color: "#7f1d1d" }}>
                    {c("Instant critical summary for doctors and emergency personnel", "জরুরি চিকিৎসার জন্য প্রয়োজনীয় স্বাস্থ্য তথ্য")}
                  </span>
                </div>
              </div>

              <div className="php-emergency-grid">
                <div style={{ background: "#ffffff", padding: "12px", borderRadius: "10px", border: "1px solid #fecaca" }}>
                  <strong style={{ color: "#9f1239", display: "block", marginBottom: "4px", fontSize: "0.78rem" }}>
                    ⚠️ {c("Critical Allergies", "অ্যালার্জি")}:
                  </strong>
                  <span style={{ color: "#0f172a", fontWeight: 600 }}>
                    {landing.patient?.allergies || c("No known drug or food allergies", "কোনো অ্যালার্জি জানা নেই")}
                  </span>
                </div>

                <div style={{ background: "#ffffff", padding: "12px", borderRadius: "10px", border: "1px solid #fecaca" }}>
                  <strong style={{ color: "#166534", display: "block", marginBottom: "4px", fontSize: "0.78rem" }}>
                    📋 {c("Chronic Conditions", "দীর্ঘস্থায়ী রোগ")}:
                  </strong>
                  <span style={{ color: "#0f172a", fontWeight: 600 }}>
                    {landing.patient?.existing_conditions || c("None documented", "কোনোটি নথিবদ্ধ নেই")}
                  </span>
                </div>

                <div style={{ background: "#ffffff", padding: "12px", borderRadius: "10px", border: "1px solid #fecaca" }}>
                  <strong style={{ color: "#0284c7", display: "block", marginBottom: "4px", fontSize: "0.78rem" }}>
                    💊 {c("Current Medications", "বর্তমান ওষুধ")}:
                  </strong>
                  <span style={{ color: "#0f172a", fontWeight: 600 }}>
                    {landing.patient?.current_medications || c("None documented", "কোনোটি নথিবদ্ধ নেই")}
                  </span>
                </div>

                {landing.patient?.medical_history && (
                  <div style={{ background: "#ffffff", padding: "12px", borderRadius: "10px", border: "1px solid #fecaca" }}>
                    <strong style={{ color: "#4338ca", display: "block", marginBottom: "4px", fontSize: "0.78rem" }}>
                      🩺 {c("Past Medical History", "পূর্ববর্তী চিকিৎসার ইতিহাস")}:
                    </strong>
                    <span style={{ color: "#0f172a", fontWeight: 600 }}>
                      {landing.patient.medical_history}
                    </span>
                  </div>
                )}

                {landing.patient?.previous_surgeries && (
                  <div style={{ background: "#ffffff", padding: "12px", borderRadius: "10px", border: "1px solid #fecaca" }}>
                    <strong style={{ color: "#9a3412", display: "block", marginBottom: "4px", fontSize: "0.78rem" }}>
                      🏥 {c("Previous Surgeries", "পূর্ববর্তী সার্জারি")}:
                    </strong>
                    <span style={{ color: "#0f172a", fontWeight: 600 }}>
                      {landing.patient.previous_surgeries}
                    </span>
                  </div>
                )}

                {landing.patient?.emergency_contact?.phone && (
                  <div style={{ background: "#eff6ff", padding: "12px", borderRadius: "10px", border: "1px solid #bfdbfe" }}>
                    <strong style={{ color: "#1e40af", display: "block", marginBottom: "4px", fontSize: "0.78rem" }}>
                      📞 {c("Emergency Contact", "জরুরি যোগাযোগ")}:
                    </strong>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "6px" }}>
                      <span style={{ color: "#0f172a", fontSize: "0.82rem" }}>
                        {landing.patient.emergency_contact.name || "Relative"}: <strong>{landing.patient.emergency_contact.phone}</strong>
                      </span>
                      <a
                        href={`tel:${landing.patient.emergency_contact.phone}`}
                        style={{
                          background: "#2563eb",
                          color: "#ffffff",
                          textDecoration: "none",
                          padding: "4px 10px",
                          borderRadius: "8px",
                          fontSize: "0.75rem",
                          fontWeight: 800,
                          flexShrink: 0,
                        }}
                      >
                        {c("Call Now", "কল করুন")}
                      </a>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* ═══ RECENT VITALS TELEMETRY (IF RECORDED) ═══ */}
            {landing.recentVitals && landing.recentVitals.length > 0 && (
              <div style={{ marginBottom: "20px", background: "#ffffff", border: "1.5px solid #e2e8f0", borderRadius: "16px", padding: "16px 18px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", marginBottom: "10px" }}>
                  <HeartPulse size={17} color="#0d7c6e" />
                  <h4 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800, color: "#0f172a" }}>
                    {c("Recorded Vital Signs History", "রোগীর সাম্প্রতিক ভাইটালস তথ্য")}
                  </h4>
                </div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "10px" }}>
                  {landing.recentVitals.map((v, i) => (
                    <div key={v._id || i} style={{ background: "#f8fafc", borderRadius: "10px", padding: "10px 12px", border: "1px solid #e2e8f0" }}>
                      <div style={{ fontSize: "0.7rem", fontWeight: 800, color: "#64748b", textTransform: "uppercase" }}>{v.kind}</div>
                      <div style={{ fontSize: "0.96rem", fontWeight: 800, color: "#0f172a", marginTop: "2px" }}>
                        {v.value} {v.unit}
                      </div>
                      <div style={{ fontSize: "0.68rem", color: "#64748b", marginTop: "2px" }}>
                        {date(v.measuredAt || v.createdAt)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ═══ ATTACHED MEDICAL REPORTS & LAB RESULTS SECTION ═══ */}
            <div style={{ marginBottom: "26px" }}>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  marginBottom: "14px",
                  flexWrap: "wrap",
                  gap: "8px",
                }}
              >
                <div>
                  <h3
                    style={{
                      margin: 0,
                      fontSize: "1.1rem",
                      fontWeight: 800,
                      color: "#0f172a",
                      display: "flex",
                      alignItems: "center",
                      gap: "8px",
                    }}
                  >
                    <FileText size={18} color="#0d7c6e" />
                    <span>{c("Patient Health Reports & Captured Scans", "রোগীর মেডিকেল রিপোর্ট ও ক্যামেরায় তোলা ডকুমেন্ট")}</span>
                  </h3>
                  <span style={{ fontSize: "0.78rem", color: "#64748b" }}>
                    {c(
                      `${landing.records?.length || 0} reports accessible strictly via this Health Passport QR`,
                      `শুধুমাত্র এই QR পাসপোর্টের মাধ্যমে ${landing.records?.length || 0}টি রিপোর্ট দেখা যাচ্ছে`
                    )}
                  </span>
                </div>
                <div style={{ display: "flex", gap: "6px", flexWrap: "wrap" }}>
                  {[
                    ["all", c("All", "সব")],
                    ["photos", c("Camera Photos", "ক্যামেরা ছবি")],
                    ["labs", c("Lab Reports", "ল্যাব রিপোর্ট")],
                  ].map(([fKey, fLabel]) => (
                    <button
                      key={fKey}
                      type="button"
                      onClick={() => setReportFilter(fKey)}
                      style={{
                        padding: "5px 11px",
                        borderRadius: "999px",
                        fontSize: "0.74rem",
                        fontWeight: 800,
                        border: `1px solid ${reportFilter === fKey ? "#0d7c6e" : "#cbd5e1"}`,
                        background: reportFilter === fKey ? "#0d7c6e" : "#ffffff",
                        color: reportFilter === fKey ? "#ffffff" : "#475569",
                        cursor: "pointer",
                      }}
                    >
                      {fLabel}
                    </button>
                  ))}
                </div>
              </div>

              {(() => {
                const allRecs = landing.records || [];
                const filteredRecs = allRecs.filter((rec) => {
                  if (reportFilter === "photos") return !!(rec.mime && rec.mime.startsWith("image/"));
                  if (reportFilter === "labs") return !(rec.mime && rec.mime.startsWith("image/"));
                  return true;
                });
                return filteredRecs.length > 0 ? (
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {filteredRecs.map((r) => (
                    <div key={r.publicId} className="php-report-card">
                      <div style={{ flex: "1 1 260px", minWidth: 0 }}>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            flexWrap: "wrap",
                            marginBottom: "4px",
                          }}
                        >
                          <h4 style={{ margin: 0, fontSize: "0.95rem", fontWeight: 800, color: "#0f172a" }}>
                            {r.title}
                          </h4>
                          <span
                            style={{
                              fontSize: "0.7rem",
                              fontWeight: 800,
                              color: r.mime?.startsWith("image/") ? "#0369a1" : "#059669",
                              background: r.mime?.startsWith("image/") ? "#e0f2fe" : "#ecfdf5",
                              border: `1px solid ${r.mime?.startsWith("image/") ? "#bae6fd" : "#a7f3d0"}`,
                              padding: "2px 8px",
                              borderRadius: "999px",
                            }}
                          >
                            {r.mime?.startsWith("image/") ? `📷 ${c("Captured Photo", "ক্যামেরা স্ক্যান")}` : `✓ ${c("Clinical Report", "ক্লিনিক্যাল রিপোর্ট")}`}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: "0.78rem",
                            color: "#64748b",
                            display: "flex",
                            alignItems: "center",
                            gap: "10px",
                            flexWrap: "wrap",
                          }}
                        >
                          <span>{r.kind}</span>
                          <span>•</span>
                          <span>
                            {new Date(r.eventDate || r.createdAt || Date.now()).toLocaleDateString("en-GB", {
                              day: "numeric",
                              month: "short",
                              year: "numeric",
                            })}
                          </span>
                          {r.hospitalOrLabName && (
                            <>
                              <span>•</span>
                              <span style={{ color: "#0d7c6e", fontWeight: 600 }}>{r.hospitalOrLabName}</span>
                            </>
                          )}
                        </div>
                        {r.notes && (
                          <p
                            style={{
                              margin: "6px 0 0",
                              fontSize: "0.8rem",
                              color: "#334155",
                              background: "#f8fafc",
                              padding: "6px 10px",
                              borderRadius: "8px",
                            }}
                          >
                            {r.notes}
                          </p>
                        )}
                      </div>

                      <div className="php-report-actions">
                        <button
                          type="button"
                          onClick={() => handleOpenPreview(r)}
                          className="php-report-btn"
                          style={{
                            background: "#f0fdfa",
                            color: "#0d7c6e",
                            border: "1.5px solid #99f6e4",
                          }}
                        >
                          <Eye size={14} />
                          <span>{c("View Report", "রিপোর্ট দেখুন")}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDownloadRecord(r)}
                          disabled={downloadingId === r.publicId}
                          className="php-report-btn"
                          style={{
                            background: "#0d7c6e",
                            color: "#ffffff",
                            border: "none",
                            boxShadow: "0 2px 8px rgba(13, 124, 110, 0.2)",
                          }}
                        >
                          <Download size={14} />
                          <span>
                            {downloadingId === r.publicId
                              ? c("Downloading...", "ডাউনলোড হচ্ছে...")
                              : c("Download", "ডাউনলোড")}
                          </span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
                ) : (
                <div
                  style={{
                    background: "#f8fafc",
                    border: "1.5px dashed #cbd5e1",
                    borderRadius: "14px",
                    padding: "26px",
                    textAlign: "center",
                    color: "#64748b",
                  }}
                >
                  <FileText size={32} color="#94a3b8" style={{ margin: "0 auto 8px" }} />
                  <p style={{ margin: 0, fontSize: "0.88rem" }}>
                    {c(
                      "No reports matched this filter in this Health Passport.",
                      "এই হেলথ পাসপোর্টে কোনো রিপোর্ট পাওয়া যায়নি।"
                    )}
                  </p>
                </div>
                );
              })()}
            </div>

            {/* ═══ ATTACHED PRESCRIPTIONS (IF ANY) ═══ */}
            {landing.prescriptions && landing.prescriptions.length > 0 && (
              <div style={{ marginBottom: "26px" }}>
                <h3 style={{ margin: "0 0 12px", fontSize: "1.05rem", fontWeight: 800, color: "#0f172a" }}>
                  📋 {c("Attached Prescriptions", "সংযুক্ত প্রেসক্রিপশন")}
                </h3>
                <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                  {landing.prescriptions.map((rx) => (
                    <div
                      key={rx.prescription_number}
                      style={{
                        background: "#ffffff",
                        border: "1.5px solid #e2e8f0",
                        borderRadius: "14px",
                        padding: "16px 18px",
                      }}
                    >
                      <h4 style={{ margin: "0 0 6px", fontSize: "0.92rem", fontWeight: 800, color: "#0f172a" }}>
                        {rx.prescription_number} · {rx.doctor_name}
                      </h4>
                      <p style={{ margin: "0 0 8px", fontSize: "0.82rem", color: "#475569" }}>{rx.diagnosis}</p>
                      {rx.medicines && rx.medicines.length > 0 && (
                        <div
                          style={{
                            fontSize: "0.8rem",
                            color: "#334155",
                            background: "#f8fafc",
                            padding: "8px 12px",
                            borderRadius: "8px",
                          }}
                        >
                          {rx.medicines.map((m, i) => (
                            <div key={i}>
                              • {m.medicine_name} - {m.dosage} ({m.duration})
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ═══ CARE PROVIDER ACTIONS / SIGN IN ═══ */}
            <div
              style={{
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                borderRadius: "14px",
                padding: "16px 20px",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                flexWrap: "wrap",
                gap: "12px",
                marginBottom: "24px",
              }}
            >
              <div style={{ fontSize: "0.82rem", color: "#64748b" }}>
                <strong style={{ color: "#0f172a" }}>
                  {c("Are you an attending physician or hospital doctor?", "আপনি কি একজন দায়িত্বপ্রাপ্ত চিকিৎসক?")}
                </strong>
                <p style={{ margin: "2px 0 0" }}>
                  {c(
                    "Sign in with your provider credentials to record patient consultations or request extended clinical access.",
                    "কনসালটেশন রেকর্ড করতে বা অতিরিক্ত তথ্য দেখার অনুরোধ করতে আপনার ডক্টর অ্যাকাউন্টে সাইন ইন করুন।"
                  )}
                </p>
              </div>
              <Link
                to="/signin"
                style={{
                  background: "#ffffff",
                  border: "1.5px solid #0d7c6e",
                  color: "#0d7c6e",
                  textDecoration: "none",
                  padding: "7px 16px",
                  borderRadius: "10px",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                }}
              >
                {c("Doctor Sign In", "চিকিৎসক সাইন ইন")}
              </Link>
            </div>
          </>
        )}
      </div>

      {previewRecord && (
        <DiagnosticReportModal
          record={previewRecord}
          patient={landing?.patient}
          inlineFileUrl={previewImageUrl}
          onClose={() => {
            setPreviewRecord(null);
            setPreviewImageUrl(null);
          }}
          onDownload={() => handleDownloadRecord(previewRecord)}
        />
      )}
    </div>
  );
}
