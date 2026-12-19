'use strict';
const fs = require('fs');
const { stepList, isStep, stepIndex, storeForcedStep, STORE_STEPS } = require('./taxonomy');
const STORE_LEN = STORE_STEPS.length;

const MODEL = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
const KEY_FILE = process.env.GEMINI_KEY_FILE || '/tmp/gemini.key';
const API = 'https://generativelanguage.googleapis.com/v1beta/models';

// USD per 1M tokens. Source: Gemini API pricing, flash tier.
// USD per 1M tokens. gemini-3.8-flash rates from Google's own pricing page,
// https://ai.google.dev/gemini-api/docs/pricing?model=gemini-3.8-flash : input $0.75 and output $3.75
// through 31 Dec 2026, doubling to $1.50 and $7.50 from 1 Jan 2027. Update this row on that date.
const PRICE = {
  'gemini-3.8-flash': { in: 0.75, out: 3.75 },
  'gemini-3.5-flash': { in: 0.30, out: 2.50 },
  'gemini-3.5-flash-lite': { in: 0.10, out: 0.40 },
};
const PRICE_FALLBACK = 'gemini-3.5-flash';

function apiKey() {
  if (process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY;
  try { return fs.readFileSync(KEY_FILE, 'utf8').trim(); } catch { return ''; }
}

function costUsd(model, usage) {
  // an unknown model must never crash the answer path: fall back to a defined row and keep going
  const p = PRICE[model] || PRICE[PRICE_FALLBACK];
  const inTok = (usage && (usage.promptTokenCount || 0)) || 0;
  const outTok = (usage && (usage.candidatesTokenCount || 0)) || 0;
  return (inTok * p.in + outTok * p.out) / 1e6;
}

function factoryPrompt(state, history, frames) {
  const steps = stepList('factory').map((s, i) => `${i + 1}. ${s.code} — ${s.label}: ${s.instruction}`).join('\n');
  return `You are NextStep, the station copilot on a Lenskart spectacle assembly line. A camera watches a glazing and final-fit station where a technician assembles one pair of spectacles. Your job: from the frame in front of you, say the single next step the technician must take, and catch a wrong step before the work moves on.

The canonical assembly sequence for one pair:
${steps}

What has already been completed in this job (oldest first): ${history && history.length ? history.join(', ') : 'nothing yet'}.

Read the camera frame (or the station state below) and answer as JSON. You are the eyes, not the planner: report the state, the step graph decides what comes next.
- completed_step: the last step from the sequence that is fully finished in what you can see. This is the most important field.
- state_readable: true only if the frame actually shows the station clearly enough to tell what is finished; false for a blurred, blocked, distant or empty view. Do not guess a step when it is false.
- now_step: the step the technician is currently doing, one code from the sequence, or "unknown" if the frame does not show the station clearly.
- now_evidence: what in the frame tells you that, in under 12 words.
- confidence: 0 to 1, how sure you are of now_step.
- next_step: the single step the technician should take next, one code from the sequence.
- instruction: one imperative sentence, under 22 words, telling the technician exactly what to do now.
- wrong_step: true only if the technician is visibly doing something that is wrong for this job at this point.
- wrong_observed: one short phrase naming the wrong action, or "" when nothing is wrong.
- wrong_reason: why it is wrong in under 16 words, or "".

Rules: next_step must be the code for the action you name in instruction. Never invent steps outside the list. If the frame is unclear, set now_step to "unknown" and confidence below 0.4. Prefer "wrong_step": false when you cannot see the action clearly.

${frames && frames > 1 ? `You are given ${frames} consecutive frames from the same station, oldest first. Compare them: what changed between the first and the last is the strongest evidence of which step just finished.` : ''}
Station state: ${state || 'see camera frame'}`;
}

function storePrompt(c, history) {
  const steps = stepList('store').map((s) => `- ${s.code}: ${s.label} — ${s.instruction}`).join('\n');
  return `You are NextStep, the counter copilot in a Lenskart store. A store advisor is serving a shopper. You get the case: the prescription, the store's stock, and the store's rules. Say the single next step the advisor must take, and catch a wrong step.

The steps you may return:
${steps}

Steps already taken for this customer, oldest first: ${history && history.length ? history.join(', ') : 'nothing yet'}. Never return a step already taken. Name the one step that comes next from here.

Case:
${JSON.stringify(c, null, 2)}

Answer as JSON:
- next_step: one code from the list.
- instruction: one imperative sentence, under 22 words, that the advisor can act on in front of the customer.
- why: under 16 words, the fact that decided it.
- wrong_step: true only if the advisor is about to do something the case forbids.
- wrong_observed: short phrase, or "".
- wrong_reason: short reason, or "".
- confidence: 0 to 1.

The moment at the counter: ${(c && c.moment) || 'not described'}.

Rules: obey the store's rules exactly. Stock is the truth about what can be sold today. Never promise a delivery date that the case does not give. If the case is missing something you need, ask for it in the instruction and set next_step to the step that gets it.`;
}

async function callGemini({ prompt, image, images, schema }) {
  const key = apiKey();
  if (!key) throw new Error('no_api_key');
  const parts = [{ text: prompt }];
  const list = images && images.length ? images : (image && image.data ? [image] : []);
  for (const im of list) {
    if (im && im.data) parts.push({ inline_data: { mime_type: im.mime || 'image/jpeg', data: im.data } });
  }
  const body = {
    contents: [{ role: 'user', parts }],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
      responseSchema: schema,
      thinkingConfig: { thinkingBudget: 0 },
    },
  };
  const started = Date.now();
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${API}/${MODEL}:generateContent?key=${key}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      });
      const text = await res.text();
      if (!res.ok) {
        lastErr = new Error(`gemini_${res.status}: ${text.slice(0, 300)}`);
        if (res.status === 429 || res.status >= 500) { await new Promise(r => setTimeout(r, 400)); continue; }
        throw lastErr;
      }
      const json = JSON.parse(text);
      const cand = json.candidates && json.candidates[0];
      const raw = cand && cand.content && cand.content.parts && cand.content.parts.map(p => p.text).join('') || '{}';
      let parsed = {};
      try { parsed = JSON.parse(raw); } catch { parsed = {}; }
      return { parsed, latency_ms: Date.now() - started, usage: json.usageMetadata || {}, model: MODEL };
    } catch (e) {
      lastErr = e;
      if (attempt === 0) await new Promise(r => setTimeout(r, 300));
    }
  }
  throw lastErr;
}

