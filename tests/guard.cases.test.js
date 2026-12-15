// Parametrized case tables (75 tests). Each row is its own named test:
// per-purchase sweep (8), daily sweep (8), category matrix (10),
// recurring matrix (6), malformed profiles (10), malformed amounts (8),
// malformed spent-today (5), exact reason sets (5), hashId vectors (6),
// sealed limits never echoed (4), adapter mirror cases (5).
import test from 'node:test';
import assert from 'node:assert';
import {evaluate, hashId} from '../src/guard.js';
import {check} from '../src/t3-adapter.js';

delete process.env.T3N_API_KEY;
const p = {maxPerPurchase: 50, dailyLimit: 120,
  blockedCategories: ['gambling'], allowedCategories: [],
  allowRecurring: false};

// Per-purchase sweep against a 50 cap (daily cap 120 not binding
// except for the 1000 row, which must carry both limit reasons).
for (const [amount, approved] of [
  [0.01, true], [1, true], [25, true], [49.99, true], [50, true],
  [50.01, false], [100, false], [1000, false],
]) {
  test(`per-purchase sweep: amount ${amount} approved=${approved}`, () => {
    const r = evaluate(p, {amount, category: 'books'});
    assert.equal(r.approved, approved);
    assert.equal(r.reasons.includes('over per-purchase limit'), !approved);
    if (amount === 1000) assert.ok(r.reasons.includes('over daily limit'));
  });
}

// Daily sweep: amount 20 against spent-today values, plus an exact-fit
// and one-cent-over pair at a different amount.
for (const [amount, spent, approved] of [
  [20, 0, true], [20, 80, true], [20, 99.99, true], [20, 100, true],
  [20, 100.01, false], [20, 120, false],
  [10, 110, true], [10.01, 110, false],
]) {
  test(`daily sweep: amount ${amount} after spending ${spent} approved=${approved}`, () => {
    const r = evaluate(p, {amount, category: 'books'}, spent);
    assert.equal(r.approved, approved);
    assert.equal(r.reasons.includes('over daily limit'), !approved);
  });
}

// Category matrix: blocklist, allowlist, case sensitivity, and
// missing or empty categories.
const allowBooks = {...p, allowedCategories: ['books']};
for (const [name, profile, category, reasons] of [
  ['unlisted category passes blocklist', p, 'books', []],
  ['blocked category is refused', p, 'gambling', ['category blocked']],
  ['blocklist match is case-sensitive', p, 'Gambling', []],
  ['blocklist does not match substrings', p, 'gamblingx', []],
  ['missing category passes blocklist', p, undefined, []],
  ['empty category passes blocklist', p, '', []],
  ['allowlisted category passes', allowBooks, 'books', []],
  ['unlisted category refused by allowlist', allowBooks, 'games',
    ['category not allowed']],
  ['missing category refused by allowlist', allowBooks, undefined,
    ['category not allowed']],
  ['null category refused by allowlist', allowBooks, null,
    ['category not allowed']],
]) {
  test(`category matrix: ${name}`, () => {
    const r = evaluate(profile, {amount: 5, category});
    assert.deepEqual(r.reasons, reasons);
    assert.equal(r.approved, reasons.length === 0);
  });
}

// Recurring matrix, including truthy and falsy non-boolean values.
for (const [name, recurring, allowRecurring, approved] of [
  ['recurring refused when not allowed', true, false, false],
  ['recurring allowed when profile permits', true, true, true],
  ['one-off purchase unaffected', false, false, true],
  ['absent recurring flag is one-off', undefined, false, true],
  ['truthy recurring value counts as recurring', 1, false, false],
  ['zero recurring value counts as one-off', 0, false, true],
]) {
  test(`recurring matrix: ${name}`, () => {
    const r = evaluate({...p, allowRecurring},
      {amount: 5, category: 'books', recurring});
    assert.equal(r.approved, approved);
    assert.equal(r.reasons.includes('recurring not allowed'), !approved);
  });
}

// Malformed profiles must fail closed with a plain reason.
for (const [name, profile, reason] of [
  ['null profile', null, 'no profile sealed'],
  ['undefined profile', undefined, 'no profile sealed'],
  ['string profile', 'sealed', 'no profile sealed'],
  ['array profile', [], 'no profile sealed'],
  ['empty object profile', {}, 'profile limits not sealed'],
  ['missing per-purchase limit', {dailyLimit: 120},
    'profile limits not sealed'],
  ['missing daily limit', {maxPerPurchase: 50},
    'profile limits not sealed'],
  ['zero per-purchase limit', {...p, maxPerPurchase: 0},
    'profile limits not sealed'],
  ['negative daily limit', {...p, dailyLimit: -1},
    'profile limits not sealed'],
  ['string per-purchase limit', {...p, maxPerPurchase: '50'},
    'profile limits not sealed'],
]) {
  test(`malformed profile: ${name}`, () => {
    const r = evaluate(profile, {amount: 1, category: 'books'});
    assert.equal(r.approved, false);
    assert.deepEqual(r.reasons, [reason]);
  });
}

