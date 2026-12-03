const TRANSIENT_ERROR_PATTERN = /timeout|timed out|network|fetch failed|connection reset|connection refused|temporarily unavailable|temporary failure|rate.?limit|overloaded|capacity|try again|service unavailable|gateway timeout|bad gateway|internal server error|\\b429\\b|\\b5\\d{2}\\b/i;

export function isRetryableTaskError(error) {
  const status = Number(error?.status ?? error?.statusCode);
  if ([408, 425, 429].includes(status) || (status >= 500 && status <= 599)) return true;
  const message = typeof error === "string" ? error : String(error?.message || error || "");
  return TRANSIENT_ERROR_PATTERN.test(message);
}

export function shouldRetryTask(error, attemptsUsed, maxAttempts = 3) {
  return Number.isInteger(attemptsUsed) && attemptsUsed >= 1 &&
    attemptsUsed < maxAttempts && isRetryableTaskError(error);
}
