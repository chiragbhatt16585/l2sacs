import { acsSummary, alerts, cpes, olts } from '../src/data/mock';

test('mock catalog covers the ACS console', () => {
  expect(cpes.length).toBeGreaterThan(3);
  expect(olts.length).toBeGreaterThan(1);
  expect(alerts.some(item => item.open)).toBe(true);
  expect(acsSummary.online).toBeGreaterThan(0);
});
