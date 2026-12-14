import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronRight,
  Clock3,
  GraduationCap,
  LockKeyhole,
  Play,
  Sparkles,
  Target,
} from 'lucide-react';
import { get } from '../lib/api';
import type { CourseDetail } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { PageLoader } from '../components/Loader';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/Progress';
import { percent } from '../lib/labels';

export function CourseDetailPage() {
  const { slug } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState<CourseDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    get<CourseDetail>(`/courses/${slug}`, controller.signal)
      .then(setData)
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError(
            (err as { status?: number }).status === 404
              ? 'Сургалт олдсонгүй.'
              : 'Сургалтыг ачаалж чадсангүй. Дахин оролдоно уу.'
          );
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [slug]);

  if (loading) return <PageLoader label="Сургалтыг ачаалж байна…" />;

  if (error || !data) {
    return (
      <div className="page-section container">
        <EmptyState
          icon={<BookOpen size={26} />}
          title="Сургалт олдсонгүй"
          description={error}
          actionLabel="Сургалтууд руу буцах"
          actionTo="/courses"
        />
      </div>
    );
  }

  const { course, lessons, nextLessonId } = data;
  const completed = lessons.filter((lesson) => lesson.completed).length;
  const pct = percent(completed, lessons.length);
  const nextLesson = lessons.find((lesson) => lesson.id === nextLessonId) ?? lessons[0];

  return (
    <div className="page-section">
      <div className="container">
        <nav className="breadcrumb" aria-label="Зам">
          <Link to="/courses">Сургалтууд</Link>
          <ChevronRight size={14} />
          <span>{course.title}</span>
        </nav>

        <section className={`course-hero accent-${course.accent}`}>
          <div className="course-hero-main">
            <div className="course-hero-top">
              <span className="level-badge">JLPT {course.level}</span>
              <span className="pill pill-soft">{lessons.length} хичээл</span>
              <span className="pill pill-soft">{course.hours} цаг</span>
            </div>
            <span className="course-hero-jp">{course.japaneseTitle}</span>
            <h1>{course.title}</h1>
            <p className="course-hero-desc">{course.description}</p>
            <div className="course-hero-actions">
              {nextLesson ? (
                <Link
                  to={`/courses/${course.slug}/lessons/${nextLesson.id}`}
                  className="btn btn-dark btn-lg"
                >
                  <Play size={17} fill="currentColor" />
                  {completed > 0 ? 'Үргэлжлүүлэх' : 'Эхлэх'}
                </Link>
              ) : (
                <button className="btn btn-dark btn-lg" disabled>
                  Хичээл удахгүй
                </button>
              )}
              <span className="course-hero-note">
                {user ? (
                  <>
                    <Check size={15} /> Явц автоматаар хадгалагдана
                  </>
                ) : (
                  <>
                    <LockKeyhole size={15} /> Бүх хичээлийг зочноор үзэх боломжтой
                  </>
                )}
              </span>
            </div>
            <Sparkles className="course-hero-sparkle" size={26} aria-hidden="true" />
          </div>

          <aside className="course-hero-side">
            <div className="course-progress-card">
              <div className="course-progress-head">
                <span>Таны явц</span>
                <strong>{pct}%</strong>
              </div>
              <ProgressBar
                value={completed}
                total={lessons.length}
                tone="ink"
                showLabel={false}
              />
              <div className="course-progress-counts">
                <span>
                  <strong>{completed}</strong> дууссан
                </span>
                <span>
                  <strong>{lessons.length - completed}</strong> үлдсэн
                </span>
              </div>
              {!user && (
                <p className="course-progress-guest">
                  Явцаа хадгалахын тулд <Link to="/login">нэвтэрнэ үү</Link>.
                </p>
              )}
            </div>
            <div className="course-side-meta">
              <span>
                <GraduationCap size={16} /> {course.level} түвшин
              </span>
              <span>
                <Clock3 size={16} /> Нийт {course.hours} цаг
              </span>
            </div>
          </aside>
        </section>

        <div className="course-layout">
          <main>
            <div className="section-head">
              <div>
                <span className="section-eyebrow">Хөтөлбөр</span>
                <h2>Хичээлүүд</h2>
              </div>
              <span className="muted small">{lessons.length} хичээл</span>
            </div>

            <div className="lesson-list">
              {lessons.map((lesson, index) => (
                <Link
                  key={lesson.id}
                  to={`/courses/${course.slug}/lessons/${lesson.id}`}
                  className={`lesson-row${lesson.completed ? ' completed' : ''}`}
                >
                  <span className="lesson-number">
                    {lesson.completed ? <Check size={18} /> : String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="lesson-main">
                    {lesson.japaneseTitle && (
                      <span className="lesson-jp">{lesson.japaneseTitle}</span>
                    )}
                    <h3>{lesson.title}</h3>
                    <p>{lesson.summary}</p>
                  </div>
                  <div className="lesson-meta">
                    <span className="lesson-duration">
                      <Clock3 size={14} /> {lesson.duration} мин
                    </span>
                    {lesson.completed ? (
                      <span className="status-pill learned">Дууссан</span>
                    ) : (
                      <span className="lesson-open">
                        Үзэх <ArrowRight size={15} />
                      </span>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </main>

          <aside className="course-aside">
            <div className="aside-card objectives-card">
              <span className="section-eyebrow">
                <Target size={14} /> Зорилго
              </span>
              <h3>Энэ курсаар та</h3>
              <ul className="check-list">
                {course.objectives.map((objective) => (
                  <li key={objective}>
                    <span className="check-icon">
                      <Check size={13} />
                    </span>
                    {objective}
                  </li>
                ))}
              </ul>
            </div>
            <div className="aside-card aside-cta">
              <span className="aside-kana" aria-hidden="true">
                学
              </span>
              <h3>Өдөрт 15 минут</h3>
              <p>Хичээл бүрийг тайван, тогтмол үзэж, төгсгөлд нь үгсээ давтаарай.</p>
              {nextLesson && (
                <Link
                  to={`/courses/${course.slug}/lessons/${nextLesson.id}`}
                  className="btn btn-outline btn-sm"
                >
                  Дараагийн хичээл <ArrowRight size={14} />
                </Link>
              )}
            </div>
          </aside>
        </div>

        <Link to="/courses" className="back-link">
          <ArrowLeft size={16} /> Бүх сургалт руу буцах
        </Link>
      </div>
    </div>
  );
}
