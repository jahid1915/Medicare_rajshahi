/**
 * Asia/Dhaka calendar-date expiry utilities for Niramoy Pharmacy Inventory.
 * Uses calendar dates in Asia/Dhaka (UTC+6) rather than approximate millisecond offsets.
 */

const DHAKA_TIMEZONE = "Asia/Dhaka";

const dhakaFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: DHAKA_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/**
 * Convert any Date or date-string into a UTC midnight Date representing its Asia/Dhaka calendar day.
 */
function toDhakaCalendarDate(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return null;
  const parts = dhakaFormatter.formatToParts(d);
  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Compute remaining calendar days from today (Asia/Dhaka) to expiryDate (Asia/Dhaka).
 * Returns null if expiryDate is missing/invalid.
 */
function getRemainingCalendarDays(expiryDate, referenceDate = new Date()) {
  if (!expiryDate) return null;
  const expCal = toDhakaCalendarDate(expiryDate);
  const todayCal = toDhakaCalendarDate(referenceDate);
  if (!expCal || !todayCal) return null;
  return Math.round((expCal.getTime() - todayCal.getTime()) / 86400000);
}

/**
 * Classify batch expiry according to the exact Niramoy milestone table:
 * - > 30 days: safe ("Safe")
 * - == 30 days: warning_30 ("30-Day Warning")
 * - 16..29 days: expiring_soon ("Expiring Soon")
 * - == 15 days: critical_15 ("Critical Warning")
 * - 1..14 days: urgent ("Urgent")
 * - <= 0 days: expired ("Expired")
 */
function classifyExpiryStatus(expiryDate, referenceDate = new Date()) {
  const remainingDays = getRemainingCalendarDays(expiryDate, referenceDate);
  if (remainingDays === null) {
    return {
      code: "no_expiry",
      label: "No Expiry Set",
      severity: "none",
      remainingDays: null,
      isExpired: false,
      milestone: null
    };
  }
  if (remainingDays <= 0) {
    return {
      code: "expired",
      label: "Expired",
      severity: "expired",
      remainingDays,
      isExpired: true,
      milestone: "expired"
    };
  }
  if (remainingDays <= 14) {
    return {
      code: "urgent",
      label: "Urgent",
      severity: "critical",
      remainingDays,
      isExpired: false,
      milestone: null
    };
  }
  if (remainingDays === 15) {
    return {
      code: "critical_15",
      label: "Critical Warning",
      severity: "critical",
      remainingDays,
      isExpired: false,
      milestone: "15_day"
    };
  }
  if (remainingDays <= 29) {
    return {
      code: "expiring_soon",
      label: "Expiring Soon",
      severity: "warning",
      remainingDays,
      isExpired: false,
      milestone: null
    };
  }
  if (remainingDays === 30) {
    return {
      code: "warning_30",
      label: "30-Day Warning",
      severity: "warning",
      remainingDays,
      isExpired: false,
      milestone: "30_day"
    };
  }
  return {
    code: "safe",
    label: "Safe",
    severity: "safe",
    remainingDays,
    isExpired: false,
    milestone: null
  };
}

/**
 * Determine which notification milestone(s) a batch qualifies for today.
 * Includes missed-milestone recovery (e.g. if server slept on day 30, day 29 still catches 30_day
 * if not yet sent; if server slept on day 15, days 1..14 still catch 15_day if not yet sent).
 */
function resolveDueMilestones(expiryDate, referenceDate = new Date()) {
  const remainingDays = getRemainingCalendarDays(expiryDate, referenceDate);
  if (remainingDays === null) return [];
  if (remainingDays <= 0) return ["expired"];
  if (remainingDays <= 15) return ["15_day"];
  if (remainingDays <= 30) return ["30_day"];
  return [];
}

function formatDhakaDate(input) {
  if (!input) return "—";
  const d = new Date(input);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: DHAKA_TIMEZONE,
    day: "numeric",
    month: "long",
    year: "numeric"
  }).format(d);
}

/**
 * Parse flexible date inputs such as YYYY-MM-DD, DD/MM/YYYY, MM/YYYY, DEC 2027, 12/2027.
 * For month/year-only strings (e.g. "12/2027" or "DEC 2027"):
 * - asEndOfMonth = true (default for EXP) -> last day of that month
 * - asEndOfMonth = false (for MFG) -> 1st day of that month
 */
function parseFlexibleMedicineDate(raw, { asEndOfMonth = true } = {}) {
  if (!raw) return null;
  if (raw instanceof Date) {
    return Number.isNaN(raw.getTime()) ? null : raw;
  }
  const str = String(raw).trim();
  if (!str || /^not\s*detected$/i.test(str)) return null;

  // YYYY-MM-DD
  let m = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
  if (m) {
    const [, y, mo, d] = m.map(Number);
    if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) {
      return new Date(Date.UTC(y, mo - 1, d, 12, 0, 0));
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY
  m = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})$/);
  if (m) {
    const [, first, second, y] = m.map(Number);
    if (second >= 1 && second <= 12 && first >= 1 && first <= 31) {
      return new Date(Date.UTC(y, second - 1, first, 12, 0, 0));
    }
  }

  // MM/YYYY or MM-YYYY or MM/YY
  m = str.match(/^(\d{1,2})[-/](\d{2,4})$/);
  if (m) {
    const mo = Number(m[1]);
    let y = Number(m[2]);
    if (y < 100) y += 2000;
    if (mo >= 1 && mo <= 12) {
      const day = asEndOfMonth ? new Date(Date.UTC(y, mo, 0)).getUTCDate() : 1;
      return new Date(Date.UTC(y, mo - 1, day, 12, 0, 0));
    }
  }

  // Month name + year: "DEC 2027", "December 2027", "JAN-26", "2027-DEC"
  const months = {
    jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
    may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
  };
  m = str.match(/^([a-zA-Z]{3,9})[\s.,-]+(\d{2,4})$/);
  if (m) {
    const mo = months[m[1].toLowerCase()];
    let y = Number(m[2]);
    if (y < 100) y += 2000;
    if (mo) {
      const day = asEndOfMonth ? new Date(Date.UTC(y, mo, 0)).getUTCDate() : 1;
      return new Date(Date.UTC(y, mo - 1, day, 12, 0, 0));
    }
  }

  // Fallback native ISO parse (only when string looks like an ISO timestamp)
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    const d = new Date(str);
    return Number.isNaN(d.getTime()) ? null : d;
  }

  return null;
}

module.exports = {
  DHAKA_TIMEZONE,
  toDhakaCalendarDate,
  getRemainingCalendarDays,
  classifyExpiryStatus,
  resolveDueMilestones,
  formatDhakaDate,
  parseFlexibleMedicineDate
};
