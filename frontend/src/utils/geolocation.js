export const LOCATION_STORAGE_KEY = 'niramoy_user_location';

export const RAJSHAHI_AREA_PRESETS = [
  { id: 'laxmipur', labelEn: 'Laxmipur Mor', labelBn: 'লক্ষ্মীপুর মোড়', lat: 24.3712, lng: 88.5872 },
  { id: 'shaheb_bazar', labelEn: 'Shaheb Bazar', labelBn: 'সাহেব বাজার', lat: 24.3656, lng: 88.6011 },
  { id: 'rmch', labelEn: 'RMCH / Kazihata', labelBn: 'রামেক / কাজিহাটা', lat: 24.3720, lng: 88.5795 },
  { id: 'ruet', labelEn: 'RUET / Talaimari', labelBn: 'রুয়েট / তালাইমারী', lat: 24.3636, lng: 88.6284 },
  { id: 'kazla', labelEn: 'Kazla / RU Gate', labelBn: 'কাজলা / রাবি গেট', lat: 24.3688, lng: 88.6366 },
  { id: 'upashahar', labelEn: 'Upashahar', labelBn: 'উপশহর', lat: 24.3792, lng: 88.6019 },
  { id: 'padma', labelEn: 'Padma Residential', labelBn: 'পদ্মা আবাসিক', lat: 24.3765, lng: 88.6215 },
  { id: 'rajpara', labelEn: 'Rajpara / Court', labelBn: 'রাজপাড়া / কোর্ট', lat: 24.3738, lng: 88.5698 }
];

/**
 * Validates that latitude & longitude represent a real, non-zero Earth coordinate.
 */
export function isValidCoord(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  if (lat === '' || lng === '') return false;
  const numLat = typeof lat === 'number' ? lat : parseFloat(lat);
  const numLng = typeof lng === 'number' ? lng : parseFloat(lng);
  if (!Number.isFinite(numLat) || !Number.isFinite(numLng)) return false;
  if (numLat === 0 && numLng === 0) return false;
  return numLat >= -90 && numLat <= 90 && numLng >= -180 && numLng <= 180;
}

/**
 * Normalizes `{ lat, lng }` or `{ latitude, longitude }` into a canonical object
 * carrying both key pairs so every map/directory component stays compatible.
 */
export function normalizeCoords(coords) {
  if (!coords || typeof coords !== 'object') return null;
  const rawLat = coords.lat ?? coords.latitude;
  const rawLng = coords.lng ?? coords.longitude;
  if (!isValidCoord(rawLat, rawLng)) return null;

  const lat = Number(parseFloat(rawLat).toFixed(6));
  const lng = Number(parseFloat(rawLng).toFixed(6));

  return {
    ...coords,
    lat,
    lng,
    latitude: lat,
    longitude: lng
  };
}

/**
 * Checks whether a URL string uses safe http/https protocol.
 */
export function isSafeHttpUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Checks whether a URL points to Google Maps (or maps.app.goo.gl).
 */
export function isGoogleMapsUrl(url) {
  if (!isSafeHttpUrl(url)) return false;
  try {
    const { hostname } = new URL(url.trim());
    const host = hostname.toLowerCase();
    return (
      host === 'maps.google.com' ||
      host === 'maps.app.goo.gl' ||
      host === 'goo.gl' ||
      host.endsWith('.google.com')
    );
  } catch {
    return false;
  }
}

/**
 * Reads previously saved user location from sessionStorage, if valid.
 */
export function readSavedLocation() {
  try {
    if (typeof sessionStorage === 'undefined') return null;
    const raw = sessionStorage.getItem(LOCATION_STORAGE_KEY);
    if (!raw) return null;
    return normalizeCoords(JSON.parse(raw));
  } catch {
    return null;
  }
}

export const LOCATION_UPDATED_EVENT = 'niramoy:location-updated';

function emitLocationUpdated(coordsOrNull) {
  try {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
      window.dispatchEvent(new CustomEvent(LOCATION_UPDATED_EVENT, { detail: coordsOrNull }));
    }
  } catch {
    // Ignore non-browser environments
  }
}