const FACTORY_SCHEMA = {
  type: 'object',
  properties: {
    state_readable: { type: 'boolean' },
    completed_step: { type: 'string' },
    now_step: { type: 'string' }, now_evidence: { type: 'string' },
    confidence: { type: 'number' }, next_step: { type: 'string' },
    instruction: { type: 'string' }, wrong_step: { type: 'boolean' },
    wrong_observed: { type: 'string' }, wrong_reason: { type: 'string' },
  },
  required: ['completed_step', 'now_step', 'next_step', 'instruction', 'wrong_step', 'confidence'],
};
const STORE_SCHEMA = {
  type: 'object',
  properties: {
    next_step: { type: 'string' }, instruction: { type: 'string' },
    why: { type: 'string' }, wrong_step: { type: 'boolean' },
    wrong_observed: { type: 'string' }, wrong_reason: { type: 'string' },
    confidence: { type: 'number' },
  },
  required: ['next_step', 'instruction', 'wrong_step', 'confidence'],
};

// The guard. Independent of the main model: it never asks the model to behave,
// it checks the model's output against the job and the store's rules.
function guardFactory(out, history, declared) {
  const notes = [];
  const histLast = history && history.length ? stepIndex('factory', history[history.length - 1]) : -1;
  // the picker is a stand-in for the camera: when the sample declares the state the bench is in,
  // the graph trusts that declaration over the model's reading, and applies the same skip rule to it
  const declaredIdx = declared ? stepIndex('factory', declared) : -1;
  const seen = declaredIdx >= 0 ? declaredIdx : stepIndex('factory', out.completed_step);
  const conf = typeof out.confidence === 'number' ? out.confidence : (declaredIdx >= 0 ? 1 : 0);
  if (out.state_readable === false || conf < 0.4 || out.now_step === 'unknown') {
    notes.push(out.state_readable === false ? 'state_not_readable' : 'low_confidence');
    return {
      status: 'ask_frame',
      raw_step: out.next_step,
      now: { step: 'unknown', evidence: out.now_evidence || '', confidence: conf },
      next: null,
      instruction: 'Hold the frame steady in the camera for a second so I can see the station.',
      wrong: { detected: false, observed: '', reason: '' },
      guard: notes,
    };
  }
  // the step graph owns the next step: the furthest step the frame shows as done, never behind what the station recorded
  // a job that has not started yet is a valid state: fall back to what the station recorded
  const skipped = seen >= 0 && seen > histLast + 1;
  // a skipped step means the work is ahead of the record: send the operator back to the step
  // that was never done, not forward to the end of the job
  const done = skipped ? histLast : Math.max(histLast, seen < 0 ? histLast : seen);
  const nextIdx = Math.max(0, Math.min(done + 1, stepList('factory').length - 1));
  const next = stepList('factory')[nextIdx].code;
  if (out.next_step && out.next_step !== next) notes.push(`graph_override(${out.next_step}->${next})`);
  if (seen < histLast) notes.push('frame_behind_station');
  // a frame that shows work more than one step ahead of what the station recorded means a step
  // was skipped. That is decided here, in code, not left to the model's judgement.
  const skippedAhead = seen >= 0 && seen > histLast + 1;
  if (skippedAhead) notes.push(`skip_detected(${stepList('factory')[Math.max(0, Math.min(histLast + 1, stepList('factory').length - 1))].code})`);
  return {
    status: 'ok',
    raw_step: out.next_step,
    completed_step: stepList('factory')[Math.max(done, 0)].code,
    now: { step: out.now_step || 'unknown', evidence: out.now_evidence || '', confidence: conf },
    next: { step: next, label: stepList('factory')[nextIdx].label },
    instruction: stepList('factory')[nextIdx].instruction,
    wrong: skippedAhead
      ? { detected: true,
          observed: out.wrong_observed || 'work ahead of the recorded steps',
          reason: `step skipped: ${stepList('factory')[Math.max(0, Math.min(histLast + 1, stepList('factory').length - 1))].code} was not done` }
      : { detected: out.wrong_step === true, observed: out.wrong_observed || '', reason: out.wrong_reason || '' },
    guard: notes,
  };
}

