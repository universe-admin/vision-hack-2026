'use strict';
// NextStep step taxonomies. Two faces, one engine.
// Factory: glazing / final-fit station for a pair of spectacles.
// Store: dispensing counter, given a prescription, the store's stock and its rules.

const FACTORY_STEPS = [
  { code: 'verify_job_card', label: 'Verify job card', instruction: 'Scan the job card and match the tray: frame model, colour, lens type and order number. Do not open the lens pack until the tray matches.' },
  { code: 'inspect_frame', label: 'Inspect the frame', instruction: 'Check the frame for defects and confirm the temple, bridge and rim are the ordered size and colour.' },
  { code: 'verify_lens_power', label: 'Verify lens power', instruction: 'Read the lens power on the lensmeter and match it to the job card Rx before you surface anything.' },
  { code: 'block_lens', label: 'Block the lens', instruction: 'Mount the lens on the blocker with the optical centre and axis from the job card. Confirm the axis reading out loud.' },
  { code: 'edge_lens', label: 'Edge the lens', instruction: 'Edge the lens to the frame shape and size. Check the bevel profile before you take it off the edger.' },
  { code: 'fit_lens', label: 'Fit the lens into the frame', instruction: 'Seat the lens into the rim without forcing it. Heat the rim if the frame is acetate.' },
  { code: 'tighten_fixings', label: 'Tighten fixings', instruction: 'Tighten the rim screws, temple screws and nose pads. A loose screw is the most common assembly defect.' },
  { code: 'check_alignment', label: 'Check alignment', instruction: 'Check optical centre height and PD on the lensmeter, then check the frame sits level on the bench jig.' },
  { code: 'clean_finish', label: 'Clean and finish', instruction: 'Clean both lenses, remove blocking marks and polish the frame.' },
  { code: 'final_qc_pack', label: 'Final QC and pack', instruction: 'Final QC against the job card, then pack with the job card and hand to dispatch.' },
];

const STORE_STEPS = [
  { code: 'confirm_rx', label: 'Confirm the prescription', instruction: 'Check the prescription is valid: date within 12 months, both eyes, doctor and signature present.' },
  { code: 'check_stock', label: 'Check stock', instruction: 'Check stock for the chosen frame and for a stock lens that covers this power.' },
  { code: 'offer_alternative', label: 'Offer an in-stock alternative', instruction: 'Offer an in-stock frame in the same size, material and price band as the one they picked.' },
  { code: 'recommend_lens', label: 'Recommend the lens', instruction: 'Recommend the lens index and coating the power needs, and say what it changes for the customer.' },
  { code: 'quote_price', label: 'Quote the price', instruction: 'Quote the full price with the current offer applied, and state the delivery date.' },
  { code: 'take_measurements', label: 'Take measurements', instruction: 'Take PD, optical centre height and frame fit measurements before the order is placed.' },
  { code: 'book_lab_order', label: 'Book the lab order', instruction: 'Place the lab order with the Rx and frame details. Give the customer the promised date.' },
  { code: 'close_sale', label: 'Close the sale', instruction: 'Bill the order, hand over the receipt and explain the fitting appointment.' },
  { code: 'escalate_supervisor', label: 'Escalate to the supervisor', instruction: 'Hand this case to the store supervisor before you promise anything.' },
];

const FACTORY_INDEX = Object.fromEntries(FACTORY_STEPS.map((s, i) => [s.code, i]));
const STORE_INDEX = Object.fromEntries(STORE_STEPS.map((s, i) => [s.code, i]));

function stepList(mode) {
  return mode === 'store' ? STORE_STEPS : FACTORY_STEPS;
}

function isStep(mode, code) {
  const idx = mode === 'store' ? STORE_INDEX : FACTORY_INDEX;
  return Object.prototype.hasOwnProperty.call(idx, code);
}

function stepIndex(mode, code) {
  const idx = mode === 'store' ? STORE_INDEX : FACTORY_INDEX;
  return Object.prototype.hasOwnProperty.call(idx, code) ? idx[code] : -1;
}

// Hard store rules. Deterministic, independent of the model.
// Each returns null when the case does not trip it, or the step the case forces.
function storeForcedStep(c) {
  const s = c || {};
  if (s.rx && s.rx.valid === false) return { step: 'confirm_rx', reason: 'Prescription is not valid as presented.' };
  if (s.rx && s.rx.requires_lab === true) return { step: 'book_lab_order', reason: 'Power is outside what a stock lens covers.' };
  if (s.frame && s.frame.stock === 0 && s.customer && s.customer.accepts_alternative !== false) {
    return { step: 'offer_alternative', reason: 'Chosen frame is out of stock.' };
  }
  if (s.budget && s.quote && s.quote.total > s.budget.max) return { step: 'offer_alternative', reason: 'Quote is over the customer budget.' };
  if (s.customer && s.customer.minor === true) return { step: 'escalate_supervisor', reason: 'Minor customer: store rules require a supervisor.' };
  return null;
}

module.exports = { FACTORY_STEPS, STORE_STEPS, stepList, isStep, stepIndex, storeForcedStep };
