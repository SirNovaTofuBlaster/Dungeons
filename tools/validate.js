#!/usr/bin/env node
/*
 * Checks a campaign for mistakes, then plays it hundreds of times at random.
 *
 *   node tools/validate.js                      (checks campaigns/grimspire)
 *   node tools/validate.js campaigns/my-quest   (checks another campaign)
 *   node tools/validate.js --games 2000         (more random playthroughs)
 */
'use strict';
const fs = require('fs');
const path = require('path');
const Engine = require('../js/engine.js');

const args = process.argv.slice(2);
let dir = 'campaigns/grimspire';
let games = 500;
for (let i = 0; i < args.length; i++) {
  if (args[i] === '--games') games = parseInt(args[++i], 10);
  else dir = args[i];
}
const root = path.resolve(__dirname, '..', dir);
const main = JSON.parse(fs.readFileSync(path.join(root, 'campaign.json'), 'utf8'));
const parts = (main.sceneFiles || []).map((f) => JSON.parse(fs.readFileSync(path.join(root, f), 'utf8')));
const c = Engine.assembleCampaign(main, parts);

const errors = [];
const warnings = [];
const err = (m) => errors.push(m);
const warn = (m) => warnings.push(m);

/* ---------- static checks ---------- */

const flagsSet = new Set();
const flagsRead = new Set();

function checkTarget(where, t) {
  if (!t) return err(where + ': missing target');
  if (t.startsWith('end:')) { if (!c.endings[t.slice(4)]) err(where + ': unknown ending ' + t); return; }
  if (!c.scenes[t]) err(where + ': unknown scene ' + t);
}

function checkNeeds(where, n) {
  if (!n) return;
  if (Array.isArray(n)) return n.forEach((x) => checkNeeds(where, x));
  if (n.any) return n.any.forEach((x) => checkNeeds(where, x));
  if (n.talent && !c.talents[n.talent]) err(where + ': unknown talent ' + n.talent);
  if (n.hero && !c.heroById[n.hero]) err(where + ': unknown hero ' + n.hero);
  ['item', 'noItem'].forEach((k) => { if (n[k] && !c.items[n[k]]) err(where + ': unknown item ' + n[k]); });
  if (n.clue && !c.clues[n.clue]) err(where + ': unknown clue ' + n.clue);
  if (n.ally && !c.allies[n.ally]) err(where + ': unknown ally ' + n.ally);
  if (n.flag) flagsRead.add(n.flag);
  if (n.notFlag) flagsRead.add(n.notFlag);
  if (n.clueCount) (n.clueCount.must || []).forEach((k) => { if (!c.clues[k]) err(where + ': unknown clue ' + k); });
}

function checkEffects(where, list) {
  (list || []).forEach((e) => {
    checkNeeds(where, e.needs);
    if (e.item && !c.items[e.item]) err(where + ': unknown item ' + e.item);
    if (e.take && !c.items[e.take]) err(where + ': unknown item ' + e.take);
    if (e.clue && !c.clues[e.clue]) err(where + ': unknown clue ' + e.clue);
    if (e.ally && !c.allies[e.ally]) err(where + ': unknown ally ' + e.ally);
    if (e.flag) flagsSet.add(e.flag);
    if (e.heal && e.heal !== 'full' && e.heal !== 'half') Engine.parseDice(e.heal);
    if (e.damage) Engine.parseDice(e.damage);
    if (e.gold && typeof e.gold !== 'number') Engine.parseDice(e.gold);
  });
}

function checkFx(where, fx) {
  if (!fx) return;
  const kinds = ['attack', 'damage', 'heal', 'status', 'gamble', 'summon', 'steal', 'multi'];
  if (kinds.indexOf(fx.kind) < 0) err(where + ': unknown effect kind ' + fx.kind);
  if (fx.dice) Engine.parseDice(fx.dice);
  if (fx.pass) checkFx(where, fx.pass);
  if (fx.fail) checkFx(where, fx.fail);
  (fx.steps || []).forEach((s) => checkFx(where, s));
}

c.heroes.forEach((h) => {
  const w = 'hero ' + h.id;
  if (!c.talents[h.talent]) err(w + ': unknown talent ' + h.talent);
  if (!h.attack || !h.attack.dice) err(w + ': needs an attack');
  else Engine.parseDice(h.attack.dice);
  (h.abilities || []).forEach((a) => checkFx(w + ' ' + a.id, a.fx));
  if (!fs.existsSync(path.join(root, h.art))) err(w + ': art not found ' + h.art);
});
Object.keys(c.enemies).forEach((id) => Engine.parseDice(c.enemies[id].dmg));
Object.keys(c.items).forEach((id) => checkFx('item ' + id, c.items[id].combat));
Object.keys(c.endings).forEach((id) => {
  const e = c.endings[id];
  if (e.art && !fs.existsSync(path.join(root, e.art))) err('ending ' + id + ': art not found ' + e.art);
});

