// Public league results site: pokerleaguehero.com/grp/results/...
//
// Served through Firebase Hosting, which rewrites /grp/results and
// /grp/results/** to this
// function. Pages are rendered on the server from Firestore with the Admin
// SDK, so the website never exposes the database to the browser and shows
// no personal data (no emails, no birthdays). Hosting's CDN caches each page
// for a few minutes, so a busy night costs almost nothing.
//
// Routes:
//   /grp/results/                   current (or most recent) round
//   /grp/results/round/{seasonId}/  any round
//   /grp/results/game/{gameId}/     one league game's result
// (/grp/ itself is the app; old /grp/round|game links redirect here.)
//
// Club rule: the top 9 in a round's standings qualify for the round final.

const { onRequest } = require('firebase-functions/v2/https');

const QUALIFY = 9;
const BASE = '/grp/results';

module.exports = function makeGrpSite({ db, computeStandings, escape }) {
  async function load() {
    const [gSnap, pSnap, sSnap] = await Promise.all([
      db.collection('games').where('type', '==', 'league').get(),
      db.collection('players').get(),
      db.collection('seasons').get(),
    ]);
    const games = gSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
    // Only the public bits of each player ever leave this function.
    const players = pSnap.docs.map((d) => ({ id: d.id, displayName: (d.data().displayName || d.id).trim() }));
    const seasons = sSnap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .filter((s) => games.some((g) => g.seasonId === s.id))
      .sort((a, b) => String(b.startDate || b.id).localeCompare(String(a.startDate || a.id)));
    return { games, players, seasons };
  }

  const fmt = (n) => Number(n || 0).toLocaleString('en-GB');
  const money = (n) => `£${fmt(n)}`;
  const niceDate = (iso) => {
    if (!iso) return '';
    const d = new Date(`${iso}T12:00:00Z`);
    return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Europe/London' });
  };

  function page({ title, body }) {
    return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(title)} · GRP Berkhamsted</title>
<meta name="description" content="Greene Room Poker, Berkhamsted: league standings and results.">
<link rel="icon" href="/grp-icon.png">
<style>
:root{--bg:#062815;--panel:rgba(20,163,123,.08);--line:rgba(20,163,123,.22);--text:#e6f6ee;--muted:#9fd8bf;--gold:#f5d77a;--green:#1ec890}
*{box-sizing:border-box}html{background:#020a06}
body{margin:0;min-height:100vh;color:var(--text);font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Inter,Helvetica,Arial,sans-serif;
background:radial-gradient(ellipse at top,#0a3d1f 0%,#062815 40%,#020a06 100%) fixed}
a{color:var(--green);text-decoration:none}a:hover{text-decoration:underline}
.wrap{max-width:760px;margin:0 auto;padding:28px 16px 48px}
.kick{font:700 11px/1 ui-monospace,Menlo,Consolas,monospace;letter-spacing:3px;color:var(--green);text-transform:uppercase}
h1{margin:10px 0 4px;font:900 clamp(34px,8vw,52px)/1 Impact,"Arial Black",sans-serif;letter-spacing:.5px;color:var(--gold);text-transform:uppercase}
h2{margin:30px 0 10px;font:700 12px ui-monospace,Menlo,Consolas,monospace;letter-spacing:2.5px;color:#c9a227;text-transform:uppercase;display:flex;align-items:center;gap:10px}
h2:after{content:"";flex:1;height:1px;background:#c9a227;opacity:.45}
.sub{color:var(--muted);font-size:14px;margin:0}
table{width:100%;border-collapse:collapse;font-size:15px}
th{text-align:left;font:700 10.5px ui-monospace,Menlo,Consolas,monospace;letter-spacing:1.5px;color:var(--muted);padding:6px 8px;border-bottom:1px solid var(--line);text-transform:uppercase}
td{padding:9px 8px;border-bottom:1px solid var(--line)}
tr:nth-child(even) td{background:var(--panel)}
.num{text-align:right;font-family:ui-monospace,Menlo,Consolas,monospace;white-space:nowrap}
.rk{width:34px;font-family:ui-monospace,Menlo,Consolas,monospace;color:var(--muted)}
.r1{color:var(--gold);font-weight:800}.r2{color:#d9dee3;font-weight:800}.r3{color:#d99a5b;font-weight:800}
.name{font-weight:650}
.cut td{border-bottom:2px dashed #c9a227}
.cutnote{font:700 10.5px ui-monospace,Menlo,Consolas,monospace;letter-spacing:1.5px;color:#c9a227;margin-top:6px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}
.card{display:block;background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px;color:var(--text)}
.card:hover{border-color:var(--green);text-decoration:none}
.card .t{font-weight:700}.card .m{color:var(--muted);font-size:13px;margin-top:3px}
.pill{display:inline-block;font:700 10px ui-monospace,Menlo,Consolas,monospace;letter-spacing:1.5px;color:#020a06;background:var(--gold);border-radius:4px;padding:2px 6px;margin-left:6px;vertical-align:2px}
.stats{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px}
.stat{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px;text-align:center}
.stat b{display:block;font:800 22px ui-monospace,Menlo,Consolas,monospace}.stat span{color:var(--muted);font-size:12px}
.rounds{display:flex;flex-wrap:wrap;gap:8px}
.rounds a{border:1px solid var(--line);border-radius:999px;padding:6px 12px;font-size:13px}
.rounds a.on{background:var(--gold);color:#020a06;border-color:var(--gold);font-weight:700}
.back{display:inline-block;margin-bottom:14px;font-size:14px}
footer{margin-top:40px;padding-top:14px;border-top:1px solid var(--line);color:var(--muted);font-size:12.5px}
@media (max-width:520px){.hide-sm{display:none}td,th{padding-left:6px;padding-right:6px}}
</style></head><body><div class="wrap">${body}
<footer>Greene Room Poker, Berkhamsted · Updated automatically after every game</footer>
</div></body></html>`;
  }

  function seasonBits(season, games, players) {
    const sGames = games.filter((g) => g.seasonId === season.id).sort((a, b) => (a.gameNumber || 0) - (b.gameNumber || 0));
    const standings = computeStandings(sGames, players);
    const regular = sGames.filter((g) => !g.isFinal);
    const final = sGames.find((g) => g.isFinal);
    return { sGames, standings, regular, final };
  }

  function nameMap(players) {
    const m = Object.fromEntries(players.map((p) => [p.id, p.displayName]));
    return (pid) => m[pid] || pid;
  }

  function renderRound(season, data) {
    const { games, players, seasons } = data;
    const nameOf = nameMap(players);
    const { sGames, standings, regular, final } = seasonBits(season, games, players);
    const totalGames = season.totalGames || sGames.length;
    const qualifiersSet = !final && regular.length >= totalGames - 1;
    const showCut = !final && standings.length > QUALIFY;

    const rows = standings.map((r, i) => {
      const cls = r.rank <= 3 ? `r${r.rank}` : '';
      const cut = showCut && i === QUALIFY - 1 ? ' class="cut"' : '';
      return `<tr${cut}><td class="rk ${cls}">${r.rank}</td><td class="name">${escape(r.displayName)}</td>
<td class="num hide-sm">${r.gamesPlayed}</td><td class="num"><b>${fmt(r.total)}</b></td></tr>`;
    }).join('');

    const gameCards = sGames.slice().reverse().map((g) => {
      const winner = (g.finishOrder || [])[0];
      return `<a class="card" href="${BASE}/game/${encodeURIComponent(g.id)}/">
<div class="t">${g.isFinal ? 'The Final' : `Game ${g.gameNumber}`}${g.isFinal ? '<span class="pill">FINAL</span>' : ''}</div>
<div class="m">${escape(niceDate(g.date))}</div>
<div class="m">${winner ? `Won by ${escape(nameOf(winner))}` : 'Result pending'} · ${(g.attendees || []).length} players</div></a>`;
    }).join('');

    const pots = sGames.reduce((a, g) => a + (g.pot || 0), 0);
    const kos = sGames.reduce((a, g) => a + (g.knockouts || []).filter((k) => k.knocker).length, 0);
    const rebuys = sGames.reduce((a, g) => a + (g.totalRebuys || 0), 0);
    const players_ = new Set(sGames.flatMap((g) => g.attendees || [])).size;

    const roundLinks = seasons.map((s) => `<a href="${BASE}/round/${encodeURIComponent(s.id)}/"${s.id === season.id ? ' class="on"' : ''}>${escape(s.name || s.id)}</a>`).join('');

    const body = `<div class="kick">GRP Berkhamsted · League</div>
<h1>${escape(season.name || season.id)}</h1>
<p class="sub">${regular.length} of ${Math.max(totalGames - 1, regular.length)} league games played${final ? ' · final played' : ''}${season.status === 'complete' ? ' · round complete' : ''}</p>
<h2>Standings</h2>
${standings.length ? `<table><thead><tr><th></th><th>Player</th><th class="num hide-sm">Played</th><th class="num">Points</th></tr></thead><tbody>${rows}</tbody></table>
${showCut ? `<div class="cutnote">${qualifiersSet ? 'TOP 9 QUALIFY FOR THE FINAL' : 'TOP 9 AT THE END OF THE ROUND QUALIFY FOR THE FINAL'}</div>` : ''}` : '<p class="sub">No games yet.</p>'}
<h2>Games</h2><div class="cards">${gameCards || '<p class="sub">No games yet.</p>'}</div>
<h2>The round in numbers</h2>
<div class="stats"><div class="stat"><b>${sGames.length}</b><span>games</span></div>
<div class="stat"><b>${players_}</b><span>players</span></div>
<div class="stat"><b>${kos}</b><span>knockouts</span></div>
<div class="stat"><b>${rebuys}</b><span>rebuys</span></div>
<div class="stat"><b>${money(pots)}</b><span>in pots</span></div></div>
${seasons.length > 1 ? `<h2>Rounds</h2><div class="rounds">${roundLinks}</div>` : ''}`;
    return page({ title: season.name || season.id, body });
  }

  function renderGame(game, data) {
    const { players, seasons } = data;
    const nameOf = nameMap(players);
    const season = seasons.find((s) => s.id === game.seasonId);
    const pays = game.payouts || {};
    const pts = game.pointsAwarded || {};
    const kos = {};
    (game.knockouts || []).forEach((k) => { if (k.knocker) kos[k.knocker] = (kos[k.knocker] || 0) + 1; });
    const order = (game.finishOrder || []).filter(Boolean);
    const rows = order.map((pid, i) => {
      const place = i + 1;
      const cls = place <= 3 ? `r${place}` : '';
      const pay = pays[String(place)];
      return `<tr><td class="rk ${cls}">${place}</td><td class="name">${escape(nameOf(pid))}</td>
<td class="num hide-sm">${kos[pid] || ''}</td><td class="num">${pay ? money(pay) : ''}</td>
${game.isFinal ? '' : `<td class="num">${pts[pid] ? fmt(pts[pid]) : ''}</td>`}</tr>`;
    }).join('');
    const body = `<a class="back" href="${BASE}/round/${encodeURIComponent(game.seasonId)}/">← ${escape(season?.name || 'Back to the round')}</a>
<div class="kick">GRP Berkhamsted · ${game.isFinal ? 'Round final' : `League game ${game.gameNumber}`}</div>
<h1>${game.isFinal ? 'The Final' : `Game ${game.gameNumber}`}</h1>
<p class="sub">${escape(niceDate(game.date))} · ${(game.attendees || []).length} players${game.pot ? ` · ${money(game.pot)} pot` : ''}${game.totalRebuys ? ` · ${game.totalRebuys} rebuys` : ''}</p>
<h2>Result</h2>
<table><thead><tr><th></th><th>Player</th><th class="num hide-sm">KOs</th><th class="num">Won</th>${game.isFinal ? '' : '<th class="num">Points</th>'}</tr></thead>
<tbody>${rows || '<tr><td colspan="5">Result pending</td></tr>'}</tbody></table>`;
    return page({ title: game.isFinal ? 'The Final' : `Game ${game.gameNumber}`, body });
  }

  function notFound() {
    return page({ title: 'Not found', body: `<div class="kick">GRP Berkhamsted</div><h1>Not found</h1>
<p class="sub">That page doesn't exist. <a href="${BASE}/">Back to the league</a></p>` });
  }

  return onRequest({ region: 'europe-west2', memory: '256MiB', maxInstances: 5 }, async (req, res) => {
    try {
      const path = req.path.replace(/\/+$/, '') || '/';
      // ['grp', 'results', ...] -> [...]
      const all = path.split('/').filter(Boolean);
      if (all[0] !== 'grp' || all[1] !== 'results') { res.redirect(302, `${BASE}/`); return; }
      const parts = ['results', ...all.slice(2)];
      const data = await load();
      let html;
      let status = 200;
      if (parts.length === 1) {
        const current = data.seasons.find((s) => s.status === 'active') || data.seasons[0];
        html = current ? renderRound(current, data) : notFound();
      } else if (parts[1] === 'round' && parts[2]) {
        const s = data.seasons.find((x) => x.id === decodeURIComponent(parts[2]));
        if (s) html = renderRound(s, data); else { html = notFound(); status = 404; }
      } else if (parts[1] === 'game' && parts[2]) {
        const g = data.games.find((x) => x.id === decodeURIComponent(parts[2]));
        if (g) html = renderGame(g, data); else { html = notFound(); status = 404; }
      } else { html = notFound(); status = 404; }
      // Browser 1 min, CDN 5 min: fresh within minutes of a game being saved.
      res.set('Cache-Control', 'public, max-age=60, s-maxage=300');
      res.status(status).send(html);
    } catch (e) {
      console.error('[grpSite]', e);
      res.status(500).send('Something went wrong loading the league. Try again in a minute.');
    }
  });
};
