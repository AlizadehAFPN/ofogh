// https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

// In development the site's /api is answered here, by the same code that runs on Vercel.
config.server.enhanceMiddleware = (metro) => (req, res, next) => {
  if (!req.url?.startsWith('/api/')) return metro(req, res, next);
  import('./scripts/node-gateway.mjs').then(({ answerApi }) => answerApi(req, res)).catch(next);
};

module.exports = config;
