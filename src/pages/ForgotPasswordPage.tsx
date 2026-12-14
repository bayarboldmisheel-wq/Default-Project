import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, Mail, ShieldCheck } from 'lucide-react';
import type { FormEvent } from 'react';
import { AuthLayout } from '../components/AuthLayout';
import { post } from '../lib/api';
import { InlineLoader } from '../components/Loader';
import { useToast } from '../context/ToastContext';

type ForgotResponse = {
  ok: boolean;
  message: string;
  resetToken?: string;
  resetUrl?: string;
  name?: string;
};

export function ForgotPasswordPage() {
  const toast = useToast();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<ForgotResponse | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) {
      setError('Зөв имэйл хаяг оруулна уу.');
      return;
    }
    setBusy(true);
    try {
      const response = await post<ForgotResponse>('/auth/forgot-password', {
        email: email.trim(),
      });
      setResult(response);
      toast.success('Хүсэлт хүлээн авлаа.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Хүсэлт илгээхэд алдаа гарлаа.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Нууц үг сэргээх"
      title="Нууц үгээ мартсан уу?"
      subtitle="Бүртгэлийн имэйлээ оруулбал нууц үгээ шинэчлэх холбоос үүсгэнэ."
      visualTitle="Буцаж ороход хэцүү юу?"
      visualText="Имэйлээ оруулаад нууц үгээ шинэчилнэ үү. Таны суралцах явц, картын багц хэвээрээ хадгалагдана."
      footer={
        <p>
          <Link to="/login">Нэвтрэх хуудас руу буцах</Link>
        </p>
      }
    >
      {result ? (
        <div className="recovery-result">
          <span className="recovery-icon">
            <ShieldCheck size={28} />
          </span>
          <h3>Хүсэлт хүлээн авлаа</h3>
          <p>{result.message}</p>
          {result.resetUrl ? (
            <>
              <div className="form-notice">
                <Info size={16} />
                <span>
                  Энэ орчинд имэйл илгээх үйлчилгээ холбогдоогүй тул нэг удаагийн холбоосыг
                  шууд харуулж байна. 30 минутын дотор ашиглана уу.
                </span>
              </div>
              <Link to={result.resetUrl} className="btn btn-dark btn-block">
                Нууц үг шинэчлэх <ArrowRight size={16} />
              </Link>
            </>
          ) : (
            <div className="form-notice">
              <Info size={16} />
              <span>
                Хэрэв энэ имэйл бүртгэлтэй бол таны имэйл рүү холбоос илгээгдсэн. Ирээгүй
                бол спам хавтсаа шалгана уу.
              </span>
            </div>
          )}
          <button
            className="btn btn-ghost btn-block"
            onClick={() => {
              setResult(null);
              setEmail('');
            }}
          >
            Өөр имэйлээр оролдох
          </button>
        </div>
      ) : (
        <>
          {error && <div className="form-error">{error}</div>}
          <form onSubmit={submit} className="auth-form" noValidate>
            <label className="field">
              <span className="field-label">Бүртгэлтэй имэйл</span>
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
            <button className="btn btn-dark btn-lg btn-block" type="submit" disabled={busy}>
              {busy ? <InlineLoader label="Илгээж байна…" /> : <>Сэргээх холбоос авах <ArrowRight size={17} /></>}
            </button>
          </form>
          <div className="login-note">
            <span>
              <Info size={14} /> Аюулгүй байдлын үүднээс бүртгэл байгаа эсэхийг илруулахгүй.
            </span>
          </div>
        </>
      )}
    </AuthLayout>
  );
}
