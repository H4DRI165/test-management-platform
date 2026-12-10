import { Navigate, Outlet, useLocation } from 'react-router';
import { LoadingScreen } from '../../../components/ui/LoadingScreen';
import { useSession } from '../../../lib/useSession';
import { readFrom } from '../lib/redirect';

/** Route guard for login and register: signed-in users are sent on to the app. */
export function PublicOnly() {
  const session = useSession();
  const location = useLocation();

  if (session.status === 'loading') return <LoadingScreen />;
  if (session.status === 'authenticated') {
    return <Navigate to={readFrom(location.state)} replace />;
  }
  return <Outlet />;
}
