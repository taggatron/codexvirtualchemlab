// Constructed classroom datasets, not observations from AMT-130 participants.
// Historical arm sizes are used only to teach study design. The two active-dose
// cohorts are pooled here; these data cannot compare doses or estimate benefit.
export const AMT_SCENARIOS = [
  { value: 0, label: 'Similar trajectories', description: 'A fictional sample with similar average changes in both coded groups.' },
  { value: 1, label: 'Different trajectories', description: 'A fictional sample with different average changes. Examine the size and uncertainty of the difference.' },
  { value: 2, label: 'Attrition trap', description: 'Some 12-month observations are missing. Examine who remains in the analysis before interpreting a group difference.' }
];
export const AMT_TIMEPOINTS = [0, 3, 6, 12];
const SYNTHETIC_LABEL = 'FICTIONAL TEACHING DATA — NOT AMT-130 TRIAL RESULTS';
const round = (value, digits = 3) => Number(value.toFixed(digits));
const mean = values => values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
const variance = values => values.length > 1 ? values.reduce((sum, value) => sum + (value - mean(values)) ** 2, 0) / (values.length - 1) : 0;

function randomSource(seed) {
  let value = seed >>> 0;
  return () => { value = (Math.imul(1664525, value) + 1013904223) >>> 0; return value / 4294967296; };
}
function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Two-sided .975 Student-t quantiles. Rounding fractional Welch degrees of
// freedom down makes this small-sample interval slightly conservative.
const T_975 = [null, 12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306,
  2.262, 2.228, 2.201, 2.179, 2.160, 2.145, 2.131, 2.120, 2.110, 2.101,
  2.093, 2.086, 2.080, 2.074, 2.069, 2.064, 2.060, 2.056, 2.052, 2.048,
  2.045, 2.042];
function tCritical(df) { return T_975[Math.max(1, Math.min(30, Math.floor(df)))]; }
function sampleSummary(values) {
  const n = values.length;
  if (!n) return { n: 0, mean: null, sd: null, ciLow: null, ciHigh: null, min: null, max: null };
  const average = mean(values), sd = Math.sqrt(variance(values));
  const margin = n > 1 ? tCritical(n - 1) * sd / Math.sqrt(n) : null;
  return { n, mean: round(average), sd: round(sd), ciLow: margin == null ? null : round(average - margin),
    ciHigh: margin == null ? null : round(average + margin), min: round(Math.min(...values)), max: round(Math.max(...values)) };
}

export function summarizeAMT130Group(participants, code) {
  const assigned = participants.filter(participant => participant.armCode === code);
  const observed = assigned.filter(participant => participant.change12 !== null);
  const summary = sampleSummary(observed.map(participant => participant.change12));
  return {
    code, randomized: assigned.length, observed: observed.length, missing: assigned.length - observed.length,
    baselineMean: round(mean(assigned.map(participant => participant.baseline))),
    observedBaselineMean: observed.length ? round(mean(observed.map(participant => participant.baseline))) : null,
    meanChange: summary.mean, sdChange: summary.sd, ciLow: summary.ciLow, ciHigh: summary.ciHigh,
    minChange: summary.min, maxChange: summary.max,
    safetyEvents: assigned.filter(participant => participant.adverseEvent).length,
    safetyDenominator: assigned.length,
    timeline: AMT_TIMEPOINTS.map(month => {
      const available = assigned.map(participant => ({ participant, score: participant.outcomes.find(outcome => outcome.month === month).score })).filter(item => item.score !== null);
      const scores = sampleSummary(available.map(item => item.score));
      const changes = sampleSummary(available.map(item => item.score - item.participant.baseline));
      return { month, n: scores.n, mean: scores.mean, ciLow: scores.ciLow, ciHigh: scores.ciHigh,
        meanChange: changes.mean, changeCiLow: changes.ciLow, changeCiHigh: changes.ciHigh };
    })
  };
}

function groupDifference(participants) {
  const a = participants.filter(participant => participant.armCode === 'A' && participant.change12 !== null).map(participant => participant.change12);
  const b = participants.filter(participant => participant.armCode === 'B' && participant.change12 !== null).map(participant => participant.change12);
  const va = variance(a) / a.length, vb = variance(b) / b.length;
  const estimate = mean(a) - mean(b), se = Math.sqrt(va + vb);
  const df = va + vb ? (va + vb) ** 2 / (va ** 2 / (a.length - 1) + vb ** 2 / (b.length - 1)) : a.length + b.length - 2;
  const margin = tCritical(df) * se;
  return { estimate: round(estimate), ciLow: round(estimate - margin), ciHigh: round(estimate + margin),
    standardError: round(se), degreesOfFreedom: round(df, 1), nA: a.length, nB: b.length,
    contrast: 'A minus B: mean within-person change from baseline to month 12',
    method: 'Approximate 95% Welch t interval; fractional degrees of freedom rounded down',
    includesZero: estimate - margin <= 0 && estimate + margin >= 0 };
}

