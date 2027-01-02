import { Toaster } from "@/components/ui/toaster"
import { useEffect, useState } from 'react';
import { Toaster as SonnerToaster } from "@/components/ui/sonner"
import GuestPortal from './pages/GuestPortal';
import OrderAck from './pages/OrderAck';
import { ThemeProvider } from 'next-themes'
import { MotionConfig } from 'framer-motion';
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { ThemeColorProvider } from '@/lib/ThemeContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';
import AppLoading from '@/components/AppLoading';
import { Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import ProjectDetail from './pages/ProjectDetail';
import PortfolioDetail from './pages/PortfolioDetail';
import AppStoreMockups from './pages/AppStoreMockups';
import Chat from './pages/Chat';
import OwnerReport from './pages/OwnerReport';
import PrivacyPolicy from './pages/PrivacyPolicy';
import DeleteAccount from './pages/DeleteAccount';
import Support from './pages/Support';
import About from './pages/About';
import Contact from './pages/Contact';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import OAuthConsent from './pages/OAuthConsent';

// Sign-in often resolves in a fraction of a second, which made the splash flicker past.
// Hold it briefly so it reads as a loading screen instead of a blip.
const SPLASH_MIN_MS = 900;

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();
  const [splashDone, setSplashDone] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), SPLASH_MIN_MS);
    return () => clearTimeout(timer);
  }, []);

  if (isLoadingPublicSettings || isLoadingAuth || !splashDone) {
    return <AppLoading />;
  }

  // Guest links (/g/<token>) are for people without accounts, so they skip every sign-in check.
  const isGuestLink = window.location.pathname.startsWith('/g/') || window.location.pathname.startsWith('/ack/');

  if (authError && !isGuestLink) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Routes>
      <Route path="/g/:token" element={<GuestPortal />} />
      <Route path="/ack/:token" element={<OrderAck />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<Layout />}>
          <Route path="/shared/:token" element={<GuestPortal embedded />} />
          <Route path="/chat" element={<Chat />} />
          <Route path="/report" element={<OwnerReport />} />
          <Route path="/" element={<></>} />
          <Route path="/projects" element={<></>} />
          <Route path="/portfolios" element={<></>} />
          <Route path="/documents" element={<></>} />
          <Route path="/photos" element={<></>} />
          <Route path="/project/:projectId" element={<ProjectDetail />} />
          <Route path="/portfolio/:portfolioId" element={<PortfolioDetail />} />
          <Route path="/app-store-mockups" element={<AppStoreMockups />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
        </Route>
      </Route>
      <Route path="/oauth/consent" element={<OAuthConsent />} />
      <Route path="/delete-account" element={<DeleteAccount />} />
      <Route path="/support" element={<Support />} />
      <Route path="/about" element={<About />} />
      <Route path="/contact" element={<Contact />} />
      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};


function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={true}>
      <ThemeColorProvider>
        <MotionConfig reducedMotion="user">
          <AuthProvider>
            <QueryClientProvider client={queryClientInstance}>
              <Router>
                <AuthenticatedApp />
              </Router>
              <Toaster />
              <SonnerToaster />
            </QueryClientProvider>
          </AuthProvider>
        </MotionConfig>
      </ThemeColorProvider>
    </ThemeProvider>
  )
}

export default App