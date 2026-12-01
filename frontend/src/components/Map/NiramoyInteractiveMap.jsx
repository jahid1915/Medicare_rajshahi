import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { buildDirectionsUrl, isGoogleMapsUrl, isValidCoord } from '../../utils/geolocation';

// Default center: Rajshahi Medical Hub (RMCH)
const RAJSHAHI_CENTER = [24.3722, 88.6042];

// Configurable tile layer with OpenStreetMap attribution
const DEFAULT_TILE_URL = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
const DEFAULT_ATTRIBUTION = '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors | Niramoy Healthcare';

/**
 * Creates custom crisp SVG DivIcons for map pins
 */
function createCustomPin(type, isSelected = false) {
  let bg = '#0d7c6e'; // Pharmacy teal
  let svgIcon = `<path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/>`; // pill

  if (type === 'hospital') {
    bg = '#dc2626'; // Hospital red
    svgIcon = `<path d="M12 6v12M6 12h12"/><rect width="18" height="18" x="3" y="3" rx="4"/>`;
  } else if (type === 'diagnostic') {
    bg = '#7c3aed'; // Diagnostic purple
    svgIcon = `<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>`;
  } else if (type === 'branch' || type === 'doctor') {
    bg = '#2563eb'; // Blue
    svgIcon = `<path d="M4.8 2.3A.3.3 0 1 0 5 2H4a2 2 0 0 0-2 2v5a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6V4a2 2 0 0 0-2-2h-1a.2.2 0 1 0 .3.3"/><path d="M8 15v1a6 6 0 0 0 6 6v0a6 6 0 0 0 6-6v-4"/><circle cx="20" cy="10" r="2"/>`;
  } else if (type === 'ambulance') {
    bg = '#ea580c'; // Orange
    svgIcon = `<rect width="16" height="12" x="2" y="6" rx="2"/><circle cx="7" cy="18" r="2"/><circle cx="17" cy="18" r="2"/><path d="M12 9v6M9 12h6"/>`;
  }

  const size = isSelected ? 42 : 36;
  const border = isSelected ? '3px solid #fbbf24' : '2px solid #ffffff';
  const shadow = isSelected ? '0 0 16px rgba(251, 191, 36, 0.7), 0 4px 10px rgba(0,0,0,0.3)' : '0 3px 8px rgba(0,0,0,0.25)';

  const html = `
    <div style="
      position: relative;
      width: ${size}px;
      height: ${size}px;
      display: flex;
      align-items: center;
      justify-content: center;
      background: ${bg};
      border-radius: 50%;
      border: ${border};
      box-shadow: ${shadow};
      cursor: pointer;
      transform: translate(-50%, -50%);
      transition: transform 0.2s ease;
    ">
      <svg width="${size * 0.55}" height="${size * 0.55}" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        ${svgIcon}
      </svg>
      <div style="
        position: absolute;
        bottom: -6px;
        left: 50%;
        transform: translateX(-50%);
        width: 0;
        height: 0;
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-top: 6px solid ${bg};
      "></div>
    </div>
  `;

  return L.divIcon({
    className: 'niramoy-custom-map-pin',
    html,
    iconSize: [size, size],
    iconAnchor: [size / 2, size]
  });
}

/**
 * Creates pulsating user location marker
 */
