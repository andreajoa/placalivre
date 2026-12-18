import { DurableObject } from "cloudflare:workers";

const RELEASE_URL =
  "https://github.com/andreajoa/placalivre/releases/download/live-build/placalivre-standalone.tar.gz";

const BOOT_SCRIPT = [
  "set -e",
  "if [ ! -f /app/server.js ]; then",
  "  mkdir -p /app",
  `  curl -fsSL "${RELEASE_URL}" -o /tmp/app.tar.gz`,
  "  tar -xzf /tmp/app.tar.gz -C /app",
  "  rm -f /tmp/app.tar.gz",
  "fi",
  "cd /app",
  "exec node server.js",
].join("\n");

const IDLE_MS = 15 * 60 * 1000;

export class PlacaLivreContainer extends DurableObject {
  ready = false;
  startingPromise = null;
  lastActivity = Date.now();

  async ensureStarted(publicOrigin) {
    this.lastActivity = Date.now();
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);

    if (this.ctx.container.running && this.ready) {
      return;
    }

    if (this.startingPromise) {
      await this.startingPromise;
      return;
    }

    this.startingPromise = (async () => {
      try {
        if (!this.ctx.container.running) {
          this.ready = false;
          this.ctx.container.start({
            enableInternet: true,
            entrypoint: ["sh", "-c", BOOT_SCRIPT],
            env: {
              NODE_ENV: "production",
              PORT: "3000",
              HOSTNAME: "0.0.0.0",
              APP_URL: publicOrigin,
            },
          });
        }

        const tcp = this.ctx.container.getTcpPort(3000);
        for (let i = 0; i < 90; i++) {
          try {
            const ping = await tcp.fetch("http://127.0.0.1:3000/robots.txt");
            if (ping.status > 0) {
              this.ready = true;
              return;
            }
          } catch {
            // Container is still downloading/extracting/booting Next.js
          }
          if (!this.ctx.container.running && i > 10) {
            throw new Error("Container exited during startup");
          }
          await new Promise((r) => setTimeout(r, 500));
        }
        throw new Error("Timed out waiting for PlacaLivre server on port 3000");
      } finally {
        this.startingPromise = null;
      }
    })();

    await this.startingPromise;
  }

  async alarm() {
    if (!this.ctx.container.running) return;
    if (Date.now() - this.lastActivity >= IDLE_MS - 5000) {
      this.ready = false;
      try {
        this.ctx.container.signal(15);
      } catch {
        // Ignore
      }
    } else {
      await this.ctx.storage.setAlarm(this.lastActivity + IDLE_MS);
    }
  }

  async fetch(request) {
    const incomingUrl = new URL(request.url);
    try {
      await this.ensureStarted(incomingUrl.origin);
    } catch (err) {
      return new Response(
        `Iniciando PlacaLivre na nuvem... recarregue em 5 segundos. (${err instanceof Error ? err.message : String(err)})`,
        {
          status: 503,
          headers: { "content-type": "text/plain; charset=utf-8", "retry-after": "5" },
        }
      );
    }

    const tcp = this.ctx.container.getTcpPort(3000);
    const targetUrl = `http://127.0.0.1:3000${incomingUrl.pathname}${incomingUrl.search}`;

    const headers = new Headers(request.headers);
    headers.set("host", incomingUrl.host);
    headers.set("x-forwarded-host", incomingUrl.host);
    headers.set("x-forwarded-proto", "https");

    const init = {
      method: request.method,
      headers,
      redirect: "manual",
    };
    if (request.method !== "GET" && request.method !== "HEAD") {
      init.body = request.body;
    }

    try {
      return await tcp.fetch(targetUrl, init);
    } catch (err) {
      this.ready = false;
      return new Response(
        `Reconectando PlacaLivre... recarregue em instantes. (${err instanceof Error ? err.message : String(err)})`,
        { status: 502, headers: { "content-type": "text/plain; charset=utf-8" } }
      );
    }
  }
}

export default {
  async fetch(request, env) {
    const headers = new Headers(request.headers);
    if (request.cf) {
      if (request.cf.city) headers.set("cf-ipcity", String(request.cf.city));
      if (request.cf.region) headers.set("cf-region", String(request.cf.region));
      if (request.cf.country) headers.set("cf-ipcountry", String(request.cf.country));
    }

    const forwarded = new Request(request, { headers });
    const id = env.PLACALIVRE.idFromName("placalivre-prod-v3");
    const stub = env.PLACALIVRE.get(id);
    return stub.fetch(forwarded);
  },
};
