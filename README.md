# Dungeons

A tabletop adventure game for 1–4 friends, played in the browser. One person hosts, everyone else joins with a 5-letter room code, and you play through a written campaign together: voting on choices, rolling dice and fighting turn-based battles. There's no server, no accounts and no API keys. It's just a static website.

The first campaign is **The Last Pint of Grimspire**: a pub brawl, a stolen magic tankard, and a castle to climb floor by floor. It has 74 scenes, 10 heroes and 6 endings.

## How to play

1. Open the site and press **Host a game**. You'll get a room code and an invite link.
2. Send the link to up to three friends. They open it, type their name and press **Join**.
3. Everyone picks a hero, then the host presses **Begin the adventure**.

**Story scenes.** Everyone votes at the same time. Each scene names a hero who breaks ties, and that job rotates. Some choices only show up if someone at the table has the right **talent** (only a Lockpick hero can pick a lock). Others need an item or a clue you found earlier. Some are **secret**: they only appear on one player's screen. Choices with a dice roll take the best-suited hero's d20 plus a stat against a target number, and success and failure lead to different scenes.

**Fights.** Fights take turns in initiative order. On your turn you attack, use one of your hero's two abilities, use an item or defend. Enemies take their turns automatically. You catch your breath after every win, and story damage never knocks anyone out.

**Private messages.** Each player can get private messages about their own hero ("Only you can see this").

**On one screen.** You can also play without connecting anyone: press **Play on one screen**, add a seat for each player and pass the device around.

If a friend's browser drops out, they can open the link again and rejoin with the same hero. If the host's tab closes, the host can press **Resume your last game**, and friends rejoin with the same code.

## Putting it online (GitHub Pages)

1. In this repo on GitHub, go to **Settings → Pages**.
2. Under "Build and deployment", choose **Deploy from a branch**, pick `main` and `/ (root)`, and save.
3. After a minute the game is live at `https://<your-username>.github.io/Dungeons/`.

## Running it on your own computer

The site has to be served by a web server (opening `index.html` straight from disk won't load the campaign). From this folder:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## How the connection works

The host's browser *is* the game. It runs all the rules and sends every player the current state. Players connect browser-to-browser using [PeerJS](https://peerjs.com) (bundled in `vendor/`), which uses the free public PeerJS service only to introduce the browsers to each other. If that service is ever down, **Play on one screen** still works. You can also point the game at your own PeerJS server by setting `window.DUNGEONS_PEER_OPTIONS` before `js/net.js` loads (see the top of that file).

## Project layout

```
index.html                    the page
css/style.css                 all the styling
js/engine.js                  the rules: dice, choices, votes, combat, endings (no DOM, also runs in Node)
js/net.js                     hosting and joining
js/app.js                     the screens
vendor/peerjs.min.js          PeerJS 1.5.4 (MIT licence, see vendor/PEERJS-LICENSE)
campaigns/grimspire/          the first campaign
  campaign.json               heroes, enemies, items, clues, allies, endings
  scenes/act1.json … act3.json  the 74 scenes
  art/                        the paintings (SVG)
docs/CAMPAIGN_FORMAT.md       how to write your own campaign
tools/validate.js             checks a campaign and plays it hundreds of times at random
tools/art/                    the scripts that painted the art
```

## Writing your own campaign

The engine doesn't know anything about geese or castles. Everything comes from the campaign files, so a new adventure is a new folder under `campaigns/` and nothing else. Read **[docs/CAMPAIGN_FORMAT.md](docs/CAMPAIGN_FORMAT.md)**, then check your work with:

```
node tools/validate.js campaigns/your-campaign
```

To play it, open the site with `?campaign=campaigns/your-campaign/campaign.json` on the end of the address.