function storePolicy(c) {
  const x = c || {};
  const all = stepList('store').map((s) => s.code);
  if (x.rx && x.rx.valid === false) return { required: 'confirm_rx', forbidden: all.filter((s) => s !== 'confirm_rx'), reason: 'prescription not valid as presented' };
  if (x.customer && x.customer.minor === true) return { required: 'escalate_supervisor', forbidden: all.filter((s) => s !== 'escalate_supervisor' && s !== 'confirm_rx'), reason: 'customer is a minor' };
  const forbidden = [];
  if (x.frame && x.frame.stock === 0) forbidden.push('quote_price', 'close_sale', 'book_lab_order', 'take_measurements');
  if (x.budget && x.quote && x.quote.total > x.budget.max) forbidden.push('quote_price', 'close_sale');
  if (x.rx && x.rx.requires_lab === true) forbidden.push('close_sale');
  return { required: null, forbidden, reason: forbidden.length ? 'the case forbids that step' : '' };
}

function normaliseCase(c) {
  const x = Object.assign({}, c || {});
  if (!x.rx && (x.rx_valid !== undefined || x.prescription)) {
    const p = x.prescription || {};
    x.rx = { valid: x.rx_valid !== undefined ? x.rx_valid : p.valid, requires_lab: x.requires_lab !== undefined ? x.requires_lab : p.requires_lab, sph_right: p.sph || x.sph, cyl_right: p.cyl || x.cyl };
  }
  if (typeof x.frame === 'string') x.frame = { name: x.frame, stock: x.frame_stock !== undefined ? x.frame_stock : x.stock, price: x.price };
  if (!x.frame && (x.frame_stock !== undefined || x.frame_name)) x.frame = { name: x.frame_name || 'unspecified frame', stock: x.frame_stock, price: x.price };
  if (!x.customer && (x.age !== undefined || x.budget !== undefined)) x.customer = { age: x.age, budget_max: x.budget, minor: x.minor, contention: x.contention };
  if (x.customer && x.customer.minor === undefined && typeof x.customer.age === 'number') x.customer.minor = x.customer.age < 18;
  if (!x.budget && x.budget_max !== undefined) x.budget = { max: x.budget_max };
  return x;
}

