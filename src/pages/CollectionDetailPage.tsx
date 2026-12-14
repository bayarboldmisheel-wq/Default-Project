import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpenCheck,
  ChevronRight,
  Clock3,
  Layers,
  Pencil,
  Play,
  Search,
  Sparkles,
  Trash2,
  Volume2,
} from 'lucide-react';
import { del, get } from '../lib/api';
import type { CollectionDetail } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/Loader';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProgressBar } from '../components/Progress';
import { difficultyLabels, percent, speakJapanese } from '../lib/labels';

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

export function CollectionDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [data, setData] = useState<CollectionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cardSearch, setCardSearch] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    get<CollectionDetail>(`/collections/${id}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(
            err?.status === 404
              ? 'Энэ үгийн багц олдсонгүй эсвэл үзэх эрх байхгүй.'
              : 'Багцыг ачаалж чадсангүй. Дахин оролдоно уу.'
          );
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id]);

  const stats = useMemo(() => {
    if (!data) return { learned: 0, difficult: 0 };
    const statuses = Object.values(data.progress);
    return {
      learned: statuses.filter((status) => status === 'learned').length,
      difficult: statuses.filter((status) => status === 'difficult').length,
    };
  }, [data]);

  const filteredCards = useMemo(() => {
    if (!data) return [];
    const query = cardSearch.trim().toLowerCase();
    if (!query) return data.cards;
    return data.cards.filter((card) =>
      [card.japanese, card.reading, card.romaji, card.mongolian, card.exampleJp, card.exampleMn]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [data, cardSearch]);

  if (loading) return <PageLoader label="Үгийн багцыг ачаалж байна…" />;

  if (error || !data) {
    return (
      <div className="page-section container">
        <EmptyState
          icon={<Layers size={26} />}
          title="Багц олдсонгүй"
          description={error}
          actionLabel="Үгийн картууд руу буцах"
          actionTo="/flashcards"
        />
      </div>
    );
  }

  const { collection, cards, progress } = data;
  const studied = Object.keys(progress).length;

  const handleDelete = async () => {
    try {
      await del(`/collections/${collection.id}`);
      toast.success('Үгийн багц устгагдлаа.');
      navigate('/my/flashcards');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Устгахад алдаа гарлаа.');
    }
  };

  return (
    <div className="page-section">
      <div className="container">
        <nav className="breadcrumb" aria-label="Зам">
          <Link to="/flashcards">Үгийн картууд</Link>
          <ChevronRight size={14} />
          <span>{collection.title}</span>
        </nav>

        <section className={`collection-hero accent-${collection.accent}`}>
          <div className="collection-hero-main">
            <div className="collection-hero-top">
              <span className="tag tag-outline">{collection.category}</span>
              <span className="pill pill-soft">JLPT {collection.level || 'Бүх түвшин'}</span>
              <span className="pill pill-soft">{difficultyLabels[collection.difficulty]}</span>
              {!collection.isPublic && <span className="pill pill-private">Хувийн</span>}
            </div>
            <div className="collection-hero-title">
              <span className="collection-kana" aria-hidden="true">
                {categoryKana[collection.category] ?? 'あ'}
              </span>
              <div>
                <h1>{collection.title}</h1>
                <p>{collection.description || 'Тайлбар оруулаагүй байна.'}</p>
              </div>
            </div>
            <div className="collection-hero-meta">
              <span>
                <Layers size={16} /> {cards.length} карт
              </span>
              {collection.ownerName && <span>Бүтээсэн: {collection.ownerName}</span>}
              {!collection.isPublic && <span>Зөвхөн танд харагдана</span>}
            </div>
          </div>
          <div className="collection-hero-side">
            <Link to={`/study/${collection.id}`} className="btn btn-dark btn-lg">
              <Play size={18} fill="currentColor" /> Суралцаж эхлэх
            </Link>
            {data.canEdit && (
              <div className="hero-owner-actions">
                <Link to={`/my/flashcards/${collection.id}/edit`} className="btn btn-outline btn-sm">
                  <Pencil size={15} /> Засах
                </Link>
                <button className="btn btn-ghost btn-sm danger-text" onClick={() => setConfirmOpen(true)}>
                  <Trash2 size={15} /> Устгах
                </button>
              </div>
            )}
            {user ? (
              <div className="collection-progress-mini">
                <div className="mini-stat">
                  <strong>{stats.learned}</strong>
                  <span>мэддэг</span>
                </div>
                <div className="mini-stat">
                  <strong>{stats.difficult}</strong>
                  <span>хэцүү</span>
                </div>
                <div className="mini-stat">
                  <strong>{studied}</strong>
                  <span>үзсэн</span>
                </div>
                <ProgressBar
                  value={stats.learned}
                  total={cards.length}
                  tone="ink"
                  showLabel
                />
              </div>
            ) : (
              <div className="collection-guest-hint">
                <BookOpenCheck size={20} />
                <p>
                  Зочноор суралцаж болно. Явцаа хадгалахын тулд{' '}
                  <Link to="/login">нэвтэрнэ үү</Link>.
                </p>
              </div>
            )}
          </div>
          <span className="hero-sparkle" aria-hidden="true">
            <Sparkles size={22} />
          </span>
        </section>

        <div className="collection-content-head">
          <div>
            <span className="section-eyebrow">Бүх карт</span>
            <h2>Үгсийн жагсаалт</h2>
          </div>
          <label className="search-field compact">
            <Search size={16} />
            <input
              type="search"
              value={cardSearch}
              onChange={(event) => setCardSearch(event.target.value)}
              placeholder="Картаас хайх…"
              aria-label="Картаас хайх"
            />
          </label>
        </div>

        {cards.length === 0 ? (
          <EmptyState
            icon={<Layers size={26} />}
            title="Багц хоосон байна"
            description={
              data.canEdit
                ? 'Энэ багцад одоогоор карт байхгүй. Эхний үгээ нэмээрэй.'
                : 'Энэ багцад одоогоор карт байхгүй байна.'
            }
            actionLabel={data.canEdit ? 'Карт нэмэх' : undefined}
            actionTo={data.canEdit ? `/my/flashcards/${collection.id}/edit` : undefined}
          />
        ) : filteredCards.length === 0 ? (
          <EmptyState
            icon={<Search size={26} />}
            title="Илэрц олдсонгүй"
            description="Өөр үгээр хайж үзээрэй."
            actionLabel="Хайлт цэвэрлэх"
            onAction={() => setCardSearch('')}
          />
        ) : (
          <div className="word-list">
            {filteredCards.map((card, index) => {
              const status = progress[String(card.id)];
              return (
                <article key={card.id} className="word-row">
                  <span className="word-index">{String(index + 1).padStart(2, '0')}</span>
                  <div className="word-main">
                    <div className="word-head">
                      <div>
                        <h3 className="word-jp">
                          {card.japanese}
                          <button
                            className="speak-btn"
                            onClick={() => {
                              if (!speakJapanese(card.japanese)) {
                                toast.info('Энэ хөтөч ярианы дуу дэмжихгүй байна.');
                              }
                            }}
                            aria-label={`${card.japanese} дуудлагыг сонсох`}
                          >
                            <Volume2 size={15} />
                          </button>
                        </h3>
                        <div className="word-readings">
                          {card.reading && card.reading !== card.japanese && (
                            <span>{card.reading}</span>
                          )}
                          {card.romaji && <span className="word-romaji">{card.romaji}</span>}
                        </div>
                      </div>
                      <div className="word-status">
                        {status === 'learned' && <span className="status-pill learned">Мэддэг</span>}
                        {status === 'difficult' && (
                          <span className="status-pill difficult">Хэцүү</span>
                        )}
                        {collection.level && <span className="level-pill">{collection.level}</span>}
                      </div>
                    </div>
                    <p className="word-mn">{card.mongolian}</p>
                    {(card.exampleJp || card.exampleMn) && (
                      <div className="word-example">
                        {card.exampleJp && (
                          <p className="example-jp">
                            <button
                              className="speak-inline"
                              onClick={() => speakJapanese(card.exampleJp)}
                              aria-label="Жишээ өгүүлбэрийг сонсох"
                            >
                              <Volume2 size={14} />
                            </button>
                            {card.exampleJp}
                          </p>
                        )}
                        {card.exampleMn && <p className="example-mn">{card.exampleMn}</p>}
                      </div>
                    )}
                  </div>
                  {status === 'learned' && (
                    <span className="word-check" aria-label="Сурсан">
                      ✓
                    </span>
                  )}
                </article>
              );
            })}
          </div>
        )}

        <div className="collection-bottom-cta">
          <div>
            <span className="section-eyebrow">
              <Clock3 size={14} /> {Math.max(2, Math.ceil(cards.length * 0.4))} минут
            </span>
            <h3>Энэ багцаа карт эргүүлж суралцах уу?</h3>
          </div>
          <Link to={`/study/${collection.id}`} className="btn btn-dark">
            <Play size={17} fill="currentColor" /> Суралцах горим
          </Link>
        </div>

        <div className="collection-progress-summary">
          <span>
            {user
              ? `Та энэ багцын ${percent(stats.learned, cards.length)}%-ийг мэддэг болсон.`
              : 'Зочноор явц хадгалагдахгүй. Үргэлжлүүлэн суралцах бол бүртгүүлээрэй.'}
          </span>
          <Link to={user ? '/dashboard' : '/register'}>
            {user ? 'Хяналтын самбар' : 'Бүртгүүлэх'} <ChevronRight size={14} />
          </Link>
        </div>
      </div>

      <ConfirmDialog
        open={confirmOpen}
        title="Үгийн багцыг устгах уу?"
        message={`«${collection.title}» багц болон түүний бүх карт бүрмөсөн устах болно. Энэ үйлдлийг буцаах боломжгүй.`}
        confirmLabel="Тийм, устгах"
        onConfirm={handleDelete}
        onClose={() => setConfirmOpen(false)}
      />
    </div>
  );
}
