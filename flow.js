/* PawSetu prototype - report flow, routing result, responder console, map, about. */

/* Transient state of the location control. Not saved: a reload should not claim a fix is in
   progress, and the fix itself lives on the draft. */
var GEOUI = { status: 'idle', level: '', msg: null };

function newDraft() {
  S.draft = { step: 1, photo: null, species: null, pin: null, description: '', landmark: '', severity: 'serious', photoError: null,
    fix: null, fixPoint: null, pinSource: null, view: null };
  S.recDraft = S.recDraft || {};
}

function draft() {
  if (!S.draft) newDraft();
  return S.draft;
}

/* ---------- report ---------- */
function reportHTML() {
  var d = draft();
  var h = '<div class="step-row"><div class="steps">' + [1, 2, 3].map(function (n) {
    return '<span class="step' + (d.step === n ? ' on' : d.step > n ? ' done' : '') + '"></span>';
  }).join('') + '</div><span class="step-cap">Step ' + d.step + ' of 3</span></div>';

  if (d.step === 1) {
    h += '<h2 class="screen-title">1. Photograph the animal</h2>' +
      '<p class="note">Take a photo with your phone camera, or choose an image file on desktop. Photos stay in this browser. Select the species so nearby cases can be checked.</p>' +
      '<label class="field capture-field"><span>Take or choose a photo</span><input id="reportPhoto" type="file" accept="image/*" capture="environment" aria-label="Take a photo with the rear camera or choose an image"></label>';
    if (d.photo && typeof d.photo === 'object' && d.photo.dataUrl) {
      h += '<div class="capture-preview">' + photoTile(d.photo, 'capture-thumb') + '<span>Photo ready</span><button class="link" data-act="clearPhoto">Remove</button></div>';
    }
    if (d.photoError) h += '<p class="note bad-note">' + esc(d.photoError) + '</p>';
    h += '<label class="field"><span>Species</span><select data-bind="species" aria-label="Animal species"><option value="">Choose species</option>' +
      ['dog', 'cat', 'cow', 'bird'].map(function (s) { return '<option value="' + s + '"' + (d.species === s ? ' selected' : '') + '>' + cap(s) + '</option>'; }).join('') +
      '</select></label>' +
      '<p class="note">Or use a one-tap demo report below, no photo or typing needed.</p>' +
      '<div class="photo-grid">';
    Object.keys(PHOTOS).forEach(function (id) {
      var p = PHOTOS[id];
      h += '<button class="photo-pick' + (d.photo === id ? ' on' : '') + '" data-act="pickPhoto" data-id="' + id + '">' +
        '<span class="pick-photo">' + photoTile(id) + '</span><span class="pick-label">' + p.species + '</span></button>';
    });
    h += '</div>';
    h += '<div class="row"><button class="primary" data-act="next" ' + (d.photo && d.species ? '' : 'disabled') + '>Next: pin the location</button></div>';
    h += presetBar();
    return h;
  }

  if (d.step === 2) {
    var zone = d.pin ? zoneFor(d.pin) : null;
    var gpsPt = d.fixPoint || null;
    h += '<h2 class="screen-title">2. Pin the exact spot</h2>' +
      '<p class="note">Use your current location, or tap the map. The point resolves to one ward, and that ward owns the responders.</p>' +
      locationBar() +
      '<div class="map-wrap">' +
        mapSVG({ pin: d.pin, zone: zone ? zone.id : null, gps: gpsPt, centre: d.view || d.pin || gpsPt, focus: !!d.view, span: 240, cases: true, interactive: true }) +
        gpsChip() +
      '</div>' +
      pinReadout();
    if (zone) {
      h += '<div class="zone-read">' +
        '<div class="zone-name">Point is in <b id="pinWard">' + zone.name + '</b></div>' +
        '<div class="assign-row"><span class="tag">NGO</span><div><b>' + RESPONDERS[zone.ngo].org + '</b><small>will be notified</small></div></div>' +
        '<div class="assign-row"><span class="tag gov">Govt. vet</span><div><b>' + RESPONDERS[zone.vet].person + '</b><small>' + RESPONDERS[zone.vet].org + '</small></div></div>' +
        '</div>';
    } else {
      h += '<p class="note">No point picked yet.</p>';
    }
    h += '<div class="map-legend"><span><i class="lg-me"></i> your location</span><span><i class="lg-pin"></i> the spot you report</span><span><i class="lg-case"></i> open case</span></div>';
    h += '<div class="row"><button class="secondary" data-act="back">Back</button>' +
      '<button class="primary" data-act="next" ' + (d.pin ? '' : 'disabled') + '>Next: describe it</button></div>';
    h += presetBar();
    return h;
  }

  var z2 = d.pin ? zoneFor(d.pin) : null;
  h += '<h2 class="screen-title">3. One line about the animal</h2>' +
    '<label class="field"><span>Landmark</span><input data-bind="landmark" value="' + esc(d.landmark) + '" placeholder="Nearest shop, gate or crossing"></label>' +
    '<label class="field"><span>Description</span><textarea data-bind="description" rows="4" placeholder="What is wrong, how long it has been there, whether it is approachable">' + esc(d.description) + '</textarea></label>' +
    '<div class="field"><span>How urgent</span><div class="sev-picks">' +
      ['critical', 'serious', 'stable'].map(function (s) {
        return '<button class="sev-pick sev-' + s + (d.severity === s ? ' on' : '') + '" data-act="sev" data-id="' + s + '">' + s + '</button>';
      }).join('') + '</div></div>' +
    '<div class="preview-mini">' + (z2 ? 'Goes to <b>' + RESPONDERS[z2.ngo].org + '</b> and <b>' + RESPONDERS[z2.vet].person + '</b>' : 'No location pinned') + '</div>' +
    '<div class="row"><button class="secondary" data-act="back">Back</button>' +
      '<button class="primary" data-act="submit">Submit report</button></div>';
  return h;
}

