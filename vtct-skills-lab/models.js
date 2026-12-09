// Deterministic teaching models. Readings are synthetic: identical conditions give
// identical results. Models are deliberately simple and each states its limits in the
// catalogue. `status` is 'ok' | 'caution' | 'unsafe' so the UI can flag safe practice.

const round = (v, dp = 2) => Number(Number(v).toFixed(dp));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export const LEVEL_COLOURS = ['#16100c', '#2a1a12', '#3d2718', '#56391f', '#74512b', '#94703a', '#b48e4c', '#cfaa63', '#e3c581', '#f1de9e'];
export const PIGMENT_STAGES = [
  { upTo: 2, name: 'dark red-brown', colour: '#4a1f14' },
  { upTo: 3, name: 'red', colour: '#8a2a1a' },
  { upTo: 4, name: 'red-orange', colour: '#b5421c' },
  { upTo: 5, name: 'orange', colour: '#d9741f' },
  { upTo: 6, name: 'orange-gold', colour: '#e49a2a' },
  { upTo: 7, name: 'gold', colour: '#eab83a' },
  { upTo: 8, name: 'yellow', colour: '#f0d25c' },
  { upTo: 9, name: 'pale yellow', colour: '#f4e393' },
  { upTo: 10, name: 'palest yellow', colour: '#f7efc2' },
];
export const pigmentFor = level => PIGMENT_STAGES.find(s => level <= s.upTo + 1e-9) || PIGMENT_STAGES.at(-1);

// ── Muscle summation model for faradic work: each pulse produces a twitch whose
// tension rises and decays; tensions from successive pulses add.
export const TWITCH_TAU = 0.04;
export const TENSION_NORM = 100 * Math.E * TWITCH_TAU; // steady-state tension at 100 Hz
export const twitch = t => (t <= 0 ? 0 : (t / TWITCH_TAU) * Math.exp(1 - t / TWITCH_TAU));
export function tension(frequency, t) {
  const period = 1 / frequency;
  const first = Math.max(0, Math.floor((t - 0.6) / period));
  let sum = 0;
  for (let k = first; k * period <= t; k++) sum += twitch(t - k * period);
  return sum / TENSION_NORM;
}
export function faradicMetrics(frequency) {
  let min = Infinity, max = 0;
  for (let t = 2; t <= 3; t += 0.002) { const v = tension(frequency, t); min = Math.min(min, v); max = Math.max(max, v); }
  return { min, max, fusion: max > 0 ? min / max : 0, peak: clamp(max, 0, 1) };
}

// Newton cooling of a heated stone toward a 22 °C room.
export const STONE_AMBIENT = 22, STONE_TAU_MIN = 12, STONE_USE_FLOOR = 40;
export const stoneTemperature = (start, minutes) => STONE_AMBIENT + (start - STONE_AMBIENT) * Math.exp(-minutes / STONE_TAU_MIN);
export const stoneWorkingTime = start => start <= STONE_USE_FLOOR ? 0 : STONE_TAU_MIN * Math.log((start - STONE_AMBIENT) / (STONE_USE_FLOOR - STONE_AMBIENT));

export const HAIR_LIFT_START = 4;     // colour practical starting level
export const LIGHTEN_START = 3;       // lightening practical starting level
export const SKIN_DEPTH = 6.5;        // make-up practical jaw skin depth
export const GALVANIC_AREA_CM2 = 12;

