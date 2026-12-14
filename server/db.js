import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = path.resolve(__dirname, '..', 'data');
export const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, 'kotoba.db');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

const schema = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  expires_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS password_resets (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  used INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS collections (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Бусад',
  difficulty TEXT NOT NULL DEFAULT 'beginner',
  level TEXT,
  is_public INTEGER NOT NULL DEFAULT 0,
  accent TEXT NOT NULL DEFAULT 'yellow',
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS flashcards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  collection_id INTEGER NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
  japanese TEXT NOT NULL,
  reading TEXT NOT NULL DEFAULT '',
  romaji TEXT NOT NULL DEFAULT '',
  mongolian TEXT NOT NULL,
  example_jp TEXT NOT NULL DEFAULT '',
  example_mn TEXT NOT NULL DEFAULT '',
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS courses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  japanese_title TEXT NOT NULL DEFAULT '',
  level TEXT NOT NULL,
  description TEXT NOT NULL,
  objectives TEXT NOT NULL DEFAULT '[]',
  accent TEXT NOT NULL DEFAULT 'yellow',
  hours INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS lessons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  position INTEGER NOT NULL,
  title TEXT NOT NULL,
  japanese_title TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL DEFAULT '[]',
  vocabulary TEXT NOT NULL DEFAULT '[]',
  duration INTEGER NOT NULL DEFAULT 15
);

CREATE TABLE IF NOT EXISTS card_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  card_id INTEGER NOT NULL REFERENCES flashcards(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('learning','learned','difficult')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, card_id)
);

CREATE TABLE IF NOT EXISTS lesson_progress (
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  lesson_id INTEGER NOT NULL REFERENCES lessons(id) ON DELETE CASCADE,
  completed_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (user_id, lesson_id)
);

CREATE TABLE IF NOT EXISTS activity (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_flashcards_collection ON flashcards(collection_id, position);
CREATE INDEX IF NOT EXISTS idx_collections_public ON collections(is_public, owner_id);
CREATE INDEX IF NOT EXISTS idx_lessons_course ON lessons(course_id, position);
CREATE INDEX IF NOT EXISTS idx_activity_user ON activity(user_id, created_at);
CREATE INDEX IF NOT EXISTS idx_card_progress_user ON card_progress(user_id, updated_at);
`;

export function initDb() {
  db.exec(schema);
}

export function logActivity(userId, type, title, detail = '') {
  if (!userId) return;
  db.prepare(
    'INSERT INTO activity (user_id, type, title, detail) VALUES (?, ?, ?, ?)'
  ).run(userId, type, title, detail);
}

/** Map database rows to API-friendly objects. */
export const accents = ['yellow', 'pink', 'mint', 'peri', 'lav', 'coral'];
export const difficulties = ['beginner', 'intermediate', 'advanced'];
export const levels = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function toCollection(row) {
  if (!row) return null;
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    difficulty: row.difficulty,
    level: row.level,
    isPublic: !!row.is_public,
    accent: row.accent,
    ownerId: row.owner_id,
    ownerName: row.owner_name ?? null,
    cardCount: Number(row.card_count ?? 0),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function toCard(row) {
  if (!row) return null;
  return {
    id: row.id,
    collectionId: row.collection_id,
    japanese: row.japanese,
    reading: row.reading,
    romaji: row.romaji,
    mongolian: row.mongolian,
    exampleJp: row.example_jp,
    exampleMn: row.example_mn,
    position: row.position,
  };
}

export function toCourse(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    japaneseTitle: row.japanese_title,
    level: row.level,
    description: row.description,
    objectives: JSON.parse(row.objectives || '[]'),
    accent: row.accent,
    hours: row.hours,
    lessonCount: Number(row.lesson_count ?? 0),
    completedCount: Number(row.completed_count ?? 0),
  };
}

export function toLesson(row) {
  return {
    id: row.id,
    courseId: row.course_id,
    position: row.position,
    title: row.title,
    japaneseTitle: row.japanese_title,
    summary: row.summary,
    duration: row.duration,
    vocabulary: JSON.parse(row.vocabulary || '[]'),
    ...(row.content !== undefined ? { content: JSON.parse(row.content || '[]') } : {}),
  };
}