function presetBar() {
  return '<div class="presets"><div class="presets-label">No typing needed - load a demo report</div>' +
    PRESETS.map(function (p) {
      return '<button class="preset" data-act="preset" data-key="' + p.key + '"><b>' + p.label + '</b><span>' + p.hint + '</span></button>';
    }).join('') + '</div>';
}

function conditionOptions(c, rd) {
  var base = ['Critical - needs immediate care', 'Serious - stable for now', 'Stable - minor injuries', 'Healthy - no injury'];
  var cur = (rd && rd.condition) || (c.record && c.record.condition) || '';
  if (cur && base.indexOf(cur) < 0) base.unshift(cur);
  return base;
}

function respLabel(k) {
  var x = RESPONDERS[k];
  if (!x) return k;
  return x.role === 'NGO' ? x.org + ' (NGO)' : x.role === 'VET' ? x.person + ' (govt. vet)' : x.org;
}

function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/* ---------- submit + duplicate check ---------- */
function submitReport() {
  var d = draft();
  if (!d.pin || !d.photo || !d.species) return;
  var zone = zoneFor(d.pin);
  var realPhoto = typeof d.photo === 'object' && !!d.photo.dataUrl;
  var photo = realPhoto ? { species: d.species, hash: null } : PHOTOS[d.photo];
  var landmark = d.landmark || zone.name + ' (pinned point)';

  var checked = [], match = null;
  openCases().forEach(function (c) {
    var m = metres(d.pin, c.pin);
    if (m > 150) return;
    var caseHasRealPhoto = c.photo && typeof c.photo === 'object' && !!c.photo.dataUrl;
    if (realPhoto || caseHasRealPhoto) {
      checked.push({ id: c.id, metres: m, species: c.species, candidate: c.species === photo.species, photoUnavailable: true });
      return;
    }
    var sim = photoSim(photo.hash, PHOTOS[c.photo].hash);
    checked.push({ id: c.id, metres: m, sim: Math.round(sim * 100), species: c.species, same: c.species === photo.species && sim >= 0.8 });
    if (c.species === photo.species && sim >= 0.8) {
      if (!match || m < match.metres) match = { c: c, metres: m, sim: sim };
    }
  });

  if (match) {
    var c = match.c;
    c.confirmations.push({ at: S.simNow, by: 'You (demo reporter)', note: d.description || 'Same animal reported again.' });
    c.events.push({ at: S.simNow, kind: 'merge', text: 'Duplicate report merged: ' + metres(d.pin, c.pin) + ' m away, photo match ' + Math.round(match.sim * 100) + '%, same species. Now ' + (1 + c.confirmations.length) + ' reports on one case.' });
    S.result = { type: 'merged', caseId: c.id, metres: match.metres, sim: match.sim, checked: checked, realPhoto: false };
  } else {
    var id = 'PS-' + S.seq++;
    var candidateDuplicates = checked.filter(function (k) { return k.candidate && k.photoUnavailable; }).map(function (k) { return { id: k.id, metres: k.metres }; });
    var ncase = {
      id: id, zone: zone.id, species: photo.species, photo: d.photo, pin: d.pin.slice(), candidateDuplicates: candidateDuplicates,
      severity: d.severity, landmark: landmark, description: d.description || '(no description given)',
      reported: S.simNow, tier: 0, tierSince: S.simNow, accepted: false, acceptedBy: null, acceptedAt: null,
      status: 'open', confirmations: [],
      events: [
        { at: S.simNow, kind: 'report', text: 'Report created from a photo and a pinned location.' },
        { at: S.simNow, kind: 'route', text: 'Routed to ' + RESPONDERS[zone.ngo].org + ' and ' + RESPONDERS[zone.vet].person + ' (' + RESPONDERS[zone.vet].org + ').' }
      ],
      record: null
    };
    S.cases.unshift(ncase);
    S.result = { type: 'created', caseId: id, zone: zone.id, checked: checked, realPhoto: realPhoto };
  }
  S.draft = null;
  save();
  go('#/result');
}