export function calculate(scene, parameter) {
  const x = Number(parameter);
  const out = (value, label, unit, explanation, extra = {}) => ({ value, label, unit, explanation, status: 'ok', statusText: 'Within a typical teaching range', details: [], ...extra });
  switch (scene) {
    case 'consult': {
      const stretch = 30 * Math.exp(-0.17 * x);
      const status = stretch >= 22 ? 'ok' : stretch >= 14 ? 'caution' : 'unsafe';
      return out(round(stretch, 1), 'Wet stretch before breaking', '%', `With ${x} chemical service${x === 1 ? '' : 's'} in the last year the strand stretches about ${round(stretch, 1)} % of its length. Healthy wet hair stretches around 30 %; below roughly 14 % the hair is too weak for a chemical service without treatment first.`, {
        status,
        statusText: status === 'ok' ? 'Elasticity good — chemical service can be planned' : status === 'caution' ? 'Reduced elasticity — treat and test before proceeding' : 'Poor elasticity — do not proceed with a chemical service',
        details: [{ label: 'Services in last 12 months', value: x, unit: '' }],
      });
    }
    case 'shampoo': {
      const clean = 100 * (1 - Math.exp(-(x - 12) / 14));
      const comfort = x <= 38 ? 100 : Math.max(0, 100 - (x - 38) * 9);
      const status = x > 42 ? 'unsafe' : x > 40 ? 'caution' : 'ok';
      return out(round(clamp(clean, 0, 100), 1), 'Cleansing effectiveness', '%', `At ${x} °C cleansing is ${round(clean, 1)} % while scalp comfort is ${round(comfort, 0)} %. Warm water is enough: extra heat adds little cleansing but quickly reduces comfort.`, {
        status,
        statusText: status === 'ok' ? 'Comfortable, effective temperature' : status === 'caution' ? 'Getting hot — check with the client' : 'Too hot — risk of scalp scald',
        details: [{ label: 'Scalp comfort', value: round(comfort, 0), unit: '%' }],
      });
    }
    case 'cut': {
      const diff = 12 * Math.sin((x * Math.PI) / 180);
      const form = x < 5 ? 'solid form (one length)' : x < 45 ? 'graduation' : x < 85 ? 'increasing layers' : 'uniform layers';
      return out(round(diff, 1), 'Length difference across the layer', 'cm', `Length difference = 12 cm × sin(${x}°) = ${round(diff, 1)} cm. This produces a ${form}. At 0° there is no difference; at 90° the difference is greatest.`, {
        details: [{ label: 'Resulting form', value: form, unit: '' }],
      });
    }
    case 'style': {
      const hold = 100 * (1 - Math.exp(-(x - 80) / 55));
      const risk = 100 * Math.pow(clamp((x - 100) / 130, 0, 1), 2);
      const status = x > 200 ? 'unsafe' : x > 180 ? 'caution' : 'ok';
      return out(round(risk, 1), 'Heat-damage risk index', '/100', `At ${x} °C the style hold index is ${round(hold, 0)} % and the heat-damage risk index is ${round(risk, 1)}. Damage rises faster than hold, so use the lowest effective temperature with heat protection.`, {
        status,
        statusText: status === 'ok' ? 'Reasonable temperature with heat protection' : status === 'caution' ? 'High — only for coarse, healthy hair' : 'Very high — likely to damage hair',
        details: [{ label: 'Style hold', value: round(hold, 0), unit: '%' }],
      });
    }
    case 'colour': {
      const lift = x / 10;
      const peroxide = x * 0.3;
      const status = x >= 40 ? 'caution' : 'ok';
      return out(round(lift, 1), 'Maximum levels of lift', 'levels', `${x} volume developer is about ${round(peroxide, 1)} % hydrogen peroxide (≈3 % per 10 volumes) and lifts up to ${lift} level${lift === 1 ? '' : 's'}. Starting at level ${HAIR_LIFT_START}, the target is level ${Math.min(10, HAIR_LIFT_START + lift)}.`, {
        status,
        statusText: status === 'ok' ? 'Suitable for most on-scalp colour work' : 'Strong developer — use off-scalp only, if at all',
        details: [{ label: 'Hydrogen peroxide', value: round(peroxide, 1), unit: '%' }, { label: 'Target level', value: Math.min(10, HAIR_LIFT_START + lift), unit: '' }],
        lift, startLevel: HAIR_LIFT_START, targetLevel: Math.min(10, HAIR_LIFT_START + lift), peroxide,
      });
    }
    case 'lighten': {
      const lift = 7 * (1 - Math.exp(-x / 22));
      const level = Math.min(10, LIGHTEN_START + lift);
      const stage = pigmentFor(level);
      const status = x > 45 ? 'unsafe' : x > 40 ? 'caution' : 'ok';
      return out(round(lift, 1), 'Levels of lift', 'levels', `After ${x} min the hair lifts about ${round(lift, 1)} levels, from level ${LIGHTEN_START} to about level ${round(level, 1)}. The underlying pigment you see is ${stage.name}. Lift slows as the lightener is used up.`, {
        status,
        statusText: status === 'ok' ? 'Within a typical working time' : status === 'caution' ? 'Check the strand and manufacturer’s maximum time' : 'Beyond typical maximum time — rinse and check',
        details: [{ label: 'Level reached', value: round(level, 1), unit: '' }, { label: 'Underlying pigment', value: stage.name, unit: '' }],
        lift, startLevel: LIGHTEN_START, targetLevel: level, pigment: stage,
      });
    }
    case 'perm': {
      const curl = 1.5 * x;
      const perTurn = Math.PI * x;
      const turns = 150 / perTurn;
      return out(round(curl, 1), 'Relaxed curl diameter', 'mm', `A ${x} mm rod gives a curl about ${round(curl, 1)} mm across. Each turn uses π × ${x} = ${round(perTurn, 1)} mm of hair, so a 150 mm lock makes about ${round(turns, 1)} turns.`, {
        details: [{ label: 'Hair used per turn', value: round(perTurn, 1), unit: 'mm' }, { label: 'Turns in 150 mm lock', value: round(turns, 1), unit: '' }],
      });
    }
    case 'facial': {
      const dev = Math.abs(x - 5.5);
      const recovery = 15 * Math.pow(dev, 1.2);
      const status = dev > 3 ? 'unsafe' : dev > 1.5 ? 'caution' : 'ok';
      return out(round(dev, 2), 'Distance from skin pH (5.5)', 'pH units', `A product at pH ${x} is ${round(dev, 2)} units from the skin’s surface pH. Larger distances disrupt the acid mantle; the model recovery time is about ${round(recovery, 0)} minutes.`, {
        status,
        statusText: status === 'ok' ? 'Supports the acid mantle' : status === 'caution' ? 'May disrupt the acid mantle' : 'Likely to irritate — unsuitable for the face',
        details: [{ label: 'Model recovery time', value: round(recovery, 0), unit: 'min' }],
      });
    }
    case 'wax': {
      const risk = 100 / (1 + Math.exp(-(x - 48) / 1.5));
      const grip = x < 38 ? 'too thick to spread' : x <= 45 ? 'good working viscosity' : 'runny';
      const status = x > 48 ? 'unsafe' : x > 45 ? 'caution' : x < 38 ? 'caution' : 'ok';
      return out(round(risk, 1), 'Skin-contact burn risk index', '/100', `At ${x} °C the wax is ${grip} and the burn risk index is ${round(risk, 1)}. Always test on your wrist and then a small client area.`, {
        status,
        statusText: status === 'ok' ? 'Good working range' : x < 38 ? 'Too cool — wax will not spread or grip well' : status === 'caution' ? 'Hot — test carefully before applying' : 'Too hot — risk of burns, do not apply',
        details: [{ label: 'Wax behaviour', value: grip, unit: '' }],
      });
    }
    case 'tint': {
      const depth = 100 * (1 - Math.exp(-x / 5));
      const status = x > 12 ? 'caution' : 'ok';
      return out(round(depth, 1), 'Depth of colour', '%', `After ${x} min the lashes reach about ${round(depth, 0)} % of full depth. Colour gain slows, so waiting longer adds little but raises the chance of irritation near the eyes.`, {
        status,
        statusText: status === 'ok' ? 'Reasonable development time' : 'Long contact — little extra colour, more irritation risk',
        details: [{ label: 'Extra colour from the last minute', value: round(100 * (Math.exp(-(x - 1) / 5) - Math.exp(-x / 5)), 1), unit: '%' }],
      });
    }
    case 'nails': {
      const removal = 100 * Math.pow(80 / x, 1.5);
      const roughness = 100 * (80 / x);
      const status = x < 150 ? 'caution' : 'ok';
      return out(round(removal, 1), 'Relative material removal', '% of 80 grit', `A ${x} grit file removes about ${round(removal, 0)} % of the material removed by an 80 grit file and leaves an edge roughness index of ${round(roughness, 0)}. Use finer grits to finish natural nails.`, {
        status,
        statusText: status === 'ok' ? 'Suitable for shaping and finishing natural nails' : 'Coarse — avoid on natural nails',
        details: [{ label: 'Edge roughness index', value: round(roughness, 0), unit: '/100' }],
      });
    }
    case 'makeup': {
      const dE = 4 * Math.abs(x - SKIN_DEPTH);
      const status = dE <= 2.3 ? 'ok' : dE <= 6 ? 'caution' : 'unsafe';
      return out(round(dE, 1), 'Colour difference at jawline (ΔE)', 'ΔE', `Shade ${x} against skin depth ${SKIN_DEPTH} gives ΔE ${round(dE, 1)}. A difference below about 2.3 is hardly noticeable; larger values show as a mask line.`, {
        status,
        statusText: status === 'ok' ? 'Excellent match — barely visible' : status === 'caution' ? 'Noticeable difference — try a closer shade' : 'Obvious mismatch',
        details: [{ label: 'Skin depth at jaw', value: SKIN_DEPTH, unit: '' }],
      });
    }
    case 'hygiene': {
      const log = Math.min(6, x / 90);
      const status = log >= 5 ? 'ok' : log >= 2 ? 'caution' : 'unsafe';
      return out(round(log, 2), 'Log₁₀ reduction of microbes', 'log', `After ${x} s the model gives a ${round(log, 2)}-log reduction (D-value 90 s). A 5-log reduction (99.999 %) is a common benchmark, so follow the manufacturer’s full contact time.`, {
        status,
        statusText: status === 'ok' ? 'Meets the 5-log benchmark' : status === 'caution' ? 'Not yet effective — extend contact time' : 'Insufficient contact time',
        details: [{ label: 'Microbes killed', value: round((1 - Math.pow(10, -log)) * 100, 3), unit: '%' }],
      });
    }
    case 'massage': {
      const rise = 1.8 * (1 - Math.exp(-x / 3.5));
      const status = x >= 9 ? 'unsafe' : x >= 7 ? 'caution' : 'ok';
      return out(round(rise, 2), 'Skin surface temperature rise', '°C', `At pressure ${x}/10 the skin warms by about ${round(rise, 2)} °C over 10 minutes. Gains flatten at higher pressure while the risk of discomfort and bruising grows.`, {
        status,
        statusText: status === 'ok' ? 'Comfortable, effective pressure' : status === 'caution' ? 'Firm — check client comfort' : 'Very firm — likely to bruise or cause pain',
        details: [{ label: 'Extra gain vs. one level lower', value: round(1.8 * (Math.exp(-(x - 1) / 3.5) - Math.exp(-x / 3.5)), 2), unit: '°C' }],
      });
    }
    case 'galvanic': {
      const density = (x * 1000) / GALVANIC_AREA_CM2;
      const status = density > 60 ? 'unsafe' : density > 40 ? 'caution' : 'ok';
      return out(round(density, 1), 'Current density', 'µA/cm²', `${x} mA through a ${GALVANIC_AREA_CM2} cm² electrode is ${round(density, 1)} µA/cm². The teaching comfort band is below about 40 µA/cm²; the same current through a smaller electrode would raise the density.`, {
        status,
        statusText: status === 'ok' ? 'Comfortable in the teaching model' : status === 'caution' ? 'Strong — increase slowly and ask the client' : 'Too high — reduce the current',
        details: [{ label: 'Electrode area', value: GALVANIC_AREA_CM2, unit: 'cm²' }],
      });
    }
    case 'faradic': {
      const m = faradicMetrics(x);
      const type = m.fusion < 0.25 ? 'separate twitches' : m.fusion < 0.8 ? 'unfused tetanus (flickering)' : 'fused tetanus (smooth)';
      const status = x > 85 ? 'unsafe' : (x < 20 || x > 65) ? 'caution' : 'ok';
      const statusText = x < 20
        ? 'Low frequency — produces twitches/flickering rather than smooth toning'
        : x <= 65
          ? 'Typical toning range (30–50 Hz is standard) — use surged work/rest cycles'
          : x <= 85
            ? 'High frequency — rapid muscle fatigue, keep surged contractions brief'
            : 'Excessively high — risks rapid fatigue, cramping and client discomfort';
      return out(round(m.fusion * 100, 1), 'Contraction fusion', '%', `At ${x} Hz the model gives ${type}. Fusion compares the lowest and highest tension in a steady cycle: 0 % means the muscle fully relaxes between pulses, 100 % means a smooth contraction. Peak tension is ${round(m.peak * 100, 0)} % of the maximum. Typical faradic toning uses ~30–50 Hz (up to ~65 Hz) with surged rest intervals to prevent fatigue.`, {
        status,
        statusText,
        details: [{ label: 'Contraction type', value: type, unit: '' }, { label: 'Peak tension', value: round(m.peak * 100, 0), unit: '%' }],
        fusion: m.fusion, peak: m.peak, contraction: type,
      });
    }
    case 'vacuum': {
      const lift = 0.15 * x;
      const erythema = 100 * Math.pow(x / 50, 2);
      const status = x > 40 ? 'unsafe' : x > 30 ? 'caution' : 'ok';
      return out(round(lift, 2), 'Skin lift in the cup', 'mm', `At ${x} kPa the skin rises about ${round(lift, 2)} mm and the erythema (redness) index is ${round(erythema, 0)}. Redness rises faster than lift, so more pressure quickly becomes excessive.`, {
        status,
        statusText: status === 'ok' ? 'Gentle to moderate suction' : status === 'caution' ? 'Strong — keep the cup moving and check the skin' : 'Too strong — risk of bruising or broken capillaries',
        details: [{ label: 'Erythema index', value: round(erythema, 0), unit: '/100' }],
      });
    }
    case 'aroma': {
      const percent = (x * 0.05) / 10 * 100;
      const status = percent > 3 ? 'unsafe' : percent > 2 ? 'caution' : 'ok';
      const site = percent <= 1 ? 'face and body' : percent <= 3 ? 'body only' : 'too strong for massage';
      return out(round(percent, 2), 'Dilution of essential oil', '%', `${x} drops × 0.05 mL ÷ 10 mL × 100 = ${round(percent, 2)} %. As a typical guide a face blend is ≤ 1 % and a body blend ≤ 3 %. This blend is suitable for: ${site}.`, {
        status,
        statusText: status === 'ok' ? `Suitable for ${site}` : status === 'caution' ? 'Strong — body use only, check for sensitivity' : 'Too strong — dilute further',
        details: [{ label: 'Suitable for', value: site, unit: '' }],
      });
    }
    case 'stone': {
      const time = stoneWorkingTime(x);
      const status = x > 50 ? 'unsafe' : x > 48 ? 'caution' : 'ok';
      return out(round(time, 1), 'Working time above 40 °C', 'min', `A stone starting at ${x} °C cools to 40 °C in about ${round(time, 1)} min (time constant 12 min, room 22 °C). Hotter stones last longer but are riskier: test the temperature on your own wrist.`, {
        status,
        statusText: status === 'ok' ? 'Comfortable starting temperature' : status === 'caution' ? 'Hot — use a towel layer and check often' : 'Too hot — test carefully before use',
        details: [{ label: 'Temperature after 5 min', value: round(stoneTemperature(x, 5), 1), unit: '°C' }],
      });
    }
    default: throw new Error(`Unknown practical model: ${scene}`);
  }
}

// Mean and range of readings at each tested setting.
export function summarise(rows) {
  const groups = new Map();
  for (const row of rows) { const list = groups.get(row.parameter) || []; list.push(row.value); groups.set(row.parameter, list); }
  return [...groups].sort((a, b) => a[0] - b[0]).map(([parameter, values]) => ({ parameter, count: values.length, mean: values.reduce((a, b) => a + b, 0) / values.length, range: Math.max(...values) - Math.min(...values) }));
}
