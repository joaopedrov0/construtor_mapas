import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// base relativa: serve em qualquer endereço, inclusive no subendereço do GitHub Pages
export default defineConfig({ base: "./", plugins: [react()] });