function resultHTML() {
  var r = S.result;
  if (!r) return '<p>Nothing submitted yet.</p>';
  var c = caseById(r.caseId);
  var h = '';
  if (r.type === 'merged') {
    h += '<div class="result-head ok"><span class="big-mark">' + checkMark() + '</span><h2>Same animal - merged</h2>' +
      '<p class="note">No new case was created. Your report was added to <b>' + c.id + '</b> as a confirmation.</p></div>' +
      '<dl class="record">' +
        '<dt>Matched case</dt><dd>' + c.id + ' &middot; ' + cap(c.species) + ' at ' + c.landmark + '</dd>' +
        '<dt>Distance</dt><dd>' + r.metres + ' m (limit 150 m)</dd>' +
        '<dt>Photo match</dt><dd>' + Math.round(r.sim * 100) + '% (limit 80%)</dd>' +
        '<dt>Species</dt><dd>' + c.species.charAt(0).toUpperCase() + c.species.slice(1) + ' on both reports</dd>' +
        '<dt>Reports on this case</dt><dd>' + (1 + c.confirmations.length) + '</dd>' +
      '</dl>' +
      '<p class="note">The assigned responders still see one case. Confirmations raise its priority without splitting the responders across duplicates.</p>';
  } else {
    var z = zoneById(r.zone);
    h += '<div class="result-head"><span class="big-mark ok-mark">' + checkMark() + '</span><h2>Case ' + c.id + ' created</h2>' +
      '<p class="note">Assigned to the ward that contains the pin.</p></div>' +
      '<div class="assign">' +
        '<div class="assign-row"><span class="tag">NGO</span><div><b>' + RESPONDERS[z.ngo].org + '</b><small>' + z.name + '</small></div></div>' +
        '<div class="assign-row"><span class="tag gov">Govt. vet</span><div><b>' + RESPONDERS[z.vet].person + '</b><small>' + RESPONDERS[z.vet].org + '</small></div></div>' +
      '</div>' +
      '<p class="note">' + (ZONES.length - 1) + ' other ward teams were not notified. If nobody accepts within 30 min it escalates on its own.</p>';
  }
  if (r.checked && r.checked.length) {
    h += '<div class="block"><h3>Duplicate check</h3>';
    r.checked.forEach(function (k) {
      if (r.realPhoto || k.photoUnavailable) {
        h += '<div class="checked-row"><span>' + k.id + '</span><span>' + k.metres + ' m away</span><span>' + k.species + (k.candidate ? ', same species' : ', different species') + '</span><span class="' + (k.candidate ? 'no-tag' : 'ok-tag') + '">' + (k.candidate ? 'possible match' : 'not a match') + '</span></div>';
      } else {
        h += '<div class="checked-row"><span>' + k.id + '</span><span>' + k.metres + ' m away</span><span>' + k.species + ', photo ' + k.sim + '%</span><span class="' + (k.same ? 'ok-tag' : 'no-tag') + '">' + (k.same ? 'merged' : 'kept separate') + '</span></div>';
      }
    });
    h += (r.realPhoto || r.checked.some(function (k) { return k.photoUnavailable; }))
      ? '<p class="note">Same-species cases within 150 m are possible matches. A real photo cannot be compared in this prototype without a backend, so it did not invent a score or merge automatically.</p>'
      : '<p class="note">Same street is not enough. Location, species and photo all have to agree before two reports become one case.</p>';
    h += '</div>';
  } else {
    h += '<div class="block"><h3>Duplicate check</h3><p class="note">No open case within 150 m of this pin, so nothing to merge with.</p></div>';
  }
  h += '<div class="row"><button class="primary" data-act="go" data-to="#/case/' + r.caseId + '">Open ' + r.caseId + '</button></div>';
  return h;
}