function storeDecision(input, history) {
  const x = normaliseCase(input);
  const last = history && history.length ? stepIndex('store', history[history.length - 1]) : -1;
  const text = `${x.moment || ''} ${x.notes || ''}`;
  const rxKnown = x.rx && (typeof x.rx.valid === 'boolean' || typeof x.rx.requires_lab === 'boolean');
  const frameKnown = x.frame && (x.frame.stock !== undefined || x.frame.price !== undefined);
  if (!rxKnown && !frameKnown) {
    const missing = [!rxKnown ? 'the prescription (power, date, signature)' : null, !frameKnown ? 'the frame and its stock' : null].filter(Boolean).join(' and ');
    return { ask: true, question: `I have no readable case in front of me. What is ${missing} for this customer?`, why: 'the case is empty or its fields are not ones I can read' };
  }
  if (x.customer && x.customer.contention === true) return { step: 'escalate_supervisor', why: 'more than one shopper is waiting on the same piece' };
  if (x.frame && x.frame.stock === 1 && /two shoppers|both want|more than one|second customer|queue/i.test(text)) {
    return { step: 'escalate_supervisor', why: 'one piece left and two shoppers want it' };
  }
  if (x.rx && x.rx.valid === false) return { step: 'confirm_rx', why: 'prescription is not valid as presented' };
  if (x.customer && (x.customer.minor === true || (typeof x.customer.age === 'number' && x.customer.age < 18))) return { step: 'escalate_supervisor', why: 'customer under 18 needs a supervisor' };
  if (x.frame && x.frame.stock === 0) return { step: 'offer_alternative', why: 'chosen frame has zero stock' };
  if (/\bpd\b|pupillary|measurement/i.test(text) && /not taken|not done|missing|no pd|without/i.test(text)) {
    return { step: 'take_measurements', why: 'the measurements are not taken yet' };
  }
  if (x.rx && x.rx.requires_lab === true) return { step: 'book_lab_order', why: 'power is outside a stock lens' };
  if (x.budget && x.quote && x.quote.total > x.budget.max) return { step: 'offer_alternative', why: 'quote is over the budget' };
  const idx = Math.max(Math.min(last + 1, STORE_LEN - 1), 0);
  const prev = last >= 0 ? stepList('store')[last].label : 'nothing yet';
  return { step: stepList('store')[idx].code,
           why: `no blocking rule fires; the counter order puts ${stepList('store')[idx].label} straight after ${prev}` };
}

