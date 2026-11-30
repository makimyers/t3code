/** Replies shorter than this give a noisy speed reading, so they are skipped. */
const TOKEN_SPEED_MIN_OUTPUT_TOKENS = 8;
const TOKEN_SPEED_MIN_DURATION_MS = 250;

export interface TokenGenerationSpan {
  readonly startMs: number;
  readonly endMs: number;
}

/**
 * Decode speed for a single streamed model reply where the first delta already carried a token.
 * Rounded to one decimal place (tok/s), or `undefined` when the sample is too short.
 */
export function computeMessageOutputTokensPerSecond(
  outputTokens: number | null | undefined,
  elapsedMs: number,
): number | undefined {
  if (
    outputTokens == null ||
    !Number.isFinite(outputTokens) ||
    !Number.isFinite(elapsedMs) ||
    outputTokens < TOKEN_SPEED_MIN_OUTPUT_TOKENS ||
    elapsedMs < TOKEN_SPEED_MIN_DURATION_MS
  ) {
    return undefined;
  }
  const speed = Math.round(((outputTokens - 1) / elapsedMs) * 10_000) / 10;
  return Number.isFinite(speed) && speed > 0 ? speed : undefined;
}

/**
 * Total non-overlapping duration across active generation spans, in milliseconds.
 */
export function mergeDurationSpansMs(spans: Iterable<TokenGenerationSpan>): number {
  const valid: Array<TokenGenerationSpan> = [];
  for (const span of spans) {
    if (Number.isFinite(span.startMs) && Number.isFinite(span.endMs) && span.endMs > span.startMs) {
      valid.push(span);
    }
  }
  if (valid.length === 0) return 0;
  valid.sort((left, right) => left.startMs - right.startMs || left.endMs - right.endMs);
  let totalMs = 0;
  let currentStart = valid[0]!.startMs;
  let currentEnd = valid[0]!.endMs;
  for (let index = 1; index < valid.length; index += 1) {
    const next = valid[index]!;
    if (next.startMs <= currentEnd) {
      if (next.endMs > currentEnd) currentEnd = next.endMs;
    } else {
      totalMs += currentEnd - currentStart;
      currentStart = next.startMs;
      currentEnd = next.endMs;
    }
  }
  return totalMs + (currentEnd - currentStart);
}

/**
 * Turn-level decode speed from total output tokens across active generation spans
 * (reasoning and assistant message windows), excluding prompt reading and tool waits.
 */
export function computeTurnOutputTokensPerSecond(
  outputTokens: number | null | undefined,
  spans: Iterable<TokenGenerationSpan>,
): number | undefined {
  if (
    outputTokens == null ||
    !Number.isFinite(outputTokens) ||
    outputTokens < TOKEN_SPEED_MIN_OUTPUT_TOKENS
  ) {
    return undefined;
  }
  const elapsedMs = mergeDurationSpansMs(spans);
  if (elapsedMs < TOKEN_SPEED_MIN_DURATION_MS) return undefined;
  const speed = Math.round((outputTokens / elapsedMs) * 10_000) / 10;
  return Number.isFinite(speed) && speed > 0 ? speed : undefined;
}
