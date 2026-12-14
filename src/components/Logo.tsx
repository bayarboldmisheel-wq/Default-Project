import { Link } from 'react-router-dom';

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="brand" aria-label="KOTOBA нүүр хуудас">
      <span className="brand-mark" aria-hidden="true">
        あ
      </span>
      <span className="brand-text">
        <span className="brand-name">KOTOBA</span>
        {!compact && <span className="brand-sub">Япон хэлний клуб</span>}
      </span>
    </Link>
  );
}
