'use strict';
const test = require('node:test');
const assert = require('node:assert');
const { Conversation, nextSlot, cleanText } = require('../public/js/dialog.js');

const fixed = { now: () => new Date('2026-11-30T10:00:00'), random: () => 0 };
const say = (c, text, confidence) => c.hear({ text, confidence: confidence === undefined ? 0.9 : confidence });

test('one question at a time, skipping what was already said', () => {
  const c = new Conversation('en', fixed);
  c.start();
  const t = say(c, 'I am a 45 year old farmer from Telangana with 2 acres, we earn 8000 a month');
  assert.strictEqual(t.slot, 'gender'); // age, land, income, state, occupation were all understood
  assert.match(t.say, /Are you a man or a woman\?$/);
});

test('low recogniser confidence triggers a read-back; high confidence does not', () => {
  const c = new Conversation('te', fixed);
  c.start();
  say(c, 'మొదలుపెట్టు');
  say(c, 'తెలంగాణ');
  const low = say(c, 'అరవై రెండు', 0.4);
  assert.strictEqual(low.phase, 'confirm');
  assert.match(low.say, /62/);
  const yes = say(c, 'అవును');
  assert.strictEqual(yes.slot, 'gender');
});

test('"no" to a read-back re-asks only that question', () => {
  const c = new Conversation('en', fixed);
  c.start(); say(c, 'start'); say(c, 'Telangana');
  say(c, 'sixty', 0.3);
  const t = say(c, 'no');
  assert.strictEqual(t.slot, 'age');
  assert.match(t.say, /Sorry, I got that wrong/);
});

test('after two misses the number pad / tap targets are offered', () => {
  const c = new Conversation('hi', fixed);
  c.start(); say(c, 'शुरू करो'); say(c, 'तेलंगाना');
  const a = say(c, 'पता नहीं');
  assert.strictEqual(a.keypad, false);
  const b = say(c, 'हम्म');
  assert.strictEqual(b.keypad, true);
});

test('"back" undoes the last answer', () => {
  const c = new Conversation('en', fixed);
  c.start(); say(c, 'start'); say(c, 'Telangana'); say(c, '45');
  const t = say(c, 'go back');
  assert.strictEqual(t.slot, 'age');
  assert.strictEqual(t.profile.age, undefined);
});

test('full flow: results, pick by voice, apply, read-back, reference number', () => {
  const c = new Conversation('en', fixed);
  c.start();
  say(c, 'I am a 38 year old farmer in Telangana, I have 2 acres');
  say(c, 'man'); say(c, '1 lakh'); say(c, 'village'); say(c, 'no'); say(c, 'no');
  let t = c.hear({ text: 'number one' });
  assert.strictEqual(t.phase, 'apply');
  assert.strictEqual(t.chosen.id, 'rythu-bharosa');
  t = say(c, 'my name is ramesh kumar');
  assert.strictEqual(t.showValue, 'Ramesh Kumar');
  say(c, 'yes'); say(c, 'Jadcherla'); say(c, 'yes'); say(c, 'Mahabubnagar'); say(c, 'yes');
  t = say(c, 'nine eight four eight zero two two three three');
  assert.strictEqual(t.phase, 'apply'); // only 9 digits -> asked again
  t = say(c, 'nine eight four eight zero two two three three eight');
  assert.strictEqual(t.showValue, '98480 22338');
  say(c, 'yes');
  t = say(c, 'yes');
  assert.strictEqual(t.phase, 'done');
  assert.strictEqual(t.ref, 'HK-TG-261130-AAAA');
  assert.deepStrictEqual(t.events, ['apply_done']);
});

test('never asks for Aadhaar by voice', () => {
  const c = new Conversation('en', fixed);
  assert.match(c.t('ask_mobile'), /do not tell me your Aadhaar/);
});

test('helpers', () => {
  assert.strictEqual(nextSlot({}), 'state');
  assert.strictEqual(nextSlot({ state: 'TG', age: 30, gender: 'm', occupation: 'farmer' }), 'land');
  assert.strictEqual(cleanText('मेरा नाम सीता देवी है'), 'सीता देवी');
  assert.strictEqual(cleanText('నా పేరు లక్ష్మి'), 'లక్ష్మి');
});
