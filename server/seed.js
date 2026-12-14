import { db, initDb, logActivity } from './db.js';
import { hashPassword } from './auth.js';
import { publicCollections, demoUser } from './content/collections.js';
import { courses } from './content/courses.js';
import { pathToFileURL } from 'node:url';

function insertCollection(collection, { ownerId = null, isPublic = 0 } = {}) {
  const info = db
    .prepare(
      `INSERT INTO collections (owner_id, title, description, category, difficulty, level, is_public, accent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      ownerId,
      collection.title,
      collection.description,
      collection.category,
      collection.difficulty,
      collection.level ?? null,
      isPublic,
      collection.accent
    );
  const collectionId = Number(info.lastInsertRowid);
  const insertCard = db.prepare(
    `INSERT INTO flashcards (collection_id, japanese, reading, romaji, mongolian, example_jp, example_mn, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  collection.cards.forEach((card, index) => {
    insertCard.run(
      collectionId,
      card.japanese,
      card.reading || card.japanese,
      card.romaji || '',
      card.mongolian,
      card.exampleJp || '',
      card.exampleMn || '',
      index
    );
  });
  return collectionId;
}

export function seedPublicContent() {
  const collectionCount = db.prepare('SELECT COUNT(*) AS n FROM collections WHERE is_public = 1').get().n;
  if (collectionCount === 0) {
    for (const collection of publicCollections) {
      insertCollection(collection, { ownerId: null, isPublic: 1 });
    }
  }

  const courseCount = db.prepare('SELECT COUNT(*) AS n FROM courses').get().n;
  if (courseCount === 0) {
    const insertCourse = db.prepare(
      `INSERT INTO courses (slug, title, japanese_title, level, description, objectives, accent, hours)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertLesson = db.prepare(
      `INSERT INTO lessons (course_id, position, title, japanese_title, summary, content, vocabulary, duration)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const course of courses) {
      const info = insertCourse.run(
        course.slug,
        course.title,
        course.japaneseTitle,
        course.level,
        course.description,
        JSON.stringify(course.objectives),
        course.accent,
        course.hours
      );
      const courseId = Number(info.lastInsertRowid);
      course.lessons.forEach((lesson, index) => {
        insertLesson.run(
          courseId,
          index + 1,
          lesson.title,
          lesson.japaneseTitle,
          lesson.summary,
          JSON.stringify(lesson.content),
          JSON.stringify(lesson.vocabulary),
          lesson.duration
        );
      });
    }
  }
}

function seedDemoUser() {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(demoUser.email);
  if (existing) return;

  const info = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(demoUser.name, demoUser.email, hashPassword(demoUser.password));
  const userId = Number(info.lastInsertRowid);

  const personalId = insertCollection(demoUser.personalCollection, {
    ownerId: userId,
    isPublic: 0,
  });

  const daily = db
    .prepare("SELECT id FROM collections WHERE title = 'Өдөр тутмын 50 үг' AND is_public = 1")
    .get();
  const hiragana = db
    .prepare("SELECT id FROM collections WHERE title = 'Хирагана цагаан толгой' AND is_public = 1")
    .get();

  const progress = db.prepare(
    `INSERT OR IGNORE INTO card_progress (user_id, card_id, status, updated_at) VALUES (?, ?, ?, datetime('now', ?))`
  );

  if (daily) {
    const cards = db
      .prepare('SELECT id FROM flashcards WHERE collection_id = ? ORDER BY position LIMIT 12')
      .all(daily.id);
    cards.slice(0, 7).forEach((card, index) => {
      progress.run(userId, card.id, 'learned', `-${index} days`);
    });
    cards.slice(7, 10).forEach((card, index) => {
      progress.run(userId, card.id, 'difficult', `-${index + 2} days`);
    });
  }
  if (hiragana) {
    const cards = db
      .prepare('SELECT id FROM flashcards WHERE collection_id = ? ORDER BY position LIMIT 6')
      .all(hiragana.id);
    cards.forEach((card, index) => {
      progress.run(userId, card.id, 'learned', `-${index} days`);
    });
  }

  const lessonRows = db
    .prepare(
      `SELECT l.id, l.title, l.course_id FROM lessons l
       JOIN courses c ON c.id = l.course_id
       WHERE c.slug IN ('n5-first-steps', 'n4-daily-communication')
       ORDER BY c.id, l.position LIMIT 3`
    )
    .all();
  const lessonProgress = db.prepare(
    `INSERT OR IGNORE INTO lesson_progress (user_id, lesson_id, completed_at) VALUES (?, ?, datetime('now', ?))`
  );
  lessonRows.forEach((lesson, index) => {
    lessonProgress.run(userId, lesson.id, `-${index + 1} days`);
  });

  logActivity(userId, 'collection_created', 'Шинэ үгийн багц үүсгэсэн', demoUser.personalCollection.title);
  logActivity(userId, 'lesson_completed', 'Хичээл дуусгасан', lessonRows[0]?.title || 'Хирагана');
  logActivity(userId, 'cards_learned', 'Үгийн карт сурсан', '7 картыг «мэддэг» гэж тэмдэглэсэн');
  logActivity(userId, 'lesson_completed', 'Хичээл дуусгасан', lessonRows[1]?.title || 'Катакана');

  // Spread activities across recent days so the streak and dashboard look alive.
  const spread = [
    { type: 'cards_learned', title: 'Үгийн карт сурсан', detail: 'Хирагана цагаан толгой · 6 карт', offset: '-1 day' },
    { type: 'cards_learned', title: 'Үгийн карт давтсан', detail: 'Аяллын япон хэл · 4 карт', offset: '-2 days' },
    { type: 'course_started', title: 'Шинэ курс эхэлсэн', detail: 'Өдөр тутмын харилцаа', offset: '-3 days' },
  ];
  const insertActivity = db.prepare(
    `INSERT INTO activity (user_id, type, title, detail, created_at) VALUES (?, ?, ?, ?, datetime('now', ?))`
  );
  spread.forEach((item) => {
    insertActivity.run(userId, item.type, item.title, item.detail, item.offset);
  });

  db.prepare(`UPDATE users SET created_at = datetime('now', '-24 days') WHERE id = ?`).run(userId);
  return { userId, personalId };
}

export function seedAll() {
  initDb();
  seedPublicContent();
  seedDemoUser();
}

// Allow `npm run seed` to run this file directly.
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  seedAll();
  const counts = {
    users: db.prepare('SELECT COUNT(*) AS n FROM users').get().n,
    collections: db.prepare('SELECT COUNT(*) AS n FROM collections').get().n,
    cards: db.prepare('SELECT COUNT(*) AS n FROM flashcards').get().n,
    courses: db.prepare('SELECT COUNT(*) AS n FROM courses').get().n,
    lessons: db.prepare('SELECT COUNT(*) AS n FROM lessons').get().n,
  };
  console.log('Seed completed:', counts);
}
