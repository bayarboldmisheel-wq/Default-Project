import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, User } from 'lucide-react';
import type { FormEvent } from 'react';
import { AuthLayout } from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { InlineLoader } from '../components/Loader';

export function RegisterPage() {
  const { user, loading: authLoading, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [agree, setAgree] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!authLoading && user) navigate('/dashboard', { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, user]);

  const strength = [
    password.length >= 8,
    /[A-Za-zА-Яа-я]/.test(password),
    /[0-9]/.test(password),
  ].filter(Boolean).length;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (name.trim().length < 2) {
      setError('Нэрээ доод тал нь 2 тэмдэгтээр оруулна уу.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Зөв имэйл хаяг оруулна уу.');
      return;
    }
    if (password.length < 8) {
      setError('Нууц үг доод тал нь 8 тэмдэгт байх ёстой.');
      return;
    }
    if (password !== confirm) {
      setError('Нууц үгнүүд хоорондоо тохирохгүй байна.');
      return;
    }
    if (!agree) {
      setError('Үйлчилгээний нөхцөлийг зөвшөөрөх шаардлагатай.');
      return;
    }

    setBusy(true);
    try {
      const nextUser = await register(name.trim(), email.trim(), password);
      toast.success(`Тавтай морил, ${nextUser.name}! Бүртгэл амжилттай үүслээ.`);
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Бүртгүүлэхэд алдаа гарлаа.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Үнэгүй бүртгэл"
      title="Бүртгүүлэх"
      subtitle="Хэдхэн секундэд бүртгүүлж, өөрийн картын багц, суралцах явцаа хадгалаарай."
      visualTitle="Өөрийн хэмнэлээр, өдөр бүр."
      visualText="Карт бүрт уншилт, ромажи, монгол утга, жишээ өгүүлбэр багтсан. Суралцах явц тань автоматаар хадгалагдана."
      footer={
        <p>
          Бүртгэл байгаа юу? <Link to="/login">Нэвтрэх</Link>
        </p>
      }
    >
      {error && <div className="form-error">{error}</div>}

      <form onSubmit={submit} className="auth-form" noValidate>
        <label className="field">
          <span className="field-label">Таны нэр</span>
          <span className="input-wrap">
            <User size={17} />
            <input
              type="text"
              autoComplete="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Бат-Эрдэнэ"
              required
            />
          </span>
        </label>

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
          <span className="field-label">Нууц үг</span>
          <span className="input-wrap">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Доод тал нь 8 тэмдэгт"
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
          {password && (
            <span className="strength">
              <span className="strength-bars">
                {[1, 2, 3].map((level) => (
                  <i key={level} className={level <= strength ? `on level-${strength}` : ''} />
                ))}
              </span>
              <small>{strength <= 1 ? 'Сул нууц үг' : strength === 2 ? 'Дунд' : 'Хүчтэй нууц үг'}</small>
            </span>
          )}
        </label>

        <label className="field">
          <span className="field-label">Нууц үг давтах</span>
          <span className="input-wrap">
            <LockKeyhole size={17} />
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Нууц үгээ дахин оруулна"
              required
            />
          </span>
        </label>

        <label className="checkbox-field agree">
          <input type="checkbox" checked={agree} onChange={(event) => setAgree(event.target.checked)} />
          <span className="checkbox-box" aria-hidden="true">
            ✓
          </span>
          <span>
            Би үйлчилгээний нөхцөл, нууцлалын бодлогыг зөвшөөрч байна.
          </span>
        </label>

        <button className="btn btn-dark btn-lg btn-block" type="submit" disabled={busy}>
          {busy ? <InlineLoader label="Бүртгэж байна…" /> : <>Бүртгүүлэх <ArrowRight size={17} /></>}
        </button>
      </form>

      <div className="login-note">
        <span>
          <LockKeyhole size={14} /> Таны мэдээлэл зөвхөн суралцахад ашиглагдана.
        </span>
      </div>
    </AuthLayout>
  );
}
