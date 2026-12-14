import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Layers, LockKeyhole, Plus, RotateCcw, Search, SlidersHorizontal } from 'lucide-react';
import { get } from '../lib/api';
import type { Collection } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { CollectionCard } from '../components/CollectionCard';
import { CardSkeletonGrid } from '../components/Skeletons';
import { EmptyState } from '../components/EmptyState';
import { AuthPromptModal } from '../components/AuthPromptModal';
import { difficultyOptions, levelOptions } from '../lib/labels';

type Category = { name: string; count: number };

export function FlashcardsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const category = params.get('category') || 'all';
  const difficulty = params.get('difficulty') || 'all';
  const level = params.get('level') || 'all';
  const sort = params.get('sort') || 'popular';

  const [searchInput, setSearchInput] = useState(params.get('search') || '');
  const [search, setSearch] = useState(searchInput);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const query = new URLSearchParams();
    if (search) query.set('search', search);
    if (category !== 'all') query.set('category', category);
    if (difficulty !== 'all') query.set('difficulty', difficulty);
    if (level !== 'all') query.set('level', level);
    if (sort) query.set('sort', sort);

    get<{ collections: Collection[]; categories: Category[] }>(
      `/collections?${query.toString()}`,
      controller.signal
    )
      .then((data) => {
        setCollections(data.collections);
        setCategories(data.categories);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Үгийн багцуудыг ачаалж чадсангүй. Дахин оролдоно уу.');
        }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [search, category, difficulty, level, sort]);

  const updateFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (!value || value === 'all') next.delete(key);
    else next.set(key, value);
    setParams(next, { replace: true });
  };

  const clearFilters = () => {
    setSearchInput('');
    setSearch('');
    setParams(new URLSearchParams(), { replace: true });
  };

  const filtersActive =
    !!search || category !== 'all' || difficulty !== 'all' || level !== 'all';

  const totalCards = useMemo(
    () => collections.reduce((sum, collection) => sum + collection.cardCount, 0),
    [collections]
  );

  const handleCreate = () => {
    if (user) navigate('/my/flashcards/new');
    else setPromptOpen(true);
  };

  return (
    <div className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">
              <Layers size={15} /> Сурах сан
            </span>
            <h1>Үгийн картууд</h1>
            <p className="page-lead">
              Ангилал, түвшнээр шүүж, өдөр тутмын япон үгсийг жишээ өгүүлбэрийн хамт
              цээжлээрэй. Бүх нийтийн картуудыг бүртгэлгүйгээр үзэх боломжтой.
            </p>
          </div>
          <button className="btn btn-primary btn-lg" onClick={handleCreate}>
            {!user && <LockKeyhole size={17} />}
            <Plus size={18} /> Үгийн карт үүсгэх
          </button>
        </div>

        <div className="filter-bar">
          <label className="search-field">
            <Search size={18} />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Багц, сэдвээр хайх…"
              aria-label="Үгийн багц хайх"
            />
          </label>
          <div className="filter-selects">
            <label className="select-wrap">
              <span className="sr-only">Ангилал</span>
              <select
                value={category}
                onChange={(event) => updateFilter('category', event.target.value)}
              >
                <option value="all">Бүх ангилал</option>
                {categories.map((item) => (
                  <option key={item.name} value={item.name}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </label>
            <label className="select-wrap">
              <span className="sr-only">Түвшин</span>
              <select
                value={difficulty}
                onChange={(event) => updateFilter('difficulty', event.target.value)}
              >
                <option value="all">Бүх шат</option>
                {difficultyOptions.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-wrap">
              <span className="sr-only">JLPT</span>
              <select value={level} onChange={(event) => updateFilter('level', event.target.value)}>
                <option value="all">Бүх JLPT</option>
                {levelOptions.map((item) => (
                  <option key={item.value} value={item.value}>
                    {item.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="select-wrap">
              <span className="sr-only">Эрэмбэ</span>
              <select value={sort} onChange={(event) => updateFilter('sort', event.target.value)}>
                <option value="popular">Хамгийн их карт</option>
                <option value="newest">Хамгийн шинэ</option>
                <option value="title">Нэрээр</option>
              </select>
            </label>
          </div>
          {filtersActive && (
            <button className="btn btn-ghost btn-sm filter-reset" onClick={clearFilters}>
              <RotateCcw size={15} /> Цэвэрлэх
            </button>
          )}
        </div>

        <div className="results-meta">
          <span>
            <SlidersHorizontal size={15} /> {collections.length} багц · {totalCards} карт
          </span>
          {category !== 'all' && <span className="active-filter">Ангилал: {category}</span>}
          {difficulty !== 'all' && (
            <span className="active-filter">
              Шат: {difficultyOptions.find((item) => item.value === difficulty)?.label}
            </span>
          )}
          {level !== 'all' && <span className="active-filter">{level}</span>}
        </div>

        {error ? (
          <div className="inline-error">{error}</div>
        ) : loading ? (
          <CardSkeletonGrid count={6} />
        ) : collections.length === 0 ? (
          <EmptyState
            icon={<Search size={26} />}
            title="Тохирох багц олдсонгүй"
            description="Хайлтын үг эсвэл шүүлтүүрээ өөрчилж дахин оролдоно уу."
            actionLabel="Шүүлтүүр цэвэрлэх"
            onAction={clearFilters}
          />
        ) : (
          <div className="card-grid">
            {collections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>
        )}

        {!user && (
          <div className="guest-note">
            <span className="guest-note-icon">
              <LockKeyhole size={19} />
            </span>
            <div>
              <strong>Өөрийн үгийн карт үүсгэх</strong>
              <p>
                Хувийн багц үүсгэж, карт нэмэх, засах, устгахын тулд бүртгэлтэй байх
                шаардлагатай. Нийтийн картуудыг зочноор ч судлах боломжтой.
              </p>
            </div>
            <button className="btn btn-outline btn-sm" onClick={() => setPromptOpen(true)}>
              Нэвтрэх
            </button>
          </div>
        )}
      </div>

      <AuthPromptModal open={promptOpen} onClose={() => setPromptOpen(false)} />
    </div>
  );
}
