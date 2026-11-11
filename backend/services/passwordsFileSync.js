const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");
const User = require("../models/User");

const PASSWORDS_FILE_PATH = path.resolve(__dirname, "../../passwords.md");

/**
 * Determine the password representation string
 */
function getPasswordStatus(user) {
  if (!user.password) {
    return "OTP-Only (No password set)";
  }
  if (typeof user.password === "string" && (user.password.startsWith("$2a$") || user.password.startsWith("$2b$") || user.password.startsWith("$2y$"))) {
    return "HASHED (not recoverable) (bcrypt)";
  }
  if (typeof user.password === "string" && user.password.startsWith("$argon2")) {
    return "HASHED (not recoverable) (argon2)";
  }
  return "HASHED (not recoverable)";
}

/**
 * Generates the complete Markdown content for passwords.md
 */
async function generateFullPasswordsMarkdown(customUsers = null) {
  let users = customUsers;
  if (!users) {
    if (mongoose.connection.readyState === 1) {
      users = await User.find().select("+password").sort({ createdAt: 1 }).lean();
    } else {
      return null;
    }
  }

  let bcryptCount = 0;
  let otpCount = 0;
  const roleCounts = {};

  users.forEach(u => {
    const role = u.role || "patient";
    roleCounts[role] = (roleCounts[role] || 0) + 1;
    if (u.password && (u.password.startsWith("$2") || u.password.startsWith("$argon2"))) {
      bcryptCount++;
    } else {
      otpCount++;
    }
  });

  const generatedAt = new Date().toISOString();

  let md = `# Niramoy Healthcare — User Information & Password Inventory

> **SECURITY & PRIVACY NOTICE**: This is a local-only administrative reference document. It is listed in \`.gitignore\` and must **NEVER** be committed or pushed to any remote repository. Per the platform's security policy, plaintext passwords are never collected, guessed, or stored. Passwords stored in MongoDB are irreversibly hashed with bcrypt (cost factor 12) and marked as \`HASHED (not recoverable)\`.

---

## 1. Database Accounts & Password Inventory Table

<!-- BEGIN_ACCOUNT_INVENTORY_TABLE -->
### Overview Metrics
| Metric | Count | Details |
| :--- | :---: | :--- |
| **Total Registered Accounts** | **${users.length}** | Discovered from live MongoDB Atlas \`users\` collection |
| **Password Protected (Hashed)** | **${bcryptCount}** | Stored as irreversible bcrypt salt-work-factor-12 hashes |
| **OTP-Only Authentication** | **${otpCount}** | Verified via WhatsApp/SMS/Email OTP (no password set) |
| **Super Administrators** | **${roleCounts.super_admin || 0}** | Root access & system auditing |
| **Hospital Administrators** | **${roleCounts.hospital_admin || 0}** | Hospital facility management |
| **Doctors** | **${roleCounts.doctor || 0}** | Registered medical practitioners |
| **Pharmacy Owners** | **${roleCounts.pharmacy_owner || 0}** | Pharmacy & medicine inventory management |
| **Patients** | **${roleCounts.patient || 0}** | Registered healthcare consumers |
| **Ambulance Operators** | **${roleCounts.ambulance_op || 0}** | Emergency dispatchers & drivers |
| **Last Synchronized** | \`${generatedAt}\` | Automatic local database sync |

### All Registered Users & Password Information

| # | Name | Username / Identifier | Email | Phone | Role | Status | Password Information | User ID | Registered At |
| :-: | :--- | :--- | :--- | :--- | :--- | :-: | :--- | :--- | :-: |
`;

  users.forEach((u, idx) => {
    const id = String(u._id);
    const name = (u.name || "User").replace(/\|/g, "-");
    const identifier = (u.admin_username || u.email || u.phone || id).replace(/\|/g, "-");
    const email = u.email ? u.email.replace(/\|/g, "-") : "—";
    const phone = u.phone ? u.phone.replace(/\|/g, "-") : "—";
    const role = (u.role || "patient").replace(/\|/g, "-");
    const status = u.is_active === false ? "Inactive" : "Active";
    const pwStatus = getPasswordStatus(u);
    const regDate = u.createdAt ? new Date(u.createdAt).toISOString().split("T")[0] : "—";

    md += `| ${idx + 1} | ${name} | \`${identifier}\` | ${email} | ${phone} | \`${role}\` | ${status} | **${pwStatus}** | \`${id}\` | ${regDate} |\n`;
  });

  md += `<!-- END_ACCOUNT_INVENTORY_TABLE -->

---

## 2. Zero Plaintext Password Policy

- **Mandatory Password Hashing**: Plaintext passwords must **NEVER** be collected, logged, cached, stored in the database, or included in test fixtures.
- **Algorithm**: All passwords stored in MongoDB are irreversibly hashed using **bcrypt** with a salt work factor of 12 (enforced automatically in \`backend/models/User.js\` via the Mongoose \`pre("save")\` hook).
- **Schema Protection**: The \`password\` field in \`User\` is configured with \`select: false\`. It is never returned in default queries.
- **Serialization Sanitization**: The \`toJSON()\` method on \`User\` and \`AccountInventory\` explicitly executes \`delete obj.password\` before any JSON response leaves the server.
- **Log Privacy**: Application logs, audit logs, and console traces must **NEVER** print password candidates, authorization tokens, or raw OTP codes.

---

## 3. Secure Account Inventory Architecture

Niramoy maintains an administrative account inventory designed for compliance auditing, role verification, and access monitoring.

### Architecture & Key Locations

| Component | File Location | Responsibility |
| :--- | :--- | :--- |
| **User Model** | \`backend/models/User.js\` | Core authentication model with bcrypt pre-save hashing & profile completion |
| **Account Inventory Model** | \`backend/models/AccountInventory.js\` | Non-sensitive account registry for audit logs and lifecycle tracking |
| **Inventory Service** | \`backend/services/accountInventoryService.js\` | Idempotent event recorder (\`recordAccount\`, \`recordPasswordChange\`, \`syncExistingAccounts\`) |
| **Markdown File Sync** | \`backend/services/passwordsFileSync.js\` | Automatically exports and updates this \`passwords.md\` file locally |
| **Inventory Controller** | \`backend/controllers/accountInventoryController.js\` | RBAC-restricted listing, search, sync, and safe CSV export |
| **OTP Verification Model** | \`backend/models/OtpVerification.js\` | Cryptographic OTP hashes (SHA-256) with TTL auto-expiration |
| **Admin Auth Controller** | \`backend/controllers/adminAuthController.js\` | Privileged login with brute-force lockout and session versioning |
| **Admin Console Routes** | \`backend/routes/admin.js\` | Server-side role-based authorization (\`super_admin\`, \`compliance_auditor\`) |

### Accessing the Account Inventory via API

Access to the account inventory is restricted to authenticated users holding the \`super_admin\` or \`compliance_auditor\` role.

1. **Authentication**: Authenticate via the dedicated admin login endpoint:
   - \`POST /api/admin/auth/login\`
   - Request Body: \`{ "email": "ADMIN_EMAIL", "password": "ADMIN_PASSWORD" }\`
   - Response: Returns a signed JWT token containing \`isAdmin: true\` and active \`sessionVersion\`.

2. **Listing Accounts (Paginated & Filtered)**:
   - \`GET /api/admin/account-inventory\`
   - Headers: \`Authorization: Bearer <ADMIN_JWT_TOKEN>\`
   - Query Parameters: \`page\`, \`limit\`, \`role\`, \`status\`, \`search\`
   - Payload Returned: Non-sensitive account metadata only (ID, identifier, role, status, timestamps, event history). Never includes passwords or hashes.

3. **Synchronizing Database Accounts**:
   - \`POST /api/admin/account-inventory/sync\`
   - Headers: \`Authorization: Bearer <ADMIN_JWT_TOKEN>\` (requires \`super_admin\`)
   - Traverses active MongoDB \`User\` collection and upserts all discovered accounts into the inventory.

4. **Administrative Metadata Export**:
   - \`GET /api/admin/account-inventory/export\`
   - Headers: \`Authorization: Bearer <ADMIN_JWT_TOKEN>\`
   - Generates a UTF-8 CSV containing non-sensitive account metadata with formula injection sanitization.

---

## 4. Environment Variable Configuration

All environment configuration must be managed through local \`.env\` files that are strictly excluded from Git tracking.

### Initial Setup Procedure

1. In the repository root:
   - Review \`.env.example\` templates in root, \`backend/.env.example\`, and \`frontend/.env.example\`.
2. Create local copies:
   \`\`\`bash
   cp backend/.env.example backend/.env
   cp frontend/.env.example frontend/.env.local
   \`\`\`
3. Populate with local or deployment credentials:
   - **\`MONGO_URI\`**: Standard MongoDB connection string (\`mongodb+srv://...\`).
   - **\`JWT_SECRET\`**: High-entropy cryptographic random string (minimum 64 characters).
   - **\`JWT_EXPIRES_IN\`**: Token expiration duration (default: \`7d\`).
   - **\`ADMIN_TOKEN_EXPIRES_IN\`**: Admin token lifetime (default: \`4h\`).
   - **\`SMTP_USER\`** & **\`SMTP_PASS\`**: SMTP credentials for email OTP dispatch.
   - **\`VITE_API_BASE_URL\`** (Frontend): Backend API URL (\`http://localhost:5000/api\` for development).
4. Verify that \`.env\` and \`.env.local\` are ignored:
   \`\`\`bash
   git status --ignored
   \`\`\`

---

## 5. Secure Password Reset Procedures

### Self-Service Password Reset (Verified OTP)
1. **Step 1: Request Reset Code**: \`POST /api/auth/forgot-password\` with email or Bangladeshi mobile number.
2. **Step 2: Verify Reset Code**: \`POST /api/auth/verify-forgot-otp\` with 6-digit code.
3. **Step 3: Set New Password**: \`POST /api/auth/reset-password\` with reset token and new password.

### Secret Scanning & Git Leak Prevention
- **Pre-commit Hook**: Installed at \`.git/hooks/pre-commit\` and executed via \`backend/scripts/preCommitSecurityScan.js\`.
- **Manual Verification Commands**:
  \`\`\`bash
  # Verify passwords.md is ignored
  git check-ignore -v passwords.md

  # Verify passwords.md is not tracked in Git index
  git ls-files --error-unmatch passwords.md

  # Re-sync passwords.md from database
  npm run sync:passwords

  # Run security scan manually
  npm run security:scan
  \`\`\`
`;

  return md;
}

/**
 * Updates or rewrites the live account inventory inside passwords.md
 */
async function syncPasswordsMarkdownFile(customUsers = null) {
  try {
    const fullContent = await generateFullPasswordsMarkdown(customUsers);
    if (!fullContent) return false;

    fs.writeFileSync(PASSWORDS_FILE_PATH, fullContent, "utf8");
    return true;
  } catch (err) {
    console.warn(`[passwordsFileSync] Notice: Could not update passwords.md: ${err.message}`);
    return false;
  }
}

/**
 * Trigger asynchronous sync in background without blocking request
 */
function triggerBackgroundPasswordsSync() {
  setImmediate(() => {
    syncPasswordsMarkdownFile().catch(err => {
      console.warn(`[passwordsFileSync] Background sync error: ${err.message}`);
    });
  });
}

module.exports = {
  getPasswordStatus,
  generateFullPasswordsMarkdown,
  syncPasswordsMarkdownFile,
  triggerBackgroundPasswordsSync,
  PASSWORDS_FILE_PATH
};
