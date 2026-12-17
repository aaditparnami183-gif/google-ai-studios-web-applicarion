import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatErrorMessage,
  isAuthOrConfigError,
  isFallbackEligibleError,
  isRateLimitError,
} from './serverGemini.ts';

test('isFallbackEligibleError handles timeouts, rate limits, and 5xx errors', () => {
  const timeoutErr = Object.assign(
    new Error('Request timed out: TimeoutError: The operation was aborted due to timeout'),
    { name: 'APIConnectionTimeoutError' }
  );
  assert.equal(isFallbackEligibleError(timeoutErr), true);

  const rateErr = Object.assign(new Error('429 RESOURCE_EXHAUSTED'), { status: 429 });
  assert.equal(isRateLimitError(rateErr), true);
  assert.equal(isFallbackEligibleError(rateErr), true);

  const serverErr = Object.assign(new Error('Upstream unavailable'), { status: 503 });
  assert.equal(isFallbackEligibleError(serverErr), true);
});

test('isFallbackEligibleError does NOT mask auth/API key/400 config errors', () => {
  const permErr = Object.assign(new Error('PERMISSION_DENIED'), { status: 403 });
  assert.equal(isAuthOrConfigError(permErr), true);
  assert.equal(isFallbackEligibleError(permErr), false);

  const badArgErr = Object.assign(new Error('INVALID_ARGUMENT'), { status: 400 });
  assert.equal(isAuthOrConfigError(badArgErr), true);
  assert.equal(isFallbackEligibleError(badArgErr), false);
});

test('formatErrorMessage returns clean strings without dumping raw object properties', () => {
  assert.equal(formatErrorMessage(new Error('Timed out')), 'Timed out');
  assert.equal(formatErrorMessage('plain error'), 'plain error');
  assert.equal(formatErrorMessage(undefined), 'Unknown Gemini API error');
});
