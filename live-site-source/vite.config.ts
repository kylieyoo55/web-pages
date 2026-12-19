import { defineConfig, loadEnv } from "vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import tsConfigPaths from "vite-tsconfig-paths";
import { nitro } from "nitro/vite";

// Nitro is only used for `vite build`: on Vercel it builds Vercel functions,
// locally it builds a Node server you can run with `npm run start`.
// `vite dev` uses TanStack Start's own dev server.
export default defineConfig(({ command, mode }) => {
  // Make server secrets in .env.local (STRIPE_SECRET_KEY, FIREBASE_SERVICE_ACCOUNT, …) visible to
  // server code during local dev. On Vercel they come from the project environment variables.
  for (const [k, v] of Object.entries(loadEnv(mode, process.cwd(), ""))) process.env[k] ??= v;
  return {
    server: { port: 3000 },
    plugins: [
      tsConfigPaths(),
      tanstackStart({
        // Use src/server.ts (SSR error wrapper) as the server entry.
        server: { entry: "server" },
      }),
      // @google-cloud/firestore (gRPC/OpenTelemetry) breaks when bundled
      // ("createContextKey is not a function"), so ship it as a real node_module instead.
      // Keep the rest of firebase-admin bundled: its jwks-rsa require()s ESM-only jose,
      // which Vercel's function loader rejects (ERR_REQUIRE_ESM) when left external.
      command === "build" && nitro({ traceDeps: ["@google-cloud/firestore*"] }),
      viteReact(),
      tailwindcss(),
    ],
  };
});
