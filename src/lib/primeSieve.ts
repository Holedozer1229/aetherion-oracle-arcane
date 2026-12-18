export function sievePrimes(limit: number): number[] {
  if (!Number.isSafeInteger(limit) || limit < 0) {
    throw new RangeError("The sieve limit must be a non-negative safe integer");
  }

  if (limit < 2) return [];

  const alive = new Uint8Array(limit + 1);
  alive.fill(1, 2);

  for (let prime = 2; prime * prime <= limit; prime++) {
    if (alive[prime] === 0) continue;

    for (let composite = prime * prime; composite <= limit; composite += prime) {
      alive[composite] = 0;
    }
  }

  const primes: number[] = [];
  for (let candidate = 2; candidate <= limit; candidate++) {
    if (alive[candidate] === 1) primes.push(candidate);
  }

  return primes;
}