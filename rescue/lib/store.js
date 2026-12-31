import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';

const schema = [
  `CREATE TABLE IF NOT EXISTS rounds (
    id TEXT PRIMARY KEY, author TEXT NOT NULL, scene TEXT NOT NULL,
    opened INTEGER NOT NULL, state TEXT NOT NULL DEFAULT 'ready',
    answer TEXT, elapsed INTEGER, auto INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
    claim TEXT, started INTEGER, grade TEXT, safe INTEGER NOT NULL DEFAULT 0,
    published INTEGER, hidden INTEGER NOT NULL DEFAULT 0,
    likes INTEGER NOT NULL DEFAULT 0 CHECK(likes >= 0)
  )`,
  'CREATE INDEX IF NOT EXISTS expiry ON rounds(opened) WHERE published IS NULL',
  'CREATE INDEX IF NOT EXISTS recent ON rounds(published DESC,id DESC) WHERE published IS NOT NULL AND hidden=0',
  'CREATE INDEX IF NOT EXISTS liked ON rounds(likes DESC,published DESC,id DESC) WHERE published IS NOT NULL AND hidden=0',
  'CREATE INDEX IF NOT EXISTS topics ON rounds(scene,published DESC,id DESC) WHERE published IS NOT NULL AND hidden=0',
  'CREATE INDEX IF NOT EXISTS topic_likes ON rounds(scene,likes DESC,published DESC,id DESC) WHERE published IS NOT NULL AND hidden=0',
  'CREATE INDEX IF NOT EXISTS own ON rounds(author,published DESC)',
  'CREATE UNIQUE INDEX IF NOT EXISTS unique_answer ON rounds(author,scene,answer) WHERE published IS NOT NULL',
  ...['votes', 'flags'].map(
    name => `CREATE TABLE IF NOT EXISTS ${name} (
    round_id TEXT NOT NULL REFERENCES rounds(id) ON DELETE CASCADE,
    actor TEXT NOT NULL, created INTEGER NOT NULL, PRIMARY KEY(round_id,actor)
  )`
  ),
  'CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, end_at INTEGER NOT NULL, n INTEGER NOT NULL)',
  'CREATE INDEX IF NOT EXISTS reset_limits ON limits(end_at)',
  `CREATE TRIGGER IF NOT EXISTS like_in AFTER INSERT ON votes BEGIN
     UPDATE rounds SET likes=likes+1 WHERE id=NEW.round_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS like_out AFTER DELETE ON votes BEGIN
     UPDATE rounds SET likes=likes-1 WHERE id=OLD.round_id;
   END`,
  `CREATE TRIGGER IF NOT EXISTS flag_in AFTER INSERT ON flags BEGIN
     UPDATE rounds SET hidden=1 WHERE id=NEW.round_id
       AND (SELECT count(*) FROM flags WHERE round_id=NEW.round_id)>=3;
   END`,
];

