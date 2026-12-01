import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  RAJSHAHI_AREA_PRESETS,
  buildDirectionsUrl,
  extractCoordsFromMapsUrl,
  formatGeolocationError,
  haversineDistanceKm,
  isGoogleMapsUrl,
  isValidCoord,
  normalizeCoords,
  requestUserLocation
} from '../src/utils/geolocation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..', '..');

test('netlify.toml Permissions-Policy allows same-origin geolocation', () => {
  const netlifyToml = fs.readFileSync(path.join(REPO_ROOT, 'netlify.toml'), 'utf8');
  assert.match(netlifyToml, /Permissions-Policy\s*=\s*"[^"]*geolocation=\(self\)/);
  assert.doesNotMatch(netlifyToml, /geolocation=\(\)/);
});

test('isValidCoord rejects null, undefined, empty, NaN, (0,0), and out-of-range', () => {
  assert.equal(isValidCoord(null, 88.6), false);
  assert.equal(isValidCoord(24.37, undefined), false);
  assert.equal(isValidCoord('', 88.6), false);
  assert.equal(isValidCoord(NaN, 88.6), false);
  assert.equal(isValidCoord(0, 0), false);
  assert.equal(isValidCoord(91, 88.6), false);
  assert.equal(isValidCoord(24.37, 181), false);
  assert.equal(isValidCoord('24.3712', '88.5872'), true);
  assert.equal(isValidCoord(24.3712, 88.5872), true);
});

test('normalizeCoords returns both lat/lng and latitude/longitude keys', () => {
  const fromLatLng = normalizeCoords({ lat: 24.3712, lng: 88.5872 });
  assert.equal(fromLatLng.lat, 24.3712);
  assert.equal(fromLatLng.lng, 88.5872);
  assert.equal(fromLatLng.latitude, 24.3712);
  assert.equal(fromLatLng.longitude, 88.5872);

  const fromFull = normalizeCoords({ latitude: '24.3656', longitude: '88.6011' });
  assert.equal(fromFull.lat, 24.3656);
  assert.equal(fromFull.lng, 88.6011);
  assert.equal(normalizeCoords({ lat: 0, lng: 0 }), null);
});

test('buildDirectionsUrl always builds Google Maps /dir/ links with origin and extracts URL coordinates', () => {
  const urlWithOrigin = buildDirectionsUrl({
    lat: 24.3712,
    lng: 88.5872,
    origin: { latitude: 24.3656, longitude: 88.6011 }
  });
  assert.equal(
    urlWithOrigin,
    'https://www.google.com/maps/dir/?api=1&origin=24.3656%2C88.6011&destination=24.3712%2C88.5872&travelmode=driving'
  );

  // Extracts coordinates embedded in googleMapsUrl and preserves origin
  const extractedUrl = buildDirectionsUrl({
    origin: { lat: 24.3656, lng: 88.6011 },
    googleMapsUrl: 'https://www.google.com/maps/place/Medipath/@24.3720,88.5890,17z',
    name: 'Medipath Diagnostic Complex'
  });
  assert.equal(
    extractedUrl,
    'https://www.google.com/maps/dir/?api=1&origin=24.3656%2C88.6011&destination=24.372%2C88.589&travelmode=driving'
  );
  assert.deepEqual(extractCoordsFromMapsUrl('https://maps.google.com/?q=24.3712,88.5872'), { lat: 24.3712, lng: 88.5872 });

  // Chamber/facility with name + address (no coords) still opens Directions mode with origin & destination
  const nameDirections = buildDirectionsUrl({
    origin: { lat: 24.37, lng: 88.58 },
    googleMapsUrl: 'https://maps.google.com/?q=Medipath+Diagnostic+Complex+Rajshahi',
    name: 'Medipath Diagnostic Complex, Rajshahi',
    address: 'Laxmipur Mor, Rajshahi'
  });
  assert.doesNotMatch(nameDirections, /undefined/);
  assert.match(nameDirections, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&origin=24\.37%2C88\.58&destination=/);
  assert.match(new URL(nameDirections).searchParams.get('destination'), /Medipath Diagnostic Complex/);

  // Even without origin yet, destination uses /maps/dir/ directly
  const noOriginDir = buildDirectionsUrl({
    name: 'Rajshahi Medical College Hospital',
    area: 'Laxmipur'
  });
  assert.match(noOriginDir, /^https:\/\/www\.google\.com\/maps\/dir\/\?api=1&destination=/);
  assert.match(new URL(noOriginDir).searchParams.get('destination'), /Rajshahi/);
});

test('isGoogleMapsUrl accepts only real Google Maps domains', () => {
  assert.equal(isGoogleMapsUrl('https://www.google.com/maps/dir/?api=1&destination=24.37,88.58'), true);
  assert.equal(isGoogleMapsUrl('https://maps.app.goo.gl/abc123'), true);
  assert.equal(isGoogleMapsUrl('https://hospital-website.example.com/about'), false);
  assert.equal(isGoogleMapsUrl('javascript:alert(1)'), false);
});

test('haversineDistanceKm computes realistic Rajshahi distances', () => {
  const laxmipur = RAJSHAHI_AREA_PRESETS.find((p) => p.id === 'laxmipur');
  const ruet = RAJSHAHI_AREA_PRESETS.find((p) => p.id === 'ruet');
  const dist = haversineDistanceKm(laxmipur.lat, laxmipur.lng, ruet.lat, ruet.lng);
  assert.ok(dist > 3 && dist < 6, `Expected 3-6 km between Laxmipur and RUET, got ${dist}`);
});

test('requestUserLocation retries low accuracy on POSITION_UNAVAILABLE or TIMEOUT', async () => {
  const calls = [];
  const mockGeo = {
    getCurrentPosition(success, error, opts) {
      calls.push(opts.enableHighAccuracy);
      if (opts.enableHighAccuracy) {
        error({ code: 3, message: 'Timeout' });
        return;
      }
      success({ coords: { latitude: 24.3712, longitude: 88.5872, accuracy: 120 } });
    }
  };

  const result = await requestUserLocation({ persist: false, geolocationApi: mockGeo, isSecureContext: true });
  assert.deepEqual(calls, [true, false]);
  assert.equal(result.lat, 24.3712);
  assert.equal(result.lng, 88.5872);
  assert.equal(result.source, 'network');
});

test('requestUserLocation fails immediately on PERMISSION_DENIED without spurious retry', async () => {
  let callCount = 0;
  const mockGeo = {
    getCurrentPosition(_success, error) {
      callCount += 1;
      error({ code: 1, message: 'User denied Geolocation' });
    }
  };

  await assert.rejects(
    () => requestUserLocation({ persist: false, geolocationApi: mockGeo, isSecureContext: true }),
    (err) => err.code === 1
  );
  assert.equal(callCount, 1);
});

test('formatGeolocationError returns localized clear messages', () => {
  const policyMsg = formatGeolocationError({ code: 1, message: 'Geolocation has been disabled in this document by permissions policy.' }, false);
  assert.match(policyMsg, /policy/i);

  const deniedBn = formatGeolocationError({ code: 1, message: 'User denied' }, true);
  assert.match(deniedBn, /লোকেশন অনুমতি/);
});