function createUserLocationPin() {
  const html = `
    <div style="
      position: relative;
      width: 24px;
      height: 24px;
      display: flex;
      align-items: center;
      justify-content: center;
      transform: translate(-50%, -50%);
    ">
      <div style="
        position: absolute;
        width: 32px;
        height: 32px;
        border-radius: 50%;
        background: rgba(14, 165, 233, 0.35);
        animation: niramoy-pulse 2s infinite ease-out;
      "></div>
      <div style="
        width: 16px;
        height: 16px;
        border-radius: 50%;
        background: #0284c7;
        border: 3px solid #ffffff;
        box-shadow: 0 2px 6px rgba(0,0,0,0.3);
      "></div>
    </div>
  `;

  return L.divIcon({
    className: 'niramoy-user-location-pin',
    html,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
}

export default function NiramoyInteractiveMap({
  locations = [],
  userLocation = null,
  selectedLocationId = null,
  onLocationSelect = () => {},
  onMapClick = null,
  center = RAJSHAHI_CENTER,
  zoom = 13,
  height = '500px',
  tileUrl = DEFAULT_TILE_URL,
  attribution = DEFAULT_ATTRIBUTION
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersLayerRef = useRef(null);
  const userMarkerRef = useRef(null);

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return; // Prevent double initialization

    const map = L.map(mapContainerRef.current, {
      center: userLocation ? [userLocation.latitude, userLocation.longitude] : center,
      zoom,
      zoomControl: true,
      attributionControl: true
    });

    // Add OpenStreetMap tile layer
    L.tileLayer(tileUrl, {
      attribution,
      maxZoom: 19
    }).addTo(map);

    // Layer group for entity markers
    const markersLayer = L.layerGroup().addTo(map);
    markersLayerRef.current = markersLayer;
    mapInstanceRef.current = map;

    // Optional map click handler (for manual location setting)
    if (onMapClick) {
      map.on('click', (e) => {
        onMapClick({ latitude: e.latlng.lat, longitude: e.latlng.lng });
      });
    }

    // Force map to recalculate container size
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 200);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapInstanceRef.current = null;
    };
  }, []);

  // Update User Location Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }

    if (userLocation && userLocation.latitude && userLocation.longitude) {
      const uIcon = createUserLocationPin();
      const marker = L.marker([userLocation.latitude, userLocation.longitude], {
        icon: uIcon,
        zIndexOffset: 1000
      }).addTo(map);

      const popupHtml = `
        <div style="font-family: inherit; font-size: 13px; padding: 4px;">
          <div style="font-weight: 800; color: #0284c7; margin-bottom: 2px;">📍 Your Current Location</div>
          <div style="font-size: 11px; color: #64748b;">Lat: ${userLocation.latitude.toFixed(4)}, Lng: ${userLocation.longitude.toFixed(4)}</div>
          <div style="font-size: 11px; color: #0d7c6e; margin-top: 4px; font-weight: 600;">Distances calculated from here</div>
        </div>
      `;
      marker.bindPopup(popupHtml);
      userMarkerRef.current = marker;
    }
  }, [userLocation]);

  // Update Entity Markers (Pharmacies, Hospitals, Branches)
  useEffect(() => {
    const map = mapInstanceRef.current;
    const markersLayer = markersLayerRef.current;
    if (!map || !markersLayer) return;

    markersLayer.clearLayers();

    const bounds = [];
    if (userLocation && userLocation.latitude && userLocation.longitude) {
      bounds.push([userLocation.latitude, userLocation.longitude]);
    }

    locations.forEach(loc => {
      if (!isValidCoord(loc.latitude, loc.longitude)) return;
      const lat = parseFloat(loc.latitude);
      const lng = parseFloat(loc.longitude);

      bounds.push([lat, lng]);

      const isSelected = selectedLocationId && String(loc.id) === String(selectedLocationId);
      const icon = createCustomPin(loc.category, isSelected);

      const marker = L.marker([lat, lng], {
        icon,
        title: loc.name,
        zIndexOffset: isSelected ? 500 : 100
      });

      // Rich styled popup matching Niramoy aesthetic
      const navUrl = buildDirectionsUrl({
        lat,
        lng,
        origin: userLocation,
        googleMapsUrl: isGoogleMapsUrl(loc.navigationUrl) ? loc.navigationUrl : null,
        name: loc.name,
        area: loc.area,
        address: loc.address
      });

      const popupContent = `
        <div style="
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          min-width: 220px;
          max-width: 280px;
          padding: 6px 2px;
          line-height: 1.4;
        ">
          <div style="display: flex; align-items: center; gap: 6px; margin-bottom: 6px;">
            <span style="
              padding: 2px 7px;
              border-radius: 99px;
              font-size: 10px;
              font-weight: 700;
              text-transform: uppercase;
              letter-spacing: 0.03em;
              background: ${loc.category === 'pharmacy' ? '#f0faf9' : (loc.category === 'hospital' ? '#fef2f2' : '#eff6ff')};
              color: ${loc.category === 'pharmacy' ? '#0d7c6e' : (loc.category === 'hospital' ? '#dc2626' : '#2563eb')};
            ">
              ${loc.categoryLabel || loc.category}
            </span>
            ${loc.isVerified ? '<span style="font-size: 10px; color: #0d7c6e; font-weight: 700;">✓ Verified</span>' : '<span style="font-size: 10px; color: #eab308; font-weight: 600;">Unverified</span>'}
          </div>

          <h4 style="margin: 0 0 4px 0; font-size: 14px; font-weight: 800; color: #1e293b;">
            ${loc.name}
          </h4>

          <p style="margin: 0 0 6px 0; font-size: 11px; color: #64748b;">
            📍 ${loc.address || `${loc.area || ''}, Rajshahi`}
          </p>

          ${loc.distanceLabel ? `
            <div style="
              display: inline-flex;
              align-items: center;
              gap: 4px;
              padding: 3px 8px;
              border-radius: 6px;
              background: #f0fdf4;
              color: #16a34a;
              font-size: 11px;
              font-weight: 700;
              margin-bottom: 8px;
            ">
              📏 ${loc.distanceLabel} (straight-line)
            </div>
          ` : ''}

          ${loc.phone ? `
            <div style="margin-bottom: 8px; font-size: 11px;">
              <span style="color: #64748b;">Phone:</span>
              <a href="tel:${loc.phone.replace(/[^0-9]/g, '')}" style="color: #0d7c6e; font-weight: 700; text-decoration: none; margin-left: 4px;">
                ${loc.phone}
              </a>
            </div>
          ` : ''}

          <div style="display: flex; gap: 6px; margin-top: 8px; border-top: 1px solid #f1f5f9; padding-top: 8px;">
            <a
              href="${navUrl}"
              target="_blank"
              rel="noreferrer"
              style="
                flex: 1;
                display: inline-flex;
                align-items: center;
                justify-content: center;
                gap: 4px;
                padding: 6px 10px;
                border-radius: 6px;
                background: #0d7c6e;
                color: #ffffff;
                font-size: 11px;
                font-weight: 700;
                text-decoration: none;
                text-align: center;
              "
            >
              Get Directions ↗
            </a>
            ${loc.link ? `
              <a
                href="${loc.link}"
                style="
                  display: inline-flex;
                  align-items: center;
                  justify-content: center;
                  padding: 6px 10px;
                  border-radius: 6px;
                  background: #f1f5f9;
                  color: #334155;
                  font-size: 11px;
                  font-weight: 600;
                  text-decoration: none;
                "
              >
                Details
              </a>
            ` : ''}
          </div>
        </div>
      `;

      marker.bindPopup(popupContent);

      marker.on('click', () => {
        onLocationSelect(loc);
      });

      markersLayer.addLayer(marker);

      // If this marker is selected, open popup
      if (isSelected) {
        marker.openPopup();
      }
    });

    // Auto-fit bounds if locations exist
    if (bounds.length > 1) {
      try {
        map.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
      } catch (_) {}
    } else if (bounds.length === 1) {
      map.setView(bounds[0], 14);
    }
  }, [locations, selectedLocationId, userLocation]);

  return (
    <div style={{ position: 'relative', width: '100%', height, borderRadius: '16px', overflow: 'hidden' }}>
      <style>{`
        @keyframes niramoy-pulse {
          0% { transform: scale(0.9); opacity: 0.8; }
          70% { transform: scale(2.2); opacity: 0; }
          100% { transform: scale(2.2); opacity: 0; }
        }
        .leaflet-container {
          width: 100%;
          height: 100%;
          border-radius: 16px;
          z-index: 10;
        }
        .leaflet-popup-content-wrapper {
          border-radius: 12px;
          box-shadow: 0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1);
        }
        .leaflet-popup-content {
          margin: 10px 12px;
        }
        .niramoy-custom-map-pin {
          background: transparent;
          border: none;
        }
        .niramoy-user-location-pin {
          background: transparent;
          border: none;
        }
      `}</style>
      <div ref={mapContainerRef} style={{ width: '100%', height: '100%' }} />
    </div>
  );
}
