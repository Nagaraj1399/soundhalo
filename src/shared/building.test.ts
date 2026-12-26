import test from 'node:test';
import assert from 'node:assert/strict';
import { ROOMS, ZONES, findRoute, routeSteps, spokenRoute, type Zone } from './building';

test('the nearest clear stairs are chosen', () => {
  const r = findRoute('201', ['C5']);
  assert.ok(r.kind === 'go' && r.exit === 'A');
});
test('smoke at the near stairs sends the guest the other way, with their own left and right', () => {
  assert.deepEqual(findRoute('203', ['A']).steps, ['Turn left from your door', 'Pass 3 doors', 'Stairs B straight ahead']);
  assert.deepEqual(findRoute('209', ['A']).steps, ['Turn right from your door', 'Pass 3 doors', 'Stairs B straight ahead']);
  assert.deepEqual(findRoute('206', ['A']).steps, ['Turn left from your door', 'Stairs B straight ahead']);
});
test('with no way through the guest is told to stay', () => {
  assert.equal(findRoute('203', ['A', 'C5']).kind, 'stay');
  assert.equal(findRoute('203', ['C3']).kind, 'stay');
});
test('for every room and every mix of smoke, a route never crosses smoke', () => {
  for (let m = 0; m < 1 << ZONES.length; m++) {
    const smoke = ZONES.filter((_, i) => m & (1 << i)) as Zone[];
    for (const room of ROOMS) {
      const r = findRoute(room, smoke);
      if (r.kind === 'go') assert.ok(!r.path.some((z) => smoke.includes(z)), `${room} ${smoke}`);
    }
  }
});
test('a changed route says so first', () => assert.match(spokenRoute(findRoute('203', ['A']), true), /^Stop\. The way has changed\./));
test('Hindi steps carry the same side, doors and stairs', () => {
  assert.deepEqual(routeSteps(findRoute('203', ['A']), 'hi'), ['दरवाज़े से निकलकर बाएँ मुड़ें', '3 दरवाज़े पार करें', 'सामने सीढ़ी B है']);
  assert.match(spokenRoute(findRoute('209', ['A']), true, 'hi'), /^रुकिए।.*दाएँ/);
  assert.doesNotMatch(spokenRoute(findRoute('203', ['C3']), false), /Leave now/);
});
