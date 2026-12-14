import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  toCollection,
  toCard,
  toCourse,
  toLesson,
  logActivity,
  difficulties,
  levels,
  accents,
} from './db.js';
import {
  hashPassword,
  verifyPassword,
  createSession,
  destroySession,
  sessionCookie,
  clearCookie,
  requireAuth,
  createResetToken,
  consumeResetToken,
  markResetUsed,
  sha256Hex,
  SESSION_COOKIE,
} from './auth.js';
import { loadUser } from './auth.js';
import { seedAll } from './seed.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = Number(process.env.PORT || 3000);

seedAll();

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});

app.use(loadUser);

/* ---------------------------------------------------------------- helpers */

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const text = (value, max = 500) =>
  typeof value === 'string' ? value.trim().slice(0, max) : '';
const fail = (res, status, error, extra = {}) =>
  res.status(status).json({ error, ...extra });

const authAttempts = new Map();
function authLimiter(req, res, next) {
  const key = `${req.ip}:${req.path}`;
  const now = Date.now();
  const entry = authAttempts.get(key) || { count: 0, start: now };
  if (now - entry.start > 15 * 60 * 1000) {
    entry.count = 0;
    entry.start = now;
  }
  entry.count += 1;
  authAttempts.set(key, entry);
  if (entry.count > 40) {
    return fail(res, 429, 'Хэт олон оролдлого хийлээ. 15 минутын дараа дахин оролдоно уу.');
  }
  next();
}

function getCollectionForUser(id, userId) {
  const row = db
    .prepare(
      `SELECT c.*, u.name AS owner_name,
        (SELECT COUNT(*) FROM flashcards f WHERE f.collection_id = c.id) AS card_count
       FROM collections c LEFT JOIN users u ON u.id = c.owner_id
       WHERE c.id = ?`
    )
    .get(Number(id));
  if (!row) return null;
  const canView = row.is_public === 1 || (userId && row.owner_id === userId);
  if (!canView) return null;
  return row;
}

function collectionPayload(row, userId, includeCards = true) {
  const collection = toCollection(row);
  const collectionId = collection.id;
  let cards = [];
  if (includeCards) {
    cards = db
      .prepare('SELECT * FROM flashcards WHERE collection_id = ? ORDER BY position, id')
      .all(collectionId)
      .map(toCard);
  }
  const progress = {};
  if (userId) {
    db.prepare(
      `SELECT cp.card_id, cp.status FROM card_progress cp
       JOIN flashcards f ON f.id = cp.card_id
       WHERE f.collection_id = ? AND cp.user_id = ?`
    )
      .all(collectionId, userId)
      .forEach((row) => {
        progress[row.card_id] = row.status;
      });
  }
  return {
    collection,
    cards,
    progress,
    canEdit: !!(userId && collection.ownerId === userId),
  };
}

function validateCardInput(body) {
  const japanese = text(body.japanese, 120);
  const reading = text(body.reading, 120);
  const romaji = text(body.romaji, 120);
  const mongolian = text(body.mongolian, 300);
  const exampleJp = text(body.exampleJp, 400);
  const exampleMn = text(body.exampleMn, 400);
  if (!japanese) return { error: 'Япон үг эсвэл канжийг оруулна уу.' };
  if (!mongolian) return { error: 'Монгол орчуулгыг оруулна уу.' };
  return { japanese, reading, romaji, mongolian, exampleJp, exampleMn };
}

function validateCollectionInput(body) {
  const title = text(body.title, 80);
  const description = text(body.description, 500);
  const category = text(body.category, 40) || 'Бусад';
  const difficulty = text(body.difficulty, 20) || 'beginner';
  const level = text(body.level, 5) || null;
  let accent = text(body.accent, 10) || 'yellow';
  if (!title || title.length < 2) return { error: 'Багцын нэрийг доод тал нь 2 тэмдэгтээр оруулна уу.' };
  if (!difficulties.includes(difficulty)) return { error: 'Түвшний утга буруу байна.' };
  if (level && !levels.includes(level)) return { error: 'JLPT түвшин буруу байна.' };
  if (!accents.includes(accent)) accent = 'yellow';
  return { title, description, category, difficulty, level, accent };
}

