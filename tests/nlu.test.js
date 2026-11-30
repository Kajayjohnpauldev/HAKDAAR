'use strict';
const test = require('node:test');
const assert = require('node:assert');
const N = require('../public/js/nlu.js');

test('spoken numbers in three languages', () => {
  assert.strictEqual(N.parseNumber('डेढ़ लाख'), 150000);
  assert.strictEqual(N.parseNumber('2 lakh 50 thousand'), 250000);
  assert.strictEqual(N.parseNumber('నాకు ఒక లక్ష యాభై వేలు ఆదాయం'), 150000);
  assert.strictEqual(N.parseNumber('twenty five'), 25);
  assert.strictEqual(N.parseNumber('१,५०,०००'), 150000);
  assert.strictEqual(N.parseNumber('౪౫'), 45);
});

test('"45 and 2 acres" stays two numbers', () => {
  assert.strictEqual(N.parseNumber('45 and 2 acres'), 45);
});

test('monthly income is turned into yearly', () => {
  assert.deepStrictEqual(N.parseIncome('8000 per month'), { value: 96000, monthly: true, suspicious: false });
  assert.strictEqual(N.parseIncome('నెలకు 8000').value, 96000);
  assert.strictEqual(N.parseIncome('महीने के 10 हज़ार').value, 120000);
  assert.strictEqual(N.parseIncome('ఏమీ లేదు').value, 0);
  assert.strictEqual(N.parseIncome('50').suspicious, true);
});

test('yes / no, including Hindi and Telugu negation at the end', () => {
  assert.strictEqual(N.parseYesNo('haan ji'), true);
  assert.strictEqual(N.parseYesNo('ji nahi'), false);
  assert.strictEqual(N.parseYesNo('गैस नहीं है'), false);
  assert.strictEqual(N.parseYesNo('అవును'), true);
  assert.strictEqual(N.parseYesNo('లేదు'), false);
  assert.strictEqual(N.parseYesNo('yes'), true);
  assert.strictEqual(N.parseYesNo('maybe tomorrow'), null);
});

test('mobile numbers spoken digit by digit', () => {
  assert.strictEqual(N.parseDigits('nine eight four double eight zero two two three three'), '9848802233');
  assert.strictEqual(N.parseDigits('98480 22338'), '9848022338');
  assert.strictEqual(N.parseDigits('तीन'), '3');
});

test('choices with English words inside Hindi/Telugu (code-mixing)', () => {
  assert.strictEqual(N.parseChoice('నేను రైతు', N.LEX.occupation), 'farmer');
  assert.strictEqual(N.parseChoice('main daily wage labour karta hoon', N.LEX.occupation), 'labour');
  assert.strictEqual(N.parseChoice('मैं student हूँ', N.LEX.occupation), 'student');
  assert.strictEqual(N.parseChoice('Telangana', N.LEX.state), 'TG');
  assert.strictEqual(N.parseChoice('మహబూబ్‌నగర్', N.LEX.state), 'TG');
  assert.strictEqual(N.parseChoice('BC', N.LEX.category), 'OBC');
});

test('commands', () => {
  assert.strictEqual(N.matchCommand('repeat'), 'repeat');
  assert.strictEqual(N.matchCommand('मళ్ళీ'), null);
  assert.strictEqual(N.matchCommand('మళ్ళీ చెప్పు'), 'repeat');
  assert.strictEqual(N.matchCommand('पीछे'), 'back');
  assert.strictEqual(N.matchCommand('start again'), 'restart');
  assert.strictEqual(N.matchCommand('I have two acres of land in my village near the town'), null);
});

test('free-form "tell me about yourself"', () => {
  const en = N.extractProfile('I am a 45 year old farmer from Telangana, I have 2 acres and we earn about 8000 rupees a month');
  assert.deepStrictEqual(en, { age: 45, land: 2, income: 96000, occupation: 'farmer', state: 'TG' });
  const te = N.extractProfile('నా వయస్సు 62 సంవత్సరాలు, నేను విధవ, మహబూబ్‌నగర్ దగ్గర గ్రామంలో ఉంటాను');
  assert.strictEqual(te.age, 62); assert.strictEqual(te.widow, true); assert.strictEqual(te.gender, 'f'); assert.strictEqual(te.state, 'TG');
  const hi = N.extractProfile('मैं 35 साल का किसान हूँ, मेरे पास 3 एकड़ ज़मीन है, तेलंगाना में गाँव में रहता हूँ');
  assert.strictEqual(hi.gender, 'm'); assert.strictEqual(hi.land, 3); assert.strictEqual(hi.area, 'rural');
});
