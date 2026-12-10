// Pure offline pilot. All dimensions in cm; equal-depth area math matches
// backform-rechner/rechner.js and the existing Backstudio volume model.
export const BACKSTUDIO_URL = 'https://toolya.app/tools/baking/';
export const LIMITS = Object.freeze({ minDimension: 1, maxDimension: 100, maxAmount: 1000000, maxAmounts: 50 });
function record(x, allowed) {
  if (!x || typeof x !== 'object' || Array.isArray(x) ||
      ![Object.prototype, null].includes(Object.getPrototypeOf(x)) ||
      Object.keys(x).some(k => !allowed.includes(k))) throw new TypeError('Invalid input fields');
}
function number(x, min, max) {
  if (typeof x !== 'number' || !Number.isFinite(x) || x < min || x > max) throw new RangeError('Number outside supported range');
  return x;
}
function dimensions(x) {
  record(x, ['shape','diameter','length','width','depth']);
  const size = v => number(v, LIMITS.minDimension, LIMITS.maxDimension);
  const depth = Object.hasOwn(x,'depth') ? size(x.depth) : undefined;
  if (x.shape === 'round') {
    if (Object.hasOwn(x,'length') || Object.hasOwn(x,'width')) throw new TypeError('Round pan requires diameter only');
    return { area: Math.PI * (size(x.diameter) / 2) ** 2, depth };
  }
  if (x.shape === 'rect') {
    if (Object.hasOwn(x,'diameter')) throw new TypeError('Rectangle requires length and width only');
    return { area: size(x.length) * size(x.width), depth };
  }
  throw new TypeError('Unsupported pan shape');
}
export function scaleRecipe(input) {
  record(input, ['source','target','amounts']);
  const source = dimensions(input.source), target = dimensions(input.target);
  if ((source.depth === undefined) !== (target.depth === undefined)) throw new TypeError('Provide both batter depths or neither');
  const equalDepthAssumed = source.depth === undefined;
  const factor = (target.area / source.area) * (equalDepthAssumed ? 1 : target.depth / source.depth);
  const amounts = Object.hasOwn(input,'amounts') ? input.amounts : [];
  if (!Array.isArray(amounts) || amounts.length > LIMITS.maxAmounts) throw new RangeError('Too many amounts');
  const scaledAmounts = Array.from(amounts, x => number(x, 0, LIMITS.maxAmount) * factor);
  return { factor, percentage: factor * 100, scaledAmounts, equalDepthAssumed, toolUrl: BACKSTUDIO_URL };
}
