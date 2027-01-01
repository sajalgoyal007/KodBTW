import React from 'react';
import { Routes, Route } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { RouteMetadata } from './components/seo/RouteMetadata';

const SiteRoutes = React.lazy(() => import('./SiteRoutes'));

export const App: React.FC = () => (
  <>
    <RouteMetadata />
    <React.Suspense fallback={<div role="status">Loading…</div>}>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/*" element={<SiteRoutes />} />
      </Routes>
    </React.Suspense>
  </>
);

export default App;
