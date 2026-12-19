'use strict';
const $ = (id) => document.getElementById(id);

async function postStep(body) {
  let res;
  try {
    res = await fetch('/api/step', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  } catch (e) {
    console.warn('nextstep: request failed', e && e.message);
    const err = new Error('service_down'); throw err;
  }
  const ct = res.headers.get('content-type') || '';
  let out = null;
  if (ct.includes('application/json')) { try { out = await res.json(); } catch { out = null; } }
  if (!res.ok) {
    console.warn('nextstep: origin answered', res.status, ct);
    if (out && out.error) { const e = new Error(out.error); e.status = res.status; e.detail = out.message || ''; throw e; }
    const e = new Error('service_down'); e.status = res.status; throw e;
  }
  if (!out) { const e = new Error('service_down'); e.status = res.status; throw e; }
  if (out.error) throw new Error(out.error);
  return out;
}
const DOWN = 'The service is not answering. Retry in a moment.';



const FACTORY_SAMPLES = [
  { key: 'tray_open', state: 'Tray on the bench, job card on top, lens pack still sealed. Technician has not scanned the card yet.', expect: 'verify_job_card', history: [], state_step: 'verify_job_card' },
  { key: 'card_matched', state: 'Job card scanned and matched to the tray. Frame out of the box, lens pack still sealed on the bench.', expect: 'inspect_frame', history: ["verify_job_card"], state_step: 'verify_job_card' },
  { key: 'frame_checked', state: 'Frame inspected and laid on the jig. Lens pack open, lens in hand, lensmeter free beside it.', expect: 'verify_lens_power', history: ["verify_job_card", "inspect_frame"], state_step: 'inspect_frame' },
  { key: 'power_ok', state: 'Lens power verified against the job card on the lensmeter. Lens now in the blocker, axis ring visible.', expect: 'block_lens', history: ["verify_job_card", "inspect_frame", "verify_lens_power"], state_step: 'verify_lens_power' },
  { key: 'blocked', state: 'Lens blocked and mounted in the edger. Frame waiting in the tray.', expect: 'edge_lens', history: ["verify_job_card", "inspect_frame", "verify_lens_power", "block_lens"], state_step: 'block_lens' },
  { key: 'edged', state: 'Lens edged, sitting on the bench beside the empty rim. Screwdriver not picked up.', expect: 'fit_lens', history: ["verify_job_card", "inspect_frame", "verify_lens_power", "block_lens", "edge_lens"], state_step: 'edge_lens' },
  { key: 'lens_in', state: 'Lens seated in the right rim, left lens still on the bench. Rim screw loose.', expect: 'tighten_fixings', history: ["verify_job_card", "inspect_frame", "verify_lens_power", "block_lens", "edge_lens", "fit_lens"], state_step: 'fit_lens' },
  { key: 'tightened', state: 'Both lenses seated and screws tightened. Frame flat on the bench, lensmeter ready.', expect: 'check_alignment', history: ["verify_job_card", "inspect_frame", "verify_lens_power", "block_lens", "edge_lens", "fit_lens", "tighten_fixings"], state_step: 'tighten_fixings' },
  { key: 'aligned', state: 'Alignment and PD checked, frame still on the lensmeter. Cleaning cloth on the bench.', expect: 'clean_finish', history: ["verify_job_card", "inspect_frame", "verify_lens_power", "block_lens", "edge_lens", "fit_lens", "tighten_fixings", "check_alignment"], state_step: 'check_alignment' },
  { key: 'clean', state: 'Lenses cleaned and polished, frame on the packing mat with the job card.', expect: 'final_qc_pack', history: ["verify_job_card", "inspect_frame", "verify_lens_power", "block_lens", "edge_lens", "fit_lens", "tighten_fixings", "check_alignment", "clean_finish"], state_step: 'clean_finish' },
  { key: 'out_of_order', state: 'Out of order: the frame is already polished and in the case on the packing mat, and the technician is writing the dispatch note. The job card was never scanned, the frame was never inspected and the lens power was never checked.', expect: 'verify_job_card', history: [], state_step: 'final_qc_pack' },
];

const STORE_MOMENTS = [
  { name: 'Frame out of stock', sph: '-2.50', cyl: '-0.50', axis: '90', frame: 'Vincent Chase 7012', stock: '0', price: '4500', notes: 'Customer budget ₹6000, wants it before Friday.', expect: 'offer_alternative' },
  { name: 'High minus needs lab', sph: '-9.00', cyl: '-1.25', axis: '180', frame: 'Lenskart Air Flex', stock: '4', price: '5200', notes: 'Wants thinnest lens, no budget limit.', expect: 'book_lab_order' },
  { name: 'Expired prescription', sph: '-1.75', cyl: '0', axis: '0', frame: 'John Jacobs JJ 102', stock: '6', price: '3800', notes: 'Prescription dated 2023, no doctor signature.', expect: 'confirm_rx' },
  { name: 'In stock, ready to quote', sph: '-1.25', cyl: '-0.25', axis: '75', frame: 'Lenskart Hustlr', stock: '3', price: '2400', notes: 'Budget ₹3000, happy with stock lens.', expect: 'quote_price' },
  { name: 'Over budget', sph: '-3.00', cyl: '0', axis: '0', frame: 'Ray-Ban RB2140', stock: '2', price: '9500', notes: 'Budget ₹6000, firm.', expect: 'offer_alternative' },
  { name: 'Minor without guardian', sph: '-1.50', cyl: '-0.50', axis: '10', frame: 'Lenskart Juniors', stock: '5', price: '2200', notes: 'Customer is 14, alone.', age: 14, expect: 'escalate_supervisor' },
  { name: 'Progressive ask', sph: '+1.50', cyl: '-0.75', axis: '95', frame: 'Lenskart Prestige', stock: '2', price: '6800', notes: 'Wants single vision, reads a lot.', expect: 'recommend_lens' },
  { name: 'Measurements missing', sph: '-2.00', cyl: '-1.00', axis: '170', frame: 'Vincent Chase 4501', stock: '7', price: '3200', notes: 'Ready to bill, PD not taken yet.', expect: 'take_measurements' },
];

const state = {
  factory: { history: [], prevWrong: false, busy: false, live: false, stream: null },
  store: { history: [] },
};

function chips(el, items) { el.innerHTML = items.map((h) => `<span>${h}</span>`).join(''); }

function setTab(which) {
  $('tabFactory').classList.toggle('on', which === 'factory');
  $('tabStore').classList.toggle('on', which === 'store');
  $('viewFactory').style.display = which === 'factory' ? '' : 'none';
  $('viewStore').style.display = which === 'store' ? '' : 'none';
}
$('tabFactory').onclick = () => setTab('factory');
$('tabStore').onclick = () => setTab('store');

// ---------- factory ----------
// One tap per state, as buttons rather than a native select: inside an Android WebView the
// select's popup could leave an invisible layer over the card and swallow the next tap.
const statesBox = $('states');
FACTORY_SAMPLES.forEach((s, i) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = s.key === 'out_of_order' ? 'out of order' : s.key.replace(/_/g, ' ');
  b.dataset.i = String(i);
  b.onclick = () => {
    [...statesBox.children].forEach((c) => c.classList.remove('on'));
    b.classList.add('on');
    // the sample knows which steps come before it, so the graph never reads a mid-job state as a skip
    state.factory.history = Array.isArray(s.history) ? s.history.slice() : [];
    chips($('fHist'), state.factory.history.map((h, i) => `${i + 1}. ${h}`));
    runFactory({ state: s.state, state_step: s.state_step });
  };
  statesBox.appendChild(b);
});

