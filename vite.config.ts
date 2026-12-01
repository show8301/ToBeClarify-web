import vinext from "vinext";
import { defineConfig } from "vite";

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";

const localBindingConfig = {
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
};

export default defineConfig(async () => {
  // Keep Wrangler and Miniflare state project-local. These are non-secret tool
  // settings; application environment belongs in ignored `.env*` files.
  process.env.WRANGLER_WRITE_LOGS ??= "false";
  process.env.WRANGLER_LOG_PATH ??= ".wrangler/logs";
  process.env.MINIFLARE_REGISTRY_PATH ??= ".wrangler/registry";

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: isCodexSeatbeltSandbox
      ? { watch: { useFsEvents: false, usePolling: true } }
      : undefined,
    plugins: [
      vinext(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        config: localBindingConfig,
      }),
      {
        name: "preserve-client-navigation-exports",
        apply: "build",
        async buildStart() {
          if (this.environment.name !== "client") return;

          // Rolldown 1.0.1 can merge this static/dynamic dependency into the
          // browser entry and lose its namespace exports. Link then calls
          // undefined navigation/prefetch functions. Preserve only this
          // module's public interface, not every client entry's exports.
          const navigation = await this.resolve("next/navigation");
          if (!navigation || navigation.external) {
            throw new Error("Cannot resolve the client navigation runtime.");
          }
          this.emitFile({
            type: "chunk",
            id: navigation.id,
            name: "vinext-navigation",
            preserveSignature: "strict",
          });
        },
      },
    ],
  };
});
