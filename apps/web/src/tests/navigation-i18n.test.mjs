import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { existsSync } from 'node:fs';
import { farmNavigation } from '../lib/farm-navigation.ts';

describe('Farm navigation', () => {
  const routes = ['/dashboard', '/farms', '/soil', '/land-calculator', '/planning',
    '/gebere-vision-ai', '/crop-protection', '/crops', '/finance', '/expenses',
    '/profit-calculator', '/marketplace'];
  for (const language of ['en', 'om', 'am']) {
    it('groups every route under four farmer choices in ' + language, () => {
      const categories = farmNavigation(language);
      assert.deepEqual(categories.map(category => category.id), ['farm', 'health', 'money', 'market']);
      assert.deepEqual(categories.map(category => category.actionHref),
        ['/soil', '/gebere-vision-ai', '/profit-calculator', '/marketplace']);
      const tools = categories.flatMap(category => category.tools);
      assert.deepEqual(tools.map(item => item.href), routes);
      assert.equal(new Set(tools.map(tool => tool.href)).size, tools.length);
      for (const { name, href } of tools) {
        assert.ok(name.trim());
        assert.ok(existsSync(new URL('../app' + href + '/page.tsx', import.meta.url)), href);
      }
    });
  }

  it('supports complete English, Afaan Oromoo, and Amharic translations in i18n dictionary', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const i18nSource = fs.readFileSync(path.resolve('src/lib/i18n.ts'), 'utf8');
    assert.ok(i18nSource.includes("en: {"));
    assert.ok(i18nSource.includes("om: {"));
    assert.ok(i18nSource.includes("am: {"));
    assert.ok(i18nSource.includes("Daashboordii"));
    assert.ok(i18nSource.includes("ዳሽቦርድ"));
    assert.ok(i18nSource.includes("Baga Nagaan Deebitan"));
    assert.ok(i18nSource.includes("እንኳን በደህና ተመለሱ"));
  });
});
