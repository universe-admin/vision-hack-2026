'use strict';
// Watch mode: the camera looks, the step graph decides, and the app speaks only when it is sure.
// Silence is the default. A frame the model cannot read, or reads with low confidence, produces
// no utterance at all: this mode must never talk over a guess.
const { callGemini, costUsd, MODEL } = require('./engine');
const { stepList, stepIndex } = require('./taxonomy');

const CONF_MIN = 0.4; // same threshold the eval's factory guard uses for "readable enough"

const WATCH_SCHEMA = {
  type: 'object',
  properties: {
    state_readable: { type: 'boolean' },
    completed_step: { type: 'string' },
    confidence: { type: 'number' },
    wrong_step: { type: 'boolean' },
    wrong_observed: { type: 'string' },
    skipped: { type: 'boolean' },
    skipped_step: { type: 'string' },
  },
  required: ['state_readable', 'completed_step', 'confidence', 'wrong_step'],
};

function watchPrompt(history) {
  const steps = stepList('factory').map((s, i) => `${i + 1}. ${s.code} — ${s.label}`).join('\n');
  return `You are the eyes on a Lenskart spectacle assembly bench. You do not talk to anyone: you report state only.

The assembly order:
${steps}

Steps already completed for this job, oldest first: ${history && history.length ? history.join(', ') : 'nothing yet'}.

Look at the frame and answer as JSON only:
- state_readable: true only if the bench, the frame and the technician's hands are clear enough to tell what is finished. False for a blurred, blocked, empty or distant view.
- completed_step: the last step from the order that is fully finished in what you can see, or "" if you cannot tell.
- confidence: 0 to 1, how sure you are of completed_step.
- wrong_step: true only if the technician is visibly doing something that is wrong at this point in the order.
- wrong_observed: what they are doing, under 10 words, or "".
- skipped: true only if the frame shows work that is further along than the order allows, meaning a step was skipped.
- skipped_step: the step that appears to have been skipped, or "".

Never guess. If the frame does not clearly show a finished step, set state_readable false or confidence below ${CONF_MIN}.`;
}

function decide(model, history) {
  const hist = Array.isArray(history) ? history.slice(-20) : [];
  const last = hist.length ? stepIndex('factory', hist[hist.length - 1]) : -1;
  const conf = typeof model.confidence === 'number' ? model.confidence : 0;
  if (model.state_readable !== true || conf < CONF_MIN) {
    return { status: 'silent', reason: model.state_readable !== true ? 'state_not_readable' : 'low_confidence', spoken: null };
  }
  const seen = stepIndex('factory', model.completed_step);
  if (model.wrong_step === true || model.skipped === true) {
    const redo = stepList('factory')[Math.max(0, Math.min(last + 1, stepList('factory').length - 1))];
    return {
      status: 'stop',
      reason: model.skipped === true ? 'skipped_step' : 'wrong_step',
      observed: model.wrong_observed || '',
      redo: { step: redo.code, label: redo.label },
      spoken: `Stop. Go back to ${redo.label.toLowerCase()}.`,
      advance: false,
    };
  }
  if (seen < 0) return { status: 'silent', reason: 'no_step_seen', spoken: null };
  if (seen <= last) return { status: 'hold', reason: seen === last ? 'same_step' : 'frame_behind_station', spoken: null };
  if (seen > last + 1) {
    // more than one step ahead without the intermediate ones: the graph does not allow that jump
    const next = stepList('factory')[Math.max(0, Math.min(last + 1, stepList('factory').length - 1))];
    return { status: 'stop', reason: 'skipped_step', redo: { step: next.code, label: next.label },
             spoken: `Stop. Go back to ${next.label.toLowerCase()}.`, advance: false };
  }
  const nextIdx = Math.min(last + 1, stepList('factory').length - 1);
  const next = stepList('factory')[nextIdx];
  return {
    status: 'advance',
    reason: 'step_finished',
    completed_step: stepList('factory')[seen].code,
    next: { step: next.code, label: next.label },
    instruction: next.instruction,
    spoken: `${next.label}. ${next.instruction}`,
    advance: true,
    history_next: hist.concat([stepList('factory')[seen].code]),
  };
}

async function watch({ image, state, history }) {
  try {
    const r = await callGemini({ prompt: watchPrompt(history), image, schema: WATCH_SCHEMA });
    const d = decide(r.parsed || {}, history);
    return { mode: 'watch', model: r.model, latency_ms: r.latency_ms, cost_usd: costUsd(r.model, r.usage), threshold: CONF_MIN, ...d };
  } catch (e) {
    // no reader, no speech: watch mode goes quiet rather than guessing
    return { mode: 'watch', model: 'rules_only', latency_ms: 0, cost_usd: 0, threshold: CONF_MIN,
             status: 'silent', reason: 'model_unavailable', spoken: null };
  }
}

module.exports = { watch, decide, CONF_MIN };
