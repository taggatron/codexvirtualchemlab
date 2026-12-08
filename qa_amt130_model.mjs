import assert from 'node:assert/strict';
import { AMT_SCENARIOS, AMT_TIMEPOINTS, calculateAMT130Result, amt130CSV } from './aaq-amt130-model.js';

const close = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 1e-3, `${label}: ${actual} ≠ ${expected}`);
for (const scenario of AMT_SCENARIOS) {
  for (const trialIndex of [0, 1, 2, 11]) {
    const result = calculateAMT130Result(scenario.value, trialIndex);
    assert.deepEqual(result, calculateAMT130Result(scenario.value, trialIndex), 'A repeat call is deterministic');
    assert.equal(result.synthetic, true);
    assert.match(result.dataLabel, /FICTIONAL/);
    assert.equal(result.participants.length, 26);
    assert.equal(new Set(result.participants.map(person => person.id)).size, 26);
    assert.equal(result.participants.filter(person => person.cohort === 'low').length, 6);
    assert.equal(result.participants.filter(person => person.cohort === 'high').length, 10);
    assert.equal(result.participants.filter(person => person.cohort === 'sham').length, 10);
    assert.equal(result.groups.reduce((sum, group) => sum + group.randomized, 0), 26);
    assert.equal(result.groups.reduce((sum, group) => sum + group.safetyDenominator, 0), 26);
    assert.equal(result.groups.reduce((sum, group) => sum + group.safetyEvents, 0), 6);
    assert.match(result.analysis, /not an intention-to-treat/);
    assert.ok(result.difference.ciLow <= result.value && result.value <= result.difference.ciHigh);
    for (const person of result.participants) {
      assert.equal(person.allocation, result.allocationKey[person.armCode]);
      assert.deepEqual(person.outcomes.map(outcome => outcome.month), AMT_TIMEPOINTS);
      assert.equal(person.outcomes[0].score, person.baseline);
      person.outcomes.forEach(outcome => assert.ok(outcome.score === null || outcome.score >= 0 && outcome.score <= 100));
      if (person.missing12) {
        assert.equal(person.outcomes.at(-1).score, null);
        assert.equal(person.change12, null);
        assert.equal(Object.keys(person).some(key => /potential|imput|hidden/i.test(key)), false);
      } else close(person.change12, person.outcomes.at(-1).score - person.baseline, 'Paired change');
    }
    for (const group of result.groups) {
      const people = result.participants.filter(person => person.armCode === group.code && !person.missing12);
      close(group.meanChange, people.reduce((sum, person) => sum + person.change12, 0) / people.length, 'Observed mean change');
      assert.equal(group.observed + group.missing, group.randomized);
      assert.equal(group.timeline.at(-1).n, group.observed);
      assert.equal(group.timeline[0].n, group.randomized);
      assert.equal(group.timeline[0].meanChange, 0);
    }
    close(result.value, result.groups[0].meanChange - result.groups[1].meanChange, 'A minus B difference');
    if (scenario.value === 0) {
      close(result.value, 0, 'Similar-trajectories contrast');
      assert.equal(result.difference.includesZero, true);
    }
    if (scenario.value === 1) {
      close(Math.abs(result.value), 3.6, 'Different-trajectories contrast');
      assert.equal(result.difference.includesZero, false);
    }
    if (scenario.value === 2) {
      assert.equal(result.missingCount, 8);
      const active = result.groups.find(group => result.allocationKey[group.code] === 'AMT-130');
      assert.equal(active.randomized, 16); assert.equal(active.observed, 8); assert.equal(active.missing, 8);
      const missing = result.participants.filter(person => person.missing12);
      const retained = result.participants.filter(person => person.allocation === 'AMT-130' && !person.missing12);
      const meanSixMonthChange = people => people.reduce((sum, person) => sum + person.outcomes[2].score - person.baseline, 0) / people.length;
      assert.ok(meanSixMonthChange(missing) < meanSixMonthChange(retained), 'Loss to follow-up preferentially removes worse earlier trajectories');
    } else assert.equal(result.missingCount, 0);

    const blindedCSV = amt130CSV(result);
    assert.equal(blindedCSV.split('\n').length, 27, 'One row per participant, plus heading');
    assert.equal(/Allocation|Historical cohort label/.test(blindedCSV.split('\n')[0]), false);
    assert.equal(/,(Sham|AMT-130|low|high),/.test(blindedCSV), false, 'Blinded CSV omits allocation and dose');
    const unblindedCSV = amt130CSV([result], true);
    assert.match(unblindedCSV.split('\n')[0], /Allocation,Historical cohort label/);
    assert.equal(unblindedCSV.split('\n').filter(row => /,yes,yes,|,yes,no,/.test(row)).length, result.missingCount);
    if (scenario.value === 2) assert.ok(blindedCSV.split('\n').some(row => /,,,yes,/.test(row)), 'Missing endpoint and change export as blank cells');
  }
}
const first = calculateAMT130Result(1, 0), second = calculateAMT130Result(1, 1);
assert.notDeepEqual(first.participants.map(person => person.cohort), second.participants.map(person => person.cohort), 'New trials reshuffle allocation');
assert.notEqual(first.allocationKey.A, second.allocationKey.A, 'Group codes are counterbalanced between trials');
assert.throws(() => calculateAMT130Result(4), RangeError);
assert.throws(() => calculateAMT130Result(1.5), RangeError);
assert.throws(() => calculateAMT130Result(1, -1), RangeError);
assert.equal(amt130CSV([first, second]).split('\n').length, 53);
console.log('AMT-130 teaching model: 12 dataset/seed combinations, allocation, paired-change intervals, attrition, blinding and CSV checks passed.');
