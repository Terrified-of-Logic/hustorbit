import { Navigate } from 'react-router';
import { useApp } from '@/app/store';
import { LandingHero } from '@/components/LandingHero';

export function LandingPage() {
  const { account } = useApp();
  if (account) return <Navigate to="/app" replace />;

  return <main><LandingHero /></main>;
}
