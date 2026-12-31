export function msToSeconds(ms: number, roundFunction = Math.trunc): number {
  return roundFunction(ms / 1000);
}

export function secondsToMs(seconds: number): number {
  return seconds * 1000;
}
