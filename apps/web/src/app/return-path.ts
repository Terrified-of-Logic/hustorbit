import { useLocation } from 'react-router';

/** Resume only the public catalog and the management console, never an arbitrary redirect. */
export function useReturnPath(): string {
  const { state } = useLocation();
  const to = state?.returnTo;
  return typeof to === 'string' && (to.startsWith('/app/competitions?') || to === '/app/admin' || to.startsWith('/app/admin?')) ? to : '/app/home';
}
