const $ = id => document.getElementById(id);
const uid = () => globalThis.crypto?.randomUUID?.() || Date.now() + '-' + Math.random().toString(36).slice(2);
const P = N.map((_, i) => [70 + (i % 6) * 142 + (Math.floor(i / 6) % 2 ? 10 : 0), 68 + Math.floor(i / 6) * 123]);
const STANDALONE = Boolean(window.__FG3_STANDALONE__) || location.protocol === 'file:' || location.protocol === 'about:' || location.href.startsWith('data:');

const STARS = Array.from({ length: 190 }, (_, i) => ({
  x: (i * 197.31 + 13) % 850,
  y: (i * 83.77 + 29) % 518,
  r: i % 11 === 0 ? 1.45 : i % 4 === 0 ? 0.9 : 0.55,
  o: i % 7 === 0 ? 0.72 : 0.34
}));

const ICONS = {
  build: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M5 12h14"/></svg>',
  loyal: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z"/></svg>',
  hub: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15 9 22 9.5 16.5 14 18.2 21 12 17.3 5.8 21 7.5 14 2 9.5 9 9 12 2"/></svg>',
  influence: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>',
  cash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/></svg>',
  tech: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L4 6v6c0 5.5 3.8 9.7 8 11 4.2-1.3 8-5.5 8-11V6l-8-4z"/><path d="M9 12l2 2 4-4"/></svg>',
  hero: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 5-6 8-6s6.5 2 8 6"/></svg>',
  diplo: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 11l3-3a2 2 0 0 0-3-3l-3 3"/><path d="M8 13l-3 3a2 2 0 0 0 3 3l3-3"/><path d="M9 15l6-6"/></svg>',
  move: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M13 6l6 6-6 6"/></svg>',
  attack: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 17.5L3 6V3h3l11.5 11.5"/><path d="M13 19l6-6"/><path d="M16 16l4 4"/><path d="M19 21l2-2"/></svg>'
};

let s, events = [], selected = 16, destination = null, deployUnits = 3;
let busy = false, notice = 'Select a planet to issue an immediate order.';
let pending = [], syncing = false;
let hoverTarget = null, lastBattle = null, lastBattleAt = null;
let dragState = null, suppressNextClick = false;

const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const wait = ms => new Promise(r => setTimeout(r, $('speed').value === 'Instant' ? 0 : $('speed').value === 'Fast' ? ms / 3 : ms));

function local() {
  try { localStorage.setItem('fg3-audit', JSON.stringify({ s, events, pending })); }
  catch { $('sync').textContent = 'Local storage full — export history'; }
}

function record(kind, detail, f = actor(s), round = s.round) {
  const event = {
    campaign_id: s.id,
    seq: ++s.seq,
    round,
    actor: F[f] || 'System',
    kind,
    detail,
    snapshot: copy(s),
    recorded_at: new Date().toISOString()
  };
  events.push(event);
  if (!STANDALONE) pending.push(event);
  local();
  flush();
  return event;
}

async function flush() {
  if (STANDALONE) {
    $('sync').textContent = '● Saved locally (browser)';
    $('sync').style.color = '#62e1a6';
    return;
  }
  if (syncing || !pending.length) return;
  syncing = true;
  let ok = true;
  try {
    while (pending.length) {
      const batch = pending.slice(0, 12);
      const r = await fetch('/api/events', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(batch) });
      if (!r.ok) throw Error(await r.text());
      pending.splice(0, batch.length);
      local();
    }
  } catch {
    ok = false;
  } finally {
    syncing = false;
    $('sync').textContent = ok ? '● History synced' : 'History offline · locally queued (' + pending.length + ')';
    $('sync').style.color = ok ? '#62e1a6' : '#f4cc7e';
  }
}

function defaultUnits(originIdx) {
  return Math.max(1, (s?.p[originIdx]?.fleet || 1) - 2);
}

function setDestination(j) {
  destination = j;
  hoverTarget = null;
  if (j !== null && s?.p[selected]) {
    deployUnits = Math.min(Math.max(1, defaultUnits(selected)), Math.max(1, s.p[selected].fleet));
  }
}

function actionCostMeta(a) {
  const t = a.type;
  const ap = ['deploy', 'hub', 'tech', 'hero'].includes(t) ? (t === 'deploy' && s.p[a.j]?.owner === 3 ? 1 : 2) : 1;
  const cost = { build: 4, loyal: 2, hub: 6, tech: 5, hero: 6, cash: -3, influence: 2 }[t] ?? 0;
  return { ap, cost };
}

function actionDisabledReason(a) {
  if (s.winner !== null) return 'Ended';
  if (actor(s) !== 3) return 'AI turn';
  if (busy) return 'Wait…';
  const p = s.p[a.i];
  const { ap, cost } = actionCostMeta(a);
  if (a.type === 'hub' && p?.hub) return 'Already hub';
  if (a.type === 'hub' && p && !stable(p)) return 'Needs stable';
  if (a.type === 'loyal' && p?.loyalty === 100) return 'Max 100%';
  if (a.type === 'tech' && s.tech[3]) return 'Owned ✓';
  if (a.type === 'hero' && s.heroes[3]) return s.used[3] ? 'Used turn' : 'Active ✓';
  if (s.ap < ap) return 'Need ' + ap + ' AP';
  if (s.credits[3] < cost) return 'Need ' + cost + ' CR';
  return '';
}

function actionButton(label, sublabel, icon, a, cls = '') {
  const valid = !busy && actor(s) === 3 && quote(s, 3, a);
  const { ap, cost } = actionCostMeta(a);
  const reason = valid ? '' : actionDisabledReason(a);
  const costTxt = cost < 0 ? '+' + Math.abs(cost) + ' CR' : cost > 0 ? cost + ' CR' : 'Free';
  return '<button class="action-btn ' + cls + '" ' + (valid ? '' : 'disabled') +
    ' data-action="' + esc(JSON.stringify(a)) + '" title="' + esc(reason || sublabel) + '">' +
    '<span class="action-btn-top">' + (ICONS[icon] || '') + '<span>' + label + '</span></span>' +
    '<span class="action-meta"><span>' + esc(reason || sublabel) + '</span>' +
    '<span class="cost-pill">' + ap + ' AP · ' + costTxt + '</span></span></button>';
}

function modBreakdown(state, f, i, attack, n, isCapBonus = false) {
  const parts = ['Ships ' + n];
  if (f === 0 && attack && n >= 4) parts.push('Empire +1');
  if (f === 2) parts.push('Mando +' + (attack ? 1 : 2));
  if (state.tech[f]) parts.push('Cruisers +1');
  if (f !== 4 && !supply(state, f).includes(i)) parts.push('Cut −2');
  if (state.heroes[f] && !state.used[f]) parts.push('Cmdr +2');
  if (isCapBonus) parts.push('Capital +1');
  return parts;
}

function computeWinOdds(state, f, i, j, n) {
  const q = state.p[j];
  const enemy = q.owner;
  const def = q.fleet;
  if (def === 0) {
    const ab = strength(state, f, i, true, n);
    return { winPct: 100, ab, db: 0, attParts: modBreakdown(state, f, i, true, n), defParts: ['Undefended'] };
  }
  const ab = strength(state, f, i, true, n);
  const capBonus = capital[enemy] === j && stable(q);
  const db = strength(state, enemy, j, false, def) + (capBonus ? 1 : 0);
  const ways = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];
  let wins = 0;
  for (let aSum = 2; aSum <= 12; aSum++) {
    for (let dSum = 2; dSum <= 12; dSum++) {
      if (ab + aSum > db + dSum) wins += ways[aSum] * ways[dSum];
    }
  }
  return {
    winPct: Math.round((wins / 1296) * 100),
    ab,
    db,
    attParts: modBreakdown(state, f, i, true, n),
    defParts: modBreakdown(state, enemy, j, false, def, capBonus)
  };
}

