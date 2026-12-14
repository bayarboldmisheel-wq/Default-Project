import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Info, LockKeyhole, Mail } from 'lucide-react';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { InlineLoader } from '../components/Loader';

type LocationState = { from?: string; reason?: string };

export function LoginPage() {
  const { user, loading: authLoading, login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state || {}) as LocationState;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [demoBusy, setDemoBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && user) {
      navigate(state.from || '/dashboard', { replace: true });
    }
    // Only redirect after the auth check completes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Имэйл болон нууц үгээ оруулна уу.');
      return;
    }
    setBusy(true);
    try {
      const nextUser = await login(email.trim(), password);
      toast.success(`Тавтай морил, ${nextUser.name}!`);
      navigate(state.from || '/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Нэвтрэхэд алдаа гарлаа.');
    } finally {
      setBusy(false);
    }
  };

  const loginDemo = async () => {
    setError('');
    setDemoBusy(true);
    try {
      const nextUser = await login('demo@kotoba.mn', 'kotoba123');
      toast.success(`Демо бүртгэлээр нэвтэрлээ. Сайн байна уу, ${nextUser.name}!`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Демо бүртгэлээр нэвтэрч чадсангүй.');
    } finally {
      setDemoBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Тавтай морил"
      title="Нэвтрэх"
      subtitle="Суралцах явцаа үргэлжлүүлэхийн тулд бүртгэлдээ нэвтэрнэ үү."
      footer={
        <p>
          Бүртгэл байхгүй юу? <Link to="/register">Үнэгүй бүртгүүлэх</Link>
        </p>
      }
    >
      {state.reason && (
        <div className="form-notice">
          <Info size={16} />
          <span>{state.reason}</span>
        </div>
      )}
      {error && <div className="form-error">{error}</div>}

      <form onSubmit={submit} className="auth-form" noValidate>
        <label className="field">
          <span className="field-label">Имэйл хаяг</span>
          <span className="input-wrap">
            <Mail size={17} />
            <input
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="ta@example.com"
              required
            />
          </span>
        </label>

        <label className="field">
          <span className="field-label">
            Нууц үг
            <Link to="/forgot-password" className="field-side-link">
              Нууц үгээ мартсан?
            </Link>
          </span>
          <span className="input-wrap">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              className="input-eye"
              onClick={() => setShowPassword((value) => !value)}
              aria-label={showPassword ? 'Нууц үг нуух' : 'Нууц үг харах'}
            >
              {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </span>
        </label>

        <button className="btn btn-dark btn-lg btn-block" type="submit" disabled={busy}>
          {busy ? <InlineLoader label="Нэвтэрч байна…" /> : <>Нэвтрэх <ArrowRight size={17} /></>}
        </button>
      </form>

      <div className="auth-divider">
        <span>эсвэл</span>
      </div>

      <button className="demo-account" onClick={loginDemo} disabled={demoBusy} type="button">
        <span className="demo-icon">あ</span>
        <span className="demo-copy">
          <strong>Демо бүртгэлээр үзэх</strong>
          <small>demo@kotoba.mn · kotoba123</small>
        </span>
        {demoBusy ? <InlineLoader label="" /> : <ArrowRight size={17} />}
      </button>

      <div className="login-note">
        <span>
          <LockKeyhole size={14} /> Демо бүртгэл нь бэлэн явц, картын багцтай.
        </span>
      </div>
    </AuthLayout>
  );
}
