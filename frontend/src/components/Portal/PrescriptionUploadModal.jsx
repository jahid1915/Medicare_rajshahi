import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  UploadCloud,
  FileText,
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  X,
  Trash2,
  Plus,
  RefreshCw,
  ArrowRight,
  ShieldAlert,
  Loader2,
  Sparkles,
  Info
} from 'lucide-react';
import { medicinesAPI } from '../../services/api';
import { useCopy } from './PortalUI';

const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'doc', 'jpg', 'jpeg', 'png', 'webp'];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

export default function PrescriptionUploadModal({ isOpen, onClose, onConfirmedResults }) {
  const c = useCopy();
  const fileInputRef = useRef(null);

  // Workflow states: 'upload' | 'processing' | 'review'
  const [step, setStep] = useState('upload');
  const [selectedFile, setSelectedFile] = useState(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadProgressStage, setUploadProgressStage] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');

  // Extracted raw and review data
  const [extractionMeta, setExtractionMeta] = useState(null);
  const [candidateList, setCandidateList] = useState([]);
  const [newMedicineInput, setNewMedicineInput] = useState('');
  const [isSubmittingRematch, setIsSubmittingRematch] = useState(false);

  // Reset state and lock body scroll when opened or closed
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      setStep('upload');
      setSelectedFile(null);
      setErrorMessage('');
      setExtractionMeta(null);
      setCandidateList([]);
      setNewMedicineInput('');
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  // Handle ESC key to close
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape' && isOpen && step !== 'processing') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, step, onClose]);

  if (!isOpen) return null;

  // File selection & validation
  const validateAndSetFile = (file) => {
    setErrorMessage('');
    if (!file) return;

    const ext = file.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTENSIONS.includes(ext)) {
      setErrorMessage(
        c(
          'Unsupported file format. Please upload a PDF, DOCX, JPG, or PNG document.',
          'অননুমোদিত ফাইল ফরম্যাট। অনুগ্রহ করে PDF, DOCX, JPG অথবা PNG ফাইল আপলোড করুন।'
        )
      );
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      setErrorMessage(
        c(
          'File size exceeds 10MB limit. Please upload a smaller document.',
          'ফাইলের আকার ১০ মেগাবাইটের বেশি। অনুগ্রহ করে ছোট ফাইল নির্বাচন করুন।'
        )
      );
      return;
    }

    setSelectedFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  // Upload and process pipeline
  const startProcessing = async () => {
    if (!selectedFile) return;

    setStep('processing');
    setUploadProgressStage(1); // Uploading
    setErrorMessage('');

    // Simulated multi-stage progress for user feedback
    const stageTimer1 = setTimeout(() => setUploadProgressStage(2), 700); // Reading / OCR
    const stageTimer2 = setTimeout(() => setUploadProgressStage(3), 1600); // Detecting medicines
    const stageTimer3 = setTimeout(() => setUploadProgressStage(4), 2400); // Matching catalog

    try {
      const formData = new FormData();
      formData.append('prescription', selectedFile);

      const response = await medicinesAPI.uploadPrescription(formData);

      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      clearTimeout(stageTimer3);

      setUploadProgressStage(5); // Checking pharmacy stock

      if (response && response.success && response.data) {
        setExtractionMeta(response.data);
        const detected = response.data.detectedMedicines || [];

        // Prepare editable candidate list for the review screen
        const editableCandidates = detected.map(item => ({
          id: item.id || Math.random().toString(),
          rawLine: item.extracted?.rawLine || '',
          extractedName: item.extracted?.extractedName || item.matchedMedicine?.brand_name || '',
          extractedStrength: item.extracted?.extractedStrength || item.matchedMedicine?.strength || '',
          dosageForm: item.extracted?.dosageForm || item.matchedMedicine?.dosage_form || 'Tablet',
          frequency: item.extracted?.frequency || '1+0+1',
          duration: item.extracted?.duration || 'Course as directed',
          instructions: item.extracted?.instructions || 'After meal',
          matchType: item.matchType,
          confidenceScore: item.confidenceScore,
          matchedMedicine: item.matchedMedicine,
          inStock: item.inStock,
          alternatives: item.alternatives || []
        }));

        setCandidateList(editableCandidates);
        setTimeout(() => {
          setStep('review');
        }, 600);
      } else {
        throw new Error(response.message || 'Prescription parsing returned no results');
      }
    } catch (err) {
      clearTimeout(stageTimer1);
      clearTimeout(stageTimer2);
      clearTimeout(stageTimer3);
      setErrorMessage(err.message || 'Failed to scan prescription document. Please try again or enter names manually.');
      setStep('upload');
    }
  };

  // Review step mutations
  const updateCandidateName = (id, newName) => {
    setCandidateList(prev => prev.map(item => item.id === id ? { ...item, extractedName: newName } : item));
  };

  const removeCandidate = (id) => {
    setCandidateList(prev => prev.filter(item => item.id !== id));
  };

  const handleAddCustomMedicine = () => {
    const trimmed = newMedicineInput.trim();
    if (!trimmed) return;

    setCandidateList(prev => [
      ...prev,
      {
        id: Math.random().toString(),
        rawLine: trimmed,
        extractedName: trimmed,
        extractedStrength: '',
        dosageForm: 'Tablet',
        frequency: '1+0+1',
        duration: 'Course as directed',
        instructions: 'After meal',
        matchType: 'likely',
        confidenceScore: 0.9,
        matchedMedicine: null,
        inStock: false,
        alternatives: []
      }
    ]);
    setNewMedicineInput('');
  };

  // Confirm review and dispatch results to parent catalog view
  const handleConfirmReview = async () => {
    if (candidateList.length === 0) {
      setErrorMessage(c('Please keep or add at least one medicine to view results.', 'অনুগ্রহ করে অন্তত একটি ওষুধ রাখুন বা যোগ করুন।'));
      return;
    }

    setIsSubmittingRematch(true);
    try {
      // Re-match candidate list to ensure all user edits and additions have live stock & alternatives
      const rematchPayload = candidateList.map(cItem => ({
        rawLine: cItem.rawLine,
        extractedName: cItem.extractedName,
        extractedStrength: cItem.extractedStrength,
        dosageForm: cItem.dosageForm,
        frequency: cItem.frequency,
        duration: cItem.duration,
        instructions: cItem.instructions
      }));

      const res = await medicinesAPI.rematchPrescription(rematchPayload);
      if (res && res.success && res.data && res.data.detectedMedicines) {
        onConfirmedResults({
          detectedMedicines: res.data.detectedMedicines,
          totalDetected: res.data.totalDetected,
          fileName: selectedFile ? selectedFile.name : 'Uploaded Prescription'
        });
        onClose();
      } else {
        // Fallback with current candidates
        onConfirmedResults({
          detectedMedicines: candidateList,
          totalDetected: candidateList.length,
          fileName: selectedFile ? selectedFile.name : 'Uploaded Prescription'
        });
        onClose();
      }
    } catch (rematchErr) {
      // Pass existing candidate list on error so user is never blocked
      onConfirmedResults({
        detectedMedicines: candidateList,
        totalDetected: candidateList.length,
        fileName: selectedFile ? selectedFile.name : 'Uploaded Prescription'
      });
      onClose();
    } finally {
      setIsSubmittingRematch(false);
    }
  };

  const modalContent = (
    <div className="prescription-modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-labelledby="rx-modal-title">
      <div className="prescription-modal-card" onClick={e => e.stopPropagation()}>
        
        {/* Header */}
        <div className="prescription-modal-head">
          <div className="prescription-head-left">
            <div className="prescription-head-icon">
              <FileText size={20} />
            </div>
            <div>
              <h2 id="rx-modal-title" className="prescription-title">
                {step === 'review'
                  ? c('Review Detected Medicines', 'শনাক্তকৃত ওষুধ পর্যালোচনা')
                  : c('Upload Prescription for Instant Matching', 'প্রেসক্রিপশন আপলোড ও ওষুধ সন্ধান')}
              </h2>
              <p className="prescription-sub">
                {step === 'review'
                  ? c('Confirm or edit medicine names before checking real pharmacy stock.', 'ফার্মেসির মজুত দেখার আগে ওষুধের নামগুলো নিশ্চিত করুন।')
                  : c('Upload a doctor prescription (PDF, DOCX, or photo) to automatically detect medicines and stock.', 'প্রেসক্রিপশন আপলোড করলে স্বয়ংক্রিয়ভাবে ওষুধের নাম ও স্টক খুঁজে দেওয়া হবে।')}
              </p>
            </div>
          </div>
          {step !== 'processing' && (
            <button type="button" className="prescription-close-btn" onClick={onClose} aria-label="Close dialog">
              <X size={18} />
            </button>
          )}
        </div>

        {/* Error Notice */}
        {errorMessage && (
          <div className="prescription-error-alert" role="alert">
            <AlertCircle size={16} />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* STEP 1: Upload View */}
        {step === 'upload' && (
          <div className="prescription-upload-body">
            <div
              className={`prescription-dropzone ${isDragging ? 'dragging' : ''} ${selectedFile ? 'has-file' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              role="button"
              tabIndex={0}
              onKeyDown={e => e.key === 'Enter' && fileInputRef.current?.click()}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="prescription-hidden-input"
                accept=".pdf,.docx,.doc,.jpg,.jpeg,.png,.webp"
                onChange={handleFileChange}
              />

              {!selectedFile ? (
                <div className="prescription-drop-content">
                  <div className="prescription-upload-cloud">
                    <UploadCloud size={38} />
                  </div>
                  <h3>{c('Drop your prescription file here or click to browse', 'প্রেসক্রিপশন ফাইলটি এখানে টেনে আনুন অথবা ক্লিক করে নির্বাচন করুন')}</h3>
                  <p>{c('Supports PDF, DOCX, DOC, JPG, JPEG, and PNG (Max 10MB)', 'পিডিএফ, ওয়ার্ড ও ছবি সমর্থিত (সর্বোচ্চ ১০ মেগাবাইট)')}</p>
                  
                  <div className="prescription-badge-row">
                    <span className="rx-format-badge">PDF</span>
                    <span className="rx-format-badge">DOCX</span>
                    <span className="rx-format-badge">JPG / PNG</span>
                    <span className="rx-format-badge">Up to 10MB</span>
                  </div>
                </div>
              ) : (
                <div className="prescription-selected-file-card" onClick={e => e.stopPropagation()}>
                  <div className="selected-file-left">
                    {selectedFile.name.endsWith('.pdf') ? (
                      <FileText size={32} className="rx-file-icon pdf" />
                    ) : selectedFile.name.match(/\.(jpg|jpeg|png|webp)$/i) ? (
                      <ImageIcon size={32} className="rx-file-icon img" />
                    ) : (
                      <FileText size={32} className="rx-file-icon doc" />
                    )}
                    <div>
                      <strong className="selected-file-name">{selectedFile.name}</strong>
                      <span className="selected-file-size">
                        {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB · {selectedFile.type || 'Document'}
                      </span>
                    </div>
                  </div>
                  <div className="selected-file-actions">
                    <button
                      type="button"
                      className="rx-change-file-btn"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {c('Change', 'পরিবর্তন')}
                    </button>
                    <button
                      type="button"
                      className="rx-remove-file-btn"
                      onClick={() => setSelectedFile(null)}
                      aria-label="Remove selected file"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Privacy & Safety Note */}
            <div className="prescription-privacy-note">
              <ShieldAlert size={16} color="var(--color-primary, #087f83)" />
              <span>
                {c(
                  'Privacy Assured: Your uploaded medical document is processed securely and deleted immediately after text extraction. We never share your health data.',
                  'গোপনীয়তার নিশ্চয়তা: প্রেসক্রিপশনটি নিরাপদে প্রসেস হওয়ার পরই স্বয়ংক্রিয়ভাবে মুছে ফেলা হয়। আপনার তথ্য সম্পূর্ণ সুরক্ষিত।'
                )}
              </span>
            </div>

            {/* Action Bar */}
            <div className="prescription-modal-actions">
              <button type="button" className="btn-rx-secondary" onClick={onClose}>
                {c('Cancel', 'বাতিল')}
              </button>
              <button
                type="button"
                className="btn-rx-primary"
                disabled={!selectedFile}
                onClick={startProcessing}
              >
                <Sparkles size={16} />
                <span>{c('Scan & Detect Medicines', 'ওষুধ শনাক্তকরণ শুরু করুন')}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Processing Live Stepper */}
        {step === 'processing' && (
          <div className="prescription-processing-body">
            <div className="prescription-spinner-wrap">
              <Loader2 size={46} className="prescription-spin-icon" />
            </div>
            <h3 className="processing-headline">
              {c('Analyzing your prescription...', 'প্রেসক্রিপশন বিশ্লেষণ করা হচ্ছে...')}
            </h3>
            <p className="processing-subtext">
              {c('Please wait while our intelligent OCR identifies medicines and checks partner pharmacy availability.', 'অনুগ্রহ করে অপেক্ষা করুন। ওষুধ শনাক্ত করে ফার্মেসির স্টক যাচাই করা হচ্ছে।')}
            </p>

            {/* Step list */}
            <div className="prescription-steps-list">
              <div className={`prescription-step-item ${uploadProgressStage >= 1 ? 'done' : 'waiting'}`}>
                <CheckCircle2 size={18} className="step-icon" />
                <span>{c('1. Uploading document securely', '১. নিরাপদে ডকুমেন্ট আপলোড করা হচ্ছে')}</span>
              </div>
              <div className={`prescription-step-item ${uploadProgressStage >= 2 ? 'done' : uploadProgressStage === 1 ? 'active' : 'waiting'}`}>
                <CheckCircle2 size={18} className="step-icon" />
                <span>{c('2. Reading prescription text via Optical Recognition', '২. অপটিক্যাল রিকগনিশনের মাধ্যমে লেখা পড়া হচ্ছে')}</span>
              </div>
              <div className={`prescription-step-item ${uploadProgressStage >= 3 ? 'done' : uploadProgressStage === 2 ? 'active' : 'waiting'}`}>
                <CheckCircle2 size={18} className="step-icon" />
                <span>{c('3. Detecting brand names, dosage & strengths', '৩. ওষুধের ব্র্যান্ড, শক্তি ও মাত্রা শনাক্ত করা হচ্ছে')}</span>
              </div>
              <div className={`prescription-step-item ${uploadProgressStage >= 4 ? 'done' : uploadProgressStage === 3 ? 'active' : 'waiting'}`}>
                <CheckCircle2 size={18} className="step-icon" />
                <span>{c('4. Matching against verified Niramoy catalog', '৪. নিরাময় মেডিকেল ক্যাটালগের সাথে মেলানো হচ্ছে')}</span>
              </div>
              <div className={`prescription-step-item ${uploadProgressStage >= 5 ? 'done' : uploadProgressStage === 4 ? 'active' : 'waiting'}`}>
                <CheckCircle2 size={18} className="step-icon" />
                <span>{c('5. Checking live Rajshahi pharmacy stock', '৫. রাজশাহীর অংশীদার ফার্মেসির মজুত নিশ্চিত করা হচ্ছে')}</span>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Review & Edit Detected Medicines */}
        {step === 'review' && (
          <div className="prescription-review-body">
            <div className="prescription-review-notice">
              <Info size={16} color="var(--color-primary, #087f83)" />
              <span>
                {c(
                  'OCR can misread handwriting. Please verify the detected medicines below. You can correct spelling, delete items, or add missed medicines.',
                  'হাতের লেখা সবসময় নিখুঁতভাবে পড়া যায় না। অনুগ্রহ করে নামগুলো মিলিয়ে নিন। কোনো ভুল থাকলে সংশোধন করুন অথবা বাদ দিন।'
                )}
              </span>
            </div>

            <div className="prescription-review-list">
              {candidateList.length === 0 ? (
                <div className="rx-no-candidates">
                  <p>{c('No medicine names were detected. Add medicines below.', 'কোনো ওষুধের নাম শনাক্ত হয়নি। নিচে নিজে লিখে যোগ করুন।')}</p>
                </div>
              ) : (
                candidateList.map((item, index) => {
                  const isExact = item.matchType === 'exact';
                  const hasMatch = !!item.matchedMedicine;

                  return (
                    <div className="prescription-review-card" key={item.id}>
                      <div className="review-card-top">
                        <span className="rx-line-index">#{index + 1}</span>
                        {item.rawLine && <small className="rx-raw-text">Raw: "{item.rawLine}"</small>}
                        <div className="rx-confidence-pill">
                          {isExact ? (
                            <span className="conf-exact">Exact Match</span>
                          ) : hasMatch ? (
                            <span className="conf-likely">Needs Review</span>
                          ) : (
                            <span className="conf-none">Manual Check</span>
                          )}
                        </div>
                      </div>

                      <div className="review-card-inputs">
                        <div className="input-group-col">
                          <label>{c('Medicine Name', 'ওষুধের নাম')}</label>
                          <input
                            type="text"
                            value={item.extractedName}
                            onChange={e => updateCandidateName(item.id, e.target.value)}
                            placeholder={c('Medicine name', 'ওষুধের নাম')}
                            className="rx-edit-input"
                          />
                        </div>

                        {item.extractedStrength && (
                          <div className="input-group-col strength">
                            <label>{c('Strength', 'পাওয়ার')}</label>
                            <input
                              type="text"
                              value={item.extractedStrength}
                              disabled
                              className="rx-edit-input-disabled"
                            />
                          </div>
                        )}

                        {item.frequency && (
                          <div className="input-group-col frequency">
                            <label>{c('Dosage', 'মাত্রা')}</label>
                            <input
                              type="text"
                              value={item.frequency}
                              disabled
                              className="rx-edit-input-disabled"
                            />
                          </div>
                        )}

                        <button
                          type="button"
                          className="rx-delete-card-btn"
                          onClick={() => removeCandidate(item.id)}
                          aria-label="Remove medicine"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>

                      {item.matchedMedicine && (
                        <div className="review-match-preview">
                          <CheckCircle2 size={14} color="#16a34a" />
                          <span>Matched: <strong>{item.matchedMedicine.brand_name}</strong> ({item.matchedMedicine.generic_name}) - ৳{Number(item.matchedMedicine.unit_price).toFixed(2)}</span>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {/* Manual Add Line */}
            <div className="prescription-manual-add">
              <input
                type="text"
                value={newMedicineInput}
                onChange={e => setNewMedicineInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAddCustomMedicine()}
                placeholder={c('Type a missed medicine name (e.g. Napa 500, Seclo 20)...', 'বাদ পড়া ওষুধের নাম লিখুন (যেমন: Napa 500)...')}
                className="rx-add-input"
              />
              <button
                type="button"
                className="rx-add-btn"
                onClick={handleAddCustomMedicine}
                disabled={!newMedicineInput.trim()}
              >
                <Plus size={16} />
                <span>{c('Add', 'যোগ করুন')}</span>
              </button>
            </div>

            {/* Actions */}
            <div className="prescription-modal-actions">
              <button
                type="button"
                className="btn-rx-secondary"
                onClick={() => setStep('upload')}
                disabled={isSubmittingRematch}
              >
                {c('Re-upload', 'পুনরায় আপলোড')}
              </button>
              <button
                type="button"
                className="btn-rx-primary"
                onClick={handleConfirmReview}
                disabled={isSubmittingRematch || candidateList.length === 0}
              >
                {isSubmittingRematch ? (
                  <>
                    <Loader2 size={16} className="prescription-spin-icon" />
                    <span>{c('Matching...', 'মেলানো হচ্ছে...')}</span>
                  </>
                ) : (
                  <>
                    <ArrowRight size={16} />
                    <span>{c('Confirm & View Matched Medicines', 'নিশ্চিত করুন ও ফলাফল দেখুন')}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
}

