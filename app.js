/* PawSetu prototype - core: state, sim clock, escalation, jurisdiction routing, screens. */

var STORE = 'pawsetu-proto-v1';
var S = null;

function clone(o) { return JSON.parse(JSON.stringify(o)); }

function freshState() {
  return {
    simNow: 150,
    cases: clone(CASES),
    seq: 1047,
    draft: null,
    result: null,
    consoleId: 'ngo-z2',
    route: { name: 'home' },
    toast: null
  };
}

function load() {
  try {
    var raw = localStorage.getItem(STORE);
    if (raw) { S = JSON.parse(raw); return; }
  } catch (e) {}
  S = freshState();
}

function save() {
  try { localStorage.setItem(STORE, JSON.stringify(S)); } catch (e) {}
}

function resetDemo() {
  S = freshState();
  save();
  go('#/home');
}

/* ---------- time ---------- */
function fmt(min) {
  var t = 8 * 60 + Math.round(min);
  var h = Math.floor(t / 60), m = t % 60;
  if (h < 0) { h += 24; }
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}
function dur(min) {
  var v = Math.abs(Math.round(min));
  if (v < 60) return v + ' min';
  var h = Math.floor(v / 60), m = v % 60;
  return h + ' h' + (m ? ' ' + m + ' min' : '');
}

/* ---------- geography ---------- */
function zoneById(id) { for (var i = 0; i < ZONES.length; i++) if (ZONES[i].id === id) return ZONES[i]; return null; }
function responder(id) { return RESPONDERS[id] || null; }

function inPoly(pt, poly) {
  var x = pt[0], y = pt[1], inside = false;
  for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
    if (((yi > y) !== (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) inside = !inside;
  }
  return inside;
}

function zoneFor(pt) {
  for (var i = 0; i < ZONES.length; i++) if (inPoly(pt, ZONES[i].poly)) return ZONES[i];
  /* outside every drawn ward (river, road margin): nearest ward by centroid */
  var best = null, bd = 1e9;
  ZONES.forEach(function (z) {
    var d = Math.hypot(pt[0] - z.label[0], pt[1] - z.label[1]);
    if (d < bd) { bd = d; best = z; }
  });
  return best;
}

function metres(a, b) {
  return Math.round(Math.hypot(a[0] - b[0], a[1] - b[1]) * MAP.metresPerUnit);
}

function photoSim(h1, h2) {
  var n = Math.min(h1.length, h2.length), same = 0;
  for (var i = 0; i < n; i++) if (h1[i] === h2[i]) same++;
  return same / Math.max(h1.length, h2.length);
}

/* ---------- case helpers ---------- */
function caseById(id) {
  for (var i = 0; i < S.cases.length; i++) if (S.cases[i].id === id) return S.cases[i];
  return null;
}
function tierOf(t) { return TIERS[Math.min(t, 2)]; }

function assignee(c) {
  if (c.accepted && c.acceptedBy) return c.acceptedBy;
  var z = zoneById(c.zone);
  if (c.tier === 0) return z.ngo;
  if (c.tier === 1) return z.vet;
  return 'district';
}

function windowEnds(c) { return c.tierSince + tierOf(c.tier).window; }

function minsLeft(c) { return windowEnds(c) - S.simNow; }

function openCases() { return S.cases.filter(function (c) { return c.status === 'open'; }); }

function statusChip(c) {
  if (c.status === 'closed') return { cls: 'done', text: 'Closed' };
  if (c.accepted) return { cls: 'live', text: 'Accepted by ' + shortName(c.acceptedBy) };
  var left = minsLeft(c);
  if (c.overdue) return { cls: 'bad', text: 'Overdue at district office' };
  if (left <= 0) return { cls: 'bad', text: 'Window over - escalating' };
  if (c.tier === 2) return { cls: 'bad', text: 'District office: ' + dur(left) + ' left' };
  return { cls: left < 10 ? 'warn' : 'wait', text: tierOf(c.tier).label + ': ' + dur(left) + ' left' };
}

function cap(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1) : s; }

function shortName(id) {
  var r = responder(id);
  if (!r) return 'a responder';
  if (r.role === 'DISTRICT') return 'District Animal Husbandry Office';
  return r.role === 'VET' ? r.person : r.org;
}

