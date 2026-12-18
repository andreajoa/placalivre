# PlacaLivre — Plataforma Completa de Consulta Veicular

Deploy pronto para **NexaCloud** (`https://placalivre.nexaclouds.online`) + **Cloudflare** + **PostgreSQL (Neon/Supabase)** + **Stripe (Assinaturas + Pix 1,19% + Cartão)** + **IA na Nuvem (Cloudflare Llama 3.3 / Groq / Gemini)**.

## Setup Rápido no NexaCloud

1. Crie o projeto `placalivre` no NexaCloud conectado ao repositório GitHub (o workflow `.github/workflows/nexacloud.yml` e o `Dockerfile` + `nexacloud.json` já estão configurados).
2. Configure as variáveis de ambiente no NexaCloud (veja `.env.example`):
   - **Banco PostgreSQL:** `DATABASE_URL` (rode `npm run db:setup` na primeira vez para criar as tabelas e popular os modelos, 27 UFs de IPVA e planos).
   - **Segurança & Admin:** `SESSION_SECRET`, `CRON_SECRET`, `ADMIN_EMAILS`, `ADMIN_DEFAULT_PASSWORD`, `APP_URL="https://placalivre.nexaclouds.online"`.
   - **Stripe:** `STRIPE_SECRET_KEY`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PMC_PIX`.
     - Cadastre o webhook na Stripe apontando para `https://placalivre.nexaclouds.online/api/checkout/webhook` com os eventos: `checkout.session.completed`, `invoice.paid`, `customer.subscription.deleted`.
   - **IA na Nuvem (grátis/baixo custo):** `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_API_TOKEN` (Llama 3.3 70B + Llama 3.2 Vision) e/ou `GROQ_API_KEY` e/ou `GEMINI_API_KEY`.
   - **Birôs de Consulta Veicular:** `APIPLACAS_TOKEN` (ou `SIMPLESAPI_TOKEN`), `DIRECTDATA_TOKEN` e/ou `ANYCAR_API_KEY`.
3. Acesse `/dashboard` com o e-mail/senha de admin para ver:
   - Quem entrou, onde clicou, de onde veio (UTM/YouTube/Google), qual cidade (headers Cloudflare), Free vs Pagante e o que pagou.
   - Tabela ao vivo de custos × preços cobrados × lucro por assinatura e por produto.
   - Economia em R$ do Cache de 3 Camadas e saldo pré-pago dos birôs.

## Comandos Locais

```bash
npm install
npm run dev
npm run typecheck
npm run lint
npm test
npm run build
```
