import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { FullPageSpinner } from '../ui/Spinner';

export function AdminOnlyRoute() {
  const { user, loading } = useAuth();

  if (loading) return <FullPageSpinner label="Comprobando sesión" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== 'admin') return <Navigate to="/home" replace />;

  return <Outlet />;
}
