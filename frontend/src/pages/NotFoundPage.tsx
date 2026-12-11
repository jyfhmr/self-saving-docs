import { Link } from 'react-router-dom';
import { Compass } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  const { user } = useAuth();
  const target = user?.role === 'admin' ? '/admin' : user ? '/home' : '/login';

  return (
    <div className="flex min-h-[60dvh] items-center justify-center px-4 py-16">
      <div className="max-w-md text-center">
        <div className="mx-auto flex size-16 items-center justify-center rounded-3xl bg-lavender-100 text-lavender-600">
          <Compass className="size-8" aria-hidden />
        </div>
        <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-lavender-500">Error 404</p>
        <h1 className="mt-1 text-2xl font-extrabold text-lavender-900">Esta página no existe</h1>
        <p className="mt-2 text-sm leading-6 text-muted">El enlace puede haber cambiado o la página se ha eliminado.</p>
        <Link to={target} className="mt-5 inline-block">
          <Button>Volver a mi nube</Button>
        </Link>
      </div>
    </div>
  );
}
