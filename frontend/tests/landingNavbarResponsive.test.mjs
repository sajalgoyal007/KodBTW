import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';

const nav = await readFile(new URL('../src/components/landing/LandingNavbar.tsx', import.meta.url), 'utf8');
const css = await readFile(new URL('../src/styles/landing.css', import.meta.url), 'utf8');

test('landing navbar breakpoint stays aligned with its mobile styles', () => {
    const query = nav.match(/window\.matchMedia\('\(max-width: (\d+)px\)'\)/);
    const styles = css.match(/@media\s*\(max-width:\s*(\d+)px\)/);
    assert.ok(query, 'navbar must watch a max-width query');
    assert.ok(styles, 'mobile navigation styles must define a breakpoint');
    assert.equal(query[1], styles[1]);
    assert.match(nav, /if \(event\.matches\) return;[\s\S]*?setMobileMenuOpen\(false\);/);
    assert.match(nav, /mobile\.removeEventListener\('change', closeOnDesktop\)/);

})