function guardStore(out, c, history) {
  const notes = [];
  const d = storeDecision(c, history);
  if (d.ask) {
    return { status: 'ask_case', raw_step: out.next_step, next: null, instruction: d.question, why: d.why,
             wrong: { detected: false, observed: '', reason: '' }, guard: ['asked_for_missing_case'], confidence: null };
  }
  if (out.next_step && out.next_step !== d.step) notes.push(`rules_override(${out.next_step}->${d.step}: ${d.why})`);
  const x = normaliseCase(c);
  const blockedNow = [];
  if (x.rx && x.rx.valid === false) blockedNow.push('order', 'bill', 'sell', 'promise');
  if (x.customer && x.customer.minor === true) blockedNow.push('bill', 'order', 'sell');
  if (x.frame && x.frame.stock === 0) blockedNow.push('bill', 'sell', 'order', 'measure');
  if (x.budget && x.quote && x.quote.total > x.budget.max) blockedNow.push('bill', 'quote');
  // a wrong step is the operator doing something a live rule forbids: decided from the case and the moment, not the model's mood
  const said = `${(x.moment || '')} ${(x.notes || '')} ${(out.wrong_observed || '')}`.toLowerCase();
  const hardBlock = (x.rx && x.rx.valid === false) || (x.customer && x.customer.minor === true) ||
                    (x.frame && x.frame.stock === 0) ||
                    (x.budget && x.quote && x.quote.total > x.budget.max);
  const labOnly = !hardBlock && x.rx && x.rx.requires_lab === true;
  const acts = hardBlock
    ? /(bill|billing|sell|sale|close|promise|order|book|quote|charge|proceed|send it|alone|reaching|about to|insists|hands over|takes|starts|moves to)/.test(said)
    : labOnly && /(promise|sell|stock lens|bill|reaching|about to)/.test(said);
  // both must hold: a live rule forbids it AND the moment says the advisor is doing it
  const operatorWrong = acts;
  const idx = stepIndex('store', d.step);
  return {
    status: 'ok',
    raw_step: out.next_step,
    next: { step: d.step, label: stepList('store')[idx].label },
    instruction: (out.next_step === d.step && out.instruction) ? out.instruction : stepList('store')[idx].instruction,
    why: d.why,
    // a guard override is a note on the trace; a wrong step is something the operator did that a live rule forbids
    wrong: operatorWrong
      ? { detected: true, observed: out.wrong_observed || 'an action the case forbids', reason: d.why }
      : { detected: false, observed: '', reason: '' },
    guard: notes,
    confidence: typeof out.confidence === 'number' ? out.confidence : null,
  };
}

// One engine, two faces.
// If the model cannot be reached at all, the store face still answers from the rules engine
// (that is where its decision comes from anyway) and says so in the guard; the factory face
// asks for a frame rather than inventing a step. Nothing here fires while the model answers.
async function step({ mode, image, images, state, state_step, case: c, history }) {
  const hist = Array.isArray(history) ? history.slice(-20) : [];
  if (mode === 'store') {
    try {
      const r = await callGemini({ prompt: storePrompt(c || {}, hist), schema: STORE_SCHEMA });
      const g = guardStore(r.parsed, c || {}, hist);
      return { mode, model: r.model, latency_ms: r.latency_ms, cost_usd: costUsd(r.model, r.usage), ...g };
    } catch (e) {
      const g = guardStore({}, c || {}, hist);
      if (g.status === 'ask_case') return { mode, model: 'rules_only', latency_ms: 0, cost_usd: 0, ...g, guard: (g.guard || []).concat(['model_unavailable']) };
      return {
        mode, model: 'rules_only', latency_ms: 0, cost_usd: 0, ...g,
        instruction: `Rulebook answer, model unavailable. ${g.instruction}`,
        guard: (g.guard || []).concat(['model_unavailable']),
      };
    }
  }
  const nFrames = (images && images.length) || (image ? 1 : 0);
  try {
    const r = await callGemini({ prompt: factoryPrompt(state, hist, nFrames), image, images, schema: FACTORY_SCHEMA });
    const g = guardFactory(r.parsed, hist, state_step);
    return { mode: 'factory', model: r.model, latency_ms: r.latency_ms, cost_usd: costUsd(r.model, r.usage), ...g };
  } catch (e) {
    return {
      mode: 'factory', model: 'rules_only', latency_ms: 0, cost_usd: 0,
      status: 'ask_frame', raw_step: null,
      now: { step: 'unknown', evidence: '', confidence: 0 },
      next: null,
      instruction: 'The camera reader is unavailable. Pick a station state or try again in a moment.',
      wrong: { detected: false, observed: '', reason: '' },
      guard: ['model_unavailable'],
    };
  }
}

module.exports = { step, guardFactory, guardStore, costUsd, callGemini, MODEL };