function arcPath(cx, cy, r, frac) {
  const clamped = Math.max(0.01, Math.min(0.999, frac));
  const a0 = -Math.PI / 2;
  const a1 = a0 + clamped * Math.PI * 2;
  const x0 = cx + r * Math.cos(a0), y0 = cy + r * Math.sin(a0);
  const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
  const large = clamped > 0.5 ? 1 : 0;
  return 'M ' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A ' + r + ' ' + r + ' 0 ' + large + ' 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1);
}

function shortenSegment(x1, y1, x2, y2, padStart = 29, padEnd = 33) {
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len, uy = dy / len;
  return { x1: x1 + ux * padStart, y1: y1 + uy * padStart, x2: x2 - ux * padEnd, y2: y2 - uy * padEnd, len, angle: Math.atan2(dy, dx) * 180 / Math.PI };
}

function svgPoint(clientX, clientY) {
  const rect = $('map').getBoundingClientRect();
  return [((clientX - rect.left) / (rect.width || 1)) * 850, ((clientY - rect.top) / (rect.height || 1)) * 518];
}

function buildArrowParts(i, j, opts = {}) {
  const [ax, ay] = P[i], [bx, by] = P[j];
  const seg = shortenSegment(ax, ay, bx, by, 30, 35);
  const q = s.p[j];
  const isMove = q.owner === 3;
  const blocked = !isMove && pact(s, 3, q.owner);
  const color = blocked ? '#8c9cb0' : isMove ? '#62e1a6' : '#f4c66a';
  const marker = blocked ? 'url(#arrow-muted)' : isMove ? 'url(#arrow-move)' : 'url(#arrow-invade)';
  const units = s.p[i].fleet > 0 ? Math.max(1, Math.min(s.p[i].fleet, opts.units ?? defaultUnits(i))) : 0;
  const mx = (seg.x1 + seg.x2) / 2;
  const isHoriz = Math.abs(by - ay) < 24;
  const my = (seg.y1 + seg.y2) / 2 + (isHoriz ? -19 : 0);

  let badge = blocked ? 'TRUCE' : (isMove ? 'MOVE ' + units : 'INVADE ' + units);
  if (!isMove && !blocked && units >= 1) {
    const odds = computeWinOdds(s, 3, i, j, units);
    badge += ' · ' + odds.winPct + '%';
  }
  const pillW = Math.max(66, badge.length * 6.3 + 14);
  const op = opts.preview ? 0.82 : 1;

  const line = '<g opacity="' + op + '" pointer-events="none">' +
    '<line x1="' + seg.x1 + '" y1="' + seg.y1 + '" x2="' + seg.x2 + '" y2="' + seg.y2 + '" stroke="' + color + '" stroke-width="' + (opts.preview ? 6 : 8) + '" stroke-opacity="0.18" stroke-linecap="round"/>' +
    '<line x1="' + seg.x1 + '" y1="' + seg.y1 + '" x2="' + seg.x2 + '" y2="' + seg.y2 + '" stroke="' + color + '" stroke-width="' + (opts.preview ? 2.5 : 3.2) + '" stroke-dasharray="8 6" class="route-dash" marker-end="' + marker + '"/>' +
    '</g>';

  const badgeEl = '<g opacity="' + op + '" pointer-events="none" transform="translate(' + mx + ',' + my + ')">' +
    '<rect x="' + (-pillW / 2) + '" y="-10.5" width="' + pillW + '" height="21" rx="10.5" fill="#081220" stroke="' + color + '" stroke-width="1.4"/>' +
    '<text x="0" y="3.5" text-anchor="middle" fill="' + color + '" font-size="10" font-weight="800" letter-spacing="0.03em">' + esc(badge) + '</text>' +
    '</g>';

  return { line, badge: badgeEl };
}

function updatePreviewLayer() {
  const lineLayer = $('preview-line-layer');
  const badgeLayer = $('preview-badge-layer');
  if (!lineLayer || !badgeLayer || !s) return;
  const f = actor(s);
  const can = !busy && f === 3 && s.winner === null;
  const own = s.p[selected]?.owner === 3;
  let lines = '';
  let badges = '';

  if (dragState?.moved && can && s.p[dragState.i]?.owner === 3) {
    const [sx, sy] = P[dragState.i];
    const [cx, cy] = dragState.cur;
    const hit = nearestPlanet(cx, cy, 44);
    if (hit !== null && near(dragState.i).includes(hit)) {
      const parts = buildArrowParts(dragState.i, hit, { preview: true, units: defaultUnits(dragState.i) });
      lines += parts.line;
      badges += parts.badge;
    } else {
      const seg = shortenSegment(sx, sy, cx, cy, 29, 6);
      lines += '<line x1="' + seg.x1 + '" y1="' + seg.y1 + '" x2="' + seg.x2 + '" y2="' + seg.y2 + '" stroke="#62e1a6" stroke-width="3" stroke-dasharray="7 5" class="route-dash" marker-end="url(#arrow-move)" pointer-events="none"/>';
    }
  } else {
    if (destination !== null && can && own && near(selected).includes(destination)) {
      const parts = buildArrowParts(selected, destination, { units: deployUnits });
      lines += parts.line;
      badges += parts.badge;
    }
    if (hoverTarget !== null && hoverTarget !== destination && can && own && near(selected).includes(hoverTarget)) {
      const parts = buildArrowParts(selected, hoverTarget, { preview: true, units: defaultUnits(selected) });
      lines += parts.line;
      badges += parts.badge;
    }
  }

  lineLayer.innerHTML = lines;
  badgeLayer.innerHTML = badges;
}

