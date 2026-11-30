'use strict';
const test = require('node:test');
const assert = require('node:assert');
const S = require('../public/js/schemes.js');
const ids = (p) => S.match(p, 'en').map((r) => r.id);

test('Telangana small farmer gets Rythu Bharosa with the right amount, PM-KISAN and pension', () => {
  const r = S.match({ state: 'TG', age: 38, gender: 'm', occupation: 'farmer', land: 2, income: 96000, area: 'rural' }, 'en');
  const list = r.map((x) => x.id);
  assert.ok(list.includes('rythu-bharosa'));
  assert.ok(list.includes('pm-kisan'));
  assert.ok(list.includes('pm-kmy'));
  assert.match(r.find((x) => x.id === 'rythu-bharosa').benefit, /₹24,000/);
  assert.strictEqual(list[0], 'rythu-bharosa');
});

test('government employee does not get PM-KISAN', () => {
  assert.ok(!ids({ state: 'TG', age: 45, occupation: 'govt', land: 3, income: 600000, area: 'rural' }).includes('pm-kisan'));
});

test('Telangana widow aged 62 on low income gets Cheyutha, not the central-only widow pension', () => {
  const list = ids({ state: 'TG', age: 62, gender: 'f', occupation: 'homemaker', income: 0, area: 'rural', widow: true });
  assert.ok(list.includes('cheyutha'));
  assert.ok(!list.includes('nsap-widow'));
});

test('outside Telangana the NSAP pensions apply instead', () => {
  const list = ids({ state: 'BR', age: 66, gender: 'f', occupation: 'none', income: 30000, area: 'rural', widow: true });
  assert.ok(list.includes('nsap-old-age'));
  assert.ok(list.includes('nsap-widow'));
  assert.ok(!list.includes('cheyutha'));
});

test('everyone 70+ is covered by Ayushman Vay Vandana regardless of income', () => {
  const r = S.match({ state: 'TG', age: 72, gender: 'm', occupation: 'none', income: 900000, area: 'urban' }, 'en');
  const j = r.find((x) => x.id === 'pmjay');
  assert.ok(j && j.sure);
});

test('pregnant woman gets PMMVY; students in SC/ST/BC get the scholarship', () => {
  assert.ok(ids({ state: 'TG', age: 24, gender: 'f', occupation: 'labour', income: 120000, area: 'rural', pregnant: true }).includes('pmmvy'));
  const s = S.match({ state: 'TG', age: 19, gender: 'f', occupation: 'student', income: 120000, area: 'urban', category: 'SC' }, 'te');
  const pm = s.find((x) => x.id === 'post-matric');
  assert.ok(pm);
  assert.match(pm.where, /ఈపాస్/);
});

test('results are localised', () => {
  const r = S.match({ state: 'TG', age: 38, occupation: 'farmer', land: 3, income: 50000, area: 'rural' }, 'hi');
  assert.strictEqual(r[0].name, 'रायतु भरोसा');
});
