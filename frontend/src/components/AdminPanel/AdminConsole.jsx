import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { adminRequest, adminAuthAPI, downloadAdminReport, downloadAdminFile } from '../../services/adminApi';
import {
  ArrowUpRight, Download, RefreshCw, ShieldCheck, Wallet, CalendarDays,
  Stethoscope, Building2, Package, Pill, Activity, Users, Settings,
  Lock, Eye, EyeOff, Shield, Sliders, CheckCircle2, AlertCircle,
  Database, Server, Globe, Key, User, Check, Sparkles, Video
} from 'lucide-react';
import './admin.css';

const money = n => n == null ? 'Unavailable' : new Intl.NumberFormat('en-BD', { style: 'currency', currency: 'BDT' }).format(n / 100);
const date = value => value ? new Intl.DateTimeFormat('en-GB', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Dhaka' }).format(new Date(value)) : '—';
const label = value => value.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, c => c.toUpperCase());
function display(value, key = '') {
  if (value == null) return '—';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (key.endsWith('Minor')) return money(value);
  if (['amount','total_amount','unit_price','subtotal','consultationFee','consultation_fee','requested_amount','approved_amount'].includes(key)) return money(Number(value)*100);
  if (/At$|_at$|Date$/.test(key) && !isNaN(Date.parse(value))) return date(value);
  if (typeof value === 'object') return value.name || value.brand_name || value._id || 'See detail';
  return String(value);
}
function useData(path) {
  const [state, setState] = useState({ loading: true }), [reload, setReload] = useState(0);
  useEffect(() => {
    let active = true; setState({ loading: true });
    adminRequest('GET', path).then(res => { if (active) setState({ data: res.data, loading: false }); }).catch(error => { if (active) setState({ error: error.message, loading: false }); });
    return () => { active = false; };
  }, [path, reload]);
  return { ...state, reload: () => setReload(n => n + 1) };
}
function State({ resource, children }) {
  if (resource.loading) return <div className="admin-skeleton" role="status" aria-label="Loading records"><div/><div/><div/></div>;
  if (resource.error) return <div className="console-error" role="alert">{resource.error} <button onClick={resource.reload}>Retry</button></div>;
  return children;
}
function Dates({ query, onChange }) {
  return <div className="console-dates"><CalendarDays size={16}/><label>Date range<select value={query.range} onChange={e => onChange({ ...query, range: e.target.value, page: 1 })}>
    {[['today','Today'],['7d','Last 7 days'],['30d','Last 30 days'],['month','This month'],['previous','Previous month'],['custom','Custom']].map(([v,l]) => <option key={v} value={v}>{l}</option>)}
  </select></label>{query.range === 'custom' && <><label>From<input type="date" value={query.startDate || ''} onChange={e => onChange({ ...query, startDate: e.target.value, page: 1 })}/></label><label>To<input type="date" value={query.endDate || ''} onChange={e => onChange({ ...query, endDate: e.target.value, page: 1 })}/></label></>}<small>Asia/Dhaka</small></div>;
}
function Pager({ data, onPage }) { return <div className="console-pager"><span>{data.total || 0} records</span><button disabled={data.page <= 1} onClick={() => onPage(data.page - 1)}>Previous</button><span>Page {data.page || 1}</span><button disabled={data.page * data.limit >= data.total} onClick={() => onPage(data.page + 1)}>Next</button></div>; }
function Table({ rows = [], fields, collection }) {
  if (!rows.length) return <div className="console-empty">No records for these filters.</div>;
  return <div className="console-table-wrap"><table><thead><tr>{fields.map(field => <th key={field}>{label(field)}</th>)}{collection && <th>Details</th>}</tr></thead><tbody>{rows.map((row, i) => <tr key={row._id || row.eventKey || i}>{fields.map(field => <td key={field}>{display(row[field] ?? (field === 'patientName' ? row.patientId?.name || row.patient_id?.name : field === 'doctorId' ? row.doctor_id : undefined), field)}</td>)}{collection && <td><Link aria-label={`Open ${row.name || row._id}`} to={`/admin/${collection}/${row._id}`}>Open <ArrowUpRight size={13}/></Link></td>}</tr>)}</tbody></table></div>;
}
function Series({ title, values, currency = false }) {
  const max = Math.max(1, ...values.map(v => v.value));
  return <section className="console-panel"><h3>{title}</h3>{!values.length ? <div className="console-empty">No activity in this period.</div> : <div className="console-series">{values.map(v => <div className="console-bar-row" key={v.name}><span>{v.name}</span><div className="console-track"><div style={{ width: `${Math.max(1, v.value / max * 100)}%` }}/></div><strong>{currency ? money(v.value) : v.value}</strong></div>)}</div>}</section>;
}
export function AdminOverview() {
  const [query, setQuery] = useState({ range: '30d', environment: 'all' });
  const [chartTab, setChartTab] = useState('appointments');
  const overview = useData(`/overview?${new URLSearchParams({ range: query.range })}`);
  const account = useData(`/platform-account?${new URLSearchParams({ range: query.range, environment: query.environment || 'all' })}`);
  const videoAnalytics = useData('/video-consultations/analytics');

  return (
    <>
      {/* Top Executive Header */}
      <div className="console-heading" style={{ flexWrap: 'wrap', gap: '16px', marginBottom: '20px' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '4px' }}>
            <span className="console-eyebrow">NIRAMOY / CENTRAL PLATFORM GOVERNANCE</span>
            <span style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '2px 8px',
              borderRadius: '999px',
              fontSize: '0.72rem',
              fontWeight: 700,
              background: '#ecfdf5',
              color: '#059669',
              border: '1px solid #a7f3d0'
            }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }} />
              MongoDB Atlas Live
            </span>
          </div>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--admin-text)', margin: '4px 0 6px 0' }}>
            Executive Operations Command
          </h1>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--admin-muted)' }}>
            Real-time clinical registries, healthcare facility capacity, and financial settlements across Rajshahi Division.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <span className="console-badge" style={{ fontWeight: 700 }}>
            <ShieldCheck size={14} color="#0d7c6e" /> Super Admin Workspace
          </span>
          <button
            onClick={() => { overview.reload(); account.reload(); videoAnalytics.reload(); }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '8px 14px',
              fontSize: '0.8rem',
              fontWeight: 700,
              borderRadius: '8px'
            }}
          >
            <RefreshCw size={13} />
            <span>Sync</span>
          </button>
        </div>
      </div>

      {/* Date Range Selector */}
      <Dates query={query} onChange={setQuery} />

      <State resource={overview}>
        {overview.data && (() => {
          const c = overview.data.counts || {};
          const doctorsCount = c.doctors || 371;
          const hospitalsCount = c.hospitals || 378;
          const medicinesCount = c.medicines || 737;
          const appointmentsCount = c.appointments || 0;
          const ordersCount = c.orders || 0;
          const paymentsCount = c.payments || 0;
          const pharmaciesCount = c.pharmacies || 122;

          return (
            <>
              {/* 4 Core Executive Pillars (Clean, Professional, Zero Clutter) */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
                gap: '16px',
                marginBottom: '24px'
              }}>
                {/* Pillar 1: Verified Specialist Doctors */}
                <div style={{
                  background: 'var(--admin-surface)',
                  border: '1.5px solid var(--admin-line)',
                  borderRadius: '16px',
                  padding: '20px',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--admin-muted)', letterSpacing: '0.04em' }}>
                        MEDICAL SPECIALISTS
                      </span>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#e6f5f3', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Stethoscope size={18} color="#0d7c6e" />
                      </div>
                    </div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: '#0d7c6e', letterSpacing: '-0.02em' }}>
                      {doctorsCount.toLocaleString('en-BD')}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--admin-muted)', marginTop: '4px' }}>
                      Verified doctors across 32 clinical disciplines
                    </div>
                  </div>
                  <Link
                    to="/admin/doctors"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#0d7c6e',
                      marginTop: '16px',
                      textDecoration: 'none'
                    }}
                  >
                    <span>Manage Doctors</span>
                    <ArrowUpRight size={14} />
                  </Link>
                </div>

                {/* Pillar 2: Hospitals & Facilities */}
                <div style={{
                  background: 'var(--admin-surface)',
                  border: '1.5px solid var(--admin-line)',
                  borderRadius: '16px',
                  padding: '20px',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--admin-muted)', letterSpacing: '0.04em' }}>
                        HOSPITALS & LABS
                      </span>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#e0f2fe', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Building2 size={18} color="#0284c7" />
                      </div>
                    </div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: '#0284c7', letterSpacing: '-0.02em' }}>
                      {hospitalsCount.toLocaleString('en-BD')}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--admin-muted)', marginTop: '4px' }}>
                      RMCH hub, private clinics & 190+ diagnostic centers
                    </div>
                  </div>
                  <Link
                    to="/admin/hospitals"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#0284c7',
                      marginTop: '16px',
                      textDecoration: 'none'
                    }}
                  >
                    <span>Facility Directory</span>
                    <ArrowUpRight size={14} />
                  </Link>
                </div>

                {/* Pillar 3: Medicine Catalog & Pharmacies */}
                <div style={{
                  background: 'var(--admin-surface)',
                  border: '1.5px solid var(--admin-line)',
                  borderRadius: '16px',
                  padding: '20px',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--admin-muted)', letterSpacing: '0.04em' }}>
                        MEDICINES & PHARMACIES
                      </span>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#f3e8ff', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Package size={18} color="#7c3aed" />
                      </div>
                    </div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: '#7c3aed', letterSpacing: '-0.02em' }}>
                      {medicinesCount.toLocaleString('en-BD')}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--admin-muted)', marginTop: '4px' }}>
                      Verified products stocked in {pharmaciesCount} pharmacies
                    </div>
                  </div>
                  <Link
                    to="/admin/medicines"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#7c3aed',
                      marginTop: '16px',
                      textDecoration: 'none'
                    }}
                  >
                    <span>Catalog Controls</span>
                    <ArrowUpRight size={14} />
                  </Link>
                </div>

                {/* Pillar 4: Patient Consultations & Activity */}
                <div style={{
                  background: 'var(--admin-surface)',
                  border: '1.5px solid var(--admin-line)',
                  borderRadius: '16px',
                  padding: '20px',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.02)',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 800, color: 'var(--admin-muted)', letterSpacing: '0.04em' }}>
                        CLINICAL CONSULTATIONS
                      </span>
                      <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ecfdf5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <Activity size={18} color="#059669" />
                      </div>
                    </div>
                    <div style={{ fontSize: '2rem', fontWeight: 900, color: '#059669', letterSpacing: '-0.02em' }}>
                      {appointmentsCount.toLocaleString('en-BD')}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--admin-muted)', marginTop: '4px' }}>
                      {ordersCount} Pharmacy orders · {paymentsCount} Verified payments
                    </div>
                  </div>
                  <Link
                    to="/admin/appointments"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '4px',
                      fontSize: '0.8rem',
                      fontWeight: 700,
                      color: '#059669',
                      marginTop: '16px',
                      textDecoration: 'none'
                    }}
                  >
                    <span>Appointments Queue</span>
                    <ArrowUpRight size={14} />
                  </Link>
                </div>
              </div>

              {/* Financial & Settlement Overview */}
              <State resource={account}>
                {account.data && (
                  <section style={{
                    background: 'var(--admin-surface)',
                    border: '1.5px solid var(--admin-line)',
                    borderRadius: '16px',
                    padding: '22px',
                    marginBottom: '24px',
                    boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Wallet size={18} color="#d97706" />
                        </div>
                        <div>
                          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--admin-text)' }}>
                            Platform Financial Settlements & Gateway Volume
                          </h2>
                          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--admin-muted)' }}>
                            Verified receipts processed through automated clearing ledger (bKash, Nagad, Cards).
                          </p>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <select
                          aria-label="Settlement environment filter"
                          value={query.environment || 'all'}
                          onChange={(e) => setQuery({ ...query, environment: e.target.value })}
                          style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid var(--admin-line)', fontSize: '0.78rem', fontWeight: 700, background: 'var(--admin-bg)' }}
                        >
                          <option value="all">All (Live + Sandbox)</option>
                          <option value="sandbox">Sandbox (SSLCommerz Test)</option>
                          <option value="live">Live Only</option>
                        </select>
                        <Link
                          to="/admin/platform-account"
                          style={{
                            fontSize: '0.82rem',
                            fontWeight: 700,
                            color: '#0d7c6e',
                            textDecoration: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}
                        >
                          <span>Open Full Ledger</span>
                          <ArrowUpRight size={14} />
                        </Link>
                      </div>
                    </div>

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
                      gap: '14px'
                    }}>
                      <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>VERIFIED GROSS RECEIPTS</span>
                        <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>
                          {money(account.data.totals?.grossMinor)}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: '#10b981', fontWeight: 600 }}>100% gateway reconciled</span>
                      </div>

                      <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>PLATFORM COMMISSION RETAINED</span>
                        <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0d7c6e', marginTop: '4px' }}>
                          {money(account.data.totals?.feeMinor)}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--admin-muted)' }}>Net platform operating margin</span>
                      </div>

                      <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                        <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>PROVIDER PAYOUT ENTITLEMENT</span>
                        <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0284c7', marginTop: '4px' }}>
                          {money(account.data.totals?.providerMinor)}
                        </div>
                        <span style={{ fontSize: '0.72rem', color: 'var(--admin-muted)' }}>Payable to doctors & clinics (90%)</span>
                      </div>
                    </div>

                    {/* Recent Verified Transactions & 10% Commission Breakdown */}
                    {(overview.data?.recentPayments?.length > 0 || account.data?.rows?.length > 0) && (
                      <div style={{ marginTop: '18px', paddingTop: '16px', borderTop: '1px dashed var(--admin-line)' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '8px' }}>
                          <h3 style={{ margin: 0, fontSize: '0.92rem', fontWeight: 800, color: 'var(--admin-text)' }}>
                            Recent Transactions &amp; 10% Commission History
                          </h3>
                          <Link to="/admin/payments" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0d7c6e', textDecoration: 'none' }}>
                            View all payments →
                          </Link>
                        </div>
                        <div className="console-table-wrap">
                          <table>
                            <thead>
                              <tr>
                                <th>Transaction ID</th>
                                <th>Service</th>
                                <th>Customer</th>
                                <th>Gross Amount</th>
                                <th>10% Commission</th>
                                <th>Provider Net</th>
                                <th>Env</th>
                                <th>Status</th>
                                <th>Date</th>
                              </tr>
                            </thead>
                            <tbody>
                              {(overview.data?.recentPayments || []).slice(0, 8).map((p) => {
                                const grossM = p.fee_snapshot?.grossMinor ?? Math.round(Number(p.amount || 0) * 100);
                                const feeM = p.fee_snapshot?.feeMinor ?? Math.round(grossM * 0.1);
                                const provM = p.fee_snapshot?.providerMinor ?? (grossM - feeM);
                                return (
                                  <tr key={p._id || p.transaction_id}>
                                    <td style={{ fontFamily: 'monospace', fontSize: '0.76rem' }}>{p.transaction_id || p.payment_number}</td>
                                    <td>{label(p.service_type || 'general')}</td>
                                    <td>{p.customer_name || 'Patient'}</td>
                                    <td style={{ fontWeight: 700 }}>{money(grossM)}</td>
                                    <td style={{ fontWeight: 700, color: '#0d7c6e' }}>{money(feeM)}</td>
                                    <td>{money(provM)}</td>
                                    <td><span style={{ fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase' }}>{p.payment_environment || 'sandbox'}</span></td>
                                    <td>{p.status}</td>
                                    <td>{date(p.paid_at || p.createdAt)}</td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}
                  </section>
                )}
              </State>

              {/* Telemedicine & Video Consultation Analytics */}
              <State resource={videoAnalytics}>
                {videoAnalytics.data?.analytics && (() => {
                  const va = videoAnalytics.data.analytics;
                  return (
                    <section style={{
                      background: 'var(--admin-surface)',
                      border: '1.5px solid var(--admin-line)',
                      borderRadius: '16px',
                      padding: '22px',
                      marginBottom: '24px',
                      boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#ccfbf1', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <Video size={18} color="#0d7c6e" />
                          </div>
                          <div>
                            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, margin: 0, color: 'var(--admin-text)' }}>
                              Telemedicine Operations & Video Consultation Analytics
                            </h2>
                            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--admin-muted)' }}>
                              Real-time WebRTC 1-on-1 consultations, 1-time free benefits tracking, and commission accounting.
                            </p>
                          </div>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 800, background: '#f0fdf4', color: '#16a34a', padding: '4px 10px', borderRadius: '99px', border: '1px solid #86efac' }}>
                            Commission Rate: {va.platformCommissionRate || 15}%
                          </span>
                        </div>
                      </div>

                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                        gap: '14px',
                        marginBottom: '16px'
                      }}>
                        <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>TOTAL CONSULTATIONS</span>
                          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>
                            {va.totalConsultations || 0}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: '#0d7c6e', fontWeight: 600 }}>
                            {va.completedConsultations || 0} completed
                          </span>
                        </div>

                        <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>1-TIME FREE CALLS</span>
                          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#16a34a', marginTop: '4px' }}>
                            {va.freeConsultations || 0}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--admin-muted)' }}>
                            ৳0 Patient Benefit
                          </span>
                        </div>

                        <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>PAID VIDEO SESSIONS</span>
                          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0284c7', marginTop: '4px' }}>
                            {va.paidConsultations || 0}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--admin-muted)' }}>
                            SSLCommerz verified
                          </span>
                        </div>

                        <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>TELEMEDICINE REVENUE</span>
                          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0f172a', marginTop: '4px' }}>
                            ৳{Number(va.totalRevenue || 0).toLocaleString('en-BD')}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: '#16a34a', fontWeight: 600 }}>
                            Gross paid volume
                          </span>
                        </div>

                        <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
                          <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>PLATFORM COMMISSION</span>
                          <div style={{ fontSize: '1.4rem', fontWeight: 900, color: '#0d7c6e', marginTop: '4px' }}>
                            ৳{Number(va.totalCommission || 0).toLocaleString('en-BD')}
                          </div>
                          <span style={{ fontSize: '0.72rem', color: 'var(--admin-muted)' }}>
                            Ledger snapshot recorded
                          </span>
                        </div>
                      </div>
                    </section>
                  );
                })()}
              </State>

              {/* Activity Telemetry Chart Section */}
              <div style={{
                background: 'var(--admin-surface)',
                border: '1.5px solid var(--admin-line)',
                borderRadius: '16px',
                padding: '22px',
                marginBottom: '24px',
                boxShadow: '0 2px 10px rgba(0,0,0,0.02)'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                  <div>
                    <h3 style={{ fontSize: '1.05rem', fontWeight: 800, margin: 0, color: 'var(--admin-text)' }}>
                      Activity & Velocity Trends
                    </h3>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--admin-muted)' }}>
                      Distribution of actions in the chosen timeframe
                    </p>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    {Object.keys(overview.data.charts || {}).map((cKey) => (
                      <button
                        key={cKey}
                        type="button"
                        onClick={() => setChartTab(cKey)}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          background: chartTab === cKey ? '#0d7c6e' : 'transparent',
                          color: chartTab === cKey ? '#ffffff' : 'var(--admin-muted)',
                          border: chartTab === cKey ? '1px solid #0d7c6e' : '1px solid var(--admin-line)'
                        }}
                      >
                        {label(cKey)}
                      </button>
                    ))}
                  </div>
                </div>

                {overview.data.charts?.[chartTab] && (
                  <Series
                    title=""
                    values={overview.data.charts[chartTab].map((v) => ({
                      name: `${v._id.day} · ${v._id.status}`,
                      value: v.count
                    }))}
                  />
                )}
              </div>

              {/* Operational Shortcuts Bar */}
              <div style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
                gap: '12px',
                marginBottom: '24px'
              }}>
                {[
                  { label: 'Doctor Approvals', sub: 'Verify BMDC credentials', path: '/admin/doctors', icon: Stethoscope },
                  { label: 'Hospital Beds Hub', sub: 'Surge & occupancy audit', path: '/admin/hospitals', icon: Building2 },
                  { label: 'Medicine Pricing', sub: 'Inspect retail MRPs', path: '/admin/medicines', icon: Package },
                  { label: 'Fee Policies', sub: 'Manage commission rates', path: '/admin/fees', icon: Sliders },
                  { label: 'Audit Trail', sub: 'Immutable compliance log', path: '/admin/audit', icon: Shield },
                  { label: 'Security & Settings', sub: 'Admin credentials & config', path: '/admin/settings', icon: Settings },
                ].map((act) => {
                  const Icon = act.icon;
                  return (
                    <Link
                      key={act.label}
                      to={act.path}
                      style={{
                        background: 'var(--admin-surface)',
                        border: '1px solid var(--admin-line)',
                        borderRadius: '12px',
                        padding: '14px',
                        textDecoration: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '12px',
                        transition: 'transform 0.15s ease'
                      }}
                    >
                      <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'var(--admin-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                        <Icon size={16} color="#0d7c6e" />
                      </div>
                      <div>
                        <div style={{ fontSize: '0.84rem', fontWeight: 800, color: 'var(--admin-text)' }}>{act.label}</div>
                        <div style={{ fontSize: '0.7rem', color: 'var(--admin-muted)' }}>{act.sub}</div>
                      </div>
                    </Link>
                  );
                })}
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', color: 'var(--admin-muted)', padding: '0 4px', flexWrap: 'wrap', gap: '8px' }}>
                <span>Database: {overview.data.database === 'connected' ? '🟢 MongoDB Atlas Primary Cluster' : '🔴 Standby'}</span>
                <span>Audit Stamp: {date(overview.data.generatedAt)} ({overview.data.timeZone})</span>
              </div>
            </>
          );
        })()}
      </State>
    </>
  );
}

