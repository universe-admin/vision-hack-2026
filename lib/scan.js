'use strict';
// Prescription scan: photo in, per-field values out, with a confidence per field.
// This module only reads. It never decides a step and never fills a guess:
// a field it is not sure about comes back with status "unreadable" so the
// operator types it, and the store form stays empty until someone confirms.
const { callGemini, costUsd, MODEL } = require('./engine');

const MIN_CONF = 0.6;

const FIELD = {
  type: 'object',
  properties: {
    value: { type: 'string' },      // exactly as printed, "" when not visible
    confidence: { type: 'number' }, // 0 to 1
  },
  required: ['value', 'confidence'],
};

const SCAN_SCHEMA = {
  type: 'object',
  properties: {
    readable: { type: 'boolean' },
    sph_od: FIELD, cyl_od: FIELD, axis_od: FIELD,
    sph_os: FIELD, cyl_os: FIELD, axis_os: FIELD,
    slip_date: { type: 'string' },
    signed: { type: 'boolean' },
    unreadable: { type: 'array', items: { type: 'string' } },
  },
  required: ['readable', 'unreadable'],
};

const LABEL = {
  sph_od: 'SPH right (OD)', cyl_od: 'CYL right (OD)', axis_od: 'AXIS right (OD)',
  sph_os: 'SPH left (OS)', cyl_os: 'CYL left (OS)', axis_os: 'AXIS left (OS)',
};

const RANGE = {
  sph: [-20, 20], cyl: [-10, 10], axis: [0, 180],
};

function scanPrompt() {
  return `You transcribe spectacle prescriptions from a photo, for the counter at a Lenskart store.

Transcribe only what is printed on the slip. Never infer, average or complete a number that you cannot see: if a field is not visible, blurred, cut off or ambiguous, return value "" and confidence 0 for it.
- OD is the right eye, OS is the left eye. Some slips write R/L instead.
- SPH is the sphere power, usually written like -2.50 or +1.00.
- CYL is the cylinder, usually written like -0.50 or DS when there is none. Write DS as 0.
- AXIS is the cylinder axis in degrees, 0 to 180.
- slip_date: the date printed on the slip as written, or "" if there is none.
- signed: true only if the slip visibly carries a doctor's signature or stamp.
- unreadable: short names of the fields you could not read, for example "SPH left (OS)".
- readable: false if this is not a prescription slip at all, or nothing on it can be read.

Confidence is per field: 0.9 or more when the digits are clean and unambiguous, 0.6 to 0.9 when you can read it but the print is poor, below 0.6 when you are guessing. Do not be generous.`;
}

function normField(raw, key, unreadable) {
  const f = raw || {};
  const text = typeof f.value === 'string' ? f.value.trim() : '';
  const conf = typeof f.confidence === 'number' ? f.confidence : 0;
  const label = LABEL[key];
  if (!text) { unreadable.push(label); return { value: null, confidence: conf, status: 'unreadable', why: 'not visible' }; }
  const num = Number(text.replace(/[^0-9.+-]/g, ''));
  if (!isFinite(num)) { unreadable.push(label); return { value: null, confidence: conf, status: 'unreadable', why: 'not a number' }; }
  const kind = key.slice(0, key.indexOf('_'));
  const [lo, hi] = RANGE[kind];
  if (num < lo || num > hi) { unreadable.push(label); return { value: null, confidence: conf, status: 'unreadable', why: `outside ${lo}..${hi}` }; }
  if (conf < MIN_CONF) { unreadable.push(label); return { value: null, confidence: conf, status: 'low_confidence', why: `confidence ${conf.toFixed(2)} below ${MIN_CONF}` }; }
  return { value: num, printed: text, confidence: conf, status: 'read' };
}

async function scanRx(image) {
  if (!image || !image.data) throw new Error('no_image');
  const r = await callGemini({ prompt: scanPrompt(), image, schema: SCAN_SCHEMA });
  const p = r.parsed || {};
  // reject anything that is not the shape we asked for, rather than improvising a prescription.
  // "readable: false" is a real answer (a bench photo is not a slip), so it passes through as unreadable fields.
  if (typeof p.readable !== 'boolean') throw new Error('model_returned_non_json');
  if (p.readable === true && !p.sph_od && !p.sph_os) throw new Error('model_returned_non_json');
  const unreadable = [];
  const fields = {};
  for (const key of Object.keys(LABEL)) fields[key] = normField(p[key], key, unreadable);
  const extra = Array.isArray(p.unreadable) ? p.unreadable.filter((s) => typeof s === 'string') : [];
  return {
    ok: true,
    model: r.model,
    latency_ms: r.latency_ms,
    cost_usd: costUsd(r.model, r.usage),
    readable: p.readable,
    threshold: MIN_CONF,
    fields,
    unreadable,
    model_unreadable: extra,
    slip: { date: typeof p.slip_date === 'string' ? p.slip_date : '', signed: p.signed === true },
  };
}

module.exports = { scanRx, MIN_CONF, LABEL };
