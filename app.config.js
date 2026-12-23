module.exports = ({ config }) => {
  const base = (process.env.EXPO_PUBLIC_SITE_PATH || '').replace(/\/$/, '');
  if (!base) return config;
  if (!/^\/[A-Za-z0-9_-]+$/.test(base)) throw Error('Invalid site path');
  return { ...config, experiments: { ...config.experiments, baseUrl: base } };
};