function touchCollection(collectionId) {
  db.prepare("UPDATE collections SET updated_at = datetime('now') WHERE id = ?").run(collectionId);
}

function computeStreak(userId) {
  const dates = new Set();
  const add = (rows) => rows.forEach((r) => r.d && dates.add(r.d));
  add(db.prepare("SELECT DISTINCT date(updated_at) AS d FROM card_progress WHERE user_id = ?").all(userId));
  add(db.prepare("SELECT DISTINCT date(completed_at) AS d FROM lesson_progress WHERE user_id = ?").all(userId));
  add(db.prepare("SELECT DISTINCT date(created_at) AS d FROM activity WHERE user_id = ?").all(userId));

  if (dates.size === 0) return 0;
  const today = new Date();
  const dayKey = (date) => date.toISOString().slice(0, 10);
  let cursor = new Date(today);
  if (!dates.has(dayKey(cursor))) {
    cursor.setUTCDate(cursor.getUTCDate() - 1);
    if (!dates.has(dayKey(cursor))) return 0;
  }
  let streak = 0;
  while (dates.has(dayKey(cursor))) {
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

function weekActivity(userId) {
  const rows = db
    .prepare(
      `SELECT date(created_at) AS d, COUNT(*) AS n FROM activity
       WHERE user_id = ? AND created_at >= datetime('now', '-6 days')
       GROUP BY date(created_at)`
    )
    .all(userId);
  const byDate = Object.fromEntries(rows.map((r) => [r.d, Number(r.n)]));
  const out = [];
  for (let i = 6; i >= 0; i--) {
    const date = new Date();
    date.setUTCDate(date.getUTCDate() - i);
    const key = date.toISOString().slice(0, 10);
    out.push({ date: key, count: byDate[key] || 0 });
  }
  return out;
}

/* --------------------------------------------------------------- auth API */

app.post('/api/auth/register', authLimiter, (req, res) => {
  const name = text(req.body.name, 60);
  const email = text(req.body.email, 120).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';

  if (name.length < 2) return fail(res, 400, 'Нэрээ доод тал нь 2 тэмдэгтээр оруулна уу.');
  if (!emailPattern.test(email)) return fail(res, 400, 'Зөв имэйл хаяг оруулна уу.');
  if (password.length < 8) return fail(res, 400, 'Нууц үг доод тал нь 8 тэмдэгт байх ёстой.');
  if (password.length > 128) return fail(res, 400, 'Нууц үг хэт урт байна.');
  if (db.prepare('SELECT id FROM users WHERE email = ?').get(email)) {
    return fail(res, 409, 'Энэ имэйл хаягаар бүртгэл үүссэн байна.');
  }

  const info = db
    .prepare('INSERT INTO users (name, email, password_hash) VALUES (?, ?, ?)')
    .run(name, email, hashPassword(password));
  const userId = Number(info.lastInsertRowid);
  const { token, expires } = createSession(userId);
  res.setHeader('Set-Cookie', sessionCookie(token, expires));
  const user = db.prepare('SELECT id, name, email, created_at FROM users WHERE id = ?').get(userId);
  logActivity(userId, 'account_created', 'KOTOBA-д тавтай морил', 'Япон хэлний аялал эхэллээ');
  res.status(201).json({
    user: { id: user.id, name: user.name, email: user.email, createdAt: user.created_at },
  });
});

app.post('/api/auth/login', authLimiter, (req, res) => {
  const email = text(req.body.email, 120).toLowerCase();
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (!email || !password) return fail(res, 400, 'Имэйл болон нууц үгээ оруулна уу.');

  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
  if (!user || !verifyPassword(password, user.password_hash)) {
    return fail(res, 401, 'Имэйл эсвэл нууц үг буруу байна.');
  }
  const { token, expires } = createSession(user.id);
  res.setHeader('Set-Cookie', sessionCookie(token, expires));
  logActivity(user.id, 'login', 'Системд нэвтэрсэн', '');
  res.json({
    user: { id: user.id, name: user.name, email: user.email, createdAt: user.created_at },
  });
});

app.post('/api/auth/logout', (req, res) => {
  const cookies = req.headers.cookie || '';
  const match = cookies.match(new RegExp(`${SESSION_COOKIE}=([^;]+)`));
  if (match) destroySession(decodeURIComponent(match[1]));
  res.setHeader('Set-Cookie', clearCookie());
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  res.json({ user: req.user });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const name = text(req.body.name, 60);
  if (name.length < 2) return fail(res, 400, 'Нэрээ доод тал нь 2 тэмдэгтээр оруулна уу.');
  db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, req.user.id);
  logActivity(req.user.id, 'profile_updated', 'Профайл шинэчилсэн', '');
  res.json({
    user: { ...req.user, name },
  });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const current = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
  const next = typeof req.body.newPassword === 'string' ? req.body.newPassword : '';
  if (next.length < 8) return fail(res, 400, 'Шинэ нууц үг доод тал нь 8 тэмдэгт байх ёстой.');
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!verifyPassword(current, user.password_hash)) {
    return fail(res, 400, 'Одоогийн нууц үг буруу байна.');
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(next), req.user.id);
  logActivity(req.user.id, 'password_changed', 'Нууц үгээ шинэчилсэн', '');
  res.json({ ok: true });
});

