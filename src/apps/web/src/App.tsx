import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import type { ReactNode } from 'react';
import { AcademicCatalogProvider } from '@/app/academic-data';
import { AppProvider, DataProvider, useApp } from '@/app/store';
import { AppShell } from '@/components/AppShell';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { RecommendationPage } from '@/modules/academic/Recommendation';
import { AcademicPage } from '@/modules/academic';
import { CompetitionsPage, PlanPage } from '@/modules/competitions';
import { CoursesPage } from '@/modules/courses';
import { TeamsPage } from '@/modules/teams';
import { AdminPage } from '@/pages/Admin';
import { AccountPage } from '@/pages/Account';
import { AuthPage } from '@/pages/Auth';
import { HomePage } from '@/pages/Home';
import { LandingPage } from '@/pages/Landing';
import { NotificationsPage } from '@/pages/Notifications';
import { OnboardingPage } from '@/pages/Onboarding';

function RequireAuth({ children }: { children: ReactNode }) {
  const { account, sessionStatus, sessionError, restoreSession, logout } = useApp();
  // 之前是一行左上角文字，弱网下像坏页；现在居中并给骨架。
  if (sessionStatus === 'loading') {
    return (
      <main className="mx-auto max-w-md space-y-4 px-6 py-24 text-center">
        <p role="status" className="body-text">正在恢复登录…</p>
        <div aria-hidden className="mx-auto h-1 w-32 bg-paper-2" />
      </main>
    );
  }
  if (sessionStatus === 'error') {
    return (
      <main className="mx-auto max-w-md space-y-4 px-6 py-24">
        <p role="alert" className="text-[14px] leading-[24px] text-destructive-ink">{sessionError}</p>
        <div className="flex gap-2">
          <Button onClick={() => void restoreSession()}>重试</Button>
          <Button variant="outline" onClick={logout}>退出登录</Button>
        </div>
      </main>
    );
  }
  return account ? children : <Navigate to="/auth" replace />;
}

/** 公开竞赛页之前是裸 <main>：没有返回路径，宽度也是第三套（1152 / 1480 / 1200）。 */
function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-paper">
      <header className="border-b border-line bg-paper">
        <div className="mx-auto flex h-14 w-full max-w-[1080px] items-center gap-4 px-4 lg:px-6">
          <a href="/" aria-label="回到 Hustorbit 首页"><Logo /></a>
          <a href="/auth" className="ml-auto text-[14px] leading-[20px] underline underline-offset-4">登录 / 注册</a>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1080px] px-4 py-8 lg:px-6">{children}</main>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <AcademicCatalogProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/competitions" element={<PublicLayout><CompetitionsPage /></PublicLayout>} />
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
                <Route path="recommendation" element={<RecommendationPage />} />
                <Route path="academic" element={<AcademicPage />} />
                <Route path="teams" element={<TeamsPage />} />
                <Route path="notifications" element={<NotificationsPage />} />
                <Route path="admin" element={<AdminPage />} />
                <Route path="account" element={<AccountPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AcademicCatalogProvider>
    </AppProvider>
  );
}
