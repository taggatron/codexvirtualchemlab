// Qualitative classroom evidence, never manufacturing measurements or release criteria.
export const VECTOR_BATCHES = Object.freeze([
  Object.freeze({ id: 0, label: 'Complete evidence' }),
  Object.freeze({ id: 1, label: 'Identity mismatch' }),
  Object.freeze({ id: 2, label: 'Impurity signal' }),
]);

export function calculateVectorResult(parameter, trialIndex = 0) {
  const batchId = Number(parameter);
  if (!Number.isInteger(batchId) || batchId < 0 || batchId >= VECTOR_BATCHES.length) {
    throw new RangeError('Choose teaching batch 0, 1 or 2.');
  }
  if (!Number.isInteger(trialIndex) || trialIndex < 0) throw new RangeError('Trial index must be a non-negative integer.');
  const checks = [
    {
      id: 'identity', label: 'Identity', status: batchId === 1 ? 'hold' : 'pass',
      observation: batchId === 1 ? 'The fictional cargo identity record does not match the intended cassette.' : 'The fictional identity record matches the intended AAV5 vector and DNA cassette.',
      reason: 'A particle that looks correct may carry the wrong genetic information. Identity needs evidence.',
    },
    {
      id: 'purity', label: 'Purity', status: batchId === 2 ? 'hold' : 'pass',
      observation: batchId === 2 ? 'An unexpected producer-cell material signal remains in the fictional purified sample.' : 'The fictional purity review reports no flagged producer-cell material signal.',
      reason: 'Separating vector particles from unwanted material matters; a clear-looking sample is not proof of purity.',
    },
    {
      id: 'cargo', label: 'Packaged DNA', status: 'pass',
      observation: 'The fictional structural review supports DNA-containing capsids and intact cargo.',
      reason: 'A capsid count alone cannot establish whether the intended DNA is present and intact. This structural check does not establish its identity.',
    },
    {
      id: 'potency', label: 'Biological activity', status: 'pass',
      observation: 'The fictional cell-assay record reports an RNA-silencing signal.',
      reason: 'A functional signal contributes evidence, but cannot override a separate identity or purity concern or establish clinical benefit.',
    },
  ];
  const value = checks.filter(check => check.status === 'pass').length;
  const disposition = value === checks.length ? 'release' : 'hold';
  const explanation = disposition === 'release'
    ? 'These four invented evidence cards support continuing the teaching model. They are not a complete quality assessment and do not authorise manufacture, clinical use or real batch release.'
    : 'Hold this fictional batch and investigate the flagged evidence. Passing other checks does not cancel an identity or purity concern. The next animation shows a separate reference mechanism, not use of this held batch.';
  return {
    value, label: 'Quality evidence', unit: 'of 4 checks', display: `${value}/4 checks`, qualitative: true,
    explanation, batchId, batchLabel: VECTOR_BATCHES[batchId].label, trialIndex,
    checks, disposition, dispositionLabel: disposition === 'release' ? 'Continue teaching model' : 'Hold and investigate',
    fictional: true,
    mechanism: { vector: 'AAV5', cargo: 'DNA encoding artificial microRNA', normalAndMutantHTT: true, editsHTTDNA: false, replicationCompetent: false },
  };
}

const csvCell = value => `"${String(value ?? '').replaceAll('"', '""')}"`;

export function vectorCSV(rows) {
  const header = ['Data status', 'Trial', 'Teaching batch', 'Check', 'Observation', 'Status', 'Interpretation', 'Teaching disposition', 'Learner judgement', 'Scope'];
  const data = rows.flatMap((row, index) => row.checks.map(check => [
    'FICTIONAL TEACHING EVIDENCE — NOT AMT-130 MANUFACTURING DATA',
    row.trial ?? (Number.isInteger(row.trialIndex) ? row.trialIndex + 1 : index + 1),
    row.batchLabel,
    check.label,
    check.observation,
    check.status,
    check.reason,
    row.dispositionLabel,
    row.vectorJudgment ?? row.judgment ?? '',
    'Conceptual model only; not a manufacturing protocol, complete quality assessment or clinical release decision.',
  ]));
  return [header, ...data].map(line => line.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
