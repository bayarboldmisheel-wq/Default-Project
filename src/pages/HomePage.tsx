import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  Flame,
  Layers,
  LockKeyhole,
  PencilRuler,
  Sparkles,
  MoveRight,
  Target,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { get } from '../lib/api';
import type { Collection, Course } from '../lib/types';
import { CollectionCard } from '../components/CollectionCard';
import { CourseCard } from '../components/CourseCard';
import { CardSkeletonGrid } from '../components/Skeletons';
import { difficultyLabels } from '../lib/labels';

const categories = [
  { name: 'Кана', kana: 'あ', note: 'Хирагана, катакана', accent: 'pink' },
  { name: 'Канжи', kana: '漢', note: 'Утга ба уншилт', accent: 'peri' },
  { name: 'Өдөр тутмын', kana: '話', note: 'Өдөр бүрийн хэллэг', accent: 'yellow' },
  { name: 'Аялал', kana: '旅', note: 'Японд аялахад', accent: 'mint' },
  { name: 'Хоол', kana: '食', note: 'Ресторан, соёл', accent: 'coral' },
  { name: 'Дүрэм', kana: '文', note: 'Өгүүлбэрийн бүтэц', accent: 'lav' },
];

const steps = [
  {
    icon: MoveRight,
    number: '01',
    title: 'Слайд, эргүүл, цээжил',
    text: 'Картыг эргүүлээд утга, уншилт, жишээ өгүүлбэрийг хар. Утсаар бол хуруугаараа гүйлгэ.',
    accent: 'yellow',
  },
  {
    icon: Target,
    number: '02',
    title: 'Мэдлэгээ шалга',
    text: '«Мэдэж байна» эсвэл «Хэцүү» гэж тэмдэглэ. Явцаа хараад, хэцүү үгсээ дахин давт.',
    accent: 'mint',
  },
  {
    icon: PencilRuler,
    number: '03',
    title: 'Өөрийн карт бүтээ',
    text: 'Сонирхолтой үгсээ өөрийн багцад хийж, зөвхөн өөртөө хадгал. Хүссэн үедээ засаж, нэм.',
    accent: 'pink',
  },
];

