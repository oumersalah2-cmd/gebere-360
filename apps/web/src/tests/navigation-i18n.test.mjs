import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { existsSync } from 'node:fs';
import { farmNavigation } from '../lib/farm-navigation.ts';

describe('Farm navigation', () => {
  const routes = ['/dashboard', '/farms', '/land-calculator', '/soil', '/planning', '/crops',
    '/gebere-vision-ai', '/crop-protection', '/finance', '/expenses', '/marketplace', '/profit-calculator'];
  for (const [language, dashboard] of Object.entries({ en: 'Dashboard', om: 'Daashboordii', am: 'ዳሽቦርድ' })) {
    it('links each tool once and uses localized labels in ' + language, () => {
      const { navItems, groups } = farmNavigation(language);
      assert.deepEqual(navItems.map(item => item.href), routes);
      assert.equal(navItems[0].name, dashboard);
      assert.deepEqual(Object.keys(groups), ['/dashboard', '/crops', '/finance']);
      for (const title of Object.values(groups)) assert.ok(title.trim());
      for (const { name, href } of navItems) {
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
