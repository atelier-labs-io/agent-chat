import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';

// Context Providers
import { AuthProvider } from '@/context/AuthContext';
import { AgentProvider } from '@/context/AgentContext';
import { BrandingProvider } from '@/context/BrandingContext';
import { ThemeProvider } from '@/context/ThemeContext';

// Components
import ProtectedRoute from '@/components/auth/ProtectedRoute';

// Home permanece eager — é o LCP da landing pública e deve estar no chunk inicial.
import HomePage from '@/pages/Home';

// Demais rotas e o Layout são carregadas sob demanda para reduzir o bundle inicial.
const LoginPage = lazy(() => import('@/pages/auth/Login'));
const SetupPasswordPage = lazy(() => import('@/pages/auth/SetupPassword'));
const ChatPage = lazy(() => import('@/pages/Chat'));
const ProfilePage = lazy(() => import('@/pages/Profile'));
const AccountPage = lazy(() => import('@/pages/Account'));
const AnalyticsPage = lazy(() => import('@/pages/Analytics'));
const Remember = lazy(() => import('@/pages/Remember'));
const Layout = lazy(() => import('@/components/layout/Layout'));

// Analytics
import { trackPageView } from '@/utils/analytics';

function RouteFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
    </div>
  );
}

function PageViewTracker() {
  const location = useLocation();
  useEffect(() => {
    trackPageView(location.pathname);
  }, [location]);
  return null;
}

function App() {
  return (
    <Router>
      <ThemeProvider>
      <BrandingProvider>
      <PageViewTracker />
      <AuthProvider>
        <AgentProvider>
          <div className="min-h-screen bg-background">
          <Suspense fallback={<RouteFallback />}>
          <Routes>
            {/* Home page - pública */}
            <Route path="/" element={<HomePage />} />

            {/* Rotas públicas */}
            <Route
              path="/login"
              element={
                <ProtectedRoute requireAuth={false}>
                  <LoginPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/setup-password"
              element={
                <ProtectedRoute requireAuth={false}>
                  <SetupPasswordPage />
                </ProtectedRoute>
              }
            />

            {/* Rotas protegidas */}
            <Route 
              path="/chat" 
              element={
                <ProtectedRoute>
                  <Layout>
                    <ChatPage />
                  </Layout>
                </ProtectedRoute>
              } 
            />
            
            <Route 
              path="/profile" 
              element={
                <ProtectedRoute>
                  <Layout>
                    <ProfilePage />
                  </Layout>
                </ProtectedRoute>
              } 
            />
            
            <Route
              path="/account"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AccountPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AnalyticsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route 
              path="/forgot-password" 
              element={
                <ProtectedRoute requireAuth={false}>
                  <Remember />
                </ProtectedRoute>
              } 
            />

            {/* Rota de fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          </Suspense>

          {/* Toast notifications */}
          <Toaster
            position="top-right"
            toastOptions={{
              duration: 4000,
              style: {
                background: 'var(--surface)',
                color: 'var(--foreground)',
                border: '1px solid var(--border)',
              },
            }}
          />
          </div>
        </AgentProvider>
      </AuthProvider>
      </BrandingProvider>
      </ThemeProvider>
    </Router>
  );
}

export default App;