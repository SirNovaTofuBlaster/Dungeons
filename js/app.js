/*
 * Dungeons: the website. Draws the screens and wires up hosting/joining.
 * Game rules live in engine.js; networking lives in net.js.
 */
(function () {
  'use strict';

  const DEFAULT_CAMPAIGN = 'campaigns/grimspire/campaign.json';
  const $app = document.getElementById('app');
  const rng = Math.random;

  const S = {
    raw: null,          // { main, parts } as loaded, sent to joining players
    c: null,            // assembled campaign
    base: '',           // URL folder the campaign's art is relative to
    state: null,
    role: 'none',       // 'none' | 'host' | 'client'
    myId: null,
    acting: null,       // host screen: which seat is acting right now
    net: null,
    code: null,
    offline: false,
    lost: false,
    connecting: false,
    targeting: null,
    lastDice: 0,
    autoTimer: null,
    homeError: '',
    homeRendered: false
  };

  /* ------------------------------------------------------------ helpers */

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const art = (p) => (!p ? '' : /^(https?:|data:)/.test(p) ? p : S.base + p);
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} },
    del(k) { try { localStorage.removeItem(k); } catch (_) {} }
  };
  function clientId() {
    let id = store.get('dungeons-client-id', null);
    if (!id) { id = Math.random().toString(36).slice(2, 12); store.set('dungeons-client-id', id); }
    return id;
  }
  let toastTimer = null;
  function toast(msg) {
    const t = document.getElementById('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
  }
  function talentColor(t) { return (S.c.talents[t] || {}).color || '#c9b48a'; }
  function heroOf(pid) { const p = S.state.players.find((x) => x.id === pid); return p && p.heroId ? S.c.heroById[p.heroId] : null; }
  function playerName(pid) { const p = S.state.players.find((x) => x.id === pid); return p ? p.name : '?'; }
  function ownerOf(heroId) { return S.state.players.find((p) => p.heroId === heroId); }
  function localSeats() {
    if (S.role !== 'host') return [];
    return S.state.players.filter((p) => p.id === 'host' || p.local);
  }

  /* ------------------------------------------------------------ campaign */

  async function loadCampaign(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error('Could not load ' + url);
    const main = await res.json();
    const folder = url.replace(/[^/]*$/, '');
    const parts = await Promise.all((main.sceneFiles || []).map((f) => fetch(folder + f, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error('Could not load ' + f); return r.json(); })));
    useCampaign({ main, parts }, new URL(folder, location.href).href);
  }

  function useCampaign(raw, base) {
    S.raw = raw;
    S.c = Engine.assembleCampaign(raw.main, raw.parts);
    S.base = base;
  }

  /* ------------------------------------------------------------ hosting */

  function startHosting(name, offline, resume) {
    S.role = 'host';
    S.myId = 'host';
    S.acting = 'host';
    S.offline = offline;
    if (resume) {
      S.state = resume.state;
      S.state.players.forEach((p) => { if (p.id !== 'host' && !p.local) p.connected = false; });
    } else {
      S.state = Engine.newGame(S.c);
      Engine.addPlayer(S.state, { id: 'host', name: name || 'Host', host: true });
    }
    if (offline) { S.code = null; commit(); return; }
    S.connecting = true;
    openRoom(resume && resume.code, 0);
    commit();
  }

  function openRoom(code, tries) {
    const c = code || Net.makeCode();
    if (!Net.available()) { S.connecting = false; toast('Could not load the networking library. Playing on one screen.'); S.offline = true; render(); return; }
    S.net = Net.host(c, {
      ready(code) { S.code = code; S.connecting = false; render(); },
      error(kind) {
        if (kind === 'taken' && tries < 4) { S.net.close(); openRoom(null, tries + 1); return; }
        if (kind === 'broker' || kind === 'taken') {
          S.connecting = false;
          S.offline = true;
          toast('Could not reach the connection service. You can still play on one screen.');
          render();
        }
      },
      join(pid, name) {
        const st = S.state;
        const existing = st.players.find((p) => p.id === pid);
        const seated = st.players.filter((p) => !p.spectator).length;
        const spectator = !existing && (st.phase !== 'lobby' || seated >= 4);
        const p = Engine.addPlayer(st, { id: pid, name: name || 'Adventurer', spectator });
        S.net.send(pid, { t: 'campaign', raw: S.raw, base: S.base });
        toast(p.name + (existing ? ' is back.' : spectator ? ' is watching.' : ' joined the table.'));
        commit();
      },
      leave(pid) {
        Engine.removePlayer(S.state, pid);
        Engine.checkVotes(S.state, S.c, rng);
        commit();
      },
      action(pid, a) { apply(pid, a); }
    });
  }

  function apply(pid, a) {
    const st = S.state;
    const c = S.c;
    const isHostSeat = pid === 'host' || (st.players.find((p) => p.id === pid) || {}).local;
    switch (a.type) {
      case 'pick': Engine.pickHero(st, c, pid, a.heroId); break;
      case 'start': if (isHostSeat) Engine.start(st, c, rng); break;
      case 'vote': Engine.vote(st, c, pid, a.idx, rng); break;
      case 'decide': if (isHostSeat || pid === Engine.leaderId(st)) Engine.resolveVotes(st, c, rng); break;
      case 'combat': Engine.combatAction(st, c, pid, a.action, rng); break;
      case 'use': Engine.useItem(st, c, pid, a.item, a.hero, rng); break;
      case 'again':
        if (!isHostSeat) break;
        S.state = Engine.newGame(c);
        st.players.filter((p) => p.connected).forEach((p) => {
          const np = Engine.addPlayer(S.state, { id: p.id, name: p.name, local: p.local, host: p.host });
          np.heroId = p.spectator ? null : p.heroId;
        });
        break;
      case 'addLocal': {
        if (!isHostSeat || st.phase !== 'lobby') break;
        if (st.players.filter((p) => !p.spectator).length >= 4) break;
        let n = 2;
        while (st.players.some((p) => p.id === 'local-' + n)) n++;
        Engine.addPlayer(st, { id: 'local-' + n, name: 'Player ' + n, local: true });
        S.acting = 'local-' + n;
        break;
      }
      case 'removeLocal':
        if (isHostSeat && st.phase === 'lobby') { st.players = st.players.filter((p) => p.id !== a.id); if (S.acting === a.id) S.acting = 'host'; }
        break;
      default: return;
    }
    commit();
  }

  function commit() {
    const st = S.state;
    if (S.role === 'host') {
      // On the host screen, follow whoever needs to act next.
      if (st.phase === 'combat') {
        const t = Engine.currentTurn(st);
        if (t && t.kind === 'hero') {
          const o = st.party[t.id].owner;
          if (localSeats().some((p) => p.id === o)) S.acting = o;
        }
      } else if (st.phase === 'scene') {
        const seats = localSeats().filter((p) => p.heroId);
        if (st.votes[S.acting] !== undefined) {
          const next = seats.find((p) => st.votes[p.id] === undefined);
          if (next) S.acting = next.id;
        }
      }
      if (!st.players.some((p) => p.id === S.acting)) S.acting = 'host';
      store.set('dungeons-save', { state: st, code: S.code, raw: S.raw, base: S.base, at: Date.now() });
      if (S.net) S.net.broadcast({ t: 'state', state: st });
      scheduleAuto();
    }
    if (st && st.phase === 'ending') {
      const key = 'dungeons-endings-' + S.c.id;
      const got = store.get(key, []);
      if (got.indexOf(st.ending) < 0) { got.push(st.ending); store.set(key, got); }
    }
    render();
  }

  function scheduleAuto() {
    clearTimeout(S.autoTimer);
    if (S.role !== 'host' || !Engine.needsAutoStep(S.state)) return;
    S.autoTimer = setTimeout(() => {
      if (!Engine.needsAutoStep(S.state)) return;
      Engine.autoStep(S.state, S.c, rng);
      commit();
    }, 1100);
  }

  /* ------------------------------------------------------------ joining */

  function joinGame(code, name) {
    if (!Net.available()) { S.homeError = 'The networking library did not load. Check your connection and refresh.'; S.homeRendered = false; render(); return; }
    S.role = 'client';
    S.myId = 'c-' + clientId();
    S.code = code.toUpperCase();
    S.connecting = true;
    S.lost = false;
    store.set('dungeons-last-join', { code: S.code, name });
    S.net = Net.join(S.code, { clientId: clientId(), name }, {
      open() { S.connecting = false; render(); },
      message(msg) {
        if (msg.t === 'campaign') { useCampaign(msg.raw, msg.base); render(); }
        if (msg.t === 'state') { S.state = msg.state; if (S.c) commit(); }
      },
      closed() { S.lost = true; render(); },
      error(kind) {
        if (!S.connecting && kind === 'timeout') return;
        if (S.state && kind === 'other') return;
        S.role = 'none';
        S.connecting = false;
        if (S.net) S.net.close();
        S.homeError = kind === 'notfound' ? 'No table with code ' + S.code + '. Check the code with your host.'
          : kind === 'timeout' ? 'Could not reach that table. Is the host still online?'
          : 'Could not reach the connection service. Try again in a moment.';
        S.homeRendered = false;
        render();
      }
    });
    render();
  }

  function act(a) {
    if (S.role === 'host') apply(S.acting, a);
    else if (S.net) S.net.send(a);
  }

  /* ------------------------------------------------------------ render */

  function render() {
    if (!S.c) return;
    if (S.role === 'none' || !S.state) { renderHome(); return; }
    S.homeRendered = false;
    const ph = S.state.phase;
    let html = '';
    if (S.lost) html += '<div class="banner">Lost connection to the host. <button class="btn small" data-do="rejoin">Rejoin</button></div>';
    if (ph === 'lobby') html += viewLobby();
    else if (ph === 'scene') html += viewScene();
    else if (ph === 'combat') html += viewCombat();
    else if (ph === 'ending') html += viewEnding();
    $app.innerHTML = html;
    const spin = $app.querySelector('svg[data-n]');
    if (spin) {
      const n = Number(spin.getAttribute('data-n'));
      if (n !== S.lastDice) { spin.classList.add('spin'); S.lastDice = n; }
    }
  }

  /* ---------- home ---------- */

  function renderHome() {
    if (S.homeRendered) return;
    S.homeRendered = true;
    const c = S.c;
    const params = new URLSearchParams(location.search);
    const last = store.get('dungeons-last-join', {});
    const joinCode = params.get('join') || '';
    const save = store.get('dungeons-save', null);
    const canResume = save && save.state && save.state.phase !== 'lobby' && save.state.phase !== 'ending' && save.raw && save.raw.main.id === c.id;
    const name = esc(store.get('dungeons-name', last.name || ''));
    $app.innerHTML = `
<section class="home">
  <img class="bg" src="${esc(art('art/pub.svg'))}" alt="">
  <div class="scrim"></div>
  <div class="inner">
    <div class="title">
      <p class="kicker">A TABLETOP ADVENTURE FOR ${esc((c.players || '1–4 heroes').toUpperCase())}</p>
      <h1>DUNGEONS</h1>
      <p class="now">Now playing: <strong>${esc(c.title)}</strong></p>
      <p class="muted">${Object.keys(c.scenes).length} scenes · ${Object.keys(c.endings).length} endings · ${esc(c.length || '')}</p>
    </div>
    ${S.homeError ? `<p class="error" role="alert">${esc(S.homeError)}</p>` : ''}
    <div class="cols">
      <form class="panel" data-form="host">
        <h2>Host a table</h2>
        <p class="note">Start a game and send the code to up to three friends. Your browser runs the game, so there's no server and no sign-up. Keep this tab open while you play.</p>
        <label class="field">Your name<input name="name" maxlength="24" value="${name}" placeholder="What does the bard call you?" autocomplete="nickname"></label>
        <label class="field">Campaign
          <select name="campaign">
            <option value="">${esc(c.title)}</option>
            <option value="file">Load a campaign file from your computer…</option>
          </select>
        </label>
        <input type="file" name="file" accept=".json,application/json" hidden>
        <div class="row">
          <button class="btn primary" type="submit">HOST A GAME</button>
          <button class="btn" type="button" data-do="offline">Play on one screen</button>
        </div>
        ${canResume ? `<button class="btn small" type="button" data-do="resume">Resume your last game (${esc(c.scenes[save.state.scene] ? c.scenes[save.state.scene].title : 'in progress')})</button>` : ''}
      </form>
      <form class="panel" data-form="join">
        <h2>Join a table</h2>
        <p class="note">Got a code from a friend? Pop it in and pull up a stool.</p>
        <label class="field">Room code<input class="code" name="code" maxlength="5" value="${esc(joinCode || '')}" placeholder="GRIM7" autocomplete="off" required></label>
        <label class="field">Your name<input name="name" maxlength="24" value="${name}" placeholder="What does the bard call you?" autocomplete="nickname" required></label>
        <button class="btn gold" type="submit">JOIN</button>
        ${!joinCode && last.code ? `<p class="note">Last table you joined: <a href="?join=${esc(last.code)}">${esc(last.code)}</a></p>` : ''}
      </form>
    </div>
  </div>
</section>`;
  }

  /* ---------- lobby ---------- */

  function heroCard(h, opts) {
    const stats = S.c.stats.map((k) => `<div><small>${esc(k)}</small><b>${esc(Engine.fmtMod(h.stats[k] || 0))}</b></div>`).join('');
    const ab = h.abilities.map((a) => `<p class="ab"><strong>${esc(a.name)}.</strong> ${esc(a.desc)}${a.uses ? ` <em>(${a.uses}×)</em>` : ''}</p>`).join('');
    const t = S.c.talents[h.talent];
    return `<button class="hero-card ${opts.cls || ''}" data-pick="${esc(h.id)}" aria-pressed="${opts.mine ? 'true' : 'false'}" ${opts.disabled ? 'aria-disabled="true"' : ''}>
  <span class="in">
    <span class="nm"><span>${esc(h.name)}</span><span class="hp-badge" title="Hit points">${h.hp}</span></span>
    <span class="art"><img src="${esc(art(h.art))}" alt="">${opts.badge ? `<span class="badge" style="background:${opts.badgeBg}">${esc(opts.badge)}</span>` : ''}</span>
    <span class="cls"><span>${esc(h.cls)}</span><span style="color:${t.color};font-weight:600">${esc(t.name)}</span></span>
    <span class="body">
      <span class="stats">${stats}</span>
      <p class="ab"><strong>${esc(h.attack.name)}.</strong> Basic attack, ${esc(h.attack.dice)} + ${esc(h.attack.stat)}. Defence ${h.def}.</p>
      ${ab}
      <p class="quirk">${esc(h.quirk)}</p>
    </span>
  </span>
</button>`;
  }

  function asBar() {
    const seats = localSeats();
    if (seats.length < 2) return '';
    return `<div class="asbar" role="group" aria-label="Who is choosing on this screen">Playing as:
${seats.map((p) => `<button data-as="${esc(p.id)}" class="${p.id === S.acting ? 'on' : ''}">${esc(p.name)}${p.heroId ? ' · ' + esc(S.c.heroById[p.heroId].name) : ''}</button>`).join('')}</div>`;
  }

  function viewLobby() {
    const st = S.state;
    const c = S.c;
    const me = S.role === 'host' ? S.acting : S.myId;
    const mePl = st.players.find((p) => p.id === me);
    const isHost = S.role === 'host';
    const seated = st.players.filter((p) => !p.spectator);
    const taken = {};
    seated.forEach((p) => { if (p.heroId) taken[p.heroId] = p; });
    const cards = c.heroes.map((h) => {
      const owner = taken[h.id];
      const mine = owner && owner.id === me;
      const badge = owner ? (mine ? 'YOU' : owner.name.toUpperCase()) : '';
      return heroCard(h, { mine, cls: mine ? 'mine' : owner ? 'taken' : '', badge, badgeBg: mine ? 'var(--ember)' : 'var(--brass)', disabled: owner && !mine });
    }).join('');
    const tags = Object.keys(c.talents).map((k) => `<span class="tag" style="border-color:${c.talents[k].color}"><i style="background:${c.talents[k].color}"></i>${esc(c.talents[k].name)}: ${esc(c.talents[k].does)}</span>`).join('');
    const seats = [];
    for (let i = 0; i < 4; i++) {
      const p = seated[i];
      if (!p) { seats.push(`<div class="seat empty"><small>SEAT ${i + 1}</small><b>Open</b></div>`); continue; }
      const h = p.heroId ? c.heroById[p.heroId].name : 'Choosing…';
      seats.push(`<div class="seat ${p.id === me ? 'me' : ''}"><small>${esc(p.name.toUpperCase())}${p.host ? ' · HOST' : ''}${p.connected ? '' : ' · AWAY'}</small><b>${esc(h)}</b>${isHost && p.local ? `<button data-remove="${esc(p.id)}">Remove</button>` : ''}</div>`);
    }
    const invite = S.code ? location.origin + location.pathname + '?join=' + S.code : '';
    let roomBox = '';
    if (isHost && S.offline) roomBox = `<div class="roomcode"><div><span class="label">ONE SCREEN</span><p class="note">Pass the device around. Add a seat for each player.</p></div></div>`;
    else if (isHost && S.connecting) roomBox = `<div class="roomcode"><p class="note">Opening your table…</p></div>`;
    else if (S.code) roomBox = `<div class="roomcode"><div><span class="label">ROOM CODE</span><div class="code">${esc(S.code)}</div></div>${isHost ? `<button class="btn small" data-copy="${esc(invite)}">Copy invite link</button>` : ''}</div>`;
    const spectating = mePl && mePl.spectator;
    const canStart = Engine.canStart(st);
    const missing = seated.filter((p) => p.connected && !p.heroId).map((p) => p.name);
    return `
<section class="lobby">
  <div class="wrap">
    <div class="lobby-head">
      <div>
        <p class="label">${esc(c.title.toUpperCase())}</p>
        <h1>Choose your hero</h1>
        <p>Each player claims one hero. Every hero has a <strong style="color:var(--gold)">talent</strong>, and some story choices only appear when someone at the table has it. The castle plays differently depending on who comes along.</p>
      </div>
      ${roomBox}
    </div>
    <div class="tags" style="margin-bottom:22px">${tags}</div>
    ${spectating ? '<p class="note" style="margin-bottom:16px">All four seats are taken, so you are watching this game.</p>' : ''}
    <div class="hero-grid">${cards}</div>
  </div>
  <div class="seatbar"><div class="wrap">
    <div class="seats">${seats.join('')}</div>
    ${asBar()}
    <div class="row">
      ${isHost && S.offline || isHost && seated.length < 4 ? `<button class="btn small" data-do="addLocal" ${seated.length >= 4 ? 'disabled' : ''}>+ Add a player on this screen</button>` : ''}
      ${isHost ? `<button class="btn primary" data-do="start" ${canStart ? '' : 'disabled'}>BEGIN THE ADVENTURE</button>` : `<span class="waiting">${canStart ? 'Waiting for the host to start…' : 'Waiting for everyone to pick a hero…'}</span>`}
    </div>
    ${isHost && !canStart && missing.length ? `<p class="waiting" style="width:100%">Waiting for ${esc(missing.join(', '))} to pick a hero.</p>` : ''}
  </div></div>
</section>`;
  }

  /* ---------- shared bits ---------- */

  function topbar(extra) {
    const st = S.state;
    const sc = S.c.scenes[st.scene] || {};
    const actName = (S.c.acts || {})[sc.act] || '';
    let floors = '';
    if (sc.floor !== undefined && S.c.floors) {
      floors = `<span>Floor <strong style="color:var(--gold)">${sc.floor} of ${S.c.floors}</strong></span><span class="floors" aria-hidden="true">${Array.from({ length: S.c.floors }, (_, i) => `<span class="${i < sc.floor ? 'on' : ''}"></span>`).join('')}</span>`;
    }
    return `<header class="topbar"><div class="left"><span class="brand">DUNGEONS</span><span class="where">${sc.act ? 'Act ' + esc(romanize(sc.act)) + ' · ' : ''}${esc(actName)} · Scene ${st.sceneCount}</span></div>
<div class="right">${floors}${extra || ''}${S.code ? `<span>Room <strong style="color:var(--gold)">${esc(S.code)}</strong></span>` : ''}</div></header>`;
  }

  function romanize(n) { return ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'][n] || String(n); }

  function hpBar(h) { return `<div class="bar"><i style="width:${Math.max(0, Math.round(100 * h.hp / h.maxHp))}%"></i></div>`; }

  function statusChips(st) { return Object.keys(st || {}).filter((k) => k !== 'sticky' || true).map((k) => `<span class="status">${esc(k)}</span>`).join(''); }

  function partyList(opts) {
    const st = S.state;
    const me = S.role === 'host' ? S.acting : S.myId;
    const turn = opts && opts.turn;
    return st.partyOrder.map((id) => {
      const h = S.c.heroById[id];
      const ph = st.party[id];
      const o = ownerOf(id);
      const pickable = opts && opts.pickAlly;
      const tag = pickable ? 'button' : 'div';
      return `<${tag} class="member ${o && o.id === me ? 'me' : ''} ${turn === id ? 'turn' : ''} ${ph.down ? 'down' : ''} ${pickable ? 'target pickable' : ''}" ${pickable ? `data-target="${esc(id)}"` : ''} ${pickable ? 'style="width:auto"' : ''}>
  <img src="${esc(art(h.art))}" alt="">
  <div class="info"><div class="top"><b>${esc(h.name)}</b><small>${esc(o ? o.name : '')}${o && !o.connected ? ' (away)' : ''}</small></div>
  ${hpBar(ph)}<span class="hp">${ph.down ? 'DOWN' : ph.hp + '/' + ph.maxHp + ' HP'} ${statusChips(ph.statuses)}</span></div>
</${tag}>`;
    }).join('');
  }

  /* ---------- scene ---------- */

  function choiceTag(ch) {
    const c = S.c;
    const n = Array.isArray(ch.needs) ? ch.needs[0] : ch.needs || {};
    if (ch.tag) return { label: ch.tag, color: '#c9b48a' };
    if (ch.secret) return { label: 'SECRET', color: '#d8eaff' };
    if (n.talent) return { label: c.talents[n.talent].name.toUpperCase(), color: talentColor(n.talent) };
    if (n.hero) return { label: c.heroById[n.hero].name.split(' ')[0].toUpperCase(), color: talentColor(c.heroById[n.hero].talent) };
    if (n.item) return { label: 'ITEM', color: '#e8c050' };
    if (n.clueCount || n.clue) return { label: 'CLUES', color: '#7ac8ff' };
    if (n.ally) return { label: 'ALLY', color: '#7ad07a' };
    if (n.flag) return { label: 'YOU KNOW', color: '#e0b0ff' };
    if (n.gold) return { label: 'GOLD', color: '#e8c050' };
    if (ch.check && ch.check.roller === 'all') return { label: 'EVERYONE', color: '#c9b48a' };
    return { label: 'ANYONE', color: '#c9b48a' };
  }

  function checkText(ch) {
    const k = ch.check;
    if (!k) return '';
    const statName = (S.c.statNames || {})[k.stat] || k.stat;
    if (k.roller === 'all') return `Everyone rolls ${statName}, ${k.beat} to beat. Majority wins.`;
    const hero = Engine.pickRoller(S.state, S.c, ch);
    return `${esc(S.c.heroById[hero].name)} rolls ${statName} (${Engine.fmtMod(S.c.heroById[hero].stats[k.stat] || 0)}), ${k.beat} to beat`;
  }

  function lastResult() {
    const l = S.state.last;
    if (!l) return '';
    const cls = l.pass === true ? 'pass' : l.pass === false ? 'fail' : '';
    const rolls = (l.rolls || []).map((r) => `<span class="roll ${r.pass ? 'ok' : 'no'}">${esc(r.name)}: ${r.roll}${esc(Engine.fmtMod(r.mod))} = <b>${r.total}</b> vs ${r.beat} ${r.pass ? '✓' : '✗'}</span>`).join('');
    return `<div class="result ${cls}">
  <p class="what">${l.combat ? '' : 'You chose: '}<strong>${esc(l.choice)}</strong></p>
  ${rolls ? `<div class="rolls">${rolls}</div>` : ''}
  ${l.text ? `<p>${esc(l.text)}</p>` : ''}
  ${l.notes && l.notes.length ? `<p class="notes">${l.notes.map(esc).join(' · ')}</p>` : ''}
</div>`;
  }

  function viewScene() {
    const st = S.state;
    const c = S.c;
    const sc = c.scenes[st.scene];
    const me = S.role === 'host' ? S.acting : S.myId;
    const v = Engine.view(st, c, me);
    const mePl = v.me;
    const paras = Engine.sceneText(st, c).map((p) => `<p>${esc(p)}</p>`).join('');
    const choices = v.choices.map((x) => {
      const ch = sc.choices[x.idx];
      const tg = choiceTag(ch);
      const sub = x.locked ? esc(x.reason) : ch.check ? checkText(ch) : '';
      const voters = x.voters.map((pid) => {
        const h = heroOf(pid);
        return `<span class="voter" title="${esc(playerName(pid))}" style="background:${h ? talentColor(h.talent) : '#ccc'}">${esc((h ? h.name : playerName(pid))[0])}</span>`;
      }).join('');
      return `<button class="choice ${x.mine ? 'mine' : ''} ${x.locked ? 'locked' : ''}" data-vote="${x.idx}" ${x.locked || !mePl || !mePl.heroId ? 'disabled' : ''}>
  <span class="ctag" style="background:${tg.color}">${esc(tg.label)}</span>
  <span class="ctext"><span>${esc(x.text)}</span>${sub ? `<small>${sub}</small>` : ''}</span>
  <span class="voters">${voters}</span>
</button>`;
    }).join('');
    const leader = v.leader ? (heroOf(v.leader) || {}).name : null;
    const votes = Object.keys(st.votes).length;
    const waitingNames = v.waitingOn.map(playerName);
    const canDecide = votes > 0 && (S.role === 'host' || me === v.leader);
    const whispers = v.whispers.map((w) => `<div class="whisper"><span class="label">ONLY YOU CAN SEE THIS</span><p>${esc(w)}</p></div>`).join('');
    const items = Object.keys(st.items).map((id) => {
      const it = c.items[id];
      return `<div class="item"><div><b>${esc(it.name)}${st.items[id] > 1 ? ' ×' + st.items[id] : ''}</b><small>${esc(it.desc)}</small></div>${it.use && mePl && mePl.heroId ? `<button class="btn small" data-use="${esc(id)}">Use</button>` : ''}</div>`;
    }).join('') || '<p class="note">Empty.</p>';
    const clues = st.clues.map((k) => `<div class="item"><div><b>${esc(c.clues[k].name)}</b><small>${esc(c.clues[k].desc)}</small></div></div>`).join('');
    const allies = st.allies.map((k) => esc(c.allies[k].name)).join(', ');
    return `${topbar()}
<div class="stage">
  <div class="story">
    <div class="hero-img"><img src="${esc(art(sc.art))}" alt=""><h1>${esc(sc.title)}</h1></div>
    <div class="story-body">
      ${lastResult()}
      <div class="prose">${paras}</div>
      ${whispers}
      <div class="row" style="justify-content:space-between">
        <h2 class="label" style="font-size:17px">WHAT DO YOU DO?</h2>
        <span class="waiting">${leader ? esc(leader) + ' breaks ties this scene' : ''}${waitingNames.length && votes ? ' · Waiting on ' + esc(waitingNames.join(', ')) : ''}</span>
      </div>
      ${asBar()}
      <div class="choices">${choices}</div>
      ${v.secretVotes ? `<p class="note">${v.secretVotes} vote${v.secretVotes > 1 ? 's' : ''} for an option only someone else can see.</p>` : ''}
      ${canDecide && waitingNames.length ? `<div><button class="btn small" data-do="decide">Decide now (count the votes so far)</button></div>` : ''}
      ${mePl && mePl.spectator ? '<p class="note">You are watching this game.</p>' : ''}
    </div>
  </div>
  <aside class="side">
    <div class="party"><h2 class="label">THE PARTY</h2>${partyList()}</div>
    <div class="items"><h2 class="label">PACK · ${st.gold} GOLD</h2>${items}</div>
    ${clues ? `<div class="items"><h2 class="label">CLUES</h2>${clues}</div>` : ''}
    ${allies ? `<div><h2 class="label">ALLIES</h2><p class="note" style="margin-top:6px">${allies}</p></div>` : ''}
  </aside>
</div>`;
  }

  /* ---------- combat ---------- */

  function viewCombat() {
    const st = S.state;
    const c = S.c;
    const cb = st.combat;
    const sc = c.scenes[st.scene];
    const me = S.role === 'host' ? S.acting : S.myId;
    const v = Engine.view(st, c, me);
    const t = v.turn;
    const tg = S.targeting;
    const enemies = cb.enemies.map((e) => {
      const pick = tg && tg.kind === 'enemy' && e.hp > 0;
      const tag = pick ? 'button' : 'div';
      const st2 = Object.keys(e.statuses).map((k) => `<span class="status">${esc(k)}</span>`).join('');
      return `<${tag} class="target ${pick ? 'pickable' : ''} ${e.hp <= 0 ? 'ko' : ''}" ${pick ? `data-target="${esc(e.uid)}"` : ''}>
  <span class="t"><b>${esc(e.name)}</b><small>DEF ${e.def}</small></span>
  <span class="bar"><i style="width:${Math.round(100 * e.hp / e.maxHp)}%"></i></span>
  <span class="s">${e.hp <= 0 ? 'Knocked out' : e.hp + '/' + e.maxHp + ' HP'} ${st2} ${e.boss ? '<span class="status">boss</span>' : ''}</span>
</${tag}>`;
    }).join('') + cb.summons.filter((s) => s.hp > 0).map((s) => `<div class="target" style="border-color:#4a8a4a"><span class="t"><b>${esc(s.name)}</b><small>ally</small></span><span class="bar"><i style="width:${Math.round(100 * s.hp / s.maxHp)}%;background:#4a8a4a"></i></span><span class="s">${s.hp}/${s.maxHp} HP</span></div>`).join('');

    const order = cb.order.map((o, i) => {
      const now = i === cb.turn;
      if (o.kind === 'hero') {
        const ph = st.party[o.id];
        return `<div class="${now ? 'now' : ''} ${ph.down ? 'gone' : ''}"><span>${esc(c.heroById[o.id].name)}</span><span>${ph.down ? 'down' : ph.hp + '/' + ph.maxHp}</span></div>`;
      }
      const e = cb.enemies.find((x) => x.uid === o.id) || cb.summons.find((x) => x.uid === o.id);
      if (!e) return '';
      return `<div class="${o.kind === 'enemy' ? 'foe' : ''} ${now ? 'now' : ''} ${e.hp <= 0 ? 'gone' : ''}"><span>${esc(e.name)}</span><span>${e.hp}/${e.maxHp}</span></div>`;
    }).join('');

    const lr = cb.lastRoll;
    const dice = lr ? `<div class="dice">
  <p class="muted">${esc(lr.who)} ${lr.target === 'luck' ? 'tries their luck' : (lr.enemy ? 'attacks ' : 'swings at ') + '<strong style="color:var(--cream)">' + esc(lr.target) + '</strong>'}</p>
  <svg viewBox="0 0 100 100" role="img" aria-label="A twenty-sided die showing ${lr.roll}" data-n="${lr.n}">
    <polygon points="50,4 90,27 90,73 50,96 10,73 10,27" fill="${lr.enemy ? '#2a2a3a' : '#7a1e1e'}" stroke="#f4dc98" stroke-width="2"/>
    <polygon points="50,22 76,66 24,66" fill="${lr.enemy ? '#3a3a4a' : '#a02a2a'}" stroke="#f4dc98" stroke-width="1.5"/>
    <path d="M50 4 L50 22 M90 27 L76 66 M10 27 L24 66 M50 96 L76 66 M50 96 L24 66 M90 73 L76 66 M10 73 L24 66 M10 27 L50 22 M90 27 L50 22" stroke="#f4dc98" stroke-width="1" opacity="0.6"/>
    <text x="50" y="56" text-anchor="middle" font-family="Cinzel, serif" font-weight="900" font-size="22" fill="#fff">${lr.roll}</text>
  </svg>
  <p class="sum">${lr.roll} ${esc(Engine.fmtMod(lr.mod))} = <strong>${lr.total}</strong> vs ${lr.target === 'luck' ? lr.def + '+' : 'DEF ' + lr.def}</p>
  <p class="verdict" style="background:${lr.hit ? '#2a6a3a' : '#5a2a22'}">${lr.crit ? 'CRITICAL! ' : ''}${lr.hit ? (lr.damage !== undefined ? 'HIT · ' + lr.damage + ' DAMAGE' : 'SUCCESS') : (lr.roll === 1 ? 'FUMBLE' : 'MISS')}</p>
</div>` : `<div class="dice"><p class="muted">No rolls yet. Highest initiative goes first.</p></div>`;

    const events = cb.events.slice(-14).map((e) => `<p>${esc(e)}</p>`).join('');

    // Action bar
    let bar = '';
    if (v.myTurn && t) {
      const h = c.heroById[t.id];
      if (tg) {
        bar = `<span class="whose">${tg.kind === 'ally' ? 'Choose who to help:' : 'Choose a target above.'}</span>${tg.kind === 'ally' ? partyList({ pickAlly: true }) : ''}<button class="btn small" data-do="cancel">Cancel</button>`;
      } else {
        const acts = v.actions.map((a, i) => `<button class="act ${i === 0 ? 'main' : ''}" data-act="${esc(a.key)}" data-kind="${a.target}" ${a.disabled ? 'disabled' : ''}><b>${esc(a.name)}</b><small>${esc(a.desc)}${a.left !== null ? ' · ' + a.left + ' left' : ''}</small></button>`).join('');
        const items = Object.keys(st.items).filter((id) => c.items[id].combat).map((id) => {
          const fx = c.items[id].combat;
          return `<button class="act" data-item="${esc(id)}" data-kind="${Engine.targetKind(fx)}"><b>${esc(c.items[id].name)}</b><small>×${st.items[id]} · item</small></button>`;
        }).join('');
        bar = `<span class="whose">${esc(h.name)}, your turn</span>${acts}${items}<button class="act" data-act="defend" data-kind="none"><b>Defend</b><small>+3 defence</small></button>`;
      }
    } else if (t) {
      let who;
      if (t.kind === 'hero') { const o = ownerOf(t.id); who = `Waiting for ${esc(c.heroById[t.id].name)} (${esc(o ? o.name : '?')})…`; }
      else who = 'The enemies are making their move…';
      bar = `<span class="waiting">${who}</span>`;
    }

    return `${topbar(`<span class="pill combat">COMBAT · ROUND ${cb.round}</span>`)}
<section class="arena"><img src="${esc(art(sc.art))}" alt=""><div class="wrap"><h1>${esc(sc.title)}</h1><div class="enemies">${enemies}</div></div></section>
<div class="fight">
  <div class="order"><h2 class="label">TURN ORDER</h2>${order}</div>
  ${dice}
  <div><h2 class="label" style="margin-bottom:10px">WHAT HAPPENED</h2><div class="events">${events}</div></div>
</div>
<div class="actionbar"><div class="wrap">${asBar()}${bar}</div></div>`;
  }

  /* ---------- ending ---------- */

  function viewEnding() {
    const st = S.state;
    const c = S.c;
    const e = c.endings[st.ending];
    const v = Engine.view(st, c, S.myId);
    const awards = v.awards.map((a) => `<div class="award"><img src="${esc(art(c.heroById[a.heroId].art))}" alt=""><div><b>${esc(a.award.title)}</b><span>${esc(a.name)}: ${esc(a.award.text)}</span></div></div>`).join('');
    const got = store.get('dungeons-endings-' + c.id, []);
    const all = Object.keys(c.endings);
    const found = all.map((k) => got.indexOf(k) >= 0 ? `<span class="got">${esc(c.endings[k].title)}</span>` : '<span>??? Locked</span>').join('');
    const idx = all.indexOf(st.ending) + 1;
    return `<section class="ending">
  <img src="${esc(art(e.art))}" alt=""><div class="scrim"></div>
  <div class="inner">
    <div class="copy">
      <span class="pill" style="align-self:flex-start;background:${esc(e.color)};color:#0a0a0a">ENDING ${idx} OF ${all.length} · ${esc(e.kind)}</span>
      <h1>${esc(e.title)}</h1>
      ${e.text.map((p) => `<p>${esc(p)}</p>`).join('')}
    </div>
    <div class="awards">${awards}</div>
    <div><p class="label" style="margin-bottom:10px">ENDINGS FOUND · ${got.length} OF ${all.length}</p><div class="found">${found}</div></div>
    <div class="row">
      ${S.role === 'host' ? '<button class="btn primary" data-do="again">PLAY AGAIN</button>' : '<span class="waiting">The host can start another game.</span>'}
      <button class="btn" data-do="leave">LEAVE THE TABLE</button>
    </div>
  </div>
</section>`;
  }

  /* ------------------------------------------------------------ events */

  $app.addEventListener('click', (ev) => {
    const el = ev.target.closest('[data-pick],[data-vote],[data-do],[data-as],[data-act],[data-item],[data-target],[data-use],[data-copy],[data-remove]');
    if (!el || el.disabled) return;
    const d = el.dataset;
    if (d.pick) { if (el.getAttribute('aria-disabled') !== 'true') act({ type: 'pick', heroId: d.pick }); return; }
    if (d.vote !== undefined) { act({ type: 'vote', idx: Number(d.vote) }); return; }
    if (d.as) { S.acting = d.as; S.targeting = null; render(); return; }
    if (d.copy) { navigator.clipboard && navigator.clipboard.writeText(d.copy).then(() => toast('Invite link copied.'), () => toast(d.copy)); return; }
    if (d.remove) { act({ type: 'removeLocal', id: d.remove }); return; }
    if (d.use) {
      const st = S.state;
      const hurt = st.partyOrder.slice().sort((a, b) => st.party[a].hp / st.party[a].maxHp - st.party[b].hp / st.party[b].maxHp)[0];
      act({ type: 'use', item: d.use, hero: hurt });
      return;
    }
    if (d.act || d.item) {
      const action = d.act === 'defend' ? { type: 'defend' } : d.act === 'attack' ? { type: 'attack' }
        : d.act ? { type: 'ability', id: d.act.split(':')[1] } : { type: 'item', id: d.item };
      const kind = d.kind;
      const live = S.state.combat.enemies.filter((e) => e.hp > 0);
      if (kind === 'enemy' && live.length === 1) action.target = live[0].uid;
      else if (kind === 'enemy' || kind === 'ally') { S.targeting = { kind, action }; render(); return; }
      act({ type: 'combat', action });
      return;
    }
    if (d.target) {
      const tg = S.targeting;
      if (!tg) return;
      tg.action.target = d.target;
      S.targeting = null;
      act({ type: 'combat', action: tg.action });
      return;
    }
    switch (d.do) {
      case 'start': act({ type: 'start' }); break;
      case 'decide': act({ type: 'decide' }); break;
      case 'addLocal': act({ type: 'addLocal' }); break;
      case 'again': act({ type: 'again' }); break;
      case 'cancel': S.targeting = null; render(); break;
      case 'offline': hostFromForm(true); break;
      case 'resume': {
        const save = store.get('dungeons-save', null);
        if (!save) break;
        useCampaign(save.raw, save.base || S.base);
        startHosting('', false, save);
        break;
      }
      case 'rejoin': {
        const last = store.get('dungeons-last-join', {});
        if (S.net) S.net.close();
        joinGame(last.code || S.code, last.name || '');
        break;
      }
      case 'leave':
        if (S.role === 'host' && !confirm('Leave the table? This ends the game for everyone.')) break;
        if (S.net) S.net.close();
        location.href = location.pathname;
        break;
      default: break;
    }
  });

  async function hostFromForm(offline) {
    const form = $app.querySelector('[data-form="host"]');
    const name = form.elements.name.value.trim() || 'Host';
    store.set('dungeons-name', name);
    if (form.elements.campaign.value === 'file') {
      const file = form.elements.file.files[0];
      if (!file) { form.elements.file.click(); return; }
      try {
        const main = JSON.parse(await file.text());
        if (main.sceneFiles && main.sceneFiles.length) throw new Error('This campaign keeps its scenes in separate files. To load it from your computer, put all scenes into one file under "scenes".');
        useCampaign({ main, parts: [] }, S.base);
      } catch (e) {
        S.homeError = 'That campaign file could not be loaded: ' + e.message;
        S.homeRendered = false;
        render();
        return;
      }
    }
    startHosting(name, offline, null);
  }

  $app.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const form = ev.target;
    if (form.dataset.form === 'host') { hostFromForm(false); return; }
    if (form.dataset.form === 'join') {
      const code = form.elements.code.value.trim().toUpperCase();
      const name = form.elements.name.value.trim();
      if (!/^[A-Z0-9]{5}$/.test(code)) { toast('Room codes are 5 letters and numbers.'); return; }
      store.set('dungeons-name', name);
      joinGame(code, name);
    }
  });

  $app.addEventListener('change', (ev) => {
    if (ev.target.name === 'campaign' && ev.target.value === 'file') {
      const f = $app.querySelector('[data-form="host"] input[type=file]');
      if (f) f.click();
    }
  });

  window.addEventListener('beforeunload', (ev) => {
    if (S.role === 'host' && S.state && S.state.phase !== 'lobby' && S.state.phase !== 'ending') { ev.preventDefault(); ev.returnValue = ''; }
  });

  /* ------------------------------------------------------------ boot */

  (async function boot() {
    const params = new URLSearchParams(location.search);
    const url = params.get('campaign') || DEFAULT_CAMPAIGN;
    try {
      await loadCampaign(url);
    } catch (e) {
      $app.innerHTML = `<p class="loading">Could not load the campaign (${esc(e.message)}). If you opened index.html straight from your computer, run it from a web server instead (see README).</p>`;
      return;
    }
    render();
  })();

  // For tests and tinkering in the browser console.
  window.Dungeons = { S, act, apply };
})();
