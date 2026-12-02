import { createApp } from './app';
import { env } from './config/env';

const app = createApp();

app.listen(env.port, '127.0.0.1', () => {
  console.log(`[ASTRA Backend] Listening on http://127.0.0.1:${env.port}/api/v1`);
});
