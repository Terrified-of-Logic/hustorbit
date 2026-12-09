import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { ReactNode } from 'react';
import { AcademicCatalogProvider } from '@/app/academic-data';
import { AppProvider, DataProvider, useApp } from '@/app/store';
import { AppShell } from '@/components/AppShell';
import { Button } from '@/components/ui/button';
import { AcademicPage } from '@/modules/academic';
import { CompetitionsPage, PlanPage } from '@/modules/competitions';
import { CoursesPage } from '@/modules/courses';
import { TeamsPage } from '@/modules/teams';
import { AccountPage } from '@/pages/Account';
import { AuthPage } from '@/pages/Auth';
import { HomePage } from '@/pages/Home';
import { LandingPage } from '@/pages/Landing';
import { OnboardingPage } from '@/pages/Onboarding';

function RequireAuth({ children }: { children: ReactNode }) {
  const { account } = useApp();
  return account ? children : <Navigate to="/auth" replace />;
}

function SessionGate({ children }: { children: ReactNode }) {
  const { sessionStatus, sessionError, restoreSession, logout } = useApp();
  if (sessionStatus === 'ready') return children;
  return (
    <main className="mx-auto max-w-md space-y-4 px-6 py-20">
      {sessionStatus === 'loading' ? <p role="status">正在恢复登录…</p> : (
        <>
          <p role="alert">{sessionError}</p>
          <div className="flex gap-2">
            <Button onClick={() => void restoreSession()}>重试</Button>
            <Button variant="outline" onClick={logout}>退出登录</Button>
          </div>
        </>
      )}
    </main>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AcademicCatalogProvider>
        <DataProvider>
          <BrowserRouter>
            <SessionGate>
              <Routes>
                <Route path="/" element={<LandingPage />} />
                <Route path="/competitions" element={<main className="mx-auto max-w-6xl px-4 py-8"><CompetitionsPage /></main>} />
                <Route path="/auth" element={<AuthPage />} />
                <Route
                  path="/onboarding"
                  element={
                    <RequireAuth>
                      <OnboardingPage />
                    </RequireAuth>
                  }
                />
                <Route
                  path="/app"
                  element={
                    <RequireAuth>
                      <AppShell />
                    </RequireAuth>
                  }
                >
                  <Route index element={<Navigate to="/app/home" replace />} />
                  <Route path="home" element={<HomePage />} />
                  <Route path="competitions" element={<CompetitionsPage />} />
                  <Route path="plan" element={<PlanPage />} />
                  <Route path="courses" element={<CoursesPage />} />
                  <Route path="academic" element={<AcademicPage />} />
                  <Route path="teams" element={<TeamsPage />} />
                  <Route path="account" element={<AccountPage />} />
                </Route>
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </SessionGate>
          </BrowserRouter>
        </DataProvider>
      </AcademicCatalogProvider>
    </AppProvider>
  );
}
