import {test} from 'node:test';
import assert from 'node:assert/strict';
import {watchGoogleButton} from '../lib/google-button.ts';

function setup(t) {
  let now = 100;
  t.mock.method(Date, 'now', () => now);
  const browser = new EventTarget();
  browser.document = new EventTarget();
  let expire;
  browser.setTimeout = (fn, delay) => {
    assert.equal(delay, 300000);
    expire = fn;
    return 1;
  };
  browser.clearTimeout = () => { expire = undefined; };
  const events = [];
  const stop = watchGoogleButton(browser, now, () => events.push('idle'), () => events.push('resume'));
  return {
    events, stop,
    focus() { browser.dispatchEvent(new Event('focus')); },
    visibility(hidden) {
      browser.document.hidden = hidden;
      browser.document.dispatchEvent(new Event('visibilitychange'));
    },
    advance() { now += 300001; },
    runTimer() { expire?.(); }
  };
}

test('idle Google button pauses without polling and refreshes only once on return', t => {
  const tab = setup(t);
  tab.focus();
  tab.advance();
  tab.runTimer();
  tab.visibility(true);
  tab.focus();
  assert.deepEqual(tab.events, ['idle']);
  tab.visibility(false);
  tab.focus();
  assert.deepEqual(tab.events, ['idle', 'resume']);
});

test('a suspended tab discards an expired button even before timers run', t => {
  const tab = setup(t);
  tab.advance();
  tab.focus();
  tab.runTimer();
  assert.deepEqual(tab.events, ['resume']);
});

test('submitted requests and unmounted buttons cannot be restarted by focus', t => {
  const tab = setup(t);
  tab.stop();
  tab.advance();
  tab.runTimer();
  tab.focus();
  tab.visibility(false);
  assert.deepEqual(tab.events, []);
});