export function calculateAMT130Result(scenario, trialIndex = 0) {
  if (!Number.isInteger(scenario) || scenario < 0 || scenario >= AMT_SCENARIOS.length) throw new RangeError('Choose teaching dataset 0, 1 or 2.');
  if (!Number.isInteger(trialIndex) || trialIndex < 0) throw new RangeError('Trial index must be a non-negative whole number.');
  const random = randomSource(130041 + trialIndex * 7919);
  const allocationKey = trialIndex % 2 ? { A: 'Sham', B: 'AMT-130' } : { A: 'AMT-130', B: 'Sham' };
  const activeCode = trialIndex % 2 ? 'B' : 'A', shamCode = trialIndex % 2 ? 'A' : 'B';
  const allocations = shuffle([...Array(6).fill('low'), ...Array(10).fill('high'), ...Array(10).fill('sham')], random);
  const people = allocations.map((cohort, index) => ({ id: `P${String(index + 1).padStart(2, '0')}`,
    armCode: cohort === 'sham' ? shamCode : activeCode,
    allocation: cohort === 'sham' ? 'Sham' : 'AMT-130', cohort,
    baseline: round(58 + random() * 18, 1) }));

  for (const code of ['A', 'B']) {
    const members = shuffle(people.filter(person => person.armCode === code), random);
    const active = allocationKey[code] === 'AMT-130';
    const centre = scenario === 1 && active ? -1.2 : -4.8;
    const halfRange = scenario === 2 && active ? 4.5 : 2.4;
    for (let index = 0; index < members.length; index++) {
      const person = members[index];
      // These changes are deliberately constructed examples, not a fitted
      // clinical response model. No actual or predicted patient outcomes exist.
      const change = centre + halfRange * (2 * index / (members.length - 1) - 1);
      const missing = scenario === 2 && active && index < 8;
      person.outcomes = AMT_TIMEPOINTS.map(month => ({ month,
        score: month === 12 && missing ? null : round(person.baseline + change * month / 12, 2) }));
      person.change12 = missing ? null : round(person.outcomes.at(-1).score - person.baseline, 2);
      person.missing12 = missing;
      // Invented safety flags are counted once per randomized participant,
      // including those without a 12-month function observation.
      person.adverseEvent = index < (active ? 4 : 2);
    }
  }

  const groups = ['A', 'B'].map(code => summarizeAMT130Group(people, code));
  const difference = groupDifference(people);
  const missingCount = people.filter(person => person.missing12).length;
  const explanation = scenario === 0
    ? 'The coded groups have similar mean changes in this invented sample. An interval containing zero is compatible with no average difference; it does not establish equivalence.'
    : scenario === 1
      ? 'The coded groups differ in this invented sample. Use the direction, magnitude and interval for the A minus B contrast. These constructed scores are not evidence that AMT-130 benefits patients.'
      : 'Eight 12-month scores are missing. The apparent difference uses only people with observed follow-up. Earlier worsening and differential loss to follow-up can bias that comparison; the missing scores must not be treated as zero or as recovery.';
  return {
    value: difference.estimate, label: 'Group A − B change', unit: 'synthetic score points', explanation,
    scenario, scenarioLabel: AMT_SCENARIOS[scenario].label, trialIndex,
    synthetic: true, dataLabel: SYNTHETIC_LABEL,
    primaryEndpoint: 'Safety and tolerability; this dataset uses invented adverse-event flags',
    exploratoryEndpoint: 'Change in an invented function score at 12 months (0–100; higher is better)',
    population: '26 randomized fictional participants; 16 active (6 low cohort + 10 high cohort) and 10 sham, pooled for teaching only',
    analysis: 'Complete-case comparison of within-person changes; not an intention-to-treat estimate',
    observationWindow: 'Original 12-month blinded core design; later external-control analyses are a different comparison',
    intervalNote: 'Approximate sample intervals assume independent observations and roughly normal changes; they describe fabricated data, not clinical uncertainty about AMT-130.',
    limitations: [
      'Small groups and chance baseline imbalance limit generalisation.',
      'Active cohorts are pooled only for this lesson; do not infer a dose effect.',
      'Biomarker change, clinical function and safety answer different questions.',
      'Sham controls some expectations and observation effects, but does not reproduce every risk of active brain infusion.',
      'An estimated difference is not proof of safety, approval or clinical benefit.'
    ],
    allocationKey, participants: people, groups, difference, missingCount,
    randomizedCount: people.length, safetyPopulation: people.length,
    timepoints: [...AMT_TIMEPOINTS]
  };
}

function csvCell(value) {
  const text = value == null ? '' : String(value);
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

// One row per participant prevents four repeated safety flags being mistaken
// for four events. Blinded exports deliberately omit treatment and dose labels.
export function amt130CSV(rows, unblinded = false) {
  const datasets = Array.isArray(rows) ? rows : [rows];
  const heading = ['Data status', 'Scenario', 'Trial', 'Participant', 'Coded group',
    ...(unblinded ? ['Allocation', 'Historical cohort label'] : []),
    'Baseline score', 'Month 3 score', 'Month 6 score', 'Month 12 score', 'Change baseline to month 12',
    'Missing month 12', 'Adverse event recorded (one flag per participant)', 'Analysis'];
  const output = [heading];
  for (const dataset of datasets) {
    for (const participant of dataset.participants) {
      output.push([SYNTHETIC_LABEL, dataset.scenarioLabel, dataset.trial ?? dataset.trialIndex + 1,
        participant.id, participant.armCode,
        ...(unblinded ? [participant.allocation, participant.cohort] : []),
        ...AMT_TIMEPOINTS.map(month => participant.outcomes.find(outcome => outcome.month === month).score),
        participant.change12, participant.missing12 ? 'yes' : 'no', participant.adverseEvent ? 'yes' : 'no',
        'Complete-case outcome analysis; safety denominator includes all randomized participants']);
    }
  }
  return output.map(row => row.map(csvCell).join(',')).join('\n');
}
