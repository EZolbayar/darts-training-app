import { randomUUID } from 'node:crypto';
import { PasswordHasher } from '@nestjs/authentication';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import request from 'supertest';

// PostgreSQL in-process (PGlite), in memory: a fresh database per run, no server needed.
process.env.DATABASE_URL = 'pglite:memory';
process.env.JWT_SECRET = 'e2e-secret-that-is-at-least-32-bytes-long!!';

const { AppModule } = await import('../src/app.module.js');
const { configureApp } = await import('../src/app.setup.js');

const oneToTwenty = Array.from({ length: 20 }, (_, i) => i + 1);

function sessionBody(clientId = randomUUID()) {
  return {
    clientId,
    programId: 'basic-v1',
    startedAt: '2026-12-01T10:00:00.000Z',
    finishedAt: '2026-12-01T11:15:00.000Z',
    reflection: 'Давхар дээр анхаарах',
    results: [
      { kind: 'routine', exerciseId: 'wrist-stretch', durationSec: 120, details: { completed: true } },
      {
        kind: 'bull_rounds',
        exerciseId: 'bull-90',
        durationSec: 1200,
        details: { rounds: Array.from({ length: 30 }, () => ['inner', 'outer', 'miss']) },
      },
      {
        kind: 'visit_sequence',
        exerciseId: 'around-the-clock',
        details: {
          missLimit: 5,
          // A visit at sector 1 with a miss, then three hits on every sector.
          throws: [
            { target: 1, hit: false },
            { target: 1, hit: true },
            { target: 1, hit: true },
            ...oneToTwenty.flatMap((target) => Array.from({ length: 3 }, () => ({ target, hit: true }))),
          ],
        },
      },
      { kind: 'reflection', exerciseId: 'reflection', details: { note: 'ok', focusExerciseId: 'doubles-around' } },
    ],
  };
}