function nearestPlanet(x, y, maxDist = 42) {
  let best = null, bestD = maxDist;
  for (let i = 0; i < P.length; i++) {
    const d = Math.hypot(P[i][0] - x, P[i][1] - y);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}

function renderApPips(ap, previewCost = 0) {
  return '<span class="ap-pips" aria-label="' + ap + ' of 4 action points">' +
    Array.from({ length: 4 }, (_, i) => {
      let cls = 'ap-pip';
      if (i < ap) cls += (previewCost > 0 && i >= ap - previewCost) ? ' preview' : ' full';
      return '<i class="' + cls + '"></i>';
    }).join('') + '</span>';
}

function renderStatusBar() {
  const f = actor(s);
  const can = !busy && f === 3 && s.winner === null;
  const own = s.p[selected]?.owner === 3;
  let leftHtml = '';

  if (s.winner !== null) {
    leftHtml = '<strong style="color:' + C[s.winner] + '">Campaign ended · ' + esc(F[s.winner]) + ' victorious</strong>';
  } else if (f !== 3) {
    leftHtml = '<div class="step-guide"><span class="chip active" style="color:' + C[f] + '"><i class="chip-dot"></i>' + esc(F[f]) + ' acting</span><span>' + esc(notice) + '</span></div>';
  } else if (can && own) {
    const step1 = '<span class="step-pill done"><i class="step-num">✓</i>Origin: ' + esc(N[selected]) + '</span>';
    if (destination !== null) {
      const q = s.p[destination];
      const act = q.owner === 3 ? 'Move (1 AP)' : 'Invade (2 AP)';
      leftHtml = '<div class="step-guide">' + step1 + '<span class="step-arrow">→</span>' +
        '<span class="step-pill done"><i class="step-num">✓</i>Target: ' + esc(N[destination]) + '</span>' +
        '<span class="step-arrow">→</span>' +
        '<span class="step-pill active"><i class="step-num">3</i>' + act + ' · ' + deployUnits + ' ships</span>' +
        '<button type="button" class="ghost-btn" id="clear-dest" style="padding:3px 8px;font-size:12px">Clear target ×</button></div>';
    } else {
      leftHtml = '<div class="step-guide">' + step1 + '<span class="step-arrow">→</span>' +
        '<span class="step-pill active"><i class="step-num">2</i>Click a highlighted neighbor (or drag) to pick target</span>' +
        '<span class="step-arrow">→</span>' +
        '<span class="step-pill"><i class="step-num">3</i>Launch</span></div>';
    }
  } else {
    leftHtml = '<div class="step-guide"><span class="step-pill active"><i class="step-num">i</i>Inspecting ' + esc(N[selected]) + ' (' + esc(F[s.p[selected].owner]) + ')</span>' +
      '<button type="button" class="ghost-btn" id="jump-home" style="padding:3px 8px;font-size:12px">Back to my planet</button></div>';
  }

  let rightHtml = '';
  if (lastBattle) {
    const b = lastBattle;
    const outcome = b.win ? 'Captured ' + N[lastBattleAt] : 'Repelled at ' + N[lastBattleAt];
    rightHtml = '<div class="battle-banner"><b>Last battle:</b> ' +
      '<span style="color:' + C[b.attacker] + '">' + esc(F[b.attacker]) + '</span> ' +
      '<span class="die">' + b.attackDice[0] + '</span><span class="die">' + b.attackDice[1] + '</span> ' +
      '(' + b.attackTotal + ') vs ' +
      '<span style="color:' + C[b.defender] + '">' + esc(F[b.defender]) + '</span> ' +
      '<span class="die">' + b.defenseDice[0] + '</span><span class="die">' + b.defenseDice[1] + '</span> ' +
      '(' + b.defenseTotal + ') · ' + esc(outcome) + ' · losses ' + b.losses.join('/') + '</div>';
  }

  $('status').innerHTML = leftHtml + rightHtml;
  if ($('clear-dest')) $('clear-dest').onclick = () => { setDestination(null); render(); };
  if ($('jump-home')) $('jump-home').onclick = () => {
    const home = owned(s, 3)[0];
    if (home !== undefined) { selected = home; setDestination(null); render(); }
  };
}

function render() {
  if (!s) return;
  const f = actor(s);
  const st = stats(s, 3);
  const p = s.p[selected];
  const sp = supply(s, p.owner);
  const can = !busy && f === 3 && s.winner === null;
  const ord = Array.from({ length: 4 }, (_, i) => (3 + s.round - 1 + i) % 4);
  const own = p.owner === 3;
  const q = destination !== null && own && near(selected).includes(destination) ? s.p[destination] : null;
  const previewAp = q ? (q.owner === 3 ? 1 : 2) : 0;

  $('hud').innerHTML =
    '<div class="hud-item"><small>Round</small><b>' + s.round + '/30</b></div>' +
    '<div class="hud-item"><small>Credits</small><b>' + s.credits[3] + ' <span style="font-size:12px;color:#93a8c3">CR</span></b></div>' +
    '<div class="hud-item"><small>Action points</small><b>' + (f === 3 ? s.ap + '/4' : '—') + '</b>' + (f === 3 ? renderApPips(s.ap, previewAp) : '') + '</div>' +
    '<div class="hud-item"><small>Net income</small><b style="color:' + (st.net >= 0 ? '#62e1a6' : '#f06e7e') + '">' + (st.net >= 0 ? '+' : '') + st.net + '</b></div>';

  $('turn').innerHTML = ord.map((a, i) =>
    '<span class="chip ' + (i === s.index ? 'active' : i < s.index ? 'done' : '') + '" style="color:' + C[a] + '">' +
    '<i class="chip-dot"></i>' + F[a] + (i < s.index ? ' ✓' : '') + '</span>'
  ).join('');

  $('standings').innerHTML = F.slice(0, 4).map((n, i) => {
    const t = stats(s, i);
    const perks = [];
    if (s.tech[i]) perks.push('Cruisers');
    if (s.heroes[i]) perks.push(s.used[i] ? 'Cmdr (used)' : 'Cmdr');
    return '<div class="faction" style="--c:' + C[i] + '">' +
      '<b><span style="color:' + C[i] + '">' + n + '</span>' + (perks.length ? '<span class="muted" style="font-size:10px;font-weight:500">' + perks.join(' · ') + '</span>' : '') + '</b>' +
      '<small>' + t.worlds + ' worlds · ' + t.fleet + ' ships · ' + s.credits[i] + ' CR</small>' +
      '<div class="bar"><i style="width:' + Math.min(100, (t.stable / 13) * 100) + '%;background:' + C[i] + '"></i></div>' +
      '<small>' + t.stable + '/13 stable & supplied</small></div>';
  }).join('');

  const supplyCache = F.map((_, fi) => fi === 4 ? [] : supply(s, fi));
  const validTargets = can && own ? near(selected) : [];

  const defs =
    '<defs>' +
    C.map((c, i) =>
      '<radialGradient id="pl' + i + '" cx="36%" cy="32%" r="72%">' +
      '<stop offset="0%" stop-color="#ffffff" stop-opacity="0.35"/>' +
      '<stop offset="28%" stop-color="' + c + '" stop-opacity="0.92"/>' +
      '<stop offset="100%" stop-color="#111d30"/>' +
      '</radialGradient>'
    ).join('') +
    '<marker id="arrow-move" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M1,1 L11,6 L1,11 L3.5,6 Z" fill="#62e1a6"/></marker>' +
    '<marker id="arrow-invade" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M1,1 L11,6 L1,11 L3.5,6 Z" fill="#f4c66a"/></marker>' +
    '<marker id="arrow-muted" viewBox="0 0 12 12" refX="9" refY="6" markerWidth="7" markerHeight="7" orient="auto"><path d="M1,1 L11,6 L1,11 L3.5,6 Z" fill="#8c9cb0"/></marker>' +
    '</defs>';

  const starsHtml = STARS.map(st =>
    '<circle cx="' + st.x.toFixed(1) + '" cy="' + st.y.toFixed(1) + '" r="' + st.r + '" fill="#b7cae3" opacity="' + st.o + '"/>'
  ).join('');

  const edgesHtml = E.map(([a, b]) => {
    const isFromOrigin = a === selected || b === selected;
    const other = a === selected ? b : a;
    const ownLine = s.p[a].owner === s.p[b].owner && s.p[a].owner !== 4;
    let stroke = ownLine ? C[s.p[a].owner] : '#4c627c';
    let width = ownLine ? 1.4 : 1;
    let opacity = validTargets.length ? 0.19 : 0.36;
    let dash = ownLine ? '' : 'stroke-dasharray="4 5"';

    if (isFromOrigin && validTargets.includes(other)) {
      const targetP = s.p[other];
      const blocked = targetP.owner !== 3 && pact(s, 3, targetP.owner);
      stroke = blocked ? '#7f8fa3' : targetP.owner === 3 ? '#62e1a6' : '#f4c66a';
      width = 2.2;
      opacity = 0.72;
      dash = blocked ? 'stroke-dasharray="3 6"' : 'stroke-dasharray="6 5"';
    } else if (isFromOrigin) {
      stroke = '#c7d9ec';
      width = 1.8;
      opacity = 0.6;
    }

    return '<line x1="' + P[a][0] + '" y1="' + P[a][1] + '" x2="' + P[b][0] + '" y2="' + P[b][1] +
      '" stroke="' + stroke + '" stroke-width="' + width + '" opacity="' + opacity + '" ' + dash + '/>';
  }).join('');

  const planetsHtml = s.p.map((pl, i) => {
    const [x, y] = P[i];
    const sel = i === selected;
    const isDest = destination === i && own && validTargets.includes(i);
    const isTarget = validTargets.includes(i);
    const isMoveTarget = isTarget && pl.owner === 3;
    const isBlockedTarget = isTarget && pl.owner !== 3 && pact(s, 3, pl.owner);
    const unsup = pl.owner !== 4 && !supplyCache[pl.owner].includes(i);
    const isCap = capital.includes(i);
    const dimmed = validTargets.length > 0 && !sel && !isTarget;

    let extras = '';

    // Ambient faction aura
    extras += '<circle cx="' + x + '" cy="' + y + '" r="' + (sel ? 42 : 30) + '" fill="' + C[pl.owner] + '" opacity="' + (sel ? 0.16 : dimmed ? 0.04 : 0.09) + '"/>';

    // Target rings (clearly distinguishing Move vs Invade vs Locked Target)
    if (isTarget) {
      const tColor = isBlockedTarget ? '#8c9cb0' : isMoveTarget ? '#62e1a6' : '#f4c66a';
      extras += '<circle cx="' + x + '" cy="' + y + '" r="' + (isDest ? 35 : 32) + '" fill="none" stroke="' + tColor +
        '" stroke-width="' + (isDest ? 3 : 2) + '" stroke-dasharray="' + (isDest ? '6 3' : '5 4') +
        '" class="' + (isDest ? 'origin-spin' : 'target-pulse') + '"/>';
    }

    // Selected / Origin animated reticle
    if (sel) {
      const oColor = own ? '#62e1a6' : '#ffffff';
      extras += '<circle cx="' + x + '" cy="' + y + '" r="35" fill="none" stroke="' + oColor + '" stroke-width="2.2" stroke-dasharray="8 5" class="origin-spin"/>';
      if (isDest === false) {
        const label = own ? 'ORIGIN' : 'INSPECT';
        const bw = own ? 48 : 54;
        extras += '<g transform="translate(' + x + ',' + (y - 43) + ')">' +
          '<rect x="' + (-bw / 2) + '" y="-8.5" width="' + bw + '" height="16" rx="8" fill="#081321" stroke="' + oColor + '" stroke-width="1.3"/>' +
          '<text x="0" y="2.8" text-anchor="middle" fill="' + oColor + '" font-size="9" font-weight="800" letter-spacing="0.08em">' + label + '</text></g>';
      }
    }

    // Locked Target badge above planet
    if (isDest) {
      const tColor = isBlockedTarget ? '#8c9cb0' : isMoveTarget ? '#62e1a6' : '#f4c66a';
      const tLabel = isBlockedTarget ? 'TRUCE' : isMoveTarget ? 'MOVE TO' : 'TARGET';
      const bw = 54;
      extras += '<g transform="translate(' + x + ',' + (y - 43) + ')">' +
        '<rect x="' + (-bw / 2) + '" y="-8.5" width="' + bw + '" height="16" rx="8" fill="#081321" stroke="' + tColor + '" stroke-width="1.4"/>' +
        '<text x="0" y="2.8" text-anchor="middle" fill="' + tColor + '" font-size="9" font-weight="800" letter-spacing="0.08em">' + tLabel + '</text></g>';
    }

    // Subtle loyalty arc when < 100%
    if (pl.owner !== 4 && pl.loyalty < 100) {
      const lColor = pl.loyalty >= 60 ? '#62e1a6' : pl.loyalty >= 25 ? '#f4c66a' : '#f06e7e';
      extras += '<path d="' + arcPath(x, y, 27.5, pl.loyalty / 100) + '" fill="none" stroke="' + lColor + '" stroke-width="2.4" stroke-linecap="round" opacity="0.88"/>';
    }

    // Syndicate diplomatic influence arc on neutral planets
    if (pl.owner === 4 && pl.influence[3] > 0) {
      extras += '<path d="' + arcPath(x, y, 27.5, pl.influence[3] / 100) + '" fill="none" stroke="#62e1a6" stroke-width="3" stroke-linecap="round"/>';
    }

    // Contested dashed outer indicator
    if (!stable(pl) && pl.owner !== 4) {
      extras += '<circle cx="' + x + '" cy="' + y + '" r="30.5" fill="none" stroke="#eb9d5a" stroke-width="1.2" stroke-dasharray="2.5 3.5" opacity="0.85"/>';
    }

    // Planet core circle
    const ringStroke = sel ? '#ffffff' : isDest ? '#fff6d1' : C[pl.owner];
    extras += '<circle class="planet-ring" cx="' + x + '" cy="' + y + '" r="' + (sel ? 24.5 : 22) + '" fill="url(#pl' + pl.owner + ')" stroke="' + ringStroke + '" stroke-width="' + (sel || isDest ? 2.6 : 1.9) + '"/>';

    // Capital inner crest
    if (isCap) {
      extras += '<circle cx="' + x + '" cy="' + y + '" r="' + (sel ? 20.5 : 18) + '" fill="none" stroke="#ffffff" stroke-opacity="0.32" stroke-width="1"/>';
    }

    // Supply cut corner warning badge (positioned clear of outer target ring)
    if (unsup) {
      extras += '<g transform="translate(' + (x + 25) + ',' + (y - 23) + ')">' +
        '<circle r="7.5" fill="#2c1607" stroke="#eb9d5a" stroke-width="1.4"/>' +
        '<text y="3.5" text-anchor="middle" fill="#ffd29d" font-size="10.5" font-weight="900">!</text></g>';
    }

    // Planet fleet count
    extras += '<text x="' + x + '" y="' + (y + 6.5) + '" text-anchor="middle" fill="#ffffff" font-size="18.5" font-weight="800">' + pl.fleet + '</text>';

    // Planet name label with subtle halo so dashed lines never cut across text
    const displayName = N[i] + (pl.hub ? ' ★' : '');
    extras += '<text class="planet-label" x="' + x + '" y="' + (y + 43) + '" text-anchor="middle" fill="' + (sel || isDest ? '#ffffff' : C[pl.owner]) + '" font-size="12.5" font-weight="' + (sel || isDest ? '800' : '600') + '">' + esc(displayName) + '</text>';

    // Compact action micro-label on valid target (only when not already locked as dest)
    if (isTarget && !isDest) {
      const mColor = isBlockedTarget ? '#9aa9bc' : isMoveTarget ? '#62e1a6' : '#f4c66a';
      const mTxt = isBlockedTarget ? 'TRUCE' : isMoveTarget ? 'MOVE' : 'INVADE';
      extras += '<text class="planet-label" x="' + x + '" y="' + (y - 36) + '" text-anchor="middle" fill="' + mColor + '" font-size="9" font-weight="800" letter-spacing="0.06em" opacity="0.92">' + mTxt + '</text>';
    }

    return '<g class="planet" data-planet="' + i + '" role="button" tabindex="0" aria-label="' + esc(N[i] + ', ' + F[pl.owner] + ', ' + pl.fleet + ' ships') + '" style="color:' + C[pl.owner] + ';opacity:' + (dimmed ? 0.56 : 1) + '">' +
      '<title>' + esc(N[i] + ' · ' + F[pl.owner] + ' · ' + pl.fleet + ' ships · ' + pl.loyalty + '% loyalty · ' + pl.income + ' CR/round') + '</title>' +
      '<circle cx="' + x + '" cy="' + y + '" r="38" fill="transparent"/>' +
      extras + '</g>';
  }).join('');

  $('map').innerHTML = defs + starsHtml + edgesHtml + '<g id="preview-line-layer"></g>' + planetsHtml + '<g id="preview-badge-layer"></g><g id="fx-layer"></g>';
  updatePreviewLayer();

  // Planet interactions: click, keyboard, hover preview, and drag-to-deploy
  for (const node of $('map').querySelectorAll('[data-planet]')) {
    const i = +node.dataset.planet;
    const onSelect = () => {
      if (suppressNextClick) { suppressNextClick = false; return; }
      if (can && s.p[selected].owner === 3 && near(selected).includes(i)) {
        if (destination === i && s.p[i].owner === 3) {
          // Clicking a locked friendly target a second time switches origin to it smoothly
          selected = i;
          setDestination(null);
        } else {
          setDestination(i);
        }
        render();
      } else {
        selected = i;
        setDestination(null);
        render();
      }
    };
    node.onclick = onSelect;
    node.ondblclick = () => {
      selected = i;
      setDestination(null);
      render();
    };
    node.onkeydown = e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); }
    };
    node.onpointerenter = () => {
      if (can && own && near(selected).includes(i)) {
        hoverTarget = i;
        updatePreviewLayer();
      }
    };
    node.onpointerleave = () => {
      if (hoverTarget === i) {
        hoverTarget = null;
        updatePreviewLayer();
      }
    };
    node.onpointerdown = e => {
      if (e.button !== 0 || !can || s.p[i].owner !== 3) return;
      const [sx, sy] = svgPoint(e.clientX, e.clientY);
      dragState = { i, startX: sx, startY: sy, cur: [sx, sy], moved: false };
    };
  }

  // Side Panel
  const ownerBadges = [];
  if (capital.includes(selected)) ownerBadges.push('<span class="badge good">Capital</span>');
  if (p.hub) ownerBadges.push('<span class="badge good">★ Hub</span>');
  if (p.owner !== 4) {
    ownerBadges.push(sp.includes(selected) ? '<span class="badge good">Supplied</span>' : '<span class="badge bad">Supply cut −2</span>');
    ownerBadges.push(stable(p) ? '<span class="badge">Stable</span>' : '<span class="badge warn">Contested</span>');
  } else {
    ownerBadges.push('<span class="badge">Neutral</span>');
  }

  let transferHtml = '';
  if (own && q) {
    const isMove = q.owner === 3;
    const isBlocked = !isMove && pact(s, 3, q.owner);
    const hasShips = p.fleet > 0;
    const maxN = Math.max(1, p.fleet);
    deployUnits = hasShips ? Math.max(1, Math.min(p.fleet, Math.round(deployUnits || defaultUnits(selected)))) : 0;
    const validDeploy = hasShips && can && quote(s, 3, { type: 'deploy', i: selected, j: destination, n: deployUnits });
    const leave2 = hasShips ? Math.max(1, p.fleet - 2) : 0;
    const half = hasShips ? Math.max(1, Math.ceil(p.fleet / 2)) : 0;

    let oddsHtml = '';
    if (!hasShips) {
      oddsHtml = '<div class="odds-box"><small style="color:#ffd985">No ships stationed on ' + esc(N[selected]) + '. Build or move ships here first.</small></div>';
    } else if (!isMove && !isBlocked) {
      const odds = computeWinOdds(s, 3, selected, destination, deployUnits);
      const oddsColor = odds.winPct >= 70 ? '#62e1a6' : odds.winPct >= 45 ? '#f4c66a' : '#f06e7e';
      oddsHtml = '<div class="odds-box">' +
        '<div class="odds-header"><span>Win chance (2d6 each)</span><span id="odds-pct" style="color:' + oddsColor + '">' + odds.winPct + '%</span></div>' +
        '<div class="odds-bar"><i id="odds-att-bar" class="odds-bar-att" style="width:' + odds.winPct + '%"></i><i class="odds-bar-def"></i></div>' +
        '<div id="odds-bd" class="odds-breakdown">' +
          '<span>Att ' + odds.ab + ' (' + esc(odds.attParts.join(', ')) + ')</span>' +
          '<span>Def ' + odds.db + ' (' + esc(odds.defParts.join(', ')) + ')</span>' +
        '</div>' +
      '</div>';
    } else if (isBlocked) {
      oddsHtml = '<div class="odds-box" style="border-color:rgba(240,110,126,0.4)"><small style="color:#ff9eaa">Active truce prevents attacking ' + esc(F[q.owner]) + '.</small></div>';
    }

    transferHtml = '<div class="transfer-card ' + (isMove ? 'move' : 'invade') + '">' +
      '<div class="route-pair">' +
        '<div class="route-node"><small>Origin</small><b style="color:' + C[p.owner] + '">' + esc(N[selected]) + '</b><span id="origin-left-lbl">' + p.fleet + ' → ' + (p.fleet - deployUnits) + ' left</span></div>' +
        '<div class="route-arrow-box">→</div>' +
        '<div class="route-node"><small>Target</small><b style="color:' + C[q.owner] + '">' + esc(N[destination]) + '</b><span>' + q.fleet + ' ' + (isMove ? 'friendly' : esc(F[q.owner])) + '</span></div>' +
      '</div>' +
      (hasShips ? '<div class="ship-controls">' +
        '<div class="ship-row">' +
          '<input id="units-range" type="range" min="1" max="' + maxN + '" value="' + deployUnits + '" aria-label="Ships to send">' +
          '<input id="units" type="number" min="1" max="' + maxN + '" value="' + deployUnits + '" aria-label="Ship count">' +
        '</div>' +
        '<div class="presets">' +
          '<button type="button" class="preset-btn" data-preset="1">1</button>' +
          '<button type="button" class="preset-btn" data-preset="' + leave2 + '">Leave 2 (' + leave2 + ')</button>' +
          '<button type="button" class="preset-btn" data-preset="' + half + '">Half (' + half + ')</button>' +
          '<button type="button" class="preset-btn" data-preset="' + maxN + '">All (' + maxN + ')</button>' +
        '</div>' +
      '</div>' : '') +
      oddsHtml +
      '<button id="deploy" class="' + (isMove ? 'primary' : 'danger-btn') + '" ' + (validDeploy ? '' : 'disabled') + '>' +
        (isMove ? '↗ Move ' + deployUnits + (deployUnits === 1 ? ' ship' : ' ships') + ' · 1 AP' : '⚔ Invade with ' + deployUnits + (deployUnits === 1 ? ' ship' : ' ships') + ' · 2 AP') +
      '</button>' +
      '<div class="row" style="gap:6px">' +
        '<button type="button" id="swap-origin" class="ghost-btn" style="flex:1;font-size:12px;padding:6px 8px">⇄ Switch origin to ' + esc(N[destination]) + '</button>' +
        '<button type="button" id="cancel-dest" class="ghost-btn" style="font-size:12px;padding:6px 10px">Cancel</button>' +
      '</div>' +
    '</div>';
  }

  let targetsHtml = '';
  if (own && !q) {
    const adj = near(selected);
    targetsHtml = '<h3><span>Fleet deployment · Pick target</span><span class="muted" style="font-weight:500">step 2</span></h3>' +
      '<div class="target-grid">' + adj.map(i => {
        const tp = s.p[i];
        const isMove = tp.owner === 3;
        const blocked = !isMove && pact(s, 3, tp.owner);
        const cls = blocked ? 'is-pact' : isMove ? 'is-move' : 'is-invade';
        const tag = blocked ? 'Truce' : isMove ? 'Move · 1 AP' : 'Invade · 2 AP';
        const col = blocked ? '#8c9cb0' : isMove ? '#62e1a6' : '#f4c66a';
        return '<button type="button" class="target-chip ' + cls + '" data-pick-target="' + i + '" ' + (can ? '' : 'disabled') + '>' +
          '<span style="min-width:0"><b style="color:' + C[tp.owner] + '">' + esc(N[i]) + '</b><small style="color:' + col + '">' + tag + '</small></span>' +
          '<span style="font-weight:800;font-variant-numeric:tabular-nums">' + tp.fleet + '</span></button>';
      }).join('') + '</div>';
  }

  let localActions = '';
  if (own) {
    localActions = '<h3>Planet orders</h3><div class="actions">' +
      actionButton('Build +2', '+2 ships', 'build', { type: 'build', i: selected }) +
      actionButton('Loyalty +15', 'Stability', 'loyal', { type: 'loyal', i: selected }) +
      actionButton('Supply hub', 'Extend supply network', 'hub', { type: 'hub', i: selected }, 'actionwide') +
      '</div>';
  } else if (p.owner === 4) {
    const inf = p.influence[3] || 0;
    localActions = '<h3>Diplomatic takeover</h3>' +
      '<div class="metric" style="padding:8px 10px"><div class="row" style="justify-content:space-between"><small>Syndicate influence</small><b style="font-size:14px">' + inf + '/100</b></div>' +
      '<div class="bar"><i style="width:' + Math.min(100, inf) + '%;background:#62e1a6"></i></div></div>' +
      '<div class="actions">' + actionButton('Influence +35', 'Win planet peacefully', 'influence', { type: 'influence', i: selected }, 'actionwide') + '</div>';
  } else {
    const launchFrom = near(selected).filter(j => s.p[j].owner === 3);
    if (launchFrom.length) {
      localActions = '<h3>Adjacent launch points</h3><div class="target-grid">' +
        launchFrom.map(j =>
          '<button type="button" class="target-chip is-invade" data-launch-from="' + j + '" ' + (can ? '' : 'disabled') + '>' +
          '<span><b style="color:#62e1a6">' + esc(N[j]) + '</b><small style="color:#f4c66a">Attack from here</small></span>' +
          '<span style="font-weight:800">' + s.p[j].fleet + '</span></button>'
        ).join('') + '</div>';
    }
  }

  const loyaltyColor = p.loyalty >= 60 ? '#62e1a6' : p.loyalty >= 25 ? '#f4c66a' : '#f06e7e';
  const activePacts = s.pacts.filter(x => x.until >= s.round && [x.a, x.b].includes(3)).length;

  $('panel').innerHTML =
    '<div class="panel-head">' +
      '<div class="planet-title">' +
        '<div class="planet-orb" style="--c:' + C[p.owner] + '">' + p.fleet + '</div>' +
        '<div style="min-width:0"><h2>' + esc(N[selected]) + '</h2><div class="badges">' + ownerBadges.join('') + '</div></div>' +
      '</div>' +
    '</div>' +
    '<div class="metrics">' +
      '<div class="metric"><small>Fleet</small><b>' + p.fleet + '</b></div>' +
      '<div class="metric"><small>Loyalty</small><b>' + p.loyalty + '%</b><div class="bar"><i style="width:' + p.loyalty + '%;background:' + loyaltyColor + '"></i></div></div>' +
      '<div class="metric"><small>Income</small><b>' + p.income + '<span style="font-size:11px;color:#93a8c3"> CR</span></b></div>' +
    '</div>' +
    transferHtml +
    targetsHtml +
    localActions +
    '<h3>Faction orders</h3>' +
    '<div class="actions">' +
      actionButton('Smuggle', 'Syndicate', 'cash', { type: 'cash' }) +
      actionButton('Cruisers', '+1 power', 'tech', { type: 'tech' }) +
      actionButton('Commander', '+2 / round', 'hero', { type: 'hero' }) +
      '<button type="button" class="action-btn" id="diplomacy" ' + (can ? '' : 'disabled') + '>' +
        '<span class="action-btn-top">' + ICONS.diplo + '<span>Diplomacy</span></span>' +
        '<span class="action-meta"><span>Truce/trade</span><span class="cost-pill">' + (activePacts ? activePacts + ' active' : '1 AP') + '</span></span></button>' +
    '</div>' +
    '<button class="primary end" id="end" ' + (can ? '' : 'disabled') + '>' +
      (s.winner !== null ? 'Campaign complete' : f === 3 ? 'End turn · ' + s.ap + ' AP left' : F[f] + ' acting…') +
    '</button>';

  // Bind panel actions
  $('panel').querySelectorAll('[data-action]').forEach(b => b.onclick = () => player(JSON.parse(b.dataset.action)));

  $('panel').querySelectorAll('[data-pick-target]').forEach(b => {
    const t = +b.dataset.pickTarget;
    b.onclick = () => { setDestination(t); render(); };
    b.onpointerenter = () => { hoverTarget = t; updatePreviewLayer(); };
    b.onpointerleave = () => { if (hoverTarget === t) { hoverTarget = null; updatePreviewLayer(); } };
  });

  $('panel').querySelectorAll('[data-launch-from]').forEach(b => {
    b.onclick = () => {
      const origin = +b.dataset.launchFrom;
      const target = selected;
      selected = origin;
      setDestination(target);
      render();
    };
  });

  if ($('deploy')) {
    const range = $('units-range');
    const num = $('units');
    const syncUnits = val => {
      if (p.fleet <= 0) return;
      const clamped = Math.max(1, Math.min(p.fleet, Math.round(Number(val) || 1)));
      deployUnits = clamped;
      render();
    };
    if (range) {
      range.oninput = () => {
        deployUnits = Math.max(1, Math.min(p.fleet, Number(range.value)));
        num.value = deployUnits;
        updatePreviewLayer();
        const isMove = q.owner === 3;
        $('deploy').textContent = isMove
          ? '↗ Move ' + deployUnits + (deployUnits === 1 ? ' ship' : ' ships') + ' · 1 AP'
          : '⚔ Invade with ' + deployUnits + (deployUnits === 1 ? ' ship' : ' ships') + ' · 2 AP';
        $('deploy').disabled = !can || !quote(s, 3, { type: 'deploy', i: selected, j: destination, n: deployUnits });
        if ($('origin-left-lbl')) $('origin-left-lbl').textContent = p.fleet + ' → ' + (p.fleet - deployUnits) + ' left';
        if (!isMove && $('odds-pct') && !pact(s, 3, q.owner)) {
          const odds = computeWinOdds(s, 3, selected, destination, deployUnits);
          const oddsColor = odds.winPct >= 70 ? '#62e1a6' : odds.winPct >= 45 ? '#f4c66a' : '#f06e7e';
          $('odds-pct').textContent = odds.winPct + '%';
          $('odds-pct').style.color = oddsColor;
          $('odds-att-bar').style.width = odds.winPct + '%';
          $('odds-bd').innerHTML = '<span>Att ' + odds.ab + ' (' + esc(odds.attParts.join(', ')) + ')</span><span>Def ' + odds.db + ' (' + esc(odds.defParts.join(', ')) + ')</span>';
        }
        renderStatusBar();
      };
      range.onchange = () => render();
    }
    if (num) num.onchange = () => syncUnits(num.value);
    $('panel').querySelectorAll('[data-preset]').forEach(b => {
      b.onclick = () => syncUnits(b.dataset.preset);
    });
    $('deploy').onclick = () => player({ type: 'deploy', i: selected, j: destination, n: deployUnits });
  }

  if ($('swap-origin')) {
    $('swap-origin').onclick = () => { selected = destination; setDestination(null); render(); };
  }
  if ($('cancel-dest')) {
    $('cancel-dest').onclick = () => { setDestination(null); render(); };
  }

  $('end').onclick = endPlayer;
  $('diplomacy').onclick = diplomacy;

  renderStatusBar();

  $('log').textContent = events.slice().reverse().map(e =>
    '#' + e.seq + ' R' + e.round + ' · ' + e.actor + ' · ' + (e.detail.text || e.kind)
  ).join('\n');
}

