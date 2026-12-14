import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, GraduationCap, Search, Target } from 'lucide-react';
import { get } from '../lib/api';
import type { Course } from '../lib/types';
import { CourseCard } from '../components/CourseCard';
import { CardSkeletonGrid } from '../components/Skeletons';
import { EmptyState } from '../components/EmptyState';
import { useAuth } from '../context/AuthContext';

const levels = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function CoursesPage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const level = params.get('level') || 'all';
  const [searchInput, setSearchInput] = useState(params.get('search') || '');
  const [search, setSearch] = useState(searchInput);
  const [courses, setCourses] = useState<Course[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    const query = new URLSearchParams();
    if (level !== 'all') query.set('level', level);
    if (search) query.set('search', search);
    get<{ courses: Course[] }>(`/courses?${query.toString()}`, controller.signal)
      .then((data) => setCourses(data.courses))
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Сургалтуудыг ачаалж чадсангүй. Дахин оролдоно уу.');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [level, search]);

  const updateLevel = (next: string) => {
    const nextParams = new URLSearchParams(params);
    if (next === 'all') nextParams.delete('level');
    else nextParams.set('level', next);
    setParams(nextParams, { replace: true });
  };

  const lessonsTotal = courses.reduce((sum, course) => sum + course.lessonCount, 0);
  const completedTotal = courses.reduce((sum, course) => sum + course.completedCount, 0);

  return (
    <div className="page-section">
      <div className="container">
        <div className="page-header">
          <div>
            <span className="eyebrow">
              <GraduationCap size={16} /> JLPT хөтөлбөр
            </span>
            <h1>Сургалтууд</h1>
            <p className="page-lead">
              N5-ээс N1 хүртэлх бүтэцтэй хичээлүүд. Дүрэм, жишээ, үгсийн санг монгол
              хэлээр тайлбарласан тул алхмаар урагшилж болно.
            </p>
          </div>
          <div className="page-header-stats">
            <div>
              <strong>{courses.length}</strong>
              <span>сургалт</span>
            </div>
            <div>
              <strong>{lessonsTotal}</strong>
              <span>хичээл</span>
            </div>
            {user && (
              <div>
                <strong>{completedTotal}</strong>
                <span>дууссан</span>
              </div>
            )}
          </div>
        </div>

        <div className="course-toolbar">
          <div className="level-tabs" role="tablist" aria-label="JLPT түвшин">
            <button
              className={level === 'all' ? 'active' : ''}
              onClick={() => updateLevel('all')}
              role="tab"
              aria-selected={level === 'all'}
            >
              Бүгд
            </button>
            {levels.map((item) => (
              <button
                key={item}
                className={level === item ? 'active' : ''}
                onClick={() => updateLevel(item)}
                role="tab"
                aria-selected={level === item}
              >
                {item}
              </button>
            ))}
          </div>
          <label className="search-field course-search">
            <Search size={17} />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Сургалт хайх…"
              aria-label="Сургалт хайх"
            />
          </label>
        </div>

        {user && (
          <div className="course-note">
            <Target size={18} />
            <span>
              Таны суралцах явц хадгалагдана. Хичээл бүрийг дуусгаснаар хяналтын самбарт
              илэрнэ.
            </span>
          </div>
        )}

        {error ? (
          <div className="inline-error">{error}</div>
        ) : loading ? (
          <CardSkeletonGrid count={6} />
        ) : courses.length === 0 ? (
          <EmptyState
            icon={<BookOpen size={26} />}
            title="Сургалт олдсонгүй"
            description="Энэ шүүлтүүрт тохирох сургалт байхгүй байна."
            actionLabel="Бүх сургалт харах"
            onAction={() => {
              setParams(new URLSearchParams(), { replace: true });
              setSearchInput('');
            }}
          />
        ) : (
          <div className="card-grid course-grid">
            {courses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}

        <div className="levels-info">
          <div className="levels-info-head">
            <span className="section-eyebrow">Түвшний тайлбар</span>
            <h2>Аль түвшнээс эхлэх вэ?</h2>
          </div>
          <div className="levels-grid">
            {[
              { level: 'N5', title: 'Анхан', text: 'Хирагана, катакана, мэндлэх хэллэг, энгийн өгүүлбэр.' },
              { level: 'N4', title: 'Суурь', text: 'Үйл үгийн хэлбэр, хүсэлт, өдөр тутмын яриа.' },
              { level: 'N3', title: 'Дунд', text: 'Шалтгаан, нөхцөл, пассив, хүндэтгэлт хэл.' },
              { level: 'N2', title: 'Ахисан', text: 'Мэдээ, нийтлэл, абстракт ойлголт.' },
              { level: 'N1', title: 'Эзэмших', text: 'Утга зохиол, идиом, нарийн ялгаа.' },
            ].map((item) => (
              <button
                key={item.level}
                className={`level-info-card${level === item.level ? ' active' : ''}`}
                onClick={() => updateLevel(item.level)}
              >
                <span className="level-tag">{item.level}</span>
                <strong>{item.title}</strong>
                <p>{item.text}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
