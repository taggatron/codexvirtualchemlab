// The return sides of the coil are outside the field. Only the lower 5 cm
// span of each turn contributes to the net vertical magnetic force.
export const ACTIVE_SPAN_M = .05;
export const MOTOR_VARIABLES = {
  current: { name: 'Current', symbol: 'I', unit: 'A', min: 0, max: 5, step: .5, decimals: 1 },
  turns: { name: 'Coil turns', symbol: 'N', unit: 'turns', min: 1, max: 10, step: 1, decimals: 0 },
  field: { name: 'Magnetic field', symbol: 'B', unit: 'T', min: 0, max: .5, step: .05, decimals: 2 }
};
export function createMotorState() {
  return { current: 2, turns: 4, field: .25, direction: 1, powered: false,
    force: 0, targetForce: 0, startForce: 0, settling: 0,
    variable: 'current', series: 0, results: [] };
}
export function motorForce(m) {
  return (m.powered ? m.direction * m.field * m.current * m.turns * ACTIVE_SPAN_M : 0) || 0;
}
export function currentMotorResults(m) { return m.results.filter(row => row.series === m.series); }
export function settleMotor(m) {
  m.startForce = m.force;
  m.targetForce = motorForce(m);
  m.settling = Math.abs(m.targetForce - m.force) > 1e-8 ? 1.4 : 0;
  if (!m.settling) m.force = m.targetForce;
}
export function advanceMotor(m, dt) {
  if (!m.settling) return false;
  m.settling = Math.max(0, m.settling - dt);
  const t = 1 - m.settling / 1.4, ease = t * t * (3 - 2 * t);
  m.force = m.startForce + (m.targetForce - m.startForce) * ease;
  if (!m.settling) m.force = m.targetForce;
  return true;
}
export function setMotorVariable(m, key, value) {
  const spec = MOTOR_VARIABLES[key];
  if (!spec || !Number.isFinite(Number(value)) || (currentMotorResults(m).length && key !== m.variable)) return false;
  m[key] = Number(Math.min(spec.max, Math.max(spec.min, Math.round(Number(value) / spec.step) * spec.step)).toFixed(3));
  settleMotor(m);
  return true;
}
export function newMotorSeries(m, variable = m.variable) {
  if (!MOTOR_VARIABLES[variable]) return;
  m.variable = variable;
  m.series++;
}
export function recordMotor(m) {
  if (!m.powered || m.settling > 0) return false;
  if (currentMotorResults(m).some(row => row.current === m.current && row.turns === m.turns && row.field === m.field && row.direction === m.direction)) return false;
  m.results.push({ series: m.series, variable: m.variable, current: m.current, turns: m.turns,
    length: m.turns * ACTIVE_SPAN_M, field: m.field, direction: m.direction, force: motorForce(m) });
  return true;
}
export function motorCSV(m) {
  return ['Series,Investigation,Current (A),Turns,Active length (m),Magnetic field (T),Current direction,Force on conductor (N)',
    ...m.results.map(r => [r.series + 1, MOTOR_VARIABLES[r.variable].name, r.current.toFixed(1), r.turns,
      r.length.toFixed(3), r.field.toFixed(2), r.direction, r.force.toFixed(3)].join(','))].join('\n');
}