// Malformed amounts are refused before any limit comparison.
for (const [name, amount] of [
  ['zero', 0], ['negative', -1], ['NaN', NaN], ['Infinity', Infinity],
  ['numeric string', '20'], ['null', null], ['boolean', true],
  ['object', {}],
]) {
  test(`malformed amount: ${name}`, () => {
    const r = evaluate(p, {amount, category: 'books'});
    assert.equal(r.approved, false);
    assert.deepEqual(r.reasons, ['amount must be positive']);
  });
}

// Malformed spent-today values block rather than being ignored.
for (const [name, spent] of [
  ['negative', -1], ['NaN', NaN], ['Infinity', Infinity],
  ['numeric string', '10'], ['null', null],
]) {
  test(`malformed spent-today: ${name}`, () => {
    const r = evaluate(p, {amount: 5, category: 'books'}, spent);
    assert.equal(r.approved, false);
    assert.deepEqual(r.reasons,
      ['spent today must be a non-negative amount']);
  });
}

// Every applicable reason, in rule order, with nothing extra.
for (const [name, profile, req, spent, reasons] of [
  ['all four purchase rules at once', p,
    {amount: 200, category: 'gambling', recurring: true}, 50,
    ['over per-purchase limit', 'over daily limit', 'category blocked',
      'recurring not allowed']],
  ['limits plus allowlist', allowBooks, {amount: 200, category: 'games'}, 0,
    ['over per-purchase limit', 'over daily limit', 'category not allowed']],
  ['invalid amount skips limit reasons', p,
    {amount: 0, category: 'gambling', recurring: true}, 0,
    ['amount must be positive', 'category blocked', 'recurring not allowed']],
  ['invalid spent plus blocked category', p,
    {amount: 10, category: 'gambling'}, -5,
    ['spent today must be a non-negative amount', 'category blocked']],
  ['both limits without category issue', p,
    {amount: 60, category: 'books'}, 100,
    ['over per-purchase limit', 'over daily limit']],
]) {
  test(`exact reasons: ${name}`, () => {
    const r = evaluate(profile, req, spent);
    assert.equal(r.approved, false);
    assert.deepEqual(r.reasons, reasons);
  });
}

// hashId known vectors pin the pseudonym format used in stats.
for (const [id, expected] of [
  ['', '00000000'], ['a', '00000061'], ['ab', '00000c21'],
  ['abc', '00017862'], ['user-1', 'ce2b2aaf'],
  ['did:example:one', '33418ddb'],
]) {
  test(`hashId vector: ${JSON.stringify(id)} -> ${expected}`, () => {
    assert.equal(hashId(id), expected);
  });
}

// Distinctive sealed limits must never appear in a decision, whatever
// rule fired.
for (const [maxPerPurchase, dailyLimit] of [
  [37, 91], [13, 29], [61, 77], [123, 456],
]) {
  test(`sealed limits ${maxPerPurchase}/${dailyLimit} never echoed`, () => {
    const profile = {maxPerPurchase, dailyLimit,
      blockedCategories: ['gambling'], allowRecurring: false};
    const r = evaluate(profile,
      {amount: 9999, category: 'gambling', recurring: true}, 9999);
    assert.equal(r.approved, false);
    const text = JSON.stringify(r);
    assert.ok(!text.includes(String(maxPerPurchase)), text);
    assert.ok(!text.includes(String(dailyLimit)), text);
  });
}

// The local-mirror adapter labels its mode and passes each rule through.
for (const [name, profile, req, spent, approved, reasons] of [
  ['approves within limits', p, {amount: 20, category: 'books'}, 0,
    true, []],
  ['per-purchase block', p, {amount: 80, category: 'books'}, 0,
    false, ['over per-purchase limit']],
  ['daily block', p, {amount: 20, category: 'books'}, 110,
    false, ['over daily limit']],
  ['category block', p, {amount: 5, category: 'gambling'}, 0,
    false, ['category blocked']],
  ['malformed profile fails closed', null, {amount: 5}, 0,
    false, ['no profile sealed']],
]) {
  test(`adapter mirror: ${name}`, async () => {
    const r = await check(profile, req, spent);
    assert.equal(r.mode, 'local-mirror');
    assert.equal(r.approved, approved);
    assert.deepEqual(r.reasons, reasons);
  });
}
