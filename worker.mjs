import landingTemplate from './landing.html';
import stagingAndroid from './staging/assetlinks.json' with { type: 'json' };
import stagingIos from './staging/apple-app-site-association.json' with { type: 'json' };
import productionAndroid from './production/assetlinks.json' with { type: 'json' };
import productionIos from './production/apple-app-site-association.json' with { type: 'json' };

const landingBase = 'https://ntut.app/open/';
const fallbackParameter = '_web_fallback';
const apps = [
  {
    slug: 'tattoo',
    name: 'Tattoo',
    host: 'tattoo.ntut.app',
    android: stagingAndroid,
    ios: stagingIos,
    download: 'https://ntut.app/beta',
  },
  {
    slug: 'tat',
    name: 'TAT',
    host: 'tat.ntut.app',
    android: productionAndroid,
    ios: productionIos,
    download: 'https://ntut.app/',
  },
];

const locales = {
  'zh-TW': {
    ogLocale: 'zh_TW',
    title: (app) => `在 ${app} 中開啟`,
    openLabel: (app) => `在 ${app} 中開啟 / 下載`,
    description: '在應用程式中開啟此連結。若無法開啟，將前往下載頁面。',
    imageAlt: 'TAT標誌',
  },
  'en-US': {
    ogLocale: 'en_US',
    title: (app) => `Open in ${app}`,
    openLabel: (app) => `Open ${app} / Download`,
    description: 'Open this link in the app. If it doesn’t open, you’ll go to the download page.',
    imageAlt: 'TAT logo',
  },
};

function selectLocale(acceptLanguage) {
  let locale = 'zh-TW';
  let bestQuality = 0;
  for (const entry of (acceptLanguage ?? '').split(',')) {
    const [tag, ...parameters] = entry.trim().toLowerCase().split(';');
    const quality = Number(parameters.find((p) => p.trim().startsWith('q='))?.trim().slice(2) ?? 1);
    const language = tag.trim().split('-')[0];
    if (!(quality > bestQuality && quality <= 1)) continue;
    if (language === 'en' || language === 'zh' || language === '*') {
      locale = language === 'en' ? 'en-US' : 'zh-TW';
      bestQuality = quality;
    }
  }
  return locale;
}

const htmlEntities = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (value) => value.replace(/[&<>"']/g, (character) => htmlEntities[character]);

function landingPage(app, pathname, search, request) {
  const lang = selectLocale(request.headers.get('accept-language'));
  const messages = locales[lang];
  const link = new URL(`https://${app.host}`);
  link.pathname = pathname;
  link.search = search;
  if (link.searchParams.has(fallbackParameter)) link.searchParams.delete(fallbackParameter);
  const canonicalUrl = link.href;
  // If the OS leaves the second tap in the browser, go to downloads without looping.
  link.searchParams.set(fallbackParameter, 'download');
  const title = messages.title(app.name);
  const values = {
    lang,
    title,
    openLabel: messages.openLabel(app.name),
    description: messages.description,
    imageAlt: messages.imageAlt,
    ogLocale: messages.ogLocale,
    ogAlternateLocale: locales[lang === 'zh-TW' ? 'en-US' : 'zh-TW'].ogLocale,
    canonicalUrl,
    openUrl: link.href,
  };
  const html = request.method === 'HEAD'
    ? null
    : landingTemplate.replaceAll(/\{\{(\w+)\}\}/g, (_, key) => escapeHtml(values[key]));
  return new Response(html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Language': lang,
      Vary: 'Accept-Language',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex',
    },
  });
}

const appLinks = new Map(apps.map((app) => [app.host, app]));
const appsBySlug = new Map(apps.map((app) => [app.slug, app]));

export default {
  fetch(request) {
    const url = new URL(request.url);
    const { hostname, pathname } = url;
    if (hostname === 'ntut.app') {
      const match = /^\/open\/([^/]+)(\/.*)?$/.exec(pathname);
      const app = match && appsBySlug.get(match[1]);
      if (!app) return new Response(null, { status: 404 });
      return landingPage(app, match[2] ?? '/', url.search, request);
    }

    const app = appLinks.get(hostname);
    if (!app) return new Response(null, { status: 404 });

    switch (pathname) {
      case '/.well-known/assetlinks.json':
        return Response.json(app.android);
      case '/.well-known/apple-app-site-association':
        return Response.json(app.ios);
    }
    if (pathname === '/.well-known' || pathname.startsWith('/.well-known/')) {
      return new Response(null, { status: 404 });
    }
    if (url.searchParams.get(fallbackParameter) === 'download') {
      return Response.redirect(app.download, 302);
    }

    const landing = new URL(app.slug, landingBase);
    if (pathname !== '/') landing.pathname += pathname;
    landing.search = url.search;
    return Response.redirect(landing, 302);
  },
};