async function startCam() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
    state.factory.stream = stream;
    const v = $('video');
    v.srcObject = stream; v.style.display = 'block'; await v.play();
    $('hint').style.display = 'none';
    $('btnCam').textContent = 'Camera on';
    $('cardCam').classList.add('live');
    $('btnShot').disabled = false;
    $('camErr').textContent = '';
  } catch (e) {
    $('camErr').textContent = 'Camera did not open (' + (e && e.name || 'error') + '). Use a sample state below; the engine is the same.';
  }
}
$('btnCam').onclick = startCam;

function grabFrame() {
  const v = $('video');
  if (!v.videoWidth) return null;
  const c = document.createElement('canvas');
  const scale = Math.min(1, 900 / Math.max(v.videoWidth, v.videoHeight));
  c.width = Math.round(v.videoWidth * scale); c.height = Math.round(v.videoHeight * scale);
  c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}


// ---------- watch mode: camera looks, the graph decides, the app speaks only when sure ----------
const watchState = { on: false, timer: null, lastSpoken: '', lastSpokenAt: 0 };

async function postJson(path, body) {
  const res = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const out = await res.json().catch(() => null);
  if (!res.ok || !out) throw new Error((out && out.error) || 'failed');
  return out;
}

function speak(text) {
  if (!text) return;
  const now = Date.now();
  if (text === watchState.lastSpoken && now - watchState.lastSpokenAt < 8000) return;
  watchState.lastSpoken = text; watchState.lastSpokenAt = now;
  $('fSpoken').classList.add('on');
  $('fSpoken').innerHTML = '<b>Said</b> ' + text;
  try { const u = new SpeechSynthesisUtterance(text); u.rate = 1; u.pitch = 1; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) { /* no voice on this device: the line above is the record */ }
}

