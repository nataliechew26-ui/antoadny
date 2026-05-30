# 🪙 Antoady Brownie Points

A pixel-art retro **boyfriend XP tracker** for Antoady. Mobile-first PWA that
remembers everything forever — even across app updates.

## Files
| File | What it is |
|---|---|
| `index.html` | The app |
| `styles.css` | Retro pixel styling |
| `app.js` | All game logic + persistence |
| `manifest.json` | PWA manifest (Add to Home Screen) |
| `sw.js` | Service worker (offline) |
| `icon-192.png` / `icon-512.png` / `icon-32.png` | App icons (gold coin toad) |
| `make_icons.py` | Regenerates the icons (no dependencies) |
| `serve.py` | Tiny local web server for testing |

## How to run / install on your phone
PWAs need to be served over **http/https** (not opened as a `file://`), so the
service worker and "Add to Home Screen" work.

**Quick local test on your computer:**
```bash
cd "~/Desktop/ANTOADNY APP"
python3 serve.py
# then open http://127.0.0.1:4178 in your browser
```

**To install on your phone:** host the folder somewhere with HTTPS (e.g.
GitHub Pages, Netlify drop, Vercel — drag the folder in), open the URL on your
phone, then **Share → Add to Home Screen**. It will run full-screen like a real
app and works offline.

## Your data is safe — the Golden Rule
All progress lives in `localStorage` under one key: **`antoady_data_v1`**.

- On startup the app **loads existing data first** and only fills in missing
  fields — it never overwrites or clears what's already saved.
- Unknown/future fields are preserved too.
- The storage key is **never deleted or renamed** during an update.
- A `schemaVersion` lets future versions add fields via a small migration
  (`migrate()` in `app.js`) while keeping `allTimeTotal`, `dayCounter`, and
  `eventLog` intact.

**Before any big update**, open the **DATA** tab → **Export** to copy a JSON
backup. If anything ever goes wrong, paste it back with **Import**.

## How to update the app safely (for future-you / your dev)
1. Edit `index.html` / `styles.css` / `app.js` freely.
2. If you add a new saved field, add it to `defaults()` **and** extend
   `migrate()` — never remove or rename existing fields.
3. Bump `CACHE` in `sw.js` (e.g. `antoady-v2`) so phones pick up new code.
   The service worker only touches the code cache, **never** `localStorage`.
4. Points, day counter, and the event log carry over automatically.

## Features
- **Daily score** (resets at local midnight, even if you don't open the app)
  and **all-time total** (never resets).
- Preset actions (+100 / +40 / −10 / −50) and a custom action.
- Rank system: 🪨 Pebble → 🌱 Sprouting → ⭐ Star Boy → 💛 Golden Boy →
  👑 Legendary Antoady, with a progress bar to the next rank.
- Animated hearts/coins on gains; sprite shake + "OUCH!" on losses.
- **End Day** button: logs the daily +100 and advances the day counter.
- Scrollable event log with timestamps (green gains, red losses).
