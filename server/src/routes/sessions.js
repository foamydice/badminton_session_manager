const express = require('express');
const { requireAuth } = require('../middleware/auth');

module.exports = function sessionRoutes(pool) {
  const router = express.Router();

  // List upcoming sessions with confirmed/waitlist counts.
  router.get('/', requireAuth, async (req, res) => {
    try {
      const sessions = await pool.query('SELECT * FROM sessions ORDER BY starts_at, id');
      const counts = await pool.query(
        'SELECT session_id, status, COUNT(*)::int AS n FROM signups GROUP BY session_id, status'
      );
      const tally = {};
      for (const c of counts.rows) {
        tally[c.session_id] = tally[c.session_id] || { confirmed: 0, waitlist: 0 };
        tally[c.session_id][c.status] = c.n;
      }
      res.json(
        sessions.rows.map((s) => ({
          ...s,
          confirmed_count: tally[s.id]?.confirmed ?? 0,
          waitlist_count: tally[s.id]?.waitlist ?? 0,
        }))
      );
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  });

  router.post('/', requireAuth, async (req, res) => {
    const { title, venue, starts_at, courts, max_players, court_cost, shuttle_cost } =
      req.body || {};
    if (!title || !venue || !starts_at || !courts || !max_players) {
      return res
        .status(400)
        .json({ error: 'title, venue, starts_at, courts and max_players are required' });
    }
    if (!Number.isInteger(courts) || courts < 1 || !Number.isInteger(max_players) || max_players < 1) {
      return res.status(400).json({ error: 'courts and max_players must be positive integers' });
    }
    const court = court_cost ?? 0;
    const shuttle = shuttle_cost ?? 0;
    if (typeof court !== 'number' || typeof shuttle !== 'number' || court < 0 || shuttle < 0) {
      return res.status(400).json({ error: 'costs must be non-negative numbers' });
    }
    try {
      const { rows } = await pool.query(
        `INSERT INTO sessions (title, venue, starts_at, courts, max_players, court_cost, shuttle_cost, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [title, venue, starts_at, courts, max_players, court, shuttle, req.user.id]
      );
      res.status(201).json(rows[0]);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // One session with its player lists.
  router.get('/:id', requireAuth, async (req, res) => {
    try {
      const session = await pool.query('SELECT * FROM sessions WHERE id = $1', [req.params.id]);
      if (!session.rows[0]) return res.status(404).json({ error: 'Session not found' });
      const signups = await pool.query(
        `SELECT su.status, su.signed_up_at, u.id AS user_id, u.name
         FROM signups su JOIN users u ON u.id = su.user_id
         WHERE su.session_id = $1
         ORDER BY su.signed_up_at, su.id`,
        [req.params.id]
      );
      res.json({
        ...session.rows[0],
        confirmed: signups.rows.filter((s) => s.status === 'confirmed'),
        waitlist: signups.rows.filter((s) => s.status === 'waitlist'),
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // Sign up: confirmed if there is room, otherwise waitlist.
  router.post('/:id/signup', requireAuth, async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const session = await client.query('SELECT * FROM sessions WHERE id = $1 FOR UPDATE', [
        req.params.id,
      ]);
      if (!session.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'Session not found' });
      }
      const existing = await client.query(
        'SELECT 1 FROM signups WHERE session_id = $1 AND user_id = $2',
        [req.params.id, req.user.id]
      );
      if (existing.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(409).json({ error: 'Already signed up' });
      }
      const count = await client.query(
        "SELECT COUNT(*)::int AS n FROM signups WHERE session_id = $1 AND status = 'confirmed'",
        [req.params.id]
      );
      const status = count.rows[0].n < session.rows[0].max_players ? 'confirmed' : 'waitlist';
      await client.query(
        'INSERT INTO signups (session_id, user_id, status) VALUES ($1, $2, $3)',
        [req.params.id, req.user.id, status]
      );
      await client.query('COMMIT');
      res.status(201).json({ status });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    } finally {
      client.release();
    }
  });

  // Withdraw. If a confirmed player leaves, the first person on the waitlist is promoted.
  router.delete('/:id/signup', requireAuth, async (req, res) => {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query('SELECT id FROM sessions WHERE id = $1 FOR UPDATE', [req.params.id]);
      const removed = await client.query(
        'DELETE FROM signups WHERE session_id = $1 AND user_id = $2 RETURNING status',
        [req.params.id, req.user.id]
      );
      if (!removed.rows[0]) {
        await client.query('ROLLBACK');
        return res.status(404).json({ error: 'You are not signed up for this session' });
      }
      let promoted = null;
      if (removed.rows[0].status === 'confirmed') {
        const next = await client.query(
          `SELECT id, user_id FROM signups
           WHERE session_id = $1 AND status = 'waitlist'
           ORDER BY signed_up_at, id LIMIT 1`,
          [req.params.id]
        );
        if (next.rows[0]) {
          await client.query("UPDATE signups SET status = 'confirmed' WHERE id = $1", [
            next.rows[0].id,
          ]);
          promoted = next.rows[0].user_id;
        }
      }
      await client.query('COMMIT');
      res.json({ withdrawn: true, promoted_user_id: promoted });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    } finally {
      client.release();
    }
  });

  // Cost per confirmed player. Rounded up to the next cent so the total is always covered.
  router.get('/:id/cost', requireAuth, async (req, res) => {
    try {
      const session = await pool.query('SELECT * FROM sessions WHERE id = $1', [req.params.id]);
      if (!session.rows[0]) return res.status(404).json({ error: 'Session not found' });
      const count = await pool.query(
        "SELECT COUNT(*)::int AS n FROM signups WHERE session_id = $1 AND status = 'confirmed'",
        [req.params.id]
      );
      const players = count.rows[0].n;
      const totalCents = Math.round(
        (Number(session.rows[0].court_cost) + Number(session.rows[0].shuttle_cost)) * 100
      );
      res.json({
        players,
        total: totalCents / 100,
        per_player: players === 0 ? null : Math.ceil(totalCents / players) / 100,
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Server error' });
    }
  });

  // TODO (you): fair doubles rotation. See README for the design.
  router.post('/:id/rotation', requireAuth, (req, res) => {
    res.status(501).json({ error: 'Rotation not implemented yet' });
  });

  return router;
};
