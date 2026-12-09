const { test, before } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { newDb } = require('pg-mem');
const { createApp } = require('../src/app');

process.env.JWT_SECRET = 'test-secret';

let app;

before(async () => {
  const db = newDb();
  const { Pool } = db.adapters.createPg();
  const pool = new Pool();
  await pool.query(fs.readFileSync(path.join(__dirname, '..', 'schema.sql'), 'utf8'));
  app = createApp(pool);
});

async function registerAndLogin(name) {
  const email = `${name.toLowerCase()}@example.com`;
  await request(app).post('/auth/register').send({ name, email, password: 'password123' });
  const res = await request(app).post('/auth/login').send({ email, password: 'password123' });
  return res.body.token;
}

const auth = (token) => ({ Authorization: `Bearer ${token}` });

test('register rejects short passwords and duplicate emails', async () => {
  const bad = await request(app)
    .post('/auth/register')
    .send({ name: 'A', email: 'a@example.com', password: 'short' });
  assert.strictEqual(bad.status, 400);

  await request(app)
    .post('/auth/register')
    .send({ name: 'Dup', email: 'dup@example.com', password: 'password123' });
  const dup = await request(app)
    .post('/auth/register')
    .send({ name: 'Dup', email: 'dup@example.com', password: 'password123' });
  assert.strictEqual(dup.status, 409);
});

test('login fails with the wrong password', async () => {
  await request(app)
    .post('/auth/register')
    .send({ name: 'Bob', email: 'bob@example.com', password: 'password123' });
  const res = await request(app)
    .post('/auth/login')
    .send({ email: 'bob@example.com', password: 'wrongpassword' });
  assert.strictEqual(res.status, 401);
});

test('sessions require a token', async () => {
  const res = await request(app).get('/sessions');
  assert.strictEqual(res.status, 401);
});

test('waitlist fills when full and the first waiter is promoted on withdrawal', async () => {
  const [t1, t2, t3] = [
    await registerAndLogin('Ann'),
    await registerAndLogin('Ben'),
    await registerAndLogin('Cal'),
  ];

  const created = await request(app)
    .post('/sessions')
    .set(auth(t1))
    .send({
      title: 'Friday night',
      venue: 'Campus courts',
      starts_at: '2027-03-05T19:00:00',
      courts: 1,
      max_players: 2,
      court_cost: 30,
      shuttle_cost: 10,
    });
  assert.strictEqual(created.status, 201);
  const id = created.body.id;

  const s1 = await request(app).post(`/sessions/${id}/signup`).set(auth(t1));
  const s2 = await request(app).post(`/sessions/${id}/signup`).set(auth(t2));
  const s3 = await request(app).post(`/sessions/${id}/signup`).set(auth(t3));
  assert.strictEqual(s1.body.status, 'confirmed');
  assert.strictEqual(s2.body.status, 'confirmed');
  assert.strictEqual(s3.body.status, 'waitlist');

  const again = await request(app).post(`/sessions/${id}/signup`).set(auth(t3));
  assert.strictEqual(again.status, 409);

  const left = await request(app).delete(`/sessions/${id}/signup`).set(auth(t1));
  assert.strictEqual(left.status, 200);
  assert.ok(left.body.promoted_user_id);

  const detail = await request(app).get(`/sessions/${id}`).set(auth(t2));
  assert.strictEqual(detail.body.confirmed.length, 2);
  assert.strictEqual(detail.body.waitlist.length, 0);
});

test('cost is split across confirmed players, rounded up to the cent', async () => {
  const t = await registerAndLogin('Dee');
  const u = await registerAndLogin('Eli');
  const v = await registerAndLogin('Fay');
  const created = await request(app)
    .post('/sessions')
    .set(auth(t))
    .send({
      title: 'Cost test',
      venue: 'Hall',
      starts_at: '2027-03-06T19:00:00',
      courts: 2,
      max_players: 8,
      court_cost: 20,
      shuttle_cost: 0,
    });
  const id = created.body.id;
  for (const tok of [t, u, v]) await request(app).post(`/sessions/${id}/signup`).set(auth(tok));

  const cost = await request(app).get(`/sessions/${id}/cost`).set(auth(t));
  assert.strictEqual(cost.body.players, 3);
  assert.strictEqual(cost.body.total, 20);
  assert.strictEqual(cost.body.per_player, 6.67); // 20 / 3 = 6.666... rounded up
});

test('creating a session validates input', async () => {
  const t = await registerAndLogin('Gus');
  const res = await request(app)
    .post('/sessions')
    .set(auth(t))
    .send({ title: 'x', venue: 'y', starts_at: '2027-01-01T10:00:00', courts: 0, max_players: 4 });
  assert.strictEqual(res.status, 400);
});

test('session list includes confirmed and waitlist counts', async () => {
  const t1 = await registerAndLogin('Hal');
  const t2 = await registerAndLogin('Ivy');
  const created = await request(app)
    .post('/sessions')
    .set(auth(t1))
    .send({
      title: 'List test',
      venue: 'Gym',
      starts_at: '2027-04-01T19:00:00',
      courts: 1,
      max_players: 1,
    });
  const id = created.body.id;
  await request(app).post(`/sessions/${id}/signup`).set(auth(t1));
  await request(app).post(`/sessions/${id}/signup`).set(auth(t2));

  const list = await request(app).get('/sessions').set(auth(t1));
  assert.strictEqual(list.status, 200);
  const row = list.body.find((s) => s.id === id);
  assert.strictEqual(row.confirmed_count, 1);
  assert.strictEqual(row.waitlist_count, 1);
});
