import { Link } from 'react-router-dom';
import { ArrowUpRight, Layers } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Collection } from '../lib/types';
import { difficultyLabels } from '../lib/labels';
import { ProgressBar } from './Progress';

const categoryKana: Record<string, string> = {
  Кана: 'あ',
  Канжи: '漢',
  Хоол: '食',
  Аялал: '旅',
  Ажил: '仕',
  Дүрэм: '文',
  'Өдөр тутмын': '話',
  Соёл: '和',
  Бусад: '言',
};

export function CollectionCard({
  collection,
  actions,
  showProgress = false,
}: {
  collection: Collection;
  actions?: ReactNode;
  showProgress?: boolean;
}) {
  const learned = collection.learnedCount ?? 0;

  return (
    <article className={`collection-card accent-${collection.accent}`}>
      <Link to={`/flashcards/${collection.id}`} className="collection-card-link">
        <div className="collection-cover">
          <span className="cover-kana" aria-hidden="true">
            {categoryKana[collection.category] ?? 'あ'}
          </span>
          <span className="cover-level">{collection.level || 'Бүх түвшин'}</span>
          <span className="cover-tag">{collection.category}</span>
          <span className="cover-dots" aria-hidden="true" />
        </div>
        <div className="collection-body">
          <div className="collection-title-row">
            <h3>{collection.title}</h3>
            <ArrowUpRight size={19} className="card-arrow" />
          </div>
          <p className="collection-desc">{collection.description}</p>
          <div className="collection-meta">
            <span>
              <Layers size={14} /> {collection.cardCount} карт
            </span>
            <span className="dot-sep">·</span>
            <span>{difficultyLabels[collection.difficulty]}</span>
            {collection.ownerName && <span className="owner-badge">{collection.ownerName}</span>}
          </div>
          {showProgress && (
            <div className="card-progress">
              <div className="card-progress-label">
                <span>Сурсан</span>
                <strong>
                  {learned}/{collection.cardCount}
                </strong>
              </div>
              <ProgressBar value={learned} total={collection.cardCount} tone="mint" />
            </div>
          )}
        </div>
      </Link>
      {actions && <div className="collection-card-actions">{actions}</div>}
    </article>
  );
}
