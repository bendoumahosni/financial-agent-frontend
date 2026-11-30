import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// Port 5173 : c'est l'origine déclarée dans CORS_ORIGINS côté API.
// strictPort évite qu'un autre port soit pris en silence (CORS échouerait).
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, strictPort: true },
});