function checkMark() {
  return '<svg viewBox="0 0 24 24" class="tick"><path d="M4 13 l5 5 L20 6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
}

/* ---------- map screen ---------- */
function mapHTML() {
  var d = S.mapProbe || null;
  var zone = d ? zoneFor(d) : null;
  var h = '<h2 class="screen-title">Jurisdiction map</h2>' +
    '<p class="note">Schematic wards of Ghaziabad district, not to scale. Tap anywhere to see which ward owns that point and who would be notified.</p>' +
    '<div class="map-wrap">' + mapSVG({ pin: d, zone: zone ? zone.id : null, cases: true, interactive: true }) + '</div>';
  if (zone) {
    h += '<div class="zone-read"><div class="zone-name">Point is in <b>' + zone.name + '</b></div>' +
      '<div class="assign-row"><span class="tag">NGO</span><div><b>' + RESPONDERS[zone.ngo].org + '</b><small>first responder, 30 min window</small></div></div>' +
      '<div class="assign-row"><span class="tag gov">Govt. vet</span><div><b>' + RESPONDERS[zone.vet].person + '</b><small>' + RESPONDERS[zone.vet].org + ' - 45 min window</small></div></div>' +
      '<div class="assign-row"><span class="tag dist">District</span><div><b>' + RESPONDERS['district'].org + '</b><small>if both above stay silent</small></div></div></div>';
  } else {
    h += '<p class="note">Tap the map to probe a point.</p>';
  }
  h += '<div class="legend"><span class="pin-dot"></span> open case <span class="pin-ring"></span> point you tapped</div>';
  return h;
}

/* ---------- responder console ---------- */
function consoleHTML() {
  var id = S.consoleId;
  var r = RESPONDERS[id];
  var h = '<h2 class="screen-title">Responder console</h2>' +
    '<p class="note">The other side of the same case record. Pick a responder to see only what reaches them.</p>' +
    '<label class="field"><span>Signed in as</span><select data-bind="console">' +
    Object.keys(RESPONDERS).map(function (k) {
      var x = RESPONDERS[k];
      var label = x.role === 'NGO' ? x.org + ' (NGO)' : x.role === 'VET' ? x.person + ' (govt. vet)' : x.org;
      return '<option value="' + k + '"' + (k === id ? ' selected' : '') + '>' + label + '</option>';
    }).join('') + '</select></label>';

  var mine = S.cases.filter(function (c) { return assignee(c) === id || c.acceptedBy === id; });
  if (!mine.length) {
    h += '<p class="note">Nothing assigned to this responder right now. Cases arrive only when the pinned point falls in their area, or when a case escalates to them.</p>';
    var have = [];
    S.cases.forEach(function (c) { var a = assignee(c); if (have.indexOf(a) < 0) have.push(a); });
    if (have.length) {
      h += '<div class="presets"><div class="presets-label">Responders holding cases right now</div>' +
        have.map(function (k) {
          var n = S.cases.filter(function (c) { return assignee(c) === k; }).length;
          return '<button class="preset" data-act="asResponder" data-id="' + k + '"><b>' + respLabel(k) + '</b><span>' + n + (n === 1 ? ' case' : ' cases') + ' waiting on them</span></button>';
        }).join('') + '</div>';
    }
    return h;
  }
  mine.forEach(function (c) {
    h += '<div class="console-card">' +
      '<div class="card-top"><span class="case-id">' + c.id + '</span><span class="sev sev-' + c.severity + '">' + c.severity + '</span></div>' +
      '<div class="card-title">' + cap(c.species) + ' - ' + c.landmark + '</div>' +
      '<div class="card-meta">' + fmt(c.reported) + ' &middot; ' + zoneById(c.zone).name + ' &middot; ' + (1 + c.confirmations.length) + ' reports merged</div>';
    if (!c.accepted) {
      h += '<div class="chip ' + statusChip(c).cls + '">' + statusChip(c).text + '</div>' +
        '<div class="row tight"><button class="primary sm" data-act="accept" data-case="' + c.id + '">Accept case</button>' +
        '<button class="secondary sm" data-act="decline" data-case="' + c.id + '">Decline</button></div>';
    } else {
      var rd = (S.recDraft && S.recDraft[c.id]) || {};
      h += '<div class="chip live">Accepted by ' + shortName(c.acceptedBy) + ' at ' + fmt(c.acceptedAt) + '</div>';
      h += '<div class="rec-form">' +
        '<label class="field"><span>Condition on arrival</span><select data-rec="condition" data-case="' + c.id + '">' +
          conditionOptions(c, rd).map(function (o) {
            var v = (c.record && c.record.condition === o) || rd.condition === o ? ' selected' : '';
            return '<option' + v + '>' + o + '</option>';
          }).join('') + '</select></label>' +
        '<label class="field"><span>Treatment given</span><input data-rec="treatment" data-case="' + c.id + '" value="' + esc(rd.treatment != null ? rd.treatment : (c.record && c.record.treatment) || 'Wound cleaned and dressed, fluids given') + '"></label>' +
        '<label class="field"><span>Outcome</span><select data-rec="outcome" data-case="' + c.id + '">' +
          ['', 'Treated and released on the spot', 'Admitted for treatment', 'Moved to a foster home', 'Could not be saved'].map(function (o) {
            var cur = (c.record && c.record.outcome) || rd.outcome || '';
            return '<option value="' + o + '"' + (cur === o ? ' selected' : '') + '>' + (o || 'still under care') + '</option>';
          }).join('') + '</select></label>' +
        '<div class="row tight"><button class="primary sm" data-act="saveRecord" data-case="' + c.id + '">Save to case record</button>' +
        (c.status === 'open' ? '<button class="secondary sm" data-act="closeCase" data-case="' + c.id + '">Close case</button>' : '') +
        '</div></div>';
    }
    h += '</div>';
  });
  return h;
}