function stopWatch() {
  watchState.on = false;
  if (watchState.timer) clearInterval(watchState.timer);
  watchState.timer = null;
  $('btnWatch').textContent = 'Watch mode';
  $('btnWatch').classList.remove('warn');
}

async function watchTick() {
  if (!watchState.on || state.factory.busy) return;
  const frame = grabFrame();
  if (!frame) return;
  state.factory.busy = true;
  try {
    const out = await postJson('/api/watch', { image: { data: frame, mime: 'image/jpeg' }, history: state.factory.history });
    if (out.status === 'advance') {
      state.factory.history = out.history_next || state.factory.history.concat([out.completed_step]);
      chips($('fHist'), state.factory.history.map((h, i) => `${i + 1}. ${h}`));
      $('fLabel').textContent = 'Do this next';
      $('fName').textContent = out.next.label;
      $('fInst').textContent = out.instruction;
      $('fLat').textContent = out.latency_ms + ' ms';
      $('fGuard').textContent = 'watch';
      $('fConf').textContent = '—';
      $('fNow').textContent = out.completed_step || '—';
      $('fAlarm').classList.remove('on');
      $('btnDone').disabled = false;
      state.factory.lastNext = out.next.step;
      speak(out.spoken);
    } else if (out.status === 'stop') {
      $('fAlarm').classList.add('on');
      $('fAlarmText').textContent = 'Go back to ' + (out.redo ? out.redo.label : 'the last step') + (out.observed ? ' — ' + out.observed : '');
      speak(out.spoken);
    }
    // silent and hold say nothing on purpose: a guess spoken out loud is worse than silence
  } catch (e) {
    console.warn('nextstep watch', e && e.message);
  } finally {
    state.factory.busy = false;
  }
}

$('btnWatch').onclick = async () => {
  if (watchState.on) { stopWatch(); return; }
  if (!state.factory.stream) await startCam();
  if (!state.factory.stream) return; // no camera here: the picker stays, nothing is spoken
  watchState.on = true;
  $('btnWatch').textContent = 'Watching — tap to stop';
  $('btnWatch').classList.add('warn');
  watchState.timer = setInterval(watchTick, 2500);
  watchTick();
};

async function runFactory(payload) {
  if (state.factory.busy) return;
  state.factory.busy = true;
  const t0 = performance.now();
  $('fLabel').textContent = 'Reading the station';
  try {
    const image = payload.image ? { data: payload.image, mime: 'image/jpeg' } : undefined;
    const out = await postStep({ mode: 'factory', state: payload.state, state_step: payload.state_step, image, history: state.factory.history });
    const roundtrip = Math.round(performance.now() - t0);
    renderFactory(out, roundtrip);
  } catch (e) {
    $('fLabel').textContent = e.message === 'service_down' ? 'Link problem' : 'Error';
    $('fName').textContent = e.message === 'service_down' ? DOWN : 'Could not read the station';
    $('fInst').textContent = e.message === 'service_down' ? 'Tap Capture now to try again.' : String(e.message || e);
    $('fAlarm').classList.remove('on');
  } finally {
    state.factory.busy = false;
  }
}

function renderFactory(out, roundtrip) {
  $('fLabel').textContent = out.status === 'ask_frame' ? 'Need a clearer frame' : 'Do this next';
  $('fName').textContent = out.next ? out.next.label : 'Hold the frame steady';
  $('fInst').textContent = out.instruction;
  $('fNow').textContent = (out.now && out.now.step) || '—';
  $('fConf').textContent = out.now && typeof out.now.confidence === 'number' ? out.now.confidence.toFixed(2) : '—';
  $('fLat').textContent = (out.latency_ms || roundtrip) + ' ms';
  $('fGuard').textContent = (out.guard && out.guard.length) ? out.guard.join(', ') : 'pass';
  $('btnDone').disabled = !out.next;
  // a skip is decided by the guard from the record, so one tap is enough to raise it;
  // an ordinary wrong-step flag still needs a second frame before it speaks, to avoid nagging
  const alarmOn = out.wrong && out.wrong.detected &&
    (state.factory.prevWrong || (out.guard || []).some((g) => g.startsWith('confirm') || g.startsWith('skip_detected')));
  $('fAlarm').classList.toggle('on', !!alarmOn);
  if (alarmOn) $('fAlarmText').textContent = (out.wrong.observed || 'Wrong action') + (out.wrong.reason ? ' — ' + out.wrong.reason : '');
  state.factory.prevWrong = !!(out.wrong && out.wrong.detected);
  state.factory.lastNext = out.next ? out.next.step : null;
}

