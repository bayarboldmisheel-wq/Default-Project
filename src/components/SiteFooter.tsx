import { Link } from 'react-router-dom';
import { Logo } from './Logo';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <div className="footer-brand">
          <Logo />
          <p className="muted">
            Монгол хэлээр япон хэл сурах нээлттэй платформ. Үг, дүрэм, соёл — бүгд нэг дор.
          </p>
        </div>
        <div className="footer-col">
          <h4>Платформ</h4>
          <Link to="/courses">Сургалтууд</Link>
          <Link to="/flashcards">Үгийн картууд</Link>
          <Link to="/register">Бүртгүүлэх</Link>
        </div>
        <div className="footer-col">
          <h4>Суралцагчид</h4>
          <Link to="/dashboard">Хяналтын самбар</Link>
          <Link to="/my/flashcards">Миний үгийн картууд</Link>
          <Link to="/profile">Профайл</Link>
        </div>
        <div className="footer-col">
          <h4>Тухай</h4>
          <span className="footer-jp">言葉を学ぼう</span>
          <p className="muted small">JLPT N5–N1 түвшний материалтай.</p>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} KOTOBA. Монгол хэлээр, Монгол хүнд зориулав.</span>
        <span className="footer-stamp">日本</span>
      </div>
    </footer>
  );
}
