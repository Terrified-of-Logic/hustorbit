import { Navigate } from 'react-router';
import { useApp } from '@/app/store';
import { TrailHero } from '@/components/TrailHero';

export function LandingPage() {
  const { account } = useApp();
  if (account) return <Navigate to="/app" replace />;

  return <main id="main-content"><TrailHero /></main>;
}
