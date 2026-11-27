import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// GitHub Pages ではリポジトリ名のサブパス（例: /blind-spot/）で配信されるため、
// デプロイ時は BASE_PATH 環境変数で base を指定する。ローカルでは "/"。
export default defineConfig({
  base: process.env.BASE_PATH ?? '/',
  plugins: [react(), tailwindcss()],
});
