/**
 * KOTOBA API smoke/integration tests.
 *
 * Runs a real server on an isolated temporary SQLite database, then exercises the
 * public, authenticated, ownership and progress flows over HTTP.
 *
 *   node server/tests/api.test.js
 */
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const PORT = Number(process.env.TEST_PORT || 3987);
const BASE = `http://127.0.0.1:${PORT}`;
const dbPath = path.join(os.tmpdir(), `kotoba-api-test-${process.pid}-${Date.now()}.db`);

const results = [];
async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name}`);
  } catch (error) {
    results.push({ name, ok: false, error });
    console.log(`  ✗ ${name}`);
    console.log(`    ${error.message}`);
  }
}

function startServer() {
  const child = spawn(process.execPath, ['server/index.js'], {
    cwd: root,
    env: { ...process.env, PORT: String(PORT), DB_PATH: dbPath, NODE_ENV: 'test' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Сервер 20 секундын дотор эхлэсэнгүй.\n${output}`));
    }, 20000);

    const onData = (chunk) => {
      output += chunk.toString();
      if (output.includes('KOTOBA API')) {
        clearTimeout(timer);
        resolve(child);
      }
    };
    child.stdout.on('data', onData);
    child.stderr.on('data', (chunk) => {
      output += chunk.toString();
    });
    child.on('exit', (code) => {
      clearTimeout(timer);
      reject(new Error(`Сервер ${code} кодоор гарлаа.\n${output}`));
    });
  });
}

function extractCookie(response) {
  const raw = response.headers.getSetCookie?.() || [];
  const session = raw.find((value) => value.startsWith('kotoba_session='));
  return session ? session.split(';')[0] : null;
}