$('btnShot').onclick = () => { const f = grabFrame(); if (f) runFactory({ image: f }); else $('camErr').textContent = 'Camera is not ready yet.'; };
$('btnLive').onclick = () => {
  state.factory.live = !state.factory.live;
  $('btnLive').textContent = 'Live: ' + (state.factory.live ? 'on' : 'off');
  $('btnLive').classList.toggle('warn', state.factory.live);
  if (state.factory.live) loop();
};
async function loop() {
  while (state.factory.live) {
    const f = grabFrame();
    if (f) await runFactory({ image: f });
    await new Promise((r) => setTimeout(r, 600));
  }
}
$('btnDone').onclick = () => {
  if (state.factory.lastNext) {
    state.factory.history.push(state.factory.lastNext);
    chips($('fHist'), state.factory.history.map((h, i) => `${i + 1}. ${h}`));
    state.factory.lastNext = null; $('btnDone').disabled = true;
  }
};
$('btnReset').onclick = () => {
  state.factory.history = []; state.factory.prevWrong = false; state.factory.lastNext = null;
  chips($('fHist'), []); $('btnDone').disabled = true;
  $('fLabel').textContent = 'Waiting'; $('fName').textContent = 'Tap a station state, or start the camera';
  $('fInst').textContent = 'Tap the state you see above, or start the camera and point the phone at the bench. The next step lands here in under two seconds.';
  $('fNow').textContent = '—'; $('fConf').textContent = '—'; $('fLat').textContent = '—'; $('fGuard').textContent = '—';
  $('fAlarm').classList.remove('on');
};

// ---------- store ----------
const momentSel = $('moment');
STORE_MOMENTS.forEach((m, i) => { const o = document.createElement('option'); o.value = String(i); o.textContent = m.name; momentSel.appendChild(o); });
momentSel.onchange = () => {
  const m = STORE_MOMENTS[Number(momentSel.value)]; if (!m) return;
  $('sph').value = m.sph; $('cyl').value = m.cyl; $('axis').value = m.axis;
  $('sphL').value = m.sph; $('cylL').value = m.cyl; $('axisL').value = m.axis;
  $('frame').value = m.frame; $('stock').value = m.stock; $('price').value = m.price; $('notes').value = m.notes;
  if (m.age != null) momentSel.dataset.age = String(m.age); else delete momentSel.dataset.age;
  clearScan(true);
};

function buildCase() {
  const sph = parseFloat($('sph').value || '0');
  const cyl = parseFloat($('cyl').value || '0');
  const notes = ($('notes').value || '').toLowerCase();
  const stock = parseInt($('stock').value || '0', 10);
  const price = parseFloat(($('price').value || '0').replace(/[^\d.]/g, ''));
  const budgetMatch = notes.match(/budget\s*(?:₹|rs\.?|inr)?\s*(\d[\d,]*)/);
  const budget = budgetMatch ? parseFloat(budgetMatch[1].replace(/,/g, '')) : null;
  const ageMatch = notes.match(/\b(\d{1,2})\s*(?:year|yr|y\/o)/) || notes.match(/\bage[d]?\s*(\d{1,2})\b/);
  const momentAge = momentSel.dataset.age ? parseInt(momentSel.dataset.age, 10) : null;
  const rxFilled = ['sph', 'cyl', 'axis', 'sphL', 'cylL', 'axisL'].some((id) => String($(id).value).trim() !== '');
  const frameFilled = ['frame', 'stock', 'price'].some((id) => String($(id).value).trim() !== '');
  const c = {
    rx: {
      sph_right: sph, cyl_right: cyl, axis_right: parseFloat($('axis').value || '0'),
      sph_left: parseFloat($('sphL').value || '0'), cyl_left: parseFloat($('cylL').value || '0'), axis_left: parseFloat($('axisL').value || '0'),
      valid: !/expired|no doctor|not signed|unsigned|2023|2022|2021/.test(notes),
      requires_lab: [sph, cyl, parseFloat($('sphL').value || '0'), parseFloat($('cylL').value || '0')]
        .some((v, i) => (i % 2 === 0 ? (v <= -8 || v >= 6) : v <= -2.5)),
      source: rx.scanned ? 'scan' : 'typed',
      confirmed: rx.scanned ? rx.confirmed : true,
    },
    frame: { name: $('frame').value || 'unspecified frame', stock, price },
    customer: {
      budget_max: budget,
      age: momentAge != null ? momentAge : (ageMatch ? parseInt(ageMatch[1], 10) : null),
      minor: momentAge != null ? momentAge < 18 : (ageMatch ? parseInt(ageMatch[1], 10) < 18 : /minor|child|kid/.test(notes)),
    },
    budget: budget ? { max: budget } : null,
    quote: budget ? { total: price } : null,
    notes: $('notes').value || '',
    store_rules: [
      'Sell only what is in stock today; never promise a frame with zero stock.',
      'A prescription older than 12 months or unsigned must be re-confirmed before any order.',
      'Powers beyond -8.00 SPH or -2.50 CYL go to the lab, not a stock lens.',
      'A customer under 18 must be served with a supervisor present.',
      'Quote the full price with the current offer; state the delivery date the case gives.',
    ],
  };
  // an empty form is not a case with zero power and zero stock: leave the field out so the
  // engine asks for it instead of answering on numbers nobody entered
  if (!rxFilled) delete c.rx;
  if (!frameFilled) delete c.frame;
  if (!budget) { delete c.budget; delete c.quote; }
  return c;
}

