export default {
  root: "apps/frontend",
  build: { outDir: "../../dist", emptyOutDir: true },
  server: { fs: { allow: [".", "../../node_modules", "../../packages"] } },
};