/* ---------- about ---------- */
function aboutHTML() {
  return '<h2 class="screen-title">What this prototype is showing</h2>' +
    '<p class="note">Four things a reviewer can check by clicking, not by taking on trust.</p>' +
    '<div class="about-item"><b>1. Assignment by jurisdiction</b><p>Photo, pinned point and a line of description make a case. The pin resolves to one ward, and that ward\'s NGO and government veterinary officer are the only ones notified. <button class="link" data-act="go" data-to="#/map">Probe the map</button></p></div>' +
    '<div class="about-item"><b>2. Duplicate merging</b><p>Demo reports merge on distance under 150 m, matching species and simulated photo similarity. Real photos are checked for nearby same-species candidates; without a backend, their photo similarity cannot be measured and they are not merged automatically. <button class="link" data-act="go" data-to="#/report">Try a duplicate report</button></p></div>' +
    '<div class="about-item"><b>3. Escalation on silence</b><p>Every tier has an acceptance window: NGO 30 min, veterinary officer 45 min, district animal husbandry office 120 min. When a window runs out the case moves up on its own, so silence becomes visible instead of final. <button class="link" data-act="go" data-to="#/case/PS-1046">See a case that escalated twice</button></p></div>' +
    '<div class="about-item"><b>4. A persistent case record</b><p>Condition on arrival, treatment given, outcome, and which responder acted, all written by the responder who acted and kept on the case. <button class="link" data-act="go" data-to="#/console">Open the responder console</button></p></div>' +
    '<div class="about-item"><b>What this is not</b><p>A prototype. No backend, no sign-up, no database: everything runs in this browser from one folder, and the state resets with the Reset button. The marketplace for pet products and services is out of scope here. All NGOs, officers, cases and photos are invented for the demo.</p></div>';
}

/* ---------- current location ---------- */
function locationBar() {
  var busy = GEOUI.status === 'locating';
  return '<button class="loc-btn' + (busy ? ' busy' : '') + '" data-act="useLocation"' + (busy ? ' disabled' : '') + '>' +
    '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor"/>' +
    '<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.5" opacity=".45"/>' +
    '<path d="M12 1.6v3.4M12 19v3.4M1.6 12h3.4M19 12h3.4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>' +
    '<span>' + (busy ? 'Getting your location\u2026' : 'Use my current location') + '</span></button>' +
    (GEOUI.msg ? '<p class="note loc-msg ' + (GEOUI.level || '') + '">' + esc(GEOUI.msg) + '</p>' : '');
}

