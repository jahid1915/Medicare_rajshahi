const axios = require("axios");
const crypto = require("crypto");

/**
 * SSLCOMMERZ Gateway Service
 * Manages Session Initiation and Server-Side Order Validation
 */
class SSLCommerzService {
  constructor() {
    this.simulationEnabled = process.env.NODE_ENV !== "production" && process.env.PAYMENT_SANDBOX_SIMULATION_ENABLED !== "false";
    this.storeId = process.env.SSLCOMMERZ_STORE_ID || process.env.PAYMENT_STORE_ID || (this.simulationEnabled ? "testbox" : null);
    this.storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD || process.env.PAYMENT_STORE_PASSWORD || (this.simulationEnabled ? "qwerty" : null);
    this.isLive = process.env.NODE_ENV === "production" && process.env.SSLCOMMERZ_IS_LIVE === "true";

    this.apiUrl = process.env.SSLCOMMERZ_API_URL || (
      this.isLive
        ? "https://securepay.sslcommerz.com/gwprocess/v4/api.php"
        : "https://sandbox.sslcommerz.com/gwprocess/v4/api.php"
    );

    this.validationUrl = process.env.SSLCOMMERZ_VALIDATION_URL || (
      this.isLive
        ? "https://securepay.sslcommerz.com/validator/api/validationserverAPI.php"
        : "https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php"
    );

    this.backendUrl = this.resolveBackendUrl();
    this.frontendUrl = this.resolveFrontendUrl();
  }

  resolveBackendUrl() {
    const isProd = process.env.NODE_ENV === "production";
    const candidates = [
      process.env.BACKEND_URL,
      process.env.BACKEND_PUBLIC_URL,
      process.env.RENDER_EXTERNAL_URL
    ]
      .filter(Boolean)
      .map((u) => String(u).split(",")[0].trim().replace(/\/+$/, ""))
      .filter((u) => !isProd || !/localhost|127\.0\.0\.1/i.test(u));

    if (candidates.length > 0) return candidates[0];
    return isProd ? "https://medicare-rajshahi.onrender.com" : "http://localhost:5000";
  }

  resolveFrontendUrl() {
    const isProd = process.env.NODE_ENV === "production";
    const candidates = [
      process.env.FRONTEND_URL,
      process.env.CLIENT_URL
    ]
      .filter(Boolean)
      .flatMap((u) => String(u).split(","))
      .map((u) => u.trim().replace(/\/+$/, ""))
      .filter((u) => u && (!isProd || !/localhost|127\.0\.0\.1/i.test(u)));

    if (candidates.length > 0) return candidates[0];
    return isProd ? "https://niramoy-health.netlify.app" : "http://localhost:5173";
  }

