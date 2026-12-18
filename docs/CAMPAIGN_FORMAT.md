# Writing a campaign

A campaign is a folder with a `campaign.json` file, some scene files and its art. Everything is plain JSON. The best example is `campaigns/grimspire/`, so copy it and change things.

After every change, run:

```
node tools/validate.js campaigns/your-campaign
```

It checks that every link points somewhere real, that every scene and ending can be reached and that nobody can get stuck. Then it plays the campaign 500 times at random and tells you how often each ending happens.

## campaign.json

```json
{
  "format": 1,
  "id": "my-quest",
  "title": "My Quest",
  "tagline": "One line about it.",
  "length": "about an hour",
  "players": "1–4 heroes",
  "start": "first-scene-id",
  "startGold": 10,
  "startItems": { "healing-draught": 1 },
  "defeatEnding": "closing",
  "sceneFiles": ["scenes/act1.json", "scenes/act2.json"],
  "acts": { "1": "The Village", "2": "The Mountain" },
  "floors": 6,
  "stats": ["STR", "DEX", "INT", "CHA"],
  "statNames": { "STR": "Strength", "DEX": "Dexterity", "INT": "Intelligence", "CHA": "Charm" },
  "talents": { … },
  "statusText": { … },
  "heroes": [ … ],
  "enemies": { … },
  "items": { … },
  "clues": { … },
  "allies": { … },
  "endings": { … }
}
```

- `defeatEnding` is where the party goes when everyone is knocked out in a fight that doesn't say otherwise.
- `floors` is optional. If you set it, scenes with a `"floor"` number show a progress bar in the top corner.
- Art paths are relative to the campaign folder. A full `https://` address also works.

### Talents

Each hero has one talent. Choices can require a talent, so a choice only appears (or appears locked) depending on who's at the table.

```json
"talents": {
  "lockpick": { "name": "Lockpick", "color": "#7ac8ff", "does": "locks & traps" }
}
```

### Heroes

```json
{
  "id": "dave", "name": "Dave", "cls": "Human · Rogue (accountant)", "talent": "lockpick",
  "art": "art/dave.svg", "hp": 18, "def": 13,
  "stats": { "STR": 0, "DEX": 2, "INT": 2, "CHA": 0 },
  "quirk": "Just a guy.",
  "attack": { "name": "Letter Opener", "dice": "d6", "stat": "DEX" },
  "abilities": [
    { "id": "audit", "name": "Audit", "uses": 2, "short": "−3 defence",
      "desc": "Reveal an enemy's weakness.", "say": "Optional line shown when used.",
      "fx": { "kind": "status", "status": "exposed", "turns": 3, "target": "enemy" } }
  ],
  "fallbackAward": "Shown at the end if they win no other award"
}
```

- `def` is how hard the hero is to hit: an enemy rolls d20 + its `atk` and needs to reach it.
- `stats` are modifiers added to d20 rolls.
- `uses` is per fight. Leave it out for unlimited.
- Small parties are boosted automatically: solo heroes get +35% HP, pairs +15%.

### Ability effects (`fx`)

| kind | what it does | fields |
|---|---|---|
| `attack` | attack roll (d20 + stat vs defence), then damage | `dice`, `stat`, `times`, `penalty`, `onHit: {status, turns}` |
| `damage` | automatic damage, no roll | `dice`, `target`: `enemy` or `allEnemies` |
| `heal` | heal HP (also revives a downed hero) | `dice`, `target`: `ally`, `self` or `allAllies`, `addStatus` |
| `status` | give a status | `status`, `turns`, `target`: `enemy`, `allEnemies`, `self`, `allAllies`; `notBoss: true` |
| `gamble` | roll d20; at or above `threshold`, do `pass` | `threshold`, `pass`, `fail`, `passText`, `failText` |
| `summon` | add an ally creature that attacks every turn | `summon: {name, hp, atk, dmg, def}` |
| `steal` | take gold, maybe an item, and disarm | `gold`, `item`, `itemChance`, `status`, `turns` |
| `multi` | several effects in a row | `steps: [ … ]` |

Any effect can also have `"self": { "status": turns }` to give the user a status afterwards, like Snorri's `fetching`.

Statuses the engine understands:

- **Enemies:** `stunned`, `rooted`, `frightened` (skip a turn); `blind` (−5 to hit); `exposed` (−3 defence); `disarmed` (half damage).
- **Heroes:** `inspired` (+2 to hit); `raging` (double damage, then a nap); `hidden` (enemies pick someone else); `collapsed` (every hit misses, then skip a turn); `unarmed` (attack becomes d4); `fetching` and `napping` (skip a turn).

### Enemies

```json
"goblin": { "name": "Crumpet Goblin", "hp": 8, "def": 12, "atk": 3, "dmg": "d6",
            "verbs": ["stabs", "bites"], "note": "wears a purple hat" }
```

Optional fields:

- `attacks`: attacks per turn.
- `boss: true`: ignores `notBoss` effects and is always kept in small-party fights.
- `ai: "healer"` with `heal` and `healText`: heals hurt allies instead of attacking, most of the time.
- `init`: initiative bonus.

Enemy HP scales with party size: full HP for four heroes, less for smaller parties. Parties of one or two also face fewer enemies at once.

### Items, clues, allies

