import { Link, Navigate } from 'react-router';
import { useApp } from '@/app/store';
import logoCream from '@/assets/logo-cream.svg';
import { TrailHero } from '@/components/TrailHero';
import { Button } from '@/components/ui/button';

export function LandingPage() {
  const { account } = useApp();
  if (account) return <Navigate to="/app/home" replace />;

  return (
    <main className="landing-hero">
      <TrailHero variant="landing" />
      <img src={logoCream} alt="" className="landing-mark" />
      <div className="landing-content">
        <h1 className="landing-title">Hustorbit</h1>
        <Button asChild size="lg" className="landing-entry">
          <Link to="/auth?mode=register">开始使用</Link>
        </Button>
      </div>
    </main>
  );
}
