/*
 * Dungeons engine.
 *
 * Pure game rules: no DOM, no network. The host runs it and sends the whole
 * state to every player; each player's screen reads that state through
 * Engine.view(). The same file runs in Node for the test tools.
 *
 * Nothing in here knows about geese or castles: everything comes from the
 * campaign file (see docs/CAMPAIGN_FORMAT.md).
 */
(function (root) {
  'use strict';

  const Engine = {};

  /* ------------------------------------------------------------------ dice */

  function parseDice(expr) {
    if (typeof expr === 'number') return { count: 0, sides: 0, mod: expr };
    const m = String(expr).replace(/\s+/g, '').match(/^(\d*)d(\d+)([+-]\d+)?$|^([+-]?\d+)$/i);
    if (!m) throw new Error('Bad dice expression: ' + expr);
    if (m[4] !== undefined) return { count: 0, sides: 0, mod: parseInt(m[4], 10) };
    return { count: m[1] ? parseInt(m[1], 10) : 1, sides: parseInt(m[2], 10), mod: m[3] ? parseInt(m[3], 10) : 0 };
  }

  function d(sides, rng) { return 1 + Math.floor(rng() * sides); }

  function rollDice(expr, rng, opts) {
    const p = parseDice(expr);
    const count = p.count * (opts && opts.crit ? 2 : 1);
    const rolls = [];
    for (let i = 0; i < count; i++) rolls.push(d(p.sides, rng));
    const total = rolls.reduce((a, b) => a + b, 0) + p.mod + ((opts && opts.bonus) || 0);
    return { total: Math.max(0, total), rolls, mod: p.mod };
  }

  Engine.parseDice = parseDice;
  Engine.rollDice = rollDice;

  const fmtMod = (n) => (n >= 0 ? '+' + n : '−' + Math.abs(n));
  Engine.fmtMod = fmtMod;

  /* -------------------------------------------------------------- campaign */

  // Merge a campaign's main file with its scene files (already parsed).
  Engine.assembleCampaign = function (main, sceneParts) {
    const c = JSON.parse(JSON.stringify(main));
    c.scenes = c.scenes || {};
    (sceneParts || []).forEach((part) => {
      Object.keys(part).forEach((id) => {
        if (c.scenes[id]) throw new Error('Scene defined twice: ' + id);
        c.scenes[id] = part[id];
      });
    });
    c.heroById = {};
    c.heroes.forEach((h) => { c.heroById[h.id] = h; });
    return c;
  };

  /* ----------------------------------------------------------------- state */

  Engine.newGame = function (c) {
    return {
      v: 1,
      campaignId: c.id,
      phase: 'lobby',
      players: [],
      party: {},
      partyOrder: [],
      scene: null,
      sceneCount: 0,
      visited: [],
      chosen: [],
      votes: {},
      leader: 0,
      items: Object.assign({}, c.startItems || {}),
      gold: c.startGold || 0,
      clues: [],
      flags: {},
      allies: [],
      last: null,
      combat: null,
      ending: null,
      log: [],
      seq: 0
    };
  };

  function log(state, text) {
    state.log.push(text);
    if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
  }

  Engine.addPlayer = function (state, p) {
    const existing = state.players.find((x) => x.id === p.id);
    if (existing) {
      existing.connected = true;
      if (p.name) existing.name = p.name;
      return existing;
    }
    const pl = { id: p.id, name: p.name || 'Adventurer', heroId: null, connected: true, local: !!p.local, host: !!p.host, spectator: !!p.spectator };
    state.players.push(pl);
    return pl;
  };

  Engine.setConnected = function (state, pid, connected) {
    const p = state.players.find((x) => x.id === pid);
    if (p) p.connected = connected;
  };

  Engine.removePlayer = function (state, pid) {
    const i = state.players.findIndex((x) => x.id === pid);
    if (i < 0) return;
    if (state.phase === 'lobby') state.players.splice(i, 1);
    else state.players[i].connected = false;
  };

  Engine.pickHero = function (state, c, pid, heroId) {
    if (state.phase !== 'lobby') return false;
    const p = state.players.find((x) => x.id === pid);
    if (!p || p.spectator || !c.heroById[heroId]) return false;
    if (heroId && state.players.some((x) => x.heroId === heroId && x.id !== pid)) return false;
    p.heroId = p.heroId === heroId ? null : heroId;
    return true;
  };

  Engine.canStart = function (state) {
    const seated = state.players.filter((p) => p.connected && !p.spectator);
    return seated.length > 0 && seated.every((p) => p.heroId);
  };

  Engine.start = function (state, c, rng) {
    if (!Engine.canStart(state)) return false;
    state.players = state.players.filter((p) => p.connected);
    state.players.forEach((p) => { if (!p.heroId) p.spectator = true; });
    state.partyOrder = state.players.filter((p) => p.heroId).map((p) => p.heroId);
    state.party = {};
    const n = state.partyOrder.length;
    const hpBonus = [1, 1.8, 1.35, 1.1, 1][n] || 1;
    state.players.filter((p) => p.heroId).forEach((p) => {
      const h = c.heroById[p.heroId];
      const hp = Math.round(h.hp * hpBonus);
      state.party[h.id] = {
        hp: hp, maxHp: hp, down: false, owner: p.id, statuses: {}, uses: {},
        stats: { damage: 0, healing: 0, taken: 0, nat20: 0, nat1: 0, kos: 0, abilities: 0 }
      };
    });
    log(state, 'The adventure begins.');
    goTo(state, c, c.start, rng);
    return true;
  };

  /* ------------------------------------------------------------------ needs */

  function heroesWithTalent(state, c, talent) {
    return state.partyOrder.filter((id) => c.heroById[id].talent === talent);
  }

  // Returns null if met, or a short reason string if not.
  function unmet(state, c, needs) {
    if (!needs) return null;
    if (Array.isArray(needs)) {
      for (const n of needs) { const r = unmet(state, c, n); if (r) return r; }
      return null;
    }
    if (needs.any) {
      const rs = needs.any.map((n) => unmet(state, c, n));
      return rs.some((r) => r === null) ? null : rs[0];
    }
    if (needs.talent && heroesWithTalent(state, c, needs.talent).length === 0) {
      const t = (c.talents[needs.talent] || {}).name || needs.talent;
      const who = c.heroes.filter((h) => h.talent === needs.talent).map((h) => h.name).join(' or ');
      return 'Needs a ' + t + ' hero (' + who + ')';
    }
    if (needs.hero && !state.party[needs.hero]) return 'Needs ' + c.heroById[needs.hero].name;
    if (needs.item && !(state.items[needs.item] > 0)) return 'Needs ' + ((c.items[needs.item] || {}).name || needs.item);
    if (needs.noItem && state.items[needs.noItem] > 0) return 'Already have it';
    if (needs.clue && state.clues.indexOf(needs.clue) < 0) return 'Needs a clue';
    if (needs.flag && !state.flags[needs.flag]) return 'Not yet';
    if (needs.notFlag && state.flags[needs.notFlag]) return 'Not any more';
    if (needs.ally && state.allies.indexOf(needs.ally) < 0) return 'Needs an ally';
    if (needs.gold && state.gold < needs.gold) return 'Needs ' + needs.gold + ' gold';
    if (needs.clueCount) {
      const cc = needs.clueCount;
      const have = (cc.of || Object.keys(c.clues)).filter((k) => state.clues.indexOf(k) >= 0);
      if (cc.must && cc.must.some((k) => state.clues.indexOf(k) < 0)) return 'Needs more clues';
      if (have.length < cc.min) return 'Needs ' + cc.min + ' clues';
    }
    if (needs.partySize && state.partyOrder.length < needs.partySize) return 'Needs a bigger party';
    return null;
  }
  Engine.unmet = unmet;

  function isPublicLock(needs) {
    if (!needs) return false;
    if (Array.isArray(needs)) return needs.some(isPublicLock);
    return !!(needs.talent || needs.hero || needs.gold);
  }

  function secretMatches(state, c, secret, heroId) {
    if (!secret || !heroId) return false;
    if (secret.hero) return secret.hero === heroId;
    if (secret.talent) return c.heroById[heroId].talent === secret.talent;
    return false;
  }

  function secretInParty(state, c, secret) {
    return state.partyOrder.some((h) => secretMatches(state, c, secret, h));
  }

  // Choices a given player can see in the current scene.
  Engine.choicesFor = function (state, c, pid) {
    const sc = c.scenes[state.scene];
    if (!sc || !sc.choices) return [];
    const me = state.players.find((p) => p.id === pid);
    const myHero = me && me.heroId;
    const out = [];
    sc.choices.forEach((ch, idx) => {
      if (ch.once && state.chosen.indexOf(state.scene + '#' + idx) >= 0) return;
      if (ch.secret) {
        if (!secretInParty(state, c, ch.secret)) return;
        if (!secretMatches(state, c, ch.secret, myHero)) return;
      }
      const reason = unmet(state, c, ch.needs);
      if (reason && !(ch.showLocked || isPublicLock(ch.needs))) return;
      out.push({ idx, ch, locked: !!reason, reason });
    });
    return out;
  };

  // Choices that are valid votes for anyone (used to resolve votes).
  function choiceValid(state, c, idx) {
    const sc = c.scenes[state.scene];
    const ch = sc && sc.choices && sc.choices[idx];
    if (!ch) return false;
    if (ch.once && state.chosen.indexOf(state.scene + '#' + idx) >= 0) return false;
    if (ch.secret && !secretInParty(state, c, ch.secret)) return false;
    return !unmet(state, c, ch.needs);
  }

  /* --------------------------------------------------------------- effects */

  function heroName(c, id) { return c.heroById[id].name; }

  function aliveHeroes(state) {
    return state.partyOrder.filter((id) => !state.party[id].down);
  }

  function healHero(state, id, amount) {
    const h = state.party[id];
    const before = h.hp;
    h.hp = Math.min(h.maxHp, h.hp + amount);
    if (h.hp > 0) h.down = false;
    return h.hp - before;
  }

  function applyEffects(state, c, effects, ctx, rng) {
    if (!effects) return [];
    const notes = [];
    effects.forEach((e) => {
      if (e.needs && unmet(state, c, e.needs)) return;
      if (e.item) {
        const n = e.n === undefined ? 1 : e.n;
        state.items[e.item] = Math.max(0, (state.items[e.item] || 0) + n);
        if (!state.items[e.item]) delete state.items[e.item];
        notes.push((n > 0 ? 'Gained: ' : 'Lost: ') + c.items[e.item].name);
      }
      if (e.take) {
        if (state.items[e.take]) {
          state.items[e.take] -= 1;
          if (!state.items[e.take]) delete state.items[e.take];
          notes.push('Used: ' + c.items[e.take].name);
        }
      }
      if (e.gold) {
        const g = typeof e.gold === 'number' ? e.gold : rollDice(e.gold, rng).total;
        state.gold = Math.max(0, state.gold + g);
        notes.push((g >= 0 ? '+' : '') + g + ' gold');
      }
      if (e.clue && state.clues.indexOf(e.clue) < 0) {
        state.clues.push(e.clue);
        notes.push('Clue found: ' + c.clues[e.clue].name);
      }
      if (e.flag) state.flags[e.flag] = e.value === undefined ? true : e.value;
      if (e.unflag) delete state.flags[e.unflag];
      if (e.ally && state.allies.indexOf(e.ally) < 0) {
        state.allies.push(e.ally);
        notes.push('New ally: ' + c.allies[e.ally].name);
      }
      if (e.heal) {
        targets(state, e.to || 'all', ctx, rng).forEach((id) => {
          const amt = e.heal === 'full' ? 999 : e.heal === 'half' ? Math.ceil(state.party[id].maxHp / 2) : rollDice(e.heal, rng).total;
          const got = healHero(state, id, amt);
          if (got > 0) notes.push(heroName(c, id) + ' heals ' + got);
        });
      }
      if (e.damage) {
        targets(state, e.to || 'all', ctx, rng).forEach((id) => {
          const amt = rollDice(e.damage, rng).total;
          const h = state.party[id];
          const real = Math.min(amt, h.hp - 1); // story damage never knocks a hero out
          h.hp -= Math.max(0, real);
          h.stats.taken += Math.max(0, real);
          if (real > 0) notes.push(heroName(c, id) + ' takes ' + real + ' damage');
        });
      }
      if (e.log) notes.push(e.log);
    });
    notes.forEach((n) => log(state, n));
    return notes;
  }
  Engine.applyEffects = applyEffects;

  function targets(state, to, ctx, rng) {
    const alive = state.partyOrder.slice();
    if (to === 'all') return alive;
    if (to === 'roller' || to === 'failed') return (ctx && ctx[to]) || [];
    if (to === 'random') return alive.length ? [alive[Math.floor(rng() * alive.length)]] : [];
    if (state.party[to]) return [to];
    return [];
  }

  /* ---------------------------------------------------------------- scenes */

  function goTo(state, c, target, rng) {
    state.votes = {};
    if (!target) throw new Error('Missing target from scene ' + state.scene);
    if (target.indexOf('end:') === 0) {
      endGame(state, c, target.slice(4));
      return;
    }
    const sc = c.scenes[target];
    if (!sc) throw new Error('Unknown scene: ' + target);
    state.scene = target;
    state.sceneCount += 1;
    if (state.visited.indexOf(target) < 0) state.visited.push(target);
    state.leader = (state.leader + 1) % Math.max(1, state.partyOrder.length);
    state.seq += 1;
    if (sc.onEnter) applyEffects(state, c, sc.onEnter, {}, rng);
    if (sc.ending) { endGame(state, c, sc.ending); return; }
    if (sc.combat) { startCombat(state, c, sc.combat, rng); return; }
    state.phase = 'scene';
    state.combat = null;
  }
  Engine.goTo = goTo;

  function endGame(state, c, endingId) {
    if (!c.endings[endingId]) throw new Error('Unknown ending: ' + endingId);
    state.phase = 'ending';
    state.ending = endingId;
    state.combat = null;
    state.seq += 1;
    log(state, 'Ending reached: ' + c.endings[endingId].title);
  }

  Engine.sceneText = function (state, c) {
    const sc = c.scenes[state.scene];
    if (!sc) return [];
    const paras = [].concat(sc.text || []);
    (sc.textIf || []).forEach((t) => { if (!unmet(state, c, t.needs)) paras.push(t.text); });
    return paras;
  };

  Engine.whispersFor = function (state, c, pid) {
    const sc = c.scenes[state.scene];
    const me = state.players.find((p) => p.id === pid);
    if (!sc || !sc.whispers || !me || !me.heroId) return [];
    return sc.whispers.filter((w) => secretMatches(state, c, w.to, me.heroId) && !unmet(state, c, w.needs)).map((w) => w.text);
  };

  /* ----------------------------------------------------------------- votes */

  Engine.vote = function (state, c, pid, idx, rng) {
    if (state.phase !== 'scene') return false;
    const p = state.players.find((x) => x.id === pid);
    if (!p || !p.heroId) return false;
    const visible = Engine.choicesFor(state, c, pid).find((v) => v.idx === idx && !v.locked);
    if (!visible) return false;
    state.votes[pid] = idx;
    state.seq += 1;
    Engine.checkVotes(state, c, rng);
    return true;
  };

  // Resolve if every connected player with a hero has voted.
  Engine.checkVotes = function (state, c, rng) {
    if (state.phase !== 'scene' || !Object.keys(state.votes).length) return false;
    const voters = state.players.filter((x) => x.connected && x.heroId);
    if (voters.every((x) => state.votes[x.id] !== undefined)) return Engine.resolveVotes(state, c, rng);
    return false;
  };

  Engine.leaderId = function (state) {
    const heroId = state.partyOrder[state.leader % Math.max(1, state.partyOrder.length)];
    const p = state.players.find((x) => x.heroId === heroId);
    return p ? p.id : null;
  };

  Engine.tally = function (state) {
    const counts = {};
    Object.keys(state.votes).forEach((pid) => {
      const i = state.votes[pid];
      counts[i] = (counts[i] || 0) + 1;
    });
    return counts;
  };

  Engine.resolveVotes = function (state, c, rng) {
    if (state.phase !== 'scene') return false;
    const counts = Engine.tally(state);
    let options = Object.keys(counts).map(Number).filter((i) => choiceValid(state, c, i));
    if (!options.length) return false;
    const best = Math.max.apply(null, options.map((i) => counts[i]));
    options = options.filter((i) => counts[i] === best);
    let pick = options[0];
    if (options.length > 1) {
      const leaderVote = state.votes[Engine.leaderId(state)];
      pick = options.indexOf(leaderVote) >= 0 ? leaderVote : options[Math.floor(rng() * options.length)];
    }
    resolveChoice(state, c, pick, rng);
    return true;
  };

  function statMod(c, heroId, stat) {
    return (c.heroById[heroId].stats || {})[stat] || 0;
  }

  function pickRoller(state, c, ch) {
    const chk = ch.check;
    let pool = state.partyOrder.slice();
    if (chk.roller && chk.roller.hero) pool = pool.filter((h) => h === chk.roller.hero);
    else if (chk.roller && chk.roller.talent) pool = heroesWithTalent(state, c, chk.roller.talent);
    else if (ch.secret && ch.secret.hero) pool = [ch.secret.hero];
    else if (ch.secret && ch.secret.talent) pool = heroesWithTalent(state, c, ch.secret.talent);
    else if (ch.needs && ch.needs.talent) pool = heroesWithTalent(state, c, ch.needs.talent);
    else if (ch.needs && ch.needs.hero) pool = [ch.needs.hero];
    if (!pool.length) pool = state.partyOrder.slice();
    pool.sort((a, b) => statMod(c, b, chk.stat) - statMod(c, a, chk.stat));
    return pool[0];
  }

  Engine.pickRoller = pickRoller;

  function rollCheck(state, c, heroId, stat, beat, rng) {
    const r = d(20, rng);
    const mod = statMod(c, heroId, stat) + (((c.heroById[heroId].checkBonus || {})[stat]) || 0);
    const total = r + mod;
    const pass = r === 20 || (r !== 1 && total >= beat);
    if (r === 20) state.party[heroId].stats.nat20 += 1;
    if (r === 1) state.party[heroId].stats.nat1 += 1;
    return { hero: heroId, name: heroName(c, heroId), roll: r, mod, total, beat, pass, stat };
  }

  function resolveChoice(state, c, idx, rng) {
    const sc = c.scenes[state.scene];
    const ch = sc.choices[idx];
    state.chosen.push(state.scene + '#' + idx);
    const result = { scene: sc.title, choice: ch.text, rolls: [], pass: null, text: ch.after || null, notes: [] };
    result.notes = result.notes.concat(applyEffects(state, c, ch.effects, {}, rng));
    let target = ch.goto;
    if (ch.check) {
      const chk = ch.check;
      if (chk.roller === 'all') {
        const failed = [];
        state.partyOrder.forEach((h) => {
          const r = rollCheck(state, c, h, chk.stat, chk.beat, rng);
          result.rolls.push(r);
          if (!r.pass) failed.push(h);
        });
        const passes = result.rolls.filter((r) => r.pass).length;
        result.pass = passes >= Math.ceil(result.rolls.length / 2);
        result.notes = result.notes.concat(applyEffects(state, c, chk.eachFail, { failed, roller: failed }, rng));
      } else {
        const hero = pickRoller(state, c, ch);
        const r = rollCheck(state, c, hero, chk.stat, chk.beat, rng);
        result.rolls.push(r);
        result.pass = r.pass;
      }
      const ctx = { roller: result.rolls.map((r) => r.hero) };
      if (result.pass) {
        result.text = ch.passText || result.text;
        result.notes = result.notes.concat(applyEffects(state, c, ch.passEffects, ctx, rng));
        target = ch.pass;
      } else {
        result.text = ch.failText || result.text;
        result.notes = result.notes.concat(applyEffects(state, c, ch.failEffects, ctx, rng));
        target = ch.fail;
      }
      log(state, result.rolls.map((r) => r.name + ' rolled ' + r.roll + fmtMod(r.mod) + ' = ' + r.total + ' vs ' + r.beat + (r.pass ? ' — success' : ' — fail')).join('; '));
    }
    state.last = result;
    goTo(state, c, target, rng);
  }
  Engine.resolveChoice = resolveChoice;

  /* ---------------------------------------------------------------- combat */

  const SKIP = ['stunned', 'rooted', 'frightened', 'napping', 'fetching', 'collapsed', 'confused'];

  function enemyScale(state) {
    const n = Math.max(1, state.partyOrder.length);
    return Math.max(0.45, (n + 1) / 4.4);
  }

  function startCombat(state, c, spec, rng) {
    const scale = enemyScale(state);
    const enemies = [];
    let k = 0;
    (spec.enemies || []).forEach((e) => {
      const id = typeof e === 'string' ? e : e.id;
      if (e.unless && !unmet(state, c, e.unless)) return;
      if (e.needs && unmet(state, c, e.needs)) return;
      const base = c.enemies[id];
      if (!base) throw new Error('Unknown enemy ' + id);
      const hp = Math.max(1, Math.round(base.hp * scale));
      k += 1;
      enemies.push({ uid: 'e' + k, id, name: base.name, hp, maxHp: hp, def: base.def, atk: base.atk - (state.partyOrder.length === 1 ? 2 : 0), dmg: base.dmg,
        attacks: state.partyOrder.length <= 2 ? 1 : (base.attacks || 1), ai: base.ai || 'attacker', boss: !!base.boss, statuses: {} });
    });
    // Small parties face fewer enemies: keep bosses, then the first ones listed.
    const cap = state.partyOrder.length + 1;
    while (enemies.length > cap) {
      const i = enemies.map((e) => e.boss).lastIndexOf(false);
      if (i < 0) break;
      enemies.splice(i, 1);
    }
    // Number duplicate names: Goblin, Goblin → Goblin A, Goblin B
    const seen = {};
    enemies.forEach((e) => { seen[e.name] = (seen[e.name] || 0) + 1; });
    const letters = {};
    enemies.forEach((e) => {
      if (seen[e.name] > 1) { letters[e.name] = (letters[e.name] || 0) + 1; e.name += ' ' + String.fromCharCode(64 + letters[e.name]); }
    });

    const order = [];
    state.partyOrder.forEach((id) => {
      state.party[id].uses = {};
      state.party[id].statuses = {};
      order.push({ kind: 'hero', id, init: d(20, rng) + statMod(c, id, 'DEX') });
    });
    enemies.forEach((e) => order.push({ kind: 'enemy', id: e.uid, init: d(20, rng) + (c.enemies[e.id].init || 0) }));
    order.sort((a, b) => b.init - a.init);

    state.combat = {
      enemies, summons: [], order, turn: 0, round: 1, events: [], lastRoll: null, n: 0,
      win: spec.win, lose: spec.lose || 'end:' + (c.defeatEnding || 'closing'),
      winEffects: spec.winEffects || null
    };
    state.phase = 'combat';
    cevent(state, spec.intro || 'Roll for initiative!');

    (spec.allyHelp || []).forEach((h) => {
      if (unmet(state, c, h.needs)) return;
      cevent(state, h.text);
      applyCombatFx(state, c, null, h.fx, h.target || 'auto', rng, { free: true });
    });
    checkCombatEnd(state, c, rng);
    if (state.phase === 'combat') beginTurn(state, c, rng);
  }

  function cevent(state, text) {
    state.combat.events.push(text);
    if (state.combat.events.length > 40) state.combat.events.shift();
  }

  Engine.currentTurn = function (state) {
    const cb = state.combat;
    if (!cb) return null;
    return cb.order[cb.turn % cb.order.length];
  };

  function findEnemy(state, uid) {
    return state.combat.enemies.find((e) => e.uid === uid) || state.combat.summons.find((s) => s.uid === uid);
  }

  function liveEnemies(state) { return state.combat.enemies.filter((e) => e.hp > 0); }

  function tick(statuses, key) {
    if (!statuses[key]) return;
    statuses[key] -= 1;
    if (statuses[key] <= 0) delete statuses[key];
  }

  // At the start of a turn: skip combatants who can't act.
  function beginTurn(state, c, rng) {
    let guard = 0;
    while (state.phase === 'combat' && guard++ < 50) {
      const t = Engine.currentTurn(state);
      if (t.kind === 'hero') {
        const h = state.party[t.id];
        delete h.statuses.defending;
        if (h.down) { advance(state, c, rng); continue; }
        const skip = SKIP.find((s) => h.statuses[s]);
        if (skip) {
          cevent(state, heroName(c, t.id) + ' ' + ((c.statusText || {})[skip] || 'loses a turn') + '.');
          tick(h.statuses, skip);
          if (skip === 'napping') {} // nothing
          advance(state, c, rng);
          continue;
        }
        return;
      }
      if (t.kind === 'enemy') {
        const e = findEnemy(state, t.id);
        if (!e || e.hp <= 0) { removeFromOrder(state, t.id); continue; }
        return;
      }
      if (t.kind === 'summon') {
        const s = findEnemy(state, t.id);
        if (!s || s.hp <= 0) { removeFromOrder(state, t.id); continue; }
        return;
      }
    }
  }

  function removeFromOrder(state, id) {
    const cb = state.combat;
    const i = cb.order.findIndex((o) => o.id === id);
    if (i < 0) return;
    cb.order.splice(i, 1);
    if (i < cb.turn) cb.turn -= 1;
    if (cb.turn >= cb.order.length) { cb.turn = 0; cb.round += 1; }
  }

  function advance(state, c, rng) {
    const cb = state.combat;
    cb.turn += 1;
    if (cb.turn >= cb.order.length) { cb.turn = 0; cb.round += 1; }
    state.seq += 1;
  }

  function endOfTurnTicks(state, c, t) {
    if (t.kind === 'hero') {
      const st = state.party[t.id].statuses;
      ['inspired', 'hidden', 'sticky'].forEach((s) => tick(st, s));
      if (st.raging) {
        st.raging -= 1;
        if (st.raging <= 0) { delete st.raging; st.napping = 1; cevent(state, heroName(c, t.id) + ' stops raging and needs a little nap.'); }
      }
    } else {
      const e = findEnemy(state, t.id);
      if (e) ['blind', 'exposed', 'disarmed'].forEach((s) => tick(e.statuses, s));
    }
  }

  function heroDef(state, c, id) {
    const h = state.party[id];
    return c.heroById[id].def + (h.statuses.defending ? 3 : 0);
  }

  function dealToEnemy(state, c, e, amount, by) {
    const real = Math.min(e.hp, amount);
    e.hp -= real;
    if (by && state.party[by]) state.party[by].stats.damage += real;
    if (e.hp <= 0) {
      e.hp = 0;
      cevent(state, e.name + ' is knocked out!');
      if (by && state.party[by]) state.party[by].stats.kos += 1;
    }
    return real;
  }

  function dealToHero(state, c, id, amount) {
    const h = state.party[id];
    const real = Math.min(h.hp, amount);
    h.hp -= real;
    h.stats.taken += real;
    if (h.hp <= 0) {
      h.hp = 0; h.down = true; h.statuses = {};
      cevent(state, heroName(c, id) + ' goes down!');
    }
    return real;
  }

  function attackRoll(state, c, heroId, target, stat, bonus, rng) {
    const r = d(20, rng);
    const h = state.party[heroId];
    const mod = statMod(c, heroId, stat) + (h.statuses.inspired ? 2 : 0) + (bonus || 0);
    const def = target.def - (target.statuses.exposed ? 3 : 0);
    const hit = r === 20 || (r !== 1 && r + mod >= def);
    if (r === 20) h.stats.nat20 += 1;
    if (r === 1) h.stats.nat1 += 1;
    return { roll: r, mod, total: r + mod, def, hit, crit: r === 20 };
  }

  function damageFor(state, c, heroId, dice, stat, crit, rng) {
    const h = state.party[heroId];
    let roll = rollDice(dice, rng, { crit }).total + (stat ? statMod(c, heroId, stat) : 0);
    if (h.statuses.raging) roll *= 2;
    return Math.max(1, roll);
  }

  // A hero (or ally help, heroId null) applies an effect.
  function applyCombatFx(state, c, heroId, fx, targetUid, rng, opts) {
    if (!fx) return;
    const cb = state.combat;
    const who = heroId ? heroName(c, heroId) : '';
    const pickEnemy = () => {
      let t = targetUid && targetUid !== 'auto' ? findEnemy(state, targetUid) : null;
      if (!t || t.hp <= 0 || !cb.enemies.includes(t)) {
        const live = liveEnemies(state);
        if (fx.prefer === 'boss') t = live.find((e) => e.boss) || live[0];
        else t = live.sort((a, b) => a.hp - b.hp)[0];
      }
      return t;
    };
    const pickAlly = () => {
      if (targetUid && state.party[targetUid]) return targetUid;
      return state.partyOrder.slice().sort((a, b) => (state.party[a].hp / state.party[a].maxHp) - (state.party[b].hp / state.party[b].maxHp))[0];
    };
    const enemiesHit = () => (fx.target === 'allEnemies' ? liveEnemies(state) : [pickEnemy()].filter(Boolean));

    switch (fx.kind) {
      case 'attack': {
        const times = fx.times || 1;
        for (let i = 0; i < times; i++) {
          const t = pickEnemy();
          if (!t) break;
          const a = attackRoll(state, c, heroId, t, fx.stat, fx.penalty, rng);
          cb.lastRoll = { who, target: t.name, roll: a.roll, mod: a.mod, total: a.total, def: a.def, hit: a.hit, crit: a.crit, n: ++cb.n };
          if (a.hit) {
            const dmg = damageFor(state, c, heroId, fx.dice, fx.dmgStat === false ? null : fx.stat, a.crit, rng);
            const real = dealToEnemy(state, c, t, dmg, heroId);
            cb.lastRoll.damage = real;
            cevent(state, who + (a.crit ? ' lands a CRITICAL hit on ' : ' hits ') + t.name + ' for ' + real + '.');
            if (fx.onHit && t.hp > 0) { t.statuses[fx.onHit.status] = fx.onHit.turns; cevent(state, t.name + ' is ' + fx.onHit.status + '.'); }
          } else {
            cevent(state, who + (a.roll === 1 ? ' fumbles completely' : ' misses ' + t.name) + '.');
          }
        }
        break;
      }
      case 'damage': {
        const list = enemiesHit();
        list.forEach((t) => {
          const dmg = heroId ? damageFor(state, c, heroId, fx.dice, null, false, rng) : rollDice(fx.dice, rng).total;
          const real = dealToEnemy(state, c, t, dmg, heroId);
          cevent(state, (who ? who + ' deals ' : t.name + ' takes ') + real + (who ? ' to ' + t.name : '') + '.');
          if (fx.onHit && t.hp > 0) t.statuses[fx.onHit.status] = fx.onHit.turns;
        });
        break;
      }
      case 'heal': {
        const ids = fx.target === 'allAllies' ? state.partyOrder.slice() : fx.target === 'self' ? [heroId] : [pickAlly()];
        ids.forEach((id) => {
          const got = healHero(state, id, rollDice(fx.dice, rng).total);
          if (heroId) state.party[heroId].stats.healing += got;
          cevent(state, heroName(c, id) + ' recovers ' + got + ' HP.');
          if (fx.addStatus) state.party[id].statuses[fx.addStatus] = 2;
        });
        break;
      }
      case 'status': {
        if (fx.target === 'self') { state.party[heroId].statuses[fx.status] = fx.turns; }
        else if (fx.target === 'allAllies') state.partyOrder.forEach((id) => { if (!state.party[id].down) state.party[id].statuses[fx.status] = fx.turns; });
        else {
          enemiesHit().forEach((t) => {
            if (t.boss && fx.notBoss) { cevent(state, t.name + ' shrugs it off.'); return; }
            t.statuses[fx.status] = fx.turns;
          });
        }
        if (fx.text) cevent(state, fx.text);
        break;
      }
      case 'gamble': {
        const r = d(20, rng);
        cb.lastRoll = { who, target: 'luck', roll: r, mod: 0, total: r, def: fx.threshold, hit: r >= fx.threshold, crit: r === 20, n: ++cb.n };
        if (r >= fx.threshold) { cevent(state, fx.passText || 'It works!'); applyCombatFx(state, c, heroId, fx.pass, targetUid, rng, opts); }
        else { cevent(state, fx.failText || 'Nothing happens.'); if (fx.fail) applyCombatFx(state, c, heroId, fx.fail, targetUid, rng, opts); }
        break;
      }
      case 'summon': {
        const s = fx.summon;
        const uid = 's' + (++cb.n);
        cb.summons.push({ uid, name: s.name, hp: s.hp, maxHp: s.hp, atk: s.atk, dmg: s.dmg, def: s.def || 10, owner: heroId, statuses: {} });
        const at = cb.order.findIndex((o) => o.id === heroId);
        cb.order.splice(at + 1, 0, { kind: 'summon', id: uid, init: 0 });
        cevent(state, s.name + ' joins the fight!');
        break;
      }
      case 'steal': {
        const g = rollDice(fx.gold || 'd6', rng).total;
        state.gold += g;
        const t = pickEnemy();
        if (t && fx.status) t.statuses[fx.status] = fx.turns || 2;
        cevent(state, who + ' pockets ' + g + ' gold' + (t && fx.status ? ' and ' + t.name + "'s weapon" : '') + '. Nobody can prove a thing.');
        if (fx.item && rng() < (fx.itemChance || 0.5)) { state.items[fx.item] = (state.items[fx.item] || 0) + 1; cevent(state, 'Also found: ' + c.items[fx.item].name + '.'); }
        break;
      }
      case 'multi': {
        (fx.steps || []).forEach((s) => applyCombatFx(state, c, heroId, s, targetUid, rng, opts));
        break;
      }
      default:
        throw new Error('Unknown effect kind ' + fx.kind);
    }
    if (fx.self && heroId) {
      Object.keys(fx.self).forEach((s) => { state.party[heroId].statuses[s] = fx.self[s]; });
    }
  }

  Engine.heroActions = function (state, c, heroId) {
    const h = c.heroById[heroId];
    const ph = state.party[heroId];
    const acts = [];
    const unarmed = ph.statuses.unarmed;
    acts.push({ key: 'attack', name: unarmed ? 'Punch' : h.attack.name, desc: (unarmed ? 'd4' : h.attack.dice) + ' ' + fmtMod(statMod(c, heroId, h.attack.stat)), target: 'enemy' });
    h.abilities.forEach((a) => {
      const used = ph.uses[a.id] || 0;
      const left = a.uses ? a.uses - used : null;
      acts.push({ key: 'ability:' + a.id, name: a.name, desc: a.short || a.desc, left, disabled: left !== null && left <= 0, target: targetKind(a.fx) });
    });
    return acts;
  };

  function targetKind(fx) {
    if (!fx) return 'none';
    if (fx.kind === 'heal') return fx.target === 'ally' ? 'ally' : 'none';
    if (fx.kind === 'gamble') return targetKind(fx.pass);
    if (fx.kind === 'multi') return (fx.steps || []).map(targetKind).find((k) => k !== 'none') || 'none';
    if (fx.target === 'allEnemies' || fx.target === 'self' || fx.target === 'allAllies' || fx.kind === 'summon') return 'none';
    return 'enemy';
  }
  Engine.targetKind = targetKind;

  // Main entry for a hero's turn. action: {type:'attack'|'ability'|'item'|'defend', id, target}
  Engine.combatAction = function (state, c, pid, action, rng, opts) {
    if (state.phase !== 'combat') return false;
    const t = Engine.currentTurn(state);
    if (!t || t.kind !== 'hero') return false;
    const ph = state.party[t.id];
    if (!(opts && opts.auto) && ph.owner !== pid) return false;
    const hero = c.heroById[t.id];
    const who = hero.name;
    if (action.type === 'attack') {
      const unarmed = ph.statuses.unarmed;
      applyCombatFx(state, c, t.id, { kind: 'attack', dice: unarmed ? 'd4' : hero.attack.dice, stat: hero.attack.stat }, action.target, rng);
      delete ph.statuses.hidden;
    } else if (action.type === 'ability') {
      const ab = hero.abilities.find((a) => a.id === action.id);
      if (!ab) return false;
      const used = ph.uses[ab.id] || 0;
      if (ab.uses && used >= ab.uses) return false;
      ph.uses[ab.id] = used + 1;
      ph.stats.abilities += 1;
      cevent(state, who + ' uses ' + ab.name + '!');
      if (ab.say) cevent(state, ab.say);
      applyCombatFx(state, c, t.id, ab.fx, action.target, rng);
      if (!(ab.fx.self && ab.fx.self.hidden)) delete ph.statuses.hidden;
    } else if (action.type === 'item') {
      const it = c.items[action.id];
      if (!it || !it.combat || !(state.items[action.id] > 0)) return false;
      state.items[action.id] -= 1;
      if (!state.items[action.id]) delete state.items[action.id];
      cevent(state, who + ' uses ' + it.name + '.');
      applyCombatFx(state, c, t.id, it.combat, action.target, rng);
    } else if (action.type === 'defend') {
      ph.statuses.defending = 1;
      cevent(state, who + ' raises their guard (+3 defence).');
    } else return false;
    endOfTurnTicks(state, c, t);
    advance(state, c, rng);
    checkCombatEnd(state, c, rng);
    if (state.phase === 'combat') beginTurn(state, c, rng);
    return true;
  };

  // Is the current turn one the host should play automatically?
  Engine.needsAutoStep = function (state) {
    if (state.phase !== 'combat') return false;
    const t = Engine.currentTurn(state);
    if (!t) return false;
    if (t.kind !== 'hero') return true;
    const owner = state.players.find((p) => p.id === state.party[t.id].owner);
    return !owner || !owner.connected;
  };

  Engine.autoStep = function (state, c, rng) {
    if (state.phase !== 'combat') return;
    const t = Engine.currentTurn(state);
    if (t.kind === 'hero') { Engine.combatAction(state, c, null, { type: 'attack' }, rng, { auto: true }); return; }
    if (t.kind === 'summon') {
      const s = findEnemy(state, t.id);
      const target = liveEnemies(state).sort((a, b) => a.hp - b.hp)[0];
      if (s && target) {
        const r = d(20, rng);
        if (r + s.atk >= target.def - (target.statuses.exposed ? 3 : 0)) {
          const dmg = dealToEnemy(state, c, target, rollDice(s.dmg, rng).total, s.owner);
          cevent(state, s.name + ' bites ' + target.name + ' for ' + dmg + '.');
        } else cevent(state, s.name + ' snaps at ' + target.name + ' and misses.');
      }
    } else enemyTurn(state, c, findEnemy(state, t.id), rng);
    endOfTurnTicks(state, c, t);
    advance(state, c, rng);
    checkCombatEnd(state, c, rng);
    if (state.phase === 'combat') beginTurn(state, c, rng);
  };

  function enemyTurn(state, c, e, rng) {
    const cb = state.combat;
    const skip = SKIP.find((s) => e.statuses[s]);
    if (skip) {
      cevent(state, e.name + ' ' + ((c.statusText || {})[skip] || 'loses a turn') + '.');
      tick(e.statuses, skip);
      return;
    }
    const base = c.enemies[e.id];
    if (e.ai === 'healer') {
      const hurt = liveEnemies(state).filter((x) => x.hp < x.maxHp && x.uid !== e.uid).sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      if (hurt && rng() < 0.7) {
        const amt = rollDice(base.heal || 'd4+1', rng).total;
        hurt.hp = Math.min(hurt.maxHp, hurt.hp + amt);
        cevent(state, e.name + ' ' + (base.healText || 'heals') + ' ' + hurt.name + ' (+' + amt + ').');
        return;
      }
    }
    for (let i = 0; i < e.attacks; i++) {
      const heroes = aliveHeroes(state);
      const visible = heroes.filter((h) => !state.party[h].statuses.hidden);
      const summons = cb.summons.filter((s) => s.hp > 0);
      const pool = (visible.length ? visible : heroes).map((h) => ({ kind: 'hero', id: h })).concat(summons.map((s) => ({ kind: 'summon', id: s.uid })));
      if (!pool.length) return;
      const tgt = pool[Math.floor(rng() * pool.length)];
      const r = d(20, rng);
      const atk = e.atk - (e.statuses.blind ? 5 : 0);
      const verb = (base.verbs && base.verbs[Math.floor(rng() * base.verbs.length)]) || 'attacks';
      if (tgt.kind === 'summon') {
        const s = findEnemy(state, tgt.id);
        if (r + atk >= s.def) {
          const dmg = rollDice(e.dmg, rng).total;
          s.hp = Math.max(0, s.hp - dmg);
          cevent(state, e.name + ' ' + verb + ' ' + s.name + (s.hp <= 0 ? ', who is mashed.' : ' for ' + dmg + '.'));
        } else cevent(state, e.name + ' misses ' + s.name + '.');
        continue;
      }
      const ph = state.party[tgt.id];
      const def = heroDef(state, c, tgt.id);
      cb.lastRoll = { who: e.name, target: heroName(c, tgt.id), roll: r, mod: atk, total: r + atk, def, hit: false, crit: r === 20, n: ++cb.n, enemy: true };
      if (ph.statuses.collapsed) {
        cevent(state, e.name + ' ' + verb + ' ' + heroName(c, tgt.id) + ', who falls to pieces just in time. Clatter.');
        continue;
      }
      if (r === 20 || (r !== 1 && r + atk >= def)) {
        let dmg = rollDice(e.dmg, rng, { crit: r === 20 }).total;
        if (e.statuses.disarmed) dmg = Math.ceil(dmg / 2);
        const real = dealToHero(state, c, tgt.id, Math.max(1, dmg));
        cb.lastRoll.hit = true; cb.lastRoll.damage = real;
        cevent(state, e.name + ' ' + verb + ' ' + heroName(c, tgt.id) + ' for ' + real + '.');
      } else {
        cevent(state, e.name + ' ' + verb + ' ' + heroName(c, tgt.id) + ' but misses.');
      }
    }
  }

  function checkCombatEnd(state, c, rng) {
    const cb = state.combat;
    if (!cb) return;
    if (liveEnemies(state).length === 0) {
      cevent(state, 'Victory!');
      log(state, 'Won the fight at ' + c.scenes[state.scene].title + '. Everyone catches their breath.');
      finishCombat(state, c, true);
      const notes = applyEffects(state, c, cb.winEffects, {}, rng);
      state.last = { scene: c.scenes[state.scene].title, choice: 'The fight is won.', rolls: [], pass: true, text: c.scenes[state.scene].combat.winText || null, notes, combat: true };
      goTo(state, c, cb.win, rng);
      return;
    }
    if (aliveHeroes(state).length === 0) {
      log(state, 'The party was knocked out at ' + c.scenes[state.scene].title + '.');
      finishCombat(state, c, false);
      state.last = { scene: c.scenes[state.scene].title, choice: 'Everything goes dark.', rolls: [], pass: false, text: c.scenes[state.scene].combat.loseText || null, notes: [], combat: true };
      goTo(state, c, cb.lose, rng);
    }
  }

  function finishCombat(state, c, won) {
    state.partyOrder.forEach((id) => {
      const h = state.party[id];
      h.statuses = {};
      h.uses = {};
      if (h.down || h.hp <= 0) { h.down = false; h.hp = 0; }
      // Catch your breath: a quarter of max HP back after a win, 1 HP after a loss.
      h.hp = Math.min(h.maxHp, h.hp + (won ? Math.ceil(h.maxHp / 4) : 1));
    });
    state.combat = null;
  }

  /* --------------------------------------------------------- items & rest */

  Engine.useItem = function (state, c, pid, itemId, heroId, rng) {
    if (state.phase !== 'scene') return false;
    const it = c.items[itemId];
    const p = state.players.find((x) => x.id === pid);
    if (!it || !it.use || !(state.items[itemId] > 0) || !p) return false;
    const target = heroId && state.party[heroId] ? heroId : p.heroId;
    state.items[itemId] -= 1;
    if (!state.items[itemId]) delete state.items[itemId];
    applyEffects(state, c, [Object.assign({ to: target }, it.use)], {}, rng);
    log(state, heroName(c, p.heroId) + ' used ' + it.name + '.');
    state.seq += 1;
    return true;
  };

  /* ---------------------------------------------------------------- awards */

  Engine.awards = function (state, c) {
    const defs = [
      { key: 'damage', title: 'Most damage', fmt: (v) => v + ' damage dealt' },
      { key: 'healing', title: 'Best healer', fmt: (v) => v + ' HP healed' },
      { key: 'kos', title: 'Most knockouts', fmt: (v) => v + ' foes flattened' },
      { key: 'taken', title: 'Punching bag', fmt: (v) => v + ' damage taken' },
      { key: 'nat20', title: 'Luckiest', fmt: (v) => v + ' natural 20s' },
      { key: 'nat1', title: 'Unluckiest', fmt: (v) => v + ' natural 1s' },
      { key: 'abilities', title: 'Show-off', fmt: (v) => v + ' abilities used' }
    ];
    const ids = state.partyOrder.slice();
    const given = {};
    const used = {};
    // Give each hero the award they lead in, best margin first.
    const cands = [];
    defs.forEach((dd) => {
      ids.forEach((id) => {
        const v = state.party[id].stats[dd.key];
        const others = ids.filter((x) => x !== id).map((x) => state.party[x].stats[dd.key]);
        const lead = v - (others.length ? Math.max.apply(null, others) : 0);
        if (v > 0) cands.push({ id, dd, v, lead });
      });
    });
    cands.sort((a, b) => b.lead - a.lead || b.v - a.v);
    cands.forEach((cd) => {
      if (given[cd.id] || used[cd.dd.key]) return;
      given[cd.id] = { title: cd.dd.title, text: cd.dd.fmt(cd.v) };
      used[cd.dd.key] = true;
    });
    return ids.map((id) => ({ heroId: id, name: heroName(c, id), award: given[id] || { title: 'Was there', text: c.heroById[id].fallbackAward || 'Made it to the end' } }));
  };

  /* ------------------------------------------------------------------ view */

  // Everything a player's screen needs, computed from the shared state.
  Engine.view = function (state, c, pid) {
    const me = state.players.find((p) => p.id === pid) || null;
    const v = { phase: state.phase, me, players: state.players };
    if (state.phase === 'scene') {
      const tally = Engine.tally(state);
      const mine = Engine.choicesFor(state, c, pid);
      const visibleIdx = mine.map((x) => x.idx);
      const secretVotes = Object.keys(state.votes).filter((p) => visibleIdx.indexOf(state.votes[p]) < 0).length;
      v.choices = mine.map((x) => ({
        idx: x.idx, text: x.ch.text, locked: x.locked, reason: x.reason, tag: x.ch.tag || null, secret: !!x.ch.secret,
        check: x.ch.check ? x.ch.check : null,
        voters: Object.keys(state.votes).filter((p) => state.votes[p] === x.idx),
        votes: tally[x.idx] || 0, mine: me && state.votes[me.id] === x.idx
      }));
      v.secretVotes = secretVotes;
      v.whispers = Engine.whispersFor(state, c, pid);
      v.leader = Engine.leaderId(state);
      v.waitingOn = state.players.filter((p) => p.connected && p.heroId && state.votes[p.id] === undefined).map((p) => p.id);
    }
    if (state.phase === 'combat') {
      const t = Engine.currentTurn(state);
      v.turn = t;
      v.myTurn = !!(t && t.kind === 'hero' && state.party[t.id].owner === pid);
      if (v.myTurn) v.actions = Engine.heroActions(state, c, t.id);
    }
    if (state.phase === 'ending') v.awards = Engine.awards(state, c);
    return v;
  };

  /* ---------------------------------------------------------------- export */

  // Seeded random numbers for tests (mulberry32).
  Engine.makeRng = function (seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
  else root.Engine = Engine;
})(typeof globalThis !== 'undefined' ? globalThis : this);
