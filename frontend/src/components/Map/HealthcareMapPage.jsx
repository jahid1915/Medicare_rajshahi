import React, { useState, useEffect, useMemo } from 'react';
import {
  MapPin, Navigation, Search, Filter, Phone, ExternalLink, ShieldCheck,
  Building2, Pill, Activity, Stethoscope, Truck, RefreshCw, AlertCircle,
  Compass, ChevronRight, CheckCircle2, Info, ArrowUpDown, Sparkles
} from 'lucide-react';
import NiramoyInteractiveMap from './NiramoyInteractiveMap';
import { RAJSHAHI_AREAS } from '../../config/rajshahiGeoConfig';
import { BASE_URL } from '../../services/api';
import LocationFallbackBar from '../Common/LocationFallbackBar';
import {
  buildDirectionsUrl,
  formatGeolocationError,
  handleDirectionsClick,
  isGoogleMapsUrl,
  readSavedLocation,
  requestUserLocation,
  saveUserLocation
} from '../../utils/geolocation';

const CATEGORIES = [
  { id: 'all', label: 'All Healthcare', icon: Building2 },
  { id: 'pharmacy', label: 'Pharmacies', icon: Pill },
  { id: 'hospital', label: 'Hospitals', icon: Building2 },
  { id: 'diagnostic', label: 'Diagnostics', icon: Activity },
  { id: 'branch', label: 'Doctor Chambers', icon: Stethoscope },
  { id: 'ambulance', label: 'Live Ambulance', icon: Truck }
];

const RADIUS_OPTIONS = [
  { value: 'all', label: 'Any Distance' },
  { value: '1', label: 'Within 1 km' },
  { value: '2', label: 'Within 2 km' },
  { value: '5', label: 'Within 5 km' },
  { value: '10', label: 'Within 10 km' },
  { value: '25', label: 'Within 25 km' }
];

