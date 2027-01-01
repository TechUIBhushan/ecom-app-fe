const api = new URL(process.env.API_URL ?? 'http://localhost:3000/api/v1');
export default {
  '/api/v1/**': {
    target: api.origin,
    changeOrigin: true,
    rewrite: (path) => path.replace(/^\/api\/v1/, api.pathname),
  },
};
