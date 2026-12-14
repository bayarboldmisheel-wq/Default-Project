import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Library, LockKeyhole, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { del, get } from '../lib/api';
import type { Collection } from '../lib/types';
import { CollectionCard } from '../components/CollectionCard';
import { CardSkeletonGrid } from '../components/Skeletons';
import { EmptyState } from '../components/EmptyState';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useToast } from '../context/ToastContext';

export function MyFlashcardsPage() {
  const toast = useToast();
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [pendingDelete, setPendingDelete] = useState<Collection | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const data = await get<{ collections: Collection[] }>('/collections?mine=1');
      setCollections(data.collections);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Багцуудыг ачаалж чадсангүй.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return collections;
    return collections.filter((collection) =>
      [collection.title, collection.description, collection.category]
        .join(' ')
        .toLowerCase()
        .includes(query)
    );
  }, [collections, search]);

  const totalCards = collections.reduce((sum, collection) => sum + collection.cardCount, 0);

  const handleDelete = async () => {
    if (!pendingDelete) return;
    try {
      await del(`/collections/${pendingDelete.id}`);
      toast.success('Үгийн багц устгагдлаа.');
      setCollections((items) => items.filter((item) => item.id !== pendingDelete.id));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Устгахад алдаа гарлаа.');
    }
  };

  return (
    <div className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">
              <LockKeyhole size={15} /> Зөвхөн танд
            </span>
            <h1>Миний үгийн картууд</h1>
            <p className="page-lead">
              Өөрийн сурах үгсээ багцлан хадгалаарай. Эдгээр багц зөвхөн танд харагдах
              бөгөөд хүссэн үедээ засах, нэмэх, устгах боломжтой.
            </p>
          </div>
          <Link to="/my/flashcards/new" className="btn btn-primary btn-lg">
            <Plus size={18} /> Шинэ багц үүсгэх
          </Link>
        </div>

        <div className="my-stats">
          <div className="my-stat">
            <strong>{collections.length}</strong>
            <span>хувийн багц</span>
          </div>
          <div className="my-stat">
            <strong>{totalCards}</strong>
            <span>нийт карт</span>
          </div>
          <div className="my-stat wide">
            <LockKeyhole size={18} />
            <span>Хувийн багц бусдад харагдахгүй</span>
          </div>
        </div>

        {collections.length > 0 && (
          <div className="my-toolbar">
            <label className="search-field">
              <Search size={17} />
              <input
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Өөрийн багцаас хайх…"
                aria-label="Өөрийн багцаас хайх"
              />
            </label>
            <span className="muted small">{filtered.length} багц</span>
          </div>
        )}

        {error ? (
          <div className="inline-error">{error}</div>
        ) : loading ? (
          <CardSkeletonGrid count={3} />
        ) : collections.length === 0 ? (
          <EmptyState
            icon={<Library size={27} />}
            title="Эхний багцаа үүсгээрэй"
            description="Өдөр тутмын үгс, хичээлийн шинэ үгс, эсвэл өөрийн дуртай хэллэгүүдээ нэг багцад цуглуулаарай."
            actionLabel="Үгийн карт үүсгэх"
            actionTo="/my/flashcards/new"
            secondary={
              <Link to="/flashcards" className="btn btn-ghost">
                Бэлэн багц үзэх
              </Link>
            }
          />
        ) : filtered.length === 0 ? (
          <EmptyState
            icon={<Search size={26} />}
            title="Илэрц олдсонгүй"
            description="Өөр үгээр хайж үзээрэй."
            actionLabel="Хайлт цэвэрлэх"
            onAction={() => setSearch('')}
          />
        ) : (
          <div className="card-grid">
            {filtered.map((collection) => (
              <CollectionCard
                key={collection.id}
                collection={collection}
                actions={
                  <>
                    <Link
                      to={`/my/flashcards/${collection.id}/edit`}
                      className="btn btn-outline btn-sm"
                    >
                      <Pencil size={14} /> Засах
                    </Link>
                    <button
                      className="btn btn-ghost btn-sm danger-text"
                      onClick={() => setPendingDelete(collection)}
                    >
                      <Trash2 size={14} /> Устгах
                    </button>
                  </>
                }
              />
            ))}
          </div>
        )}

        <div className="my-tip">
          <span className="my-tip-kana">作</span>
          <div>
            <strong>Зөвлөгөө</strong>
            <p>
              Багц бүрт 10–20 карт байхад давтахад хялбар. Нэг сэдэв (жишээ нь: аялал,
              хоол) дээр төвлөрвөл цээжлэхэд илүү үр дүнтэй.
            </p>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={!!pendingDelete}
        title="Багцыг устгах уу?"
        message={
          pendingDelete
            ? `«${pendingDelete.title}» багц болон түүний ${pendingDelete.cardCount} карт бүрмөсөн устах болно. Энэ үйлдлийг буцаах боломжгүй.`
            : ''
        }
        confirmLabel="Тийм, устгах"
        onConfirm={handleDelete}
        onClose={() => setPendingDelete(null)}
      />
    </div>
  );
}
