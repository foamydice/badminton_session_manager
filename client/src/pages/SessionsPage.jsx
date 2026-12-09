import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

const emptyForm = {
  title: '',
  venue: '',
  starts_at: '',
  courts: 2,
  max_players: 8,
  court_cost: 0,
  shuttle_cost: 0,
};

export function formatDate(value) {
  return new Date(value).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState(null);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [formError, setFormError] = useState('');

  async function load() {
    try {
      setSessions(await api('/sessions'));
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
  }, []);

  function update(field, value) {
    setForm((f) => ({ ...f, [field]: value }));
  }

  async function handleCreate(e) {
    e.preventDefault();
    setFormError('');
    try {
      await api('/sessions', {
        method: 'POST',
        body: {
          title: form.title,
          venue: form.venue,
          starts_at: new Date(form.starts_at).toISOString(),
          courts: Number(form.courts),
          max_players: Number(form.max_players),
          court_cost: Number(form.court_cost),
          shuttle_cost: Number(form.shuttle_cost),
        },
      });
      setForm(emptyForm);
      setShowForm(false);
      load();
    } catch (err) {
      setFormError(err.message);
    }
  }

  return (
    <>
      <div className="row">
        <h1>Sessions</h1>
        <button className="primary" onClick={() => setShowForm(!showForm)}>
          {showForm ? 'Cancel' : 'New session'}
        </button>
      </div>

      {showForm && (
        <form className="card" onSubmit={handleCreate}>
          <label>
            Title
            <input value={form.title} onChange={(e) => update('title', e.target.value)} required />
          </label>
          <label>
            Venue
            <input value={form.venue} onChange={(e) => update('venue', e.target.value)} required />
          </label>
          <label>
            Date and time
            <input
              type="datetime-local"
              value={form.starts_at}
              onChange={(e) => update('starts_at', e.target.value)}
              required
            />
          </label>
          <div className="grid2">
            <label>
              Courts
              <input
                type="number"
                min="1"
                value={form.courts}
                onChange={(e) => update('courts', e.target.value)}
                required
              />
            </label>
            <label>
              Max players
              <input
                type="number"
                min="1"
                value={form.max_players}
                onChange={(e) => update('max_players', e.target.value)}
                required
              />
            </label>
            <label>
              Court cost (total, $)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.court_cost}
                onChange={(e) => update('court_cost', e.target.value)}
              />
            </label>
            <label>
              Shuttle cost (total, $)
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.shuttle_cost}
                onChange={(e) => update('shuttle_cost', e.target.value)}
              />
            </label>
          </div>
          {formError && <p className="error">{formError}</p>}
          <button className="primary">Create session</button>
        </form>
      )}

      {error && <p className="error">{error}</p>}
      {sessions === null && !error && <p>Loading…</p>}
      {sessions && sessions.length === 0 && <p>No sessions yet. Create the first one.</p>}
      <ul className="list">
        {sessions &&
          sessions.map((s) => (
            <li key={s.id}>
              <Link to={`/sessions/${s.id}`} className="card session-link">
                <strong>{s.title}</strong>
                <span>
                  {formatDate(s.starts_at)} · {s.venue}
                </span>
                <span>
                  {s.confirmed_count}/{s.max_players} players
                  {Number(s.waitlist_count) > 0 && ` · ${s.waitlist_count} on waitlist`}
                </span>
              </Link>
            </li>
          ))}
      </ul>
    </>
  );
}