function gpsChip() {
  var d = draft();
  if (GEOUI.status === 'locating') return '<div class="gps-chip busy"><i class="dot"></i>Locating\u2026</div>';
  if (GEOUI.status === 'error') return '<div class="gps-chip bad"><i class="dot"></i>No location</div>';
  if (d.fix) {
    var rough = d.fix.acc > 20;
    return '<div class="gps-chip' + (rough ? ' warn' : '') + '"><i class="dot"></i>GPS ' + d.fix.acc + ' m' + (rough ? ' \u00b7 approx' : '') + '</div>';
  }
  return '';
}

function pinReadout() {
  var d = draft();
  if (!d.pin) return '';
  var src = d.pinSource;
  var lead = src === 'gps' ? 'Pin at your GPS position'
    : src === 'far' ? 'Pin at the nearest ward on this map'
      : d.fix ? 'Pin moved by hand' : 'Pin placed by hand';
  var bits = [];
  if (src === 'far') bits.push('approximate - your position is outside the wards this map covers');
  else if (src !== 'gps') bits.push('approximate, from the ward map');
  else if (d.fix.acc > 20) bits.push('approximate - the fix is ' + d.fix.acc + ' m');
  if (src === 'hand' && d.fix) bits.push('<button class="link" data-act="backToMe">Back to my location</button>');
  return '<div class="pin-read"><div>' + lead + ': <b id="pinCoords">' + fmtLatLon(unproject(d.pin)) + '</b></div>' +
    (bits.length ? '<div class="pin-sub">' + bits.join(' \u00b7 ') + '</div>' : '') + '</div>';
}

/* One fresh fix, then the browser releases the GPS: getCurrentPosition is a single shot, so
   nothing keeps watching the reporter after the pin is placed. */
function useLocation() {
  if (!navigator.geolocation) {
    GEOUI = { status: 'error', level: 'bad', msg: 'This browser does not give a page your location. Tap the map to pin the spot instead.' };
    render();
    return;
  }
  GEOUI = { status: 'locating', level: '', msg: null };
  render();
  navigator.geolocation.getCurrentPosition(gotFix, fixFailed, { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 });
}

function gotFix(pos) {
  var d = draft();
  var c = pos.coords;
  var acc = Math.max(1, Math.round(c.accuracy || 0));
  if (acc > 100) {
    /* Too rough to place a report: say so and leave the pin where it is. The badge keeps the
       last fix that was good enough, so nothing on the map claims this one. */
    GEOUI = { status: 'poor', level: 'warn', msg: 'The fix is rough: about ' + acc + ' m, ' +
      (d.pin ? 'so the pin was left where it was. ' : 'too rough to pin a report. ') +
      'Tap the map, or try again where the sky is open.' };
    render();
    return;
  }
  d.fix = { lat: c.latitude, lon: c.longitude, acc: acc, at: Date.now() };
  var p = projectFix(c.latitude, c.longitude);
  var far = p.metresFromAnchor > 5000;
  d.fixPoint = p.point;
  d.pin = p.point.slice();
  d.pinSource = far ? 'far' : 'gps';
  d.view = p.point.slice();
  GEOUI = far
    ? { status: 'far', level: 'warn', msg: 'You are about ' + (p.metresFromAnchor / 1000).toFixed(1) + ' km from the nearest ward this map covers, so the pin sits in ' + p.zone.name + ', not at your exact spot. Tap the map to correct it.' }
    : { status: 'ok', level: '', msg: null };
  save(); render();
}

function fixFailed(err) {
  var code = err && err.code;
  GEOUI = {
    status: 'error', level: 'bad',
    msg: code === 1
      ? 'Location is blocked for this page. Allow location for this site in your browser, or tap the map to pin the spot.'
      : code === 2
        ? 'Your phone could not get a location fix just now. Tap the map to pin the spot, or try again.'
        : 'Getting a location fix took too long. Try again, or tap the map to pin the spot.'
  };
  render();
}