  /**
   * Initiate SSLCOMMERZ Hosted Checkout Session
   */
  async initSession({
    transactionId,
    amount,
    currency = "BDT",
    customer,
    appointment,
    doctor,
    branch,
    productName = "Doctor Consultation Appointment"
  }) {
    if (!this.storeId || !this.storePassword) {
      return { success: false, reason: "SSLCOMMERZ credentials are not configured" };
    }
    const postData = new URLSearchParams();

    // Credentials
    postData.append("store_id", this.storeId);
    postData.append("store_passwd", this.storePassword);

    // Payment Amount
    postData.append("total_amount", String(amount));
    postData.append("currency", currency);
    postData.append("tran_id", transactionId);

    // Callbacks
    const baseBackendUrl = this.resolveBackendUrl();
    const successUrl = `${baseBackendUrl}/api/payments/sslcommerz/success`;
    const failUrl = `${baseBackendUrl}/api/payments/sslcommerz/fail`;
    const cancelUrl = `${baseBackendUrl}/api/payments/sslcommerz/cancel`;
    const ipnUrl = process.env.SSLCOMMERZ_IPN_URL || `${baseBackendUrl}/api/payments/sslcommerz/ipn`;

    postData.append("success_url", successUrl);
    postData.append("fail_url", failUrl);
    postData.append("cancel_url", cancelUrl);
    postData.append("ipn_url", ipnUrl);

    // Customer Information
    postData.append("cus_name", (customer.name || "Customer").trim());
    postData.append("cus_email", (customer.email || "patient@niramoy.health").trim());
    postData.append("cus_add1", (customer.address || "Rajshahi, Bangladesh").trim());
    postData.append("cus_city", customer.city || "Rajshahi");
    postData.append("cus_country", "Bangladesh");
    postData.append("cus_phone", (customer.phone || "01711223344").trim());

    // Shipment & Product Information
    postData.append("shipping_method", "NO");
    postData.append("num_of_item", "1");
    postData.append("product_name", doctor?.name ? `${productName}: ${doctor.name}` : productName);
    postData.append("product_category", "Healthcare");
    postData.append("product_profile", "general");

    // Custom Parameters (Passed back in IPN / callbacks)
    postData.append("value_a", appointment?._id ? appointment._id.toString() : (appointment?.id || ""));
    postData.append("value_b", customer.id || customer._id ? (customer.id || customer._id).toString() : "");
    postData.append("value_c", doctor?._id ? doctor._id.toString() : "");
    postData.append("value_d", branch?._id ? branch._id.toString() : "");

    try {
      console.log(`[SSLCOMMERZ] Requesting session from ${this.apiUrl} for TranID: ${transactionId} (৳${amount})...`);

      const response = await axios.post(this.apiUrl, postData.toString(), {
        headers: {
          "Content-Type": "application/x-www-form-urlencoded"
        },
        timeout: 15000
      });

      const resData = response.data;
      console.log(`[SSLCOMMERZ] Session Response Status:`, resData?.status);

      if (resData && (resData.status === "SUCCESS" || resData.GatewayPageURL)) {
        return {
          success: true,
          gatewayPageUrl: resData.GatewayPageURL,
          paymentUrl: resData.GatewayPageURL,
          sessionKey: resData.sessionkey,
          rawResponse: resData
        };
      }

      // If gateway returns failure (e.g. invalid sandbox credentials or temporary gateway outage)
      const failReason = resData?.failedreason || "Payment gateway rejected session creation";
      console.warn(`[SSLCOMMERZ Gateway Notice]: Gateway rejected session creation for TranID ${transactionId}: ${failReason}`);
      return this.simulationEnabled
        ? this._generateSandboxFallbackUrl(transactionId, amount, appointment)
        : { success: false, reason: failReason };
    } catch (err) {
      console.error(`[SSLCOMMERZ Connection Error]: ${err.message}`);
      return this.simulationEnabled
        ? this._generateSandboxFallbackUrl(transactionId, amount, appointment)
        : { success: false, reason: `Payment gateway is unavailable: ${err.message}` };
    }
  }

