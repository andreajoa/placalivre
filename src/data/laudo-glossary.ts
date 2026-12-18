export interface GlossaryEntry {
  term: string;
  aliases: string[];
  severity: "VERDE" | "AMARELO" | "VERMELHO";
  likelyFalsePositive?: boolean;
  plainTitle: string;
  plainExplanation: string;
  marketImpact: string;
  questionToSeller: string;
  discountSuggestionPct: number;
}

export const LAUDO_GLOSSARY: GlossaryEntry[] = [
  {
    term: "RENAJUD",
    aliases: ["bloqueio judicial", "restricao judicial", "penhora judicial", "impedimento judicial"],
    severity: "VERMELHO",
    plainTitle: "Carro bloqueado na Justiça (não dá para transferir)",
    plainExplanation:
      "Um juiz travou esse carro por causa de uma dívida ou processo do dono atual (trabalhista, pensão, banco ou cível). Mesmo pagando o vendedor, você não consegue passar o documento para o seu nome e o carro pode até ser apreendido em blitz.",
    marketImpact: "Alto risco de perder o carro e o dinheiro. Nunca pague sinal antes da baixa judicial.",
    questionToSeller: "Qual o número do processo desse bloqueio e quando o advogado vai protocolar a baixa no Detran?",
    discountSuggestionPct: 100,
  },
  {
    term: "GRANDE MONTA",
    aliases: ["perda total", "pt", "sinistro integral", "irrecuperavel", "sucata"],
    severity: "VERMELHO",
    plainTitle: "Batida gravíssima — perda total (estrutura comprometida)",
    plainExplanation:
      "O carro sofreu um acidente tão sério que o conserto superou 75% do valor dele. Em geral é baixado como sucata e não deveria voltar a rodar legalmente.",
    marketImpact: "Praticamente sem seguro e revenda quase impossível.",
    questionToSeller: "Por que esse carro tem registro de grande monta/perda total no histórico?",
    discountSuggestionPct: 45,
  },
  {
    term: "MEDIA MONTA",
    aliases: ["média monta", "sinistro recuperado", "csv", "certificado de seguranca veicular"],
    severity: "VERMELHO",
    plainTitle: "Sinistro de Média Monta (consta 'Sinistro' no documento)",
    plainExplanation:
      "O carro sofreu batida moderada/forte com boletim de ocorrência e precisou passar por vistoria do Inmetro (CSV) para voltar a rodar. Fica gravado permanentemente no documento (CRLV).",
    marketImpact: "Desvaloriza 25% a 35% abaixo da FIPE e muitas seguradoras recusam ou cobrem só 70%–80% da FIPE.",
    questionToSeller: "Você tem as fotos da batida, a nota das peças trocadas e o laudo CSV do Inmetro?",
    discountSuggestionPct: 30,
  },
  {
    term: "PEQUENA MONTA",
    aliases: ["dano de pequena monta", "sinistro leve"],
    severity: "AMARELO",
    plainTitle: "Batida leve registrada (não suja o documento)",
    plainExplanation:
      "Houve ocorrência leve (para-choque, farol, lataria sem mexer em longarina/estrutura). Não aparece no CRLV, mas aparece em histórico de seguradoras.",
    marketImpact: "Desvalorização leve (5% a 10% se bem reparado). Seguro normalmente aceita.",
    questionToSeller: "Qual peça foi trocada nessa ocorrência leve? Posso medir a espessura da tinta na vistoria?",
    discountSuggestionPct: 7,
  },
  {
    term: "LEILAO DE SEGURADORA",
    aliases: ["leilão seguradora", "comitente seguradora", "porto seguro leilao", "bradesco leilao", "allianz leilao", "tokio marine"],
    severity: "VERMELHO",
    plainTitle: "Passou por leilão de seguradora (batida, enchente ou roubo recuperado)",
    plainExplanation:
      "A seguradora indenizou o antigo dono e vendeu o carro em leilão. Pode ter sido batida forte, alagamento ou roubo/furto recuperado depois da indenização.",
    marketImpact: "Desvaloriza 20% a 35% na FIPE. Muitas seguradoras recusam ou pagam tabela reduzida.",
    questionToSeller: "Você tem as fotos originais do pátio do leilão para provar o motivo (batida, alagamento ou roubo)?",
    discountSuggestionPct: 28,
  },
  {
    term: "LEILAO FINANCEIRO",
    aliases: ["leilão financeira", "banco pan", "bv financeira", "santander leilao", "itau leilao", "busca e apreensao", "retomado de financiamento"],
    severity: "AMARELO",
    plainTitle: "Leilão de banco (ex-dono deixou de pagar parcela — não foi batida)",
    plainExplanation:
      "O banco tomou o carro por falta de pagamento e leiloou. Mecanicamente o carro pode estar perfeito, mas o carimbo de leilão fica no histórico de consulta.",
    marketImpact: "Desvaloriza 12% a 20% na revenda. Seguro costuma aceitar (às vezes com 80%–90% da FIPE).",
    questionToSeller: "O preço já está com desconto de leilão financeiro? Posso fazer vistoria cautelar para confirmar que nunca bateu?",
    discountSuggestionPct: 15,
  },
  {
    term: "LEILAO DE FROTA",
    aliases: ["desmobilizacao de frota", "locadora", "localiza", "movida", "unidas", "frota corporativa"],
    severity: "AMARELO",
    plainTitle: "Ex-carro de locadora ou frota de empresa",
    plainExplanation:
      "Veículo usado por empresa ou locadora e vendido na renovação da frota. Costuma ter revisões em dia, mas rodou mais rápido e passou por vários motoristas.",
    marketImpact: "Desvalorização moderada (5% a 12%). Aceito normalmente em seguro.",
    questionToSeller: "As notas das revisões de frota acompanham o carro? Podemos checar desgaste de embreagem/suspensão?",
    discountSuggestionPct: 8,
  },
  {
    term: "GRAVAME ATIVO",
    aliases: ["alienacao fiduciaria", "alienação fiduciária", "arrendamento mercantil", "financiamento ativo", "reserva de dominio"],
    severity: "AMARELO",
    plainTitle: "Carro ainda está financiado (alienado ao banco)",
    plainExplanation:
      "O carro ainda pertence legalmente ao banco até o financiamento ser quitado. Dá para comprar, mas você precisa pagar direto o boleto de quitação do banco e aguardar a baixa do gravame (2 a 5 dias úteis) antes de transferir.",
    marketImpact: "Seguro aceita normalmente; risco só existe se você pagar o vendedor em vez de quitar o banco.",
    questionToSeller: "Qual o valor exato de quitação hoje no app do banco? Posso pagar o boleto de quitação direto no ato da compra?",
    discountSuggestionPct: 0,
  },
  {
    term: "GRAVAME BAIXADO",
    aliases: ["baixa de gravame", "financiamento quitado", "sem gravame ativo"],
    severity: "VERDE",
    likelyFalsePositive: true,
    plainTitle: "Financiamento antigo já foi 100% quitado (Falso Alarme comum!)",
    plainExplanation:
      "Muita gente se assusta ao ler a palavra 'Gravame' no laudo, mas 'Baixado/Quitado' significa apenas que o carro já foi financiado um dia e hoje está totalmente livre.",
    marketImpact: "Zero impacto negativo no preço ou seguro.",
    questionToSeller: "Nenhuma pendência aqui — apenas confirme se o documento atual já saiu sem a observação de alienação.",
    discountSuggestionPct: 0,
  },
  {
    term: "CHASSI REMARCADO",
    aliases: ["remarcacao de chassi", "chassi rem", "rem"],
    severity: "VERMELHO",
    likelyFalsePositive: true,
    plainTitle: "Atenção: verifique se é Remarcado REAL (REM) ou Falso Positivo de cadastro!",
    plainExplanation:
      "Chassi realmente remarcado (sigla REM no documento) acontece após roubo/furto com raspagem ou ferrugem severa e desvaloriza 25%–35%. PORÉM, muitos laudos privados geram FALSO POSITIVO confundindo o campo técnico antigo 'Tipo de Chassi: Normal/Remarcado' da BIN. Sempre confira no CRLV físico e no Detran oficial antes de desistir!",
    marketImpact: "Se for REM real: desvaloriza ~30% e dificulta seguro. Se for falso positivo: impacto zero.",
    questionToSeller: "No documento oficial (CDT/CRLV) aparece a sigla REM no campo de observações ou chassi?",
    discountSuggestionPct: 25,
  },
  {
    term: "COMUNICACAO DE VENDA",
    aliases: ["comunicação de venda", "intencao de venda", "atpv-e emitida"],
    severity: "AMARELO",
    likelyFalsePositive: true,
    plainTitle: "O dono anterior já avisou o Detran que vendeu o carro",
    plainExplanation:
      "O proprietário anterior comunicou a venda para o comprador atual (frequentemente uma loja ou revendedor). Se quem está te vendendo não transferiu para o nome dele ainda, existe risco de dupla transferência ou multa por atraso.",
    marketImpact: "Não desvaloriza o carro, mas exige cuidado documental no cartório/CDT.",
    questionToSeller: "A comunicação de venda está em seu nome ou da loja? O recibo (ATPV-e) já está pronto para transferir direto para mim?",
    discountSuggestionPct: 0,
  },
  {
    term: "ROUBO E FURTO ATIVO",
    aliases: ["queixa de roubo", "alerta de furto", "veiculo roubado", "ocorrencia ativa de furto"],
    severity: "VERMELHO",
    plainTitle: "PERIGO MÁXIMO: Alerta ativo de Roubo ou Furto",
    plainExplanation:
      "Consta boletim de ocorrência ativo na polícia. Comprar esse carro configura crime de receptação e o veículo será apreendido imediatamente.",
    marketImpact: "NÃO COMPRE em hipótese alguma.",
    questionToSeller: "Não negocie — encerre o contato imediatamente.",
    discountSuggestionPct: 100,
  },
  {
    term: "ROUBO E FURTO RECUPERADO",
    aliases: ["historico de roubo", "roubo baixado", "devolvido ao proprietario"],
    severity: "AMARELO",
    plainTitle: "Já foi roubado/furtado no passado e recuperado pela polícia",
    plainExplanation:
      "O carro hoje não tem bloqueio ativo, pois foi recuperado e devolvido. Ainda assim, vale fazer vistoria cautelar para checar se o chassi, motor e vidros continuam originais (sem clonagem ou remarcação).",
    marketImpact: "Desvalorização leve a moderada (8% a 15%). Algumas seguradoras pedem vistoria prévia rigorosa.",
    questionToSeller: "Esse carro foi recuperado sem remarcação de chassi? Posso fazer laudo cautelar presencial?",
    discountSuggestionPct: 10,
  },
  {
    term: "INDICIO DE SINISTRO",
    aliases: ["indício de sinistro", "alerta de sinistro", "ocorrencia em seguradora"],
    severity: "VERMELHO",
    plainTitle: "Passagem registrada em base de sinistros de seguradora",
    plainExplanation:
      "Alguma seguradora registrou acionamento de sinistro relevante (indenização integral ou reparo de alto valor). Mesmo que não conste no documento físico, bancos e seguradoras enxergam esse alerta.",
    marketImpact: "Desvaloriza 15% a 30% e pode restringir aceitação em seguro tradicional.",
    questionToSeller: "Qual foi o tipo de sinistro registrado na seguradora? Posso cotar o seguro nessa placa antes de fechar?",
    discountSuggestionPct: 22,
  },
  {
    term: "RESTRICAO ADMINISTRATIVA",
    aliases: ["restrição administrativa", "bloqueio administrativo", "bloqueio detran", "falta de transferencia"],
    severity: "AMARELO",
    plainTitle: "Pendência burocrática no Detran (impede transferência até resolver)",
    plainExplanation:
      "Geralmente causada por recall não feito há mais de 1 ano, documento não transferido no prazo, suspeita de clonagem em apuração ou erro de cadastro no Detran.",
    marketImpact: "Precisa ser resolvida pelo vendedor antes do pagamento final.",
    questionToSeller: "Qual o motivo exato da restrição administrativa no Detran? Só pago o saldo após a liberação.",
    discountSuggestionPct: 5,
  },
  {
    term: "RECALL PENDENTE",
    aliases: ["campanha de chamamento", "recall nao atendido", "chamamento pendente"],
    severity: "AMARELO",
    plainTitle: "Recall de fábrica ainda não feito (conserto 100% grátis na concessionária)",
    plainExplanation:
      "A montadora identificou uma falha de segurança (ex.: airbag, freio, bomba de combustível) e é obrigada por lei a consertar de graça. Se passar de 1 ano sem fazer, trava o licenciamento no Detran.",
    marketImpact: "Não desvaloriza o carro, mas exige agendar na concessionária (grátis) antes ou logo após comprar.",
    questionToSeller: "Você já agendou esse recall gratuito na concessionária para não travar o licenciamento?",
    discountSuggestionPct: 0,
  },
  {
    term: "RENAINF",
    aliases: ["multa renainf", "infracao interestadual", "multa em aberto", "debitos vencidos"],
    severity: "AMARELO",
    plainTitle: "Multas em aberto (inclusive de outros estados ou rodovias federais)",
    plainExplanation:
      "Multas registradas no sistema nacional que acompanham a placa do carro. Se não forem pagas ou descontadas do valor de venda, a conta fica com você na transferência.",
    marketImpact: "Desconte 100% do valor das multas + IPVA atrasado diretamente do preço do carro.",
    questionToSeller: "Você vai quitar todas as multas e débitos antes da transferência ou descontamos o valor exato no preço?",
    discountSuggestionPct: 3,
  },
  {
    term: "ADULTERACAO DE KM",
    aliases: ["quilometragem adulterada", "hodometro voltado", "divergencia de km", "inconsistencia de quilometragem"],
    severity: "VERMELHO",
    plainTitle: "Alerta grave: indício de quilometragem voltada (adulterada)",
    plainExplanation:
      "Em uma vistoria, manutenção ou anúncio anterior, esse carro já marcou uma quilometragem MAIOR do que a atual. Além de esconder desgaste real do motor e câmbio, é crime de estelionato.",
    marketImpact: "Redução severa de valor e alto risco de manutenção cara escondida. Recomenda-se desistir.",
    questionToSeller: "Por que esse carro já registrou quilometragem maior no histórico anterior?",
    discountSuggestionPct: 35,
  },
  {
    term: "LONGARINA REPARADA",
    aliases: ["dano estrutural", "solda na longarina", "coluna reparada", "painel frontal substituido", "teto repintado"],
    severity: "VERMELHO",
    plainTitle: "Mexeram na estrutura do carro (batida forte confirmada na vistoria)",
    plainExplanation:
      "A longarina e as colunas são o 'esqueleto' de segurança do automóvel. Reparo ou solda estrutural indica colisão forte, reduz a proteção em novos acidentes e reprova laudo cautelar.",
    marketImpact: "Desvaloriza 20% a 35% e dificulta muito a revenda para lojistas.",
    questionToSeller: "Você sabia que o laudo aponta reparo estrutural na longarina/coluna?",
    discountSuggestionPct: 25,
  },
  {
    term: "REPINTURA SUPERFICIAL",
    aliases: ["retoque de pintura", "micragem elevada", "massa plastica leve", "para-choque repintado"],
    severity: "VERDE",
    likelyFalsePositive: true,
    plainTitle: "Apenas retoque estético de pintura (normal em carro usado)",
    plainExplanation:
      "Ralados de estacionamento em para-choques, portas ou para-lamas são super comuns no Brasil. Se não afetou estrutura interna, não é motivo para descartar um bom carro.",
    marketImpact: "Impacto mínimo (0% a 3% se o serviço ficou bem feito).",
    questionToSeller: "Foi só retoque estético de ralado? Posso conferir o alinhamento das peças?",
    discountSuggestionPct: 2,
  },
  {
    term: "TAXI OU APLICATIVO",
    aliases: ["categoria aluguel", "ex-taxi", "placa vermelha", "uso comercial intenso"],
    severity: "AMARELO",
    plainTitle: "Veículo com histórico de categoria Aluguel / Táxi",
    plainExplanation:
      "O carro já rodou registrado como táxi/aluguel. Costuma ter uso urbano muito intenso e alta quilometragem acumulada.",
    marketImpact: "Desvaloriza 15% a 25% abaixo da tabela FIPE.",
    questionToSeller: "O histórico de categoria aluguel/táxi já está refletido no preço pedido?",
    discountSuggestionPct: 18,
  },
  {
    term: "BLINDADO",
    aliases: ["blindagem", "modificacao blindagem", "delaminacao"],
    severity: "AMARELO",
    plainTitle: "Veículo blindado — exige checar documentação no Exército e vidros",
    plainExplanation:
      "Carros blindados exigem autorização no CRLV ('Modificação: Blindagem') e manutenção mais cara de suspensão, freios e vidros (que podem delaminar com o tempo — bolhas brancas nas bordas).",
    marketImpact: "Troca de 1 vidro blindado delaminado custa R$ 4.000 a R$ 12.000.",
    questionToSeller: "A blindagem consta no documento (CRLV)? Os vidros têm alguma bolha/delaminação?",
    discountSuggestionPct: 10,
  },
  {
    term: "GNV",
    aliases: ["gas natural veicular", "kit gas", "cilindro gnv", "csv gnv"],
    severity: "AMARELO",
    plainTitle: "Carro com Kit Gás (GNV) — exige inspeção anual e atenção ao motor",
    plainExplanation:
      "GNV reduz custo de combustível, mas exige vistoria anual do Inmetro para licenciar, gera maior desgaste em válvulas/cabeçote e suspensão traseira, e ocupa porta-malas.",
    marketImpact: "Cheque se o kit é 5ª geração regularizado no documento e faça teste de compressão.",
    questionToSeller: "O GNV está legalizado no documento com selo do Inmetro em dia? Há quanto tempo roda no gás?",
    discountSuggestionPct: 5,
  },
  {
    term: "MOTOR SUBSTITUIDO",
    aliases: ["numero do motor divergente", "motor trocado", "bloco substituido"],
    severity: "VERMELHO",
    plainTitle: "Número do motor diferente do cadastro original",
    plainExplanation:
      "O motor foi trocado por outro. Se estiver regularizado com nota fiscal e cadastrado na BIN/Detran, transfere normalmente; se NÃO estiver regularizado, o carro é reprovado na vistoria de transferência.",
    marketImpact: "Sem nota e cadastro no Detran: impede transferência. Regularizado: desvaloriza 5%–10%.",
    questionToSeller: "O número do motor atual já está averbado na base do Detran com nota fiscal?",
    discountSuggestionPct: 12,
  },
  {
    term: "ISENCAO PCD",
    aliases: ["restricao tributaria", "beneficio fiscal", "icms ipi pcd"],
    severity: "AMARELO",
    plainTitle: "Restrição tributária temporária (carro comprado com isenção PCD/Táxi)",
    plainExplanation:
      "Veículo comprado com isenção de impostos (IPI/ICMS) que possui prazo legal mínimo (2 a 4 anos) antes de poder ser vendido livremente. Se vendido antes, exige guia de recolhimento do imposto.",
    marketImpact: "Fácil de resolver se o prazo já venceu; bloqueia transferência se ainda está no prazo sem quitação.",
    questionToSeller: "O prazo da restrição tributária já terminou e a baixa na Secretaria da Fazenda já foi emitida?",
    discountSuggestionPct: 0,
  },
];

export function matchGlossaryTerms(inputText: string): GlossaryEntry[] {
  const normalized = inputText
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

  return LAUDO_GLOSSARY.filter((entry) => {
    const candidates = [entry.term, ...entry.aliases].map((item) =>
      item
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
    );
    return candidates.some((candidate) => normalized.includes(candidate));
  });
}