export function HomePage() {
  const { user } = useAuth();
  const [courses, setCourses] = useState<Course[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const [courseData, collectionData] = await Promise.all([
          get<{ courses: Course[] }>('/courses', controller.signal),
          get<{ collections: Collection[] }>('/collections', controller.signal),
        ]);
        setCourses(courseData.courses);
        setCollections(collectionData.collections);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setError('Мэдээллийг ачаалж чадсангүй. Хуудсыг дахин ачаална уу.');
        }
      } finally {
        setLoading(false);
      }
    })();
    return () => controller.abort();
  }, []);

  const totalCards = collections.reduce((sum, collection) => sum + collection.cardCount, 0);
  const featuredCourses = courses.slice(0, 3);
  const featuredCollections = collections.slice(0, 3);

  return (
    <div className="home">
      <section className="hero">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow">
              <Sparkles size={15} /> Монгол хэлээр япон хэл
            </span>
            <h1>
              Японыг <span className="highlight">үг бүрээр</span> нь эзэмш.
            </h1>
            <p className="hero-lead">
              Үгийн карт, бүтэцтэй JLPT сургалт, өөрийн картын багц — бүгд нэг дор.
              Өдөрт 10 минут зарцуулаад, япон хэлийг өөрийн хэмнэлээр суралц.
            </p>
            <div className="hero-actions">
              <Link to={user ? '/dashboard' : '/register'} className="btn btn-dark btn-lg">
                {user ? 'Хяналтын самбар' : 'Үнэгүй эхлэх'} <ArrowRight size={18} />
              </Link>
              <Link to="/courses" className="btn btn-outline btn-lg">
                <BookOpen size={18} /> Сургалтууд үзэх
              </Link>
            </div>
            <div className="hero-trust">
              <div className="avatar-stack" aria-hidden="true">
                <span className="avatar avatar-yellow">あ</span>
                <span className="avatar avatar-pink">ア</span>
                <span className="avatar avatar-mint">漢</span>
                <span className="avatar avatar-peri">Б</span>
              </div>
              <div>
                <strong>2,400+ суралцагч</strong>
                <span>Монгол хэлээр япон хэл сурч байна</span>
              </div>
            </div>
          </div>

          <div className="hero-visual" aria-label="Флэш картын жишээ">
            <div className="hero-back-card back-one accent-mint" aria-hidden="true">
              <span className="back-jp">ありがとう</span>
              <span className="back-romaji">arigatou</span>
            </div>
            <div className="hero-back-card back-two accent-yellow" aria-hidden="true">
              <span className="back-jp">旅</span>
              <span className="back-romaji">tabi · аялал</span>
            </div>
            <div className="hero-flashcard accent-pink">
              <div className="hero-flashcard-top">
                <span className="tag tag-outline">Өдөр тутмын</span>
                <span className="level-pill">N5</span>
              </div>
              <div className="hero-flashcard-center">
                <span className="hero-jp">こんにちは</span>
                <span className="hero-reading">こんにちは</span>
                <span className="hero-romaji">konnichiwa</span>
                <span className="hero-card-line" />
                <span className="hero-mn">Сайн байна уу?</span>
              </div>
              <div className="hero-flashcard-bottom">
                <span className="mini-dots">
                  <i />
                  <i className="active" />
                  <i />
                </span>
                <span>1 / 16</span>
              </div>
              <span className="hero-sticker sticker-a" aria-hidden="true">
                あ
              </span>
              <span className="hero-sticker sticker-kanji" aria-hidden="true">
                漢
              </span>
            </div>

            <div className="floating-stat">
              <span className="floating-icon flame">
                <Flame size={20} />
              </span>
              <div>
                <strong>{user ? '7 өдөр' : '10 мин/өдөр'}</strong>
                <small>{user ? 'дараалсан суралцалт' : 'хангалттай хугацаа'}</small>
              </div>
            </div>
            <div className="floating-note">
              <Volume2 size={17} />
              <span>Дуудлага сонсож цээжил</span>
            </div>
          </div>
        </div>
      </section>

      <section className="trust-strip">
        <div className="container trust-grid">
          <div className="trust-item">
            <span className="trust-value">{loading ? '—' : `${totalCards}`}</span>
            <span className="trust-label">бэлэн үгийн карт</span>
          </div>
          <div className="trust-item">
            <span className="trust-value">{loading ? '—' : courses.length}</span>
            <span className="trust-label">бүтэцтэй сургалт</span>
          </div>
          <div className="trust-item">
            <span className="trust-value">N5–N1</span>
            <span className="trust-label">JLPT бүх түвшин</span>
          </div>
          <div className="trust-item">
            <span className="trust-value">100%</span>
            <span className="trust-label">Монгол хэлээр</span>
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <span className="section-eyebrow">Ангилал</span>
            <h2>Юу суралцахаа сонго</h2>
          </div>
          <Link to="/flashcards" className="text-link">
            Бүх картууд <ArrowRight size={16} />
          </Link>
        </div>
        <div className="category-grid">
          {categories.map((category) => (
            <Link
              key={category.name}
              to={`/flashcards?category=${encodeURIComponent(category.name)}`}
              className={`category-card accent-${category.accent}`}
            >
              <span className="category-kana">{category.kana}</span>
              <span className="category-info">
                <strong>{category.name}</strong>
                <small>{category.note}</small>
              </span>
              <ArrowRight size={18} className="category-arrow" />
            </Link>
          ))}
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <span className="section-eyebrow">JLPT</span>
            <h2>Онцлох сургалтууд</h2>
            <p className="section-sub">Түвшин бүрт зориулсан хичээл, тайлбар, дадлага.</p>
          </div>
          <Link to="/courses" className="text-link">
            Бүх сургалт <ArrowRight size={16} />
          </Link>
        </div>
        {error ? (
          <div className="inline-error">{error}</div>
        ) : loading ? (
          <CardSkeletonGrid count={3} />
        ) : (
          <div className="card-grid">
            {featuredCourses.map((course) => (
              <CourseCard key={course.id} course={course} />
            ))}
          </div>
        )}
      </section>

      <section className="section container">
        <div className="steps-panel">
          <div className="steps-head">
            <div>
              <span className="section-eyebrow">Хэрхэн ажилладаг вэ</span>
              <h2>Гурван алхамд суралц</h2>
            </div>
            <span className="steps-jp" aria-hidden="true">
              習うより慣れろ
            </span>
          </div>
          <div className="steps-grid">
            {steps.map((step) => {
              const Icon = step.icon;
              return (
                <article key={step.number} className={`step-card accent-${step.accent}`}>
                  <div className="step-top">
                    <span className="step-icon">
                      <Icon size={23} />
                    </span>
                    <span className="step-number">{step.number}</span>
                  </div>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className="section container">
        <div className="section-head">
          <div>
            <span className="section-eyebrow">Алдартай</span>
            <h2>Эндээс эхэл</h2>
            <p className="section-sub">Бусад суралцагчдын хамгийн их нээдэг үгийн багцууд.</p>
          </div>
          <Link to="/flashcards" className="text-link">
            Бүгдийг харах <ArrowRight size={16} />
          </Link>
        </div>
        {loading ? (
          <CardSkeletonGrid count={3} />
        ) : (
          <div className="card-grid">
            {featuredCollections.map((collection) => (
              <CollectionCard key={collection.id} collection={collection} />
            ))}
          </div>
        )}
      </section>

      <section className="section container">
        <div className="cta-banner">
          <div className="cta-pattern" aria-hidden="true" />
          <div className="cta-copy">
            <span className="cta-jp">今日から始めよう</span>
            <h2>Өнөөдрөөс япон хэлээр ярьж эхэл.</h2>
            <p>
              Эхний 16 үгээ цээжлэхэд ердөө 10 минут хангалттай. Бүртгүүлээд явцаа
              хадгалаарай.
            </p>
            <div className="cta-actions">
              <Link to={user ? '/dashboard' : '/register'} className="btn btn-primary btn-lg">
                {user ? 'Суралцаагаа үргэлжлүүлэх' : 'Үнэгүй бүртгүүлэх'}{' '}
                <ArrowRight size={18} />
              </Link>
              <Link to="/flashcards" className="btn btn-light btn-lg">
                <Layers size={18} /> Үгийн карт үзэх
              </Link>
            </div>
            {!user && (
              <p className="cta-note">
                <LockKeyhole size={14} /> Зочноор үзэх боломжтой. Хувийн карт үүсгэхэд
                бүртгэл шаардлагатай.
              </p>
            )}
          </div>
          <div className="cta-visual" aria-hidden="true">
            <div className="cta-card">
              <span className="cta-card-tag">N5 · Үг</span>
              <span className="cta-card-jp">はじめまして</span>
              <span className="cta-card-mn">Танилцсандаа баяртай</span>
            </div>
            <span className="cta-sticker">始</span>
          </div>
        </div>
      </section>

      <section className="container home-note">
        <span>
          {featuredCollections[0] && (
            <>
              <strong>{difficultyLabels[featuredCollections[0].difficulty]}</strong> түвшний
              багцуудаас эхэлж болно. Бүх нийтийн карт нэвтрэхгүйгээр үзэх боломжтой.
            </>
          )}
        </span>
      </section>
    </div>
  );
}
