import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Eye,
  Layers,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import type { FormEvent } from 'react';
import { get, patch, post, del } from '../lib/api';
import type { Accent, CollectionDetail, Flashcard, Level } from '../lib/types';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/Loader';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  accents,
  accentLabels,
  categoryOptions,
  difficultyOptions,
  levelOptions,
  speakJapanese,
} from '../lib/labels';

type EditableCard = {
  key: string;
  id?: number;
  japanese: string;
  reading: string;
  romaji: string;
  mongolian: string;
  exampleJp: string;
  exampleMn: string;
};

type CardForm = Omit<EditableCard, 'key' | 'id'>;

const emptyCardForm: CardForm = {
  japanese: '',
  reading: '',
  romaji: '',
  mongolian: '',
  exampleJp: '',
  exampleMn: '',
};

const fromFlashcard = (card: Flashcard): EditableCard => ({
  key: `server-${card.id}`,
  id: card.id,
  japanese: card.japanese,
  reading: card.reading,
  romaji: card.romaji,
  mongolian: card.mongolian,
  exampleJp: card.exampleJp,
  exampleMn: card.exampleMn,
});

export function FlashcardEditorPage() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const toast = useToast();
  const cardFormRef = useRef<HTMLDivElement>(null);

  const [loading, setLoading] = useState(isEdit);
  const [loadError, setLoadError] = useState('');
  const [notAllowed, setNotAllowed] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('Өдөр тутмын');
  const [difficulty, setDifficulty] = useState('beginner');
  const [level, setLevel] = useState<string>('N5');
  const [accent, setAccent] = useState<Accent>('yellow');
  const [cards, setCards] = useState<EditableCard[]>([]);

  const [cardForm, setCardForm] = useState<CardForm>(emptyCardForm);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [collectionError, setCollectionError] = useState('');
  const [saving, setSaving] = useState(false);
  const [cardBusy, setCardBusy] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<EditableCard | null>(null);

  const [previewIndex, setPreviewIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);
  const [previewFlipped, setPreviewFlipped] = useState(false);

  useEffect(() => {
    if (!isEdit) return;
    const controller = new AbortController();
    setLoading(true);
    get<CollectionDetail>(`/collections/${id}`, controller.signal)
      .then((data) => {
        if (!data.canEdit) {
          setNotAllowed(true);
          return;
        }
        setTitle(data.collection.title);
        setDescription(data.collection.description);
        setCategory(data.collection.category);
        setDifficulty(data.collection.difficulty);
        setLevel(data.collection.level || '');
        setAccent(data.collection.accent);
        setCards(data.cards.map(fromFlashcard));
        setPreviewIndex(0);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setLoadError(err instanceof Error ? err.message : 'Багцыг ачаалж чадсангүй.');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [id, isEdit]);

  const draftPreview = useMemo<EditableCard | null>(() => {
    const filled =
      cardForm.japanese || cardForm.mongolian || cardForm.reading || cardForm.romaji;
    if (filled) {
      return { key: 'draft', ...cardForm };
    }
    return cards[previewIndex] ?? cards[0] ?? null;
  }, [cardForm, cards, previewIndex]);

  useEffect(() => {
    setPreviewFlipped(false);
  }, [draftPreview?.key, draftPreview?.japanese]);

  const resetForm = () => {
    setCardForm(emptyCardForm);
    setEditingKey(null);
    setFormError('');
  };

  const validateCard = (): string => {
    if (!cardForm.japanese.trim()) return 'Япон үг эсвэл канжийг оруулна уу.';
    if (!cardForm.mongolian.trim()) return 'Монгол орчуулгыг оруулна уу.';
    return '';
  };

  const handleSaveCard = async (event: FormEvent) => {
    event.preventDefault();
    setFormError('');
    const error = validateCard();
    if (error) {
      setFormError(error);
      return;
    }

    const payload = {
      japanese: cardForm.japanese.trim(),
      reading: cardForm.reading.trim(),
      romaji: cardForm.romaji.trim(),
      mongolian: cardForm.mongolian.trim(),
      exampleJp: cardForm.exampleJp.trim(),
      exampleMn: cardForm.exampleMn.trim(),
    };

    if (!isEdit) {
      if (editingKey) {
        setCards((items) =>
          items.map((card) => (card.key === editingKey ? { ...card, ...payload } : card))
        );
        toast.success('Карт шинэчлэгдлээ.');
      } else {
        setCards((items) => [...items, { key: `draft-${Date.now()}`, ...payload }]);
        toast.success('Карт жагсаалтад нэмэгдлээ.');
      }
      resetForm();
      return;
    }

    setCardBusy(true);
    try {
      if (editingKey) {
        const target = cards.find((card) => card.key === editingKey);
        if (target?.id) {
          const response = await patch<{ card: Flashcard }>(`/cards/${target.id}`, payload);
          setCards((items) =>
            items.map((card) =>
              card.key === editingKey ? fromFlashcard(response.card) : card
            )
          );
          toast.success('Карт шинэчлэгдлээ.');
        }
      } else {
        const response = await post<{ cards: Flashcard[] }>(`/collections/${id}/cards`, payload);
        setCards((items) => [...items, ...response.cards.map(fromFlashcard)]);
        toast.success('Шинэ карт нэмэгдлээ.');
      }
      resetForm();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Карт хадгалж чадсангүй.');
    } finally {
      setCardBusy(false);
    }
  };

  const handleEditCard = (card: EditableCard) => {
    setEditingKey(card.key);
    setCardForm({
      japanese: card.japanese,
      reading: card.reading,
      romaji: card.romaji,
      mongolian: card.mongolian,
      exampleJp: card.exampleJp,
      exampleMn: card.exampleMn,
    });
    setFormError('');
    cardFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleDeleteCard = async () => {
    if (!pendingDelete) return;
    try {
      if (isEdit && pendingDelete.id) {
        await del(`/cards/${pendingDelete.id}`);
      }
      setCards((items) => items.filter((card) => card.key !== pendingDelete.key));
      if (editingKey === pendingDelete.key) resetForm();
      toast.success('Карт устгагдлаа.');
      setPreviewIndex(0);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Карт устгаж чадсангүй.');
    }
  };

  const validateCollection = (): string => {
    if (title.trim().length < 2) return 'Багцын нэрийг доод тал нь 2 тэмдэгтээр оруулна уу.';
    return '';
  };

  const handleSaveCollection = async () => {
    setCollectionError('');
    const error = validateCollection();
    if (error) {
      setCollectionError(error);
      return;
    }

    // Include a fully filled but unsaved card form in the create request.
    let cardsToCreate = cards;
    let inlineCard: CardForm | null = null;
    if (!isEdit && !editingKey) {
      const hasInput = Object.values(cardForm).some((value) => value.trim());
      if (hasInput) {
        const cardError = validateCard();
        if (cardError) {
          setFormError('Оруулсан картаа гүйцээгээд «Карт нэмэх» товчийг дарна уу.');
          cardFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          return;
        }
        inlineCard = { ...cardForm };
      }
    }
    if (!isEdit && cardsToCreate.length === 0 && !inlineCard) {
      setCollectionError('Дор хаяж нэг карт нэмээд багцаа хадгална уу.');
      cardFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    setSaving(true);
    try {
      const collectionPayload = {
        title: title.trim(),
        description: description.trim(),
        category,
        difficulty,
        level: level || null,
        accent,
      };

      if (isEdit) {
        await patch(`/collections/${id}`, collectionPayload);
        toast.success('Багцын мэдээлэл хадгалагдлаа.');
      } else {
        const created = await post<{ collection: { id: number } }>(
          '/collections',
          collectionPayload
        );
        const newId = created.collection.id;
        const payloadCards = [
          ...cardsToCreate.map(({ key, id: _ignored, ...card }) => card),
          ...(inlineCard
            ? [
                {
                  japanese: inlineCard.japanese.trim(),
                  reading: inlineCard.reading.trim(),
                  romaji: inlineCard.romaji.trim(),
                  mongolian: inlineCard.mongolian.trim(),
                  exampleJp: inlineCard.exampleJp.trim(),
                  exampleMn: inlineCard.exampleMn.trim(),
                },
              ]
            : []),
        ];
        if (payloadCards.length > 0) {
          await post(`/collections/${newId}/cards`, { cards: payloadCards });
        }
        toast.success('Үгийн багц амжилттай үүслээ!');
        navigate(`/my/flashcards/${newId}/edit`);
      }
    } catch (err) {
      setCollectionError(err instanceof Error ? err.message : 'Хадгалахад алдаа гарлаа.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader label="Багцыг ачаалж байна…" />;

  if (notAllowed || loadError) {
    return (
      <div className="page-section container">
        <div className="empty-state">
          <div className="empty-icon">🔒</div>
          <h3>Засах боломжгүй</h3>
          <p className="muted">
            {loadError || 'Энэ багц танд хамаарахгүй эсвэл үзэх эрх байхгүй байна.'}
          </p>
          <Link to="/my/flashcards" className="btn btn-dark">
            Миний багцууд руу буцах
          </Link>
        </div>
      </div>
    );
  }

  const previewCard = draftPreview;

  return (
    <div className="page-section maker-page">
      <div className="container">
        <nav className="breadcrumb" aria-label="Зам">
          <Link to="/my/flashcards">Миний үгийн картууд</Link>
          <ChevronRight size={14} />
          <span>{isEdit ? 'Багц засах' : 'Шинэ багц'}</span>
        </nav>

        <div className="page-header maker-header">
          <div>
            <span className="eyebrow">
              <Sparkles size={15} /> {isEdit ? 'Засварлах' : 'Бүтээх'}
            </span>
            <h1>{isEdit ? 'Үгийн багцаа засах' : 'Үгийн карт үүсгэх'}</h1>
            <p className="page-lead">
              Япон үг, уншилт, ромажи, монгол утга, жишээ өгүүлбэрийг бөглөөрэй. Багц
              зөвхөн танд харагдана.
            </p>
          </div>
          <button className="btn btn-dark btn-lg" onClick={handleSaveCollection} disabled={saving}>
            {saving ? 'Хадгалж байна…' : isEdit ? <><Save size={17} /> Хадгалах</> : <><Plus size={17} /> Багц үүсгэх</>}
          </button>
        </div>

        <div className="maker-layout">
          <div className="maker-left">
            <section className="maker-panel">
              <div className="maker-panel-head">
                <span className="maker-step">01</span>
                <div>
                  <h2>Багцын мэдээлэл</h2>
                  <p>Нэр, ангилал, түвшингээ сонгоно уу.</p>
                </div>
              </div>

              {collectionError && <div className="form-error">{collectionError}</div>}

              <div className="maker-fields">
                <label className="field">
                  <span className="field-label">Багцын нэр *</span>
                  <input
                    className="text-input"
                    type="text"
                    value={title}
                    onChange={(event) => setTitle(event.target.value)}
                    placeholder="Жишээ: Миний аяллын үгс"
                    maxLength={80}
                  />
                </label>
                <label className="field">
                  <span className="field-label">Тайлбар</span>
                  <textarea
                    className="text-input"
                    rows={3}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                    placeholder="Энэ багцад ямар үгс багтсан бэ?"
                    maxLength={500}
                  />
                </label>
                <div className="maker-fields-row">
                  <label className="field">
                    <span className="field-label">Ангилал</span>
                    <select
                      className="select-input"
                      value={category}
                      onChange={(event) => setCategory(event.target.value)}
                    >
                      {categoryOptions.map((item) => (
                        <option key={item} value={item}>
                          {item}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">Түвшин</span>
                    <select
                      className="select-input"
                      value={difficulty}
                      onChange={(event) => setDifficulty(event.target.value)}
                    >
                      {difficultyOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="field">
                    <span className="field-label">JLPT</span>
                    <select
                      className="select-input"
                      value={level}
                      onChange={(event) => setLevel(event.target.value)}
                    >
                      <option value="">Сонгохгүй</option>
                      {levelOptions.map((item) => (
                        <option key={item.value} value={item.value}>
                          {item.label}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="field">
                  <span className="field-label">Өнгө</span>
                  <div className="accent-picker" role="radiogroup" aria-label="Багцын өнгө">
                    {accents.map((item) => (
                      <button
                        key={item}
                        type="button"
                        className={`accent-swatch accent-${item}${accent === item ? ' selected' : ''}`}
                        onClick={() => setAccent(item)}
                        role="radio"
                        aria-checked={accent === item}
                        aria-label={accentLabels[item]}
                        title={accentLabels[item]}
                      >
                        {accent === item && <Check size={15} />}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            <div ref={cardFormRef}>
              <section className="maker-panel card-panel">
                <div className="maker-panel-head">
                  <span className="maker-step">02</span>
                  <div>
                    <h2>{editingKey ? 'Карт засах' : 'Үгийн карт нэмэх'}</h2>
                    <p>
                      {isEdit
                        ? 'Карт шууд хадгалагдана. Засаж байгаа бол «Хадгалах» дарна.'
                        : 'Картуудыг нэмээд, дараа нь багцаа хадгална.'}
                    </p>
                  </div>
                  {editingKey && (
                    <button className="btn btn-ghost btn-sm" onClick={resetForm}>
                      <X size={14} /> Цуцлах
                    </button>
                  )}
                </div>

                {formError && <div className="form-error">{formError}</div>}

                <form className="maker-card-form" onSubmit={handleSaveCard}>
                  <div className="maker-fields-row">
                    <label className="field">
                      <span className="field-label">Япон үг / Канжи *</span>
                      <input
                        className="text-input jp-input"
                        type="text"
                        value={cardForm.japanese}
                        onChange={(event) =>
                          setCardForm((form) => ({ ...form, japanese: event.target.value }))
                        }
                        placeholder="例: こんにちは"
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Хирагана / Уншилт</span>
                      <input
                        className="text-input jp-input"
                        type="text"
                        value={cardForm.reading}
                        onChange={(event) =>
                          setCardForm((form) => ({ ...form, reading: event.target.value }))
                        }
                        placeholder="こんにちは"
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Ромажи</span>
                      <input
                        className="text-input"
                        type="text"
                        value={cardForm.romaji}
                        onChange={(event) =>
                          setCardForm((form) => ({ ...form, romaji: event.target.value }))
                        }
                        placeholder="konnichiwa"
                      />
                    </label>
                  </div>
                  <label className="field">
                    <span className="field-label">Монгол утга *</span>
                    <input
                      className="text-input"
                      type="text"
                      value={cardForm.mongolian}
                      onChange={(event) =>
                        setCardForm((form) => ({ ...form, mongolian: event.target.value }))
                      }
                      placeholder="Сайн байна уу?"
                    />
                  </label>
                  <div className="maker-fields-row two">
                    <label className="field">
                      <span className="field-label">Жишээ өгүүлбэр (япон)</span>
                      <textarea
                        className="text-input jp-input"
                        rows={2}
                        value={cardForm.exampleJp}
                        onChange={(event) =>
                          setCardForm((form) => ({ ...form, exampleJp: event.target.value }))
                        }
                        placeholder="こんにちは、元気ですか。"
                      />
                    </label>
                    <label className="field">
                      <span className="field-label">Жишээний монгол орчуулга</span>
                      <textarea
                        className="text-input"
                        rows={2}
                        value={cardForm.exampleMn}
                        onChange={(event) =>
                          setCardForm((form) => ({ ...form, exampleMn: event.target.value }))
                        }
                        placeholder="Сайн байна уу, сайн уу?"
                      />
                    </label>
                  </div>
                  <div className="maker-form-actions">
                    <button className="btn btn-primary" type="submit" disabled={cardBusy}>
                      {cardBusy ? (
                        'Хадгалж байна…'
                      ) : editingKey ? (
                        <>
                          <Save size={16} /> Карт хадгалах
                        </>
                      ) : (
                        <>
                          <Plus size={16} /> Карт нэмэх
                        </>
                      )}
                    </button>
                    <span className="muted small">* Заавал бөглөх талбар</span>
                  </div>
                </form>
              </section>
            </div>

            <section className="maker-cards-section">
              <div className="maker-cards-head">
                <div>
                  <span className="section-eyebrow">Жагсаалт</span>
                  <h2>Багцын картууд</h2>
                </div>
                <span className="maker-count">{cards.length} карт</span>
              </div>
              {cards.length === 0 ? (
                <div className="maker-empty">
                  <span className="maker-empty-kana">あ</span>
                  <p>Одоогоор карт байхгүй. Дээрх формоор эхний үгээ нэмээрэй.</p>
                </div>
              ) : (
                <div className="maker-card-list">
                  {cards.map((card, index) => (
                    <div key={card.key} className="maker-card-row">
                      <span className="maker-card-index">{String(index + 1).padStart(2, '0')}</span>
                      <div className="maker-card-info">
                        <div>
                          <strong className="jp">{card.japanese}</strong>
                          {card.reading && card.reading !== card.japanese && (
                            <span className="muted small"> · {card.reading}</span>
                          )}
                        </div>
                        <span className="maker-card-mn">{card.mongolian}</span>
                      </div>
                      <button
                        className="icon-btn small"
                        onClick={() => {
                          setPreviewIndex(index);
                          setShowAnswer(false);
                        }}
                        aria-label="Урьдчилан харах"
                      >
                        <Eye size={15} />
                      </button>
                      <button
                        className="icon-btn small"
                        onClick={() => handleEditCard(card)}
                        aria-label="Карт засах"
                      >
                        <Pencil size={15} />
                      </button>
                      <button
                        className="icon-btn small danger-text"
                        onClick={() => setPendingDelete(card)}
                        aria-label="Карт устгах"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="maker-preview">
            <div className="maker-preview-head">
              <span>
                <Sparkles size={15} /> Урьдчилан харах
              </span>
              <span className="maker-preview-count">{cards.length} карт</span>
            </div>

            <div
              className={`maker-scene accent-${accent}`}
              onClick={() => setPreviewFlipped((value) => !value)}
              role="button"
              tabIndex={0}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  setPreviewFlipped((value) => !value);
                }
              }}
              aria-label="Картын урьдчилсан харагдац"
            >
              <div className={`maker-inner${previewFlipped ? ' flipped' : ''}`}>
                <div className="maker-face maker-front">
                  <div className="maker-card-top">
                    <span className="maker-tag">Япон үг</span>
                    <button
                      className="speak-round dark"
                      onClick={(event) => {
                        event.stopPropagation();
                        if (previewCard) speakJapanese(previewCard.japanese);
                      }}
                      aria-label="Дуудлага сонсох"
                    >
                      <Volume2 size={16} />
                    </button>
                  </div>
                  {previewCard ? (
                    <div className="maker-card-center">
                      <span className="maker-card-jp">{previewCard.japanese}</span>
                      {previewCard.reading && previewCard.reading !== previewCard.japanese && (
                        <span className="maker-card-reading">{previewCard.reading}</span>
                      )}
                      {previewCard.romaji && (
                        <span className="maker-card-romaji">{previewCard.romaji}</span>
                      )}
                    </div>
                  ) : (
                    <div className="maker-card-center empty">
                      <span className="maker-card-jp muted">あ</span>
                      <span className="maker-placeholder">Картаа бөглөхөд энд харагдана</span>
                    </div>
                  )}
                  <div className="maker-card-hint">
                    <Eye size={14} /> Дарж хариултыг хар
                  </div>
                </div>

                <div className="maker-face maker-back">
                  <div className="maker-card-top">
                    <span className="maker-tag">Монгол утга</span>
                  </div>
                  {previewCard ? (
                    <div className="maker-card-center">
                      <span className="maker-card-jp small">{previewCard.japanese}</span>
                      <p className="maker-card-answer">{previewCard.mongolian}</p>
                      {previewCard.exampleJp && (
                        <div className="maker-card-example">
                          <p>{previewCard.exampleJp}</p>
                          {previewCard.exampleMn && <span>{previewCard.exampleMn}</span>}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="maker-card-center empty">
                      <span className="maker-placeholder">Хариулт энд харагдана</span>
                    </div>
                  )}
                  <div className="maker-card-hint">Эргүүлэх</div>
                </div>
              </div>
            </div>

            <div className="maker-preview-footer">
              <span className={`mini-dot accent-${accent}`} />
              <span>{category}</span>
              <span>·</span>
              <span>{level || 'Түвшингүй'}</span>
            </div>

            {cards.length > 1 && (
              <div className="maker-thumbs">
                {cards.slice(0, 6).map((card, index) => (
                  <button
                    key={card.key}
                    className={`maker-thumb${index === previewIndex ? ' active' : ''}`}
                    onClick={() => {
                      setPreviewIndex(index);
                      setShowAnswer(false);
                      setPreviewFlipped(false);
                    }}
                  >
                    {card.japanese.slice(0, 4)}
                  </button>
                ))}
              </div>
            )}

            <div className="maker-preview-tip">
              <Layers size={16} />
              <p>
                Карт бүрт жишээ өгүүлбэр оруулбал утга, хэрэглээг хамт цээжлэхэд илүү үр
                дүнтэй.
              </p>
            </div>
          </aside>
        </div>

        <div className="maker-bottom-actions">
          <Link to="/my/flashcards" className="btn btn-ghost">
            <ArrowLeft size={16} /> Буцах
          </Link>
          <button className="btn btn-dark btn-lg" onClick={handleSaveCollection} disabled={saving}>
            {saving ? 'Хадгалж байна…' : isEdit ? 'Багцын мэдээлэл хадгалах' : 'Багц үүсгэх'}
          </button>
        </div>
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Картыг устгах уу?"
        message={
          pendingDelete
            ? `«${pendingDelete.japanese}» картыг устгах гэж байна. Энэ үйлдлийг буцаах боломжгүй.`
            : ''
        }
        confirmLabel="Тийм, устгах"
        onConfirm={handleDeleteCard}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