export default function HealthcareMapPage() {
  const [locations, setLocations] = useState([]);
  const [liveAmbulances, setLiveAmbulances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filter state
  const [activeCategory, setActiveCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArea, setSelectedArea] = useState('All Areas');
  const [selectedRadius, setSelectedRadius] = useState('all');
  const [open247Only, setOpen247Only] = useState(false);
  const [emergencyOnly, setEmergencyOnly] = useState(false);

  // User location state
  const [userLocation, setUserLocation] = useState(() => readSavedLocation());
  const [geoStatus, setGeoStatus] = useState(() => (readSavedLocation() ? 'active' : 'idle')); // 'idle' | 'prompting' | 'active' | 'denied' | 'unavailable'
  const [geoErrorMsg, setGeoErrorMsg] = useState('');

  // Selected item on map
  const [selectedLocationId, setSelectedLocationId] = useState(null);

  // Fetch locations from backend API
  const fetchLocations = async (coords = userLocation) => {
    try {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams();
      if (coords && coords.latitude && coords.longitude) {
        params.append('userLat', coords.latitude);
        params.append('userLng', coords.longitude);
      }
      if (selectedArea && selectedArea !== 'All Areas') {
        params.append('area', selectedArea);
      }
      if (selectedRadius && selectedRadius !== 'all' && coords) {
        params.append('radius', selectedRadius);
      }
      if (open247Only) params.append('is_24_7', 'true');
      if (emergencyOnly) params.append('has_emergency', 'true');

      const res = await fetch(`${BASE_URL}/public/map-locations?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load healthcare map locations');
      const data = await res.json();

      if (data.success && Array.isArray(data.data?.locations)) {
        setLocations(data.data.locations);
      } else {
        setLocations([]);
      }
    } catch (err) {
      console.error('[Map Fetch Error]:', err);
      setError(err.message || 'Unable to connect to map services');
    } finally {
      setLoading(false);
    }
  };

  // Fetch live broadcasting ambulances
  const fetchLiveAmbulances = async (coords = userLocation) => {
    try {
      const params = new URLSearchParams();
      if (coords) {
        params.append('userLat', coords.latitude);
        params.append('userLng', coords.longitude);
      }
      const res = await fetch(`${BASE_URL}/ambulance/live?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && Array.isArray(data.data?.ambulances)) {
          const ambPins = data.data.ambulances.map(a => ({
            id: `amb-${a.ambulanceId}`,
            category: 'ambulance',
            categoryLabel: 'Ambulance (Live)',
            name: `${a.providerName} (${a.vehicleNumber || a.ambulanceId})`,
            address: 'Broadcasting live location in Rajshahi',
            area: 'Rajshahi Fleet',
            latitude: a.currentLocation?.latitude,
            longitude: a.currentLocation?.longitude,
            isVerified: true,
            distanceKm: a.distanceKm,
            distanceLabel: a.distanceLabel,
            status: a.status,
            phone: '999'
          }));
          setLiveAmbulances(ambPins);
        }
      }
    } catch (_) {}
  };

  useEffect(() => {
    fetchLocations(userLocation);
    fetchLiveAmbulances(userLocation);
  }, [selectedArea, selectedRadius, open247Only, emergencyOnly]);

  // Request User Geolocation safely upon explicit click
  const handleUseMyLocation = async () => {
    setGeoStatus('prompting');
    setGeoErrorMsg('');

    try {
      const coords = await requestUserLocation({ timeout: 10000, maximumAge: 60000 });
      setUserLocation(coords);
      setGeoStatus('active');
      fetchLocations(coords);
      fetchLiveAmbulances(coords);
    } catch (err) {
      console.warn('[Geolocation Error]:', err);
      setGeoStatus(err?.code === 1 ? 'denied' : 'unavailable');
      setGeoErrorMsg(formatGeolocationError(err, false));
    }
  };

  const handleSelectAreaPreset = (preset) => {
    const saved = saveUserLocation({
      lat: preset.lat,
      lng: preset.lng,
      presetId: preset.id,
      source: 'preset',
      labelEn: preset.labelEn,
      labelBn: preset.labelBn
    });
    if (saved) {
      setUserLocation(saved);
      setGeoStatus('active');
      setGeoErrorMsg('');
      fetchLocations(saved);
      fetchLiveAmbulances(saved);
    }
  };

  // Allow setting manual user pin by clicking anywhere on the map
  const handleManualMapClick = (coords) => {
    const saved = saveUserLocation({
      ...coords,
      source: 'map',
      labelEn: 'Map Pin',
      labelBn: 'ম্যাপ পিন'
    }) || coords;
    setUserLocation(saved);
    setGeoStatus('active');
    setGeoErrorMsg('');
    fetchLocations(saved);
    fetchLiveAmbulances(saved);
  };

  // Combine locations and live ambulances
  const allDisplayItems = useMemo(() => {
    const list = [...locations];
    if (activeCategory === 'all' || activeCategory === 'ambulance') {
      list.push(...liveAmbulances);
    }
    return list;
  }, [locations, liveAmbulances, activeCategory]);

  // Filter items by category & search query
  const filteredItems = useMemo(() => {
    return allDisplayItems.filter(item => {
      if (activeCategory !== 'all' && item.category !== activeCategory) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.name?.toLowerCase().includes(q);
        const matchesAddr = item.address?.toLowerCase().includes(q);
        const matchesArea = item.area?.toLowerCase().includes(q);
        if (!matchesName && !matchesAddr && !matchesArea) return false;
      }
      return true;
    });
  }, [allDisplayItems, activeCategory, searchQuery]);

  return (
    <div className="healthcare-map-page" style={{ background: '#f8fafc', minHeight: '100vh', paddingBottom: '60px' }}>
      {/* Header Banner */}
      <section style={{
        background: 'linear-gradient(135deg, #0d7c6e 0%, #064e45 100%)',
        color: '#ffffff',
        padding: '38px 20px',
        position: 'relative'
      }}>
        <div style={{ maxWidth: '1280px', margin: '0 auto' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '4px 12px', borderRadius: '99px',
            background: 'rgba(255,255,255,0.15)', fontSize: '0.8rem', fontWeight: 700, marginBottom: '12px'
          }}>
            <Compass size={14} /> NIRAMOY EASY MAP &amp; GPS NAVIGATION
          </div>
          <h1 style={{ fontSize: 'clamp(1.8rem, 3.5vw, 2.4rem)', fontWeight: 900, margin: '0 0 8px 0', letterSpacing: '-0.02em', color: '#ffffff' }}>
            Interactive Healthcare Map
          </h1>
          <p style={{ fontSize: '0.98rem', color: 'rgba(255,255,255,0.9)', maxWidth: '720px', margin: 0, lineHeight: 1.5 }}>
            Pinpoint verified pharmacies, government and private hospitals, diagnostic centers, and live ambulance dispatch across Rajshahi Division with live straight-line distance and turn-by-turn navigation.
          </p>
        </div>
      </section>

      {/* Main Container */}
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: '24px 16px' }}>

        {/* Top Control Bar: Category Tabs & Location Button */}
        <div style={{
          display: 'flex', flexWrap: 'wrap', gap: '12px', justifyContent: 'space-between',
          alignItems: 'center', marginBottom: '20px'
        }}>
          {/* Category Tabs */}
          <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'none' }}>
            {CATEGORIES.map(cat => {
              const Icon = cat.icon;
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategory(cat.id)}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '6px',
                    padding: '8px 14px', borderRadius: '99px',
                    border: active ? '1.5px solid #0d7c6e' : '1px solid #cbd5e1',
                    background: active ? '#0d7c6e' : '#ffffff',
                    color: active ? '#ffffff' : '#334155',
                    fontSize: '0.82rem', fontWeight: active ? 700 : 500,
                    cursor: 'pointer', whiteSpace: 'nowrap', transition: 'all 0.15s ease'
                  }}
                >
                  <Icon size={14} />
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Use My Location CTA */}
          <div>
            <button
              onClick={handleUseMyLocation}
              disabled={geoStatus === 'prompting'}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '8px',
                padding: '9px 18px', borderRadius: '10px',
                background: geoStatus === 'active' ? '#16a34a' : '#0d7c6e',
                color: '#ffffff', border: 'none',
                fontWeight: 700, fontSize: '0.86rem',
                cursor: geoStatus === 'prompting' ? 'wait' : 'pointer',
                boxShadow: '0 2px 8px rgba(13, 124, 110, 0.25)',
                transition: 'all 0.2s ease'
              }}
            >
              {geoStatus === 'prompting' ? (
                <>
                  <RefreshCw size={16} className="animate-spin" /> Detecting GPS Location...
                </>
              ) : geoStatus === 'active' ? (
                <>
                  <CheckCircle2 size={16} /> Location Active (Recalculate)
                </>
              ) : (
                <>
                  <Navigation size={16} /> Use My Location
                </>
              )}
            </button>
          </div>
        </div>

        {/* Location Alerts / Fallback Notice */}
        {geoStatus !== 'active' && geoErrorMsg && (
          <div style={{ marginBottom: '16px' }}>
            <LocationFallbackBar
              errorMessage={geoErrorMsg}
              locating={geoStatus === 'prompting'}
              onRetryGps={handleUseMyLocation}
              onSelectPreset={handleSelectAreaPreset}
              onDismiss={() => setGeoErrorMsg('')}
              activePresetId={userLocation?.presetId || null}
            />
          </div>
        )}

        {geoStatus === 'active' && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', padding: '10px 16px',
            borderRadius: '10px', background: '#f0fdf4', border: '1px solid #bbf7d0',
            color: '#166534', fontSize: '0.84rem', marginBottom: '16px'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} style={{ color: '#16a34a' }} />
              <span>
                <strong>GPS Active:</strong> Lat {userLocation.latitude.toFixed(4)}, Lng {userLocation.longitude.toFixed(4)}.
                Facilities sorted nearby-first.
              </span>
            </div>
            <span style={{ fontSize: '0.78rem', color: '#15803d' }}>
              ℹ️ Distances shown are straight-line calculations.
            </span>
          </div>
        )}

        {/* Search, Area, Radius & Quick Filter Toolbar */}
        <div style={{
          display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '12px',
          background: '#ffffff', padding: '16px', borderRadius: '14px',
          border: '1px solid #e2e8f0', marginBottom: '20px', alignItems: 'center'
        }}>
          {/* Search box */}
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              type="text"
              placeholder="Search pharmacy, hospital, landmark..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%', padding: '8px 10px 8px 34px', borderRadius: '8px',
                border: '1px solid #cbd5e1', fontSize: '0.84rem', outline: 'none'
              }}
            />
          </div>

          {/* Area dropdown */}
          <div>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              style={{
                width: '100%', padding: '8px 10px', borderRadius: '8px',
                border: '1px solid #cbd5e1', fontSize: '0.84rem', outline: 'none', background: '#fff'
              }}
            >
              {RAJSHAHI_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          {/* Radius selector */}
          <div>
            <select
              value={selectedRadius}
              onChange={(e) => setSelectedRadius(e.target.value)}
              disabled={!userLocation}
              style={{
                width: '100%', padding: '8px 10px', borderRadius: '8px',
                border: '1px solid #cbd5e1', fontSize: '0.84rem', outline: 'none',
                background: userLocation ? '#fff' : '#f1f5f9', cursor: userLocation ? 'pointer' : 'not-allowed'
              }}
            >
              {RADIUS_OPTIONS.map(r => (
                <option key={r.value} value={r.value}>
                  {r.label} {!userLocation && r.value !== 'all' ? '(Click Use My Location)' : ''}
                </option>
              ))}
            </select>
          </div>

          {/* Checkboxes: 24/7 & Emergency */}
          <div style={{ display: 'flex', gap: '14px', alignItems: 'center' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={open247Only}
                onChange={(e) => setOpen247Only(e.target.checked)}
                style={{ accentColor: '#0d7c6e' }}
              />
              24/7 Open
            </label>
            <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 600, color: '#334155', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={emergencyOnly}
                onChange={(e) => setEmergencyOnly(e.target.checked)}
                style={{ accentColor: '#dc2626' }}
              />
              Emergency / ICU
            </label>
          </div>
        </div>

        {/* Layout: Map and Sidebar List */}
        <div className="niramoy-map-split" style={{
          display: 'grid',
          gridTemplateColumns: 'minmax(0, 1.6fr) minmax(320px, 1fr)',
          gap: '20px',
          alignItems: 'start'
        }}>
          {/* Left Column: Interactive Map Container */}
          <div style={{
            background: '#ffffff', borderRadius: '18px', border: '1px solid #e2e8f0',
            padding: '16px', boxShadow: '0 2px 8px rgba(0,0,0,0.04)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <MapPin size={18} style={{ color: '#0d7c6e' }} />
                <span style={{ fontWeight: 800, fontSize: '0.95rem', color: '#1e293b' }}>
                  Rajshahi Map View
                </span>
                <span style={{ fontSize: '0.78rem', background: '#f1f5f9', color: '#475569', padding: '2px 8px', borderRadius: '99px', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  {filteredItems.length} markers
                </span>
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Click map to reposition pin manually
              </div>
            </div>

            {/* Leaflet Map Component */}
            <NiramoyInteractiveMap
              locations={filteredItems}
              userLocation={userLocation}
              selectedLocationId={selectedLocationId}
              onLocationSelect={(loc) => setSelectedLocationId(loc.id)}
              onMapClick={handleManualMapClick}
              height="540px"
            />

            {/* Map Legend */}
            <div style={{
              display: 'flex', flexWrap: 'wrap', gap: '14px', alignItems: 'center',
              marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #f1f5f9', fontSize: '0.75rem', color: '#475569'
            }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#0d7c6e', display: 'inline-block' }} /> Pharmacy
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#dc2626', display: 'inline-block' }} /> Hospital
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#7c3aed', display: 'inline-block' }} /> Diagnostic
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#2563eb', display: 'inline-block' }} /> Doctor Chamber
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#ea580c', display: 'inline-block' }} /> Live Ambulance
              </span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: '#0284c7', display: 'inline-block' }} /> You (GPS)
              </span>
            </div>
          </div>

          {/* Right Column: Nearby Cards List */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', maxHeight: '630px', overflowY: 'auto', paddingRight: '4px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: '4px' }}>
              <div style={{ fontWeight: 800, fontSize: '0.92rem', color: '#1e293b' }}>
                {userLocation ? 'Nearby Facilities (Sorted by Distance)' : 'Healthcare Locations'}
              </div>
              <span style={{ fontSize: '0.76rem', color: '#64748b' }}>
                {filteredItems.length} found
              </span>
            </div>

            {loading ? (
              <div style={{ padding: '40px', textAlign: 'center', color: '#64748b', fontSize: '0.88rem' }}>
                <RefreshCw size={24} className="animate-spin" style={{ margin: '0 auto 10px', color: '#0d7c6e' }} />
                Loading verified map locations...
              </div>
            ) : filteredItems.length === 0 ? (
              <div style={{
                background: '#ffffff', borderRadius: '14px', padding: '36px 20px',
                textAlign: 'center', border: '1px solid #e2e8f0'
              }}>
                <MapPin size={32} style={{ color: '#94a3b8', margin: '0 auto 10px' }} />
                <h4 style={{ margin: '0 0 6px 0', fontSize: '1rem', fontWeight: 800, color: '#334155' }}>
                  No facilities found
                </h4>
                <p style={{ margin: 0, fontSize: '0.82rem', color: '#64748b' }}>
                  Try expanding your search radius, selecting &quot;All Areas&quot;, or clearing filter terms.
                </p>
              </div>
            ) : (
              filteredItems.map(item => {
                const isSelected = selectedLocationId && String(item.id) === String(selectedLocationId);
                const navUrl = buildDirectionsUrl({
                  lat: item.latitude,
                  lng: item.longitude,
                  origin: userLocation,
                  googleMapsUrl: isGoogleMapsUrl(item.navigationUrl) ? item.navigationUrl : null,
                  name: item.name,
                  area: item.area,
                  address: item.address
                });

                return (
                  <div
                    key={item.id}
                    onClick={() => setSelectedLocationId(item.id)}
                    style={{
                      background: '#ffffff',
                      borderRadius: '14px',
                      border: isSelected ? '2px solid #0d7c6e' : '1px solid #e2e8f0',
                      padding: '16px',
                      boxShadow: isSelected ? '0 4px 14px rgba(13, 124, 110, 0.15)' : '0 1px 3px rgba(0,0,0,0.03)',
                      cursor: 'pointer',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: '99px', fontSize: '0.72rem', fontWeight: 700,
                        textTransform: 'uppercase', letterSpacing: '0.02em',
                        background: item.category === 'pharmacy' ? '#f0faf9' : (item.category === 'hospital' ? '#fef2f2' : '#eff6ff'),
                        color: item.category === 'pharmacy' ? '#0d7c6e' : (item.category === 'hospital' ? '#dc2626' : '#2563eb')
                      }}>
                        {item.categoryLabel || item.category}
                      </span>
                      {item.distanceLabel && (
                        <span style={{
                          display: 'inline-flex', alignItems: 'center', gap: '3px',
                          fontSize: '0.78rem', fontWeight: 800, color: '#16a34a',
                          background: '#f0fdf4', padding: '2px 8px', borderRadius: '6px'
                        }}>
                          📍 {item.distanceLabel}
                        </span>
                      )}
                    </div>

                    <h4 style={{ margin: '0 0 4px 0', fontSize: '0.98rem', fontWeight: 800, color: '#1e293b' }}>
                      {item.name}
                    </h4>

                    <p style={{ margin: '0 0 8px 0', fontSize: '0.8rem', color: '#64748b', lineHeight: 1.4 }}>
                      {item.address || `${item.area}, Rajshahi`}
                    </p>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '10px' }}>
                      {item.is247 && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, background: '#fef3c7', color: '#d97706', padding: '2px 6px', borderRadius: '4px' }}>
                          24/7 Open
                        </span>
                      )}
                      {item.hasEmergency && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, background: '#fee2e2', color: '#dc2626', padding: '2px 6px', borderRadius: '4px' }}>
                          Emergency 24/7
                        </span>
                      )}
                      {item.hasIcu && (
                        <span style={{ fontSize: '0.72rem', fontWeight: 700, background: '#ede9fe', color: '#7c3aed', padding: '2px 6px', borderRadius: '4px' }}>
                          ICU Available
                        </span>
                      )}
                    </div>

                    {/* Actions: Get Directions & Call */}
                    <div style={{ display: 'flex', gap: '8px', borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
                      <a
                        href={navUrl}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDirectionsClick(e, {
                            lat: item.latitude,
                            lng: item.longitude,
                            origin: userLocation,
                            googleMapsUrl: isGoogleMapsUrl(item.navigationUrl) ? item.navigationUrl : null,
                            name: item.name,
                            area: item.area,
                            address: item.address
                          });
                        }}
                        style={{
                          flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px',
                          padding: '7px 10px', borderRadius: '8px', background: '#0d7c6e', color: '#fff',
                          fontWeight: 700, fontSize: '0.78rem', textDecoration: 'none'
                        }}
                      >
                        Get Directions <ExternalLink size={12} />
                      </a>
                      {item.phone && (
                        <a
                          href={`tel:${item.phone.replace(/[^0-9]/g, '')}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: '5px',
                            padding: '7px 12px', borderRadius: '8px', background: '#f1f5f9', color: '#334155',
                            fontWeight: 700, fontSize: '0.78rem', textDecoration: 'none'
                          }}
                        >
                          <Phone size={12} /> Call
                        </a>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* AI Health Assistant Quick Query Bar */}
        <div style={{
          marginTop: '32px', padding: '20px 24px', borderRadius: '16px',
          background: 'linear-gradient(135deg, #f0fdfa 0%, #e6f4f2 100%)',
          border: '1px solid #99f6e4', display: 'flex', flexWrap: 'wrap',
          alignItems: 'center', justifyContent: 'space-between', gap: '16px'
        }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
              <Sparkles size={18} style={{ color: '#0d7c6e' }} />
              <strong style={{ fontSize: '0.98rem', color: '#134e4a' }}>
                Ask Niramoy AI (Grok-Powered) About Nearby Care
              </strong>
            </div>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#0f766e' }}>
              Ask in Bangla or English: &quot;কাছের ফার্মেসি দেখাও&quot; or &quot;Nearest hospital with ICU in Rajshahi&quot;. Verified with real database records.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <a
              href="/ai?q=Find+a+nearby+pharmacy+in+Rajshahi"
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                padding: '8px 14px', borderRadius: '8px', background: '#0d7c6e',
                color: '#ffffff', fontSize: '0.8rem', fontWeight: 700, textDecoration: 'none'
              }}
            >
              Ask AI Assistant 💬
            </a>
          </div>
        </div>

      </div>
    </div>
  );
}
