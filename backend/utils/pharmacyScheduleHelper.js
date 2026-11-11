/**
 * Niramoy Pharmacy Schedule & Live Status Helper
 * Accurately determines open/closed status using Asia/Dhaka timezone (UTC+6).
 * Never fabricates missing schedules or assumes open status from old snapshots.
 */

const DAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

/**
 * Parses time string (e.g. "8:00 AM", "11:00 PM", "5 PM", "12 AM", "12:30 AM") into minutes from midnight (0 - 1439).
 * Returns null if invalid.
 */
function parseTimeToMinutes(timeStr) {
  if (!timeStr || typeof timeStr !== 'string') return null;
  const cleaned = timeStr.trim().toUpperCase();
  const match = cleaned.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)?$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const meridiem = match[3];

  if (meridiem === 'PM' && hours < 12) hours += 12;
  if (meridiem === 'AM' && hours === 12) hours = 0;

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return hours * 60 + minutes;
}

/**
 * Returns the current date, day name, and minutes from midnight in Asia/Dhaka (UTC+6).
 */
function getCurrentDhakaTime(dateObj = new Date()) {
  const dhakaFormatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Dhaka',
    weekday: 'long',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
    hour12: false
  });

  const parts = dhakaFormatter.formatToParts(dateObj);
  let weekday = '';
  let hours = 0;
  let minutes = 0;

  for (const p of parts) {
    if (p.type === 'weekday') weekday = p.value.toLowerCase();
    if (p.type === 'hour') hours = parseInt(p.value, 10);
    if (p.type === 'minute') minutes = parseInt(p.value, 10);
  }

  // Adjust 24:00 to 0:00
  if (hours === 24) hours = 0;

  return {
    dayName: weekday,
    currentMinutes: hours * 60 + minutes,
    hours,
    minutes
  };
}

/**
 * Calculates live open/closed status for a pharmacy record.
 * @param {Object} pharmacy 
 * @param {Date} [atTime] 
 */
function calculatePharmacyLiveStatus(pharmacy, atTime = new Date()) {
  if (!pharmacy) {
    return {
      status: 'hours_not_available',
      badgeTextEn: 'Hours Not Available',
      badgeTextBn: 'সময়সূচী অপ্রাপ্য',
      color: '#64748b',
      isOpen: false,
      scheduleText: 'Hours not verified'
    };
  }

  // 1. Check 24/7 flag
  if (pharmacy.is_24_7) {
    return {
      status: 'open_24_7',
      badgeTextEn: '24/7 Open',
      badgeTextBn: '২৪/৭ খোলা',
      color: '#0d7c6e',
      isOpen: true,
      scheduleText: 'Open 24 hours'
    };
  }

  const { dayName, currentMinutes } = getCurrentDhakaTime(atTime);

  // 2. Check Day-Specific Schedule if available
  let openTimeStr = null;
  let closeTimeStr = null;
  let isDayClosed = false;

  if (pharmacy.schedule && pharmacy.schedule[dayName]) {
    const daySchedule = pharmacy.schedule[dayName];
    if (daySchedule.closed) {
      isDayClosed = true;
    } else {
      openTimeStr = daySchedule.open;
      closeTimeStr = daySchedule.close;
    }
  }

  // Fallback to general opening_hours if day schedule not set
  if (!openTimeStr && !closeTimeStr && !isDayClosed && pharmacy.opening_hours) {
    openTimeStr = pharmacy.opening_hours.open;
    closeTimeStr = pharmacy.opening_hours.close;
  }

  if (isDayClosed) {
    return {
      status: 'closed_now',
      badgeTextEn: 'Closed Today',
      badgeTextBn: 'আজ বন্ধ',
      color: '#dc2626',
      isOpen: false,
      scheduleText: 'Closed on this day'
    };
  }

  const openMins = parseTimeToMinutes(openTimeStr);
  const closeMins = parseTimeToMinutes(closeTimeStr);

  // If no verifiable schedule exists
  if (openMins === null || closeMins === null) {
    // If raw_opening_hours has text like "Open 24 hours"
    if (pharmacy.raw_opening_hours && /24\s*hours/i.test(pharmacy.raw_opening_hours)) {
      return {
        status: 'open_24_7',
        badgeTextEn: '24/7 Open',
        badgeTextBn: '২৪/৭ খোলা',
        color: '#0d7c6e',
        isOpen: true,
        scheduleText: 'Open 24 hours'
      };
    }

    return {
      status: 'hours_not_available',
      badgeTextEn: 'Hours Not Available',
      badgeTextBn: 'সময়সূচী অপ্রাপ্য',
      color: '#64748b',
      isOpen: false,
      scheduleText: pharmacy.raw_opening_hours || 'Schedule unverified'
    };
  }

  // Handle standard same-day hours (e.g. 08:00 AM to 11:00 PM)
  let isOpen = false;
  if (closeMins > openMins) {
    isOpen = currentMinutes >= openMins && currentMinutes < closeMins;
  } else {
    // Overnight hours (e.g. 8:00 AM to 01:00 AM next day, or 10:00 PM to 06:00 AM)
    isOpen = currentMinutes >= openMins || currentMinutes < closeMins;
  }

  const scheduleText = `${openTimeStr} – ${closeTimeStr}`;

  if (isOpen) {
    return {
      status: 'open_now',
      badgeTextEn: 'Open Now',
      badgeTextBn: 'এখন খোলা',
      color: '#16a34a',
      isOpen: true,
      scheduleText
    };
  } else {
    return {
      status: 'closed_now',
      badgeTextEn: 'Closed Now',
      badgeTextBn: 'এখন বন্ধ',
      color: '#dc2626',
      isOpen: false,
      scheduleText
    };
  }
}

module.exports = {
  parseTimeToMinutes,
  getCurrentDhakaTime,
  calculatePharmacyLiveStatus
};