app.post('/api/auth/forgot-password', authLimiter, (req, res) => {
  const email = text(req.body.email, 120).toLowerCase();
  if (!emailPattern.test(email)) return fail(res, 400, 'Зөв имэйл хаяг оруулна уу.');
  const user = db.prepare('SELECT id, name FROM users WHERE email = ?').get(email);
  const payload = {
    ok: true,
    message: 'Хэрэв энэ имэйл бүртгэлтэй бол нууц үг сэргээх холбоос үүссэн байна.',
  };
  if (user) {
    const { token } = createResetToken(user.id);
    // No email provider is connected in this environment, so the one-time link is
    // returned to the requester and shown in the UI. Expires in 30 minutes.
    payload.resetToken = token;
    payload.resetUrl = `/reset-password?token=${token}`;
    payload.name = user.name;
  }
  res.json(payload);
});

app.post('/api/auth/reset-password', authLimiter, (req, res) => {
  const token = text(req.body.token, 200);
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (password.length < 8) return fail(res, 400, 'Нууц үг доод тал нь 8 тэмдэгт байх ёстой.');
  const row = consumeResetToken(token);
  if (!row) return fail(res, 400, 'Холбоос хүчингүй эсвэл хугацаа нь дууссан байна. Дахин хүсэлт гаргана уу.');
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.user_id);
  markResetUsed(token);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
  res.json({ ok: true, message: 'Нууц үг амжилттай шинэчлэгдлээ. Одоо нэвтэрнэ үү.' });
});

/* -------------------------------------------------------- flashcards API */

