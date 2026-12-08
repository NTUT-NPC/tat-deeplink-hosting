import stagingAndroid from './staging/assetlinks.json' with { type: 'json' };
import stagingIos from './staging/apple-app-site-association.json' with { type: 'json' };
import productionAndroid from './production/assetlinks.json' with { type: 'json' };
import productionIos from './production/apple-app-site-association.json' with { type: 'json' };

const associations = new Map([
  ['tattoo.ntut.app', { android: stagingAndroid, ios: stagingIos, destination: 'https://ntut.app/beta' }],
  ['tat.ntut.app', { android: productionAndroid, ios: productionIos, destination: 'https://ntut.app/' }],
]);

export default {
  fetch(request) {
    const { hostname, pathname } = new URL(request.url);
    const app = associations.get(hostname);
    if (!app) return new Response(null, { status: 404 });

    switch (pathname) {
      case '/.well-known/assetlinks.json':
        return Response.json(app.android);
      case '/.well-known/apple-app-site-association':
        return Response.json(app.ios);
      default:
        return Response.redirect(app.destination, 302);
    }
  },
};
