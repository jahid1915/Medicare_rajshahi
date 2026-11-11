import React, { useState, useEffect, useCallback } from 'react';
import { Outlet, NavLink, useNavigate, useLocation } from 'react-router-dom';
import { adminAuthAPI } from '../../services/adminApi';
import { AdminSecurity } from './AdminConsole';
import './admin.css';
import {
  LayoutDashboard, Users, Stethoscope, Building2, FlaskConical, Ambulance,
  Pill, Package, CalendarCheck, CreditCard, Bell, Shield, Activity,
  Settings, LogOut, Menu, X, ChevronDown, Search, Moon, Sun
} from 'lucide-react';

const NAV_ITEMS = [
  { path: '/admin', label: 'Dashboard', icon: LayoutDashboard, exact: true },
  { path: '/admin/users', label: 'Users', icon: Users },
  { path: '/admin/doctors', label: 'Doctors', icon: Stethoscope },
  { path: '/admin/hospitals', label: 'Hospitals', icon: Building2 },
  { path: '/admin/diagnostics', label: 'Diagnostics', icon: FlaskConical },
  { path: '/admin/ambulances', label: 'Ambulances', icon: Ambulance },
  { path: '/admin/pharmacies', label: 'Pharmacies', icon: Pill },
  { path: '/admin/medicines', label: 'Medicines', icon: Package },
  { path: '/admin/catalog', label: 'Catalog Imports', icon: Package },
  { path: '/admin/appointments', label: 'Appointments', icon: CalendarCheck },
  { path: '/admin/payments', label: 'Payments', icon: CreditCard },
  { path: '/admin/transactions', label: 'Gateway Txns', icon: Activity },
  { path: '/admin/orders', label: 'Pharmacy Orders', icon: Package },
  { path: '/admin/refunds', label: 'Refunds', icon: CreditCard },
  { path: '/admin/inventory', label: 'Inventory', icon: Package },
  { path: '/admin/platform-account', label: 'Platform Account', icon: CreditCard },
  { path: '/admin/fees', label: 'Platform Fees', icon: Settings },
  { path: '/admin/notifications', label: 'Notifications', icon: Bell },
  { path: '/admin/audit', label: 'Audit Logs', icon: Shield },
  { path: '/admin/settings', label: 'Settings', icon: Settings },
];

export default function AdminLayout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [user, setUser] = useState(adminAuthAPI.getUser());
  const [verified, setVerified] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('niramoy_admin_theme') === 'dark';
  });

  useEffect(() => {
    if (!adminAuthAPI.isAuthenticated()) {
      navigate('/admin/login', { state: { from: location.pathname }, replace: true });
      return;
    }
    // Verify token is still valid
    adminAuthAPI.getMe()
      .then(res => { setUser(res.data); setVerified(true); })
      .catch(() => {
        adminAuthAPI.clearSession();
        navigate('/admin/login', { replace: true });
      });
  }, [navigate, location.pathname]);

  useEffect(() => {
    const expired = () => { setUser(null); setVerified(false); navigate('/admin/login', { replace: true }); };
    window.addEventListener('admin-session-expired', expired);
    return () => window.removeEventListener('admin-session-expired', expired);
  }, [navigate]);

  useEffect(() => {
    document.documentElement.setAttribute('data-admin-theme', darkMode ? 'dark' : 'light');
    localStorage.setItem('niramoy_admin_theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  // Close mobile menu on navigation
  useEffect(() => { setMobileMenuOpen(false); }, [location.pathname]);

  const handleLogout = useCallback(async () => {
    try { await adminAuthAPI.logout(); } catch {}
    adminAuthAPI.clearSession();
    navigate('/admin/login', { replace: true });
  }, [navigate]);

  if (!user || !verified) {
    return (
      <div className="admin-loading">
        <div className="admin-loading-spinner" />
        <p>Loading admin panel...</p>
      </div>
    );
  }

  return (
    <div className={`admin-layout ${darkMode ? 'admin-dark' : ''}`}>
      {/* Sidebar */}
      <aside className={`admin-sidebar ${sidebarOpen ? '' : 'collapsed'} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="admin-sidebar-header">
          <div className="admin-logo">
            <Shield size={24} />
            {sidebarOpen && <span>Niramoy Admin</span>}
          </div>
          <button className="admin-sidebar-toggle mobile-only" onClick={() => setMobileMenuOpen(false)}>
            <X size={20} />
          </button>
        </div>

        <nav className="admin-sidebar-nav">
          {NAV_ITEMS.map(item => (
            <NavLink
              key={item.path}
              to={item.path}
              end={item.exact}
              className={({ isActive }) => `admin-nav-item ${isActive ? 'active' : ''}`}
              title={item.label}
            >
              <item.icon size={20} />
              {sidebarOpen && <span>{item.label}</span>}
            </NavLink>
          ))}
        </nav>

        <div className="admin-sidebar-footer">
          <div className="admin-user-card">
            <div className="admin-user-avatar">
              {(user.name || 'A').charAt(0).toUpperCase()}
            </div>
            {sidebarOpen && (
              <div className="admin-user-info">
                <strong>{user.name}</strong>
                <small>{user.role}</small>
              </div>
            )}
          </div>
        </div>
      </aside>

      {/* Overlay for mobile */}
      {mobileMenuOpen && <div className="admin-sidebar-overlay" onClick={() => setMobileMenuOpen(false)} />}

      {/* Main Content */}
      <div className={`admin-main ${sidebarOpen ? '' : 'expanded'}`}>
        <header className="admin-header">
          <div className="admin-header-left">
            <button className="admin-menu-btn desktop-only" onClick={() => setSidebarOpen(!sidebarOpen)} aria-label="Toggle sidebar">
              <Menu size={20} />
            </button>
            <button className="admin-menu-btn mobile-only" onClick={() => setMobileMenuOpen(true)} aria-label="Open menu">
              <Menu size={20} />
            </button>
            <h2 className="admin-page-title">
              {NAV_ITEMS.find(i => location.pathname === i.path || (i.path !== '/admin' && location.pathname.startsWith(i.path)))?.label || 'Admin'}
            </h2>
          </div>

          <div className="admin-header-right">
            <button
              className="admin-theme-toggle"
              onClick={() => setDarkMode(!darkMode)}
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button className="admin-logout-btn" onClick={handleLogout} title="Sign out">
              <LogOut size={18} />
              <span className="desktop-only">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="admin-content">
          {user.must_change_password ? <AdminSecurity onChanged={setUser}/> : <Outlet />}
        </main>
      </div>
    </div>
  );
}