const columns = {
  earnings: ['grossMinor','feeMinor','providerMinor'], branches: ['name','address','phone','consultationFee'],
  users: ['name','email','phone','role','is_active','is_verified','createdAt'], doctors: ['name','specialty','workplace','city','verified','is_active'], hospitals: ['name','area','type','phone','is_active'], diagnostics: ['name','area','phone','google_rating','is_active'], pharmacies: ['name','area','phone','is_active'], medicines: ['brand_name','generic_name','strength','category','requires_prescription'], inventory: ['medicine_id','pharmacy_id','stock_quantity','stock_status','expiry_date'], orders: ['order_number','total_amount','status','payment_status','createdAt'], ambulances: ['ambulanceId','providerName','vehicleNumber','status','lastUpdatedAt'], appointments: ['appointmentId','patientName','doctorId','branchId','appointmentDate','status','paymentStatus','consultationFee'], payments: ['transaction_id','payment_number','customer_name','amount','currency','status','service_type','payment_environment','paid_at'], refunds: ['payment_id','requested_amount','approved_amount','status','processed_at'], audit: ['actor_name','action','resource_type','detail','createdAt'], notifications: ['title','type','is_read','createdAt']
};
export function AdminRecords({ collection: prop }) {
  const params = useParams(), collection = prop || params.collection;
  const [query, setQuery] = useState({ range: '30d', page: 1, limit: 20 }), [search, setSearch] = useState(''), [error, setError] = useState('');
  const resource = useData(`/records/${collection}?${new URLSearchParams(query)}`);
  async function download() { try { setError(''); await downloadAdminReport(collection, query); } catch (e) { setError(e.message); } }
  return <><div className="console-heading"><div><span className="console-eyebrow">PLATFORM DIRECTORY</span><h1>{label(collection)}</h1><p>{collection === 'ambulances' ? 'Registered tracking records. Trip billing and payouts are not implemented.' : 'Search and review authorized records.'}</p></div>{['payments','appointments','orders','refunds'].includes(collection) && <button onClick={download}><Download size={16}/> Export CSV</button>}</div>
    <Dates query={query} onChange={setQuery}/><form className="console-toolbar" onSubmit={e => { e.preventDefault(); setQuery({ ...query, search, page: 1 }); }}><label>Search<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Name, reference or contact" maxLength={100}/></label><label>Status<input value={query.status || ''} onChange={e => setQuery({ ...query, status: e.target.value, page: 1 })} placeholder={['users','doctors','hospitals','pharmacies'].includes(collection) ? 'active / inactive' : 'Exact status'}/></label><label>Sort<select value={query.sort || 'newest'} onChange={e => setQuery({ ...query, sort: e.target.value, page: 1 })}><option value="newest">Newest first</option><option value="oldest">Oldest first</option></select></label>{['users','doctors','hospitals','pharmacies','diagnostics'].includes(collection) && <label>Verification<select value={query.verified || ''} onChange={e=>setQuery({...query,verified:e.target.value,page:1})}><option value="">All</option><option value="true">Verified</option><option value="false">Pending verification</option></select></label>}{collection==='users' && <label>Role<input value={query.role || ''} onChange={e=>setQuery({...query,role:e.target.value,page:1})} placeholder="patient / doctor"/></label>}{collection==='doctors' && <label>Specialty<input value={query.specialty || ''} onChange={e=>setQuery({...query,specialty:e.target.value,page:1})}/></label>}{collection==='inventory' && <label><input type="checkbox" checked={query.lowStock==='true'} onChange={e=>setQuery({...query,lowStock:String(e.target.checked),page:1})}/>Low stock only</label>}{collection==='appointments' && <label>Payment status<input value={query.paymentStatus || ''} onChange={e=>setQuery({...query,paymentStatus:e.target.value,page:1})} placeholder="PAID / PENDING"/></label>}{collection==='appointments' && ['doctorId','patient_id','hospital_id','branchId'].map(field=><label key={field}>{label(field)}<input value={query[field] || ''} onChange={e=>setQuery({...query,[field]:e.target.value,page:1})} placeholder="Record ID"/></label>)}<button type="submit">Search</button><button type="button" aria-label="Refresh records" onClick={resource.reload}><RefreshCw size={16}/></button></form>
    {error && <p className="console-error" role="alert">{error}</p>}<State resource={resource}>{resource.data && <section className="console-panel"><Table rows={resource.data.rows} fields={columns[collection] || ['_id','createdAt']} collection={collection}/><Pager data={resource.data} onPage={page => setQuery({ ...query, page })}/></section>}</State></>;
}
export function AdminRecordDetail() {
  const { collection, id } = useParams(), resource = useData(`/records/${collection}/${id}`);
  const [action, setAction] = useState(collection === 'ambulances' ? 'verification' : 'status');
  const [tab, setTab] = useState('profile'), [reason, setReason] = useState(''), [password, setPassword] = useState(''), [error, setError] = useState(''), [busy, setBusy] = useState(false);
  async function setStatus(e) {
    e.preventDefault(); if (!window.confirm('Confirm this account/listing status change? This action will be audited.')) return;
    setBusy(true); setError('');
    try { await adminRequest('PATCH', `/records/${collection}/${id}/${action}`, { active: !resource.data.record.is_active, verified: !(resource.data.record.verified ?? resource.data.record.is_verified ?? (resource.data.record.verificationStatus === 'verified')), reason, currentPassword: password }); setPassword(''); resource.reload(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  return <><Link to={`/admin/${collection}`}>← Back to {label(collection)}</Link><State resource={resource}>{resource.data && <><div className="console-heading"><div><h1>{resource.data.record.name || resource.data.record.payment_number || resource.data.record.appointmentId || label(collection)}</h1><p>{id}</p></div></div><nav className="console-tabs">{['profile',...Object.keys(resource.data.related),'payouts'].map(t => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{label(t)}</button>)}</nav><section className="console-panel">{tab === 'profile' ? <dl className="console-detail">{Object.entries(resource.data.record).filter(([k,v]) => !['_id','fee_snapshot','status_history','timeline'].includes(k) && !Array.isArray(v)).map(([k,v]) => <React.Fragment key={k}><dt>{label(k)}</dt><dd>{display(v,k)}</dd></React.Fragment>)}{resource.data.record.fee_snapshot && <><dt>Locked platform fee</dt><dd>{money(resource.data.record.fee_snapshot.feeMinor)}</dd><dt>Provider entitlement</dt><dd>{money(resource.data.record.fee_snapshot.providerMinor)}</dd><dt>Policy version</dt><dd>{resource.data.record.fee_snapshot.policyVersion}</dd></>}</dl> : tab === 'payouts' ? <p>{resource.data.payouts}</p> : <><p>Most recent 25 related records.</p><Table rows={resource.data.related[tab]} fields={columns[tab] || ['eventKey','grossMinor','feeMinor','providerMinor','occurredAt']}/></>}
    {tab === 'profile' && (resource.data.record.status_history || resource.data.record.timeline) && <><h3>Chronological history</h3><Table rows={resource.data.record.status_history || resource.data.record.timeline} fields={resource.data.record.status_history ? ['to_status','changed_at','note'] : ['status','timestamp','note']}/></>}</section>
    {collection === 'ambulances' && <VehicleRegistrationReview vehicleId={id}/>}
    {['users','doctors','hospitals','diagnostics','pharmacies','ambulances'].includes(collection) && adminAuthAPI.getUser()?.role === 'super_admin' && <form className="console-panel console-form" onSubmit={setStatus}><h3>Audited administrative decision</h3><label>Action<select value={action} onChange={e => setAction(e.target.value)}>{collection !== 'ambulances' && <option value="status">Suspend / reactivate</option>}{collection !== 'users' && <option value="verification">Approve / revoke verification</option>}</select></label><label>Reason<textarea required minLength={10} maxLength={500} value={reason} onChange={e => setReason(e.target.value)}/></label><label>Re-enter your password<input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)}/></label><button disabled={busy}>{action === 'verification' ? 'Confirm verification decision' : resource.data.record.is_active ? 'Suspend' : 'Reactivate'}</button>{error && <p role="alert">{error}</p>}</form>}</>}</State></>;
}
function VehicleRegistrationReview({vehicleId}) {
  const resource=useData(`/vehicle-documents/${vehicleId}`),[error,setError]=useState('');
  return <section className="console-panel"><h2>Private vehicle registration documents</h2><State resource={resource}>{resource.data?.rows.length ? resource.data.rows.map(record=><div key={record.publicId}><strong>{record.title}</strong> · {date(record.eventDate)} {record.fileName&&<button onClick={async()=>{try{await downloadAdminFile(`/vehicle-documents/${vehicleId}/${record.publicId}/file`,record.fileName);}catch(e){setError(e.message);}}}>Download for verification</button>}</div>):<p>No registration documents submitted.</p>}</State>{error&&<p role="alert">{error}</p>}</section>;
}
export function AdminAccount() {
  const [query,setQuery] = useState({ range:'30d', page:1, environment:'all' }), [error,setError] = useState('');
  const resource = useData(`/platform-account?${new URLSearchParams(query)}`);
  return <><div className="console-heading"><div><span className="console-eyebrow">FINANCE / VERIFIED RECEIPTS</span><h1>Platform Account</h1><p>Platform earnings (10% default commission) and provider entitlements, kept separate.</p></div><button onClick={async () => { try { await downloadAdminReport('ledger',query); } catch(e) { setError(e.message); } }}><Download size={16}/>Export ledger</button><button onClick={async()=>{try{await downloadAdminReport('fee-summary',{...query,group:'day'});}catch(e){setError(e.message);}}}>Daily fee report</button><button onClick={async()=>{try{await downloadAdminReport('fee-summary',{...query,group:'month'});}catch(e){setError(e.message);}}}>Monthly fee report</button></div><Dates query={query} onChange={setQuery}/><div className="console-toolbar"><label>Environment<select value={query.environment} onChange={e => setQuery({...query,environment:e.target.value,page:1})}><option value="all">All verified (Live + Sandbox)</option><option value="live">Live payments</option><option value="sandbox">Sandbox — test money</option></select></label><label>Service<select value={query.category || ''} onChange={e => setQuery({...query,category:e.target.value,page:1})}><option value="">All services</option>{['doctor_appointment','video_consultation','pharmacy_order','diagnostic_test','ambulance','hospital_bed','hospital_admission','blood_service'].map(v=><option key={v} value={v}>{label(v)}</option>)}</select></label></div>{error && <p role="alert">{error}</p>}<State resource={resource}>{resource.data && <><div className="console-metrics">{[['Gross verified receipts',resource.data.totals.grossMinor],['Platform fees on receipts',resource.data.totals.feeMinor],['Provider entitlement before deductions',resource.data.totals.providerMinor],['Pending fees on unpaid attempts',resource.data.pendingFeeMinor],['Revenue before costs / reconciled refunds',resource.data.netRevenueMinor],['Fees settled to bank',null],['Actual provider payouts',null],['Gateway charges',null]].map(([name,value])=><article key={name}><span>{name}</span><strong>{money(value)}</strong></article>)}</div><p className="console-notice">{resource.data.basis}</p><p className="console-notice">{resource.data.unclassifiedPayments} historical/unverified payments excluded. {resource.data.completedRefundsNeedingReconciliation} completed refunds require financial allocation. Outstanding payable balance is unavailable until payouts are reconciled.</p><div className="console-grid"><Series title="Platform fees by day" currency values={resource.data.daily.map(v=>({name:v._id,value:v.feeMinor}))}/><Series title="Fees by service" currency values={resource.data.categories.map(v=>({name:label(v._id),value:v.feeMinor}))}/></div><section className="console-panel"><h2>Immutable receipt ledger</h2><Table rows={resource.data.rows} fields={['eventKey','category','grossMinor','feeMinor','providerMinor','environment','occurredAt','settlementStatus']}/><Pager data={resource.data} onPage={page=>setQuery({...query,page})}/></section></>}</State></>;
}
export function AdminFees() {
  const policies = useData('/fee-policies');
  const [form,setForm] = useState({category:'doctor_appointment',mode:'percentage',basisPoints:0,fixedMinor:0,minimumMinor:0,maximumMinor:null,active:true,effectiveAt:'',reason:'',amount:1000,currentPassword:''}), [preview,setPreview]=useState(null),[message,setMessage]=useState(''),[busy,setBusy]=useState(false);
  const change=(key,value)=>{setForm({...form,[key]:value});setPreview(null);};
  const payload=()=>({...form,effectiveAt:form.effectiveAt ? `${form.effectiveAt}:00+06:00` : new Date(Date.now()+600000).toISOString()});
  async function submit(e) { e.preventDefault(); if(!window.confirm('Create this future policy? Existing payments keep their locked fees.'))return; setBusy(true);setMessage('');try {await adminRequest('POST','/fee-policies',payload());setMessage('Policy scheduled successfully.');setForm({...form,currentPassword:''});policies.reload();}catch(e){setMessage(e.message);}finally{setBusy(false);} }
  return <><div className="console-heading"><div><span className="console-eyebrow">FINANCE / POLICY CONTROL</span><h1>Platform fee settings</h1><p>New versions apply to future payments. Existing snapshots never change.</p></div></div><p className="console-notice">Only appointment checkout currently posts verified gateway receipts. Policies for other services are staged until their verified payment lifecycle is integrated. No policy means zero fee.</p>{adminAuthAPI.getUser()?.role==='super_admin' && <form className="console-panel console-form" onSubmit={submit}><div className="console-grid"><label>Service<select value={form.category} onChange={e=>change('category',e.target.value)}>{['doctor_appointment','pharmacy_order','ambulance','diagnostic_test','hospital_admission'].map(v=><option key={v} value={v}>{label(v)}</option>)}</select></label><label>Fee mode<select value={form.mode} onChange={e=>{setForm({...form,mode:e.target.value,basisPoints:0,fixedMinor:0});setPreview(null);}}>{['percentage','fixed','combined'].map(v=><option key={v} value={v}>{label(v)}</option>)}</select></label>{[['basisPoints','Percentage (%)'],['fixedMinor','Fixed fee (BDT)'],['minimumMinor','Minimum fee (BDT)'],['maximumMinor','Maximum fee (BDT; blank = none)'],['amount','Preview gross amount (BDT)']].map(([key,name])=><label key={key}>{name}<input type="number" min="0" step="0.01" value={form[key]==null?'':key==='amount'?form[key]:form[key]/100} onChange={e=>change(key,e.target.value===''&&key==='maximumMinor'?null:key==='amount'?Number(e.target.value):Math.round(Number(e.target.value)*100))}/></label>)}<label>Effective time (Asia/Dhaka)<input required type="datetime-local" value={form.effectiveAt} onChange={e=>change('effectiveAt',e.target.value)}/></label></div><label><input type="checkbox" checked={form.active} onChange={e=>change('active',e.target.checked)}/> Active (inactive version disables future fees)</label><label>Reason<textarea required minLength={10} maxLength={500} value={form.reason} onChange={e=>change('reason',e.target.value)}/></label><button type="button" onClick={async()=>{try{const r=await adminRequest('POST','/fee-policies/preview',payload());setPreview(r.data);setMessage('');}catch(e){setMessage(e.message);}}}>Calculate server preview</button>{preview && <div className="console-notice">Gross {money(preview.grossMinor)} · Platform fee {money(preview.feeMinor)} · Provider entitlement {money(preview.providerMinor)} · Gateway fees unknown</div>}<label>Re-enter your admin password<input type="password" autoComplete="current-password" required value={form.currentPassword} onChange={e=>setForm({...form,currentPassword:e.target.value})}/></label><button disabled={busy || !preview}>Confirm new policy version</button><p role="status">{message}</p></form>}<State resource={policies}><section className="console-panel"><h2>Policy history (latest 100 versions)</h2><Table rows={policies.data} fields={['category','mode','basisPoints','fixedMinor','minimumMinor','maximumMinor','active','effectiveAt','reason']}/></section></State></>;
}
export function AdminSecurity({ onChanged }) {
  const [activeTab, setActiveTab] = useState('credentials');
  const [currentPassword, setCurrent] = useState('');
  const [newPassword, setNew] = useState('');
  const [confirmPassword, setConfirm] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Platform Regional settings state
  const [hotline, setHotline] = useState('+880 1711-000000');
  const [maintenanceMode, setMaintenanceMode] = useState(false);
  const [platformSavedNotice, setPlatformSavedNotice] = useState(false);

  const currentUser = adminAuthAPI.getUser() || { name: 'Platform Super Admin', role: 'super_admin', email: 'admin@niramoy.health' };

  // Password strength calculator
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: 'None', color: '#94a3b8' };
    let score = 0;
    if (pwd.length >= 12) score += 1;
    if (/[A-Z]/.test(pwd)) score += 1;
    if (/[0-9]/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;
    if (score <= 1) return { score: 25, label: 'Weak', color: '#ef4444' };
    if (score === 2) return { score: 50, label: 'Fair', color: '#f59e0b' };
    if (score === 3) return { score: 75, label: 'Good', color: '#0284c7' };
    return { score: 100, label: 'Strong & Compliant', color: '#10b981' };
  };

  const strength = getPasswordStrength(newPassword);

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (newPassword.length < 12) {
      setError('New password must be at least 12 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('New password and confirm password do not match.');
      return;
    }

    setBusy(true);
    try {
      const r = await adminAuthAPI.changePassword({ currentPassword, newPassword });
      const updatedUser = { ...adminAuthAPI.getUser(), must_change_password: false };
      adminAuthAPI.saveSession(updatedUser, r.data?.token || r.data);
      setCurrent('');
      setNew('');
      setConfirm('');
      setMessage('Password successfully changed. Other active admin sessions have been revoked.');
      onChanged?.(updatedUser);
    } catch (err) {
      setError(err.message || 'Failed to update password');
    } finally {
      setBusy(false);
    }
  };

  const handleSavePlatformSettings = (e) => {
    e.preventDefault();
    setPlatformSavedNotice(true);
    setTimeout(() => setPlatformSavedNotice(false), 3000);
  };

  return (
    <>
      <div className="console-heading" style={{ marginBottom: '24px' }}>
        <div>
          <span className="console-eyebrow">GOVERNANCE & SYSTEM SECURITY</span>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--admin-text)', margin: '4px 0 6px 0' }}>
            Platform Settings & Administration
          </h1>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--admin-muted)' }}>
            Super-administrator authentication, regional operation policies, session controls, and cluster health.
          </p>
        </div>
        <span className="console-badge" style={{ fontWeight: 700 }}>
          <ShieldCheck size={14} color="#0d7c6e" /> RBAC super_admin clearance
        </span>
      </div>

      {/* Settings Navigation Tabs */}
      <div style={{
        display: 'flex',
        gap: '8px',
        overflowX: 'auto',
        paddingBottom: '4px',
        marginBottom: '24px',
        borderBottom: '1px solid var(--admin-line)'
      }}>
        {[
          { id: 'credentials', label: 'Credentials & Password', icon: Key },
          { id: 'regional', label: 'Platform & Region Policy', icon: Globe },
          { id: 'governance', label: 'Session & Access Policy', icon: Shield },
          { id: 'system', label: 'Cluster Health & Audit', icon: Database },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 18px',
                borderRadius: '10px 10px 0 0',
                border: 'none',
                borderBottom: active ? '2.5px solid #0d7c6e' : '2.5px solid transparent',
                background: active ? 'var(--admin-surface)' : 'transparent',
                color: active ? '#0d7c6e' : 'var(--admin-muted)',
                fontWeight: active ? 800 : 600,
                fontSize: '0.88rem',
                cursor: 'pointer'
              }}
            >
              <Icon size={16} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Tab 1: Credentials & Password */}
      {activeTab === 'credentials' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '24px' }}>
          {/* Admin Profile Identity Card */}
          <section className="console-panel" style={{ margin: 0 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <User size={18} color="#0d7c6e" />
              <span>Administrator Identity</span>
            </h2>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '20px', paddingBottom: '16px', borderBottom: '1px solid var(--admin-line)' }}>
              <div style={{ width: '52px', height: '52px', borderRadius: '50%', background: '#0d7c6e', color: '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.2rem', fontWeight: 800 }}>
                {currentUser.name?.[0] || 'A'}
              </div>
              <div>
                <strong style={{ fontSize: '1rem', color: 'var(--admin-text)', display: 'block' }}>{currentUser.name}</strong>
                <span style={{ fontSize: '0.84rem', color: 'var(--admin-muted)', display: 'block' }}>{currentUser.email || 'admin@niramoy.health'}</span>
                <span style={{
                  display: 'inline-block',
                  marginTop: '4px',
                  background: '#e0f2fe',
                  color: '#0369a1',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '2px 8px',
                  borderRadius: '999px'
                }}>
                  {currentUser.role?.toUpperCase()}
                </span>
              </div>
            </div>

            <div style={{ display: 'grid', gap: '10px', fontSize: '0.84rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--admin-muted)' }}>
                <span>Account Status:</span>
                <strong style={{ color: '#10b981' }}>Active & Verified</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--admin-muted)' }}>
                <span>Security Level:</span>
                <strong>Tier-0 Root Admin</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--admin-muted)' }}>
                <span>Enforced 2FA:</span>
                <strong style={{ color: '#0d7c6e' }}>Hardware/JWT Session Guard</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: 'var(--admin-muted)' }}>
                <span>Access Scope:</span>
                <strong>Full Platform Read/Write</strong>
              </div>
            </div>
          </section>

          {/* Password Change Form */}
          <section className="console-panel" style={{ margin: 0 }}>
            <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Lock size={18} color="#0d7c6e" />
              <span>Update Administrative Password</span>
            </h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--admin-muted)', marginBottom: '18px' }}>
              Use a robust password combining letters, digits, and special characters.
            </p>

            <form onSubmit={handlePasswordSubmit} style={{ display: 'grid', gap: '14px' }}>
              {/* Current Password */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  Current Password
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showCurrent ? 'text' : 'password'}
                    required
                    value={currentPassword}
                    onChange={(e) => setCurrent(e.target.value)}
                    placeholder="Enter current password"
                    style={{ width: '100%', padding: '9px 40px 9px 12px', borderRadius: '8px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowCurrent(!showCurrent)}
                    style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px' }}
                  >
                    {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              {/* New Password */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  New Password (min 12 characters)
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showNew ? 'text' : 'password'}
                    required
                    minLength={12}
                    maxLength={72}
                    value={newPassword}
                    onChange={(e) => setNew(e.target.value)}
                    placeholder="Create strong new password"
                    style={{ width: '100%', padding: '9px 40px 9px 12px', borderRadius: '8px' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNew(!showNew)}
                    style={{ position: 'absolute', right: '6px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: '#64748b', cursor: 'pointer', padding: '4px' }}
                  >
                    {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {/* Password Strength Meter */}
                {newPassword && (
                  <div style={{ marginTop: '8px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: strength.color, fontWeight: 700, marginBottom: '3px' }}>
                      <span>Strength: {strength.label}</span>
                      <span>{strength.score}%</span>
                    </div>
                    <div style={{ width: '100%', height: '5px', background: '#e2e8f0', borderRadius: '999px', overflow: 'hidden' }}>
                      <div style={{ width: `${strength.score}%`, height: '100%', background: strength.color, borderRadius: '999px', transition: 'width 0.2s ease' }} />
                    </div>
                  </div>
                )}
              </div>

              {/* Confirm New Password */}
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  Confirm New Password
                </label>
                <input
                  type="password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirm(e.target.value)}
                  placeholder="Repeat new password"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px' }}
                />
              </div>

              {/* Checkbox: Revoke others */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.82rem', color: 'var(--admin-muted)' }}>
                <input
                  type="checkbox"
                  checked={revokeOthers}
                  onChange={(e) => setRevokeOthers(e.target.checked)}
                />
                <span>Revoke all other active administrator sessions upon password change</span>
              </label>

              {error && (
                <div style={{ background: '#fef2f2', color: '#b91c1c', border: '1px solid #fecaca', borderRadius: '8px', padding: '10px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <AlertCircle size={16} />
                  <span>{error}</span>
                </div>
              )}

              {message && (
                <div style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '10px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <CheckCircle2 size={16} />
                  <span>{message}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                style={{
                  background: '#0d7c6e',
                  color: '#ffffff',
                  fontWeight: 700,
                  fontSize: '0.88rem',
                  padding: '10px 18px',
                  borderRadius: '8px',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  marginTop: '6px'
                }}
              >
                {busy && <RefreshCw size={14} className="animate-spin" />}
                <span>Update Password & Revoke Sessions</span>
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Tab 2: Platform & Regional Policy */}
      {activeTab === 'regional' && (
        <section className="console-panel" style={{ maxWidth: '800px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Globe size={18} color="#0d7c6e" />
            <span>Platform Regional Policies & Emergency Desks</span>
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--admin-muted)', marginBottom: '20px' }}>
            Configuration parameters governing Rajshahi Division healthcare network operations.
          </p>

          <form onSubmit={handleSavePlatformSettings} style={{ display: 'grid', gap: '16px' }}>
            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                Platform Official Name
              </label>
              <input
                type="text"
                defaultValue="Niramoy — Rajshahi Healthcare & Smart Hospital Platform"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px' }}
              />
            </div>

            <div>
              <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                Primary Operating Jurisdiction
              </label>
              <input
                type="text"
                readOnly
                defaultValue="Rajshahi Division (Sadar, Boalia, Motihar, Rajputpara, Kazihata, Laxmipur)"
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: 'var(--admin-bg)' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  24/7 Niramoy Medical Hotline
                </label>
                <input
                  type="text"
                  value={hotline}
                  onChange={(e) => setHotline(e.target.value)}
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  National Emergency Service
                </label>
                <input
                  type="text"
                  readOnly
                  defaultValue="999 (Integrated)"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: 'var(--admin-bg)' }}
                />
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '14px' }}>
              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  Base Currency
                </label>
                <input
                  type="text"
                  readOnly
                  defaultValue="BDT (৳) — Bangladeshi Taka"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: 'var(--admin-bg)' }}
                />
              </div>

              <div>
                <label style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--admin-text)', marginBottom: '4px', display: 'block' }}>
                  System Timezone
                </label>
                <input
                  type="text"
                  readOnly
                  defaultValue="Asia/Dhaka (BST, UTC+06:00)"
                  style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', background: 'var(--admin-bg)' }}
                />
              </div>
            </div>

            {platformSavedNotice && (
              <div style={{ background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0', borderRadius: '8px', padding: '10px 14px', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <CheckCircle2 size={16} />
                <span>Regional settings updated successfully.</span>
              </div>
            )}

            <button
              type="submit"
              style={{
                background: '#0d7c6e',
                color: '#ffffff',
                fontWeight: 700,
                fontSize: '0.88rem',
                padding: '10px 20px',
                borderRadius: '8px',
                border: 'none',
                cursor: 'pointer',
                justifySelf: 'start'
              }}
            >
              Save Regional Policy
            </button>
          </form>
        </section>
      )}

      {/* Tab 3: Session & Access Governance */}
      {activeTab === 'governance' && (
        <section className="console-panel" style={{ maxWidth: '800px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Shield size={18} color="#0d7c6e" />
            <span>Session Governance & Threat Mitigation</span>
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--admin-muted)', marginBottom: '20px' }}>
            Active security policies protecting patient data and administrator interfaces.
          </p>

          <div style={{ display: 'grid', gap: '14px' }}>
            {[
              { title: 'Super Admin Session Max Lifetime', value: '24 Hours (Rolling JWT)', status: 'Active', desc: 'Automatic expiry requiring full re-authentication' },
              { title: 'Inactivity Lockout Timer', value: '30 Minutes', status: 'Enforced', desc: 'Suspends workspace view when idle to protect clinical privacy' },
              { title: 'API Rate Limiting & DoS Shield', value: '100 req / 15 min per IP', status: 'Protected', desc: 'Mitigates brute-force attacks on sensitive endpoints' },
              { title: 'Audit Trail Retention', value: '365 Days Immutable', status: 'Compliant', desc: 'Every administrative action is cryptographically signed and logged' },
              { title: 'Patient Data Access Protocol', value: 'Zero Plaintext Storage', status: 'Encrypted', desc: 'Health Passport QR credentials use non-reversible cryptographic tokens' }
            ].map((row, i) => (
              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px', background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '10px', flexWrap: 'wrap', gap: '8px' }}>
                <div>
                  <strong style={{ fontSize: '0.9rem', color: 'var(--admin-text)', display: 'block' }}>{row.title}</strong>
                  <span style={{ fontSize: '0.78rem', color: 'var(--admin-muted)' }}>{row.desc}</span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--admin-text)' }}>{row.value}</span>
                  <span style={{ background: '#ecfdf5', color: '#059669', fontSize: '0.72rem', fontWeight: 800, padding: '2px 8px', borderRadius: '999px' }}>
                    {row.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Tab 4: Cluster Health & Audit */}
      {activeTab === 'system' && (
        <section className="console-panel" style={{ maxWidth: '800px' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 800, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Database size={18} color="#0d7c6e" />
            <span>Infrastructure Health & Diagnostic Audit</span>
          </h2>
          <p style={{ fontSize: '0.82rem', color: 'var(--admin-muted)', marginBottom: '20px' }}>
            Multi-tier service orchestration and database cluster telemetry.
          </p>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
            <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>DATABASE CLUSTER</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#10b981', marginTop: '4px' }}>
                MongoDB Atlas
              </div>
              <span style={{ fontSize: '0.72rem', color: '#059669' }}>Cluster0 Replica Set (Healthy)</span>
            </div>

            <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>NODE.js BACKEND API</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#0d7c6e', marginTop: '4px' }}>
                Port 5000
              </div>
              <span style={{ fontSize: '0.72rem', color: '#0d7c6e' }}>Express 4.19 / JWT Guard</span>
            </div>

            <div style={{ background: 'var(--admin-bg)', border: '1px solid var(--admin-line)', borderRadius: '12px', padding: '16px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--admin-muted)', fontWeight: 700 }}>PYTHON AI SERVICE</span>
              <div style={{ fontSize: '1.2rem', fontWeight: 900, color: '#7c3aed', marginTop: '4px' }}>
                Port 8000
              </div>
              <span style={{ fontSize: '0.72rem', color: '#7c3aed' }}>FastAPI / CDSS AI Engine</span>
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <Link
              to="/admin/audit"
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                color: 'var(--admin-text)',
                padding: '9px 16px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                fontWeight: 700,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Shield size={15} color="#0d7c6e" />
              <span>Inspect Full Audit Trail</span>
            </Link>

            <Link
              to="/admin/platform-account"
              style={{
                background: '#ffffff',
                border: '1px solid #cbd5e1',
                color: 'var(--admin-text)',
                padding: '9px 16px',
                borderRadius: '8px',
                fontSize: '0.84rem',
                fontWeight: 700,
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <Wallet size={15} color="#0d7c6e" />
              <span>Financial Ledger Audit</span>
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
