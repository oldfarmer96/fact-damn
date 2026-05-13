export default () => ({
  app: {
    env: process.env.NODE_ENV,
    port: Number(process.env.PORT || 6000),
    apiPrefix: process.env.API_PREFIX || 'api',
  },
});
