import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from './Loader';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageLoader label="Бүртгэлийг шалгаж байна…" />;
  if (!user) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname + location.search,
          reason: 'Энэ хуудсыг үзэхийн тулд эхлээд нэвтэрнэ үү.',
        }}
      />
    );
  }
  return <>{children}</>;
}