checkTarget('start', c.start);
Object.keys(c.scenes).forEach((id) => {
  const s = c.scenes[id];
  const w = 'scene ' + id;
  if (!s.title) err(w + ': no title');
  if (s.art && !fs.existsSync(path.join(root, s.art))) err(w + ': art not found ' + s.art);
  checkEffects(w + ' onEnter', s.onEnter);
  (s.textIf || []).forEach((t) => checkNeeds(w + ' textIf', t.needs));
  (s.whispers || []).forEach((t) => { if (t.to.hero && !c.heroById[t.to.hero]) err(w + ': whisper to unknown hero'); checkNeeds(w, t.needs); });
  if (s.ending) { if (!c.endings[s.ending]) err(w + ': unknown ending ' + s.ending); return; }
  if (s.combat) {
    const cb = s.combat;
    (cb.enemies || []).forEach((e) => {
      const eid = typeof e === 'string' ? e : e.id;
      if (!c.enemies[eid]) err(w + ': unknown enemy ' + eid);
      if (e.needs) checkNeeds(w, e.needs);
      if (e.unless) checkNeeds(w, e.unless);
    });
    (cb.allyHelp || []).forEach((h) => { checkNeeds(w, h.needs); checkFx(w, h.fx); });
    checkEffects(w + ' win', cb.winEffects);
    checkTarget(w + ' win', cb.win);
    if (cb.lose) checkTarget(w + ' lose', cb.lose);
    return;
  }
  if (!s.choices || !s.choices.length) err(w + ': no choices, combat or ending');
  (s.choices || []).forEach((ch, i) => {
    const cw = w + ' choice ' + (i + 1);
    checkNeeds(cw, ch.needs);
    checkEffects(cw, ch.effects);
    if (ch.secret && ch.secret.hero && !c.heroById[ch.secret.hero]) err(cw + ': secret for unknown hero');
    if (ch.check) {
      if (c.stats.indexOf(ch.check.stat) < 0) err(cw + ': unknown stat ' + ch.check.stat);
      checkTarget(cw + ' pass', ch.pass);
      checkTarget(cw + ' fail', ch.fail);
      checkEffects(cw, ch.passEffects);
      checkEffects(cw, ch.failEffects);
      checkEffects(cw, ch.check.eachFail);
    } else checkTarget(cw, ch.goto);
  });
  // Every scene needs at least one choice nobody can be locked out of.
  const open = (s.choices || []).some((ch) => !ch.needs && !ch.secret);
  if (!open) warn(w + ': every choice has a requirement; a party could get stuck here');
});

flagsRead.forEach((f) => { if (!flagsSet.has(f)) err('flag "' + f + '" is checked but never set'); });

/* ---------- reachability ---------- */

const edges = {};
Object.keys(c.scenes).forEach((id) => {
  const s = c.scenes[id];
  const out = [];
  if (s.ending) out.push('end:' + s.ending);
  if (s.combat) { out.push(s.combat.win); out.push(s.combat.lose || 'end:' + (c.defeatEnding || 'closing')); }
  (s.choices || []).forEach((ch) => { [ch.goto, ch.pass, ch.fail].forEach((t) => t && out.push(t)); });
  edges[id] = out;
});
const seen = new Set([c.start]);
const queue = [c.start];
while (queue.length) {
  const id = queue.shift();
  (edges[id] || []).forEach((t) => { if (!seen.has(t)) { seen.add(t); if (c.scenes[t]) queue.push(t); } });
}
Object.keys(c.scenes).forEach((id) => { if (!seen.has(id)) err('scene ' + id + ' can never be reached'); });
Object.keys(c.endings).forEach((id) => { if (!seen.has('end:' + id)) err('ending ' + id + ' can never be reached'); });

/* ---------- random playthroughs ---------- */

const endingCounts = {};
const sceneHits = {};
let totalScenes = 0;
let totalFights = 0;
let stuck = 0;

