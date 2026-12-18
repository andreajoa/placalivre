export interface SeoGuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface SeoGuideFaq {
  question: string;
  answer: string;
}

export interface SeoGuideArticle {
  slug: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  category: "Leilão & Sinistro" | "Documentação & Justiça" | "Compra Segura" | "Comparativos";
  readTimeMin: number;
  updatedAt: string;
  citableAnswer: string;
  keyTakeaways: string[];
  sections: SeoGuideSection[];
  faqs: SeoGuideFaq[];
  relatedModelSlugs?: string[];
  relatedGuideSlugs?: string[];
}

export const SEO_GUIDES: SeoGuideArticle[] = [
  {
    slug: "como-saber-se-o-carro-e-de-leilao-pela-placa",
    title: "Como saber se o carro é de leilão pela placa (grátis e consulta completa)",
    metaTitle: "Como saber se o carro é de leilão pela placa [Guia 2026]",
    metaDescription:
      "Descubra como saber se um carro já passou por leilão pela placa, qual a diferença entre leilão financeiro e de seguradora e quanto desvaloriza na revenda.",
    primaryKeyword: "como saber se o carro e de leilao pela placa",
    secondaryKeywords: [
      "consultar leilao pela placa",
      "carro de leilao puxar placa",
      "leilao financeiro vs seguradora",
      "score de leilao",
    ],
    category: "Leilão & Sinistro",
    readTimeMin: 5,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Para saber se um carro já passou por leilão pela placa no Brasil, é necessário consultar uma base privada de leiloeiros e seguradoras (como o Dossiê Completo do PlacaLivre), pois o Detran e o Sinesp não exibem histórico de leilão financeiro ou de pátio gratuitamente. O leilão de financeira (retomado por falta de pagamento) costuma desvalorizar 12% a 18% frente à FIPE, enquanto o leilão de seguradora (batida ou enchente) desvaloriza 25% a 40% e dificulta a contratação de seguro.",
    keyTakeaways: [
      "O documento (CRLV-e) só costuma registrar 'Sinistro Recuperado' em média monta — carros de leilão de banco vêm com documento aparentemente limpo.",
      "Leilão financeiro (banco/consórcio) não significa batida, mas reduz a liquidez na revenda e exige desconto de 12% a 18% abaixo da FIPE.",
      "Leilão de seguradora ou frota sinistrada exige vistoria estrutural completa e cotação prévia de seguro antes de dar qualquer sinal.",
    ],
    sections: [
      {
        heading: "Existe consulta gratuita 100% confiável de leilão pela placa?",
        paragraphs: [
          "Não existe banco público gratuito no Detran que concentre todos os leilões do Brasil. Os portais oficiais gratuitos mostram apenas restrições administrativas atuais e, em alguns casos, observação de 'Sinistro Recuperado' para veículos classificados como Média Monta que passaram por laudo CSV do Inmetro.",
          "Por isso, milhares de compradores caem na armadilha de achar que um carro sem observação no CRLV nunca foi a leilão. O histórico completo de lotes, comitentes (bancos, locadoras, seguradoras) e score de leilão é mantido por birôs privados integrados aos pátios leiloeiros.",
        ],
        bullets: [
          "Camada grátis (PlacaLivre Raio-X): cruza preço do anúncio vs FIPE (preço 18%+ abaixo da tabela é o maior alerta estatístico de leilão oculto), problemas crônicos e recall.",
          "Camada oficial paga (Dossiê Completo): puxa base de leiloeiros, score de leilão, comitente, data do lote e indício de sinistro.",
        ],
      },
      {
        heading: "Diferença prática entre os 3 tipos de leilão no Brasil",
        paragraphs: [
          "Nem todo carro de leilão é bomba — o segredo é saber a origem (comitente) e pagar o preço proporcional ao risco de revenda.",
        ],
        table: {
          headers: ["Tipo de Leilão", "Origem Real", "Impacto na FIPE", "Aceitação em Seguro"],
          rows: [
            ["Financeiro (Banco)", "Retomado por atraso de financiamento", "-12% a -18%", "Boa (geralmente 80% a 100% FIPE)"],
            ["Frota / Locadora", "Renovação de frota empresarial", "-8% a -15%", "Normal (checar desgaste de KM)"],
            ["Seguradora / Sinistro", "Colisão, enchente ou roubo recuperado", "-25% a -40%", "Restrita ou 70%–80% FIPE"],
          ],
        },
      },
      {
        heading: "Passo a passo antes de fechar negócio",
        paragraphs: [
          "Antes de visitar o carro, use o Raio-X Grátis do PlacaLivre para conferir FIPE, pontos crônicos e se o preço anunciado já está suspeitamente baixo. Se gostou do veículo e vai avançar para a compra, puxe o Dossiê Completo para confirmar leilão, sinistro, Renajud e histórico de KM.",
        ],
      },
    ],
    faqs: [
      {
        question: "Carro de leilão consta no documento (CRLV)?",
        answer:
          "Somente quando houve sinistro de média monta com necessidade de laudo CSV do Inmetro. Carros retomados por banco (leilão financeiro) normalmente não trazem nenhuma observação escrita no documento.",
      },
      {
        question: "Quanto vale um carro de leilão financeiro?",
        answer:
          "No mercado brasileiro de usados, compradores experientes e lojistas aplicam entre 12% e 18% de desconto sobre a Tabela FIPE, desde que a estrutura e a mecânica estejam íntegras.",
      },
      {
        question: "Consigo fazer seguro de carro com passagem por leilão?",
        answer:
          "Em leilão financeiro a maioria das seguradoras aceita (muitas vezes indenizando 80% a 100% da FIPE). Já em leilão de seguradora/média monta a aceitação é mais restrita e cara — sempre faça cotação na placa antes de pagar.",
      },
    ],
    relatedModelSlugs: ["jeep-renegade", "chevrolet-onix", "honda-civic"],
    relatedGuideSlugs: [
      "sinistro-pequena-media-grande-monta-diferenca",
      "laudo-cautelar-vs-consulta-online-placa",
      "olho-no-carro-alternativa-comparativo",
    ],
  },
  {
    slug: "consultar-placa-gratis-o-que-da-para-ver",
    title: "Consultar placa grátis: o que dá para ver sem pagar e o que exige birô oficial?",
    metaTitle: "Consultar Placa Grátis: o que aparece sem pagar [2026]",
    metaDescription:
      "Veja exatamente quais dados de um carro você consegue puxar grátis pela placa no Brasil (FIPE, crônicos, INMETRO, recall, TCO) e quais bases oficiais são tarifadas.",
    primaryKeyword: "consultar placa gratis",
    secondaryKeywords: [
      "puxar placa gratis",
      "consulta veicular gratuita",
      "o que da para ver pela placa de graca",
      "consultar carro pela placa",
    ],
    category: "Compra Segura",
    readTimeMin: 4,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Na consulta gratuita pela placa no Brasil é possível ver dados públicos e técnicos de alto valor: marca, modelo, ano, Tabela FIPE atual com curva de 12 meses, problemas crônicos do modelo, cesta de peças, consumo oficial INMETRO, recalls abertos no SENATRAN, decodificação de chassi (VIN) e cálculo de IPVA nos 27 estados. Já histórico de leilão, indício de sinistro, gravame B3, Renajud e multas completas dependem de birôs oficiais tarifados por consulta.",
    keyTakeaways: [
      "Você não precisa pagar R$ 65 para cada carro que olhar na OLX: filtre os 10 primeiros usando o Raio-X Grátis do PlacaLivre.",
      "Pague o Dossiê Completo apenas para o 1 ou 2 carros finalistas que passaram na sua triagem de preço, crônicos e conversa com o vendedor.",
      "No PlacaLivre, quando outra pessoa já consultou a placa e os dados fixos estão em cache, a entrega é instantânea.",
    ],
    sections: [
      {
        heading: "Comparativo transparente: Grátis vs Consulta Paga",
        paragraphs: [
          "Muitos sites prometem consulta '100% grátis' e, depois que você digita a placa, travam até a ficha técnica num paywall de R$ 64,90. No PlacaLivre separamos de forma clara o que custa zero (e por isso é 100% grátis) do que exige consulta tarifada em birôs.",
        ],
        table: {
          headers: ["Informação", "Raio-X Grátis (R$ 0)", "Checagem Jurídica", "Dossiê Completo"],
          rows: [
            ["FIPE atual + desvalorização 12 meses", "Incluso Grátis", "Incluso", "Incluso"],
            ["Problemas crônicos + cesta real de peças", "Incluso Grátis", "Incluso", "Incluso"],
            ["Consumo INMETRO + Recalls SENATRAN", "Incluso Grátis", "Incluso", "Incluso"],
            ["IPVA 27 UFs + Custo mensal real (TCO)", "Incluso Grátis", "Incluso", "Incluso"],
            ["Tradutor de Laudos PDF + Copiloto IA", "Incluso Grátis", "Incluso", "Incluso"],
            ["Roubo/Furto + Gravame + Renajud + BIN", "—", "Incluso (R$ 24,90)", "Incluso"],
            ["Leilão + Sinistro + Multas + Histórico KM", "—", "—", "Incluso (Assinatura R$ 49,90 ou Avulso R$ 54,90)"],
          ],
        },
      },
      {
        heading: "O que NENHUM site legal pode mostrar (LGPD)",
        paragraphs: [
          "Desconfie de sites ou robôs de Telegram que prometem CPF, telefone e endereço do dono pela placa. Pela Lei Geral de Proteção de Dados (LGPD), dados pessoais sensíveis do proprietário são protegidos. Consultas sérias mostram apenas a quantidade de proprietários e se houve dono Pessoa Jurídica (locadora/empresa), sem violar privacidade.",
        ],
      },
    ],
    faqs: [
      {
        question: "Preciso cadastrar cartão para usar o Raio-X Grátis?",
        answer:
          "Não. Você digita a placa (Mercosul ou antiga), cola um link da OLX/Webmotors ou escolhe o modelo e recebe o Raio-X completo imediatamente sem cadastrar cartão.",
      },
      {
        question: "Funciona para placa Mercosul e placa antiga cinza?",
        answer:
          "Sim. O PlacaLivre valida e converte automaticamente entre o formato antigo (ABC1234) e o padrão Mercosul (ABC1C34).",
      },
    ],
    relatedModelSlugs: ["chevrolet-onix", "hyundai-hb20", "volkswagen-polo"],
    relatedGuideSlugs: [
      "como-saber-se-o-carro-e-de-leilao-pela-placa",
      "tabela-fipe-pela-placa-como-consultar",
      "olho-no-carro-alternativa-comparativo",
    ],
  },
  {
    slug: "o-que-e-renajud-e-como-consultar-pela-placa",
    title: "O que é RENAJUD no carro e como consultar bloqueio judicial pela placa",
    metaTitle: "O que é RENAJUD e como consultar bloqueio judicial pela placa",
    metaDescription:
      "Entenda os 3 tipos de bloqueio RENAJUD (transferência, licenciamento e circulação), se pode comprar carro com Renajud e como consultar pela placa.",
    primaryKeyword: "o que e renajud e como consultar pela placa",
    secondaryKeywords: [
      "consultar renajud pela placa",
      "bloqueio judicial veiculo",
      "restricao judicial carro",
      "renajud circulacao",
    ],
    category: "Documentação & Justiça",
    readTimeMin: 4,
    updatedAt: "2026-12-18",
    citableAnswer:
      "RENAJUD é o sistema oficial do Conselho Nacional de Justiça (CNJ) integrado ao SENATRAN que permite a juízes inserir restrições judiciais em veículos por dívidas trabalhistas, fiscais, cíveis ou pensão. Um carro com bloqueio RENAJUD ativo NÃO consegue ser transferido no Detran e, no nível de circulação, pode ser apreendido em blitz policial.",
    keyTakeaways: [
      "Existem 3 níveis de RENAJUD: Restrição de Transferência, Restrição de Licenciamento e Restrição de Circulação (apreensão imediata).",
      "Nunca pague sinal ou assine recibo de carro com RENAJUD ativo — só o juiz do processo pode retirar a ordem via sistema.",
      "Você pode checar RENAJUD, Roubo/Furto e Gravame pela placa por R$ 24,90 na Checagem Jurídica do PlacaLivre.",
    ],
    sections: [
      {
        heading: "Os 3 níveis de gravidade do RENAJUD",
        paragraphs: [
          "Quando aparece 'Restrição Judicial / RENAJUD' num laudo ou consulta pela placa, o comprador precisa saber qual modalidade foi lançada pelo juiz:",
        ],
        table: {
          headers: ["Tipo de RENAJUD", "O que bloqueia", "Risco para o comprador"],
          rows: [
            ["Transferência", "Impede passar o carro para seu nome no Detran", "Alto — você paga e o bem continua no nome do devedor"],
            ["Licenciamento", "Impede emitir o CRLV-e anual", "Crítico — carro fica irregular para rodar"],
            ["Circulação (Penhora)", "Ordem de busca e apreensão em blitz/PRF", "Extremo — perda imediata do veículo na rua"],
          ],
        },
      },
      {
        heading: "Como consultar RENAJUD antes de fechar negócio",
        paragraphs: [
          "No Detran estadual, a consulta de restrições judiciais geralmente exige login Gov.br e o número do RENAVAM (que muitos vendedores só entregam na hora de fechar). Pela placa, a Checagem Jurídica do PlacaLivre consulta a base oficial em segundos e já traduz em português claro se há bloqueio ativo.",
        ],
      },
    ],
    faqs: [
      {
        question: "Posso comprar um carro com RENAJUD e tirar depois?",
        answer:
          "Não é recomendado. O desbloqueio depende de acordo ou quitação no processo judicial do antigo dono e de despacho do juiz — o que pode levar meses ou nunca acontecer se houver outras penhoras.",
      },
      {
        question: "RENAJUD aparece no Tradutor de Laudos grátis?",
        answer:
          "Sim. Se você já tem um laudo do Detran ou cautelar e não entendeu os códigos de restrição, cole o texto no Tradutor de Laudos grátis do PlacaLivre.",
      },
    ],
    relatedGuideSlugs: [
      "como-consultar-gravame-pela-placa",
      "golpe-do-intermediario-olx-webmotors-como-evitar",
    ],
  },
  {
    slug: "como-consultar-gravame-pela-placa",
    title: "Como consultar gravame pela placa e diferenciar Ativo de Baixado",
    metaTitle: "Consultar Gravame pela Placa: Ativo vs Baixado [Guia 2026]",
    metaDescription:
      "Saiba como descobrir se um carro está financiado pela placa, o que significa Gravame Baixado (falso positivo comum!) e como quitar com segurança.",
    primaryKeyword: "como consultar gravame pela placa",
    secondaryKeywords: [
      "gravame baixado e problema",
      "alienacao fiduciaria consulta placa",
      "saber se carro esta financiado pela placa",
      "gravame ativo",
    ],
    category: "Documentação & Justiça",
    readTimeMin: 4,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Gravame é o registro no Sistema Nacional de Gravames (SNG/B3) que indica que o veículo serve de garantia para um financiamento, consórcio ou leasing. 'Gravame Ativo' significa dívida ainda aberta com o banco (impede transferência até a quitação), enquanto 'Gravame Baixado' NÃO é problema — é um falso alarme comum que apenas indica que um financiamento antigo já foi 100% quitado.",
    keyTakeaways: [
      "Gravame BAIXADO não desvaloriza o carro e não impede transferência.",
      "Gravame ATIVO impede a transferência no Detran até que o banco envie a baixa eletrônica no SNG (prazo legal de até 10 dias após a quitação).",
      "Se o carro tiver gravame ativo, nunca transfira o valor total para a conta pessoal do vendedor: pague diretamente o boleto oficial de quitação emitido pelo banco.",
    ],
    sections: [
      {
        heading: "Gravame Ativo vs Baixado vs Alienação Fiduciária",
        paragraphs: [
          "Muita gente desiste de um carro excelente porque leu 'GRAVAME BAIXADO' ou 'HISTÓRICO DE ALIENAÇÃO FIDUCIÁRIA' num relatório cheio de siglas técnicas. Quase 70% dos carros seminovos no Brasil já foram financiados algum dia.",
        ],
        table: {
          headers: ["Status no Relatório", "Tradução em Português Claro", "Pode comprar?"],
          rows: [
            ["Nada Consta / Livre", "Sem financiamento registrado", "Sim — livre para transferir"],
            ["Gravame Baixado", "Já foi financiado no passado, mas está 100% quitado", "Sim — falso alarme comum"],
            ["Gravame Ativo", "Ainda existe financiamento aberto em banco/consórcio", "Só pagando direto o boleto de quitação do banco"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "Quanto tempo demora para baixar o gravame depois de quitar?",
        answer:
          "Pela resolução do CONTRAN, a instituição financeira tem até 10 dias úteis após a liquidação do contrato para comunicar eletronicamente a baixa do gravame no SNG.",
      },
      {
        question: "Dá para consultar gravame só pela placa?",
        answer:
          "Sim. Na Checagem Jurídica (R$ 24,90) ou no Dossiê Completo do PlacaLivre você verifica o status do gravame e o banco financiador apenas digitando a placa.",
      },
    ],
    relatedGuideSlugs: [
      "o-que-e-renajud-e-como-consultar-pela-placa",
      "chassi-remarcado-falso-positivo-no-laudo",
    ],
  },
  {
    slug: "chassi-remarcado-falso-positivo-no-laudo",
    title: "Chassi remarcado no laudo: quando é falso positivo e quando desvaloriza?",
    metaTitle: "Chassi Remarcado (REM): Falso Positivo, Seguro e Valor [2026]",
    metaDescription:
      "Entenda por que alguns relatórios marcam 'chassi remarcado' por erro de interpretação, quando realmente existe sigla REM no documento e o impacto real no preço.",
    primaryKeyword: "chassi remarcado falso positivo",
    secondaryKeywords: [
      "carro chassi remarcado vale a pena",
      "chassi rem desvalorizacao",
      "tradutor de laudo cautelar",
      "decodificar chassi vin",
    ],
    category: "Documentação & Justiça",
    readTimeMin: 4,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Um veículo só tem chassi realmente remarcado quando a sigla 'REM' aparece gravada após os 17 dígitos no assoalho/compartimento e no campo de observações do CRLV (normalmente após furto recuperado ou corrosão por maresia). Relatórios automatizados às vezes geram falso positivo por diferença de padrão de gravação de fábrica ou etiqueta substituída — sempre confirme fisicamente e valide o VIN antes de descartar o carro.",
    keyTakeaways: [
      "Chassi remarcado verdadeiro (REM) costuma desvalorizar 20% a 30% e restringir várias seguradoras.",
      "Ferrugem em carros de cidade litorânea é uma causa legítima de remarcação autorizada pelo Detran, mas ainda assim exige laudo e desconto na revenda.",
      "Use o Decodificador de Chassi (VIN) grátis do PlacaLivre para conferir fabricante, país e ano-modelo real nos 17 dígitos.",
    ],
    sections: [
      {
        heading: "Como diferenciar falso positivo de remarcação real",
        paragraphs: [
          "Peça ao vendedor uma foto nítida do número do chassi gravado no metal (o PlacaLivre mostra exatamente onde fica o localizador de chassi e motor para cada modelo) e compare dígito por dígito com os vidros, etiqueta da coluna da porta e CRLV-e.",
          "Se não houver a sigla REM no documento e a gravação original estiver íntegra sem lixamento ou solda ao redor, trata-se de falso alerta de base de dados.",
        ],
      },
    ],
    faqs: [
      {
        question: "Posso fazer seguro de carro com chassi remarcado?",
        answer:
          "Algumas seguradoras recusam e outras aceitam cobrindo 70% a 80% da FIPE. Faça uma cotação com seu corretor informando expressamente que o chassi é REM antes de pagar.",
      },
    ],
    relatedGuideSlugs: [
      "como-consultar-gravame-pela-placa",
      "laudo-cautelar-vs-consulta-online-placa",
    ],
  },
  {
    slug: "sinistro-pequena-media-grande-monta-diferenca",
    title: "Sinistro Pequena, Média e Grande Monta: diferença, seguro e tabela FIPE",
    metaTitle: "Pequena, Média e Grande Monta: diferenças, seguro e revenda",
    metaDescription:
      "Guia simples sobre a classificação de danos do CONTRAN (Pequena, Média e Grande Monta): o que aparece no documento, o que pode rodar e qual desconto exigir.",
    primaryKeyword: "sinistro pequena media grande monta diferenca",
    secondaryKeywords: [
      "carro media monta pode fazer seguro",
      "grande monta pode rodar",
      "consultar sinistro pela placa",
      "o que e sinistro recuperado",
    ],
    category: "Leilão & Sinistro",
    readTimeMin: 5,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Pela Resolução do CONTRAN, 'Pequena Monta' envolve danos leves sem restrição no documento; 'Média Monta' exige reparo estrutural, vistoria do Inmetro (CSV) e deixa a observação permanente 'Sinistro Recuperado' no CRLV; já 'Grande Monta' é perda total irrecuperável — o carro recebe baixa definitiva no Detran e NÃO pode mais circular em vias públicas.",
    keyTakeaways: [
      "Pequena Monta: sem bloqueio no Detran e sem marca no CRLV, mas pode constar em histórico de seguradora.",
      "Média Monta: exige laudo CSV do Inmetro, desvaloriza 25% a 35% na FIPE e tem seguro restrito.",
      "Grande Monta: sucata — proibido circular ou transferir; jamais compre para rodar.",
    ],
    sections: [
      {
        heading: "Tabela comparativa oficial das 3 montas",
        paragraphs: [
          "Entender em qual classificação o sinistro foi enquadrado evita comprar um carro maquiado pagando preço de carro íntegro.",
        ],
        table: {
          headers: ["Classificação", "Pode circular?", "Marca no CRLV", "Desconto típico vs FIPE"],
          rows: [
            ["Pequena Monta", "Sim", "Não aparece no CRLV", "0% a -10% (se bem reparado)"],
            ["Média Monta", "Sim, após CSV Inmetro", "Sim: 'Sinistro Recuperado'", "-25% a -35%"],
            ["Grande Monta", "NÃO (Sucata)", "Baixa definitiva no Detran", "Não comprar para uso"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "É possível tirar a observação 'Sinistro Recuperado' do documento?",
        answer:
          "Não. Uma vez classificado como Média Monta no RENAVAM, a anotação de sinistro recuperado acompanha o histórico do veículo de forma permanente.",
      },
      {
        question: "Como descobrir se o carro teve indício de sinistro pela placa?",
        answer:
          "No Dossiê Completo do PlacaLivre você consulta indício de sinistro, passagem por leilão de seguradora e score de risco pela placa.",
      },
    ],
    relatedGuideSlugs: [
      "como-saber-se-o-carro-e-de-leilao-pela-placa",
      "laudo-cautelar-vs-consulta-online-placa",
    ],
  },
  {
    slug: "como-descobrir-quilometragem-adulterada",
    title: "Como descobrir se a quilometragem do carro foi adulterada (KM voltada)",
    metaTitle: "Como saber se a quilometragem foi adulterada (KM voltada)",
    metaDescription:
      "Aprenda os 6 sinais físicos e digitais para detectar KM voltada em carros usados antes de comprar, incluindo scanner OBD2 e linha do tempo pela placa.",
    primaryKeyword: "como descobrir quilometragem adulterada",
    secondaryKeywords: [
      "como saber se a km foi voltada",
      "consultar historico de km pela placa",
      "adulteracao de odometro",
    ],
    category: "Compra Segura",
    readTimeMin: 5,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Para descobrir se a quilometragem de um carro foi adulterada (KM voltada), combine 3 verificações: (1) puxar o histórico cumulativo de KM pela placa (registros de vistorias, anúncios anteriores e revisões); (2) passar um scanner OBD2 avançado para comparar a KM do painel com os módulos de câmbio, ABS e airbag; e (3) checar desgaste físico de pedais, volante, banco do motorista e data DOT dos pneus.",
    keyTakeaways: [
      "Um carro brasileiro roda em média 12.000 a 18.000 km por ano. Um carro 2019 com 32.000 km sem notas de revisão é alerta amarelo imediato.",
      "Verifique o selo DOT na lateral dos pneus (4 dígitos: semana e ano). Pneus de 2024 num carro que diz ter '30 mil km' indicam que o jogo original já acabou antes da hora.",
      "O Dossiê Completo do PlacaLivre cruza automaticamente o histórico de KM e dispara alerta vermelho se detectar regressão.",
    ],
    sections: [
      {
        heading: "Checklist rápido de 6 sinais de KM voltada",
        paragraphs: [
          "Mesmo quando o golpista altera o painel digital, ele raramente consegue apagar todos os vestígios mecânicos e digitais:",
        ],
        bullets: [
          "Histórico de placa/anúncios anteriores: se há 1 ano o carro foi anunciado com 115.000 km e hoje marca 64.000 km, a fraude está provada.",
          "Scanner em módulos secundários: câmbio automático, módulo de injeção e ABS guardam registros independentes de hodômetro.",
          "Pedais, volante e manopla lisos ou recém-trocados em carros abaixo de 60.000 km.",
          "Etiqueta de troca de óleo no para-brisa ou histórico de manutenção no manual carimbado.",
          "Discos de freio com rebarba funda demais para a quilometragem exibida.",
          "Cinto de segurança desfiado e espuma lateral do banco do motorista cedida.",
        ],
      },
    ],
    faqs: [
      {
        question: "Voltar quilometragem é crime no Brasil?",
        answer:
          "Sim. A adulteração de hodômetro configura estelionato (art. 171 do Código Penal) e infração ao Código de Defesa do Consumidor, dando direito à devolução do dinheiro ou abatimento do preço.",
      },
    ],
    relatedModelSlugs: ["toyota-corolla", "chevrolet-onix", "fiat-strada"],
    relatedGuideSlugs: [
      "laudo-cautelar-vs-consulta-online-placa",
      "golpe-do-intermediario-olx-webmotors-como-evitar",
    ],
  },
  {
    slug: "tabela-fipe-pela-placa-como-consultar",
    title: "Consultar Tabela FIPE pela placa grátis + curva de desvalorização 12 meses",
    metaTitle: "Consultar Tabela FIPE pela Placa Grátis [Atualizada 2026]",
    metaDescription:
      "Veja como puxar a Tabela FIPE exata pela placa grátis, interpretar a curva de desvalorização de 12 meses e calcular o preço justo de negociação.",
    primaryKeyword: "tabela fipe pela placa",
    secondaryKeywords: [
      "consultar fipe pela placa gratis",
      "valor fipe pela placa",
      "desvalorizacao fipe 12 meses",
    ],
    category: "Compra Segura",
    readTimeMin: 4,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Você pode consultar a Tabela FIPE pela placa gratuitamente no PlacaLivre: o sistema identifica marca, modelo, versão e ano-modelo do veículo, cruza com a tabela FIPE oficial do mês vigente e exibe ainda a curva de desvalorização dos últimos 12 meses e o preço justo sugerido considerando eventuais alertas ou manutenções pendentes.",
    keyTakeaways: [
      "A Tabela FIPE é uma média nacional de anúncios — carros com revisões em concessionária e baixa KM podem valer até 5% acima; carros com leilão, pneus gastos ou pendências devem ser negociados bem abaixo.",
      "Carros de alta liquidez (Corolla, Hilux, Strada, Onix, HR-V) costumam desvalorizar menos de 6% ao ano.",
      "No PlacaLivre, a FIPE já entra automaticamente no cálculo do IPVA do seu estado e do custo mensal real (TCO).",
    ],
    sections: [
      {
        heading: "Por que olhar só a FIPE do mês pode enganar",
        paragraphs: [
          "Dois carros com a mesma Tabela FIPE de R$ 80.000 podem ter custos completamente diferentes no seu bolso. Um pode pagar R$ 3.200 de IPVA em SP e gastar R$ 850/mês de combustível, enquanto outro tem seguro caro ou defeito crônico de R$ 9.000 no câmbio.",
          "Por isso, ao puxar a placa grátis no PlacaLivre, você recebe a FIPE junto com o Custo Real Mensal (TCO) dos 27 estados, cesta de peças e consumo oficial do INMETRO.",
        ],
      },
    ],
    faqs: [
      {
        question: "Com que frequência a Tabela FIPE atualiza?",
        answer:
          "A Fundação Instituto de Pesquisas Econômicas atualiza os preços no 1º dia útil de cada mês. O PlacaLivre sincroniza mensalmente via BrasilAPI/FIPE.",
      },
    ],
    relatedModelSlugs: ["toyota-corolla", "fiat-strada", "hyundai-hb20"],
    relatedGuideSlugs: ["consultar-placa-gratis-o-que-da-para-ver"],
  },
  {
    slug: "golpe-do-intermediario-olx-webmotors-como-evitar",
    title: "Golpe do intermediário na OLX e Webmotors: 7 sinais e como se blindar",
    metaTitle: "Golpe do Intermediário (OLX/Webmotors): 7 Sinais e Como Evitar",
    metaDescription:
      "Entenda como funciona o golpe do falso intermediário na compra de carros na OLX e Webmotors e siga 5 regras de ouro para nunca perder dinheiro no Pix.",
    primaryKeyword: "golpe do intermediario olx webmotors",
    secondaryKeywords: [
      "golpe venda carro olx",
      "como nao cair em golpe comprando carro usado",
      "golpe do pix carro usado",
    ],
    category: "Compra Segura",
    readTimeMin: 5,
    updatedAt: "2026-12-18",
    citableAnswer:
      "No golpe do intermediário (ou golpe do anúncio clonado), o estelionatário copia fotos de um anúncio real, anuncia o carro 15% a 30% abaixo da FIPE e conversa ao mesmo tempo com o dono verdadeiro e com o comprador — pedindo que ambos 'não falem de valores' na visita. A regra de ouro que elimina 100% desse golpe é simples: só transfira o Pix para a conta bancária no MESMO CPF/CNPJ que consta no CRLV-e do veículo.",
    keyTakeaways: [
      "Sinal #1: preço 20% a 30% abaixo da FIPE com urgência ('viagem', 'dívida', 'divórcio').",
      "Sinal #2: o anunciante diz que o carro está com um 'parente, cunhado ou ex-funcionário' e pede para não falar de preço na hora da visita.",
      "Regra inviolável: confirme o RG do proprietário pessoalmente junto com o CRLV-e e faça o Pix EXCLUSIVAMENTE para o CPF/CNPJ do dono do carro.",
    ],
    sections: [
      {
        heading: "Os 7 sinais clássicos do golpe do intermediário",
        paragraphs: [
          "Esse é o golpe mais frequente do mercado brasileiro de usados. Use o Detector de Cilada em Anúncios grátis do PlacaLivre antes mesmo de chamar no WhatsApp.",
        ],
        bullets: [
          "Anúncio com preço muito abaixo da Tabela FIPE sem explicação plausível.",
          "Anunciante pede para conversar fora da plataforma rapidamente e muda a história sobre quem vai mostrar o carro.",
          "Pedido explícito: 'não comenta o valor que fechamos com meu primo/mecânico porque devo um dinheiro a ele'.",
          "Conta bancária para receber o Pix está em nome de terceiro, empresa aleatória ou 'advogado'.",
          "Pressão por 'sinal de R$ 1.000 a R$ 3.000 para segurar o carro' antes da vistoria.",
          "Fotos com fundo desfocado, print de tela de celular ou placa tampada com recusa em informar a placa.",
          "Recusa em assinar a ATPV-e pelo app Carteira Digital de Trânsito (CDT) na frente do comprador.",
        ],
      },
    ],
    faqs: [
      {
        question: "Como testar um anúncio da OLX ou Webmotors antes de ir ver o carro?",
        answer:
          "Cole o link ou texto do anúncio na aba 'Link / Texto de Anúncio' do PlacaLivre. Nossa ferramenta cruza automaticamente o preço pedido contra a FIPE e detecta termos de risco.",
      },
    ],
    relatedGuideSlugs: [
      "consultar-placa-gratis-o-que-da-para-ver",
      "como-descobrir-quilometragem-adulterada",
    ],
  },
  {
    slug: "laudo-cautelar-vs-consulta-online-placa",
    title: "Laudo cautelar presencial vs consulta online pela placa: qual fazer primeiro?",
    metaTitle: "Laudo Cautelar vs Consulta Online pela Placa: Qual Fazer?",
    metaDescription:
      "Compare laudo cautelar presencial (R$ 250–450) e consulta online pela placa (R$ 0–54,90): o que cada um descobre e qual a ordem inteligente para economizar.",
    primaryKeyword: "laudo cautelar vs consulta online placa",
    secondaryKeywords: [
      "vistoria cautelar vale a pena",
      "diferenca laudo cautelar e consulta placa",
      "consulta online substitui laudo cautelar",
    ],
    category: "Comparativos",
    readTimeMin: 4,
    updatedAt: "2026-12-18",
    citableAnswer:
      "A consulta online pela placa e o laudo cautelar presencial são complementares, não substitutos. A ordem mais econômica é: (1) filtrar anúncios com o Raio-X Grátis do PlacaLivre (R$ 0); (2) puxar o Dossiê Completo online (R$ 49,90–54,90) para descartar carros com leilão, sinistro, Renajud ou KM voltada antes de sair de casa; e (3) fazer o laudo cautelar presencial (R$ 250–450) apenas no carro finalista escolhido para checar pintura, longarinas e soldas.",
    keyTakeaways: [
      "Fazer laudo cautelar em 3 carros errados custa mais de R$ 1.000; filtrar online antes economiza tempo e dinheiro.",
      "A consulta online descobre o histórico documental (leilão, sinistro, gravame, Renajud, multas, KM). O laudo presencial descobre batidas sem seguro reparadas por fora.",
      "Já tem um laudo cautelar com apontamentos? Use o Tradutor de Laudos grátis do PlacaLivre para identificar falsos positivos.",
    ],
    sections: [
      {
        heading: "O que cada ferramenta enxerga",
        paragraphs: [
          "Veja onde cada etapa atua para você ter 100% de blindagem gastando o mínimo possível:",
        ],
        table: {
          headers: ["Verificação", "Raio-X Grátis", "Dossiê Online PlacaLivre", "Laudo Cautelar Presencial"],
          rows: [
            ["FIPE, crônicos, peças, IPVA e TCO", "Sim (Grátis)", "Sim", "Não"],
            ["Leilão, Sinistro, Gravame, Renajud, Multas", "—", "Sim (instantâneo)", "Sim (via birô)"],
            ["Espessura de pintura, longarina, solda, vidros", "Checklist IA grátis", "Checklist IA grátis", "Sim (medição física)"],
            ["Custo médio no Brasil", "R$ 0,00", "R$ 49,90/mês ou R$ 54,90", "R$ 250 a R$ 450 por carro"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "A consulta online detecta batida que nunca foi acionada no seguro?",
        answer:
          "Não. Se o antigo dono bateu e consertou particularmente fora da seguradora, nenhum banco de dados terá registro — é exatamente aí que entram o Copiloto Presencial do PlacaLivre e a vistoria cautelar física.",
      },
    ],
    relatedGuideSlugs: [
      "como-saber-se-o-carro-e-de-leilao-pela-placa",
      "chassi-remarcado-falso-positivo-no-laudo",
    ],
  },
  {
    slug: "carros-com-correia-banhada-a-oleo-cuidados",
    title: "Carros com correia banhada a óleo no Brasil (Onix, Tracker, Ka): riscos e cuidados",
    metaTitle: "Correia Banhada a Óleo (Onix, Tracker, Ka): Riscos e Como Checar",
    metaDescription:
      "Quais carros no Brasil usam correia dentada banhada a óleo, por que o óleo errado esfarela a correia e como inspecionar antes de comprar usado.",
    primaryKeyword: "carros com correia banhada a oleo cuidados",
    secondaryKeywords: [
      "onix correia banhada a oleo problema",
      "ford ka 1.0 correia banhada a oleo",
      "tracker correia banhada a oleo",
      "como saber se correia banhada a oleo esta boa",
    ],
    category: "Compra Segura",
    readTimeMin: 5,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Os carros mais populares no Brasil equipados com correia dentada banhada a óleo são Chevrolet Onix/Onix Plus 1.0 (aspirado e turbo a partir de 2020), Chevrolet Tracker 1.0/1.2 Turbo, Chevrolet Montana 1.2 Turbo, Ford Ka 1.0 3 cilindros (2015–2021) e Peugeot 208 1.2 PureTech. O sistema é durável SOMENTE quando usa o lubrificante exato homologado (ex.: Dexos 1 Gen 3 na GM) — óleo fora da especificação degrada a borracha e entope o pescador de óleo, podendo fundir o motor (reparo de R$ 6.000 a R$ 15.000).",
    keyTakeaways: [
      "Exija notas fiscais das trocas de óleo comprovando a especificação exata (GM Dexos 1 Gen 3 5W-30 ou Ford WSS-M2C948-B 5W-20).",
      "Se o vendedor não tiver histórico comprovado de óleo, negocie R$ 2.500 a R$ 3.500 de desconto para trocar a correia preventivamente e limpar o cárter assim que comprar.",
      "Verifique todos os pontos crônicos de cada modelo gratuitamente no catálogo do PlacaLivre.",
    ],
    sections: [
      {
        heading: "Principais modelos no Brasil e o que exigir na compra",
        paragraphs: [
          "A correia banhada a óleo não torna o carro proibido, mas muda completamente a rigidez na hora de checar a manutenção do dono anterior:",
        ],
        table: {
          headers: ["Modelo", "Motor", "Óleo Obrigatório", "Custo Troca Preventiva"],
          rows: [
            ["Chevrolet Onix / Plus (2020+)", "1.0 / 1.0 Turbo CSS Prime", "5W-30 Dexos 1 Gen 3", "R$ 2.200 – R$ 3.400"],
            ["Chevrolet Tracker (2020+)", "1.0 / 1.2 Turbo", "5W-30 Dexos 1 Gen 3", "R$ 2.400 – R$ 3.600"],
            ["Ford Ka (2015–2021)", "1.0 Ti-VCT 3 cil.", "5W-20 WSS-M2C948-B", "R$ 2.000 – R$ 3.200"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "Qual o sintoma inicial de degradação da correia banhada a óleo?",
        answer:
          "Luz de pressão de óleo piscando em marcha lenta, pedal de freio duro (bomba de vácuo entupida por fiapos de borracha) e alerta de falha de pressão no scanner.",
      },
    ],
    relatedModelSlugs: ["chevrolet-onix", "chevrolet-tracker", "ford-ka"],
    relatedGuideSlugs: ["como-descobrir-quilometragem-adulterada"],
  },
  {
    slug: "olho-no-carro-alternativa-comparativo",
    title: "Alternativa à Olho no Carro: comparativo de preços, recursos grátis e consultas [2026]",
    metaTitle: "Alternativa à Olho no Carro: Comparativo Completo de Preços [2026]",
    metaDescription:
      "Compare PlacaLivre vs Olho no Carro, Carcheck, AnyCar e Checkauto: preço da consulta completa, ferramentas 100% grátis, tradução em português claro e assinatura.",
    primaryKeyword: "alternativa olho no carro",
    secondaryKeywords: [
      "olho no carro preco",
      "olho no carro vale a pena",
      "melhor site consultar placa",
      "concorrentes olho no carro",
    ],
    category: "Comparativos",
    readTimeMin: 5,
    updatedAt: "2026-12-18",
    citableAnswer:
      "Enquanto a Olho no Carro cobra R$ 64,90 por uma única consulta completa (e R$ 45,90 na essencial), o PlacaLivre oferece gratuitamente o Raio-X Completo (FIPE, curva de 12 meses, problemas crônicos, cesta de peças, INMETRO, recalls, TCO nos 27 estados, Tradutor de Laudos PDF e Copiloto de Vistoria IA) e cobra R$ 49,90/mês no Clube Caçador (com 1 Dossiê Completo + 1 Jurídica + monitoramento) ou R$ 54,90 no avulso via Pix.",
    keyTakeaways: [
      "Todos os grandes sites do Brasil consultam as mesmas fontes oficiais de birôs (leilão, sinistro, BIN, SNG, Renajud) — o que muda é o preço cobrado e como os dados são explicados.",
      "O PlacaLivre traduz automaticamente todo jargão de despachante com o Semáforo de Compra (Verde/Amarelo/Vermelho) e caçador de falsos positivos.",
      "A economia é imediata tanto no avulso (R$ 54,90 vs R$ 64,90) quanto na assinatura mensal (R$ 49,90 com 2 consultas + garagem) e no plano Lojista Pro.",
    ],
    sections: [
      {
        heading: "Comparativo direto de preços no Brasil (2026)",
        paragraphs: [
          "Confira lado a lado quanto custa a consulta veicular completa nos principais sites brasileiros:",
        ],
        table: {
          headers: ["Plataforma", "Consulta Completa", "Consulta Jurídica/Essencial", "Ferramentas Grátis Reais"],
          rows: [
            ["PlacaLivre", "R$ 49,90/mês (Clube) ou R$ 54,90 avulso", "R$ 24,90", "Raio-X, FIPE 12m, Crônicos, TCO 27 UFs, Tradutor Laudo, Copiloto IA"],
            ["Olho no Carro", "R$ 64,90", "R$ 45,90", "Consulta básica limitada"],
            ["Trakcar", "R$ 77,90 (promo R$ 64,90)", "R$ 34,90+", "Limitadas"],
            ["AnyCar", "R$ 59,90", "R$ 29,90+", "Limitadas"],
            ["Carcheck Brasil", "R$ 58,90", "R$ 52,90 (Segura)", "Limitadas"],
          ],
        },
      },
    ],
    faqs: [
      {
        question: "Por que o PlacaLivre consegue ser mais barato que a Olho no Carro?",
        answer:
          "Usamos cache inteligente em 3 camadas (dados fixos e históricos confirmados não são recomprados à toa nos birôs) e IA na nuvem de baixíssimo custo, repassando a economia em preços menores e ferramentas grátis.",
      },
      {
        question: "Posso cancelar a assinatura do Clube Caçador depois de comprar meu carro?",
        answer:
          "Sim. Não existe fidelidade — você cancela em 1 clique no portal oficial da Stripe dentro de Minha Conta, ou pode pagar avulso no Pix se preferir.",
      },
    ],
    relatedModelSlugs: ["chevrolet-onix", "toyota-corolla", "jeep-renegade"],
    relatedGuideSlugs: [
      "consultar-placa-gratis-o-que-da-para-ver",
      "como-saber-se-o-carro-e-de-leilao-pela-placa",
      "laudo-cautelar-vs-consulta-online-placa",
    ],
  },
];

export function findSeoGuideBySlug(slug: string): SeoGuideArticle | undefined {
  return SEO_GUIDES.find((g) => g.slug === slug);
}
