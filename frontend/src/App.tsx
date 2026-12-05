import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { LandingPage } from './pages/LandingPage';
import { useAstraStore } from './store/useAstraStore';
import './components/landing/academy.css';

// Lazy-load non-landing routes so `/` skips Rapier 3D physics WASM (~3.1 MB) and Recharts on initial boot
const LibraryPage = lazy(() => import('./pages/LibraryPage').then((m) => ({ default: m.LibraryPage })));
const SpecialtyPage = lazy(() => import('./pages/SpecialtyPage').then((m) => ({ default: m.SpecialtyPage })));
const BriefingPage = lazy(() => import('./pages/BriefingPage').then((m) => ({ default: m.BriefingPage })));
const CalibrationPage = lazy(() => import('./pages/CalibrationPage').then((m) => ({ default: m.CalibrationPage })));
const SimulatorPage = lazy(() => import('./pages/SimulatorPage').then((m) => ({ default: m.SimulatorPage })));
const ResultsPage = lazy(() => import('./pages/ResultsPage').then((m) => ({ default: m.ResultsPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const DiagnosticsPage = lazy(() => import('./pages/DiagnosticsPage').then((m) => ({ default: m.DiagnosticsPage })));

function RouteFallback() {
  return (
    <div
      style={{
        minHeight: '72vh',
        display: 'grid',
        placeItems: 'center',
        color: '#94a3b8',
        fontFamily: "'JetBrains Mono', ui-monospace, monospace",
        fontSize: '12px',
        letterSpacing: '0.16em',
        textTransform: 'uppercase',
      }}
      role="status"
      aria-live="polite"
    >
      Preparing module…
    </div>
  );
}

function AppShell() {
  const location = useLocation();
  const hydrateAuth = useAstraStore((s) => s.hydrateAuth);
  const isSimRoute = location.pathname.startsWith('/simulate');

  useEffect(() => {
    void hydrateAuth();
  }, [hydrateAuth]);

  useEffect(() => {
    const section = document.getElementById(location.hash.slice(1));
    if (section) {
      section.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [location.pathname, location.hash]);

  return (
    <>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<><Navbar /><main><Outlet /></main></>}>
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/library/:specialtyId" element={<SpecialtyPage />} />
            <Route path="/briefing/:moduleId" element={<BriefingPage />} />
            <Route path="/calibration/:moduleId" element={<CalibrationPage />} />
            <Route path="/simulate/:moduleId" element={<SimulatorPage />} />
            <Route path="/results/:sessionId" element={<ResultsPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/diagnostics" element={<DiagnosticsPage />} />
            <Route path="/auth" element={<AuthPage />} />
          </Route>
          <Route path="*" element={<main><LandingPage /></main>} />
        </Routes>
      </Suspense>
      {!isSimRoute && <Footer />}
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppShell />
    </BrowserRouter>
  );
}
