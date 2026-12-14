import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Eye, EyeOff, LockKeyhole } from 'lucide-react';
import type { FormEvent } from 'react';
import { AuthLayout } from '../components/AuthLayout';
import { post } from '../lib/api';
import { useToast } from '../context/ToastContext';
import { InlineLoader } from '../components/Loader';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const toast = useToast();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (password.length < 8) {
      setError('Нууц үг доод тал нь 8 тэмдэгт байх ёстой.');
      return;
    }
    if (password !== confirm) {
      setError('Нууц үгнүүд хоорондоо тохирохгүй байна.');
      return;
    }
    setBusy(true);
    try {
      await post('/auth/reset-password', { token, password });
      setDone(true);
      toast.success('Нууц үг амжилттай шинэчлэгдлээ.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Нууц үг шинэчлэхэд алдаа гарлаа.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Шинэ нууц үг"
      title="Нууц үг шинэчлэх"
      subtitle="Шинэ, аюулгүй нууц үгээ үүсгэнэ үү. Дараа нь шинээр нэвтэрнэ."
      visualTitle="Шинэ эхлэл, ижил явц."
      visualText="Нууц үгээ шинэчилсний дараа таны картын багц, дуусгасан хичээл, суралцах явц бүгд хэвээрээ байна."
      footer={
        <p>
          <Link to="/login">Нэвтрэх хуудас руу буцах</Link>
        </p>
      }
    >
      {!token ? (
        <div className="recovery-result">
          <div className="form-error">Сэргээх холбоос дутуу эсвэл буруу байна.</div>
          <Link to="/forgot-password" className="btn btn-dark btn-block">
            Шинэ холбоос авах
          </Link>
        </div>
      ) : done ? (
        <div className="recovery-result">
          <span className="recovery-icon success">
            <CheckCircle2 size={30} />
          </span>
          <h3>Амжилттай шинэчлэгдлээ</h3>
          <p>Таны нууц үг шинэчлэгдлээ. Одоо шинэ нууц үгээрээ нэвтэрнэ үү.</p>
          <button className="btn btn-dark btn-block" onClick={() => navigate('/login')}>
            Нэвтрэх <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        <>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={submit} className="auth-form" noValidate>
            <label className="field">
              <span className="field-label">Шинэ нууц үг</span>
              <span className="input-wrap">
                <LockKeyhole size={17} />
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder="Доод тал нь 8 тэмдэгт"
                  required
                />
                <button
                  type="button"
                  className="input-eye"
                  onClick={() => setShow((value) => !value)}
                  aria-label={show ? 'Нууц үг нуух' : 'Нууц үг харах'}
                >
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            <label className="field">
              <span className="field-label">Шинэ нууц үг давтах</span>
              <span className="input-wrap">
                <LockKeyhole size={17} />
                <input
                  type={show ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirm}
                  onChange={(event) => setConfirm(event.target.value)}
                  placeholder="Нууц үгээ дахин оруулна"
                  required
                />
              </span>
            </label>
            <button className="btn btn-dark btn-lg btn-block" type="submit" disabled={busy}>
              {busy ? <InlineLoader label="Шинэчилж байна…" /> : <>Нууц үг шинэчлэх <ArrowRight size={17} /></>}
            </button>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
