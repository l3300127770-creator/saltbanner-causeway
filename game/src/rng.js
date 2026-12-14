// Deterministic seeded random source, so a battle can be replayed exactly
// and screenshot scenes always resolve the same way.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  const next = () => {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
  return {
    next,
    int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    roll100: () => 1 + Math.floor(next() * 100),
    pick: (arr) => arr[Math.floor(next() * arr.length)],
  };
}