/**
 * Extracts latitude and longitude from common Google Maps URL formats (@lat,lng, q=lat,lng, query=lat,lng, destination=lat,lng).
 */
export function extractCoordsFromMapsUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return null;
  const trimmed = url.trim();

  // Match @lat,lng (e.g. /maps/place/.../@24.3712,88.5872,17z)
  const atMatch = trimmed.match(/@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/);
  if (atMatch && isValidCoord(atMatch[1], atMatch[2])) {
    return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
  }

  // Match query parameter coords (q=lat,lng | query=lat,lng | ll=lat,lng | destination=lat,lng)
  try {
    const parsed = new URL(trimmed);
    for (const key of ['destination', 'q', 'query', 'll', 'center']) {
      const val = parsed.searchParams.get(key);
      if (val) {
        const coordMatch = val.trim().match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
        if (coordMatch && isValidCoord(coordMatch[1], coordMatch[2])) {
          return { lat: parseFloat(coordMatch[1]), lng: parseFloat(coordMatch[2]) };
        }
      }
    }
  } catch {
    // Not a full URL
  }
  return null;
}

/**
 * Saves a valid location into sessionStorage and returns the normalized object.
 */
export function saveUserLocation(coords) {
  const normalized = normalizeCoords(coords);
  if (!normalized) return null;
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(LOCATION_STORAGE_KEY, JSON.stringify(normalized));
    }
  } catch {
    // Ignore storage quota or restricted context errors.
  }
  emitLocationUpdated(normalized);
  return normalized;
}

/**
 * Removes any saved location from sessionStorage.
 */
export function clearSavedLocation() {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(LOCATION_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors.
  }
  emitLocationUpdated(null);
}

/**
 * Computes straight-line Haversine distance in kilometers.
 */
