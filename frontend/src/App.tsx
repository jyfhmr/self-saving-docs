import { lazy, Suspense } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { AdminOnlyRoute } from './components/layout/AdminRoute';
import { ProtectedRoute, UserOnlyRoute } from './components/layout/ProtectedRoute';
import { FullPageSpinner } from './components/ui/Spinner';
import { UserLayout } from './layouts/UserLayout';
import { AdminLayout } from './layouts/AdminLayout';
import { LoginPage } from './pages/LoginPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { NotFoundPage } from './pages/NotFoundPage';

const HomePage = lazy(() => import('./pages/HomePage').then((module) => ({ default: module.HomePage })));
const AdminPage = lazy(() => import('./pages/AdminPage').then((module) => ({ default: module.AdminPage })));


const BASENAME = import.meta.env.BASE_URL.replace(/\/$/, '');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
  },
});

function RoleRedirect() {
  const { user, loading } = useAuth();

  if (loading) return <FullPageSpinner label="Comprobando sesión" />;
  if (!user) return <Navigate to="/login" replace />;

  return <Navigate to={user.role === 'admin' ? '/admin' : '/home'} replace />;
}

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter basename={BASENAME}>
            <Suspense fallback={<FullPageSpinner label="Cargando" />}>
              <Routes>
                <Route path="/login" element={<LoginPage />} />
                <Route path="/recuperar" element={<ForgotPasswordPage />} />

                <Route element={<ProtectedRoute />}>
                  <Route element={<UserOnlyRoute />}>
                    <Route element={<UserLayout />}>
                      <Route path="/home" element={<HomePage />} />
                      <Route path="/home/carpeta/:folderId" element={<HomePage />} />
                    </Route>
                  </Route>

                  <Route element={<AdminOnlyRoute />}>
                    <Route element={<AdminLayout />}>
                      <Route path="/admin" element={<AdminPage />} />
                    </Route>
                  </Route>
                </Route>

                <Route path="/" element={<RoleRedirect />} />
                <Route path="*" element={<NotFoundPage />} />
              </Routes>
            </Suspense>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}