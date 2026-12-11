import { Outlet } from 'react-router-dom';
import { AppHeader } from '../components/layout/AppHeader';
import { UploadFAB } from '../components/upload/UploadFAB';
import { UploadQueue } from '../components/upload/UploadQueue';
import { UploadProvider } from '../hooks/useUploadQueue';

export function UserLayout() {
  return (
    <UploadProvider>
      <div className="min-h-dvh bg-lavender-50">
        <AppHeader />
        <Outlet />
        <UploadFAB />
        <UploadQueue />
      </div>
    </UploadProvider>
  );
}
