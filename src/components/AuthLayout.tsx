import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Check, Sparkles } from 'lucide-react';

const points = [
  '102+ бэлэн үгийн карт',
  'JLPT N5–N1 бүтэцтэй сургалт',
  'Өөрийн картын багц, явцын хяналт',
];

export function AuthLayout({
  eyebrow,
  title,
  subtitle,
  children,
  footer,
  visualTitle = 'Япон хэл таныг хүлээж байна.',
  visualText = 'Монгол хэлээр тайлбарласан карт, хичээл, давтлагын тусламжтайгаар өдөр бүр нэг алхам урагшил.',
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
  visualTitle?: string;
  visualText?: string;
}) {
  return (
    <div className="auth-page">
      <aside className="auth-visual">
        <Link to="/" className="auth-brand">
          <span className="brand-mark">あ</span>
          <span>
            <strong>KOTOBA</strong>
            <small>Япон хэлний клуб</small>
          </span>
        </Link>

        <div className="auth-visual-copy">
          <span className="auth-visual-kicker">
            <Sparkles size={15} /> Монгол хэлээр
          </span>
          <h2>{visualTitle}</h2>
          <p>{visualText}</p>
          <ul className="auth-points">
            {points.map((point) => (
              <li key={point}>
                <span>
                  <Check size={13} />
                </span>
                {point}
              </li>
            ))}
          </ul>
        </div>

        <div className="auth-visual-cards" aria-hidden="true">
          <div className="auth-mini-card back">漢字 · kanji</div>
          <div className="auth-mini-card">
            <span className="auth-mini-tag">N5 · Үг</span>
            <strong>ありがとう</strong>
            <span className="auth-mini-reading">arigatou</span>
            <span className="auth-mini-mn">Баярлалаа</span>
          </div>
          <span className="auth-mini-sticker">あ</span>
        </div>

        <div className="auth-visual-quote">
          <span className="auth-quote-jp">継続は力なり</span>
          <span>Тогтмол байдал бол хүч.</span>
        </div>
        <span className="auth-stamp" aria-hidden="true">
          言葉
        </span>
      </aside>

      <main className="auth-main">
        <div className="auth-mobile-head">
          <Link to="/" className="auth-brand dark">
            <span className="brand-mark">あ</span>
            <strong>KOTOBA</strong>
          </Link>
          <Link to="/" className="text-link">
            <ArrowLeft size={14} /> Нүүр
          </Link>
        </div>

        <div className="auth-card">
          <span className="eyebrow">{eyebrow}</span>
          <h1>{title}</h1>
          <p className="auth-sub">{subtitle}</p>
          {children}
        </div>

        {footer && <div className="auth-bottom">{footer}</div>}
        <p className="auth-legal">
          Үргэлжлүүлснээр та KOTOBA-ийн суралцах нөхцөлийг хүлээн зөвшөөрнө.
        </p>
      </main>
    </div>
  );
}