export function haversineDistanceKm(lat1, lng1, lat2, lng2) {
  if (!isValidCoord(lat1, lng1) || !isValidCoord(lat2, lng2)) return null;
  const R = 6371;
  const rLat1 = (parseFloat(lat1) * Math.PI) / 180;
  const rLat2 = (parseFloat(lat2) * Math.PI) / 180;
  const dLat = ((parseFloat(lat2) - parseFloat(lat1)) * Math.PI) / 180;
  const dLon = ((parseFloat(lng2) - parseFloat(lng1)) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Inspects browser permission state for geolocation when the Permissions API is present.
 */
export async function getGeolocationPermissionState() {
  try {
    if (typeof navigator === 'undefined' || !navigator.permissions?.query) return 'unknown';
    const status = await navigator.permissions.query({ name: 'geolocation' });
    return status?.state || 'unknown';
  } catch {
    return 'unknown';
  }
}

function getCurrentPositionPromise(geolocationApi, options) {
  return new Promise((resolve, reject) => {
    geolocationApi.getCurrentPosition(resolve, reject, options);
  });
}

/**
 * Requests user geolocation with high-accuracy first and automatic low-accuracy fallback
 * when hardware GPS fails or times out (common on laptops/desktops).
 */
export async function requestUserLocation({
  timeout = 10000,
  fallbackTimeout = 8000,
  maximumAge = 60000,
  persist = true,
  geolocationApi = typeof navigator !== 'undefined' ? navigator.geolocation : null,
  isSecureContext = typeof window !== 'undefined' ? window.isSecureContext : true
} = {}) {
  if (isSecureContext === false) {
    const err = new Error('Geolocation requires HTTPS or localhost.');
    err.code = 1;
    err.reason = 'INSECURE_CONTEXT';
    throw err;
  }

  if (!geolocationApi || typeof geolocationApi.getCurrentPosition !== 'function') {
    const err = new Error('Geolocation is not supported by this browser.');
    err.code = 0;
    err.reason = 'UNSUPPORTED';
    throw err;
  }

  try {
    const pos = await getCurrentPositionPromise(geolocationApi, {
      enableHighAccuracy: true,
      timeout,
      maximumAge
    });
    const normalized = normalizeCoords({
      lat: pos.coords.latitude,
      lng: pos.coords.longitude,
      accuracy: pos.coords.accuracy ?? null,
      source: 'gps',
      labelEn: 'Your GPS Location',
      labelBn: 'আপনার জিপিএস লোকেশন',
      timestamp: Date.now()
    });
    if (!normalized) {
      const err = new Error('Received invalid coordinates from device.');
      err.code = 2;
      throw err;
    }
    return persist ? saveUserLocation(normalized) : normalized;
  } catch (primaryErr) {
    // Only retry low-accuracy lookup for unavailable/timeout errors (codes 2 & 3).
    // PERMISSION_DENIED (code 1) should fail cleanly unless browser says otherwise.
    if (primaryErr?.code === 2 || primaryErr?.code === 3) {
      const fallbackPos = await getCurrentPositionPromise(geolocationApi, {
        enableHighAccuracy: false,
        timeout: fallbackTimeout,
        maximumAge: Math.max(maximumAge, 300000)
      });
      const normalized = normalizeCoords({
        lat: fallbackPos.coords.latitude,
        lng: fallbackPos.coords.longitude,
        accuracy: fallbackPos.coords.accuracy ?? null,
        source: 'network',
        labelEn: 'Approximate Location',
        labelBn: 'আনুমানিক লোকেশন',
        timestamp: Date.now()
      });
      if (!normalized) {
        const err = new Error('Received invalid coordinates from fallback lookup.');
        err.code = 2;
        throw err;
      }
      return persist ? saveUserLocation(normalized) : normalized;
    }
    throw primaryErr;
  }
}

/**
 * Formats localized, actionable error messages explaining why geolocation failed
 * and directing the user either to site permissions or quick Rajshahi area selection.
 */
export function formatGeolocationError(err, isBangla = false) {
  const rawMsg = String(err?.message || '').toLowerCase();

  if (err?.reason === 'INSECURE_CONTEXT') {
    return isBangla
      ? 'নিরাপদ সংযোগ (HTTPS) ছাড়া ব্রাউজার লোকেশন পাওয়া যায় না। নিচ থেকে এলাকা নির্বাচন করুন।'
      : 'Browser location requires HTTPS. Please select your Rajshahi area below.';
  }

  if (err?.reason === 'UNSUPPORTED' || err?.code === 0) {
    return isBangla
      ? 'আপনার ব্রাউজারে লোকেশন সার্ভিস উপলব্ধ নেই। নিচ থেকে আপনার এলাকা বেছে নিন।'
      : 'Geolocation is not supported by your browser. Please pick your Rajshahi area below.';
  }

  if (rawMsg.includes('permissions policy') || rawMsg.includes('feature policy')) {
    return isBangla
      ? 'সাইট সিকিউরিটি পলিসি লোকেশন ব্লক করেছে। পেজটি রিফ্রেশ করুন অথবা নিচ থেকে আপনার এলাকা নির্বাচন করুন।'
      : 'Site security policy blocked location access. Refresh once deployed or choose your Rajshahi area below.';
  }

  if (err?.code === 1) {
    return isBangla
      ? 'লোকেশন অনুমতি পাওয়া যায়নি। ব্রাউজারের অ্যাড্রেস বারের লক/সেটিংস আইকন থেকে Location Allow করুন অথবা নিচ থেকে আপনার এলাকা বেছে নিন।'
      : 'Location permission denied. Allow Location in your browser address bar settings (lock/tune icon) and retry, or pick your Rajshahi area below.';
  }

  if (err?.code === 3) {
    return isBangla
      ? 'লোকেশন শনাক্ত করতে সময় বেশি লেগেছে। আবার চেষ্টা করুন অথবা নিচ থেকে আপনার এলাকা নির্বাচন করুন।'
      : 'Location request timed out. Please retry or select your Rajshahi area below.';
  }

  return isBangla
    ? 'আপনার ডিভাইস থেকে বর্তমান লোকেশন পাওয়া যায়নি। নিচ থেকে নিকটবর্তী এলাকা বেছে নিন।'
    : 'Unable to detect your device location. Please select your nearest Rajshahi area below.';
}

/**
 * Silently populates session location when browser geolocation permission has already been granted
 * so every map/direction link across all pages automatically includes the user's real origin.
 */
export async function syncGrantedUserLocation() {
  const existing = readSavedLocation();
  if (existing) return existing;
  const state = await getGeolocationPermissionState();
  if (state !== 'granted') return null;
  try {
    return await requestUserLocation({ timeout: 8000, fallbackTimeout: 6000, maximumAge: 180000, persist: true });
  } catch {
    return null;
  }
}

/**
 * Generates a direct Google Maps Directions URL (`dir/?api=1`) so clicking any Directions / View on Map link
 * immediately shows route & distance from the user's existing location to the target destination.
 */
export function buildDirectionsUrl({
  lat,
  lng,
  origin = null,
  googleMapsUrl = null,
  name = '',
  area = '',
  address = '',
  travelMode = 'driving'
} = {}) {
  const safeOrigin = normalizeCoords(origin);
  const extracted = !isValidCoord(lat, lng) ? extractCoordsFromMapsUrl(googleMapsUrl) : null;
  const resolvedLat = isValidCoord(lat, lng) ? lat : extracted?.lat;
  const resolvedLng = isValidCoord(lat, lng) ? lng : extracted?.lng;

  const params = new URLSearchParams({ api: '1' });
  if (safeOrigin) {
    params.set('origin', `${safeOrigin.lat},${safeOrigin.lng}`);
  }

  if (isValidCoord(resolvedLat, resolvedLng)) {
    const destLat = Number(parseFloat(resolvedLat).toFixed(6));
    const destLng = Number(parseFloat(resolvedLng).toFixed(6));
    params.set('destination', `${destLat},${destLng}`);
    params.set('travelmode', travelMode);
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }

  const rawParts = [name, area, address]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);

  if (rawParts.length > 0) {
    // Avoid duplicate tokens when name already includes address/Rajshahi
    const deduped = [];
    for (const part of rawParts) {
      const lowerPart = part.toLowerCase();
      if (!deduped.some((existing) => existing.toLowerCase().includes(lowerPart))) {
        deduped.push(part);
      }
    }
    const joined = deduped.join(', ');
    const queryText = joined.toLowerCase().includes('rajshahi')
      ? joined
      : `${joined}, Rajshahi, Bangladesh`;
    params.set('destination', queryText);
    params.set('travelmode', travelMode);
    return `https://www.google.com/maps/dir/?${params.toString()}`;
  }

  if (isGoogleMapsUrl(googleMapsUrl)) {
    return googleMapsUrl.trim();
  }

  params.set('destination', 'Rajshahi, Bangladesh');
  params.set('travelmode', travelMode);
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Progressive click handler for Google Maps Directions links:
 * - If user origin is already known, lets the standard `<a href>` open immediately with `origin=`.
 * - If origin is not saved yet, synchronously opens a blank tab (avoiding popup blockers),
 *   fetches live GPS location (with short timeout so it never hangs), and redirects to
 *   Google Maps Directions with `origin=lat,lng&destination=...` so distance & route show automatically.
 */
export async function handleDirectionsClick(event, target = {}) {
  const existingOrigin = normalizeCoords(target.origin) || readSavedLocation();
  if (existingOrigin) {
    return;
  }

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (event && typeof event.preventDefault === 'function') {
    event.preventDefault();
  }

  const popup = window.open('', '_blank');
  if (popup) {
    try {
      popup.opener = null;
      popup.document.title = 'Opening Google Maps Directions...';
      popup.document.body.innerHTML =
        '<div style="font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;color:#0f766e;font-weight:700;">Detecting your location for Google Maps route &amp; distance...</div>';
    } catch {
      // Ignore cross-origin document styling restrictions
    }
  }

  let resolvedOrigin = null;
  try {
    resolvedOrigin = await requestUserLocation({ timeout: 3500, fallbackTimeout: 2500, maximumAge: 180000, persist: true });
  } catch {
    resolvedOrigin = readSavedLocation();
  }

  const finalUrl = buildDirectionsUrl({ ...target, origin: resolvedOrigin });
  if (popup) {
    popup.location.replace(finalUrl);
  } else {
    window.open(finalUrl, '_blank', 'noopener,noreferrer');
  }
}
