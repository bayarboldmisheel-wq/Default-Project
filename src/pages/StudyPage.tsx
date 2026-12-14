import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TouchEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Inbox,
  Layers,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { get, post } from '../lib/api';
import type { CardStatus, CollectionDetail, Flashcard } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/Loader';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { ProgressBar, StatTile } from '../components/Progress';
import { difficultyLabels, speakJapanese } from '../lib/labels';

const guestKey = (id: string) => `kotoba-progress:${id}`;

function readGuestProgress(id: string): Record<string, CardStatus> {
  try {
    const raw = window.localStorage.getItem(guestKey(id));
    return raw ? (JSON.parse(raw) as Record<string, CardStatus>) : {};
  } catch {
    return {};
  }
}

function shuffleCards(cards: Flashcard[]): Flashcard[] {
  const copy = [...cards];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function StudyPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<CollectionDetail | null>(null);
  const [deck, setDeck] = useState<Flashcard[]>([]);
  const [statuses, setStatuses] = useState<Record<string, CardStatus>>({});
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [mode, setMode] = useState<'study' | 'all'>('study');
  const [hideMastered, setHideMastered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [resetOpen, setResetOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const advanceTimer = useRef<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    get<CollectionDetail>(`/collections/${id}`, controller.signal)
      .then((payload) => {
        setData(payload);
        const ordered = payload.cards;
        setDeck(ordered);
        setStatuses(user ? payload.progress : readGuestProgress(id));
        setIndex(0);
        setFlipped(false);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Энэ үгийн багцыг судлах боломжгүй байна.');
        }
      })
      .finally(() => setLoading(false));
    return () => {
      controller.abort();
      if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    };
    // Re-run only when the collection changes; progress comes with the payload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const visibleDeck = useMemo(
    () =>
      hideMastered
        ? deck.filter((card) => statuses[String(card.id)] !== 'learned')
        : deck,
    [deck, hideMastered, statuses]
  );

  const safeIndex = Math.min(index, Math.max(0, visibleDeck.length - 1));
  const current = visibleDeck[safeIndex];

  const allCards = data?.cards ?? [];
  const learned = allCards.filter((card) => statuses[String(card.id)] === 'learned').length;
  const difficult = allCards.filter((card) => statuses[String(card.id)] === 'difficult').length;
  const notStarted = allCards.length - Object.keys(statuses).length;
  const currentStatus = current ? statuses[String(current.id)] : undefined;

  useEffect(() => {
    if (safeIndex !== index) setIndex(safeIndex);
  }, [safeIndex, index]);

  const goTo = useCallback(
    (next: number, total: number) => {
      if (!total) return;
      const bounded = Math.max(0, Math.min(next, total - 1));
      setIndex(bounded);
      setFlipped(false);
    },
    []
  );

  const step = useCallback(
    (delta: number) => {
      if (!visibleDeck.length) return;
      if (delta > 0 && safeIndex >= visibleDeck.length - 1) {
        toast.info('Энэ багцын сүүлийн карт дээр байна.');
        return;
      }
      if (delta < 0 && safeIndex <= 0) return;
      goTo(safeIndex + delta, visibleDeck.length);
    },
    [goTo, safeIndex, toast, visibleDeck.length]
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const tag = (event.target as HTMLElement)?.tagName;
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(tag)) return;
      if (mode !== 'study') return;
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        step(1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        step(-1);
      } else if (event.key === ' ' || event.key === 'Enter') {
        if ((event.target as HTMLElement)?.closest('button, a')) return;
        event.preventDefault();
        setFlipped((value) => !value);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, step]);

  const updateStatus = async (card: Flashcard, status: CardStatus) => {
    if (saving) return;
    const previous = statuses;
    const next = { ...statuses, [String(card.id)]: status };
    setStatuses(next);
    setSaving(true);

    if (user) {
      try {
        await post(`/cards/${card.id}/progress`, { status });
      } catch (err) {
        setStatuses(previous);
        toast.error(err instanceof Error ? err.message : 'Явцыг хадгалж чадсангүй.');
        setSaving(false);
        return;
      }
    } else {
      try {
        window.localStorage.setItem(guestKey(id), JSON.stringify(next));
      } catch {
        // Local storage may be unavailable in private mode; studying still works.
      }
    }

    const nextVisible =
      hideMastered && status === 'learned'
        ? visibleDeck.filter((item) => item.id !== card.id)
        : visibleDeck;
    const nextIndex =
      hideMastered && status === 'learned'
        ? Math.min(safeIndex, Math.max(0, nextVisible.length - 1))
        : Math.min(safeIndex + 1, Math.max(0, nextVisible.length - 1));

    if (advanceTimer.current) window.clearTimeout(advanceTimer.current);
    advanceTimer.current = window.setTimeout(() => {
      if (nextVisible.length === 0) {
        setIndex(0);
        setFlipped(false);
      } else if (nextIndex !== safeIndex || !hideMastered) {
        setIndex(nextIndex);
        setFlipped(false);
      } else {
        setFlipped(false);
      }
    }, 420);

    toast.success(
      status === 'learned' ? 'Мэддэг гэж тэмдэглэлээ.' : 'Хэцүү гэж тэмдэглэлээ. Дараа давтаарай.'
    );
    setSaving(false);
  };

  const handleShuffle = () => {
    setDeck(shuffleCards(deck));
    setIndex(0);
    setFlipped(false);
    toast.info('Картууд холигдлоо.');
  };

  const toggleHideMastered = () => {
    setHideMastered((value) => !value);
    setIndex(0);
    setFlipped(false);
  };

  const handleReset = async () => {
    try {
      if (user) {
        await post(`/collections/${id}/progress/reset`);
      } else {
        window.localStorage.removeItem(guestKey(id));
      }
      setStatuses({});
      setIndex(0);
      setFlipped(false);
      toast.success('Суралцах явц цэвэрлэгдлээ.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Явцыг цэвэрлэж чадсангүй.');
    }
  };

  const onCardClick = () => {
    if (swiped.current) {
      swiped.current = false;
      return;
    }
    setFlipped((value) => !value);
  };

  const onTouchStart = (event: TouchEvent) => {
    const touch = event.touches[0];
    touchStart.current = { x: touch.clientX, y: touch.clientY };
    swiped.current = false;
  };

  const onTouchEnd = (event: TouchEvent) => {
    if (!touchStart.current) return;
    const touch = event.changedTouches[0];
    const dx = touch.clientX - touchStart.current.x;
    const dy = touch.clientY - touchStart.current.y;
    touchStart.current = null;
    if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      step(dx < 0 ? 1 : -1);
    }
  };

  if (loading) {
    return (
      <div className="study-page">
        <PageLoader label="Суралцах горимыг бэлдэж байна…" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="study-page container">
        <EmptyState
          icon={<Layers size={26} />}
          title="Багц олдсонгүй"
          description={error || 'Энэ үгийн багцыг судлах боломжгүй байна.'}
          actionLabel="Үгийн картууд руу буцах"
          actionTo="/flashcards"
        />
      </div>
    );
  }

  const { collection } = data;

  return (
    <div className="study-page">
      <header className="study-header">
        <div className="study-header-left">
          <Link to={`/flashcards/${collection.id}`} className="icon-btn" aria-label="Буцах">
            <ArrowLeft size={20} />
          </Link>
          <Link to="/" className="study-brand">
            <span className="brand-mark small">あ</span>
            <span>
              <strong>KOTOBA</strong>
              <small>Суралцах горим</small>
            </span>
          </Link>
        </div>
        <div className="study-title-mini">
          <span className={`mini-dot accent-${collection.accent}`} />
          {collection.title}
        </div>
        <div className="study-mode-toggle" role="tablist" aria-label="Харах горим">
          <button
            className={mode === 'study' ? 'active' : ''}
            onClick={() => setMode('study')}
            role="tab"
            aria-selected={mode === 'study'}
          >
            Суралцах
          </button>
          <button
            className={mode === 'all' ? 'active' : ''}
            onClick={() => setMode('all')}
            role="tab"
            aria-selected={mode === 'all'}
          >
            Бүх карт
          </button>
        </div>
      </header>

      <div className="container study-container">
        {mode === 'study' ? (
          <div className="study-layout">
            <section className="study-main">
              <div className="study-toolbar">
                <div className="study-toolbar-left">
                  <span className="tag tag-outline">{collection.category}</span>
                  <span className="pill pill-soft">JLPT {collection.level || '—'}</span>
                  <span className="pill pill-soft">{difficultyLabels[collection.difficulty]}</span>
                </div>
                <div className="study-toolbar-right">
                  <label className="checkbox-field">
                    <input
                      type="checkbox"
                      checked={hideMastered}
                      onChange={toggleHideMastered}
                    />
                    <span className="checkbox-box" aria-hidden="true">
                      <Check size={13} />
                    </span>
                    Мэддэгийг нуух
                  </label>
                  <button className="btn btn-outline btn-sm" onClick={handleShuffle}>
                    <Shuffle size={15} /> Холих
                  </button>
                </div>
              </div>

              {visibleDeck.length === 0 ? (
                <div className="study-empty">
                  <EmptyState
                    icon={<CheckCircle2 size={28} />}
                    title="Бүх картыг мэддэг болсон!"
                    description="Мэддэгийг нуух горимд харуулах карт үлдсэнгүй. Дахин давтахын тулд бүх картаа харуулна уу."
                    actionLabel="Бүх картыг харуулах"
                    onAction={() => {
                      setHideMastered(false);
                      setIndex(0);
                      setFlipped(false);
                    }}
                  />
                </div>
              ) : (
                <div className="study-stage">
                  <div
                    className={`flashcard-scene accent-${collection.accent}`}
                    onClick={onCardClick}
                    onTouchStart={onTouchStart}
                    onTouchEnd={onTouchEnd}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setFlipped((value) => !value);
                      }
                    }}
                    aria-label={
                      current
                        ? `Карт: ${current.japanese}. Хариултыг харахын тулд дарна уу.`
                        : 'Карт'
                    }
                  >
                    <div className={`flashcard-inner${flipped ? ' flipped' : ''}`}>
                      <div className="flashcard-face flashcard-front">
                        <div className="flashcard-top">
                          <span className="tag tag-outline">Үг · {collection.category}</span>
                          <span className="flashcard-level">{collection.level || 'JP'}</span>
                        </div>
                        <button
                          className="speak-round"
                          onClick={(event) => {
                            event.stopPropagation();
                            if (current && !speakJapanese(current.japanese)) {
                              toast.info('Энэ хөтөч ярианы дуу дэмжихгүй байна.');
                            }
                          }}
                          aria-label="Дуудлага сонсох"
                        >
                          <Volume2 size={18} />
                        </button>
                        <div className="flashcard-center">
                          <span className="flashcard-jp">{current?.japanese}</span>
                          {current?.reading && current.reading !== current.japanese && (
                            <span className="flashcard-reading">{current.reading}</span>
                          )}
                          {current?.romaji && (
                            <span className="flashcard-romaji">{current.romaji}</span>
                          )}
                        </div>
                        <div className="flashcard-hint">
                          <Eye size={15} /> Хариултыг харахын тулд дар
                        </div>
                        <span className="flashcard-sparkle one" aria-hidden="true">
                          <Sparkles size={20} />
                        </span>
                        <span className="flashcard-sparkle two" aria-hidden="true">
                          ✦
                        </span>
                      </div>

                      <div className="flashcard-face flashcard-back">
                        <div className="flashcard-top">
                          <span className="tag tag-outline">Хариулт</span>
                          {currentStatus && (
                            <span className={`status-pill ${currentStatus}`}>
                              {currentStatus === 'learned'
                                ? 'Мэддэг'
                                : currentStatus === 'difficult'
                                  ? 'Хэцүү'
                                  : 'Сурч байгаа'}
                            </span>
                          )}
                        </div>
                        <div className="flashcard-back-content">
                          <span className="back-jp-small">{current?.japanese}</span>
                          <p className="back-mn">{current?.mongolian}</p>
                          {current?.exampleJp && (
                            <div className="back-example">
                              <button
                                className="speak-inline"
                                onClick={(event) => {
                                  event.stopPropagation();
                                  if (current) speakJapanese(current.exampleJp);
                                }}
                                aria-label="Жишээ өгүүлбэрийг сонсох"
                              >
                                <Volume2 size={14} />
                              </button>
                              <p className="example-jp">{current.exampleJp}</p>
                              {current.exampleMn && (
                                <p className="example-mn">{current.exampleMn}</p>
                              )}
                            </div>
                          )}
                        </div>
                        <div className="flashcard-hint">
                          <RotateCcw size={14} /> Эргүүлэх
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="study-actions">
                    <button className="btn btn-ghost" onClick={() => step(-1)} disabled={safeIndex === 0}>
                      <ChevronLeft size={18} /> Өмнөх
                    </button>
                    <div className="study-primary-actions">
                      {!flipped ? (
                        <button className="btn btn-dark btn-lg" onClick={() => setFlipped(true)}>
                          <Eye size={18} /> Хариулт харах
                        </button>
                      ) : (
                        <>
                          <button
                            className="btn btn-mint btn-lg"
                            onClick={() => current && updateStatus(current, 'learned')}
                            disabled={saving}
                          >
                            <CheckCircle2 size={18} /> Мэдэж байна
                          </button>
                          <button
                            className="btn btn-pink btn-lg"
                            onClick={() => current && updateStatus(current, 'difficult')}
                            disabled={saving}
                          >
                            <X size={18} /> Хэцүү
                          </button>
                        </>
                      )}
                    </div>
                    <button
                      className="btn btn-ghost"
                      onClick={() => step(1)}
                      disabled={safeIndex >= visibleDeck.length - 1}
                    >
                      Дараах <ChevronRight size={18} />
                    </button>
                  </div>

                  <div className="study-progress-row">
                    <div className="study-progress-text">
                      <span>
                        Карт <strong>{safeIndex + 1}</strong> / {visibleDeck.length}
                      </span>
                      <span className="muted small">{learned} мэддэг</span>
                    </div>
                    <div className="study-progress-bar">
                      <ProgressBar value={learned} total={allCards.length} tone="ink" />
                    </div>
                    <button className="text-link" onClick={() => setResetOpen(true)}>
                      <RotateCcw size={14} /> Явц цэвэрлэх
                    </button>
                  </div>
                </div>
              )}
            </section>

            <aside className="study-side">
              <div className="study-side-card">
                <div className="study-side-head">
                  <h2>Суралцах явц</h2>
                  <span className="study-side-badge">{allCards.length} карт</span>
                </div>
                <StatTile
                  label="Нийт карт"
                  value={allCards.length}
                  icon={<Layers size={20} />}
                  tone="peri"
                />
                <StatTile
                  label="Мэддэг"
                  value={learned}
                  icon={<CheckCircle2 size={20} />}
                  tone="mint"
                  sub={`${Math.round((learned / Math.max(1, allCards.length)) * 100)}%`}
                />
                <StatTile
                  label="Хэцүү"
                  value={difficult}
                  icon={<BookOpen size={20} />}
                  tone="pink"
                />
                <StatTile
                  label="Эхлээгүй"
                  value={Math.max(0, notStarted)}
                  icon={<Inbox size={20} />}
                  tone="lav"
                />
              </div>

              {!user && (
                <div className="study-guest-card">
                  <span className="guest-note-icon">
                    <Sparkles size={17} />
                  </span>
                  <div>
                    <strong>Зочноор суралцаж байна</strong>
                    <p>
                      Таны явц зөвхөн энэ төхөөрөмж дээр хадгалагдана. Бүртгүүлбэл бүх
                      төхөөрөмжөөс үргэлжлүүлэх боломжтой.
                    </p>
                    <Link to="/register" className="text-link">
                      Бүртгүүлэх <ArrowRight size={14} />
                    </Link>
                  </div>
                </div>
              )}

              <div className="study-tip-card">
                <span className="study-tip-kana">一</span>
                <div>
                  <strong>Зөвлөгөө</strong>
                  <p>
                    Карт бүрийг чангаар уншиж, жишээ өгүүлбэрийг давтаарай. Ингэснээр
                    утга, дуудлага хамт цээжилэгдэнэ.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <section className="study-all">
            <div className="study-all-head">
              <div>
                <span className="section-eyebrow">Бүх карт</span>
                <h1>{collection.title}</h1>
                <p className="muted">
                  {allCards.length} карт · {learned} мэддэг · {difficult} хэцүү
                </p>
              </div>
              <button className="btn btn-dark" onClick={() => setMode('study')}>
                <ArrowLeft size={17} /> Суралцах горим
              </button>
            </div>
            <div className="study-all-grid">
              {allCards.map((card, cardIndex) => {
                const status = statuses[String(card.id)];
                return (
                  <article key={card.id} className={`study-all-card accent-${collection.accent}`}>
                    <div className="study-all-top">
                      <span className="study-all-index">
                        {String(cardIndex + 1).padStart(2, '0')}
                      </span>
                      <div className="study-all-actions">
                        {status && (
                          <span className={`status-pill ${status}`}>
                            {status === 'learned'
                              ? 'Мэддэг'
                              : status === 'difficult'
                                ? 'Хэцүү'
                                : 'Сурч байгаа'}
                          </span>
                        )}
                        <button
                          className="icon-btn small"
                          onClick={() => speakJapanese(card.japanese)}
                          aria-label="Дуудлага сонсох"
                        >
                          <Volume2 size={15} />
                        </button>
                      </div>
                    </div>
                    <div className="study-all-body">
                      <span className="study-all-jp">{card.japanese}</span>
                      {card.reading && card.reading !== card.japanese && (
                        <span className="study-all-reading">{card.reading}</span>
                      )}
                      {card.romaji && <span className="study-all-romaji">{card.romaji}</span>}
                      <p className="study-all-mn">{card.mongolian}</p>
                    </div>
                    <div className="study-all-foot">
                      <span>{card.exampleJp || 'Жишээ өгүүлбэр байхгүй'}</span>
                      <button
                        className="text-link"
                        onClick={() => {
                          setMode('study');
                          const visible = hideMastered
                            ? deck.filter((item) => statuses[String(item.id)] !== 'learned')
                            : deck;
                          const target = visible.findIndex((item) => item.id === card.id);
                          setIndex(target >= 0 ? target : 0);
                          setFlipped(false);
                        }}
                      >
                        Суралцах <ArrowRight size={13} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Суралцах явцаа цэвэрлэх үү?"
        message="Энэ багцын бүх «мэддэг», «хэцүү» тэмдэглэгээ устах болно. Картууд өөрсдөө устахгүй."
        confirmLabel="Явц цэвэрлэх"
        onConfirm={handleReset}
        onClose={() => setResetOpen(false)}
      />
    </div>
  );
}