app.get('/api/collections', (req, res) => {
  const search = text(req.query.search, 100);
  const category = text(req.query.category, 40);
  const difficulty = text(req.query.difficulty, 20);
  const level = text(req.query.level, 5);
  const sort = text(req.query.sort, 20);
  const mine = req.query.mine === '1';

  if (mine && !req.user) return fail(res, 401, 'Энэ үйлдлийг хийхийн тулд нэвтэрнэ үү.', { code: 'AUTH_REQUIRED' });

  const where = [];
  const params = [];
  if (mine) {
    where.push('c.owner_id = ?');
    params.push(req.user.id);
  } else {
    where.push('c.is_public = 1');
  }
  if (search) {
    where.push('(c.title LIKE ? OR c.description LIKE ?)');
    params.push(`%${search}%`, `%${search}%`);
  }
  if (category && category !== 'all') {
    where.push('c.category = ?');
    params.push(category);
  }
  if (difficulty && difficulty !== 'all') {
    where.push('c.difficulty = ?');
    params.push(difficulty);
  }
  if (level && level !== 'all') {
    where.push('c.level = ?');
    params.push(level);
  }

  const order = mine
    ? 'c.updated_at DESC'
    : sort === 'newest'
      ? 'c.created_at DESC'
      : sort === 'title'
        ? 'c.title ASC'
        : 'card_count DESC, c.created_at DESC';

  const rows = db
    .prepare(
      `SELECT c.*, u.name AS owner_name,
        (SELECT COUNT(*) FROM flashcards f WHERE f.collection_id = c.id) AS card_count
       FROM collections c LEFT JOIN users u ON u.id = c.owner_id
       WHERE ${where.join(' AND ')}
       ORDER BY ${order}`
    )
    .all(...params);

  const categories = db
    .prepare(
      `SELECT category, COUNT(*) AS n FROM collections WHERE is_public = 1
       GROUP BY category ORDER BY n DESC, category ASC`
    )
    .all();

  res.json({
    collections: rows.map(toCollection),
    categories: categories.map((row) => ({ name: row.category, count: Number(row.n) })),
  });
});

app.get('/api/collections/:id', (req, res) => {
  const row = getCollectionForUser(req.params.id, req.user?.id);
  if (!row) return fail(res, 404, 'Үгийн багц олдсонгүй.');
  res.json(collectionPayload(row, req.user?.id));
});

app.post('/api/collections', requireAuth, (req, res) => {
  const data = validateCollectionInput(req.body);
  if (data.error) return fail(res, 400, data.error);

  const info = db
    .prepare(
      `INSERT INTO collections (owner_id, title, description, category, difficulty, level, is_public, accent)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
    )
    .run(
      req.user.id,
      data.title,
      data.description,
      data.category,
      data.difficulty,
      data.level,
      data.accent
    );
  const collectionId = Number(info.lastInsertRowid);
  const row = getCollectionForUser(collectionId, req.user.id);
  logActivity(req.user.id, 'collection_created', 'Шинэ үгийн багц үүсгэсэн', data.title);
  res.status(201).json(collectionPayload(row, req.user.id, false));
});

app.patch('/api/collections/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(req.params.id));
  if (!row || row.owner_id !== req.user.id) {
    return fail(res, 404, 'Үгийн багц олдсонгүй эсвэл танд засах эрх байхгүй.');
  }
  const data = validateCollectionInput({ ...toCollection(row), ...req.body });
  if (data.error) return fail(res, 400, data.error);
  db.prepare(
    `UPDATE collections SET title = ?, description = ?, category = ?, difficulty = ?, level = ?, accent = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(data.title, data.description, data.category, data.difficulty, data.level, data.accent, row.id);
  const updated = getCollectionForUser(row.id, req.user.id);
  res.json(collectionPayload(updated, req.user.id, false));
});

app.delete('/api/collections/:id', requireAuth, (req, res) => {
  const row = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(req.params.id));
  if (!row || row.owner_id !== req.user.id) {
    return fail(res, 404, 'Үгийн багц олдсонгүй эсвэл танд устгах эрх байхгүй.');
  }
  db.prepare('DELETE FROM collections WHERE id = ?').run(row.id);
  logActivity(req.user.id, 'collection_deleted', 'Үгийн багц устгасан', row.title);
  res.json({ ok: true });
});

