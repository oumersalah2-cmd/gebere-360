import { test } from 'node:test';
import assert from 'node:assert/strict';
import { watchResetLink } from '../lib/reset-link.ts';

function tab(hash) {
  const browser = new EventTarget();
  browser.setTimeout = setTimeout;
  browser.clearTimeout = clearTimeout;
  browser.location = {hash, pathname:'/auth/reset'};
  browser.history = {
    state:{next:true},
    replaceState(state, title, path) {
      assert.equal(state, this.state);
      assert.equal(path, '/auth/reset');
      browser.location.hash = '';
    },
  };
  return browser;
}

test('a remount during sign-in restores the full reset link exactly once and hides it before use', async () => {
  const token = '1a'.repeat(32);
  const browser = tab('#' + token);
  const seen = [];
  const callback = value => {
    assert.equal(browser.location.hash, '');
    seen.push(value);
  };
  watchResetLink(browser, callback)();
  const stop = watchResetLink(browser, callback);
  await new Promise(resolve => setTimeout(resolve, 5));
  stop();
  assert.deepEqual(seen, [token]);
});

test('an already open recovery page receives a new link, rejects incomplete links and stops on exit', async () => {
  const browser = tab('');
  const seen = [];
  const stop = watchResetLink(browser, value => seen.push(value));
  await new Promise(resolve => setTimeout(resolve, 5));
  for (const hash of ['#abc', '#' + 'x'.repeat(64), '#' + 'c'.repeat(64)]) {
    browser.location.hash = hash;
    browser.dispatchEvent(new Event('hashchange'));
    assert.equal(browser.location.hash, '');
  }
  stop();
  browser.dispatchEvent(new Event('hashchange'));
  assert.deepEqual(seen, [null, '', '', 'c'.repeat(64)]);
});
