export type RandomState = number;

export function createRandomState(seed: number): RandomState {
  if (!Number.isFinite(seed)) throw new Error("seed must be a finite number");
  return seed >>> 0;
}

export function nextRandom(state: RandomState): { value: number; state: RandomState } {
  const nextState = (state + 0x6d2b79f5) >>> 0;
  let value = nextState;
  value = Math.imul(value ^ (value >>> 15), value | 1);
  value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
  return {
    value: ((value ^ (value >>> 14)) >>> 0) / 4294967296,
    state: nextState,
  };
}

export function shuffleWithState<T>(items: readonly T[], state: RandomState): { items: T[]; state: RandomState } {
  const shuffled = [...items];
  let nextState = state;
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const random = nextRandom(nextState);
    nextState = random.state;
    const swapIndex = Math.floor(random.value * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return { items: shuffled, state: nextState };
}
