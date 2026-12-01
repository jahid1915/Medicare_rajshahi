import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, MapPin, Building2, Stethoscope, Pill, Truck, Activity,
  Filter, Phone, ShieldCheck, ChevronRight, List, Map, ExternalLink,
  Clock, Navigation, RefreshCw
} from 'lucide-react';
import { RAJSHAHI_AREAS } from '../../config/rajshahiGeoConfig';
import { hospitalsAPI, pharmaciesAPI } from '../../services/api';
import NiramoyInteractiveMap from '../Map/NiramoyInteractiveMap';
import useUserLocation from '../../hooks/useUserLocation';
import { buildDirectionsUrl, handleDirectionsClick, isValidCoord } from '../../utils/geolocation';

const CATEGORIES = [
  { id: 'all', label: 'All Facilities', icon: Building2 },
  { id: 'hospitals', label: 'Hospitals & Clinics', icon: Building2 },
  { id: 'doctors', label: 'Doctors', icon: Stethoscope },
  { id: 'diagnostics', label: 'Diagnostic Centers', icon: Activity },
  { id: 'pharmacies', label: 'Pharmacies', icon: Pill },
  { id: 'ambulance', label: 'Ambulance Services', icon: Truck }
];

export default function FacilityDirectoryPage() {
  const [activeCategory, setActiveCategory] = useState('all');
  const [selectedArea, setSelectedArea] = useState('All Areas');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'map'
  const [facilities, setFacilities] = useState([]);
  const [loading, setLoading] = useState(true);
  const { userLocation } = useUserLocation();

  useEffect(() => {
    let mounted = true;
    setLoading(true);

    Promise.allSettled([
      hospitalsAPI.getAll({ facility_type: "all", limit: 300 }),
      pharmaciesAPI.getAll({ limit: 150 })
    ]).then(([hospRes, pharmRes]) => {
      if (!mounted) return;
      const combined = [];

      if (hospRes.status === "fulfilled" && hospRes.value?.data) {
        hospRes.value.data.forEach(h => {
          combined.push({
            id: h._id,
            name: h.name,
            type: h.facility_type === 'diagnostic_center' ? 'diagnostics' : 'hospitals',
            categoryLabel: h.type === 'government' ? 'Govt. Hospital' : (h.facility_type === 'diagnostic_center' ? 'Diagnostic & Imaging' : 'Private Healthcare Facility'),
            area: h.area || 'Rajshahi City',
            address: h.address || `${h.area || 'Rajshahi'}, Bangladesh`,
            phone: h.phone || h.emergency_phone || '0721-775094',
            isVerified: Boolean(h.is_verified),
            services: (Array.isArray(h.services) && h.services.length > 0) ? h.services : ['Clinical Consultation', 'Emergency Triage'],
            link: h.facility_type === 'diagnostic_center' ? '/diagnostics' : '/hospitals',
            lat: h.latitude || 24.3722,
            lng: h.longitude || 88.6042
          });
        });
      }

      if (pharmRes.status === "fulfilled" && pharmRes.value?.data) {
        pharmRes.value.data.forEach(p => {
          combined.push({
            id: p._id,
            name: p.name,
            type: 'pharmacies',
            categoryLabel: p.has_delivery ? 'Verified Pharmacy (Home Delivery)' : 'Licensed Retail Pharmacy',
            area: p.area || 'Rajshahi City',
            address: p.address || `${p.area || 'Rajshahi'}, Bangladesh`,
            phone: p.phone || 'N/A',
            isVerified: Boolean(p.is_verified),
            services: ['Genuine Medicines', 'OTC Healthcare', 'Fast Delivery'],
            link: '/pharmacies',
            lat: p.latitude || 24.3700,
            lng: p.longitude || 88.6000
          });
        });
      }

      setFacilities(combined);
    }).catch(err => {
      console.error("Failed to load facilities:", err);
      if (mounted) setFacilities([]);
    }).finally(() => {
      if (mounted) setLoading(false);
    });

    return () => { mounted = false; };
  }, []);

  const filteredFacilities = useMemo(() => {
    return facilities.filter(fac => {
      const matchCat = activeCategory === 'all' || fac.type === activeCategory;
      const matchArea = selectedArea === 'All Areas' || (fac.area && fac.area.toLowerCase() === selectedArea.toLowerCase());
      const matchSearch = searchQuery.trim() === '' ||
        fac.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fac.address.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (Array.isArray(fac.services) && fac.services.some(s => s.toLowerCase().includes(searchQuery.toLowerCase())));
      return matchCat && matchArea && matchSearch;
    });
  }, [facilities, activeCategory, selectedArea, searchQuery]);

  return (
    <div className="facilities-directory-page" style={{ color: 'var(--color-text, #142422)', paddingBottom: '80px' }}>
      {/* Header Banner */}
      <section style={{
        background: 'linear-gradient(135deg, #0d7c6e 0%, #0a5f54 100%)',
        color: '#ffffff',
        padding: '52px 20px',
        position: 'relative'
      }}>
        <div style={{ maxWidth: '1100px', margin: '0 auto' }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: '8px',
            padding: '4px 12px', borderRadius: '99px',
            background: 'rgba(255,255,255,0.15)', fontSize: '0.8rem', fontWeight: 700, marginBottom: '14px'
          }}>
            <Building2 size={14} /> UNIFIED HEALTHCARE DIRECTORY
          </div>
          <h1 style={{ fontSize: 'clamp(2rem, 4vw, 2.7rem)', fontWeight: 900, margin: '0 0 10px 0', letterSpacing: '-0.02em' }}>
            Find a Healthcare Facility
          </h1>
          <p style={{ fontSize: '1.02rem', color: 'rgba(255,255,255,0.9)', maxWidth: '680px', margin: 0, lineHeight: 1.5 }}>
            Discover and connect with verified hospitals, doctor chambers, diagnostic imaging centers, licensed pharmacies, and ambulance dispatch in Rajshahi.
          </p>
        </div>
      </section>

      {/* Main Container */}
      <div style={{ maxWidth: '1100px', margin: '0 auto', padding: '36px 20px' }}>

        {/* Category Tabs */}
        <div style={{
          display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '12px',
          marginBottom: '24px', scrollbarWidth: 'none'
        }}>
          {CATEGORIES.map(cat => {
            const Icon = cat.icon;
            const active = activeCategory === cat.id;
            return (
              <button
                key={cat.id}
                onClick={() => setActiveCategory(cat.id)}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '8px',
                  padding: '10px 18px',
                  borderRadius: '99px',
                  border: active ? '1.5px solid var(--color-primary, #0d7c6e)' : '1px solid var(--color-border, #e2eceb)',
                  background: active ? 'var(--color-primary, #0d7c6e)' : 'var(--color-surface, #ffffff)',
                  color: active ? '#ffffff' : 'var(--color-text-secondary, #2f4847)',
                  fontSize: '0.85rem',
                  fontWeight: active ? 700 : 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'all 0.15s ease'
                }}
              >
                <Icon size={16} />
                {cat.label}
              </button>
            );
          })}
        </div>

        {/* Search, Area Filter & Map/List Toggle */}
        <div style={{
          display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap',
          marginBottom: '28px', background: 'var(--color-surface, #ffffff)', padding: '16px',
          borderRadius: '16px', border: '1px solid var(--color-border, #e2eceb)'
        }}>
          {/* Search bar */}
          <div style={{ position: 'relative', flex: '1 1 260px' }}>
            <Search size={18} style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-text-muted, #47615f)' }} />
            <input
              type="text"
              placeholder="Search by facility name, service, or landmark..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                width: '100%', padding: '9px 12px 9px 38px', borderRadius: '8px',
                border: '1px solid var(--color-border, #e2eceb)', fontSize: '0.88rem', outline: 'none'
              }}
            />
          </div>

          {/* Area select */}
          <div style={{ flex: '0 1 180px' }}>
            <select
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              style={{
                width: '100%', padding: '9px 12px', borderRadius: '8px',
                border: '1px solid var(--color-border, #e2eceb)', fontSize: '0.88rem', outline: 'none', background: '#fff'
              }}
            >
              {RAJSHAHI_AREAS.map(a => <option key={a} value={a}>{a}</option>)}
            </select>
          </div>

          {/* Map / List View Toggle */}
          <div style={{ display: 'flex', borderRadius: '8px', border: '1px solid var(--color-border, #e2eceb)', overflow: 'hidden' }}>
            <button
              onClick={() => setViewMode('list')}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px',
                background: viewMode === 'list' ? 'var(--color-primary-50, #f0faf9)' : '#fff',
                color: viewMode === 'list' ? 'var(--color-primary, #0d7c6e)' : 'var(--color-text-secondary, #2f4847)',
                border: 'none', fontWeight: viewMode === 'list' ? 700 : 500, fontSize: '0.82rem', cursor: 'pointer'
              }}
            >
              <List size={15} /> List
            </button>
            <button
              onClick={() => setViewMode('map')}
              style={{
                display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px',
                background: viewMode === 'map' ? 'var(--color-primary-50, #f0faf9)' : '#fff',
                color: viewMode === 'map' ? 'var(--color-primary, #0d7c6e)' : 'var(--color-text-secondary, #2f4847)',
                border: 'none', borderLeft: '1px solid var(--color-border, #e2eceb)',
                fontWeight: viewMode === 'map' ? 700 : 500, fontSize: '0.82rem', cursor: 'pointer'
              }}
            >
              <Map size={15} /> Map View
            </button>
          </div>
        </div>

        {/* Results Count */}
        <div style={{ marginBottom: '20px', fontSize: '0.9rem', color: 'var(--color-text-muted, #47615f)' }}>
          Showing <strong>{filteredFacilities.length}</strong> healthcare facilities in Rajshahi
        </div>

        {/* View Content: List Mode vs Map Mode */}
        {viewMode === 'map' ? (
          <div style={{
            background: 'var(--color-surface, #ffffff)', border: '1px solid var(--color-border, #e2eceb)',
            borderRadius: '20px', padding: '20px', marginBottom: '40px'
          }}>
            <div style={{ marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '1.15rem', fontWeight: 800, margin: '0 0 4px 0', color: 'var(--color-text, #142422)' }}>
                  Interactive Rajshahi Healthcare Map
                </h3>
                <p style={{ fontSize: '0.82rem', color: 'var(--color-text-secondary, #2f4847)', margin: 0 }}>
                  Showing {filteredFacilities.length} facilities. Click any marker for contact details and navigation.
                </p>
              </div>
              <Link
                to="/map"
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                  padding: '7px 14px', borderRadius: '8px', background: 'var(--color-primary, #0d7c6e)',
                  color: '#ffffff', fontSize: '0.8rem', fontWeight: 700, textDecoration: 'none'
                }}
              >
                Full Healthcare Map & GPS ↗
              </Link>
            </div>

            <NiramoyInteractiveMap
              userLocation={userLocation}
              locations={filteredFacilities.map(fac => ({
                id: fac.id,
                name: fac.name,
                category: fac.type === 'pharmacies' ? 'pharmacy' : (fac.type === 'hospitals' ? 'hospital' : (fac.type === 'diagnostics' ? 'diagnostic' : 'branch')),
                categoryLabel: fac.categoryLabel,
                latitude: fac.lat,
                longitude: fac.lng,
                address: fac.address,
                area: fac.area,
                phone: fac.phone,
                isVerified: fac.isVerified,
                navigationUrl: buildDirectionsUrl({
                  lat: isValidCoord(fac.lat, fac.lng) ? fac.lat : null,
                  lng: isValidCoord(fac.lat, fac.lng) ? fac.lng : null,
                  origin: userLocation,
                  name: fac.name,
                  area: fac.area,
                  address: fac.address
                }),
                link: fac.link
              }))}
              height="450px"
            />
          </div>
        ) : (
          /* List Mode */
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px' }}>
            {filteredFacilities.map(fac => (
              <div
                key={fac.id}
                style={{
                  background: 'var(--color-surface, #ffffff)',
                  border: '1px solid var(--color-border, #e2eceb)',
                  borderRadius: '16px',
                  padding: '24px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                  transition: 'border-color 0.2s, box-shadow 0.2s'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                    <span style={{
                      padding: '3px 8px', borderRadius: '6px', fontSize: '0.72rem', fontWeight: 700,
                      background: 'var(--color-primary-50, #f0faf9)', color: 'var(--color-primary, #0d7c6e)'
                    }}>
                      {fac.categoryLabel}
                    </span>
                    {fac.isVerified && (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.72rem', fontWeight: 700, color: '#16a34a' }}>
                        <ShieldCheck size={13} /> Verified
                      </span>
                    )}
                  </div>

                  <h3 style={{ fontSize: '1.1rem', fontWeight: 900, margin: '0 0 6px 0', lineHeight: 1.3 }}>
                    {fac.name}
                  </h3>

                  <div style={{ fontSize: '0.82rem', color: 'var(--color-text-muted, #47615f)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                    <MapPin size={13} /> {fac.address}
                  </div>

                  {/* Services chips */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px', marginBottom: '16px' }}>
                    {fac.services.map((s, idx) => (
                      <span key={idx} style={{
                        fontSize: '0.72rem', padding: '2px 7px', borderRadius: '4px',
                        background: 'var(--color-bg-muted, #f8fafc)', border: '1px solid var(--color-border, #e2eceb)',
                        color: 'var(--color-text-secondary, #2f4847)'
                      }}>
                        {s}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Card Actions */}
                <div style={{ borderTop: '1px solid var(--color-border, #e2eceb)', paddingTop: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.8rem', color: 'var(--color-text-muted, #47615f)', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <Phone size={13} /> {fac.phone}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                    <a
                      href={buildDirectionsUrl({
                        lat: isValidCoord(fac.lat, fac.lng) ? fac.lat : null,
                        lng: isValidCoord(fac.lat, fac.lng) ? fac.lng : null,
                        origin: userLocation,
                        name: fac.name,
                        area: fac.area,
                        address: fac.address
                      })}
                      target="_blank"
                      rel="noreferrer"
                      onClick={(e) => handleDirectionsClick(e, {
                        lat: isValidCoord(fac.lat, fac.lng) ? fac.lat : null,
                        lng: isValidCoord(fac.lat, fac.lng) ? fac.lng : null,
                        origin: userLocation,
                        name: fac.name,
                        area: fac.area,
                        address: fac.address
                      })}
                      style={{ fontSize: '0.78rem', padding: '6px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#0d7c6e', fontWeight: 700, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <Navigation size={12} /> Directions
                    </a>
                    <Link
                      to={fac.link}
                      className="btn btn-secondary"
                      style={{ fontSize: '0.78rem', padding: '6px 12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      View Details <ChevronRight size={13} />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      </div>
    </div>
  );
}