// ---------- prescription scan ----------
// Photo in, values out, every value checked by the operator before the rules engine may use it.
const RX_FIELDS = [
  { key: 'sph_od', id: 'sph', label: 'SPH right (OD)' }, { key: 'cyl_od', id: 'cyl', label: 'CYL right (OD)' },
  { key: 'axis_od', id: 'axis', label: 'AXIS right (OD)' }, { key: 'sph_os', id: 'sphL', label: 'SPH left (OS)' },
  { key: 'cyl_os', id: 'cylL', label: 'CYL left (OS)' }, { key: 'axis_os', id: 'axisL', label: 'AXIS left (OS)' },
];
const rx = { scanned: false, confirmed: false };

function scanMsg(html) {
  const el = $('scanMsg');
  if (!html) { el.classList.remove('on'); el.innerHTML = ''; return; }
  el.classList.add('on'); el.innerHTML = html;
}
function paint(el, cls) { el.classList.remove('scanned', 'missing', 'confirmed'); if (cls) el.classList.add(cls); }
function rxGate() {
  const open = rx.scanned && !rx.confirmed;
  $('btnStore').disabled = open;
  $('confirmRow').style.display = open ? 'flex' : 'none';
}
function clearScan(quiet) {
  rx.scanned = false; rx.confirmed = false;
  RX_FIELDS.forEach((f) => paint($(f.id), null));
  $('scanThumb').hidden = true; $('scanThumb').removeAttribute('src');
  $('confirmRow').style.display = 'none';
  $('btnStore').disabled = false;
  if (quiet) scanMsg('');
}

async function shrink(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const max = 1400;
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.85);
  } finally { URL.revokeObjectURL(url); }
}

function applyScan(out) {
  const missing = [];
  RX_FIELDS.forEach((f) => {
    const el = $(f.id);
    const v = out.fields && out.fields[f.key];
    if (v && v.status === 'read') { el.value = String(v.value); paint(el, 'scanned'); }
    else { el.value = ''; paint(el, 'missing'); missing.push(f.label); }
  });
  rx.scanned = true; rx.confirmed = false; rxGate();
  const bits = [];
  if (!out.readable) bits.push('<b>This does not look like a prescription slip.</b> Type the values in.');
  bits.push('Read from the photo, <b>not confirmed</b>. Check every number against the slip, then tap Confirm prescription.');
  if (missing.length) bits.push('<b>Could not read: ' + missing.join(', ') + '.</b> Type ' + (missing.length > 1 ? 'those fields' : 'that field') + ' in. Nothing was guessed.');
  scanMsg(bits.join(' '));
}

