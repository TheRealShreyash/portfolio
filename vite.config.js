import { defineConfig } from "vite";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";

// https://vite.dev/config/
export default defineConfig({
  server: {
    allowedHosts: ["647b-2a09-bac1-36a0-120-00-243-8e.ngrok-free.app"],
  },
  plugins: [react(), tailwindcss()],
});
