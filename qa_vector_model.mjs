import assert from 'node:assert/strict';
import { calculateVectorResult, VECTOR_BATCHES, vectorCSV } from './aaq-vector-model.js';

for (const batch of VECTOR_BATCHES) {
  const result = calculateVectorResult(batch.id, 0);
  assert.deepEqual(calculateVectorResult(String(batch.id), 0), result);
  assert.equal(result.fictional, true);
  assert.equal(result.qualitative, true);
  assert.equal(result.checks.length, 4);
  assert.equal(new Set(result.checks.map(check => check.id)).size, 4);
  assert.equal(result.value, batch.id === 0 ? 4 : 3);
  assert.equal(result.disposition, batch.id === 0 ? 'release' : 'hold');
  assert.equal(result.checks.find(check => check.id === 'identity').status, batch.id === 1 ? 'hold' : 'pass');
  assert.equal(result.checks.find(check => check.id === 'purity').status, batch.id === 2 ? 'hold' : 'pass');
  assert.equal(result.mechanism.vector, 'AAV5');
  assert.equal(result.mechanism.cargo, 'DNA encoding artificial microRNA');
  assert.equal(result.mechanism.normalAndMutantHTT, true);
  assert.equal(result.mechanism.editsHTTDNA, false);
  assert.equal(result.mechanism.replicationCompetent, false);
  const rows = [result, { ...calculateVectorResult(batch.id, 1), vectorJudgment: result.disposition }];
  const csv = vectorCSV(rows);
  assert.equal(csv.trim().split('\r\n').length, 9);
  assert.equal((csv.match(/FICTIONAL TEACHING EVIDENCE/g) || []).length, 8);
  assert.ok(csv.includes('not a manufacturing protocol'));
}
for (const parameter of [-1, 3, 1.5, NaN, Infinity, 'wrong']) assert.throws(() => calculateVectorResult(parameter), RangeError);
for (const trialIndex of [-1, 1.5, NaN]) assert.throws(() => calculateVectorResult(0, trialIndex), RangeError);
assert.equal(vectorCSV([]).trim().split('\r\n').length, 1);
const escaped = vectorCSV([{ ...calculateVectorResult(0), batchLabel: 'A, "quoted" batch' }]);
assert.ok(escaped.includes('"A, ""quoted"" batch"'));
console.log('Vector teaching model: all three evidence sets, validation, mechanism and CSV checks passed.');