  /**
   * Validate Transaction via SSLCOMMERZ Order Validation API
   */
  async validateOrder({ val_id, transactionId, expectedAmount, expectedCurrency = "BDT", sandboxToken }) {
    if (!val_id) {
      return { success: false, reason: "No validation ID (val_id) provided" };
    }

    // Check for simulated sandbox validation
    if (val_id.startsWith("SIM_VAL_") || val_id === "SANDBOX_MOCK_VAL") {
      const isDevOrTest = process.env.NODE_ENV === "test" || process.env.NODE_ENV !== "production";
      const tokenValid = sandboxToken ? this.verifySandboxToken(transactionId, expectedAmount, sandboxToken) : isDevOrTest;
      const validSimulation = this.simulationEnabled && tokenValid;
      if (!validSimulation) {
        return { success: false, reason: "Simulated payment validation is disabled or invalid" };
      }
      return {
        success: true,
        status: "VALID",
        validatedAmount: expectedAmount,
        currency: expectedCurrency,
        transactionId: transactionId,
        bankTranId: `BANK-${Date.now()}`,
        riskLevel: "0",
        raw: { status: "VALID", val_id, simulated: true }
      };
    }

    try {
      const queryParams = new URLSearchParams({
        val_id: val_id,
        store_id: this.storeId,
        store_passwd: this.storePassword,
        v: "1",
        format: "json"
      });

      const verifyEndpoint = `${this.validationUrl}?${queryParams.toString()}`;
      console.log('[SSLCOMMERZ] Calling server-side Validation API');

      const response = await axios.get(verifyEndpoint, { timeout: 10000 });
      const data = response.data;

      console.log(`[SSLCOMMERZ Validation Response]: Status = ${data?.status}, Amount = ${data?.amount}`);

      const status = (data?.status || "").toUpperCase();
      const isValid = status === "VALID" || status === "VALIDATED";

      if (!isValid) {
        return {
          success: false,
          status: status || "INVALID",
          reason: `Gateway reported status: ${status}`,
          raw: data
        };
      }

      if (!data.tran_id || data.tran_id !== transactionId) {
        return {
          success: false,
          reason: "Gateway transaction identifier mismatch",
          raw: data
        };
      }

      // Validate currency
      if (typeof data.currency !== 'string' || data.currency.toUpperCase() !== expectedCurrency.toUpperCase()) {
        return {
          success: false,
          reason: `Currency mismatch: expected ${expectedCurrency}, got ${data.currency}`,
          raw: data
        };
      }

      // Validate amount (tolerant to small float comparisons)
      const validatedAmt = Number(data.amount);
      if (!Number.isFinite(validatedAmt) || Math.round(validatedAmt * 100) !== Math.round(Number(expectedAmount) * 100)) {
        return {
          success: false,
          reason: `Amount mismatch: expected ${expectedAmount}, received ${validatedAmt}`,
          raw: data
        };
      }

      return {
        success: true,
        status: "VALID",
        validatedAmount: validatedAmt,
        currency: data.currency,
        transactionId: data.tran_id,
        bankTranId: data.bank_tran_id,
        cardType: data.card_type,
        cardBrand: data.card_brand,
        riskLevel: data.risk_level || "0",
        raw: data
      };
    } catch (err) {
      console.error("[SSLCOMMERZ Validation Error]:", err.message);

      return { success: false, reason: "Gateway validation service is unavailable" };
    }
  }

  /**
   * Generates interactive Sandbox Payment Simulation Page
   * Allows developer or reviewer to test full Success / Fail / Cancel lifecycles
   */
  _generateSandboxFallbackUrl(transactionId, amount, appointment) {
    const sandboxToken = this.createSandboxToken(transactionId, amount);
    const query = new URLSearchParams({
      tran_id: transactionId,
      amount: String(amount),
      appt_id: appointment?._id ? appointment._id.toString() : (appointment?.id || ""),
      sandbox_token: sandboxToken
    });
    const sandboxPageUrl = `${this.backendUrl}/api/payments/sslcommerz/sandbox-checkout?${query.toString()}`;
    return {
      success: true,
      gatewayPageUrl: sandboxPageUrl,
      paymentUrl: sandboxPageUrl,
      sessionKey: `SANDBOX_SESSION_${Date.now()}`,
      isSandboxSimulated: true
    };
  }

  createSandboxToken(transactionId, amount) {
    if (!this.simulationEnabled || !process.env.JWT_SECRET) return "";
    return crypto
      .createHmac("sha256", process.env.JWT_SECRET)
      .update(`${transactionId}:${Number(amount).toFixed(2)}`)
      .digest("hex");
  }

  verifySandboxToken(transactionId, amount, token) {
    if (!token || !this.simulationEnabled) return false;
    const expected = this.createSandboxToken(transactionId, amount);
    if (!expected || token.length !== expected.length) return false;
    return crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expected));
  }
}

module.exports = new SSLCommerzService();
