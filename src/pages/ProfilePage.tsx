import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  BookOpenCheck,
  CalendarDays,
  Check,
  Flame,
  KeyRound,
  LogOut,
  Mail,
  ShieldCheck,
  UserRound,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { get, patch, post } from '../lib/api';
import type { DashboardData } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { formatDate, initials } from '../lib/labels';
import { InlineLoader } from '../components/Loader';

export function ProfilePage() {
  const { user, updateUser, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [stats, setStats] = useState<DashboardData['stats'] | null>(null);
  const [name, setName] = useState(user?.name || '');
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState('');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    get<DashboardData>('/dashboard', controller.signal)
      .then((data) => setStats(data.stats))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (user) setName(user.name);
  }, [user]);

  const saveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setProfileError('');
    if (name.trim().length < 2) {
      setProfileError('Нэрээ доод тал нь 2 тэмдэгтээр оруулна уу.');
      return;
    }
    setProfileBusy(true);
    try {
      const response = await patch<{ user: typeof user }>('/auth/profile', { name: name.trim() });
      if (response.user) updateUser(response.user);
      toast.success('Профайл шинэчлэгдлээ.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Хадгалахад алдаа гарлаа.');
    } finally {
      setProfileBusy(false);
    }
  };

  const changePassword = async (event: FormEvent) => {
    event.preventDefault();
    setPasswordError('');
    if (newPassword.length < 8) {
      setPasswordError('Шинэ нууц үг доод тал нь 8 тэмдэгт байх ёстой.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Шинэ нууц үгнүүд хоорондоо тохирохгүй байна.');
      return;
    }
    setPasswordBusy(true);
    try {
      await post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      toast.success('Нууц үг амжилттай шинэчлэгдлээ.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Нууц үг солиход алдаа гарлаа.');
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Амжилттай гарлаа.');
      navigate('/');
    } catch {
      toast.error('Гарахад алдаа гарлаа.');
    }
  };

  if (!user) return null;

  return (
    <div className="page-section" id="settings">
      <div className="container">
        <div className="profile-header">
          <span className="avatar avatar-xl">{initials(user.name)}</span>
          <div className="profile-header-main">
            <span className="eyebrow">
              <UserRound size={15} /> Профайл
            </span>
            <h1>{user.name}</h1>
            <div className="profile-meta">
              <span>
                <Mail size={15} /> {user.email}
              </span>
              <span>
                <CalendarDays size={15} /> Гишүүн болсон: {formatDate(user.createdAt)}
              </span>
            </div>
          </div>
          <button className="btn btn-outline" onClick={handleLogout}>
            <LogOut size={16} /> Гарах
          </button>
        </div>

        <div className="profile-stats">
          <div className="profile-stat">
            <span className="profile-stat-icon tone-mint">
              <BookOpenCheck size={20} />
            </span>
            <div>
              <strong>{stats?.learned ?? '—'}</strong>
              <span>сурсан карт</span>
            </div>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-icon tone-yellow">
              <UserRound size={20} />
            </span>
            <div>
              <strong>{stats?.lessonsCompleted ?? '—'}</strong>
              <span>дууссан хичээл</span>
            </div>
          </div>
          <div className="profile-stat">
            <span className="profile-stat-icon tone-pink">
              <Flame size={20} />
            </span>
            <div>
              <strong>{stats?.streak ?? '—'}</strong>
              <span>өдрийн цуврал</span>
            </div>
          </div>
        </div>

        <div className="profile-grid">
          <div className="profile-main">
            <section className="profile-card" id="profile-info">
              <div className="profile-card-head">
                <div>
                  <span className="section-eyebrow">Хувийн мэдээлэл</span>
                  <h2>Профайл засах</h2>
                </div>
                <UserRound size={22} className="muted" />
              </div>
              {profileError && <div className="form-error">{profileError}</div>}
              <form onSubmit={saveProfile} className="auth-form">
                <label className="field">
                  <span className="field-label">Нэр</span>
                  <span className="input-wrap">
                    <UserRound size={17} />
                    <input
                      type="text"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      required
                    />
                  </span>
                </label>
                <label className="field">
                  <span className="field-label">Имэйл хаяг</span>
                  <span className="input-wrap disabled">
                    <Mail size={17} />
                    <input type="email" value={user.email} disabled />
                  </span>
                  <span className="field-hint">Имэйл хаягийг одоогоор өөрчлөх боломжгүй.</span>
                </label>
                <div className="form-actions">
                  <button className="btn btn-dark" type="submit" disabled={profileBusy}>
                    {profileBusy ? <InlineLoader label="Хадгалж байна…" /> : <><Check size={16} /> Хадгалах</>}
                  </button>
                </div>
              </form>
            </section>

            <section className="profile-card" id="password">
              <div className="profile-card-head">
                <div>
                  <span className="section-eyebrow">Аюулгүй байдал</span>
                  <h2>Нууц үг солих</h2>
                </div>
                <KeyRound size={22} className="muted" />
              </div>
              {passwordError && <div className="form-error">{passwordError}</div>}
              <form onSubmit={changePassword} className="auth-form">
                <label className="field">
                  <span className="field-label">Одоогийн нууц үг</span>
                  <span className="input-wrap">
                    <KeyRound size={17} />
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) => setCurrentPassword(event.target.value)}
                      required
                    />
                  </span>
                </label>
                <div className="field-row">
                  <label className="field">
                    <span className="field-label">Шинэ нууц үг</span>
                    <span className="input-wrap">
                      <KeyRound size={17} />
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={newPassword}
                        onChange={(event) => setNewPassword(event.target.value)}
                        placeholder="Доод тал нь 8 тэмдэгт"
                        required
                      />
                    </span>
                  </label>
                  <label className="field">
                    <span className="field-label">Шинэ нууц үг давтах</span>
                    <span className="input-wrap">
                      <KeyRound size={17} />
                      <input
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(event) => setConfirmPassword(event.target.value)}
                        required
                      />
                    </span>
                  </label>
                </div>
                <div className="form-actions">
                  <button className="btn btn-dark" type="submit" disabled={passwordBusy}>
                    {passwordBusy ? <InlineLoader label="Шинэчилж байна…" /> : 'Нууц үг шинэчлэх'}
                  </button>
                </div>
              </form>
            </section>
          </div>

          <aside className="profile-aside">
            <section className="profile-card account-card">
              <h2>Бүртгэлийн мэдээлэл</h2>
              <div className="account-row">
                <span>Гишүүний төрөл</span>
                <strong>Үнэгүй</strong>
              </div>
              <div className="account-row">
                <span>Хувийн багц</span>
                <strong>{stats?.personalCollections ?? '—'}</strong>
              </div>
              <div className="account-row">
                <span>Хувийн карт</span>
                <strong>{stats?.personalCards ?? '—'}</strong>
              </div>
              <div className="account-row">
                <span>Нийт сурсан</span>
                <strong>{stats?.studiedCards ?? '—'} карт</strong>
              </div>
              <div className="account-secure">
                <ShieldCheck size={16} />
                <span>Таны хувийн картууд зөвхөн танд харагдана.</span>
              </div>
            </section>

            <section className="profile-card profile-tip">
              <span className="profile-tip-kana">続</span>
              <h3>Тогтмол байдал</h3>
              <p>
                Өдөр бүр 10 минут суралцах нь долоо хоногт нэг удаа 2 цаг суралцахаас
                илүү үр дүнтэй.
              </p>
            </section>

            <section className="profile-card account-actions">
              <h3>Бүртгэл</h3>
              <button className="btn btn-ghost btn-block" onClick={handleLogout}>
                <LogOut size={16} /> Бүртгэлээс гарах
              </button>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
