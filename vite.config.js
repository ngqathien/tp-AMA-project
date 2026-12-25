import react from '@vitejs/plugin-react';

export default {
  root: 'frontend',
  plugins: [react()],
  server: { host: '127.0.0.1', proxy: { '/api': 'http://127.0.0.1:3000' } },
};
