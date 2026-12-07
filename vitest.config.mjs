import { defineConfig } from "vitest/config";
export default defineConfig({
  esbuild: {
    jsx: "automatic",
    include: /\.(jsx?|tsx?)$/,
    exclude: /node_modules/,
    loader: "jsx",
  },
  test: {
    include: ["lib/**/__tests__/**/*.test.{js,jsx}"],
  },
});