export function dbConfig(env = process.env) {
  const url = env.TURSO_DATABASE_URL,
    authToken = env.TURSO_AUTH_TOKEN;
  if (url || authToken || env.VERCEL) {
    if (!url || !authToken || !/^(libsql|https):\/\//.test(url))
      throw new Error('Remote database configuration required');
    return { url, authToken };
  }
  const folder = join(process.cwd(), '.data');
  mkdirSync(folder, { recursive: true });
  return { url: 'file:' + join(folder, 'game.db').replaceAll('\\', '/') };
}

export async function openStore(config = dbConfig()) {
  const client = createClient(config);
  const query = (sql, args = []) => client.execute({ sql, args });
  if (config.url.startsWith('file:')) {
    await query('PRAGMA foreign_keys=ON');
    await query('PRAGMA busy_timeout=5000');
    await query('PRAGMA journal_mode=WAL');
  }
  await client.batch(schema, 'write');
  return new Store(client);
}

const day = 86400000;
export const pageSize = 12;
export class Store {
  constructor(client) {
    this.client = client;
    this.nextCleanup = 0;
  }
  run(sql, ...args) {
    return this.client.execute({ sql, args });
  }
  async one(sql, ...args) {
    return (await this.run(sql, ...args)).rows[0];
  }
  close() {
    this.client.close();
  }
  async cleanup(now) {
    if (now < this.nextCleanup) return;
    await this.client.batch(
      [
        { sql: 'DELETE FROM rounds WHERE published IS NULL AND opened<?', args: [now - day] },
        { sql: 'DELETE FROM limits WHERE end_at<?', args: [now] },
      ],
      'write'
    );
    this.nextCleanup = now + 15 * 60_000;
  }
  async allow(scope, max, period, now) {
    const end = (Math.floor(now / period) + 1) * period;
    const r = await this.run(
      `INSERT INTO limits(bucket,end_at,n) VALUES(?,?,1)
      ON CONFLICT(bucket) DO UPDATE SET n=n+1 WHERE n<?`,
      scope + ':' + end,
      end,
      max
    );
    return r.rowsAffected === 1;
  }
  async start(author, scene, now) {
    const id = randomUUID();
    await this.run('INSERT INTO rounds(id,author,scene,opened) VALUES(?,?,?,?)', id, author, scene, now);
    return id;
  }
  owned(id, actor) {
    return this.one('SELECT * FROM rounds WHERE id=? AND author=?', id, actor);
  }
  // First submission freezes the text. Only a failed or abandoned request can be retried.
  async claim(row, answer, elapsed, auto, now) {
    const claim = randomUUID();
    const update = await this.run(
      `UPDATE rounds SET state='grading',claim=?,started=?,attempts=attempts+1,
      answer=COALESCE(answer,?),elapsed=COALESCE(elapsed,?),auto=COALESCE(auto,?)
      WHERE id=? AND author=? AND attempts<3 AND
        (state='ready' OR (answer=? AND (state='retry' OR (state='grading' AND started<?))))`,
      claim,
      now,
      answer,
      elapsed,
      Number(auto),
      row.id,
      row.author,
      answer,
      now - 30000
    );
    return update.rowsAffected === 1 ? claim : null;
  }
  async complete(id, claim, grade) {
    const r = await this.run(
      `UPDATE rounds SET state='done',grade=?,safe=?,claim=NULL WHERE id=? AND claim=?`,
      JSON.stringify(grade),
      Number(grade.safe),
      id,
      claim
    );
    return r.rowsAffected === 1;
  }
  async fail(id, claim, blocked = false) {
    await this.run(
      `UPDATE rounds SET state=?,claim=NULL WHERE id=? AND claim=?`,
      blocked ? 'blocked' : 'retry',
      id,
      claim
    );
  }
  async publish(id, actor, now) {
    return (
      (
        await this.run(
          `UPDATE OR IGNORE rounds SET published=?
      WHERE id=? AND author=? AND state='done' AND safe=1 AND published IS NULL AND hidden=0`,
          now,
          id,
          actor
        )
      ).rowsAffected === 1
    );
  }
  async remove(id, actor) {
    return (await this.run('DELETE FROM rounds WHERE id=? AND author=?', id, actor)).rowsAffected === 1;
  }
  async vote(id, actor, want, now) {
    const operation = want
      ? {
          sql: `INSERT OR IGNORE INTO votes(round_id,actor,created)
        SELECT id,?,? FROM rounds WHERE id=? AND published IS NOT NULL AND hidden=0 AND author<>?`,
          args: [actor, now, id, actor],
        }
      : { sql: 'DELETE FROM votes WHERE round_id=? AND actor=?', args: [id, actor] };
    const [, result] = await this.client.batch(
      [
        operation,
        {
          sql: `SELECT likes,author=? AS mine,EXISTS(SELECT 1 FROM votes WHERE round_id=r.id AND actor=?) AS liked
        FROM rounds r WHERE id=? AND published IS NOT NULL AND hidden=0`,
          args: [actor, actor, id],
        },
      ],
      'write'
    );
    return result.rows[0];
  }
  async report(id, actor, now) {
    await this.run(
      `INSERT OR IGNORE INTO flags(round_id,actor,created)
      SELECT id,?,? FROM rounds WHERE id=? AND author<>? AND published IS NOT NULL AND hidden=0`,
      actor,
      now,
      id,
      actor
    );
  }
  async posts(actor, { order, scene, cursor, minLikes, id }) {
    const ranked = order === 'popular' || order === 'hall';
    const conditions = ['published IS NOT NULL'];
    const params = [actor, actor];
    if (order === 'mine') {
      conditions.push('author=?');
      params.push(actor);
    } else {
      conditions.push('hidden=0', 'NOT EXISTS (SELECT 1 FROM flags WHERE round_id=r.id AND actor=?)');
      params.push(actor);
    }
    if (id) {
      conditions.push('id=?');
      params.push(id);
    }
    if (scene) {
      conditions.push('scene=?');
      params.push(scene);
    }
    if (order === 'hall') {
      conditions.push('likes>=?');
      params.push(minLikes);
    }
    if (cursor) {
      conditions.push(ranked ? '(likes,published,id)<(?,?,?)' : '(published,id)<(?,?)');
      if (ranked) params.push(cursor.likes);
      params.push(cursor.time, cursor.id);
    }
    const sort = ranked ? 'likes DESC,published DESC,id DESC' : 'published DESC,id DESC';
    const { rows } = await this.run(
      `SELECT id,scene,answer,elapsed,auto,grade,published,likes,hidden,
        author=? AS mine,EXISTS (SELECT 1 FROM votes WHERE round_id=r.id AND actor=?) AS liked
        FROM rounds r WHERE ${conditions.join(' AND ')} ORDER BY ${sort} LIMIT ?`,
      ...params,
      pageSize + 1
    );
    const last = rows[pageSize - 1];
    return {
      rows: rows.slice(0, pageSize),
      next: rows.length > pageSize ? [last.likes, last.published, last.id].join('.') : null,
    };
  }
  async flagged() {
    return (
      await this.run(`SELECT r.id,scene,answer,hidden,count(*) AS reports FROM rounds r
      JOIN flags f ON r.id=f.round_id GROUP BY r.id ORDER BY reports DESC LIMIT 100`)
    ).rows;
  }
  async moderate(id, action) {
    if (action === 'delete') return this.run('DELETE FROM rounds WHERE id=?', id);
    if (action !== 'restore') throw new Error('Invalid action');
    await this.client.batch(
      [
        { sql: 'DELETE FROM flags WHERE round_id=?', args: [id] },
        { sql: 'UPDATE rounds SET hidden=0 WHERE id=?', args: [id] },
      ],
      'write'
    );
  }
}
