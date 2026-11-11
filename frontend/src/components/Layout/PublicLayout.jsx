import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import NiramoyNavbar from './PublicHeader';
import NiramoyFooter from './NiramoyFooter';
import FloatingAIAssistant from '../AI/FloatingAIAssistant';

export default function PublicLayout() {
  const location = useLocation();
  const isHome = location.pathname === '/';

  return (
    <div className="public-layout">
      <NiramoyNavbar />
      <main className={`public-main ${isHome ? 'public-main--home' : 'public-main--padded'}`}>
        <div key={location.pathname} className="niramoy-page-transition">
          <Outlet />
        </div>
      </main>
      <NiramoyFooter />
      {!['/ai', '/ai-assistant'].includes(location.pathname) && <FloatingAIAssistant />}
    </div>
  );
}
