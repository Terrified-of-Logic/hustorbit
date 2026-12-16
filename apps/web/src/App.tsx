import { lazy, Suspense, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import { AcademicCatalogProvider } from '@/app/academic-data';
import { CourseDataProvider } from '@/app/course-data';
import { FavoritesProvider } from '@/app/favorites';
import { AppProvider, DataProvider, useApp } from '@/app/store';
import { AppShell } from '@/components/AppShell';
import { SiteCanvas } from '@/components/SiteCanvas';
import { PublicHeader } from '@/components/SiteHeader';
import { Button } from '@/components/ui/button';

const LandingPage = lazy(() => import('@/pages/Landing').then((module) => ({ default: module.LandingPage })));
const AuthPage = lazy(() => import('@/pages/Auth').then((module) => ({ default: module.AuthPage })));
const OnboardingPage = lazy(() => import('@/pages/Onboarding').then((module) => ({ default: module.OnboardingPage })));
const HomePage = lazy(() => import('@/pages/Home').then((module) => ({ default: module.HomePage })));
const ChatPage = lazy(() => import('@/pages/ChatPage').then((module) => ({ default: module.ChatPage })));
const NotificationsPage = lazy(() => import('@/pages/Notifications').then((module) => ({ default: module.NotificationsPage })));
const AdminPage = lazy(() => import('@/pages/Admin').then((module) => ({ default: module.AdminPage })));
const AccountPage = lazy(() => import('@/pages/Account').then((module) => ({ default: module.AccountPage })));
const CompetitionsPage = lazy(() => import('@/modules/competitions').then((module) => ({ default: module.CompetitionsPage })));
const PlanPage = lazy(() => import('@/modules/competitions').then((module) => ({ default: module.PlanPage })));
const JoinedCompetitionsPage = lazy(() => import('@/modules/competitions/Joined').then((module) => ({ default: module.JoinedCompetitionsPage })));
const CoursesPage = lazy(() => import('@/modules/courses').then((module) => ({ default: module.CoursesPage })));
const AcademicPage = lazy(() => import('@/modules/academic').then((module) => ({ default: module.AcademicPage })));
const RecommendationPage = lazy(() => import('@/modules/academic/Recommendation').then((module) => ({ default: module.RecommendationPage })));
const TeamsPage = lazy(() => import('@/modules/teams').then((module) => ({ default: module.TeamsPage })));

function RequireAuth({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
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
  return account ? children : <Navigate to="/auth" state={{ returnTo: pathname + search }} replace />;
}

/** 没填画像就不算注册完成：先进 /onboarding，点「进入工作区」后才放行。 */
function RequireProfile({ children }: { children: ReactNode }) {
  const { profileRecord } = useApp();
  const { pathname, search } = useLocation();
  return profileRecord ? children : <Navigate to="/onboarding" state={{ returnTo: pathname + search }} replace />;
}

function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <SiteCanvas>
      <PublicHeader />
      <main className="site-width site-main">
        <Suspense fallback={null}>{children}</Suspense>
      </main>
    </SiteCanvas>
  );
}

/** 只给需要数据的路由挂 provider，避免进工作区后每个页面都拉全套工作区数据。 */
function RouteData({ data, academic, courses, favorites, children }: {
  data?: boolean; academic?: boolean; courses?: boolean; favorites?: boolean; children: ReactNode;
}) {
  let content = children;
  if (favorites) content = <FavoritesProvider>{content}</FavoritesProvider>;
  if (courses) content = <CourseDataProvider>{content}</CourseDataProvider>;
  if (academic) content = <AcademicCatalogProvider>{content}</AcademicCatalogProvider>;
  if (data) content = <DataProvider>{content}</DataProvider>;
  return content;
}

export default function App() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const root = document.documentElement;
    const resize = () => {
      const keyboard = viewport.scale === 1 && window.innerHeight - viewport.height > 100;
      root.classList.toggle('mobile-keyboard', keyboard);
      if (keyboard) {
        root.style.setProperty('--visible-height', `${viewport.height}px`);
        root.style.setProperty('--visible-top', `${viewport.offsetTop}px`);
        root.style.setProperty('--keyboard-inset', `${Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)}px`);
      } else {
        root.style.removeProperty('--visible-height');
        root.style.removeProperty('--visible-top');
        root.style.removeProperty('--keyboard-inset');
      }
    };
    resize();
    viewport.addEventListener('resize', resize);
    viewport.addEventListener('scroll', resize);
    return () => {
      viewport.removeEventListener('resize', resize);
      viewport.removeEventListener('scroll', resize);
    };
  }, []);
  return (
    <AppProvider>
      <BrowserRouter basename={import.meta.env.VITE_ROUTER_BASE || undefined}>
        <Suspense fallback={null}>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/competitions" element={
              <PublicLayout>
                <RouteData data favorites>
                  <CompetitionsPage />
                </RouteData>
              </PublicLayout>
            } />
            <Route path="/auth" element={<AuthPage />} />
            <Route path="/app/admin" element={<RequireAuth><AdminPage /></RequireAuth>} />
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
                  <RequireProfile>
                    <AppShell />
                  </RequireProfile>
                </RequireAuth>
              }
            >
              <Route index element={<Navigate to="/app/home" replace />} />
              <Route path="home" element={<RouteData data academic courses><HomePage /></RouteData>} />
              <Route path="chat" element={<RouteData academic courses><ChatPage /></RouteData>} />
              <Route path="competitions" element={<RouteData data favorites><CompetitionsPage /></RouteData>} />
              <Route path="competitions/joined" element={<RouteData data favorites><JoinedCompetitionsPage /></RouteData>} />
              <Route path="plan" element={<RouteData data favorites><PlanPage /></RouteData>} />
              <Route path="courses" element={<RouteData data academic courses><CoursesPage /></RouteData>} />
              <Route path="courses/completed" element={<RouteData data academic courses><CoursesPage view="completed" /></RouteData>} />
              <Route path="courses/pending" element={<RouteData data academic courses><CoursesPage view="pending" /></RouteData>} />
              <Route path="courses/review" element={<RouteData data academic courses><CoursesPage view="review" /></RouteData>} />
              <Route path="recommendation" element={<RecommendationPage />} />
              <Route path="academic" element={<RouteData academic courses><AcademicPage /></RouteData>} />
              <Route path="academic/curriculum" element={<RouteData academic courses><AcademicPage view="curriculum" /></RouteData>} />
              <Route path="teams" element={<RouteData data><TeamsPage /></RouteData>} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="account/:section?" element={<RouteData academic courses><AccountPage /></RouteData>} />
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </AppProvider>
  );
}
