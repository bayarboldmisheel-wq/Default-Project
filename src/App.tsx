import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { SiteHeader } from './components/SiteHeader';
import { SiteFooter } from './components/SiteFooter';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomePage } from './pages/HomePage';
import { FlashcardsPage } from './pages/FlashcardsPage';
import { CollectionDetailPage } from './pages/CollectionDetailPage';
import { StudyPage } from './pages/StudyPage';
import { CoursesPage } from './pages/CoursesPage';
import { CourseDetailPage } from './pages/CourseDetailPage';
import { LessonPage } from './pages/LessonPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { ResetPasswordPage } from './pages/ResetPasswordPage';
import { DashboardPage } from './pages/DashboardPage';
import { MyFlashcardsPage } from './pages/MyFlashcardsPage';
import { FlashcardEditorPage } from './pages/FlashcardEditorPage';
import { ProfilePage } from './pages/ProfilePage';
import { NotFoundPage } from './pages/NotFoundPage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function App() {
  const { pathname } = useLocation();
  const bare =
    pathname.startsWith('/study/') ||
    ['/login', '/register', '/forgot-password', '/reset-password'].some(
      (path) => pathname === path
    );

  return (
    <AuthProvider>
      <ToastProvider>
        <ScrollToTop />
        <div className={`app-root${bare ? ' app-bare' : ''}`}>
          {!bare && <SiteHeader />}
          <main className="site-main">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/flashcards" element={<FlashcardsPage />} />
              <Route path="/flashcards/:id" element={<CollectionDetailPage />} />
              <Route path="/study/:id" element={<StudyPage />} />
              <Route path="/courses" element={<CoursesPage />} />
              <Route path="/courses/:slug" element={<CourseDetailPage />} />
              <Route path="/courses/:slug/lessons/:lessonId" element={<LessonPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my/flashcards"
                element={
                  <ProtectedRoute>
                    <MyFlashcardsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my/flashcards/new"
                element={
                  <ProtectedRoute>
                    <FlashcardEditorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my/flashcards/:id/edit"
                element={
                  <ProtectedRoute>
                    <FlashcardEditorPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </main>
          {!bare && <SiteFooter />}
        </div>
      </ToastProvider>
    </AuthProvider>
  );
}

export default App;
