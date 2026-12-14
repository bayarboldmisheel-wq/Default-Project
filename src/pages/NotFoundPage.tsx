import { Link } from 'react-router-dom';
import { ArrowLeft, Compass } from 'lucide-react';

export function NotFoundPage() {
  return (
    <div className="not-found">
      <div className="not-found-visual" aria-hidden="true">
        <span>四</span>
        <span>〇</span>
        <span>四</span>
      </div>
      <span className="eyebrow">
        <Compass size={15} /> 404
      </span>
      <h1>Хуудас олдсонгүй</h1>
      <p className="muted">
        Таны хайсан хуудас эсвэл холбоос байхгүй байна. Нүүр хуудаснаас эхлээд
        суралцаагаа үргэлжлүүлээрэй.
      </p>
      <div className="not-found-actions">
        <Link to="/" className="btn btn-dark">
          <ArrowLeft size={16} /> Нүүр хуудас
        </Link>
        <Link to="/flashcards" className="btn btn-outline">
          Үгийн картууд
        </Link>
      </div>
    </div>
  );
}