// Global pointer move/up for drag-to-deploy
window.addEventListener('pointermove', e => {
  if (!dragState) return;
  const pt = svgPoint(e.clientX, e.clientY);
  dragState.cur = pt;
  if (!dragState.moved && Math.hypot(pt[0] - dragState.startX, pt[1] - dragState.startY) > 12) {
    dragState.moved = true;
    selected = dragState.i;
    setDestination(null);
  }
  if (dragState.moved) updatePreviewLayer();
});

window.addEventListener('pointerup', e => {
  if (!dragState) return;
  const st = dragState;
  dragState = null;
  if (st.moved) {
    const pt = svgPoint(e.clientX, e.clientY);
    const hit = nearestPlanet(pt[0], pt[1], 44);
    suppressNextClick = true;
    setTimeout(() => { suppressNextClick = false; }, 120);
    if (hit !== null && near(st.i).includes(hit)) {
      selected = st.i;
      setDestination(hit);
    }
    render();
  }
});

// Keyboard shortcuts
window.addEventListener('keydown', e => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || !$('modal').hidden) return;
  if (e.key === 'Escape' && destination !== null) {
    setDestination(null);
    render();
  } else if (e.key === 'Enter' && destination !== null && !busy && actor(s) === 3 && s.p[selected]?.owner === 3) {
    e.preventDefault();
    player({ type: 'deploy', i: selected, j: destination, n: deployUnits });
  } else if ((e.key === 'e' || e.key === 'E') && !busy && actor(s) === 3 && s.winner === null) {
    endPlayer();
  }
});

