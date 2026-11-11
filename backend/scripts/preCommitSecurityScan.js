#!/usr/bin/env node
/**
 * Niramoy Healthcare - Git Pre-Commit Security Guard
 * Scans staged changes to block credential leaks, sensitive local notes (passwords.md),
 * unallowed environment files, private keys, and hardcoded secrets.
 */

const { execSync } = require("child_process");
const path = require("path");

function runCommand(cmd) {
  try {
    return execSync(cmd, { encoding: "utf8", stdio: ["pipe", "pipe", "pipe"] }).trim();
  } catch {
    return "";
  }
}

function scan() {
  console.log("🔒 Running Niramoy Pre-Commit Security & Credential Leak Scan...");

  // 1. Get staged filenames
  const stagedFilesOutput = runCommand("git diff --cached --name-only");
  if (!stagedFilesOutput) {
    console.log("✅ No staged files found to commit.");
    process.exit(0);
  }

  const stagedFiles = stagedFilesOutput.split(/\r?\n/).map(f => f.trim()).filter(Boolean);
  const violations = [];

  // Allowed template files
  const allowedTemplates = new Set([
    ".env.example",
    "backend/.env.example",
    "backend/.env.admin.example",
    "backend/.env.portal.example",
    "frontend/.env.example"
  ]);

  // 2. Check forbidden file patterns
  for (const file of stagedFiles) {
    const normalized = file.replace(/\\/g, "/");
    const basename = path.basename(normalized).toLowerCase();

    // Block passwords.md and variants
    if (basename === "passwords.md" || basename.includes("passwords.md") || basename === "security_notes.local.md") {
      violations.push(`[BLOCKED FILE] Sensitive local documentation staged: "${file}". This file must NEVER be committed to Git.`);
    }

    // Block environment secret files (except safe templates)
    if ((basename.startsWith(".env") || basename.endsWith(".env")) && !allowedTemplates.has(normalized)) {
      violations.push(`[BLOCKED FILE] Environment secret file staged: "${file}". Only safe .env.example templates may be tracked.`);
    }

    // Block private certificates and keys
    if (/\.(pem|key|p12|pfx|pkcs12)$/i.test(basename)) {
      violations.push(`[BLOCKED FILE] Cryptographic key or certificate staged: "${file}".`);
    }

    // Block credential exports & database dumps
    if (/credential-export|database-dump|account-inventory-.*\.csv/i.test(basename)) {
      violations.push(`[BLOCKED FILE] Exported database dump or credential artifact staged: "${file}".`);
    }
  }

  // 3. Check staged content diff for real secret patterns
  const stagedDiff = runCommand("git diff --cached -U0");
  if (stagedDiff) {
    const diffLines = stagedDiff.split(/\r?\n/);
    const addedLines = diffLines.filter(line => line.startsWith("+") && !line.startsWith("+++"));

    for (const line of addedLines) {
      // Check private key headers
      if (/-----BEGIN\s+(?:[A-Z0-9_-]+\s+)?PRIVATE\s+KEY-----/i.test(line)) {
        violations.push("[LEAK DETECTED] Private key block detected in staged code diff.");
        break;
      }

      // Check AWS Access Key IDs
      if (/\bAKIA[0-9A-Z]{16}\b/.test(line)) {
        violations.push("[LEAK DETECTED] AWS Access Key pattern detected in staged code diff.");
        break;
      }

      // Check live Mongo URI with non-placeholder user:pass
      const mongoMatch = line.match(/mongodb(?:\+srv)?:\/\/([^:]+):([^@]+)@/i);
      if (mongoMatch) {
        const user = mongoMatch[1];
        const pass = mongoMatch[2];
        const isPlaceholder = user.includes("<") || pass.includes("<") || user === "username" || pass === "password" || user === "user";
        if (!isPlaceholder) {
          violations.push("[LEAK DETECTED] Live MongoDB connection string with credentials detected in staged code diff.");
          break;
        }
      }
    }
  }

  // 4. Output results
  if (violations.length > 0) {
    console.error("\n========================================================");
    console.error("❌ COMMIT REJECTED: Security violations found!");
    console.error("========================================================\n");
    for (const v of violations) {
      console.error(`  ⚠️  ${v}`);
    }
    console.error("\nRemediation:");
    console.error("  1. Remove sensitive files from staging: git reset HEAD <file>");
    console.error("  2. Ensure sensitive files are in .gitignore");
    console.error("  3. Never commit real credentials, passwords, or keys.\n");
    process.exit(1);
  }

  console.log("✅ Security scan passed! No credentials or sensitive files detected.");
  process.exit(0);
}

if (require.main === module) {
  scan();
}

module.exports = { scan };
