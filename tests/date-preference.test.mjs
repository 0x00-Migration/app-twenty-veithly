import assert from 'node:assert/strict';
import { test } from 'node:test';
import { currentDateFormat, explicitYearFirst } from '../scripts/qa/date-preference.mjs';

test('date preference QA accepts the actual locale default but requires an explicit saved year-first option', () => {
  for (const label of ['Dec 8, 2026', '8 Dec 2026', '2026 Dec 8']) {
    assert.match(label, currentDateFormat);
    assert.match('System settings - ' + label, currentDateFormat);
  }
  assert.match('2026 Dec 8', explicitYearFirst);
  assert.doesNotMatch('System settings - 2026 Dec 8', explicitYearFirst);
  for (const label of ['System Settings - 00:06', 'System settings - (GMT+08:00) China Standard Time - Shanghai', 'Employees', '2026']) {
    assert.doesNotMatch(label, currentDateFormat);
    assert.doesNotMatch(label, explicitYearFirst);
  }
});