async function request(urlPath, { method = 'GET', body, cookie } = {}) {
  const headers = { accept: 'application/json' };
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (cookie) headers.cookie = cookie;
  const response = await fetch(`${BASE}${urlPath}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  let json = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = null;
  }
  return { status: response.status, json, text, cookie: extractCookie(response), headers: response.headers };
}

const server = await startServer();
console.log(`\nKOTOBA API тест · ${BASE}\n`);

const stamp = Date.now();
const userA = { name: 'Тест хэрэглэгч', email: `test.a.${stamp}@example.com`, password: 'testpass123' };
const userB = { name: 'Хоёр дахь хэрэглэгч', email: `test.b.${stamp}@example.com`, password: 'testpass456' };
let cookieA = null;
let cookieB = null;
let collectionId = null;
let cardIds = [];

try {
  /* ------------------------------------------------------------ public API */

  await test('Зочин нээлттэй багцуудыг харна', async () => {
    const res = await request('/api/collections');
    assert.equal(res.status, 200);
    assert.ok(Array.isArray(res.json.collections));
    assert.ok(res.json.collections.length >= 8);
    assert.ok(res.json.collections.every((item) => item.isPublic === true));
    assert.ok(Array.isArray(res.json.categories));
  });

  await test('Зочин багцын дэлгэрэнгүй, картуудыг харна', async () => {
    const res = await request('/api/collections/1');
    assert.equal(res.status, 200);
    assert.equal(res.json.canEdit, false);
    assert.ok(res.json.collection.title.length > 0);
    assert.ok(Array.isArray(res.json.cards));
    assert.ok(res.json.cards.length > 0);
  });

  await test('Зочин нэвтрээгүй төлөвтэй байна', async () => {
    const res = await request('/api/auth/me');
    assert.equal(res.status, 200);
    assert.equal(res.json.user, null);
  });

  await test('Зочин хувийн багц үүсгэх боломжгүй', async () => {
    const res = await request('/api/collections', {
      method: 'POST',
      body: { title: 'Зочны оролдлого' },
    });
    assert.equal(res.status, 401);
  });

  await test('Зочин сургалтын жагсаалт харна', async () => {
    const res = await request('/api/courses');
    assert.equal(res.status, 200);
    assert.equal(res.json.courses.length, 5);
    assert.ok(res.json.courses.every((course) => course.lessonCount > 0));
  });

  await test('Зочин хичээлийн агуулга харна', async () => {
    const res = await request('/api/courses/n5-first-steps/lessons/1');
    assert.equal(res.status, 200);
    assert.ok(res.json.lesson.content.length > 0);
    assert.equal(res.json.completed, false);
    assert.equal(res.json.lessonNumber, 1);
    assert.ok(res.json.next);
  });

  /* --------------------------------------------------------------- auth */

  await test('Бүртгэл үүсгэх ба сесс нээгдэнэ', async () => {
    const res = await request('/api/auth/register', { method: 'POST', body: userA });
    assert.equal(res.status, 201);
    assert.equal(res.json.user.email, userA.email);
    assert.ok(res.cookie, 'session cookie missing');
    cookieA = res.cookie;

    const me = await request('/api/auth/me', { cookie: cookieA });
    assert.equal(me.json.user.email, userA.email);
  });

  await test('Давхардсан имэйлээр бүртгүүлэх боломжгүй', async () => {
    const res = await request('/api/auth/register', { method: 'POST', body: userA });
    assert.equal(res.status, 409);
  });

  await test('Буруу имэйл/нууц үг татгалзана', async () => {
    const badEmail = await request('/api/auth/register', {
      method: 'POST',
      body: { name: 'Хүн', email: 'not-an-email', password: 'longenough1' },
    });
    assert.equal(badEmail.status, 400);

    const badLogin = await request('/api/auth/login', {
      method: 'POST',
      body: { email: userA.email, password: 'wrong-password' },
    });
    assert.equal(badLogin.status, 401);
  });

  /* ---------------------------------------------------- private collections */

  await test('Нэвтэрсэн хэрэглэгч хувийн багц үүсгэнэ', async () => {
    const res = await request('/api/collections', {
      method: 'POST',
      cookie: cookieA,
      body: {
        title: 'Тестийн хувийн багц',
        description: 'API тестийн багц.',
        category: 'Өдөр тутмын',
        difficulty: 'beginner',
        level: 'N5',
        accent: 'mint',
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.json.collection.isPublic, false);
    assert.equal(res.json.canEdit, true);
    collectionId = res.json.collection.id;
  });

  await test('Багц хоосон нэрээр үүсэхгүй', async () => {
    const res = await request('/api/collections', {
      method: 'POST',
      cookie: cookieA,
      body: { title: '   ' },
    });
    assert.equal(res.status, 400);
  });

  await test('Багц руу картуудыг бөөнөөр нэмнэ', async () => {
    const res = await request(`/api/collections/${collectionId}/cards`, {
      method: 'POST',
      cookie: cookieA,
      body: {
        cards: [
          { japanese: '天気', reading: 'てんき', romaji: 'tenki', mongolian: 'цаг агаар' },
          { japanese: '友達', reading: 'ともだち', romaji: 'tomodachi', mongolian: 'найз' },
        ],
      },
    });
    assert.equal(res.status, 201);
    assert.equal(res.json.cards.length, 2);
    cardIds = res.json.cards.map((card) => card.id);
  });

  await test('Миний багцууд зөвхөн өөрийнхийг буцаана', async () => {
    const res = await request('/api/collections?mine=1', { cookie: cookieA });
    assert.equal(res.status, 200);
    assert.equal(res.json.collections.length, 1);
    assert.equal(res.json.collections[0].id, collectionId);

    const guest = await request('/api/collections?mine=1');
    assert.equal(guest.status, 401);
  });

  await test('Картыг засварлана', async () => {
    const res = await request(`/api/cards/${cardIds[0]}`, {
      method: 'PATCH',
      cookie: cookieA,
      body: { mongolian: 'цаг агаар (шинэ)' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.card.mongolian, 'цаг агаар (шинэ)');
  });

  await test('Суралцсан төлөв хадгалагдана', async () => {
    const res = await request(`/api/cards/${cardIds[0]}/progress`, {
      method: 'POST',
      cookie: cookieA,
      body: { status: 'learned' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.status, 'learned');

    const detail = await request(`/api/collections/${collectionId}`, { cookie: cookieA });
    assert.equal(detail.json.progress[cardIds[0]], 'learned');
  });

  await test('Буруу төлөв татгалзана', async () => {
    const res = await request(`/api/cards/${cardIds[0]}/progress`, {
      method: 'POST',
      cookie: cookieA,
      body: { status: 'whatever' },
    });
    assert.equal(res.status, 400);
  });

  await test('Явцыг багцаар нь цэвэрлэнэ', async () => {
    const res = await request(`/api/collections/${collectionId}/progress/reset`, {
      method: 'POST',
      cookie: cookieA,
    });
    assert.equal(res.status, 200);

    const detail = await request(`/api/collections/${collectionId}`, { cookie: cookieA });
    assert.deepEqual(detail.json.progress, {});
  });

  await test('Хичээлийг дуусгаж, буцаана', async () => {
    const done = await request('/api/lessons/1/complete', {
      method: 'POST',
      cookie: cookieA,
      body: { completed: true },
    });
    assert.equal(done.status, 200);
    assert.equal(done.json.completed, true);

    const lesson = await request('/api/courses/n5-first-steps/lessons/1', { cookie: cookieA });
    assert.equal(lesson.json.completed, true);

    const undone = await request('/api/lessons/1/complete', {
      method: 'POST',
      cookie: cookieA,
      body: { completed: false },
    });
    assert.equal(undone.json.completed, false);
  });

  await test('Хяналтын самбар тоонуудыг буцаана', async () => {
    const res = await request('/api/dashboard', { cookie: cookieA });
    assert.equal(res.status, 200);
    assert.equal(res.json.stats.personalCollections, 1);
    assert.equal(res.json.stats.personalCards, 2);
    assert.ok(Array.isArray(res.json.week));
    assert.equal(res.json.week.length, 7);
    assert.ok(Array.isArray(res.json.activity));
  });

  await test('Профайл нэрээ шинэчилнэ', async () => {
    const res = await request('/api/auth/profile', {
      method: 'PATCH',
      cookie: cookieA,
      body: { name: 'Шинэчилсэн нэр' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.json.user.name, 'Шинэчилсэн нэр');
  });

  /* ------------------------------------------------------------ ownership */

  await test('Хоёр дахь хэрэглэгч бүртгүүлнэ', async () => {
    const res = await request('/api/auth/register', { method: 'POST', body: userB });
    assert.equal(res.status, 201);
    cookieB = res.cookie;
  });

  await test('Бусдын хувийн багц харагдахгүй', async () => {
    const read = await request(`/api/collections/${collectionId}`, { cookie: cookieB });
    assert.equal(read.status, 404);

    const patch = await request(`/api/collections/${collectionId}`, {
      method: 'PATCH',
      cookie: cookieB,
      body: { title: 'Хулгайн засвар' },
    });
    assert.equal(patch.status, 404);

    const remove = await request(`/api/cards/${cardIds[0]}`, { method: 'DELETE', cookie: cookieB });
    assert.equal(remove.status, 404);
  });

  await test('Бусдын хувийн картанд явц бүртгэхгүй', async () => {
    const res = await request(`/api/cards/${cardIds[0]}/progress`, {
      method: 'POST',
      cookie: cookieB,
      body: { status: 'learned' },
    });
    assert.equal(res.status, 404);
  });

  /* --------------------------------------------------------- password reset */

  await test('Нууц үг сэргээх холбоос үүснэ', async () => {
    const res = await request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: userA.email },
    });
    assert.equal(res.status, 200);
    assert.ok(res.json.resetToken, 'reset token expected in this environment');
    assert.match(res.json.resetUrl, /^\/reset-password\?token=/);
  });

  await test('Нэг удаагийн холбоосоор нууц үг солино', async () => {
    const forgot = await request('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: userA.email },
    });
    const token = forgot.json.resetToken;

    const reset = await request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, password: 'brandnewpass1' },
    });
    assert.equal(reset.status, 200);

    const reused = await request('/api/auth/reset-password', {
      method: 'POST',
      body: { token, password: 'brandnewpass2' },
    });
    assert.equal(reused.status, 400);

    const login = await request('/api/auth/login', {
      method: 'POST',
      body: { email: userA.email, password: 'brandnewpass1' },
    });
    assert.equal(login.status, 200);
    cookieA = login.cookie;
  });

  await test('Нууц үг солих одоогийн нууц үгийг шаардана', async () => {
    const wrong = await request('/api/auth/change-password', {
      method: 'POST',
      cookie: cookieA,
      body: { currentPassword: 'nope', newPassword: 'anotherpass1' },
    });
    assert.equal(wrong.status, 400);

    const ok = await request('/api/auth/change-password', {
      method: 'POST',
      cookie: cookieA,
      body: { currentPassword: 'brandnewpass1', newPassword: 'anotherpass1' },
    });
    assert.equal(ok.status, 200);
  });

  /* ------------------------------------------------------------- cleanup */

  await test('Багцыг устгахад картууд хамт устана', async () => {
    const remove = await request(`/api/collections/${collectionId}`, {
      method: 'DELETE',
      cookie: cookieA,
    });
    assert.equal(remove.status, 200);

    const detail = await request(`/api/collections/${collectionId}`, { cookie: cookieA });
    assert.equal(detail.status, 404);
  });

  await test('Гарах үед сесс хүчингүй болно', async () => {
    const out = await request('/api/auth/logout', { method: 'POST', cookie: cookieA });
    assert.equal(out.status, 200);

    const me = await request('/api/auth/me', { cookie: cookieA });
    assert.equal(me.json.user, null);
  });

  await test('Мэдэгдэхгүй API зам 404 буцаана', async () => {
    const res = await request('/api/does-not-exist');
    assert.equal(res.status, 404);
    assert.ok(res.json.error);
  });
} finally {
  server.kill();
  for (const suffix of ['', '-wal', '-shm']) {
    try {
      fs.rmSync(`${dbPath}${suffix}`, { force: true });
    } catch {
      /* ignore */
    }
  }
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} тест амжилттай.`);
if (failed.length) {
  console.error(`\nАмжилтгүй: ${failed.map((result) => result.name).join(', ')}`);
  process.exitCode = 1;
}