async function perform(f, a, decision) {
  if (!quote(s, f, a)) return false;
  if (a.type === 'deploy') {
    const [x, y] = P[a.i], [xx, yy] = P[a.j];
    const angle = Math.atan2(yy - y, xx - x) * 180 / Math.PI;
    const duration = $('speed').value === 'Fast' ? 0.22 : $('speed').value === 'Instant' ? 0.001 : 0.62;
    const fx = $('fx-layer') || $('map');
    fx.insertAdjacentHTML('beforeend',
      '<line x1="' + x + '" y1="' + y + '" x2="' + xx + '" y2="' + yy + '" stroke="' + C[f] + '" stroke-width="3" opacity="0.5" stroke-dasharray="6 4"/>' +
      '<g><animateTransform attributeName="transform" type="translate" from="' + x + ' ' + y + '" to="' + xx + ' ' + yy + '" dur="' + duration + 's" fill="freeze"/>' +
      '<g transform="rotate(' + angle.toFixed(1) + ')"><polygon points="12,0 -9,-7 -4,0 -9,7" fill="' + C[f] + '" stroke="#ffffff" stroke-width="1.4"/></g></g>'
    );
    await wait(640);
  }
  const d = apply(s, f, a);
  if (!d) return false;
  if (decision) d.ai = decision;
  record('action', d, f);
  notice = d.text + (d.battle ? ' · ' + d.battle.attackTotal + ' vs ' + d.battle.defenseTotal + ' · losses ' + d.battle.losses.join(' / ') : '');
  if (d.battle) {
    lastBattle = d.battle;
    lastBattleAt = a.j;
  }
  render();
  if (d.battle) {
    const [x, y] = P[a.j];
    const fx = $('fx-layer') || $('map');
    const col = d.battle.win ? '#62e1a6' : '#f06e7e';
    fx.insertAdjacentHTML('beforeend',
      '<circle cx="' + x + '" cy="' + y + '" r="14" fill="none" stroke="#ffd991" stroke-width="5" opacity="0.95">' +
        '<animate attributeName="r" from="12" to="68" dur="0.7s" fill="freeze"/>' +
        '<animate attributeName="opacity" from="1" to="0" dur="0.7s" fill="freeze"/></circle>' +
      '<circle cx="' + x + '" cy="' + y + '" r="10" fill="none" stroke="' + col + '" stroke-width="3" opacity="0.9">' +
        '<animate attributeName="r" from="10" to="50" dur="0.55s" fill="freeze"/>' +
        '<animate attributeName="opacity" from="1" to="0" dur="0.55s" fill="freeze"/></circle>' +
      '<g transform="translate(' + x + ',' + (y - 54) + ')">' +
        '<rect x="-42" y="-10" width="84" height="20" rx="10" fill="#081220" stroke="' + col + '" stroke-width="1.5"/>' +
        '<text y="3.5" text-anchor="middle" fill="' + col + '" font-size="10.5" font-weight="800">' + (d.battle.win ? 'CAPTURED!' : 'REPELLED') + '</text>' +
      '</g>'
    );
  }
  await wait(d.battle ? 900 : 250);
  return true;
}