/** Add one card or a bulk list of cards to a collection owned by the user. */
app.post('/api/collections/:id/cards', requireAuth, (req, res) => {
  const collection = db.prepare('SELECT * FROM collections WHERE id = ?').get(Number(req.params.id));
  if (!collection || collection.owner_id !== req.user.id) {
    return fail(res, 404, 'Үгийн багц олдсонгүй эсвэл танд нэмэх эрх байхгүй.');
  }
  const input = Array.isArray(req.body.cards) ? req.body.cards : [req.body];
  if (!input.length) return fail(res, 400, 'Дор хаяж нэг карт нэмнэ үү.');
  if (input.length > 100) return fail(res, 400, 'Нэг удаад 100-аас олон карт нэмэх боломжгүй.');

  const validated = input.map(validateCardInput);
  const invalid = validated.find((card) => card.error);
  if (invalid) return fail(res, 400, invalid.error);

  const maxRow = db
    .prepare('SELECT COALESCE(MAX(position), -1) AS max FROM flashcards WHERE collection_id = ?')
    .get(collection.id);
  let position = Number(maxRow.max) + 1;

  const insert = db.prepare(
    `INSERT INTO flashcards (collection_id, japanese, reading, romaji, mongolian, example_jp, example_mn, position)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const ids = [];
  db.exec('BEGIN');
  try {
    for (const card of validated) {
      const info = insert.run(
        collection.id,
        card.japanese,
        card.reading || card.japanese,
        card.romaji,
        card.mongolian,
        card.exampleJp,
        card.exampleMn,
        position++
      );
      ids.push(Number(info.lastInsertRowid));
    }
    touchCollection(collection.id);
    db.exec('COMMIT');
  } catch (error) {
    db.exec('ROLLBACK');
    return fail(res, 500, 'Карт хадгалахад алдаа гарлаа. Дахин оролдоно уу.');
  }

  const cards = db
    .prepare(
      `SELECT * FROM flashcards WHERE id IN (${ids.map(() => '?').join(',')}) ORDER BY position`
    )
    .all(...ids)
    .map(toCard);
  logActivity(
    req.user.id,
    'cards_added',
    input.length > 1 ? 'Үгийн карт нэмсэн' : 'Шинэ карт нэмсэн',
    `${collection.title} · ${input.length} карт`
  );
  res.status(201).json({ cards });
});

app.patch('/api/cards/:id', requireAuth, (req, res) => {
  const row = db
    .prepare(
      `SELECT f.*, c.owner_id FROM flashcards f JOIN collections c ON c.id = f.collection_id WHERE f.id = ?`
    )
    .get(Number(req.params.id));
  if (!row || row.owner_id !== req.user.id) {
    return fail(res, 404, 'Карт олдсонгүй эсвэл танд засах эрх байхгүй.');
  }
  const data = validateCardInput({ ...toCard(row), ...req.body });
  if (data.error) return fail(res, 400, data.error);
  db.prepare(
    `UPDATE flashcards SET japanese = ?, reading = ?, romaji = ?, mongolian = ?, example_jp = ?, example_mn = ? WHERE id = ?`
  ).run(
    data.japanese,
    data.reading || data.japanese,
    data.romaji,
    data.mongolian,
    data.exampleJp,
    data.exampleMn,
    row.id
  );
  touchCollection(row.collection_id);
  const updated = db.prepare('SELECT * FROM flashcards WHERE id = ?').get(row.id);
  res.json({ card: toCard(updated) });
});

app.delete('/api/cards/:id', requireAuth, (req, res) => {
  const row = db
    .prepare(
      `SELECT f.id, f.collection_id, c.owner_id FROM flashcards f
       JOIN collections c ON c.id = f.collection_id WHERE f.id = ?`
    )
    .get(Number(req.params.id));
  if (!row || row.owner_id !== req.user.id) {
    return fail(res, 404, 'Карт олдсонгүй эсвэл танд устгах эрх байхгүй.');
  }
  db.prepare('DELETE FROM flashcards WHERE id = ?').run(row.id);
  touchCollection(row.collection_id);
  res.json({ ok: true });
});

/* ----------------------------------------------------------- progress API */

function accessibleCard(cardId, userId) {
  return db
    .prepare(
      `SELECT f.id, f.japanese, f.collection_id, c.title, c.is_public, c.owner_id
       FROM flashcards f JOIN collections c ON c.id = f.collection_id
       WHERE f.id = ?`
    )
    .get(Number(cardId));
}

app.post('/api/cards/:id/progress', requireAuth, (req, res) => {
  const card = accessibleCard(req.params.id, req.user.id);
  if (!card || (!card.is_public && card.owner_id !== req.user.id)) {
    return fail(res, 404, 'Карт олдсонгүй.');
  }
  const status = text(req.body.status, 20);
  if (!['learned', 'difficult', 'learning', 'none'].includes(status)) {
    return fail(res, 400, 'Төлөвийн утга буруу байна.');
  }
  const previous = db
    .prepare('SELECT status FROM card_progress WHERE user_id = ? AND card_id = ?')
    .get(req.user.id, card.id);

  if (status === 'none') {
    db.prepare('DELETE FROM card_progress WHERE user_id = ? AND card_id = ?').run(req.user.id, card.id);
    return res.json({ status: null });
  }

  db.prepare(
    `INSERT INTO card_progress (user_id, card_id, status, updated_at)
     VALUES (?, ?, ?, datetime('now'))
     ON CONFLICT(user_id, card_id) DO UPDATE SET status = excluded.status, updated_at = datetime('now')`
  ).run(req.user.id, card.id, status);

  if (status === 'learned' && previous?.status !== 'learned') {
    logActivity(req.user.id, 'cards_learned', 'Үгийн карт сурсан', `${card.japanese} — ${card.title}`);
  } else if (status === 'difficult' && previous?.status !== 'difficult') {
    logActivity(req.user.id, 'cards_difficult', 'Хэцүү гэж тэмдэглэсэн', `${card.japanese} — ${card.title}`);
  }
  res.json({ status });
});

app.delete('/api/cards/:id/progress', requireAuth, (req, res) => {
  const card = accessibleCard(req.params.id, req.user.id);
  if (!card) return fail(res, 404, 'Карт олдсонгүй.');
  db.prepare('DELETE FROM card_progress WHERE user_id = ? AND card_id = ?').run(req.user.id, card.id);
  res.json({ status: null });
});

app.post('/api/collections/:id/progress/reset', requireAuth, (req, res) => {
  const row = getCollectionForUser(req.params.id, req.user.id);
  if (!row) return fail(res, 404, 'Үгийн багц олдсонгүй.');
  db.prepare(
    `DELETE FROM card_progress WHERE user_id = ?
     AND card_id IN (SELECT id FROM flashcards WHERE collection_id = ?)`
  ).run(req.user.id, row.id);
  res.json({ ok: true });
});

/* -------------------------------------------------------------- course API */

function courseRows(userId, extraWhere = '', extraParams = []) {
  return db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
        (SELECT COUNT(*) FROM lessons l JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
          WHERE l.course_id = c.id) AS completed_count
       FROM courses c
       ${extraWhere}
       ORDER BY CASE c.level WHEN 'N5' THEN 1 WHEN 'N4' THEN 2 WHEN 'N3' THEN 3 WHEN 'N2' THEN 4 WHEN 'N1' THEN 5 ELSE 6 END`
    )
    .all(userId ?? 0, ...extraParams);
}

app.get('/api/courses', (req, res) => {
  const level = text(req.query.level, 5);
  const search = text(req.query.search, 100);
  const where = [];
  const params = [];
  if (level && level !== 'all') {
    where.push('c.level = ?');
    params.push(level);
  }
  if (search) {
    where.push('(c.title LIKE ? OR c.description LIKE ? OR c.japanese_title LIKE ?)');
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }
  const sql = where.length ? `WHERE ${where.join(' AND ')}` : '';
  res.json({ courses: courseRows(req.user?.id, sql, params).map(toCourse) });
});

function getCourseBySlug(slug, userId) {
  const row = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM lessons l WHERE l.course_id = c.id) AS lesson_count,
        (SELECT COUNT(*) FROM lessons l JOIN lesson_progress lp ON lp.lesson_id = l.id AND lp.user_id = ?
          WHERE l.course_id = c.id) AS completed_count
       FROM courses c WHERE c.slug = ?`
    )
    .get(userId ?? 0, slug);
  return row ? toCourse(row) : null;
}

app.get('/api/courses/:slug', (req, res) => {
  const course = getCourseBySlug(req.params.slug, req.user?.id);
  if (!course) return fail(res, 404, 'Сургалт олдсонгүй.');
  const lessons = db
    .prepare('SELECT * FROM lessons WHERE course_id = ? ORDER BY position')
    .all(course.id);
  const completed = new Set(
    req.user
      ? db
          .prepare(
            `SELECT lp.lesson_id FROM lesson_progress lp
             JOIN lessons l ON l.id = lp.lesson_id
             WHERE lp.user_id = ? AND l.course_id = ?`
          )
          .all(req.user.id, course.id)
          .map((row) => row.lesson_id)
      : []
  );
  const lessonList = lessons.map((lesson) => ({
    ...toLesson(lesson),
    completed: completed.has(lesson.id),
  }));
  const nextLesson = lessonList.find((lesson) => !lesson.completed) || lessonList[0] || null;
  res.json({ course, lessons: lessonList, nextLessonId: nextLesson?.id ?? null });
});

app.get('/api/courses/:slug/lessons/:lessonId', (req, res) => {
  const course = getCourseBySlug(req.params.slug, req.user?.id);
  if (!course) return fail(res, 404, 'Сургалт олдсонгүй.');
  const lesson = db
    .prepare('SELECT * FROM lessons WHERE id = ? AND course_id = ?')
    .get(Number(req.params.lessonId), course.id);
  if (!lesson) return fail(res, 404, 'Хичээл олдсонгүй.');

  const neighbors = db
    .prepare('SELECT id, position, title FROM lessons WHERE course_id = ? ORDER BY position')
    .all(course.id);
  const index = neighbors.findIndex((row) => row.id === lesson.id);
  const completed = req.user
    ? !!db
        .prepare('SELECT 1 FROM lesson_progress WHERE user_id = ? AND lesson_id = ?')
        .get(req.user.id, lesson.id)
    : false;

  res.json({
    course,
    lesson: toLesson(lesson),
    completed,
    previous: index > 0 ? neighbors[index - 1] : null,
    next: index < neighbors.length - 1 ? neighbors[index + 1] : null,
    lessonNumber: index + 1,
    totalLessons: neighbors.length,
  });
});

app.post('/api/lessons/:id/complete', requireAuth, (req, res) => {
  const lesson = db
    .prepare(
      `SELECT l.id, l.title, c.slug FROM lessons l JOIN courses c ON c.id = l.course_id WHERE l.id = ?`
    )
    .get(Number(req.params.id));
  if (!lesson) return fail(res, 404, 'Хичээл олдсонгүй.');
  const completed = req.body.completed !== false;

  if (completed) {
    db.prepare(
      `INSERT INTO lesson_progress (user_id, lesson_id, completed_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(user_id, lesson_id) DO UPDATE SET completed_at = datetime('now')`
    ).run(req.user.id, lesson.id);
    logActivity(req.user.id, 'lesson_completed', 'Хичээл дуусгасан', lesson.title);
  } else {
    db.prepare('DELETE FROM lesson_progress WHERE user_id = ? AND lesson_id = ?').run(req.user.id, lesson.id);
  }
  res.json({ completed });
});

/* ----------------------------------------------------------- dashboard API */

app.get('/api/dashboard', requireAuth, (req, res) => {
  const userId = req.user.id;

  const personalCollections = db
    .prepare('SELECT COUNT(*) AS n FROM collections WHERE owner_id = ?')
    .get(userId).n;
  const personalCards = db
    .prepare(
      'SELECT COUNT(*) AS n FROM flashcards f JOIN collections c ON c.id = f.collection_id WHERE c.owner_id = ?'
    )
    .get(userId).n;
  const learned = db
    .prepare("SELECT COUNT(*) AS n FROM card_progress WHERE user_id = ? AND status = 'learned'")
    .get(userId).n;
  const difficult = db
    .prepare("SELECT COUNT(*) AS n FROM card_progress WHERE user_id = ? AND status = 'difficult'")
    .get(userId).n;
  const lessonsCompleted = db
    .prepare('SELECT COUNT(*) AS n FROM lesson_progress WHERE user_id = ?')
    .get(userId).n;
  const studiedCards = db
    .prepare('SELECT COUNT(*) AS n FROM card_progress WHERE user_id = ?')
    .get(userId).n;
  const todayActivity = db
    .prepare(
      "SELECT COUNT(*) AS n FROM card_progress WHERE user_id = ? AND date(updated_at) = date('now')"
    )
    .get(userId).n;

  const collections = db
    .prepare(
      `SELECT c.*,
        (SELECT COUNT(*) FROM flashcards f WHERE f.collection_id = c.id) AS card_count,
        (SELECT COUNT(*) FROM flashcards f JOIN card_progress cp ON cp.card_id = f.id AND cp.user_id = ?
          WHERE f.collection_id = c.id AND cp.status = 'learned') AS learned_count
       FROM collections c WHERE c.owner_id = ? ORDER BY c.updated_at DESC`
    )
    .all(userId, userId)
    .map((row) => ({ ...toCollection(row), learnedCount: Number(row.learned_count) }));

  const coursesProgress = courseRows(userId).map(toCourse);
  const recentCollections = db
    .prepare(
      `SELECT c.*, COUNT(f.id) AS card_count,
        SUM(CASE WHEN cp.status = 'learned' THEN 1 ELSE 0 END) AS learned_count,
        MAX(cp.updated_at) AS last_studied
       FROM collections c
       JOIN flashcards f ON f.collection_id = c.id
       JOIN card_progress cp ON cp.card_id = f.id AND cp.user_id = ?
       WHERE c.is_public = 1
       GROUP BY c.id ORDER BY last_studied DESC LIMIT 3`
    )
    .all(userId)
    .map((row) => ({
      ...toCollection(row),
      learnedCount: Number(row.learned_count || 0),
      lastStudied: row.last_studied,
    }));

  const activity = db
    .prepare('SELECT * FROM activity WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 8')
    .all(userId)
    .map((row) => ({
      id: row.id,
      type: row.type,
      title: row.title,
      detail: row.detail,
      createdAt: row.created_at,
    }));

  res.json({
    user: req.user,
    stats: {
      personalCollections: Number(personalCollections),
      personalCards: Number(personalCards),
      learned: Number(learned),
      difficult: Number(difficult),
      lessonsCompleted: Number(lessonsCompleted),
      studiedCards: Number(studiedCards),
      streak: computeStreak(userId),
      todayCards: Number(todayActivity),
      dailyGoal: 20,
    },
    collections,
    courses: coursesProgress,
    recentCollections,
    activity,
    week: weekActivity(userId),
  });
});

/* -------------------------------------------------------------- static app */

const distDir = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir, { index: false, maxAge: '1h' }));
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api/')) return next();
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.use('/api', (req, res) => fail(res, 404, 'API зам олдсонгүй.'));

// eslint-disable-next-line no-unused-vars
app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return;
  if (error?.type === 'entity.parse.failed') {
    return fail(res, 400, 'Илгээсэн мэдээлэл буруу форматтай байна.');
  }
  fail(res, 500, 'Серверт алдаа гарлаа. Дахин оролдоно уу.');
});

app.listen(PORT, () => {
  console.log(`KOTOBA API http://localhost:${PORT}`);
});

export default app;
