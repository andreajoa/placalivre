# PlacaLivre — Plataforma Completa de Consulta Veicular & Inteligência Automotiva

> **Project Type:** `WEB` (Next.js 15 App Router + React 19 + Tailwind CSS v4 + Prisma 6 + PostgreSQL, pronto para deploy no **NexaCloud** `https://placalivre.nexaclouds.online` + Cloudflare)

## 1. Visão Geral & SEO

**Nome:** **PlacaLivre** (`placalivre.nexaclouds.online` → futuro `placalivre.com.br`)  
**Por que esse nome:** contém o termo #1 mais buscado no Brasil (**"placa"** / *"consultar placa"*, *"puxar placa"*, *"placa grátis"*) + **"livre"** (gratuidade na camada inteligente, transparência total e proteção contra golpes/leilão/sinistro).  
**Título SEO Principal:** `PlacaLivre — Consultar Placa Grátis, Tabela FIPE, Leilão, Sinistro e Raio-X do Carro`

## 2. Escopo Completo (Zero MVP — Robusta desde o Dia 1)

1. **Base Robusta no Dia 1 (65+ veículos campeões de busca no Brasil + 27 UFs + 40+ termos traduzidos + FIPE/INMETRO/Recall ao vivo):**
   - Problemas crônicos detalhados por motor/câmbio/geração (com custo real de reparo e como checar na hora).
   - Cesta completa de peças e revisões, consumo oficial INMETRO (cidade/estrada gasolina & etanol/elétrico), ficha técnica, localização de chassi/motor, recalls conhecidos, aceitação em seguro, liquidez de revenda, curva de desvalorização FIPE e opiniões estruturadas de donos.
   - Tabela completa de IPVA (26 estados + DF) com alíquotas para carros/motos/elétricos, regra de isenção por idade e links oficiais de Detran/SEFAZ de cada UF.
   - Dicionário técnico com 40+ termos de laudos/Detran traduzidos para linguagem simples + detector automático de falsos positivos.
   - Sync automático de dados abertos via crons NexaCloud (`BrasilAPI/Parallelum FIPE` + `dados.gov.br` CKAN INMETRO PBEV e Recalls SENATRAN).
2. **Camada 100% Grátis (Custo R$ 0 na infra NexaCloud + IA):**
   - Busca multi-entrada: **Placa (Mercosul/Cinza)**, **Câmera OCR da Placa**, **Chassi/VIN (ISO 3779 + NHTSA vPIC)**, **Link/Texto/Print de Anúncio (OLX/Webmotors/ML/iCarros)** ou **Marca/Modelo/Ano**.
   - **Veredito Humano (Semáforo Verde/Amarelo/Vermelho 0–100)** + perguntas prontas ao vendedor + **Carta de Negociação**.
   - **Copiloto Presencial de Vistoria** (checklist guiado por modelo + câmera IA).
   - **Tradutor Gratuito de Laudos PDF/Imagem** (Olho no Carro, Checkauto, Detran, Cautelar) com detector de falsos positivos.
   - **Calculadora TCO Mensal**, **Comparador (até 3 veículos)** e **Waze dos Usados** (alertas comunitários LGPD + timeline histórica).
3. **Camada Birô Paga (Lucro líquido via Stripe Pix 1,19% + Cartão + Pacotes 3×/5×):**
   - **Checagem Jurídica & Risco (R$ 19,90 editável):** BIN Nacional, Roubo/Furto, Gravame, Renajud.
   - **Dossiê Completo Blindado (R$ 49,90 editável):** Tudo acima + Leilão (lote, comitente, score, fotos) + Sinistro/Batida/PT + Débitos/Multas/IPVA Estadual + Histórico de Proprietários/KM/Fotos + Impressão/PDF + Link compartilhável.
   - **Conectores Reais:** Direct Data, AnyCar, API Placas, Checktudo com fallback automático, monitoramento de saldo pré-pago, alerta de saldo baixo e circuit breaker.
4. **Motor de Cache Inteligente de 3 Camadas (PostgreSQL):**
   - **Permanente (∞):** cadastro base da placa, leilão já detectado, sinistro/PT já detectado e timeline cumulativa de KM/preços/anúncios.
   - **Médio (15–30d configurável):** gravame, proprietários, "nada consta" leilão/sinistro.
   - **Curto (24–72h configurável):** roubo/furto atual, Renajud atual, débitos/multas + botão *"Atualizar só hoje"*.
5. **Painel Admin (`/admin`):** Receita Stripe × Custo Real Birôs × Economia de Cache × Lucro Líquido, saldos pré-pagos, preços/margens editáveis live, TTLs do cache, status de conectores, usuários/créditos e crons.

## 3. Verification Checklist (Phase X)

- [x] `npm run lint && npm run typecheck` (Cloud CI #50331893445 ✅)
- [x] `npm test` (8/8 Vitest tests ✅)
- [x] `npm run build` (Next.js 15 production build ✅)
- [x] Security Scan (`security_scan.py`: 0 secrets, 0 dangerous code patterns ✅)
- [x] Repositório publicado na nuvem: `https://github.com/andreajoa/placalivre` (nada rodando local ✅)

## ✅ PHASE X COMPLETE (Cloud CI Verified)
- Lint: ✅ Pass
- TypeScript: ✅ Pass
- Vitest: ✅ 8/8 Pass
- Security: ✅ 0 secrets / 0 critical issues
- Production Build: ✅ Success (GitHub Actions Ubuntu runner)
- Date: 2026-12-18