for (let g = 0; g < games && !errors.length; g++) {
  const rng = Engine.makeRng(1000 + g);
  const st = Engine.newGame(c);
  const size = 1 + Math.floor(rng() * 4);
  const pool = c.heroes.map((h) => h.id).sort(() => rng() - 0.5);
  for (let p = 0; p < size; p++) {
    Engine.addPlayer(st, { id: 'p' + p, name: 'P' + p });
    Engine.pickHero(st, c, 'p' + p, pool[p]);
  }
  Engine.start(st, c, rng);
  let steps = 0;
  try {
    while (st.phase !== 'ending' && steps++ < 4000) {
      if (st.phase === 'scene') {
        sceneHits[st.scene] = (sceneHits[st.scene] || 0) + 1;
        totalScenes++;
        // Sometimes use an item first.
        if (rng() < 0.05 && st.items['healing-draught']) Engine.useItem(st, c, 'p0', 'healing-draught', null, rng);
        const before = st.sceneCount;
        let voted = 0;
        st.players.forEach((p) => {
          if (st.phase !== 'scene' || st.sceneCount !== before) return;
          const opts = Engine.choicesFor(st, c, p.id).filter((o) => !o.locked);
          if (!opts.length) return;
          if (Engine.vote(st, c, p.id, opts[Math.floor(rng() * opts.length)].idx, rng)) voted++;
        });
        if (st.sceneCount !== before || st.phase !== 'scene') continue;
        if (!voted) { stuck++; err('stuck: nobody can vote in ' + st.scene); break; }
        Engine.resolveVotes(st, c, rng);
      } else if (st.phase === 'combat') {
        if (!st.combat.counted) { st.combat.counted = true; totalFights++; sceneHits[st.scene] = (sceneHits[st.scene] || 0) + 1; }
        if (Engine.needsAutoStep(st)) { Engine.autoStep(st, c, rng); continue; }
        const t = Engine.currentTurn(st);
        const owner = st.party[t.id].owner;
        // A simple, sensible player: heal whoever is badly hurt, otherwise
        // attack, and use an ability now and then.
        const acts = Engine.heroActions(st, c, t.id).filter((a) => !a.disabled);
        const hurt = st.partyOrder.find((h) => !st.party[h].down && st.party[h].hp < st.party[h].maxHp * 0.35);
        const healer = acts.find((a) => a.target === 'ally');
        let a = acts[0];
        if (hurt && healer) a = healer;
        else if (rng() < 0.4) a = acts[Math.floor(rng() * acts.length)];
        let action;
        if (a.key === 'attack') action = { type: 'attack' };
        else action = { type: 'ability', id: a.key.split(':')[1], target: a.target === 'ally' ? (hurt || t.id) : undefined };
        if (hurt && !healer && st.items['healing-draught']) action = { type: 'item', id: 'healing-draught', target: hurt };
        if (rng() < 0.03) action = { type: 'defend' };
        const enemies = st.combat.enemies.filter((e) => e.hp > 0);
        action.target = action.target || (a.target === 'ally' ? t.id : enemies.length ? enemies[Math.floor(rng() * enemies.length)].uid : null);
        if (!Engine.combatAction(st, c, owner, action, rng)) { err('combat action refused in ' + st.scene + ': ' + JSON.stringify(action)); break; }
      }
    }
    if (st.phase !== 'ending') { stuck++; err('game ' + g + ' never ended (last scene ' + st.scene + ')'); }
    else endingCounts[st.ending] = (endingCounts[st.ending] || 0) + 1;
  } catch (e) {
    err('game ' + g + ' crashed in ' + st.scene + ': ' + e.stack);
  }
}

/* ---------- report ---------- */

console.log('Campaign: ' + c.title);
console.log('  ' + Object.keys(c.scenes).length + ' scenes, ' + Object.keys(c.endings).length + ' endings, ' + c.heroes.length + ' heroes, ' + Object.keys(c.enemies).length + ' enemies');
if (!errors.length) {
  console.log('\nRandom playthroughs: ' + games + ' (story choices are random, so real groups do better)');
  console.log('  average scenes per game: ' + (totalScenes / games).toFixed(1) + ', fights: ' + (totalFights / games).toFixed(1));
  console.log('  endings:');
  Object.keys(c.endings).forEach((id) => console.log('    ' + (c.endings[id].title + ' ').padEnd(28, '.') + ' ' + ((endingCounts[id] || 0) * 100 / games).toFixed(1) + '%'));
  const never = Object.keys(c.scenes).filter((id) => !sceneHits[id]);
  if (never.length) warn('scenes no random game visited (may need specific heroes or luck): ' + never.join(', '));
}
warnings.forEach((w) => console.log('WARNING: ' + w));
if (errors.length) {
  console.log('\n' + errors.length + ' problem(s):');
  errors.slice(0, 40).forEach((e) => console.log('  ✗ ' + e));
  process.exit(1);
}
console.log('\nAll checks passed.');
