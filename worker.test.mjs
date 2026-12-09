import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { registerHooks } from 'node:module';

// Workers imports HTML as text. Use the same module shape under Node.
const templateUrl = new URL('./landing.html', import.meta.url).href;
registerHooks({
  load(url, context, nextLoad) {
    if (url !== templateUrl) return nextLoad(url, context);
    const text = readFileSync(new URL(url), 'utf8');
    return { format: 'module', source: `export default ${JSON.stringify(text)}`, shortCircuit: true };
  },
});
const { default: worker } = await import('./worker.mjs');

const request = (url, method = 'GET', language = 'en-US') =>
  worker.fetch(new Request(url, { method, headers: { 'Accept-Language': language } }));

for (const [flavor, host, app, download, android, ios] of [
  ['staging', 'tattoo.ntut.app', 'Tattoo', 'https://ntut.app/beta', 'club.ntut.tattoo', 'club.ntut.tattoo'],
  ['production', 'tat.ntut.app', 'TAT', 'https://ntut.app/', 'club.ntut.npc.tat', 'com.npc.tatFlutter'],
]) {
  const origin = `https://${host}`;

  test(`${flavor}: a pasted link preserves the destination and never loops`, async () => {
    const original = new URL('/campus-map', origin);
    original.searchParams.set('space', 'A1T_1F.1');
    original.searchParams.set('room', '教室 & "A1"');
    original.searchParams.append('room', 'A2');
    original.searchParams.set('next', 'https://example.com/');

    const redirect = request(original);
    assert.equal(redirect.status, 302);
    const location = new URL(redirect.headers.get('location'));
    assert.equal(location.origin, 'https://ntut.app');
    assert.equal(location.pathname, `/open-app/${flavor}${original.pathname}`);
    assert.equal(location.search, original.search);

    const landing = request(location);
    assert.equal(landing.status, 200);
    assert.match(landing.headers.get('content-type'), /^text\/html/);
    const html = await landing.text();
    assert.ok(html.includes(`<a href="${download}">Download ${app}</a>`));
    const href = html.match(new RegExp(`href="([^"]+)">Open in ${app}</a>`))[1];
    const open = new URL(href.replaceAll('&amp;', '&'));
    assert.equal(open.origin, origin);
    assert.equal(open.pathname, original.pathname);
    assert.deepEqual([...open.searchParams], [...location.searchParams, ['_web_fallback', 'download']]);
    const fallback = request(open);
    assert.equal(fallback.status, 302);
    assert.equal(fallback.headers.get('location'), download);
    assert.equal(await request(location, 'HEAD').text(), '');
  });

  test(`${flavor}: root and arbitrary paths use the same-path app link`, async () => {
    for (const path of ['/', '/course-table/today', '//example.com/%22']) {
      const redirect = request(`${origin}${path}`);
      assert.equal(redirect.status, 302);
      const location = redirect.headers.get('location');
      assert.equal(location, `https://ntut.app/open-app/${flavor}${path}`);
      const html = await request(location).text();
      const href = html.match(new RegExp(`href="([^"]+)">Open in ${app}</a>`))[1];
      const open = new URL(href);
      assert.equal(open.origin, origin);
      assert.equal(open.pathname, path);
    }
  });

  test(`${flavor}: Android and iOS still receive direct association responses`, async () => {
    const assetlinks = request(new URL('/.well-known/assetlinks.json', origin));
    const aasa = request(new URL('/.well-known/apple-app-site-association', origin));
    for (const response of [assetlinks, aasa]) {
      assert.equal(response.status, 200);
      assert.equal(response.headers.get('content-type'), 'application/json');
      assert.equal(response.headers.get('location'), null);
    }
    assert.equal((await assetlinks.json())[0].target.package_name, android);
    assert.deepEqual((await aasa.json()).applinks.details[0].appIDs, [`G582M7KCHL.${ios}`]);
    assert.equal(request(new URL('/.well-known/unknown', origin)).status, 404);
  });
}

test('landing copy and Open Graph metadata follow the preferred supported language', async () => {
  for (const [flavor, host, app] of [
    ['staging', 'tattoo.ntut.app', 'Tattoo'],
    ['production', 'tat.ntut.app', 'TAT'],
  ]) {
    const url = `https://ntut.app/open-app/${flavor}/campus-map?space=A1T_1F.1&room=101`;
    for (const [requested, lang, ogLocale, title, download] of [
      ['', 'zh-TW', 'zh_TW', `在 ${app} 中開啟`, `下載 ${app}`],
      ['en-US;q=0.5, zh-Hant;q=0.9', 'zh-TW', 'zh_TW', `在 ${app} 中開啟`, `下載 ${app}`],
      ['zh-TW;q=0, en-GB;q=0.8', 'en-US', 'en_US', `Open in ${app}`, `Download ${app}`],
    ]) {
      const response = request(url, 'GET', requested);
      assert.equal(response.headers.get('content-language'), lang);
      assert.equal(response.headers.get('vary'), 'Accept-Language');
      const html = await response.text();
      for (const expected of [
        `<html lang="${lang}"`,
        `<h1>${title}</h1>`,
        `>${download}</a>`,
        `<meta property="og:title" content="${title}">`,
        `<meta property="og:locale" content="${ogLocale}">`,
        `<meta property="og:url" content="https://${host}/campus-map?space=A1T_1F.1&amp;room=101">`,
      ]) {
        assert.ok(html.includes(expected), expected);
      }
    }
  }
});

test('unknown landing paths and unknown hosts are not handled', () => {
  assert.equal(request('https://ntut.app/open-app/unknown/').status, 404);
  assert.equal(request('https://example.com/campus-map').status, 404);
});
