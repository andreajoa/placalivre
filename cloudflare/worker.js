import {delivery} from "./entregas.js";
import {cobertura,verificarBase} from "./indice.js";
import {commerce} from "./commerce.js";
import search from "./search.generated.json";
import { DurableObject } from "cloudflare:workers";

import dadosPRF from "./editais.generated.json";
import {servicoEditais} from "./editais.js";
import {chaveEdital} from "../src/lib/editais.ts";
const prf = servicoEditais(dadosPRF);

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
  'if [ -n "$STATE_SYNC_URL" ] && [ -n "$INTERNAL_STATE_SECRET" ]; then',
  '  curl -fsS -H "x-internal-secret: $INTERNAL_STATE_SECRET" "$STATE_SYNC_URL" -o /app/.placalivre-local-db.json || rm -f /app/.placalivre-local-db.json',
  "fi",
  "cd /app",
  'if [ -f /app/revendas-start.mjs ]; then node /app/revendas-start.mjs & fi',
  "exec node server.js",
].join("\n");

const IDLE_MS = 15 * 60 * 1000;
const KV_STATE_KEY = "placalivre-db-v1";

const PASSTHROUGH_ENV_KEYS = [
  "DATABASE_URL",
  "JWT_SECRET",
  "PANEL_HASH",
  "PL_OWNER_ID",
  "PL_OWNER_EMAIL",
  "ADMIN_EMAIL",
  "ADMIN_PASSWORD",
  "CRON_SECRET",
  "STRIPE_SECRET_KEY",
  "STRIPE_PUBLISHABLE_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "STRIPE_PMC_PIX",
  "STRIPE_PIX_AUTO_ENABLED",
  "CLOUDFLARE_ACCOUNT_ID",
  "CLOUDFLARE_API_TOKEN",
  "CLOUDFLARE_TEXT_MODEL",
  "CLOUDFLARE_VISION_MODEL",
  "GROQ_API_KEY",
  "GEMINI_API_KEY",
  "CREDPRO_API_KEY",
  "API_PLACAS_TOKEN",
  "PLACADATA_API_KEY",
  "SIMPLES_API_TOKEN",
  "OWN_VEHICLE_API_URL",
  "OWN_VEHICLE_API_KEY",
  "GETBYTE_API_KEY",
  "GETBYTE_ENABLED",
  "GETBYTE_FINES_ENABLED",
  "DIRECT_DATA_TOKEN",
  "ANYCAR_API_KEY",
  "CHECKTUDO_TOKEN",
  "INTERNAL_STATE_SECRET",
];

export class PlacaLivreContainer extends DurableObject {
  ready = false;
  startingPromise = null;
  lastActivity = Date.now();

  buildContainerEnv(publicOrigin) {
    const envObj = {
      NODE_ENV: "production",
      PORT: "3000",
      HOSTNAME: "0.0.0.0",
      APP_URL: "https://placalivre.click",
      STATE_SYNC_URL: `${publicOrigin}/_internal/state`,
    };
    for (const key of PASSTHROUGH_ENV_KEYS) {
      const val = this.env?.[key];
      if (typeof val === "string" && val.length > 0) {
        envObj[key] = val;
      }
    }
    return envObj;
  }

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
            env: this.buildContainerEnv(publicOrigin),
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
  async scheduled(_event,env,ctx) {
    const now=Date.now();
    const due=await env.SALES.prepare("SELECT id FROM pl_deliveries WHERE due<=? AND until_ms<? AND (report IS NULL OR emailed=0) LIMIT 1").bind(now,now).first();
    if(!due)return;
    const stub=env.PLACALIVRE.get(env.PLACALIVRE.idFromName("placalivre-prod-v26"));
    ctx.waitUntil(stub.fetch(new Request("https://placalivre.click/api/cron/entregas",{method:"POST",headers:{"x-internal-secret":env.INTERNAL_STATE_SECRET}})).then(r=>{if(!r.ok)throw Error("Falha na fila")}));
  },
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    if ((["placalivre.nexaclouds.online", "www.placalivre.click"].includes(url.hostname) || url.protocol === "http:")
        && !url.pathname.startsWith("/_internal/") && !url.pathname.startsWith("/api/")) {
      url.hostname = "placalivre.click";
      url.protocol = "https:";
      return Response.redirect(url.toString(), 301);
    }