/* ---------- escalation ---------- */
function tick() {
  var changed = [];
  openCases().forEach(function (c) {
    if (c.accepted) return;
    var guard = 0;
    while (!c.accepted && S.simNow >= windowEnds(c) && guard < 6) {
      guard++;
      var old = tierOf(c.tier);
      if (c.tier < 2) {
        var at = windowEnds(c);
        c.tier++;
        c.tierSince = at;
        c.events.push({
          at: at, kind: 'escalate',
          text: old.label + ' window of ' + old.window + ' min expired with no acceptance. Escalated to ' +
            (c.tier === 2 ? 'the District Animal Husbandry Office.' : shortName(assignee(c)) + '.')
        });
        changed.push(c.id);
      } else {
        if (!c.overdue) {
          c.overdue = true;
          c.events.push({ at: windowEnds(c), kind: 'overdue', text: 'District office window expired with no acceptance. Case is now marked overdue and stays visible.' });
          changed.push(c.id);
        }
        break;
      }
    }
  });
  return changed;
}

function advance(minutes) {
  S.simNow += minutes;
  var changed = tick();
  S.toast = changed.length
    ? changed.length + (changed.length === 1 ? ' case escalated' : ' cases escalated') + ' as the clock moved'
    : 'Clock moved. Nothing escalated.';
  save();
  render();
  setTimeout(function () { S.toast = null; }, 3200);
}

/* ---------- icons ---------- */
function animalIcon(species, colour) {
  var c = colour || '#ffffff';
  var shapes = {
    dog: '<ellipse cx="30" cy="40" rx="16" ry="9" fill="' + c + '"/>' +
         '<circle cx="45" cy="28" r="8" fill="' + c + '"/>' +
         '<ellipse cx="52" cy="31" rx="6" ry="4" fill="' + c + '"/>' +
         '<ellipse cx="41" cy="22" rx="3.6" ry="6.4" fill="' + c + '" transform="rotate(24 41 22)"/>' +
         '<rect x="17" y="45" width="4" height="10" rx="2" fill="' + c + '"/>' +
         '<rect x="26" y="46" width="4" height="10" rx="2" fill="' + c + '"/>' +
         '<rect x="35" y="46" width="4" height="10" rx="2" fill="' + c + '"/>' +
         '<path d="M14 38 q-7 -2 -6 -9" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
    cat: '<ellipse cx="30" cy="41" rx="14" ry="9" fill="' + c + '"/>' +
         '<circle cx="43" cy="29" r="8" fill="' + c + '"/>' +
         '<polygon points="38,24 39,15 44,21" fill="' + c + '"/>' +
         '<polygon points="47,21 52,15 52,24" fill="' + c + '"/>' +
         '<path d="M16 42 q-9 4 -4 13" stroke="' + c + '" stroke-width="3.5" fill="none" stroke-linecap="round"/>' +
         '<rect x="24" y="47" width="4" height="8" rx="2" fill="' + c + '"/>' +
         '<rect x="33" y="47" width="4" height="8" rx="2" fill="' + c + '"/>',
    cow: '<ellipse cx="30" cy="39" rx="19" ry="11" fill="' + c + '"/>' +
         '<rect x="43" y="24" width="13" height="12" rx="5" fill="' + c + '"/>' +
         '<path d="M44 24 q-2 -6 4 -7" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
         '<path d="M55 24 q3 -6 -3 -8" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/>' +
         '<rect x="16" y="46" width="5" height="11" rx="2" fill="' + c + '"/>' +
         '<rect x="26" y="47" width="5" height="10" rx="2" fill="' + c + '"/>' +
         '<rect x="37" y="47" width="5" height="10" rx="2" fill="' + c + '"/>' +
         '<path d="M11 34 q-6 6 -3 14" stroke="' + c + '" stroke-width="3" fill="none" stroke-linecap="round"/>',
    bird: '<ellipse cx="30" cy="38" rx="15" ry="11" fill="' + c + '"/>' +
          '<circle cx="45" cy="26" r="7.5" fill="' + c + '"/>' +
          '<polygon points="52,25 60,28 52,30" fill="' + c + '"/>' +
          '<ellipse cx="27" cy="36" rx="8" ry="5" fill="' + c + '" opacity="0.45"/>' +
          '<path d="M22 48 l0 8" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/>' +
          '<path d="M34 48 l0 8" stroke="' + c + '" stroke-width="3" stroke-linecap="round"/>'
  };
  return '<svg class="animal" viewBox="0 0 64 64" aria-hidden="true">' + (shapes[species] || shapes.dog) + '</svg>';
}