$('btnScan').onclick = () => $('scanFile').click();
$('scanFile').onchange = async () => {
  const file = $('scanFile').files && $('scanFile').files[0];
  if (!file) return;
  scanMsg('Reading the slip…');
  $('btnScan').disabled = true;
  try {
    const dataUrl = await shrink(file);
    $('scanThumb').src = dataUrl; $('scanThumb').hidden = false;
    const res = await fetch('/api/scan-rx', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ image: { data: dataUrl.split(',')[1], mime: 'image/jpeg' } }) });
    const out = await res.json().catch(() => null);
    if (!res.ok || !out || !out.ok) throw new Error((out && out.error) || 'scan_failed');
    applyScan(out);
  } catch (e) {
    clearScan(false);
    scanMsg('<b>The scan did not go through.</b> Type the values in the form instead. Nothing was filled.');
    console.warn('nextstep scan', e && e.message);
  } finally { $('btnScan').disabled = false; $('scanFile').value = ''; }
};

$('btnConfirmRx').onclick = () => {
  const empty = RX_FIELDS.filter((f) => !String($(f.id).value).trim());
  if (empty.length) { scanMsg('<b>Still empty: ' + empty.map((f) => f.label).join(', ') + '.</b> Type ' + (empty.length > 1 ? 'them' : 'it') + ' before confirming.'); return; }
  rx.confirmed = true;
  RX_FIELDS.forEach((f) => { const el = $(f.id); if (el.classList.contains('scanned') || el.classList.contains('missing')) paint(el, 'confirmed'); });
  rxGate();
  scanMsg('Prescription <b>confirmed</b> by the operator. The rules engine can use these values now.');
};

RX_FIELDS.forEach((f) => {
  $(f.id).addEventListener('input', () => {
    if (!rx.scanned || rx.confirmed) { if (rx.scanned) { rx.confirmed = false; paint($(f.id), 'scanned'); rxGate(); scanMsg('Values changed — <b>confirm the prescription again</b> before asking for a step.'); } }
  });
});

async function runStore() {
  if (rx.scanned && !rx.confirmed) { scanMsg('<b>Confirm the prescription first.</b> The scanned values are not confirmed yet.'); return; }
  const t0 = performance.now();
  $('sLabel').textContent = 'Reading the case';
  try {
    const out = await postStep({ mode: 'store', case: buildCase(), history: state.store.history });
    const roundtrip = Math.round(performance.now() - t0);
    const asking = out.status === 'ask_case';
    $('sLabel').textContent = asking ? 'Not enough to go on' : 'Do this next';
    $('sName').textContent = out.next ? out.next.label : (asking ? 'Tell me the case' : '—');
    $('sInst').textContent = out.instruction;
    $('sWhy').textContent = out.why || '—';
    $('sLat').textContent = (out.latency_ms || roundtrip) + ' ms';
    $('sGuard').textContent = (out.guard && out.guard.length) ? out.guard.join(', ') : 'pass';
    if (out.guard && out.guard.indexOf('model_unavailable') >= 0) {
      $('sInst').textContent = out.instruction;
      $('sWhy').textContent = (out.why || '') + ' — model unavailable, rulebook answer';
    }
    $('sAlarm').classList.toggle('on', !!(out.wrong && out.wrong.detected));
    if (out.wrong && out.wrong.detected) $('sAlarmText').textContent = (out.wrong.observed || '') + (out.wrong.reason ? ' — ' + out.wrong.reason : '');
    $('btnStoreDone').disabled = !out.next;
    state.store.lastNext = out.next ? out.next.step : null;
    $('storeErr').textContent = '';
  } catch (e) {
    const down = e.message === 'service_down';
    const unconfirmed = e.message === 'rx_unconfirmed';
    $('storeErr').textContent = down || unconfirmed ? '' : String(e.message || e);
    $('sLabel').textContent = down ? 'Link problem' : (unconfirmed ? 'Not confirmed' : 'Error');
    $('sName').textContent = down ? DOWN : (unconfirmed ? 'Confirm the prescription first' : 'Could not read the case');
    $('sInst').textContent = down ? 'Tap Get next step to try again.'
      : (unconfirmed ? 'The scanned values are not confirmed yet. Check them and tap Confirm prescription.' : String(e.message || e));
  }
}
$('notes').addEventListener('input', () => { delete momentSel.dataset.age; });
$('btnStore').onclick = runStore;
$('btnStoreDone').onclick = () => {
  if (state.store.lastNext) {
    state.store.history.push(state.store.lastNext);
    chips($('sHist'), state.store.history.map((h, i) => `${i + 1}. ${h}`));
    state.store.lastNext = null; $('btnStoreDone').disabled = true;
  }
};
$('btnStoreReset').onclick = () => { state.store.history = []; chips($('sHist'), []); $('btnStoreDone').disabled = true; clearScan(true); };