async function player(a) {
  if (busy || actor(s) !== 3 || !quote(s, 3, a)) return;
  busy = true;
  try {
    await perform(3, a);
    if (a.type === 'deploy') {
      selected = a.j;
      setDestination(null);
    }
  } finally {
    busy = false;
    render();
  }
}

function finishTurn() {
  const f = actor(s), r = s.round;
  record('turn_end', { text: F[f] + ' ends turn', unusedAP: s.ap }, f, r);
  const rows = advance(s);
  if (rows) {
    record('settlement', { text: 'Round ' + r + ' settlement', rows }, 4, r);
    if (s.winner !== null) record('game_end', { text: F[s.winner] + ' wins', winner: s.winner }, 4, r);
  }
  record('turn_start', { text: F[actor(s)] + ' begins turn' }, actor(s), s.round);
}

async function run() {
  busy = true;
  try {
    while (s.winner === null && (actor(s) !== 3 || !owned(s, 3).length)) {
      const f = actor(s);
      notice = F[f] + ' is planning…';
      render();
      await wait(280);
      while (s.ap > 0 && owned(s, f).length) {
        const opt = choose(s, f);
        if (!opt) break;
        if (!await perform(f, opt.a, { reason: opt.reason, score: opt.score, alternatives: opt.alternatives })) break;
      }
      finishTurn();
    }
  } finally {
    busy = false;
    notice = s.winner === null ? 'Your turn · choose an origin planet and act.' : 'Campaign complete';
    render();
    flush();
  }
}

