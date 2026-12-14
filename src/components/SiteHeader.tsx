import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  ChevronDown,
  LayoutDashboard,
  Library,
  LogOut,
  Menu,
  Settings,
  User as UserIcon,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { initials } from '../lib/labels';

const publicLinks = [
  { to: '/', label: 'Нүүр', end: true },
  { to: '/courses', label: 'Сургалтууд' },
  { to: '/flashcards', label: 'Үгийн картууд' },
];

export function SiteHeader() {
  const { user, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setMenuOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handler = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  const handleLogout = async () => {
    try {
      await logout();
      toast.success('Амжилттай гарлаа. Дахин уулзацгаая!');
      navigate('/');
    } catch {
      toast.error('Гарахад алдаа гарлаа. Дахин оролдоно уу.');
    }
  };

  const links = user
    ? [...publicLinks, { to: '/dashboard', label: 'Хяналтын самбар' }]
    : publicLinks;

  return (
    <>
      <header className="site-header">
        <div className="container header-inner">
          <Logo />

          <nav className="nav-desktop" aria-label="Үндсэн цэс">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
              >
                {link.label}
              </NavLink>
            ))}
          </nav>

          <div className="header-actions">
            {!user ? (
              <div className="auth-actions">
                <Link to="/login" className="btn btn-ghost btn-sm">
                  Нэвтрэх
                </Link>
                <Link to="/register" className="btn btn-primary btn-sm">
                  Бүртгүүлэх
                </Link>
              </div>
            ) : (
              <div className="user-menu" ref={menuRef}>
                <button
                  className="user-chip"
                  onClick={() => setMenuOpen((open) => !open)}
                  aria-expanded={menuOpen}
                  aria-haspopup="menu"
                >
                  <span className="avatar">{initials(user.name)}</span>
                  <span className="user-chip-name">{user.name.split(' ')[0]}</span>
                  <ChevronDown size={15} className={menuOpen ? 'rotate' : ''} />
                </button>
                {menuOpen && (
                  <div className="dropdown" role="menu">
                    <div className="dropdown-head">
                      <span className="avatar avatar-lg">{initials(user.name)}</span>
                      <div>
                        <strong>{user.name}</strong>
                        <span className="muted small">{user.email}</span>
                      </div>
                    </div>
                    <div className="dropdown-sep" />
                    <Link to="/dashboard" className="dropdown-item" role="menuitem">
                      <LayoutDashboard size={17} /> Хяналтын самбар
                    </Link>
                    <Link to="/my/flashcards" className="dropdown-item" role="menuitem">
                      <Library size={17} /> Миний үгийн картууд
                    </Link>
                    <Link to="/profile" className="dropdown-item" role="menuitem">
                      <UserIcon size={17} /> Профайл
                    </Link>
                    <Link to="/profile#settings" className="dropdown-item" role="menuitem">
                      <Settings size={17} /> Тохиргоо
                    </Link>
                    <div className="dropdown-sep" />
                    <button className="dropdown-item danger" onClick={handleLogout} role="menuitem">
                      <LogOut size={17} /> Гарах
                    </button>
                  </div>
                )}
              </div>
            )}

            <button
              className="icon-btn menu-toggle"
              onClick={() => setMobileOpen(true)}
              aria-label="Цэс нээх"
            >
              <Menu size={22} />
            </button>
          </div>
        </div>
      </header>

      {mobileOpen && (
        <div className="mobile-nav-layer">
          <div className="mobile-nav-head">
            <Logo />
            <button className="icon-btn" onClick={() => setMobileOpen(false)} aria-label="Цэс хаах">
              <X size={22} />
            </button>
          </div>
          <nav className="mobile-nav" aria-label="Гар утасны цэс">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) => `mobile-nav-link${isActive ? ' active' : ''}`}
              >
                {link.label}
                <span aria-hidden="true">→</span>
              </NavLink>
            ))}
            {user && (
              <>
                <NavLink to="/my/flashcards" className="mobile-nav-link">
                  Миний үгийн картууд <span aria-hidden="true">→</span>
                </NavLink>
                <NavLink to="/profile" className="mobile-nav-link">
                  Профайл <span aria-hidden="true">→</span>
                </NavLink>
              </>
            )}
          </nav>
          <div className="mobile-nav-actions">
            {!user ? (
              <>
                <Link to="/login" className="btn btn-outline btn-block">
                  Нэвтрэх
                </Link>
                <Link to="/register" className="btn btn-primary btn-block">
                  Бүртгүүлэх
                </Link>
              </>
            ) : (
              <button className="btn btn-outline btn-block" onClick={handleLogout}>
                <LogOut size={17} /> Гарах
              </button>
            )}
          </div>
          <div className="mobile-nav-note">
            <span className="brand-mark small">あ</span>
            <p>Япон хэлийг өдөр бүр, өөрийн хэмнэлээр суралцаарай.</p>
          </div>
        </div>
      )}
    </>
  );
}
