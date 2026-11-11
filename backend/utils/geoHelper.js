/**
 * Niramoy Geospatial & Haversine Distance Utility
 * Provides fast, zero-dependency, reliable straight-line distance calculations in km.
 */

/**
 * Validates latitude and longitude coordinates.
 */
function isValidCoordinate(lat, lng) {
  if (lat === null || lat === undefined || lng === null || lng === undefined) return false;
  const numLat = parseFloat(lat);
  const numLng = parseFloat(lng);
  if (isNaN(numLat) || isNaN(numLng)) return false;
  return numLat >= -90 && numLat <= 90 && numLng >= -180 && numLng <= 180;
}

/**
 * Calculates straight-line distance (Great-Circle / Haversine) between two coordinates in kilometers.
 * @returns {number|null} distance in km rounded to 2 decimal places, or null if coordinates invalid.
 */
function calculateDistanceKm(lat1, lon1, lat2, lon2) {
  if (!isValidCoordinate(lat1, lon1) || !isValidCoordinate(lat2, lon2)) {
    return null;
  }
  const R = 6371; // Earth's mean radius in km
  const rLat1 = (parseFloat(lat1) * Math.PI) / 180;
  const rLat2 = (parseFloat(lat2) * Math.PI) / 180;
  const dLat = ((parseFloat(lat2) - parseFloat(lat1)) * Math.PI) / 180;
  const dLon = ((parseFloat(lon2) - parseFloat(lon1)) * Math.PI) / 180;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rLat1) * Math.cos(rLat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  const distance = R * c;

  return parseFloat(distance.toFixed(2));
}

/**
 * Formats a distance number into a user-friendly label (e.g. "450 m away" or "2.3 km away").
 */
function formatDistance(distanceKm) {
  if (distanceKm === null || distanceKm === undefined || isNaN(distanceKm)) {
    return null;
  }
  if (distanceKm < 1) {
    const meters = Math.round(distanceKm * 1000);
    return `${meters} m away`;
  }
  return `${distanceKm.toFixed(1)} km away`;
}

/**
 * Generates an external navigation URL (Google Maps Directions).
 * If user coordinates are provided, sets origin; otherwise leaves origin to device.
 */
function buildNavigationUrl(destLat, destLng, userLat = null, userLng = null) {
  if (!isValidCoordinate(destLat, destLng)) return null;
  const dest = `${destLat},${destLng}`;
  if (isValidCoordinate(userLat, userLng)) {
    const origin = `${userLat},${userLng}`;
    return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(dest)}&travelmode=driving`;
  }
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}&travelmode=driving`;
}

module.exports = {
  isValidCoordinate,
  calculateDistanceKm,
  formatDistance,
  buildNavigationUrl
};