async function endPlayer() {
  if (busy || actor(s) !== 3 || s.winner !== null) return;
  finishTurn();
  await run();
}

function modal(html) {
  $('dialog').innerHTML = html + '<div class="row" style="margin-top:14px;justify-content:flex-end"><button id="close">Close</button></div>';
  $('modal').hidden = false;
  $('close').onclick = () => $('modal').hidden = true;
}

function diplomacy() {
  const rivals = [0, 1, 2].filter(f => owned(s, f).length);
  const pacts = s.pacts.filter(x => x.until >= s.round && [x.a, x.b].includes(3));
  modal(
    '<h2>Diplomacy</h2>' +
    '<p class="muted">Offer a three-round truce or a mutually profitable trade agreement (+2 CR/round).</p>' +
    '<div class="row" style="margin:10px 0">' +
      '<label>Faction <select id="rival">' + rivals.map(f => '<option value="' + f + '">' + F[f] + '</option>').join('') + '</select></label>' +
      '<label>Offer CR <input id="offer" type="number" min="0" max="' + s.credits[3] + '" value="0" style="width:76px"></label>' +
    '</div>' +
    '<div class="row"><button id="truce" class="primary">Propose truce</button><button id="trade">Trade agreement</button></div>' +
    (pacts.length ? '<div style="margin-top:12px;font-size:12px" class="muted">' + pacts.map(x => esc(x.type + ' with ' + F[x.a === 3 ? x.b : x.a] + ' through R' + x.until)).join('<br>') + '</div>' : '')
  );
  for (const t of ['truce', 'trade']) {
    $(t).onclick = () => {
      const a = { type: t, j: +$('rival').value, offer: +$('offer').value };
      if (!quote(s, 3, a)) { notice = 'Agreement unavailable or unaffordable.'; render(); return; }
      $('modal').hidden = true;
      player(a);
    };
  }
}

function start() {
  s = fresh(uid());
  events = [];
  selected = 16;
  setDestination(null);
  lastBattle = null;
  record('campaign_start', { text: 'New campaign · Syndicate / Hard / 24 planets', settings: { player: 3, difficulty: 'Hard', rounds: 30, planets: 24 } }, 4);
  record('turn_start', { text: 'Syndicate begins turn' }, 3);
  render();
}

$('new').onclick = () => {
  if (busy) return;
  modal('<h2>New campaign?</h2><p class="muted">Your previous campaign remains in the archive.</p><button id="confirm" class="primary">Start campaign</button>');
  $('confirm').onclick = () => { $('modal').hidden = true; start(); };
};

$('save').onclick = () => {
  local();
  flush();
  notice = STANDALONE ? 'Campaign saved in browser storage.' : 'Campaign saved locally; cloud synchronization requested.';
  render();
};

