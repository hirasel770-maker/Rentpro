
import path from 'path';
import { fileURLToPath } from 'url';
import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, '.', '');
    return {
      server: {
        port: 3000,
        host: '0.0.0.0',
      },
      plugins: [react()],
      define: {
        // User provided API Key set directly for AI services
        'process.env.API_KEY': JSON.stringify("MK2gTsb9cRNhTWwykav27g1OaFDZs7wtIxuyARK2YPMYMsbY"),
        'process.env.GEMINI_API_KEY': JSON.stringify("MK2gTsb9cRNhTWwykav27g1OaFDZs7wtIxuyARK2YPMYMsbY")
      },
      resolve: {
        alias: {
          '@': path.resolve(__dirname, '.'),
        }
      }
    };
});