describe('Darts training API (e2e)', () => {
  let app: NestExpressApplication;
  let token: string;

  beforeAll(async () => {
    const moduleFixture = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(PasswordHasher)
      .useValue(new PasswordHasher({ logN: 10 }))
      .compile();
    app = configureApp(moduleFixture.createNestApplication<NestExpressApplication>());
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('serves the program without signing in', async () => {
    const res = await request(app.getHttpServer()).get('/programs/current').expect(200);
    expect(res.body.id).toBe('basic-v1');
    expect(res.body.stages).toHaveLength(3);
  });

  it('lists every program', async () => {
    const res = await request(app.getHttpServer()).get('/programs').expect(200);
    expect(res.body.map((p: { id: string }) => p.id)).toEqual(['basic-v1', 'checkout-v1', 'doubles80-v1']);
  });

  it('registers, rejects a duplicate email, and signs in', async () => {
    const credentials = { email: 'Player@Example.com', password: 'bullseye-50' };
    const registered = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ ...credentials, name: 'Player' })
      .expect(201);
    expect(registered.body.user).toMatchObject({ email: 'player@example.com', name: 'Player' });
    expect(registered.body.user.passwordHash).toBeUndefined();

    await request(app.getHttpServer()).post('/auth/register').send(credentials).expect(409);
    const invalid = await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'not-an-email', password: 'short' })
      .expect(400);
    expect(invalid.body.message).toEqual([
      'email: Имэйл хаяг буруу байна',
      'password: Нууц үг хамгийн багадаа 8 тэмдэгт байна',
    ]);
    await request(app.getHttpServer())
      .post('/auth/login')
      .send({ ...credentials, password: 'wrong-password' })
      .expect(401);

    const login = await request(app.getHttpServer()).post('/auth/login').send(credentials).expect(200);
    token = login.body.accessToken;
    const me = await request(app.getHttpServer()).get('/auth/me').auth(token, { type: 'bearer' }).expect(200);
    expect(me.body.email).toBe('player@example.com');
  });

  it('requires a token for sessions', async () => {
    await request(app.getHttpServer()).get('/sessions').expect(401);
  });

  it('scores a session on the server and is idempotent per clientId', async () => {
    const body = sessionBody();
    const created = await request(app.getHttpServer())
      .post('/sessions')
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(201);
    const bull = created.body.results.find((r: { exerciseId: string }) => r.exerciseId === 'bull-90');
    expect(bull).toMatchObject({ dartsThrown: 90, hits: 60, misses: 30, completed: true, goalMet: true });
    const clock = created.body.results.find((r: { exerciseId: string }) => r.exerciseId === 'around-the-clock');
    expect(clock).toMatchObject({ dartsThrown: 63, hits: 62, misses: 1, completed: true, goalMet: true });
    expect(created.body.userId).toBeUndefined();

    const again = await request(app.getHttpServer())
      .post('/sessions')
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(200);
    expect(again.body.id).toBe(created.body.id);

    const list = await request(app.getHttpServer()).get('/sessions').auth(token, { type: 'bearer' }).expect(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].results).toHaveLength(4);

    const stats = await request(app.getHttpServer()).get('/stats').auth(token, { type: 'bearer' }).expect(200);
    expect(stats.body.totalSessions).toBe(1);
    expect(stats.body.totalDarts).toBe(153);

    await request(app.getHttpServer())
      .delete(`/sessions/${created.body.id}`)
      .auth(token, { type: 'bearer' })
      .expect(204);
    await request(app.getHttpServer())
      .get(`/sessions/${created.body.id}`)
      .auth(token, { type: 'bearer' })
      .expect(404);
  });

  it('scores a checkout session and rejects an impossible finish', async () => {
    const result = {
      kind: 'checkout',
      exerciseId: 'checkout-61',
      // 61 missed once, then finished in two darts; 62 in two.
      details: { finish: 70, visits: [0, 2, 2] },
    };
    const body = {
      clientId: randomUUID(),
      programId: 'checkout-v1',
      startedAt: '2026-11-30T10:00:00.000Z',
      results: [result],
    };
    const created = await request(app.getHttpServer())
      .post('/sessions')
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(201);
    expect(created.body.results[0]).toMatchObject({ dartsThrown: 7, hits: 2, misses: 1, completed: false });

    const oneDart = {
      ...body,
      clientId: randomUUID(),
      results: [{ ...result, details: { finish: 70, visits: [1] } }],
    };
    await request(app.getHttpServer()).post('/sessions').auth(token, { type: 'bearer' }).send(oneDart).expect(400);

    await request(app.getHttpServer())
      .delete(`/sessions/${created.body.id}`)
      .auth(token, { type: 'bearer' })
      .expect(204);
  });

  it('scores doubles after 80 on picked doubles and rejects a double picked twice', async () => {
    const result = {
      kind: 'setup_doubles',
      exerciseId: 'doubles-80',
      // D16: 80 then a hit. D8: short of 80, then 80 and a miss.
      details: { targets: [16, 8], darts: ['T', 'S', 'H', 'S', 'O', 'S', 'T', 'M'] },
    };
    const body = {
      clientId: randomUUID(),
      programId: 'doubles80-v1',
      startedAt: '2026-11-29T10:00:00.000Z',
      results: [result],
    };
    const created = await request(app.getHttpServer())
      .post('/sessions')
      .auth(token, { type: 'bearer' })
      .send(body)
      .expect(201);
    expect(created.body.results[0]).toMatchObject({ dartsThrown: 8, hits: 1, misses: 2, completed: false });

    const twice = {
      ...body,
      clientId: randomUUID(),
      results: [{ ...result, details: { targets: [16, 16], darts: [] } }],
    };
    await request(app.getHttpServer()).post('/sessions').auth(token, { type: 'bearer' }).send(twice).expect(400);

    await request(app.getHttpServer())
      .delete(`/sessions/${created.body.id}`)
      .auth(token, { type: 'bearer' })
      .expect(204);
  });

  it('pages sessions newest first', async () => {
    for (const day of ['02', '03', '04']) {
      await request(app.getHttpServer())
        .post('/sessions')
        .auth(token, { type: 'bearer' })
        .send({ ...sessionBody(), startedAt: `2026-12-${day}T10:00:00.000Z`, finishedAt: undefined })
        .expect(201);
    }
    const first = await request(app.getHttpServer())
      .get('/sessions?limit=2')
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(first.body.items.map((s: { startedAt: string }) => s.startedAt.slice(8, 10))).toEqual(['04', '03']);
    const second = await request(app.getHttpServer())
      .get(`/sessions?limit=2&cursor=${first.body.nextCursor}`)
      .auth(token, { type: 'bearer' })
      .expect(200);
    expect(second.body.items.map((s: { startedAt: string }) => s.startedAt.slice(8, 10))).toEqual(['02']);
    expect(second.body.nextCursor).toBeNull();
  });

  it('rejects throws out of order and unknown exercises', async () => {
    const outOfOrder = {
      ...sessionBody(),
      results: [
        {
          kind: 'visit_sequence',
          exerciseId: 'around-the-clock',
          details: { missLimit: 5, throws: [{ target: 5, hit: true }] },
        },
      ],
    };
    await request(app.getHttpServer()).post('/sessions').auth(token, { type: 'bearer' }).send(outOfOrder).expect(400);

    const wrongKind = {
      ...sessionBody(),
      results: [
        { kind: 'target_sequence', exerciseId: 'around-the-clock', details: { throws: [{ target: 1, hit: true }] } },
      ],
    };
    await request(app.getHttpServer()).post('/sessions').auth(token, { type: 'bearer' }).send(wrongKind).expect(400);

    const unknown = {
      ...sessionBody(),
      results: [{ kind: 'routine', exerciseId: 'no-such-exercise', details: { completed: true } }],
    };
    await request(app.getHttpServer()).post('/sessions').auth(token, { type: 'bearer' }).send(unknown).expect(400);
  });
});