$('load').onclick = async () => {
  if (busy) return;
  if (STANDALONE) {
    try {
      const v = JSON.parse(localStorage.getItem('fg3-audit'));
      if (v?.s?.version === 3) {
        s = v.s; events = v.events || []; selected = owned(s, 3)[0] ?? 16; setDestination(null);
        notice = 'Loaded local browser save.'; render(); return;
      }
    } catch {}
    modal('<h2>Load save</h2><p class="muted">No local save found yet. Play or click Save first.</p>');
    return;
  }
  try {
    const r = await fetch('/api/campaigns');
    if (!r.ok) throw Error();
    const list = await r.json();
    modal('<h2>Saved campaigns</h2>' + list.map(x => '<p><button data-load="' + esc(x.id) + '">Round ' + x.round + ' · ' + esc(x.status) + ' · ' + esc(x.updated_at.slice(0, 16)) + '</button></p>').join(''));
    $('dialog').querySelectorAll('[data-load]').forEach(b => b.onclick = async () => {
      const r2 = await fetch('/api/campaign?id=' + encodeURIComponent(b.dataset.load));
      if (!r2.ok) return;
      const v = await r2.json();
      s = v.state; events = v.events; selected = owned(s, 3)[0] ?? 16; setDestination(null);
      $('modal').hidden = true; local(); render(); await run();
    });
  } catch {
    notice = 'Cloud unavailable; current local campaign is retained.';
    render();
  }
};

$('export').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ state: s, events }, null, 2)], { type: 'application/json' }));
  a.download = 'fractured-galaxy-' + s.id + '.json';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};

$('concede').onclick = () => {
  if (busy || s.winner !== null) return;
  modal('<h2>Concede campaign?</h2><button id="confirm" class="danger-btn">Concede</button>');
  $('confirm').onclick = () => {
    s.winner = [0, 1, 2].filter(f => owned(s, f).length).sort((a, b) => stats(s, b).stable - stats(s, a).stable || stats(s, b).fleet - stats(s, a).fleet)[0] ?? 4;
    record('concession', { text: 'Syndicate concedes; ' + F[s.winner] + ' wins', winner: s.winner }, 3);
    $('modal').hidden = true;
    render();
  };
};

$('help').onclick = () => modal(
  '<h2>Rules & Controls</h2>' +
  '<p><strong>Origin → Target:</strong> Click one of your planets (<em>ORIGIN</em>), then click any highlighted adjacent planet (<em>TARGET</em>)—or simply <strong>drag a line</strong> from your planet to an adjacent planet. Use the slider or presets to choose ships, inspect the 2d6 win chance bar, and launch!</p>' +
  '<p><strong>Turn & AP:</strong> Four AP per faction. Move = 1 AP, Invade = 2 AP. Battles roll 2d6 per side plus fleet and modifiers; ties favor defenders. Keep 2 ships on contested worlds.</p>' +
  '<p><strong>Supply & Victory:</strong> Stable = 2+ rounds and 60+ loyalty. Hubs supply connected friendly worlds (capitals are hubs). Two unsupplied rounds cause attrition. Income pays once per round; upkeep is 1 CR per 4 ships rounded up. Hold 13 stable supplied worlds for two consecutive rounds, eliminate rivals, or lead score at round 30.</p>' +
  '<p class="muted">Shortcuts: <b>Esc</b> clears target · <b>Enter</b> launches locked order · <b>E</b> ends turn.</p>'
);

// ============================================================
// Minimizable Floating Improvement Scratch Pad
// ============================================================
(function initScratchPad() {
  const NOTES_KEY = 'fg3_improvement_scratchpad_v1';
  const OPEN_KEY = 'fg3_improvement_scratchpad_open_v1';

  const defaultNotes = [
    { id: 'seed-1', tag: 'GUI/UX', text: 'Make origin → target planet selection clearer and more graphical.', done: false }
  ];

  const loadNotes = () => {
    try {
      const raw = localStorage.getItem(NOTES_KEY);
      if (!raw) return defaultNotes;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : defaultNotes;
    } catch { return defaultNotes; }
  };

  const saveNotes = items => {
    try { localStorage.setItem(NOTES_KEY, JSON.stringify(items)); } catch {}
  };

  const loadOpen = () => {
    try { return localStorage.getItem(OPEN_KEY) === 'true'; } catch { return false; }
  };

  const saveOpen = val => {
    try { localStorage.setItem(OPEN_KEY, String(val)); } catch {}
  };

  let notes = loadNotes();
  let isOpen = loadOpen();

  const card = $('pad-card');
  const toggle = $('pad-toggle');
  const minBtn = $('pad-min');
  const copyBtn = $('pad-copy');
  const form = $('pad-form');
  const tagEl = $('pad-tag');
  const inputEl = $('pad-input');
  const listEl = $('pad-list');
  const emptyEl = $('pad-empty');
  const badgeEl = $('pad-badge');
  const headCountEl = $('pad-head-count');

  function syncOpen() {
    card.hidden = !isOpen;
    toggle.setAttribute('aria-expanded', String(isOpen));
  }

  function renderNotes() {
    const openCount = notes.filter(n => !n.done).length;
    badgeEl.textContent = String(openCount);
    headCountEl.textContent = openCount + '/' + notes.length;
    emptyEl.hidden = notes.length > 0;
    listEl.innerHTML = '';

    for (const note of notes) {
      const li = document.createElement('li');
      li.className = 'pad-item';

      const lbl = document.createElement('label');
      const cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!note.done;
      cb.onchange = () => { note.done = cb.checked; saveNotes(notes); renderNotes(); };

      const wrap = document.createElement('span');
      wrap.style.minWidth = '0';
      const tag = document.createElement('span');
      tag.className = 'pad-tag';
      tag.textContent = note.tag || 'Idea';
      const txt = document.createElement('span');
      txt.className = 'pad-text' + (note.done ? ' done' : '');
      txt.textContent = note.text;
      wrap.appendChild(tag);
      wrap.appendChild(txt);

      lbl.appendChild(cb);
      lbl.appendChild(wrap);

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'pad-del';
      del.textContent = '×';
      del.setAttribute('aria-label', 'Delete note');
      del.onclick = () => { notes = notes.filter(x => x.id !== note.id); saveNotes(notes); renderNotes(); };

      li.appendChild(lbl);
      li.appendChild(del);
      listEl.appendChild(li);
    }
  }

  toggle.onclick = () => {
    isOpen = !isOpen;
    saveOpen(isOpen);
    syncOpen();
    if (isOpen) inputEl.focus();
  };
  minBtn.onclick = () => { isOpen = false; saveOpen(false); syncOpen(); };

  form.onsubmit = e => {
    e.preventDefault();
    const text = inputEl.value.trim();
    if (!text) return;
    notes.unshift({ id: 'n-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6), tag: tagEl.value, text, done: false });
    saveNotes(notes);
    inputEl.value = '';
    renderNotes();
  };

  copyBtn.onclick = async () => {
    const md = notes.map(n => '- [' + (n.done ? 'x' : ' ') + '] **[' + n.tag + ']** ' + n.text).join('\n');
    try { await navigator.clipboard.writeText(md); }
    catch {
      const ta = document.createElement('textarea');
      ta.value = md;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    const prev = copyBtn.textContent;
    copyBtn.textContent = 'Copied!';
    setTimeout(() => { copyBtn.textContent = prev; }, 1200);
  };

  syncOpen();
  renderNotes();
})();

window.addEventListener('online', flush);
setInterval(flush, 8000);

(async () => {
  try {
    const v = JSON.parse(localStorage.getItem('fg3-audit'));
    if (v?.s?.version === 3) { s = v.s; events = v.events || []; pending = v.pending || []; }
  } catch {}
  if (!s && !STANDALONE) {
    try {
      const r = await fetch('/api/campaigns');
      if (r.ok) {
        const l = await r.json();
        if (l.length) {
          const x = await fetch('/api/campaign?id=' + encodeURIComponent(l[0].id));
          if (x.ok) { const v = await x.json(); s = v.state; events = v.events; }
        }
      }
    } catch {}
  }
  if (!s) start();
  else { selected = owned(s, 3)[0] ?? 16; render(); }
  flush();
  await run();
})();
