import { useEffect } from 'react';
import { BrowserRouter, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import { Navbar } from './components/layout/Navbar';
import { Footer } from './components/layout/Footer';
import { LandingPage } from './pages/LandingPage';
import { LibraryPage } from './pages/LibraryPage';
import { SpecialtyPage } from './pages/SpecialtyPage';
import { BriefingPage } from './pages/BriefingPage';
import { CalibrationPage } from './pages/CalibrationPage';
import { SimulatorPage } from './pages/SimulatorPage';
import { ResultsPage } from './pages/ResultsPage';
import { DashboardPage } from './pages/DashboardPage';
import { AuthPage } from './pages/AuthPage';
import { DiagnosticsPage } from './pages/DiagnosticsPage';
import { useAstraStore } from './store/useAstraStore';
import './components/landing/academy.css';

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
      section.scrollIntoView();
    } else {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [location.pathname, location.hash]);

  return (
    <>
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