```json
"items":  { "healing-draught": { "name": "Healing Draught", "desc": "Heals 2d4+2.",
                                 "use": { "heal": "2d4+2" },
                                 "combat": { "kind": "heal", "dice": "2d4+2", "target": "ally" } } },
"clues":  { "diary": { "name": "The Baron's Diary", "desc": "…" } },
"allies": { "gordo": { "name": "Gordo the Troll" } }
```

An item with `use` can be used between scenes, and one with `combat` can be used in fights. Items without either are just things the party carries, used by choices with `needs: {item}`.

### Endings

```json
"birthday": { "title": "The Baron's Birthday", "kind": "THE BEST ONE", "color": "#7ad07a",
              "art": "art/summit.svg", "text": ["Paragraph one.", "Paragraph two."] }
```

## Scene files

Each scene file is an object of scenes keyed by id:

```json
{
  "gate": {
    "act": 3, "floor": 0, "title": "The Grimspire Gate", "art": "art/castle.svg",
    "text": ["Paragraph.", "Another paragraph."],
    "textIf": [{ "needs": { "flag": "baron_warned" }, "text": "Extra paragraph if true." }],
    "whispers": [{ "to": { "hero": "dave" }, "text": "Only Dave's player sees this." }],
    "onEnter": [{ "item": "rusty-key" }],
    "choices": [ … ]
  }
}
```

A scene has **choices**, a **combat**, or an **ending** (`"ending": "closing"`). Whispers can go `to` a `hero` or a `talent`.

### Choices

```json
{ "text": "Pick the lock", "needs": { "talent": "lockpick" },
  "check": { "stat": "DEX", "beat": 13 },
  "passText": "Click.", "failText": "Click. Then a bell.",
  "pass": "courtyard", "fail": "gate-alarm",
  "passEffects": [ … ], "failEffects": [ … ] }
```

```json
{ "text": "Shout CRUMPET!", "secret": { "hero": "honksworth" }, "goto": "courtyard",
  "after": "Text shown on the next scene.", "effects": [{ "flag": "quiet" }] }
```

- `goto` is a scene id, or `end:<ending-id>` to finish the game.
- `needs` decides whether a choice is available. If the requirement is a `talent`, `hero` or `gold`, players see the choice locked with a reason. For anything else (`item`, `clue`, `flag`, `ally` …) the choice stays hidden until it's met, so you can hide surprises.
- `secret` shows the choice only to the player whose hero matches (`hero` or `talent`).
- `once: true` hides a choice after it's been picked. This is useful for choices that loop back to the same scene, such as "Ask about the castle".
- `effects` happen as soon as the choice wins the vote.

**Who rolls a check.** By default, the hero with the best value in that stat rolls, among the heroes the choice is about: the talent holder, the named hero, or the whole party. Set `"roller": {"hero": "thistle"}` or `{"talent": "arcane"}` to choose. With `"roller": "all"`, everyone rolls and the majority decides; `eachFail` effects then apply to each hero who failed (use `"to": "failed"`).

### Requirements (`needs`)

```json
{ "talent": "charm" }      { "hero": "snorri" }      { "item": "rusty-key" }    { "noItem": "birthday-cake" }
{ "clue": "diary" }        { "flag": "heard_birthday" }  { "notFlag": "robbed_gordo" }
{ "ally": "gordo" }        { "gold": 20 }            { "partySize": 3 }
{ "clueCount": { "min": 3, "must": ["diary"] } }
[ { "talent": "charm" }, { "gold": 5 } ]          (all of them)
{ "any": [ { "hero": "brenda" }, { "item": "lute" } ] }   (one of them)
```

### Effects

```json
{ "item": "crumpet" }            { "item": "crumpet", "n": 2 }     { "take": "birthday-cake" }
{ "gold": 10 }                   { "gold": -5 }                    { "gold": "2d6" }
{ "clue": "smile" }              { "flag": "quiet" }               { "unflag": "quiet" }
{ "ally": "gordo" }
{ "heal": "2d6", "to": "all" }   { "heal": "full" }                { "heal": "half", "to": "glorp" }
{ "damage": "d4", "to": "roller" }   (to: all, roller, failed, random or a hero id)
{ "log": "A line for the game log." }
```

Story damage never knocks a hero below 1 HP. Only fights can do that.

### Combat

```json
"combat": {
  "intro": "Roll for initiative!",
  "enemies": ["goblin", "goblin",
              { "id": "bertha", "unless": { "flag": "bertha_friend" } },
              { "id": "guard", "needs": { "flag": "baron_warned" } }],
  "allyHelp": [{ "needs": { "ally": "gordo" }, "text": "Gordo arrives!",
                 "fx": { "kind": "damage", "dice": "2d8", "target": "enemy", "prefer": "boss" } }],
  "win": "next-scene", "lose": "end:closing",
  "winEffects": [{ "gold": "2d6" }],
  "winText": "Shown after winning.", "loseText": "Shown after losing."
}
```

`allyHelp` effects fire once at the start of the fight if their `needs` are met. That's how friends made earlier turn up for the finale.

## Tips

- Give every scene at least one choice with no requirement, so no party can get stuck. The validator warns you if you don't.
- Hand out secret choices and whispers to every hero across the campaign, so everyone gets a moment.
- Run the validator with `--games 2000` and look at the ending percentages. If a fight wins almost every time or loses most of the time, tweak enemy `hp`, `atk` or `dmg`.