function photoTile(photoId, cls) {
  if (photoId && typeof photoId === 'object' && photoId.dataUrl) {
    return '<div class="photo ' + (cls || '') + ' real-photo"><img class="photo-image" src="' + photoId.dataUrl + '" alt="Photo of the reported animal"></div>';
  }
  var p = PHOTOS[photoId];
  return '<div class="photo ' + (cls || '') + '" style="--tone:' + p.tone + '">' +
    animalIcon(p.species) + '</div>';
}

/* ---------- map ---------- */
function zoneCentre(z) {
  var x = 0, y = 0;
  z.poly.forEach(function (p) { x += p[0]; y += p[1]; });
  return [x / z.poly.length, y / z.poly.length];
}

function haversine(lat1, lon1, lat2, lon2) {
  var R = 6371000, toR = Math.PI / 180;
  var dLat = (lat2 - lat1) * toR, dLon = (lon2 - lon1) * toR;
  var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

/* A real GPS fix, drawn on the ward diagram. The diagram has no true projection: it is
   anchored ward by ward to the real area each ward names (see GEO in data.js), and the fix
   is drawn at that ward's centre plus its offset from the anchor at MAP.metresPerUnit.
   Enough to show which ward the reporter is standing in; not a boundary survey. */
function projectFix(lat, lon) {
  var best = null, bestD = Infinity;
  ZONES.forEach(function (z) {
    var d = haversine(lat, lon, z.geo[0], z.geo[1]);
    if (d < bestD) { bestD = d; best = z; }
  });
  var c = zoneCentre(best);
  var dxm = (lon - best.geo[1]) * GEO.mPerDegLon * Math.cos(lat * Math.PI / 180);
  var dym = (lat - best.geo[0]) * GEO.mPerDegLat;
  var pt = [c[0] + dxm / MAP.metresPerUnit, c[1] - dym / MAP.metresPerUnit];
  var f = 1;
  for (var i = 0; i < 6 && !inPoly([c[0] + (pt[0] - c[0]) * f, c[1] + (pt[1] - c[1]) * f], best.poly); i++) f *= 0.5;
  pt = [c[0] + (pt[0] - c[0]) * f, c[1] + (pt[1] - c[1]) * f];
  if (!inPoly(pt, best.poly)) pt = c.slice();
  return { point: [Math.round(pt[0] * 10) / 10, Math.round(pt[1] * 10) / 10], zone: best, metresFromAnchor: Math.round(bestD) };
}

/* The reverse, for a pin placed or dragged by hand: the coordinates shown under it. */
function unproject(pin) {
  var z = zoneFor(pin);
  if (!z) return null;
  var c = zoneCentre(z);
  var lat = z.geo[0] + (c[1] - pin[1]) * MAP.metresPerUnit / GEO.mPerDegLat;
  var lon = z.geo[1] + (pin[0] - c[0]) * MAP.metresPerUnit / (GEO.mPerDegLon * Math.cos(lat * Math.PI / 180));
  return { lat: lat, lon: lon, zone: z };
}

function fmtLatLon(ll) {
  if (!ll) return '';
  return Math.abs(ll.lat).toFixed(4) + '\u00b0 ' + (ll.lat >= 0 ? 'N' : 'S') + ', ' +
    Math.abs(ll.lon).toFixed(4) + '\u00b0 ' + (ll.lon >= 0 ? 'E' : 'W');
}

function mapSVG(opts) {
  opts = opts || {};
  var pin = opts.pin, activeZone = opts.zone, showCases = opts.cases !== false, interactive = !!opts.interactive;
  var gps = opts.gps || null;
  var centre = opts.centre || pin || gps;
  var vb = '0 0 ' + MAP.w + ' ' + MAP.h;
  var k = 1, view = { x: 0, y: 0, w: MAP.w, h: MAP.h };
  if (opts.focus && centre) {
    var w = Math.min(MAP.w, opts.span || 230), h = Math.min(MAP.h, opts.span || 230);
    var fx = Math.max(0, Math.min(MAP.w - w, centre[0] - w / 2));
    var fy = Math.max(0, Math.min(MAP.h - h, centre[1] - h / 2));
    vb = fx + ' ' + fy + ' ' + w + ' ' + h;
    view = { x: fx, y: fy, w: w, h: h };
    k = w / MAP.w;
  }
  function inView(x, y, pad) {
    pad = pad || 0;
    return x > view.x + pad && x < view.x + view.w - pad && y > view.y + pad && y < view.y + view.h - pad;
  }
  var out = '<svg class="map" viewBox="' + vb + '" ' + (interactive ? 'data-map="1" role="button" tabindex="0" aria-label="Area map. Tap or drag to place the report pin."' : '') + '>';
  out += '<rect x="0" y="0" width="' + MAP.w + '" height="' + MAP.h + '" fill="#eef2f6"/>';
  /* Hindon river band */
  out += '<path d="M196 0 C206 90 188 170 200 250 C212 330 194 420 206 560 L226 560 C214 420 232 330 220 250 C208 170 226 90 216 0 Z" fill="#cfe4f2"/>';
  /* roads */
  out += '<path d="M0 300 L400 236" stroke="#dfe5ec" stroke-width="' + 9 * k + '" fill="none"/>';
  out += '<path d="M0 300 L400 236" stroke="#ffffff" stroke-width="' + 3 * k + '" fill="none" stroke-dasharray="' + 10 * k + ' ' + 8 * k + '"/>';
  out += '<path d="M150 560 L196 0" stroke="#dfe5ec" stroke-width="' + 6 * k + '" fill="none"/>';
  out += '<path d="M30 120 L372 88" stroke="#c9d6ea" stroke-width="' + 4 * k + '" fill="none" stroke-dasharray="' + 7 * k + ' ' + 7 * k + '"/>';
  /* zones */
  ZONES.forEach(function (z) {
    var on = activeZone === z.id;
    var pts = z.poly.map(function (p) { return p.join(','); }).join(' ');
    out += '<polygon points="' + pts + '" fill="' + (on ? '#0f766e' : '#ffffff') + '" fill-opacity="' + (on ? '0.20' : '0.92') + '" stroke="' + (on ? '#0f766e' : '#c8d2dd') + '" stroke-width="' + (on ? 2.5 : 1.4) * k + '"/>';
    if (inView(z.label[0], z.label[1], 12)) {
      out += '<text x="' + z.label[0] + '" y="' + z.label[1] + '" class="zone-label' + (on ? ' on' : '') + '" style="font-size:' + (9 * k).toFixed(2) + 'px">' + z.name.split(' & ')[0] + '</text>';
    }
  });
  out += '<text x="232" y="386" class="map-note" style="font-size:' + (8 * k).toFixed(2) + 'px" transform="rotate(90 232 386)">Hindon</text>';
  out += '<text x="14" y="292" class="map-note" style="font-size:' + (8 * k).toFixed(2) + 'px">GT Road</text>';
  /* case pins */
  if (showCases) {
    S.cases.forEach(function (c) {
      if (c.status === 'closed') return;
      if (opts.except && opts.except === c.id) return;
      if (!inView(c.pin[0], c.pin[1], 4)) return;
      out += '<g class="pin-mini"><circle cx="' + c.pin[0] + '" cy="' + c.pin[1] + '" r="' + 6 * k + '" fill="#ffffff" stroke="#0f766e" stroke-width="' + 2 * k + '"/>' +
        '<circle cx="' + c.pin[0] + '" cy="' + c.pin[1] + '" r="' + 2.4 * k + '" fill="#0f766e"/></g>';
    });
  }
  /* the reporter's own position: a solid round badge, the way the Trail app draws it */
  var atMe = !!(pin && gps && Math.hypot(pin[0] - gps[0], pin[1] - gps[1]) < 1.5);
  if (gps) {
    out += '<g class="me" transform="translate(' + gps[0] + ' ' + gps[1] + ')">' +
      '<circle r="' + 12 * k + '" fill="#0f766e" stroke="#ffffff" stroke-width="' + 3 * k + '"/>' +
      '<circle cx="0" cy="' + (-3.2 * k) + '" r="' + 2.7 * k + '" fill="#ffffff"/>' +
      '<rect x="' + (-4.4 * k) + '" y="' + (0.2 * k) + '" width="' + 8.8 * k + '" height="' + 6 * k + '" rx="' + 3 * k + '" fill="#ffffff"/></g>';
  }
  if (pin) {
    out += '<g class="pin' + (atMe ? ' at-me' : '') + '" data-pin="1" transform="translate(' + pin[0] + ' ' + pin[1] + ')">' +
      '<circle r="' + 13 * k + '" fill="#e11d48" fill-opacity="0.16"/>' +
      '<circle r="' + 6.5 * k + '" fill="#e11d48" stroke="#ffffff" stroke-width="' + 2.5 * k + '"/></g>';
  }
  out += '</svg>';
  return out;
}

/* ---------- frame ---------- */
function render() {
  tick();
  save();
  var app = document.getElementById('app');
  app.innerHTML =
    '<div class="phone">' +
      '<header class="topbar">' +
        '<div class="brand"><span class="logo">' + animalIcon('dog') + '</span>' +
          '<div><div class="brand-name">PawSetu</div><div class="brand-sub">stray rescue, routed by area</div></div>' +
        '</div>' +
        '<div class="clock" title="Simulated clock">' +
          '<span class="clock-time">' + fmt(S.simNow) + '</span><span class="clock-sub">sim clock</span>' +
        '</div>' +
      '</header>' +
      '<div class="demo-bar">' +
        '<span class="demo-label">Demo clock</span>' +
        '<button class="mini" data-act="adv15">+15 min</button>' +
        '<button class="mini" data-act="adv30">+30 min</button>' +
        '<button class="mini" data-act="adv60">+1 h</button>' +
        '<button class="mini ghost" data-act="reset">Reset</button>' +
      '</div>' +
      '<main class="screen" id="screen">' + screenHTML() + '</main>' +
      '<nav class="tabbar">' +
        tab('home', 'Cases') + tab('map', 'Map') + tab('report', 'Report') + tab('console', 'Responder') + tab('about', 'How it works') +
      '</nav>' +
    '</div>' +
    (S.toast ? '<div class="toast">' + S.toast + '</div>' : '');
}

function tab(name, label) {
  var on = S.route.name === name ? ' on' : '';
  return '<button class="tab' + on + '" data-act="go" data-to="#/' + name + '">' + label + '</button>';
}

function screenHTML() {
  switch (S.route.name) {
    case 'home': return homeHTML();
    case 'case': return caseHTML(S.route.id);
    case 'report': return reportHTML();
    case 'result': return resultHTML();
    case 'map': return mapHTML();
    case 'console': return consoleHTML();
    case 'about': return aboutHTML();
    default: return homeHTML();
  }
}

/* ---------- home ---------- */
function homeHTML() {
  var open = openCases();
  var awaiting = open.filter(function (c) { return !c.accepted; }).length;
  var merged = S.cases.reduce(function (n, c) { return n + c.confirmations.length; }, 0);
  var h = '';
  h += '<button class="cta" data-act="go" data-to="#/report">' +
        '<span class="cta-icon">' + animalIcon('dog') + '</span>' +
        '<span><b>Report a stray</b><small>photo, pin the spot, one line</small></span></button>';
  h += '<div class="stats">' +
        stat(open.length, 'open cases') + stat(awaiting, 'awaiting a responder') + stat(merged, 'merged confirmations') +
       '</div>';
  h += '<div class="section-head"><h2>Open cases</h2><span class="muted">' + fmt(S.simNow) + '</span></div>';
  open.sort(function (a, b) { return (a.accepted ? 1 : 0) - (b.accepted ? 1 : 0) || minsLeft(a) - minsLeft(b); });
  open.forEach(function (c) { h += caseCard(c); });
  h += '<p class="footnote">Every name, case and photo here is invented for this prototype. Nothing leaves this browser.</p>';
  return h;
}

function stat(n, label) {
  return '<div class="stat"><b>' + n + '</b><span>' + label + '</span></div>';
}

function caseCard(c) {
  var chip = statusChip(c);
  var zone = zoneById(c.zone);
  var sev = c.severity;
  return '<button class="card" data-act="go" data-to="#/case/' + c.id + '">' +
    '<div class="card-photo">' + photoTile(c.photo) + '</div>' +
    '<div class="card-body">' +
      '<div class="card-top"><span class="case-id">' + c.id + '</span>' +
        '<span class="sev sev-' + sev + '">' + sev + '</span></div>' +
      '<div class="card-title">' + cap(c.species) + ' - ' + c.landmark + '</div>' +
      '<div class="card-meta">' + zone.name + ' &middot; ' + (1 + c.confirmations.length) + ' report' + ((1 + c.confirmations.length) > 1 ? 's' : '') + ' &middot; ' + fmt(c.reported) + '</div>' +
      '<div class="chip ' + chip.cls + '">' + chip.text + '</div>' +
    '</div></button>';
}

/* ---------- case detail ---------- */
function caseHTML(id) {
  var c = caseById(id);
  if (!c) return '<p>Case not found.</p>';
  var z = zoneById(c.zone);
  var chip = statusChip(c);
  var h = '<button class="back" data-act="go" data-to="#/home">Back to cases</button>';
  h += '<div class="detail-head">' + photoTile(c.photo, 'big') +
       '<div class="detail-head-body"><div class="card-top"><span class="case-id">' + c.id + '</span>' +
       '<span class="sev sev-' + c.severity + '">' + c.severity + '</span></div>' +
       '<h2>' + cap(c.species) + ' - ' + c.landmark + '</h2>' +
       '<div class="card-meta">Reported ' + fmt(c.reported) + ' &middot; ' + z.name + '</div>' +
       '<div class="chip ' + chip.cls + '">' + chip.text + '</div></div></div>';
  h += '<p class="desc">"' + c.description + '"</p>';

  /* 1. jurisdiction */
  h += '<section class="block"><h3>1. Which area this point belongs to</h3>' +
    '<div class="map-wrap">' + mapSVG({ pin: c.pin, zone: c.zone, except: c.id, focus: true }) + '</div>' +
    '<div class="assign">' +
      '<div class="assign-row"><span class="tag">NGO</span><div><b>' + RESPONDERS[z.ngo].org + '</b><small>' + z.name + '</small></div></div>' +
      '<div class="assign-row"><span class="tag gov">Govt. vet</span><div><b>' + RESPONDERS[z.vet].person + '</b><small>' + RESPONDERS[z.vet].org + '</small></div></div>' +
    '</div>' +
    '<p class="note">Assigned, not broadcast. The pinned point falls inside this ward, so exactly one NGO and one government veterinary officer were notified. The other ' + (ZONES.length - 1) + ' ward teams were not.</p></section>';

  /* 2. duplicates */
  h += '<section class="block"><h3>2. Duplicate reports, merged</h3>';
  if (!c.confirmations.length) {
    if (c.candidateDuplicates && c.candidateDuplicates.length) {
      h += '<p class="note">Possible same-species matches within 150 m. A real photo cannot be compared in this prototype:</p>';
      c.candidateDuplicates.forEach(function (k) { h += '<div class="checked-row"><span>' + k.id + '</span><span>' + k.metres + ' m away</span><span>photo not compared</span><span class="no-tag">review candidate</span></div>'; });
    } else if (typeof c.photo === 'object' && c.photo.dataUrl) {
      h += '<p class="note">No same-species case within 150 m. A real photo similarity check is unavailable without a backend.</p>';
    } else {
      h += '<p class="note">No other report has matched this one yet. Matching runs on distance (150 m), species and simulated photo similarity.</p>';
    }
  } else {
    h += '<div class="conf-count"><b>' + (1 + c.confirmations.length) + ' reports</b><span>of the same animal, merged into one case</span></div>';
    c.confirmations.forEach(function (k) {
      h += '<div class="conf"><span class="conf-time">' + fmt(k.at) + '</span><span class="conf-by">' + k.by + '</span><span class="conf-note">' + k.note + '</span></div>';
    });
  }
  h += '</section>';

  /* 3. escalation */
  h += '<section class="block"><h3>3. Escalation clock</h3>' + ladderHTML(c) + '</section>';

  /* 4. record */
  h += '<section class="block"><h3>4. Case record</h3>' + recordHTML(c) + '</section>';

  h += '<section class="block"><h3>Timeline</h3><ol class="timeline">';
  c.events.slice().sort(function (a, b) { return a.at - b.at; }).forEach(function (e) {
    h += '<li class="ev ev-' + e.kind + '"><span class="ev-time">' + fmt(e.at) + '</span><span class="ev-text">' + e.text + '</span></li>';
  });
  h += '</ol></section>';
  return h;
}

function ladderHTML(c) {
  var z = zoneById(c.zone);
  var h = '<div class="ladder">';
  TIERS.forEach(function (t) {
    var who = t.tier === 0 ? RESPONDERS[z.ngo].org : t.tier === 1 ? RESPONDERS[z.vet].person + ' (govt. vet)' : RESPONDERS['district'].org;
    var state, detail;
    if (c.accepted && c.acceptedBy) {
      var acceptedTier = RESPONDERS[c.acceptedBy].role === 'NGO' ? 0 : RESPONDERS[c.acceptedBy].role === 'VET' ? 1 : 2;
      state = t.tier < acceptedTier ? 'past' : t.tier === acceptedTier ? 'current' : 'future';
      detail = t.tier === acceptedTier ? 'accepted ' + fmt(c.acceptedAt) : t.tier < acceptedTier ? 'no response' : 'not needed';
    } else {
      state = t.tier < c.tier ? 'past' : t.tier === c.tier ? 'current' : 'future';
      detail = t.tier < c.tier ? 'window expired' : t.tier === c.tier ? (c.overdue ? 'window expired' : dur(minsLeft(c)) + ' left of ' + t.window + ' min') : 'waits behind the step above';
    }
    h += '<div class="rung rung-' + state + '"><span class="rung-dot"></span>' +
      '<div class="rung-body"><div class="rung-top"><b>' + t.label + '</b><span class="rung-state">' + state + '</span></div>' +
      '<div class="rung-who">' + who + '</div><div class="rung-detail">' + detail + '</div></div></div>';
  });
  h += '</div>';
  if (!c.accepted && !c.overdue) {
    var pct = Math.max(0, Math.min(100, 100 * (S.simNow - c.tierSince) / tierOf(c.tier).window));
    h += '<div class="bar"><span style="width:' + pct + '%"></span></div><p class="note">Silence is not final: when the window runs out the case moves up a tier automatically. Try the +15 / +30 min demo buttons.</p>';
  } else if (c.overdue) {
    h += '<p class="note bad-note">Nobody accepted at any tier. The case stays open and visible as overdue instead of disappearing.</p>';
  } else {
    h += '<p class="note">Accepted in ' + dur(c.acceptedAt - c.tierSince) + ' of the ' + tierOf(c.tier).window + ' min window at this tier.</p>';
  }
  return h;
}

function recordHTML(c) {
  var r = c.record;
  if (!r) {
    return '<p class="note">No responder has logged anything yet. Condition on arrival, treatment and outcome are written here by whoever acts, and stay on the case afterwards.</p>';
  }
  var who = responder(r.actedBy);
  var h = '<dl class="record">' +
    '<dt>Condition on arrival</dt><dd>' + r.condition + '</dd>' +
    '<dt>Treatment given</dt><dd>' + r.treatment + '</dd>' +
    '<dt>Outcome</dt><dd>' + (r.outcome || '<span class="muted">still under care - not closed</span>') + '</dd>' +
    '<dt>Recorded by</dt><dd>' + who.person + ', ' + who.org + ' &middot; ' + fmt(r.actedAt) + '</dd>' +
    (r.closedAt ? '<dt>Closed</dt><dd>' + fmt(r.closedAt) + '</dd>' : '') +
    '</dl>';
  return h;
}

/* ---------- routing ---------- */
function go(hash) {
  if (location.hash === hash) { route(); } else { location.hash = hash; }
  render();
}

function route() {
  var h = (location.hash || '#/home').replace(/^#\/?/, '');
  var parts = h.split('/');
  if (parts[0] === 'case' && parts[1]) S.route = { name: 'case', id: parts[1] };
  else if (['home', 'report', 'result', 'map', 'console', 'about'].indexOf(parts[0]) >= 0) S.route = { name: parts[0] };
  else S.route = { name: 'home' };
}

/* ---------- events ---------- */
document.addEventListener('click', function (ev) {
  var el = ev.target.closest('[data-act]');
  if (!el) {
    var m = ev.target.closest('[data-map]');
    if (m && window.onMapTap) window.onMapTap(m, ev);
    return;
  }
  var act = el.getAttribute('data-act');
  if (act === 'go') { go(el.getAttribute('data-to')); }
  else if (act === 'adv15') advance(15);
  else if (act === 'adv30') advance(30);
  else if (act === 'adv60') advance(60);
  else if (act === 'reset') resetDemo();
  else if (window.onAct) window.onAct(act, el, ev);
});

window.addEventListener('hashchange', function () { route(); render(); });

document.addEventListener('DOMContentLoaded', function () {
  load();
  route();
  render();
});
