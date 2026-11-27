import { lazy, Suspense, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { queryClient } from './lib/queryClient';
import { AppShell } from './components/layout/AppShell';
import { ZeloLogo } from './components/common/ZeloLogo';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';

const SchedulePage = lazy(() =>
  import('./pages/SchedulePage').then((m) => ({ default: m.SchedulePage })),
);
const StudentsPage = lazy(() =>
  import('./pages/StudentsPage').then((m) => ({ default: m.StudentsPage })),
);
const ShepherdingPage = lazy(() =>
  import('./pages/ShepherdingPage').then((m) => ({
    default: m.ShepherdingPage,
  })),
);
const TalksPage = lazy(() =>
  import('./pages/TalksPage').then((m) => ({
    default: m.TalksPage,
  })),
);

function AuthLoadingScreen() {
  return (
    <div className="min-h-dvh bg-surface text-on-surface flex flex-col items-center justify-center gap-4 px-6">
      <ZeloLogo size="md" />
      <div className="h-6 w-6 rounded-full border-2 border-primary/25 border-t-primary animate-spin" />
    </div>
  );
}

function PageRouteFallback() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Carregando página">
      <div className="h-28 rounded-[28px] bg-surface-container-low border border-outline-variant/30 animate-pulse" />
      <div className="h-44 rounded-[28px] bg-surface-container-low border border-outline-variant/30 animate-pulse" />
    </div>
  );
}

function RequireAuth({ children }: { children: ReactNode }) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

function RequireElder({ children }: { children: ReactNode }) {
  const { profile, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (profile?.role !== 'elder') {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
}

export function App() {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />

              <Route
                element={
                  <RequireAuth>
                    <AppShell />
                  </RequireAuth>
                }
              >
                <Route path="/" element={<HomePage />} />
                <Route
                  path="/programacao"
                  element={
                    <Suspense fallback={<PageRouteFallback />}>
                      <SchedulePage />
                    </Suspense>
                  }
                />
                <Route
                  path="/estudantes"
                  element={
                    <Suspense fallback={<PageRouteFallback />}>
                      <StudentsPage />
                    </Suspense>
                  }
                />
                <Route
                  path="/pastoreio"
                  element={
                    <RequireElder>
                      <Suspense fallback={<PageRouteFallback />}>
                        <ShepherdingPage />
                      </Suspense>
                    </RequireElder>
                  }
                />
                <Route
                  path="/discursos"
                  element={
                    <RequireElder>
                      <Suspense fallback={<PageRouteFallback />}>
                        <TalksPage />
                      </Suspense>
                    </RequireElder>
                  }
                />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </AuthProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