    if (["GET","HEAD"].includes(request.method) && ["/sitemap.xml","/robots.txt"].includes(url.pathname)) {
      const sitemap=url.pathname==="/sitemap.xml";
      return new Response(request.method==="HEAD"?null:(sitemap?search.xml:search.txt),{headers:{
        "Content-Type":(sitemap?"application/xml":"text/plain")+"; charset=utf-8",
        "Cache-Control":"public, max-age=300", "X-Content-Type-Options":"nosniff"
      }});
    }
    if(url.pathname==="/api/v1/editais")return prf.responder(request);
    if(url.pathname==="/api/v1/cobertura"){
      if(request.method!=="GET")return new Response(null,{status:405,headers:{Allow:"GET"}});
      if(url.search)return Response.json({error:"A cobertura é geral. Não envie placas ou outros parâmetros."},{status:400});
      const chave=new Request("https://placalivre.click/api/v1/cobertura?versao=prf2");
      const cache=caches.default;
      try {
        const anterior=await cache.match(chave);
        if(anterior)return anterior;
      } catch {}
      try {
        const res=Response.json({...await cobertura(env.SALES),editais:prf.cobertura},{headers:{
          "Cache-Control":"public, max-age=900","X-Content-Type-Options":"nosniff"
        }});
        ctx.waitUntil(cache.put(chave,res.clone()).catch(()=>{}));
        return res;
      } catch {
        return Response.json({error:"Índice temporariamente indisponível."},{status:503,headers:{"Cache-Control":"no-store"}});
      }
    }
    if(url.pathname==="/api/alertas-operacionais"){
      const h={"Cache-Control":"private,no-store"};
      if(!env.PL_ALERT_DEVICE||request.headers.get("Authorization")!=="Bearer "+env.PL_ALERT_DEVICE)
        return new Response(null,{status:404,headers:h});
      const result=await delivery(env.SALES,{action:"alerts"});
      const states=result.rows.map(x=>x.state);
      return Response.json({credpro:states.includes("saldo_credpro"),placas:states.includes("saldo_placas"),
        revisar:states.includes("revisao")||states.includes("email_pendente")||result.rows.some(x=>Date.now()-x.oldest>600000)}, {headers:h});
    }
    if(url.pathname==="/_internal/entregas"){
      if(request.method!=="POST"||!env.INTERNAL_STATE_SECRET||request.headers.get("x-internal-secret")!==env.INTERNAL_STATE_SECRET)return new Response(null,{status:404});
      const b=await request.json();
      if(b.action==="mail"){
        const ready=!!b.ready;
        const subject=ready?"Seu relatório já está disponível":"Estamos acompanhando sua consulta";
        const link="https://placalivre.click/minha-conta";
        const text=ready?"Seu relatório está pronto. Entre em Minha conta e abra a consulta em Relatórios salvos.":"Seu pagamento foi confirmado. A consulta continua em processamento. Você não precisa pagar novamente. Assim que o relatório ficar pronto, avisaremos por e-mail.";
        await env.EMAIL.send({from:"consultas@avisos.placalivre.click",to:b.to,subject:"PlacaLivre • "+subject,text:text+"\\n\\n"+link+"\\n\\nSuporte: contato@placalivre.click"});
        return Response.json({ok:true});
      }
      return Response.json(await delivery(env.SALES,b),{headers:{"Cache-Control":"no-store"}});
    }
    if(url.pathname==="/_internal/commerce"){
      if(request.method!=="POST"||!env.INTERNAL_STATE_SECRET||request.headers.get("x-internal-secret")!==env.INTERNAL_STATE_SECRET)return new Response(null,{status:404});
      const body=await request.json();
      if(body.action==="verificar-base"){
        const base=await verificarBase(env.SALES,body.mercosul,body.antiga,async vin=>{
          const chave=await chaveEdital(body.mercosul,vin).catch(()=>null);
          return chave ? prf.conferir(chave) : null;
        });
        return Response.json({base},{headers:{"Cache-Control":"no-store"}});
      }
      if(body.action==="revendas-check-v21"){
        const key="pl:revendas:v21";
        const done=Boolean(await env.STATE_KV.get(key));
        if(!done && body.report && typeof body.report==="string" && body.report.length<2048){
          await env.STATE_KV.put(key,body.report);
        }
        return Response.json({done},{headers:{"Cache-Control":"no-store"}});
      }
      return Response.json(await commerce(env.SALES,body),{headers:{"Cache-Control":"no-store"}});
    }
    // Persistência permanente na Cloudflare KV (usuarios, pedidos Stripe, cache de placas e /dashboard)
    if (url.pathname === "/_internal/state") {
      const provided = request.headers.get("x-internal-secret");
      if (!env.INTERNAL_STATE_SECRET || provided !== env.INTERNAL_STATE_SECRET) {
        return new Response("Not found", { status: 404 });
      }
      if (request.method === "GET") {
        const stored = await env.STATE_KV.get(KV_STATE_KEY);
        if (!stored) return new Response("Empty", { status: 404 });
        return new Response(stored, {
          status: 200,
          headers: { "content-type": "application/json; charset=utf-8" },
        });
      }
      if (request.method === "PUT") {
        const body = await request.text();
        if (body && body.startsWith("{")) {
          await env.STATE_KV.put(KV_STATE_KEY, body);
          return new Response("OK", { status: 200 });
        }
        return new Response("Invalid JSON", { status: 400 });
      }
      return new Response("Method not allowed", { status: 405 });
    }

    const headers = new Headers(request.headers);
    if (request.cf) {
      if (request.cf.city) headers.set("cf-ipcity", String(request.cf.city));
      if (request.cf.region) headers.set("cf-region", String(request.cf.region));
      if (request.cf.country) headers.set("cf-ipcountry", String(request.cf.country));
    }

    const forwarded = new Request(request, { headers });
    const id = env.PLACALIVRE.idFromName("placalivre-prod-v26");
    const stub = env.PLACALIVRE.get(id);
    return stub.fetch(forwarded);
  },
};
