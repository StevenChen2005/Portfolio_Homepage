// Evaluate one coordinate of a cubic Bézier between 0 and 1.
function motionCoordinate(t, first, second) {
  const inverse = 1 - t;
  return 3 * inverse * t * (inverse * first + t * second) + t ** 3;
}

// Integral of a broad sine velocity plus a narrower sin⁵ peak. Both
// components reverse smoothly without a constant-speed section or hold.
function slowTurn(time, turn, ease) {
  const d = Math.min(time, 1 - time);
  const x = Math.sin(Math.PI * d / 2) ** 2;
  // Quicker turns broaden the sine term, keeping its peak in the middle.
  const broad = x + 0.22 * (1 - turn) * x * (1 - x) * (1 - 2*x);
  const peak = x**3 * (10 - 15*x + 6*x*x);
  // Even at maximum slowdown, retain a broad sine component so the
  // letterforms keep changing visibly as they approach each reversal.
  const weight = ease * (0.36 + 0.445 * turn);
  const distance = broad + weight * (peak - broad);
  return time <= 0.5 ? distance : 1 - distance;
}

// Reserve some travel for the turn instead of compressing almost all of
// it into the middle. Integrating the rounded velocity ramp gives an
// instantaneous reversal with continuous acceleration and no dwell.
function turnaroundProgress(time,base,profile,turn,ease) {
  if(profile==='original') return base;
  const d=Math.min(time,1-time);
  const radius=.004+.022*turn;
  const u=d/radius;
  const arc=d<radius ? radius*u*u*(.75-.125*u*u) : d-.375*radius;
  const distance=arc/(1-.75*radius);
  const glide=time<=.5 ? distance : 1-distance;
  const share=profile==='soft' ? .29 : profile==='flow' ? .58 : .88;
  const weight=share*(1-.28*ease)*(1-.26*turn);
  return base+weight*(glide-base);
}

// Mirror the outward trip so the same outlines appear in reverse on the return.
function rebound(phase, curve = [0.3, 0.3, 0.7, 0.7], turn = 0.35, ease = 0, sine = false) {
  const half = 2 * Math.min(phase, 1 - phase);
  const d = Math.min(half, 1 - half);
  if (d === 0) return half;

  // The cubic taper rejoins the unwarped middle with matching speed and acceleration.
  const taper = Math.max(0, 1 - d / 0.25) ** 3;
  const distance = sine ? d : d * (1 - 0.97 * Math.max(0, Math.min(1, ease)) * taper);

  // Integrated cubic velocity ramp. Acceleration vanishes where the
  // rounded reversal meets constant-speed travel.
  const radius = 0.006;
  const u = distance / radius;
  const ramp = distance < radius
    ? radius * u * u * (0.75 - 0.125 * u * u)
    : distance - 0.375 * radius;
  // Custom curves retain a small quick component. Sine can reach a pure half cosine.
  const quick = ramp / (1 - 0.75 * radius);
  const soft = Math.sin(Math.PI * distance / 2) ** 2;
  const blend = (sine ? 1 : 0.88) * Math.max(0, Math.min(1, turn));
  const fraction = quick + blend * (soft - quick);
  const time = half <= 0.5 ? fraction : 1 - fraction;
  if (sine) {
    // Integrate sin, sin³ and sin⁵ speed profiles. All peak at mid-travel.
    const cubic = time*time*(3-2*time);
    const quintic = time**3*(10-15*time+6*time*time);
    return ease <= 0.5
      ? time + 2*ease*(cubic-time)
      : cubic + (2*ease-1)*(quintic-cubic);
  }
  return bezierProgress(time,curve);
}

function bezierProgress(time,curve) {
  if(time===0 || time===1) return time;
  const [x1, y1, x2, y2] = curve;
  if (x1 === y1 && x2 === y2) return time;

  // Solve x(t) first, then sample y(t) at the same parameter.
  let low = 0;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (motionCoordinate(mid, x1, x2) < time) low = mid;
    else high = mid;
  }
  return motionCoordinate((low + high) / 2, y1, y2);
}

// Shape-preserving cubic Hermite interpolation. Each knot maps a visible
// time to a source time on the Sine profile, so both sliders stay live.
function sineTimeMap(points) {
  if (points.every(point => point.x === point.y)) return time => time;
  const knots = [{x:0,y:0}, ...points, {x:1,y:1}];
  const widths = points.concat(knots.at(-1)).map((point,i) => point.x - knots[i].x);
  const slopes = widths.map((width,i) => (knots[i+1].y - knots[i].y) / width);
  const tangents = knots.map((point,i) => {
    if (i === 0) return slopes[0];
    if (i === slopes.length) return slopes[i-1];
    if (!slopes[i-1] || !slopes[i]) return 0;
    const left = 2 * widths[i] + widths[i-1];
    const right = widths[i] + 2 * widths[i-1];
    return (left + right) / (left / slopes[i-1] + right / slopes[i]);
  });
  return time => {
    if (time <= 0 || time >= 1) return time;
    const i = knots.findIndex(point => point.x >= time) - 1;
    const t = (time - knots[i].x) / widths[i];
    const delta = knots[i+1].y - knots[i].y;
    return knots[i].y + delta*t*t*(3 - 2*t)
      + widths[i]*t*(1-t)*((1-t)*tangents[i] - t*tangents[i+1]);
  };
}
