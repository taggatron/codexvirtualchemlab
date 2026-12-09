// Model and catalogue checks (no browser). Run with: node qa_models.mjs
import { PRACTICALS, QUALIFICATIONS, TABS, getQualification } from './catalog.js';
import { calculate, summarise, faradicMetrics, stoneWorkingTime, stoneTemperature, tension } from './models.js';

let failures = 0;
const check = (cond, msg) => { if (!cond) { failures++; console.log('FAIL', msg); } };
const near = (a, b, tol = 1e-6) => Math.abs(a - b) <= tol;

// Catalogue integrity
check(TABS.length === 2, 'two tabs');
check(QUALIFICATIONS.length === 3, 'three qualifications');
check(PRACTICALS.length === 19, `19 practicals, got ${PRACTICALS.length}`);
check(new Set(PRACTICALS.map(p => p.id)).size === PRACTICALS.length, 'unique practical ids');
check(new Set(PRACTICALS.map(p => p.scene)).size === PRACTICALS.length, 'unique scene keys');
for (const p of PRACTICALS) {
  check(getQualification(p.qual), `${p.id} has a known qualification`);
  const { min, max, step, value } = p.parameter;
  check(value >= min && value <= max, `${p.id} default in range`);
  check(near(((value - min) / step) % 1, 0, 1e-6) || near(((value - min) / step) % 1, 1, 1e-6), `${p.id} default lies on a slider step`);
  check(p.steps.length === 4 && p.steps.every(s => s.title && s.detail), `${p.id} has 4 steps`);
  check(p.question.options.length >= 3 && p.question.answer >= 0 && p.question.answer < p.question.options.length, `${p.id} question valid`);
  check(p.equipment.length > 0 && p.caution && p.simLimit && p.variable && p.controls, `${p.id} has safety and model-limit text`);
  // Model works over the whole slider range and is deterministic, finite, and has a valid status.
  for (let v = min; v <= max + 1e-9; v += step) {
    const a = calculate(p.scene, v), b = calculate(p.scene, v);
    check(Number.isFinite(a.value) && a.value === b.value, `${p.id} finite & deterministic at ${v}`);
    check(['ok', 'caution', 'unsafe'].includes(a.status), `${p.id} status at ${v}`);
    check(a.explanation && a.label && a.unit !== undefined, `${p.id} text at ${v}`);
  }
}
check(QUALIFICATIONS.filter(q => q.tab === 'hairdressing').length === 1 && PRACTICALS.filter(p => p.qual === 'hair-l2').length === 7, 'hairdressing content');
check(PRACTICALS.filter(p => p.qual === 'beauty-l2').length === 6 && PRACTICALS.filter(p => p.qual === 'beauty-l3').length === 6, 'beauty content');

// Physical relationships
check(near(calculate('cut', 0).value, 0), 'cut: 0° gives no difference');
check(near(calculate('cut', 90).value, 12), 'cut: 90° gives 12 cm');
check(near(calculate('colour', 20).details[0].value, 6), 'colour: 20 vol = 6 % H2O2');
check(near(calculate('colour', 40).details[0].value, 12), 'colour: 40 vol = 12 % H2O2');
check(near(calculate('galvanic', 0.6).value, 50), 'galvanic: 0.6 mA / 12 cm² = 50 µA/cm²');
check(near(calculate('aroma', 6).value, 3), 'aroma: 6 drops in 10 mL = 3 %');
check(near(calculate('aroma', 12).value, 6), 'aroma: 12 drops in 10 mL = 6 %');
check(near(calculate('perm', 12).details[0].value, Math.round(Math.PI * 12 * 10) / 10), 'perm: pi*d per turn');
check(near(calculate('facial', 5.5).value, 0), 'facial: pH 5.5 has no deviation');
check(near(calculate('makeup', 6.5).value, 0), 'makeup: matching shade has ΔE 0');
check(calculate('hygiene', 450).status === 'ok' && calculate('hygiene', 360).status !== 'ok', 'hygiene: 5-log at 450 s');
check(near(stoneTemperature(46, 0), 46) && near(stoneTemperature(60, 1e6), 22, 1e-6), 'stone: cooling limits');
check(near(stoneTemperature(50, stoneWorkingTime(50)), 40, 1e-9), 'stone: working time ends at 40 °C');
check(tension(40, 2.5) > tension(1, 2.5), 'faradic: higher frequency gives more tension');
check(faradicMetrics(5).fusion < faradicMetrics(20).fusion && faradicMetrics(20).fusion < faradicMetrics(60).fusion, 'faradic: fusion rises with frequency');

// Monotonic trends
const monotone = (scene, from, to, step, dir, label) => { let prev = calculate(scene, from).value; for (let v = from + step; v <= to + 1e-9; v += step) { const cur = calculate(scene, v).value; check(dir * (cur - prev) >= -1e-9, `${scene} ${label} at ${v}`); prev = cur; } };
monotone('shampoo', 20, 50, 1, 1, 'cleansing rises with temperature');
monotone('consult', 0, 8, 1, -1, 'elasticity falls with services');
monotone('style', 100, 230, 10, 1, 'damage rises with temperature');
monotone('lighten', 0, 50, 5, 1, 'lift rises with time');
monotone('wax', 34, 55, 1, 1, 'burn risk rises with temperature');
monotone('tint', 1, 15, 1, 1, 'depth rises with time');
monotone('nails', 80, 320, 20, -1, 'removal falls with finer grit');
monotone('hygiene', 0, 600, 30, 1, 'log reduction rises with time');
monotone('massage', 1, 10, 1, 1, 'warming rises with pressure');
monotone('vacuum', 5, 50, 5, 1, 'lift rises with pressure');
monotone('stone', 40, 55, 1, 1, 'working time rises with start temperature');

// Safety flags
check(calculate('shampoo', 45).status === 'unsafe' && calculate('shampoo', 38).status === 'ok', 'shampoo safety flags');
check(calculate('wax', 52).status === 'unsafe' && calculate('wax', 42).status === 'ok', 'wax safety flags');
check(calculate('consult', 8).status === 'unsafe' && calculate('consult', 0).status === 'ok', 'consult safety flags');
check(calculate('vacuum', 45).status === 'unsafe', 'vacuum safety flags');
check(calculate('faradic', 10).status === 'caution' && calculate('faradic', 40).status === 'ok' && calculate('faradic', 75).status === 'caution' && calculate('faradic', 95).status === 'unsafe', 'faradic safety flags');

const s = summarise([{ parameter: 1, value: 2 }, { parameter: 1, value: 4 }, { parameter: 0, value: 5 }]);
check(s[0].parameter === 0 && s[1].mean === 3 && s[1].range === 2, 'summarise');

console.log(failures ? `${failures} FAILURES` : `ALL CHECKS PASSED (${PRACTICALS.length} practicals)`);
process.exit(failures ? 1 : 0);
