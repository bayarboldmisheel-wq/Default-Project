import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Lightbulb,
  LockKeyhole,
  Volume2,
  X,
} from 'lucide-react';
import { get, post } from '../lib/api';
import type { CourseDetail, LessonDetail } from '../lib/types';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageLoader } from '../components/Loader';
import { EmptyState } from '../components/EmptyState';
import { ProgressBar } from '../components/Progress';
import { AuthPromptModal } from '../components/AuthPromptModal';
import { percent, speakJapanese } from '../lib/labels';

export function LessonPage() {
  const { slug, lessonId } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const [data, setData] = useState<LessonDetail | null>(null);
  const [courseData, setCourseData] = useState<CourseDetail | null>(null);
  const [completed, setCompleted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError('');
    Promise.all([
      get<LessonDetail>(`/courses/${slug}/lessons/${lessonId}`, controller.signal),
      get<CourseDetail>(`/courses/${slug}`, controller.signal),
    ])
      .then(([lessonData, course]) => {
        setData(lessonData);
        setCompleted(lessonData.completed);
        setCourseData(course);
      })
      .catch((err) => {
        if ((err as Error).name !== 'AbortError') {
          setError('Хичээлийг ачаалж чадсангүй эсвэл олдсонгүй.');
        }
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [slug, lessonId]);

  const toggleComplete = async () => {
    if (!user) {
      setPromptOpen(true);
      return;
    }
    if (!data) return;
    setBusy(true);
    const next = !completed;
    try {
      await post(`/lessons/${data.lesson.id}/complete`, { completed: next });
      setCompleted(next);
      setCourseData((current) => {
        if (!current) return current;
        const lessons = current.lessons.map((lesson) =>
          lesson.id === data.lesson.id ? { ...lesson, completed: next } : lesson
        );
        return {
          ...current,
          lessons,
          course: {
            ...current.course,
            completedCount: lessons.filter((lesson) => lesson.completed).length,
          },
        };
      });
      toast.success(
        next ? 'Хичээл дууссан гэж тэмдэглэгдлээ. Сайн байна!' : 'Хичээлийн төлөв буцаагдлаа.'
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Хадгалж чадсангүй.');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <PageLoader label="Хичээлийг ачаалж байна…" />;

  if (error || !data) {
    return (
      <div className="page-section container">
        <EmptyState
          icon={<BookOpen size={26} />}
          title="Хичээл олдсонгүй"
          description={error}
          actionLabel="Сургалтууд руу буцах"
          actionTo="/courses"
        />
      </div>
    );
  }

  const { course, lesson, previous, next, lessonNumber, totalLessons } = data;
  const completedCount = courseData
    ? courseData.lessons.filter((item) => item.completed).length
    : course.completedCount;

  return (
    <div className="page-section">
      <div className="container">
        <nav className="breadcrumb" aria-label="Зам">
          <Link to="/courses">Сургалтууд</Link>
          <ChevronRight size={14} />
          <Link to={`/courses/${course.slug}`}>{course.title}</Link>
          <ChevronRight size={14} />
          <span>Хичээл {lessonNumber}</span>
        </nav>

        <header className={`lesson-header accent-${course.accent}`}>
          <div>
            <div className="lesson-header-top">
              <span className="pill pill-soft">JLPT {course.level}</span>
              <span className="pill pill-soft">
                <Clock3 size={13} /> {lesson.duration} минут
              </span>
              <span className="pill pill-soft">
                Хичээл {lessonNumber} / {totalLessons}
              </span>
              {completed && (
                <span className="status-pill learned">
                  <Check size={12} /> Дууссан
                </span>
              )}
            </div>
            {lesson.japaneseTitle && <span className="lesson-header-jp">{lesson.japaneseTitle}</span>}
            <h1>{lesson.title}</h1>
            <p className="lesson-header-summary">{lesson.summary}</p>
          </div>
          <div className="lesson-header-actions">
            <button
              className={`btn ${completed ? 'btn-outline' : 'btn-dark'} btn-lg`}
              onClick={toggleComplete}
              disabled={busy}
            >
              {!user && <LockKeyhole size={16} />}
              {completed ? (
                <>
                  <X size={17} /> Дууссан төлөвийг буцаах
                </>
              ) : (
                <>
                  <CheckCircle2 size={17} /> Хичээлээ дуусгах
                </>
              )}
            </button>
            {!user && (
              <span className="lesson-login-note">
                <Link to="/login">Нэвтэрч</Link> явцаа хадгалаарай
              </span>
            )}
          </div>
        </header>

        <div className="lesson-layout">
          <article className="lesson-article">
            {lesson.content?.map((section, index) => (
              <section key={section.title} className="lesson-section">
                <div className="lesson-section-head">
                  <span className="lesson-section-num">{String(index + 1).padStart(2, '0')}</span>
                  <h2>{section.title}</h2>
                </div>
                <p className="lesson-body">{section.body}</p>
                {section.examples && section.examples.length > 0 && (
                  <div className="lesson-examples">
                    {section.examples.map((example, exampleIndex) => (
                      <div key={`${example.jp}-${exampleIndex}`} className="lesson-example">
                        <button
                          className="speak-inline"
                          onClick={() => speakJapanese(example.jp)}
                          aria-label="Жишээ өгүүлбэрийг сонсох"
                        >
                          <Volume2 size={14} />
                        </button>
                        <div>
                          <p className="example-jp">{example.jp}</p>
                          <p className="example-mn">{example.mn}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {section.tip && (
                  <div className="lesson-tip">
                    <Lightbulb size={18} />
                    <p>{section.tip}</p>
                  </div>
                )}
              </section>
            ))}

            {lesson.vocabulary.length > 0 && (
              <section className="lesson-section lesson-vocab">
                <div className="lesson-section-head">
                  <span className="lesson-section-num">語</span>
                  <h2>Шинэ үгс</h2>
                </div>
                <div className="vocab-table">
                  <div className="vocab-row vocab-head">
                    <span>Япон</span>
                    <span>Уншилт</span>
                    <span>Монгол утга</span>
                    <span />
                  </div>
                  {lesson.vocabulary.map((item) => (
                    <div key={item.jp} className="vocab-row">
                      <span className="vocab-jp">{item.jp}</span>
                      <span className="vocab-reading">{item.reading}</span>
                      <span>{item.mn}</span>
                      <button
                        className="icon-btn small"
                        onClick={() => speakJapanese(item.jp)}
                        aria-label={`${item.jp} дуудлага`}
                      >
                        <Volume2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="lesson-footer-nav">
              {previous ? (
                <Link
                  to={`/courses/${course.slug}/lessons/${previous.id}`}
                  className="lesson-nav-card prev"
                >
                  <span>
                    <ArrowLeft size={15} /> Өмнөх
                  </span>
                  <strong>{previous.title}</strong>
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link
                  to={`/courses/${course.slug}/lessons/${next.id}`}
                  className="lesson-nav-card next"
                >
                  <span>
                    Дараах <ArrowRight size={15} />
                  </span>
                  <strong>{next.title}</strong>
                </Link>
              ) : (
                <Link to={`/courses/${course.slug}`} className="lesson-nav-card next">
                  <span>
                    Курс дууслаа <ArrowRight size={15} />
                  </span>
                  <strong>Сургалт руу буцах</strong>
                </Link>
              )}
            </div>
          </article>

          <aside className="lesson-aside">
            <div className="aside-card course-toc">
              <div className="toc-head">
                <div>
                  <span className="section-eyebrow">Курсын агуулга</span>
                  <h3>{course.title}</h3>
                </div>
                <span className="toc-count">
                  {completedCount}/{totalLessons}
                </span>
              </div>
              <ProgressBar value={completedCount} total={totalLessons} tone="mint" />
              <p className="toc-pct">{percent(completedCount, totalLessons)}% дууссан</p>
              <div className="toc-list">
                {courseData?.lessons.map((item) => (
                  <Link
                    key={item.id}
                    to={`/courses/${course.slug}/lessons/${item.id}`}
                    className={`toc-lesson${item.id === lesson.id ? ' active' : ''}${
                      item.completed ? ' done' : ''
                    }`}
                  >
                    <span className="toc-status">
                      {item.completed ? <Check size={13} /> : String(item.position).padStart(2, '0')}
                    </span>
                    <span>{item.title}</span>
                  </Link>
                ))}
              </div>
              <Link to={`/courses/${course.slug}`} className="text-link toc-back">
                <ArrowLeft size={14} /> Сургалтын хуудас
              </Link>
            </div>
          </aside>
        </div>

        <Link to={`/courses/${course.slug}`} className="back-link">
          <ArrowLeft size={16} /> {course.title} руу буцах
        </Link>
      </div>

      <AuthPromptModal
        open={promptOpen}
        onClose={() => setPromptOpen(false)}
        title="Явцаа хадгалах уу?"
        message="Хичээлийг дууссан гэж тэмдэглэж, явцаа хадгалахын тулд нэвтрэх эсвэл бүртгүүлэх шаардлагатай."
      />
    </div>
  );
}