/* ---------- actions ---------- */
window.onAct = function (act, el, ev) {
  var id = el.getAttribute('data-case');
  if (act === 'pickPhoto') {
    var d = draft();
    d.photo = el.getAttribute('data-id');
    d.species = PHOTOS[d.photo].species;
    d.photoError = null;
    save(); render();
  } else if (act === 'clearPhoto') {
    var cleared = draft();
    cleared.photo = null;
    cleared.photoError = null;
    save(); render();
  } else if (act === 'next') {
    var dd = draft();
    if (dd.step < 3) { dd.step++; save(); render(); }
  } else if (act === 'back') {
    var db = draft();
    if (db.step > 1) { db.step--; save(); render(); }
  } else if (act === 'sev') {
    draft().severity = el.getAttribute('data-id'); save(); render();
  } else if (act === 'preset') {
    var key = el.getAttribute('data-key');
    var p = null;
    PRESETS.forEach(function (x) { if (x.key === key) p = x; });
    S.draft = { step: 3, photo: p.photo, species: p.species, pin: p.pin.slice(), description: p.description, landmark: p.landmark, severity: p.severity };
    save(); go('#/report');
  } else if (act === 'asResponder') {
    S.consoleId = el.getAttribute('data-id'); save(); render();
  } else if (act === 'submit') {
    submitReport();
  } else if (act === 'accept') {
    var c = caseById(id);
    c.accepted = true; c.acceptedBy = S.consoleId; c.acceptedAt = S.simNow; c.overdue = false;
    c.events.push({ at: S.simNow, kind: 'accept', text: 'Accepted by ' + shortName(S.consoleId) + '.' });
    save(); render();
  } else if (act === 'decline') {
    var c2 = caseById(id);
    var old = tierOf(c2.tier);
    c2.events.push({ at: S.simNow, kind: 'decline', text: 'Declined by ' + shortName(S.consoleId) + ': no capacity right now. Escalated to the next tier.' });
    if (c2.tier < 2) { c2.tier++; c2.tierSince = S.simNow; }
    save(); render();
  } else if (act === 'saveRecord') {
    var c3 = caseById(id);
    var rd = (S.recDraft && S.recDraft[id]) || {};
    var who = c3.acceptedBy || assignee(c3);
    c3.record = c3.record || { condition: '', treatment: '', outcome: null, actedBy: who, actedAt: S.simNow, closedAt: null };
    c3.record.condition = rd.condition || c3.record.condition || 'Serious - stable for now';
    c3.record.treatment = rd.treatment || c3.record.treatment || 'Wound cleaned and dressed, fluids given';
    c3.record.outcome = rd.outcome || c3.record.outcome || null;
    c3.record.actedBy = who;
    c3.record.actedAt = S.simNow;
    c3.events.push({ at: S.simNow, kind: 'record', text: 'Record updated by ' + shortName(who) + ': ' + c3.record.condition.split(' - ')[0].toLowerCase() + ', ' + c3.record.treatment.toLowerCase() + '.' });
    save(); render();
  } else if (act === 'closeCase') {
    var c4 = caseById(id);
    c4.status = 'closed';
    c4.record = c4.record || { condition: 'Recorded on arrival', treatment: 'Recorded by responder', outcome: 'Closed', actedBy: c4.acceptedBy || assignee(c4), actedAt: S.simNow, closedAt: S.simNow };
    c4.record.closedAt = S.simNow;
    c4.events.push({ at: S.simNow, kind: 'close', text: 'Case closed by ' + shortName(c4.acceptedBy || assignee(c4)) + '.' });
    save(); render();
  } else if (act === 'useLocation') {
    useLocation();
  } else if (act === 'backToMe') {
    var dm = draft();
    if (dm.fixPoint) {
      dm.pin = dm.fixPoint.slice();
      dm.pinSource = 'gps';
      dm.view = dm.fixPoint.slice();
      save(); render();
    }
  }
};

/* ---------- map taps and pin drag ---------- */
function mapPointFromEvent(svg, ev) {
  var r = svg.getBoundingClientRect();
  var vb = svg.viewBox.baseVal;
  var x = vb.x + (ev.clientX - r.left) / r.width * vb.width;
  var y = vb.y + (ev.clientY - r.top) / r.height * vb.height;
  x = Math.round(x * 10) / 10; y = Math.round(y * 10) / 10;
  return [Math.max(0, Math.min(MAP.w, x)), Math.max(0, Math.min(MAP.h, y))];
}

window.onMapTap = function (svg, ev) {
  var pt = mapPointFromEvent(svg, ev);
  if (S.route.name === 'report') {
    var d = draft();
    d.pin = pt;
    if (d.pinSource) d.pinSource = 'hand';
    save(); render();
  } else if (S.route.name === 'map') {
    S.mapProbe = pt;
    save(); render();
  }
};

/* Move the pin while a finger or mouse is down: update the marker and the readout in place,
   because a full re-render mid-drag would rebuild the element under the pointer. */
