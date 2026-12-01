// A small seeded random number generator: the same seed gives the same
// garden, which is what makes the screenshot scenes repeatable and the
// daily weather fair. A 32-bit hash of the seed feeds a xorshift stream.

export function createRandom(seed) {
  let a = (seed ^ 0x9e3779b9) >>> 0;
  if (a === 0) a = 0x2545f491;
  return function random() {
    a ^= a << 13;
    a ^= a >>> 17;
    a ^= a << 5;
    a >>>= 0;
    return a / 4294967296;
  };
}

/** Pick one element of `items` using `random`. */
export function pick(random, items) {
  return items[Math.floor(random() * items.length)];
}

/** An integer in [min, max] using `random`. */
export function intBetween(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}
