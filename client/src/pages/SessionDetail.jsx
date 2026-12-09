import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../auth';
import { formatDate } from './SessionsPage';

export default function SessionDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [session, setSession] = useState(null);
  const [cost, setCost] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([api(`/sessions/${id}`), api(`/sessions/${id}/cost`)]);
      setSession(s);
      setCost(c);
    } catch (err) {
      setError(err.message);
    }
  }, [id]);

  useEffect(() => {
    load();
  }, [load]);

  async function act(method) {
    setBusy(true);
    setError('');
    try {
      await api(`/sessions/${id}/signup`, { method });
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (error && !session) return <p className="error">{error}</p>;
  if (!session) return <p>Loading…</p>;

  const mine =
    session.confirmed.find((p) => p.user_id === user.id) ||
    session.waitlist.find((p) => p.user_id === user.id);

  return (
    <>
      <p>
        <Link to="/">← All sessions</Link>
      </p>
      <h1>{session.title}</h1>
      <p>
        {formatDate(session.starts_at)} · {session.venue}
      </p>
      <p>
        {session.courts} court{session.courts > 1 ? 's' : ''} · max {session.max_players} players
      </p>

      <div className="card">
        {mine ? (
          <>
            <p>
              You are <strong>{mine.status === 'confirmed' ? 'confirmed' : 'on the waitlist'}</strong>.
            </p>
            <button disabled={busy} onClick={() => act('DELETE')}>
              Withdraw
            </button>
          </>
        ) : (
          <>
            <p>
              {session.confirmed.length >= session.max_players
                ? 'This session is full. You will be added to the waitlist.'
                : 'There is room in this session.'}
            </p>
            <button className="primary" disabled={busy} onClick={() => act('POST')}>
              Sign up
            </button>
          </>
        )}
        {error && <p className="error">{error}</p>}
      </div>

      <h2>
        Players ({session.confirmed.length}/{session.max_players})
      </h2>
      <ol>
        {session.confirmed.map((p) => (
          <li key={p.user_id}>{p.name}</li>
        ))}
      </ol>

      {session.waitlist.length > 0 && (
        <>
          <h2>Waitlist</h2>
          <ol>
            {session.waitlist.map((p) => (
              <li key={p.user_id}>{p.name}</li>
            ))}
          </ol>
        </>
      )}

      {cost && (
        <div className="card">
          <h2>Cost</h2>
          <p>Total: ${cost.total.toFixed(2)}</p>
          <p>
            {cost.per_player === null
              ? 'No confirmed players yet.'
              : `Per player (${cost.players}): $${cost.per_player.toFixed(2)}`}
          </p>
        </div>
      )}

      <div className="card muted">
        <h2>Rotation</h2>
        <p>Fair doubles pairings will appear here once the rotation algorithm is built.</p>
      </div>
    </>
  );
}
