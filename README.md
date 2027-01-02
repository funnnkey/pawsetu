# PawSetu

A clickable prototype of the stray-rescue half of PawSetu: a person photographs an injured stray, pins the
spot and writes one line, and the case reaches the specific NGO and the specific government veterinary
officer whose area covers that point.

**This is a prototype with simulated data.** No backend, no sign-up, no database. Open `index.html` in a
browser and click. Every NGO, officer, case and photo is invented; the map is a schematic of Ghaziabad's
wards, not a survey. Nothing is sent anywhere and nothing is saved outside your own browser.

## Run it

Open `index.html` (double-click it, or drag it into a browser window). It works offline from a single
folder. No build step, no server, no install.

## What it shows

The four things that make this different from a complaint box:

1. **Assignment by jurisdiction.** A photo, a pinned point and a description make a case. The point is
   resolved against ward boundaries, and only that ward's NGO and government veterinary officer are
   notified. `Map` tab: tap anywhere to see which ward owns the point and who would be told.
2. **Duplicate merging.** Demo reports of the same animal merge into one case with several confirmations, matched on distance (under 150 m), species and simulated photo similarity (80%+). On the
   report screen, "Duplicate report" loads a second report of the puppies in PS-1044: it merges. "Nearby,
   different animal" puts a dog 108 m from a kitten case: it stays a separate case.
3. **Escalation on silence.** Every tier has an acceptance window: NGO 30 minutes, veterinary officer 45,
   district animal husbandry office 120. When a window runs out the case moves up on its own, so silence
   becomes visible instead of final. PS-1046 has already escalated twice. Use the **Demo clock** buttons
   (+15 min, +30 min, +1 h) and watch a waiting case climb.
4. **A persistent case record.** Condition on arrival, treatment given, outcome and which responder acted,
   written by the responder who acted and kept on the case afterwards. `Responder` tab: accept a case as an
   NGO or officer, fill the record, close it.

## Where to click first

| What you want to see | Do this |
| --- | --- |
| A new case routed to one ward | Report a stray -> pick a photo -> tap the map -> submit |
| Your own position pinned on the map | Report a stray -> photo -> **Use my current location** |
| Two reports becoming one case | Report -> "Duplicate report" -> submit |
| A case escalating | Cases -> PS-1042 -> +30 min on the demo clock |
| The full record | Cases -> PS-1041 (closed, treated, who acted) |
| The responder's side | Responder tab -> pick an NGO or officer |

## How the rules are implemented

- Ward lookup: point-in-polygon against the ward outlines in `data.js`.
- Duplicate test: demo reports use the simulated photo hashes, same species, and a case within 150 m. Real uploaded photos are checked for nearby same-species candidates, but the prototype does not invent a similarity score or merge them without a genuine comparison.
Phone camera capture or a desktop image file is available in the report flow; the browser resizes the image and stores it locally. Real images are checked for nearby, same-species candidates, but no similarity score or automatic merge is shown unless a genuine comparison exists. The three one-tap demo reports remain available for screenings.
- Escalation: each case holds a tier and the time it entered that tier. Moving the demo clock past
  `tierSince + window` promotes the case one tier and appends a timeline event. A decline from a responder
  escalates immediately rather than waiting out the window.
- Current location: **Use my current location** on the report map asks the browser for one GPS fix, drops
  the pin on it and centres the map there. The GPS is released after that one fix. The pin can then be
  tapped or dragged, and the coordinates under the map follow it. A fix too rough to trust (over 100 m) is
  reported in plain words instead of being used, and a position far outside the wards this map covers is
  drawn at the nearest ward and labelled as such. The ward map is a diagram with no real projection: each
  ward is anchored to the approximate centre of the real area it names (`geo` in `data.js`, from
  OpenStreetMap) and the fix is drawn at that anchor plus its offset at 60 m per map unit. That is enough
  to show which ward a reporter is standing in, and it is not a boundary.
- Persistence: state lives in `localStorage`, so a click-through survives a reload. `Reset` restores the
  seeded cases.

## Files

```
index.html   the whole shell: one page, mobile-shaped
styles.css   layout and type
data.js      wards, responders, seeded cases, simulated photos, demo reports
app.js       state, sim clock, escalation, jurisdiction lookup, cases screens
flow.js      report flow, duplicate check, responder console, map, about
```

## Status

Prototype built to accompany an ICAR-IVRI NAVODAYA grant application. The marketplace for pet products and
services is out of scope here.

## Licence

MIT. See `LICENSE`.