function applyPin(svg, pt) {
  var d = draft();
  d.pin = pt;
  var g = svg.querySelector('[data-pin]');
  if (g) { g.setAttribute('transform', 'translate(' + pt[0] + ' ' + pt[1] + ')'); g.classList.remove('at-me'); }
  var zone = zoneFor(pt);
  var w = document.getElementById('pinWard');
  if (w && zone) w.textContent = zone.name;
  var cEl = document.getElementById('pinCoords');
  if (cEl) cEl.textContent = fmtLatLon(unproject(pt));
}

var dragging = null;

function canDragPin() {
  return !!(S && S.route && S.route.name === 'report' && draft().step === 2);
}

document.addEventListener('pointerdown', function (ev) {
  if (!canDragPin() || (ev.pointerType === 'mouse' && ev.button !== 0)) return;
  var svg = ev.target.closest ? ev.target.closest('[data-map]') : null;
  if (!svg) return;
  ev.preventDefault();
  dragging = { svg: svg, id: ev.pointerId, start: mapPointFromEvent(svg, ev), moved: false };
  try { svg.setPointerCapture(ev.pointerId); } catch (e) {}
  applyPin(svg, dragging.start);
});

document.addEventListener('pointermove', function (ev) {
  if (!dragging || ev.pointerId !== dragging.id) return;
  ev.preventDefault();
  var pt = mapPointFromEvent(dragging.svg, ev);
  if (Math.hypot(pt[0] - dragging.start[0], pt[1] - dragging.start[1]) > 0.4) dragging.moved = true;
  applyPin(dragging.svg, pt);
});

document.addEventListener('pointerup', function (ev) {
  if (!dragging || ev.pointerId !== dragging.id) return;
  var moved = dragging.moved;
  dragging = null;
  var d = draft();
  if (moved && d.pinSource) d.pinSource = 'hand';
  save(); render();
});

document.addEventListener('pointercancel', function (ev) {
  if (!dragging || ev.pointerId !== dragging.id) return;
  dragging = null;
  save(); render();
});

/* ---------- form binding ---------- */
document.addEventListener('input', function (ev) {
  var el = ev.target;
  if (el.hasAttribute && el.hasAttribute('data-bind')) {
    var k = el.getAttribute('data-bind');
    if (k === 'console') { S.consoleId = el.value; save(); render(); return; }
    var d = draft();
    d[k] = el.value;
    save();
  }
  if (el.hasAttribute && el.hasAttribute('data-rec')) {
    var cid = el.getAttribute('data-case');
    S.recDraft = S.recDraft || {};
    S.recDraft[cid] = S.recDraft[cid] || {};
    S.recDraft[cid][el.getAttribute('data-rec')] = el.value;
    save();
  }
});
document.addEventListener('change', function (ev) {
  var el = ev.target;
  if (el.id === 'reportPhoto') {
    var file = el.files && el.files[0];
    if (!file) return;
    if (!file.type || file.type.indexOf('image/') !== 0) {
      draft().photoError = 'Choose an image file to continue.';
      render();
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var image = new Image();
      image.onload = function () {
        var scale = Math.min(1, 1024 / Math.max(image.width, image.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(image.width * scale));
        canvas.height = Math.max(1, Math.round(image.height * scale));
        canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
        var d = draft();
        d.photo = { dataUrl: canvas.toDataURL('image/jpeg', 0.76), kind: 'real' };
        d.photoError = null;
        save(); render();
      };
      image.onerror = function () { draft().photoError = 'Could not read that image. Try another file.'; render(); };
      image.src = reader.result;
    };
    reader.onerror = function () { draft().photoError = 'Could not read that image. Try another file.'; render(); };
    reader.readAsDataURL(file);
    return;
  }
  if (el.hasAttribute && el.hasAttribute('data-bind') && el.getAttribute('data-bind') === 'species') {
    draft().species = el.value;
    save();
    render();
  }
  if (el.hasAttribute && el.hasAttribute('data-bind') && el.getAttribute('data-bind') === 'console') {
    S.consoleId = el.value; save(); render();
  }
  if (el.hasAttribute && el.hasAttribute('data-rec')) {
    var cid = el.getAttribute('data-case');
    S.recDraft = S.recDraft || {};
    S.recDraft[cid] = S.recDraft[cid] || {};
    S.recDraft[cid][el.getAttribute('data-rec')] = el.value;
    save();
  }
});
