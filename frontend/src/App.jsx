import { useState, useEffect } from "react";

const API = "http://127.0.0.1:5000/api";

const emptyForm = {
  session_id: null,
  play_date: "",
  game_id: "",
  result: "",
  duration: "",
  notes: "",
  players: {},
};

function App() {
  const [sessions, setSessions] = useState([]);
  const [games, setGames] = useState([]);
  const [players, setPlayers] = useState([]);
  const [form, setForm] = useState(emptyForm);

  const [filters, setFilters] = useState({
    start: "",
    end: "",
    game_id: "",
    player_id: "",
  });
  const [report, setReport] = useState(null);

  useEffect(() => {
    loadGames();
    loadPlayers();
    loadSessions();
  }, []);

  function loadGames() {
    fetch(`${API}/games`).then((r) => r.json()).then(setGames);
  }
  function loadPlayers() {
    fetch(`${API}/players`).then((r) => r.json()).then(setPlayers);
  }
  function loadSessions() {
    fetch(`${API}/sessions`).then((r) => r.json()).then(setSessions);
  }

  function setField(name, value) {
    setForm((f) => ({ ...f, [name]: value }));
  }

  function togglePlayer(playerId) {
    setForm((f) => {
      const players = { ...f.players };
      if (players[playerId]) {
        delete players[playerId];
      } else {
        players[playerId] = { score: "", placement: "" };
      }
      return { ...f, players };
    });
  }

  function setPlayerField(playerId, field, value) {
    setForm((f) => ({
      ...f,
      players: {
        ...f.players,
        [playerId]: { ...f.players[playerId], [field]: value },
      },
    }));
  }

  function submitForm(e) {
    e.preventDefault();

    const playersArray = Object.entries(form.players).map(
      ([player_id, info]) => ({
        player_id: Number(player_id),
        score: info.score === "" ? null : Number(info.score),
        placement: info.placement === "" ? null : Number(info.placement),
      })
    );

    const body = {
      play_date: form.play_date,
      game_id: Number(form.game_id),
      result: form.result === "" ? null : form.result,
      duration: form.duration === "" ? null : Number(form.duration),
      notes: form.notes,
      players: playersArray,
    };

    const editing = form.session_id !== null;
    const url = editing ? `${API}/sessions/${form.session_id}` : `${API}/sessions`;
    const method = editing ? "PUT" : "POST";

    fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    })
      .then((r) => r.json())
      .then(() => {
        setForm(emptyForm);
        loadSessions();
      });
  }

  function editSession(s) {
    const players = {};
    s.players.forEach((p) => {
      players[p.player_id] = {
        score: p.score ?? "",
        placement: p.placement ?? "",
      };
    });
    setForm({
      session_id: s.session_id,
      play_date: s.play_date ? new Date(s.play_date).toISOString().slice(0, 10) : "",
      game_id: s.game_id,
      result: s.result ?? "",
      duration: s.duration ?? "",
      notes: s.notes ?? "",
      players,
    });
  }

  function deleteSession(id) {
    if (!window.confirm("Delete this session?")) return;
    fetch(`${API}/sessions/${id}`, { method: "DELETE" })
      .then((r) => r.json())
      .then(() => loadSessions());
  }

  function fmtDate(d) {
    if (!d) return "";
    return new Date(d).toLocaleDateString();
  }

  function setFilter(name, value) {
    setFilters((f) => ({ ...f, [name]: value }));
  }

  function runReport() {
    const qs = new URLSearchParams();
    if (filters.start) qs.append("start", filters.start);
    if (filters.end) qs.append("end", filters.end);
    if (filters.game_id) qs.append("game_id", filters.game_id);
    if (filters.player_id) qs.append("player_id", filters.player_id);

    fetch(`${API}/report?${qs.toString()}`)
      .then((r) => r.json())
      .then(setReport);
  }

  function fmtNum(v) {
    if (v === null || v === undefined) return "—";
    return Number(v).toFixed(2);
  }

  return (
    <div style={{ maxWidth: 800, margin: "20px auto", fontFamily: "sans-serif" }}>
      <h1>Board Game Play Log</h1>

      {/* add/edit */}
      <h2>{form.session_id === null ? "Log a new session" : "Edit session"}</h2>
      <form onSubmit={submitForm} style={{ border: "1px solid #ccc", padding: 16 }}>
        <div>
          <label>Date: </label>
          <input
            type="date"
            value={form.play_date}
            onChange={(e) => setField("play_date", e.target.value)}
            required
          />
        </div>

        <div>
          <label>Game: </label>
          <select
            value={form.game_id}
            onChange={(e) => setField("game_id", e.target.value)}
            required
          >
            <option value="">-- choose a game --</option>
            {games.map((g) => (
              <option key={g.game_id} value={g.game_id}>
                {g.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label>Result (co-op games only): </label>
          <select
            value={form.result}
            onChange={(e) => setField("result", e.target.value)}
          >
            <option value="">-- n/a --</option>
            <option value="win">win</option>
            <option value="loss">loss</option>
          </select>
        </div>

        <div>
          <label>Duration (min): </label>
          <input
            type="number"
            value={form.duration}
            onChange={(e) => setField("duration", e.target.value)}
          />
        </div>

        <div>
          <label>Notes: </label>
          <input
            type="text"
            style={{ width: 300 }}
            value={form.notes}
            onChange={(e) => setField("notes", e.target.value)}
          />
        </div>

        <fieldset style={{ marginTop: 10 }}>
          <legend>Players</legend>
          {players.map((p) => {
            const chosen = form.players[p.player_id];
            return (
              <div key={p.player_id}>
                <label>
                  <input
                    type="checkbox"
                    checked={!!chosen}
                    onChange={() => togglePlayer(p.player_id)}
                  />
                  {p.name}
                </label>
                {chosen && (
                  <span style={{ marginLeft: 8 }}>
                    score:
                    <input
                      type="number"
                      style={{ width: 60, margin: "0 8px" }}
                      value={chosen.score}
                      onChange={(e) =>
                        setPlayerField(p.player_id, "score", e.target.value)
                      }
                    />
                    place:
                    <input
                      type="number"
                      style={{ width: 60, marginLeft: 8 }}
                      value={chosen.placement}
                      onChange={(e) =>
                        setPlayerField(p.player_id, "placement", e.target.value)
                      }
                    />
                  </span>
                )}
              </div>
            );
          })}
        </fieldset>

        <button type="submit" style={{ marginTop: 10 }}>
          {form.session_id === null ? "Add session" : "Save changes"}
        </button>
        {form.session_id !== null && (
          <button type="button" onClick={() => setForm(emptyForm)} style={{ marginLeft: 8 }}>
            Cancel
          </button>
        )}
      </form>

      {/* session list */}
      <h2 style={{ marginTop: 30 }}>Logged sessions</h2>
      {sessions.length === 0 && <p>No sessions yet.</p>}
      {sessions.map((s) => (
        <div key={s.session_id} style={{ border: "1px solid #ddd", padding: 12, marginBottom: 10 }}>
          <strong>{s.game_name}</strong> — {fmtDate(s.play_date)}
          {s.result && <span> (group {s.result})</span>}
          {s.duration && <span> · {s.duration} min</span>}
          {s.notes && <div style={{ fontStyle: "italic" }}>{s.notes}</div>}
          <ul>
            {s.players.map((p) => (
              <li key={p.player_id}>
                {p.name}
                {p.placement != null && ` — place ${p.placement}`}
                {p.score != null && ` (${p.score} pts)`}
              </li>
            ))}
          </ul>
          <button onClick={() => editSession(s)}>Edit</button>
          <button onClick={() => deleteSession(s.session_id)} style={{ marginLeft: 8 }}>
            Delete
          </button>
        </div>
      ))}

      {/* report */}
      <h2 style={{ marginTop: 40, borderTop: "2px solid #333", paddingTop: 20 }}>
        Report
      </h2>
      <div style={{ border: "1px solid #ccc", padding: 16 }}>
        <div>
          <label>From: </label>
          <input
            type="date"
            value={filters.start}
            onChange={(e) => setFilter("start", e.target.value)}
          />
          <label style={{ marginLeft: 12 }}>To: </label>
          <input
            type="date"
            value={filters.end}
            onChange={(e) => setFilter("end", e.target.value)}
          />
        </div>

        <div style={{ marginTop: 8 }}>
          <label>Game: </label>
          {/* dropdown */}
          <select
            value={filters.game_id}
            onChange={(e) => setFilter("game_id", e.target.value)}
          >
            <option value="">-- any game --</option>
            {games.map((g) => (
              <option key={g.game_id} value={g.game_id}>
                {g.name}
              </option>
            ))}
          </select>

          <label style={{ marginLeft: 12 }}>Player: </label>
          <select
            value={filters.player_id}
            onChange={(e) => setFilter("player_id", e.target.value)}
          >
            <option value="">-- any player --</option>
            {players.map((p) => (
              <option key={p.player_id} value={p.player_id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <button onClick={runReport} style={{ marginTop: 12 }}>
          Run report
        </button>
      </div>
      
      {report && (
        <div style={{ marginTop: 16 }}>
          <h3>Statistics</h3>
          <ul>
            <li>Sessions: {report.stats.session_count}</li>
            <li>Average duration: {fmtNum(report.stats.avg_duration)} min</li>
            <li>Average complexity: {fmtNum(report.stats.avg_complexity)}</li>
            <li>Average score: {fmtNum(report.stats.avg_score)}</li>
          </ul>

          <h3>Wins per player</h3>
          {report.wins_per_player.length === 0 ? (
            <p>No wins in range.</p>
          ) : (
            <ul>
              {report.wins_per_player.map((w) => (
                <li key={w.name}>
                  {w.name}: {w.wins}
                </li>
              ))}
            </ul>
          )}

          <h3>Matching sessions ({report.sessions.length})</h3>
          {report.sessions.length === 0 ? (
            <p>No sessions match these filters.</p>
          ) : (
            <table border="1" cellPadding="6" style={{ borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Game</th>
                  <th>Result</th>
                  <th>Duration</th>
                  <th>Notes</th>
                </tr>
              </thead>
              <tbody>
                {report.sessions.map((s) => (
                  <tr key={s.session_id}>
                    <td>{fmtDate(s.play_date)}</td>
                    <td>{s.game_name}</td>
                    <td>{s.result ?? "—"}</td>
                    <td>{s.duration ?? "—"}</td>
                    <td>{s.notes ?? ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}

export default App;