import { createApp } from './app.js';
import { getConfig } from './config.js';

const config = getConfig();
const app = createApp();

app.listen(config.port, () => {
  console.log(
    `BriefReady API running on http://localhost:${config.port} (Gemini configured: ${Boolean(config.geminiApiKey)})`,
  );
});
