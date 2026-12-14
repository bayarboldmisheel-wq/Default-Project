import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  GraduationCap,
  Layers,
  Library,
  Plus,
  Sparkles,
  Target,
  TrendingUp,
  User as UserIcon,
} from 'lucide-react';
import { get } from '../lib/api';
import type { DashboardData } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/Loader';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar, StatTile } from '../components/Progress';
import { CollectionCard } from '../components/CollectionCard';
import { CourseProgressRow } from '../components/CourseCard';
import { dayLabel, formatDate, relativeTime, todayLabel } from '../lib/labels';

const activityIcons: Record<string, typeof BookOpenCheck> = {
  cards_learned: BookOpenCheck,
  cards_difficult: Target,
  lesson_completed: CheckCircle2,
  collection_created: Layers,
  cards_added: Plus,
  course_started: GraduationCap,
  login: UserIcon,
  account_created: Sparkles,
  profile_updated: UserIcon,
  password_changed: CheckCircle2,
  collection_deleted: Layers,
};

function GoalRing({ value, total }: { value: number; total: number }) {
  const pct = Math.min(100, Math.round((value / Math.max(1, total)) * 100));
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (pct / 100) * circumference;
  return (
    <div className="goal-ring" role="img" aria-label={`Өдрийн зорилго ${pct}%`}>
      <svg viewBox="0 0 130 130">
        <circle className="ring-track" cx="65" cy="65" r={radius} fill="none" strokeWidth="11" />
        <circle
          className="ring-value"
          cx="65"
          cy="65"
          r={radius}
          fill="none"
          strokeWidth="11"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="goal-ring-text">
        <strong>{pct}%</strong>
        <span>өнөөдөр</span>
      </div>
    </div>
  );
}

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    get<DashboardData>('/dashboard', controller.signal)
      .then(setData)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Хяналтын самбарыг ачаалж чадсангүй. Дахин оролдоно уу.');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, []);

  if (loading) return <PageLoader label="Таны явцыг бэлдэж байна…" />;
  if (error || !data) {
    return (
      <div className="page-section container">
        <EmptyState
          icon={<Layers size={26} />}
          title="Ачаалж чадсангүй"
          description={error}
          actionLabel="Дахин ачаалах"
          onAction={() => window.location.reload()}
        />
      </div>
    );
  }

  const firstName = user?.name.split(' ')[0] || 'суралцагч';
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Өглөөний мэнд' : hour < 18 ? 'Өдрийн мэнд' : 'Оройн мэнд';
  const activeCourses = data.courses.filter(
    (course) => course.completedCount > 0 && course.completedCount < course.lessonCount
  );
  const suggestedCourses = data.courses.filter((course) => course.completedCount === 0).slice(0, 2);
  const weekMax = Math.max(1, ...data.week.map((day) => day.count));
  const goalPct = Math.min(100, Math.round((data.stats.todayCards / data.stats.dailyGoal) * 100));

  return (
    <div className="page-section dashboard">
      <div className="container">
        <header className="dash-header">
          <div>
            <span className="eyebrow">
              <Sparkles size={15} /> Хяналтын самбар
            </span>
            <h1>
              {greeting}, {firstName}!
            </h1>
            <p className="dash-date">
              <CalendarDays size={15} /> {todayLabel()}
            </p>
          </div>
          <div className="dash-header-actions">
            <div className="streak-pill">
              <span className="streak-fire">
                <Flame size={18} />
              </span>
              <div>
                <strong>{data.stats.streak} өдөр</strong>
                <span>дараалсан цуврал</span>
              </div>
            </div>
            <Link to="/my/flashcards/new" className="btn btn-primary">
              <Plus size={17} /> Карт үүсгэх
            </Link>
          </div>
        </header>

        <div className="dash-stats">
          <StatTile
            label="Миний багц"
            value={data.stats.personalCollections}
            sub={`${data.stats.personalCards} карт`}
            icon={<Layers size={21} />}
            tone="peri"
          />
          <StatTile
            label="Сурсан карт"
            value={data.stats.learned}
            sub={`${data.stats.difficult} хэцүү`}
            icon={<BookOpenCheck size={21} />}
            tone="mint"
          />
          <StatTile
            label="Дууссан хичээл"
            value={data.stats.lessonsCompleted}
            sub={`${data.courses.length} сургалт`}
            icon={<GraduationCap size={21} />}
            tone="yellow"
          />
          <StatTile
            label="Цуврал өдөр"
            value={data.stats.streak}
            sub="тогтмол суралцаарай"
            icon={<Flame size={21} />}
            tone="pink"
          />
        </div>

        <div className="dash-grid">
          <div className="dash-main">
            <section className="dash-card goal-card">
              <GoalRing value={data.stats.todayCards} total={data.stats.dailyGoal} />
              <div className="goal-main">
                <div className="goal-head">
                  <div>
                    <span className="section-eyebrow">Өдрийн зорилго</span>
                    <h2>
                      {data.stats.todayCards} / {data.stats.dailyGoal} карт
                    </h2>
                  </div>
                  <span className="goal-badge">
                    {goalPct >= 100 ? 'Зорилго биеллээ 🎉' : `${100 - goalPct}% үлдлээ`}
                  </span>
                </div>
                <ProgressBar
                  value={data.stats.todayCards}
                  total={data.stats.dailyGoal}
                  tone="mint"
                />
                <div className="week-chart">
                  {data.week.map((day) => (
                    <div key={day.date} className="week-col">
                      <div className="week-bar-track">
                        <div
                          className={`week-bar${day.count > 0 ? ' active' : ''}`}
                          style={{ height: `${Math.max(6, (day.count / weekMax) * 100)}%` }}
                          title={`${day.count} үйлдэл`}
                        />
                      </div>
                      <span className={day.date === data.week[data.week.length - 1].date ? 'today' : ''}>
                        {dayLabel(day.date)}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="goal-foot">
                  <span>
                    <TrendingUp size={15} /> Энэ долоо хоногт{' '}
                    {data.week.reduce((sum, day) => sum + day.count, 0)} үйлдэл
                  </span>
                  <Link to="/flashcards" className="text-link">
                    Суралцах <ArrowRight size={14} />
                  </Link>
                </div>
              </div>
            </section>

            <section className="dash-card">
              <div className="dash-card-head">
                <div>
                  <span className="section-eyebrow">Миний сан</span>
                  <h2>Миний үгийн картууд</h2>
                </div>
                <Link to="/my/flashcards" className="text-link">
                  Бүгдийг <ArrowRight size={14} />
                </Link>
              </div>
              {data.collections.length === 0 ? (
                <EmptyState
                  icon={<Library size={26} />}
                  title="Одоогоор хувийн багц байхгүй"
                  description="Өөрийн сурах үгсээ багцлан хадгалаарай. Зөвхөн танд харагдана."
                  actionLabel="Үгийн карт үүсгэх"
                  actionTo="/my/flashcards/new"
                />
              ) : (
                <div className="dash-collection-list">
                  {data.collections.slice(0, 3).map((collection) => (
                    <Link
                      key={collection.id}
                      to={`/flashcards/${collection.id}`}
                      className={`dash-collection-row accent-${collection.accent}`}
                    >
                      <span className="dash-collection-icon">
                        {collection.category === 'Кана'
                          ? 'あ'
                          : collection.category === 'Канжи'
                            ? '漢'
                            : '言'}
                      </span>
                      <div className="dash-collection-main">
                        <div>
                          <strong>{collection.title}</strong>
                          <span className="muted small">
                            {collection.cardCount} карт · {collection.learnedCount ?? 0} мэддэг
                          </span>
                        </div>
                        <ProgressBar
                          value={collection.learnedCount ?? 0}
                          total={collection.cardCount}
                          tone="mint"
                        />
                      </div>
                      <ArrowRight size={17} />
                    </Link>
                  ))}
                </div>
              )}
            </section>

            <section className="dash-card">
              <div className="dash-card-head">
                <div>
                  <span className="section-eyebrow">Сургалт</span>
                  <h2>Суралцаж буй курсууд</h2>
                </div>
                <Link to="/courses" className="text-link">
                  Бүх курс <ArrowRight size={14} />
                </Link>
              </div>
              {activeCourses.length > 0 ? (
                <div className="dash-course-list">
                  {activeCourses.slice(0, 3).map((course) => (
                    <CourseProgressRow key={course.id} course={course} />
                  ))}
                </div>
              ) : (
                <div className="dash-course-empty">
                  <div>
                    <strong>Шинэ сургалт эхлэх үү?</strong>
                    <p>Түвшиндээ тохирсон хичээлээ сонгоод, явцаа хянаарай.</p>
                  </div>
                  <Link to="/courses" className="btn btn-outline btn-sm">
                    Сургалт сонгох <ArrowRight size={14} />
                  </Link>
                </div>
              )}
              {suggestedCourses.length > 0 && (
                <div className="suggested-course-chips">
                  {suggestedCourses.map((course) => (
                    <Link
                      key={course.id}
                      to={`/courses/${course.slug}`}
                      className={`suggested-chip accent-${course.accent}`}
                    >
                      <span>{course.level}</span> {course.title}
                    </Link>
                  ))}
                </div>
              )}
            </section>
          </div>

          <aside className="dash-aside">
            <section className="dash-card activity-card">
              <div className="dash-card-head">
                <div>
                  <span className="section-eyebrow">Сүүлийн үйлдэл</span>
                  <h2>Идэвх</h2>
                </div>
              </div>
              {data.activity.length === 0 ? (
                <div className="aside-empty">
                  <p>Одоогоор үйлдэл байхгүй. Эхний картаа сурч эхэл.</p>
                  <Link to="/flashcards" className="text-link">
                    Эхлэх <ArrowRight size={14} />
                  </Link>
                </div>
              ) : (
                <ul className="activity-list">
                  {data.activity.map((item) => {
                    const Icon = activityIcons[item.type] || Clock3;
                    return (
                      <li key={item.id}>
                        <span className={`activity-icon type-${item.type}`}>
                          <Icon size={16} />
                        </span>
                        <div>
                          <strong>{item.title}</strong>
                          {item.detail && <p>{item.detail}</p>}
                          <span className="activity-time">{relativeTime(item.createdAt)}</span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {data.recentCollections.length > 0 && (
              <section className="dash-card recent-card">
                <div className="dash-card-head">
                  <h2>Сурсан багцууд</h2>
                </div>
                <div className="recent-collections">
                  {data.recentCollections.map((collection) => (
                    <Link
                      key={collection.id}
                      to={`/study/${collection.id}`}
                      className={`recent-collection accent-${collection.accent}`}
                    >
                      <span className="recent-kana">
                        {collection.category === 'Кана'
                          ? 'あ'
                          : collection.category === 'Канжи'
                            ? '漢'
                            : collection.category === 'Хоол'
                              ? '食'
                              : '旅'}
                      </span>
                      <div>
                        <strong>{collection.title}</strong>
                        <span className="muted small">
                          {collection.learnedCount}/{collection.cardCount} мэддэг
                        </span>
                      </div>
                      <ArrowRight size={15} />
                    </Link>
                  ))}
                </div>
              </section>
            )}

            <section className="dash-card start-card">
              <span className="start-kana" aria-hidden="true">
                始
              </span>
              <h2>Өнөөдрийн нэг алхам</h2>
              <p>10 минут зарцуулж, шинэ 5 үг цээжил. Бага боловч тогтмол байх нь хамгийн чухал.</p>
              <Link to="/flashcards" className="btn btn-dark btn-sm">
                Үгийн карт руу <ArrowRight size={14} />
              </Link>
            </section>

            <section className="dash-card profile-mini">
              <span className="avatar avatar-lg">
                {(user?.name || 'K').slice(0, 1).toUpperCase()}
              </span>
              <div>
                <strong>{user?.name}</strong>
                <span className="muted small">Гишүүн болсон: {formatDate(user?.createdAt)}</span>
              </div>
              <Link to="/profile" className="icon-btn" aria-label="Профайл">
                <ArrowRight size={17} />
              </Link>
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
