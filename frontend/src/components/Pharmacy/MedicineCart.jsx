import React, { useState, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  Store,
  MapPin,
  Truck,
  ShieldAlert,
  Upload,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  FileText,
  KeyRound,
  Smartphone,
  Lock,
  User as UserIcon,
  Phone as PhoneIcon,
  Mail as MailIcon,
  Loader2
} from "lucide-react";
import { useCart } from "../../context/CartContext";
import { useAuth } from "../../context/AuthContext";
import { useLanguage } from "../../i18n";
import { pharmacyOrdersAPI, paymentsAPI } from "../../services/api";
import { portalRequest } from '../../services/portalApi';

export default function MedicineCart({ isDrawer = false, onCloseDrawer = null }) {
  const navigate = useNavigate();
  const { user, sendOtp, verifyPatientCheckout } = useAuth();
  const { language, t } = useLanguage();
  const {
    groupedByPharmacy,
    updateQuantity,
    removeFromCart,
    clearCart,
    totalItemsCount
  } = useCart();

  // Delivery & checkout form state per pharmacy
  const [checkoutForms, setCheckoutForms] = useState({});
  const [placingOrderMap, setPlacingOrderMap] = useState({});
  const [completedOrders, setCompletedOrders] = useState([]);
  const [errorMap, setErrorMap] = useState({});
  const requestKeys = useRef({});

  // Guest Patient Registration & OTP state
  const [guestGroup, setGuestGroup] = useState(null);
  const [guestStep, setGuestStep] = useState("details"); // 'details' | 'otp'
  const [guestForm, setGuestForm] = useState({
    name: "",
    phone: "",
    email: "",
    password: "",
    street: "",
    area: "Laxmipur"
  });
  const [guestOtp, setGuestOtp] = useState("");
  const [guestError, setGuestError] = useState("");
  const [guestLoading, setGuestLoading] = useState(false);

  const getFormState = (pharmacyId) => {
    return (
      checkoutForms[pharmacyId] || {
        recipient_name: user?.name || "",
        phone: user?.mobile || user?.phone || "",
        street: user?.address || "",
        area: "Laxmipur",
        delivery_type: "home_delivery",
        payment_method: "cash_on_delivery",
        prescription_file: null,
        prescription_name: ""
      }
    );
  };

  const updateFormState = (pharmacyId, patch) => {
    setCheckoutForms((prev) => ({
      ...prev,
      [pharmacyId]: { ...getFormState(pharmacyId), ...patch }
    }));
  };

  const handleFileUpload = (pharmacyId, e) => {
    const file = e.target.files[0];
    if (file) {
      updateFormState(pharmacyId, {
        prescription_file: file,
        prescription_name: file.name
      });
    }
  };

  const executeOrderPlacement = async (pharmacyGroup, form) => {
    const pId = pharmacyGroup.pharmacyId;
    setPlacingOrderMap((prev) => ({ ...prev, [pId]: true }));
    setErrorMap((prev) => ({ ...prev, [pId]: null }));

    try {
      requestKeys.current[pId] ||= crypto.randomUUID();
      let prescriptionId=form.prescription_id||null;
      if(form.prescription_file&&!prescriptionId){
        const upload=new FormData();upload.append('file',form.prescription_file);upload.append('title','Order prescription');upload.append('kind','prescription');
        const record=await portalRequest('/health/records',{method:'POST',body:upload});
        const rx=await portalRequest('/prescriptions',{method:'POST',body:{health_record_public_id:record.publicId,medicines:[]}});prescriptionId=rx._id;
        updateFormState(pId,{prescription_id:prescriptionId});
      }
      const orderPayload = {
        request_key: requestKeys.current[pId],
        pharmacy_id: pId,
        items: pharmacyGroup.items.map((i) => ({
          medicine_id: i.medicineId,
          quantity: i.quantity,
          unit_price: i.unitPrice
        })),
        delivery_address: {
          recipient_name: form.recipient_name,
          phone: form.phone,
          street: form.street,
          area: form.area,
          city: "Rajshahi"
        },
        delivery_type: form.delivery_type,
        payment_method: form.payment_method,
        prescription_id: prescriptionId
      };

      const orderRes = await pharmacyOrdersAPI.create(orderPayload);

      clearCart(pId);

      // If customer selected SSLCommerz online payment, launch gateway session right away
      if (form.payment_method === "sslcommerz" && orderRes?.data?._id) {
        try {
          const payRes = await paymentsAPI.initiateSslCommerz({ pharmacyOrderId: orderRes.data._id });
          const gatewayUrl = payRes?.data?.gatewayPageUrl || payRes?.data?.paymentUrl;
          if (!gatewayUrl) {
            throw new Error("SSLCommerz gateway URL unavailable");
          }
          window.location.href = gatewayUrl;
          return;
        } catch (payErr) {
          setErrorMap((prev) => ({
            ...prev,
            [pId]: `Order #${orderRes.data.order_number} held, but SSLCommerz redirect failed: ${payErr.message}. Pay from My Orders to confirm.`
          }));
          return;
        }
      }

      setCompletedOrders((prev) => [...prev, orderRes.data]);
    } catch (err) {
      setErrorMap((prev) => ({
        ...prev,
        [pId]: err.message || "Failed to place order"
      }));
    } finally {
      setPlacingOrderMap((prev) => ({ ...prev, [pId]: false }));
    }
  };

  const handlePlaceOrder = async (pharmacyGroup) => {
    const pId = pharmacyGroup.pharmacyId;
    const form = getFormState(pId);

    // If not authenticated, open guest patient registration + OTP verification modal
    if (!user) {
      setGuestGroup(pharmacyGroup);
      setGuestStep("details");
      setGuestForm({
        name: form.recipient_name || "",
        phone: form.phone || "",
        email: "",
        password: "",
        street: form.street || "",
        area: form.area || "Laxmipur"
      });
      setGuestError("");
      return;
    }

    if (!form.recipient_name || !form.phone || !form.street) {
      setErrorMap((prev) => ({
        ...prev,
        [pId]: "Please fill in recipient name, phone, and street address."
      }));
      return;
    }

    if (pharmacyGroup.requiresPrescription && !form.prescription_name) {
      setErrorMap((prev) => ({
        ...prev,
        [pId]: "A prescription file is required for prescription medications in this order."
      }));
      return;
    }

    await executeOrderPlacement(pharmacyGroup, form);
  };

  // Guest Send OTP
  const handleGuestSendOtp = async (e) => {
    if (e) e.preventDefault();
    setGuestError("");

    if (!guestForm.name.trim()) {
      setGuestError("Please enter your full name (আপনার নাম লিখুন)।");
      return;
    }
    if (!guestForm.phone.trim() || guestForm.phone.trim().length < 11) {
      setGuestError("Please enter a valid 11-digit phone number (১১ ডিজিটের ফোন নম্বর দিন)।");
      return;
    }
    if (!guestForm.email.trim() || !guestForm.email.includes("@")) {
      setGuestError("Please enter a valid email address (e.g., patient@gmail.com)।");
      return;
    }
    if (!guestForm.password || guestForm.password.length < 6) {
      setGuestError("Password must be at least 6 characters (পাসওয়ার্ড দিন)।");
      return;
    }
    if (!guestForm.street.trim()) {
      setGuestError("Please provide delivery street address (ডেলিভারি ঠিকানা লিখুন)।");
      return;
    }

    setGuestLoading(true);
    try {
      await sendOtp({
        phone: guestForm.phone.trim(),
        email: guestForm.email.trim(),
        purpose: "Medicine Order Verification"
      });
      setGuestStep("otp");
    } catch (err) {
      setGuestError(err.message || "Failed to dispatch SMS verification code. Please check your mobile number.");
    } finally {
      setGuestLoading(false);
    }
  };

  // Guest Verify OTP & Complete Order
  const handleGuestVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setGuestError("");

    if (!guestOtp.trim() || guestOtp.trim().length !== 6) {
      setGuestError("Please enter the 6-digit OTP code (৬ সংখ্যার ওটিপি দিন)।");
      return;
    }

    setGuestLoading(true);
    try {
      await verifyPatientCheckout({
        name: guestForm.name.trim(),
        phone: guestForm.phone.trim(),
        email: guestForm.email.trim(),
        password: guestForm.password,
        otp: guestOtp.trim()
      });

      const pId = guestGroup.pharmacyId;
      const currentForm = getFormState(pId);
      const updatedForm = {
        ...currentForm,
        recipient_name: guestForm.name.trim(),
        phone: guestForm.phone.trim(),
        street: guestForm.street.trim(),
        area: guestForm.area
      };
      updateFormState(pId, updatedForm);

      const targetGroup = guestGroup;
      setGuestGroup(null);

      // Execute order placement under the newly logged in patient account
      await executeOrderPlacement(targetGroup, updatedForm);
    } catch (err) {
      setGuestError(err.message || "Invalid or expired verification code. Please try again.");
    } finally {
      setGuestLoading(false);
    }
  };

  const pharmacyKeys = Object.keys(groupedByPharmacy);

  return (
    <div style={{ padding: isDrawer ? "0.75rem 0.25rem" : "2rem 1.5rem", maxWidth: "1100px", margin: "0 auto" }}>
      {/* Header - shown only on full page view */}
      {!isDrawer ? (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "2rem" }}>
          <div>
            <Link
              to="/medicines"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.4rem",
                color: "var(--color-primary, #0d7c6e)",
                textDecoration: "none",
                fontSize: "0.9rem",
                fontWeight: 700,
                marginBottom: "0.5rem"
              }}
            >
              <ArrowLeft size={16} /> {language === 'bn' ? 'ওষুধ নির্বাচন চালিয়ে যান' : 'Continue Shopping'}
            </Link>
            <h1 style={{ fontSize: "2rem", fontWeight: 800, margin: 0, color: "var(--color-text, #142422)", letterSpacing: "-0.02em" }}>
              {language === 'bn' ? 'ওষুধের কার্ট ও চেকআউট' : 'Medicine Cart & Checkout'}
            </h1>
          </div>

          <span style={{ fontSize: "1rem", color: "var(--color-text-secondary, #2f4847)", fontWeight: 700, background: "var(--color-surface-2, #f0f5f4)", padding: "0.35rem 0.85rem", borderRadius: "999px", border: "1px solid var(--color-border, #e2eceb)" }}>
            {totalItemsCount} {language === 'bn' ? 'টি পণ্য' : (totalItemsCount !== 1 ? "items" : "item")}
          </span>
        </div>
      ) : (
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "1rem", paddingBottom: "0.75rem", borderBottom: "1px solid #e2e8f0" }}>
          <span style={{ fontSize: "0.9rem", fontWeight: 700, color: "var(--color-text, #142422)" }}>
            {language === 'bn' ? 'অর্ডারের বিবরণ' : 'Order Items Summary'}
          </span>
          <span style={{ fontSize: "0.82rem", color: "var(--color-text-secondary, #2f4847)", fontWeight: 700, background: "var(--color-surface-2, #f0f5f4)", padding: "0.2rem 0.65rem", borderRadius: "999px", border: "1px solid var(--color-border, #e2eceb)" }}>
            {totalItemsCount} {language === 'bn' ? 'টি পণ্য' : (totalItemsCount !== 1 ? "items" : "item")}
          </span>
        </div>
      )}

      {/* Success Order Modal / Card */}
      {completedOrders.length > 0 && (
        <div
          style={{
            background: "rgba(15, 138, 60, 0.08)",
            border: "1.5px solid #0f8a3c",
            borderRadius: "16px",
            padding: "1.5rem",
            marginBottom: "2rem"
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
            <CheckCircle2 size={24} color="#0f8a3c" />
            <h3 style={{ margin: 0, color: "#0f8a3c", fontSize: "1.2rem", fontWeight: 800 }}>
              {language === 'bn' ? 'অর্ডার সফলভাবে গ্রহণ করা হয়েছে!' : 'Order Placed Successfully!'}
            </h3>
          </div>
          {completedOrders.map((ord, idx) => (
            <div key={idx} style={{ fontSize: "0.92rem", color: "var(--color-text, #142422)", lineHeight: 1.6 }}>
              {language === 'bn' ? 'অর্ডার নম্বর:' : 'Order Reference:'} <strong>{ord.order_number}</strong> • {language === 'bn' ? 'মোট:' : 'Total:'} <strong>৳{ord.total_amount}</strong> • {language === 'bn' ? 'অবস্থা:' : 'Status:'} <span style={{ color: "#c25e00", fontWeight: 700 }}>{language === 'bn' ? 'নিশ্চিতকরণের অপেক্ষায়' : 'Pending Confirmation'}</span>
              <br />
              {language === 'bn'
                ? 'ফার্মেসি আপনার অর্ডার যাচাই করছে। প্রেসক্রিপশন ওষুধ থাকলে এ-গ্রেড ফার্মাসিস্ট যাচাই করার পর ডেলিভারি নিশ্চিত হবে।'
                : 'The pharmacy is reviewing your order. If prescription medicines are included, a registered A-Grade pharmacist will verify the prescription before dispatch.'}
            </div>
          ))}
          <div style={{ marginTop: "1rem" }}>
            <Link
              to="/dashboard/pharmacy-orders"
              style={{
                display: "inline-block",
                padding: "0.6rem 1.25rem",
                borderRadius: "8px",
                background: "#0f8a3c",
                color: "#fff",
                fontWeight: 700,
                textDecoration: "none",
                fontSize: "0.88rem"
              }}
            >
              {language === 'bn' ? 'ড্যাশবোর্ডে অর্ডার ট্র্যাক করুন →' : 'Track Order in Dashboard →'}
            </Link>
          </div>
        </div>
      )}

      {/* Empty State */}
      {pharmacyKeys.length === 0 && completedOrders.length === 0 ? (
        <div style={{ textAlign: "center", padding: isDrawer ? "2.5rem 1rem" : "5rem 2rem", background: "#ffffff", borderRadius: "16px", border: "1px solid var(--color-border, #e2eceb)", boxShadow: "0 2px 10px rgba(0,0,0,0.03)" }}>
          <ShoppingCart size={40} style={{ color: "var(--color-text-muted, #47615f)", margin: "0 auto 1rem" }} />
          <h2 style={{ color: "var(--color-text, #142422)", margin: "0 0 0.5rem", fontSize: isDrawer ? "1.25rem" : "1.6rem" }}>
            {t('pharmacy.cartEmpty', 'Your cart is empty')}
          </h2>
          <p style={{ color: "var(--color-text-secondary, #2f4847)", margin: "0 0 1.5rem", fontSize: "0.9rem" }}>
            {language === 'bn'
              ? 'রাজশাহীর ফার্মেসি ব্রাউজ করুন অথবা ওষুধ অনুসন্ধান করে কার্টে যোগ করুন।'
              : 'Browse Rajshahi pharmacies or search medicines to add items to your cart.'}
          </p>
          <div style={{ display: "flex", gap: "0.75rem", justifyContent: "center", flexWrap: "wrap" }}>
            <Link
              to="/medicines"
              onClick={() => onCloseDrawer && onCloseDrawer()}
              style={{
                padding: "0.65rem 1.25rem",
                borderRadius: "10px",
                background: "var(--color-primary, #0d7c6e)",
                color: "#fff",
                textDecoration: "none",
                fontWeight: 700,
                fontSize: "0.88rem",
                boxShadow: "0 4px 12px rgba(13, 124, 110, 0.25)"
              }}
            >
              {language === 'bn' ? 'ওষুধ খুঁজুন' : 'Search Medicines'}
            </Link>
            <Link
              to="/pharmacies"
              onClick={() => onCloseDrawer && onCloseDrawer()}
              style={{
                padding: "0.65rem 1.25rem",
                borderRadius: "10px",
                background: "var(--color-surface-2, #f0f5f4)",
                border: "1.5px solid var(--color-border, #e2eceb)",
                color: "var(--color-text, #142422)",
                textDecoration: "none",
                fontSize: "0.88rem",
                fontWeight: 700
              }}
            >
              {language === 'bn' ? 'ফার্মেসি খুঁজুন' : 'Browse Pharmacies'}
            </Link>
          </div>
        </div>
      ) : null}

      {/* Pharmacy Groups */}
      <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>
        {pharmacyKeys.map((pId) => {
          const group = groupedByPharmacy[pId];
          const form = getFormState(pId);
          const isPickup = form.delivery_type === "pickup";
          const effectiveDeliveryFee = isPickup
            ? 0
            : group.subtotal >= group.freeDeliveryAbove
            ? 0
            : group.deliveryFee;
          const finalTotal = group.subtotal + effectiveDeliveryFee;
          const isPlacing = placingOrderMap[pId];
          const errorMsg = errorMap[pId];

          return (
            <div
              key={pId}
              style={{
                background: "#ffffff",
                border: "1px solid var(--color-border, #e2eceb)",
                borderRadius: "16px",
                padding: "1.75rem",
                boxShadow: "0 4px 16px rgba(0,0,0,0.04)"
              }}
            >
              {/* Pharmacy Title */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid var(--color-border, #e2eceb)", paddingBottom: "1rem", marginBottom: "1.25rem" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                  <Store size={22} color="var(--color-primary, #0d7c6e)" />
                  <div>
                    <h3 style={{ margin: 0, fontSize: "1.2rem", fontWeight: 800, color: "var(--color-text, #142422)" }}>
                      {group.pharmacyName}
                    </h3>
                    <span style={{ fontSize: "0.82rem", color: "var(--color-text-secondary, #2f4847)" }}>
                      {group.pharmacyArea}, Rajshahi
                    </span>
                  </div>
                </div>

                <button
                  onClick={() => clearCart(pId)}
                  style={{
                    background: "transparent",
                    border: "none",
                    color: "var(--color-text-muted, #47615f)",
                    cursor: "pointer",
                    fontSize: "0.85rem",
                    fontWeight: 600,
                    display: "flex",
                    alignItems: "center",
                    gap: "0.3rem"
                  }}
                  title="Remove all items from this pharmacy"
                >
                  <Trash2 size={15} /> Clear Store Cart
                </button>
              </div>

              {/* Items List */}
              <div style={{ display: "flex", flexDirection: "column", gap: "1rem", marginBottom: "1.5rem" }}>
                {group.items.map((item) => (
                  <div
                    key={item.medicineId}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "0.9rem 1.15rem",
                      background: "var(--color-surface-2, #f8fafb)",
                      border: "1px solid var(--color-border, #e2eceb)",
                      borderRadius: "12px",
                      flexWrap: "wrap",
                      gap: "0.75rem"
                    }}
                  >
                    <div>
                      <div style={{ fontWeight: 800, fontSize: "1rem", color: "var(--color-text, #142422)", display: "flex", alignItems: "center", gap: "0.5rem" }}>
                        {item.brandName}
                        {item.requiresPrescription && (
                          <span style={{ fontSize: "0.72rem", color: "#c91c1c", background: "rgba(201, 28, 28, 0.1)", border: "1px solid rgba(201, 28, 28, 0.25)", padding: "0.15rem 0.45rem", borderRadius: "4px", fontWeight: 700 }}>
                            Rx
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "var(--color-text-secondary, #2f4847)", marginTop: "0.15rem" }}>
                        {item.genericName} • {item.dosageForm} ({item.strength})
                      </div>
                      <div style={{ fontSize: "0.85rem", color: "var(--color-primary, #0d7c6e)", fontWeight: 700, marginTop: "0.25rem" }}>
                        ৳{item.unitPrice} each
                      </div>
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "1.25rem" }}>
                      {/* Quantity selector */}
                      <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", background: "#ffffff", padding: "0.3rem 0.5rem", borderRadius: "8px", border: "1.5px solid var(--color-border, #e2eceb)" }}>
                        <button
                          onClick={() => updateQuantity(item.medicineId, pId, item.quantity - 1)}
                          style={{ background: "transparent", border: "none", color: "var(--color-text, #142422)", cursor: "pointer", padding: "0.2rem", display: "flex", alignItems: "center" }}
                        >
                          <Minus size={14} />
                        </button>
                        <span style={{ minWidth: "24px", textAlign: "center", fontWeight: 800, fontSize: "0.92rem", color: "var(--color-text, #142422)" }}>
                          {item.quantity}
                        </span>
                        <button
                          onClick={() => updateQuantity(item.medicineId, pId, item.quantity + 1)}
                          style={{ background: "transparent", border: "none", color: "var(--color-text, #142422)", cursor: "pointer", padding: "0.2rem", display: "flex", alignItems: "center" }}
                        >
                          <Plus size={14} />
                        </button>
                      </div>

                      <div style={{ minWidth: "70px", textAlign: "right", fontWeight: 800, fontSize: "1.05rem", color: "var(--color-text, #142422)" }}>
                        ৳{item.unitPrice * item.quantity}
                      </div>

                      <button
                        onClick={() => removeFromCart(item.medicineId, pId)}
                        style={{ background: "transparent", border: "none", color: "var(--color-text-muted, #47615f)", cursor: "pointer", padding: "0.3rem" }}
                        title="Remove item"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Prescription Warning / Upload */}
              {group.requiresPrescription && (
                <div
                  style={{
                    background: "rgba(201, 28, 28, 0.06)",
                    border: "1.5px solid rgba(201, 28, 28, 0.25)",
                    borderRadius: "12px",
                    padding: "1.15rem",
                    marginBottom: "1.5rem"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#c91c1c", fontWeight: 800, fontSize: "0.95rem", marginBottom: "0.4rem" }}>
                    <ShieldAlert size={18} /> Prescription Required for One or More Items
                  </div>
                  <p style={{ margin: "0 0 0.75rem 0", fontSize: "0.85rem", color: "var(--color-text-secondary, #2f4847)", lineHeight: 1.45 }}>
                    Please upload a clear photo of your doctor's prescription. Our pharmacist will verify this before dispensing.
                  </p>

                  <div style={{ display: "flex", alignItems: "center", gap: "1rem", flexWrap: "wrap" }}>
                    <label
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "0.5rem",
                        padding: "0.55rem 1.15rem",
                        borderRadius: "8px",
                        background: "rgba(201, 28, 28, 0.1)",
                        color: "#c91c1c",
                        fontSize: "0.85rem",
                        fontWeight: 700,
                        cursor: "pointer",
                        border: "1.5px dashed #c91c1c"
                      }}
                    >
                      <Upload size={15} /> Upload Prescription File
                      <input
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) => handleFileUpload(pId, e)}
                        style={{ display: "none" }}
                      />
                    </label>

                    {form.prescription_name && (
                      <span style={{ fontSize: "0.85rem", color: "#0f8a3c", fontWeight: 700, display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                        <FileText size={15} /> {form.prescription_name}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Checkout Form & Delivery Config */}
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "1.25rem", background: "var(--color-surface-2, #f8fafb)", border: "1px solid var(--color-border, #e2eceb)", padding: "1.35rem", borderRadius: "14px", marginBottom: "1.5rem" }}>
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--color-text-secondary, #2f4847)", marginBottom: "0.4rem" }}>
                    Recipient Full Name
                  </label>
                  <input
                    type="text"
                    value={form.recipient_name}
                    onChange={(e) => updateFormState(pId, { recipient_name: e.target.value })}
                    placeholder="Recipient's Name"
                    style={{ width: "100%", padding: "0.65rem", borderRadius: "8px", border: "1.5px solid var(--color-border, #e2eceb)", background: "#ffffff", color: "var(--color-text, #142422)", fontSize: "0.9rem" }}
                  />
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--color-text-secondary, #2f4847)", marginBottom: "0.4rem" }}>
                    Contact Mobile (+880)
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => updateFormState(pId, { phone: e.target.value })}
                    placeholder="017XXXXXXXX"
                    style={{ width: "100%", padding: "0.65rem", borderRadius: "8px", border: "1.5px solid var(--color-border, #e2eceb)", background: "#ffffff", color: "var(--color-text, #142422)", fontSize: "0.9rem" }}
                  />
                </div>

                <div style={{ gridColumn: "1 / -1" }}>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--color-text-secondary, #2f4847)", marginBottom: "0.4rem" }}>
                    Delivery Street Address / Floor / Flat
                  </label>
                  <input
                    type="text"
                    value={form.street}
                    onChange={(e) => updateFormState(pId, { street: e.target.value })}
                    placeholder="e.g., House 24, Road 3, Laxmipur, Rajshahi"
                    style={{ width: "100%", padding: "0.65rem", borderRadius: "8px", border: "1.5px solid var(--color-border, #e2eceb)", background: "#ffffff", color: "var(--color-text, #142422)", fontSize: "0.9rem" }}
                  />
                </div>

                {/* Delivery Type & Payment Method */}
                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--color-text-secondary, #2f4847)", marginBottom: "0.4rem" }}>
                    Fulfillment Method
                  </label>
                  <select
                    value={form.delivery_type}
                    onChange={(e) => updateFormState(pId, { delivery_type: e.target.value })}
                    style={{ width: "100%", padding: "0.65rem", borderRadius: "8px", border: "1.5px solid var(--color-border, #e2eceb)", background: "#ffffff", color: "var(--color-text, #142422)", fontSize: "0.9rem" }}
                  >
                    <option value="home_delivery">Home Delivery (Doorstep)</option>
                    <option value="pickup">Store Pickup (Collect at Pharmacy)</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "var(--color-text-secondary, #2f4847)", marginBottom: "0.4rem" }}>
                    Payment Method
                  </label>
                  <select
                    value={form.payment_method}
                    onChange={(e) => updateFormState(pId, { payment_method: e.target.value })}
                    style={{ width: "100%", padding: "0.65rem", borderRadius: "8px", border: "1.5px solid var(--color-border, #e2eceb)", background: "#ffffff", color: "var(--color-text, #142422)", fontSize: "0.9rem" }}
                  >
                    <option value="cash_on_delivery">Cash on Delivery (COD)</option>
                    <option value="bkash">bKash Mobile Banking</option>
                    <option value="nagad">Nagad Mobile Banking</option>
                    <option value="sslcommerz">SSLCOMMERZ (Cards & Net Banking)</option>
                  </select>
                </div>
              </div>

              {/* Price Breakdown & Place Order CTA */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
                <div style={{ fontSize: "0.9rem", color: "var(--color-text-secondary, #2f4847)", lineHeight: 1.6 }}>
                  <div>
                    Medicines Subtotal: <strong style={{ color: "var(--color-text, #142422)" }}>৳{group.subtotal}</strong>
                  </div>
                  <div>
                    Delivery Fee:{" "}
                    <strong style={{ color: "var(--color-text, #142422)" }}>
                      {effectiveDeliveryFee === 0 ? "FREE" : `৳${effectiveDeliveryFee}`}
                    </strong>
                  </div>
                  <div style={{ fontSize: "1.3rem", fontWeight: 800, color: "var(--color-primary, #0d7c6e)", marginTop: "0.25rem" }}>
                    Total to Pay: ৳{finalTotal}
                  </div>
                </div>

                <div>
                  {errorMsg && (
                    <div style={{ color: "#c91c1c", fontSize: "0.85rem", fontWeight: 600, marginBottom: "0.5rem", maxWidth: "350px", textAlign: "right" }}>
                      {errorMsg}
                    </div>
                  )}

                  <button
                    onClick={() => handlePlaceOrder(group)}
                    disabled={isPlacing}
                    style={{
                      padding: "0.85rem 2rem",
                      borderRadius: "10px",
                      border: "none",
                      background: "var(--color-primary, #0d7c6e)",
                      color: "#fff",
                      fontSize: "1rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      boxShadow: "0 4px 14px rgba(13, 124, 110, 0.3)"
                    }}
                  >
                    {isPlacing ? "Placing Order..." : `Place Order for ${group.pharmacyName}`}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* GUEST PATIENT REGISTRATION & OTP CHECKOUT MODAL */}
      {guestGroup && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: "600px", width: "92%" }}>
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "14px", borderBottom: "1px solid var(--color-border, #e2eceb)" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div style={{ width: "40px", height: "40px", borderRadius: "10px", background: "rgba(13,124,110,0.12)", color: "var(--color-primary, #0d7c6e)", display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Store size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 800, color: "var(--color-text, #142422)" }}>
                    {guestGroup.pharmacyName} Checkout
                  </h3>
                  <p style={{ margin: "2px 0 0 0", fontSize: "0.75rem", color: "var(--color-text-secondary, #2f4847)" }}>
                    Patient Quick Sign-in & Doorstep Delivery Details
                  </p>
                </div>
              </div>
              <button
                onClick={() => setGuestGroup(null)}
                style={{ background: "none", border: "none", color: "var(--color-text-muted, #5f7a78)", fontSize: "22px", cursor: "pointer", fontWeight: "bold" }}
              >
                &times;
              </button>
            </div>

            {/* Step 1: Guest Information */}
            {guestStep === "details" && (
              <form onSubmit={handleGuestSendOtp} style={{ margin: "18px 0", display: "flex", flexDirection: "column", gap: "12px" }}>
                <div style={{ padding: "10px 14px", borderRadius: "8px", background: "rgba(13,124,110,0.08)", border: "1px solid rgba(13,124,110,0.25)" }}>
                  <div style={{ fontSize: "0.82rem", fontWeight: 800, color: "var(--color-primary, #0d7c6e)" }}>
                    Guest Patient Sign-Up (নতুন রোগীর তথ্যাদি)
                  </div>
                  <div style={{ fontSize: "0.72rem", color: "var(--color-text-secondary, #2f4847)", marginTop: "2px" }}>
                    Please enter your Name, Phone Number, Gmail and Password. You will receive an instant SMS OTP to verify and place your medicine order.
                  </div>
                </div>

                {guestError && (
                  <div style={{ padding: "10px", borderRadius: "8px", background: "rgba(239,68,68,0.1)", color: "#dc2626", fontSize: "0.78rem" }}>
                    {guestError}
                  </div>
                )}

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-text, #142422)", display: "block", marginBottom: "4px" }}>
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g., Tanvir Hossain"
                      value={guestForm.name}
                      onChange={(e) => setGuestForm({ ...guestForm, name: e.target.value })}
                      style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", fontSize: "0.8rem", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-text, #142422)", display: "block", marginBottom: "4px" }}>
                      Mobile Number (মোবাইল নম্বর) *
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="01712345678"
                      value={guestForm.phone}
                      onChange={(e) => setGuestForm({ ...guestForm, phone: e.target.value })}
                      style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", fontSize: "0.8rem", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "10px" }}>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-text, #142422)", display: "block", marginBottom: "4px" }}>
                      Email / Gmail *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="patient@gmail.com"
                      value={guestForm.email}
                      onChange={(e) => setGuestForm({ ...guestForm, email: e.target.value })}
                      style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", fontSize: "0.8rem", boxSizing: "border-box" }}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-text, #142422)", display: "block", marginBottom: "4px" }}>
                      Password (ভবিষ্যতের লগইন পাসওয়ার্ড) *
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="At least 6 characters"
                      value={guestForm.password}
                      onChange={(e) => setGuestForm({ ...guestForm, password: e.target.value })}
                      style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", fontSize: "0.8rem", boxSizing: "border-box" }}
                    />
                  </div>
                </div>

                <div>
                  <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-text, #142422)", display: "block", marginBottom: "4px" }}>
                    Delivery Street Address in Rajshahi *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="House / Holding, Road, Landmark (e.g. Laxmipur Moor, near RMCH)"
                    value={guestForm.street}
                    onChange={(e) => setGuestForm({ ...guestForm, street: e.target.value })}
                    style={{ width: "100%", padding: "9px 12px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", fontSize: "0.8rem", boxSizing: "border-box" }}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end", gap: "10px", paddingTop: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setGuestGroup(null)}
                    style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", background: "#fff", fontSize: "0.8rem", cursor: "pointer", fontWeight: 600 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={guestLoading}
                    style={{ padding: "8px 22px", borderRadius: "8px", border: "none", background: "var(--color-primary, #0d7c6e)", color: "#fff", fontSize: "0.8rem", cursor: "pointer", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}
                  >
                    {guestLoading ? <Loader2 size={16} className="animate-spin" /> : <Smartphone size={16} />}
                    Send OTP Verification Code
                  </button>
                </div>
              </form>
            )}

            {/* Step 2: OTP Verification */}
            {guestStep === "otp" && (
              <form onSubmit={handleGuestVerifyOtp} style={{ margin: "18px 0", display: "flex", flexDirection: "column", gap: "14px" }}>
                <div style={{ textAlign: "center" }}>
                  <div style={{ width: "44px", height: "44px", borderRadius: "50%", background: "rgba(13,124,110,0.12)", color: "var(--color-primary, #0d7c6e)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 8px auto" }}>
                    <KeyRound size={22} />
                  </div>
                  <h4 style={{ margin: "0 0 4px 0", fontSize: "0.95rem", fontWeight: 800, color: "var(--color-text, #142422)" }}>
                    Enter Verification OTP
                  </h4>
                  <p style={{ margin: 0, fontSize: "0.75rem", color: "var(--color-text-secondary, #2f4847)" }}>
                    Sent to <strong style={{ color: "var(--color-text, #142422)" }}>{guestForm.phone}</strong> & <strong style={{ color: "var(--color-text, #142422)" }}>{guestForm.email}</strong>.
                  </p>
                </div>

                {guestError && (
                  <div style={{ padding: "10px", borderRadius: "8px", background: "rgba(239,68,68,0.1)", color: "#dc2626", fontSize: "0.78rem" }}>
                    {guestError}
                  </div>
                )}

                <div>
                  <label style={{ fontSize: "0.75rem", fontWeight: 700, color: "var(--color-text, #142422)", display: "block", marginBottom: "6px", textAlign: "center" }}>
                    6-digit Verification Code:
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    autoFocus
                    placeholder="123456"
                    value={guestOtp}
                    onChange={(e) => setGuestOtp(e.target.value.replace(/\D/g, ""))}
                    style={{
                      width: "180px", margin: "0 auto", display: "block", textAlign: "center",
                      fontFamily: "monospace", fontSize: "1.4rem", fontWeight: 800, letterSpacing: "6px",
                      padding: "8px", borderRadius: "8px", border: "2px solid var(--color-primary, #0d7c6e)",
                      background: "var(--color-surface, #ffffff)", color: "var(--color-text, #142422)", outline: "none"
                    }}
                  />
                </div>

                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "8px" }}>
                  <button
                    type="button"
                    onClick={() => setGuestStep("details")}
                    style={{ padding: "8px 16px", borderRadius: "8px", border: "1px solid var(--color-border, #e2eceb)", background: "#fff", fontSize: "0.8rem", cursor: "pointer", fontWeight: 600 }}
                  >
                    Change Details
                  </button>
                  <button
                    type="submit"
                    disabled={guestLoading || guestOtp.length !== 6}
                    style={{ padding: "8px 22px", borderRadius: "8px", border: "none", background: "var(--color-primary, #0d7c6e)", color: "#fff", fontSize: "0.8rem", cursor: "pointer", fontWeight: 700, display: "flex", alignItems: "center", gap: "6px" }}
                  >
                    {guestLoading ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />}
                    Verify & Confirm Order
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
