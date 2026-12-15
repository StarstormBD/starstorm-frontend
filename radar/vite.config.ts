import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const server = {
  port: 5183,
  strictPort: true,
  proxy: {
    "/api": {
      target: process.env.API_URL || "http://127.0.0.1:8013",
      ws: true,
      rewrite: (path: string) => path.replace(/^\/api/, ""),
    },
  },
};
export default defineConfig({
  plugins: [react(), tailwind()],
  server,
  preview: server,
});
