const fipe = "https://veiculos.fipe.org.br/";
export const posts = [
  {
    slug:"tabela-fipe-onix-2024-versao",title:"Como consultar a FIPE do Onix 2024 sem errar a versão?",
    answer:"Use o ano-modelo do documento e confira motor, combustível e câmbio antes de selecionar o Onix na Tabela FIPE.",
    keywords:["onix","fipe","versão","ano-modelo"], source:fipe, path:"/carro/chevrolet-onix/2024",cta:"Ver versões do Onix 2024",
    steps:[
      ["Leia os dois anos","Um anúncio 2023/2024 indica fabricação em 2023 e ano-modelo 2024. Selecione 2024 na consulta. Se o anúncio trouxer um ano só, peça ao vendedor que confirme o campo do documento."],
      ["Separe versões parecidas","Um Onix 1.0 aspirado e um turbo podem aparecer lado a lado nos resultados. Confira também a transmissão e se a carroceria é hatch ou sedã. Se a descrição estiver abreviada, peça a ficha da versão."],
      ["Guarde a referência","Anote código FIPE, mês, versão e valor. Se o vendedor mostrar outra cotação, compare esses quatro campos antes de negociar a diferença."]
    ]
  },
  {
    slug:"como-calcular-diferenca-preco-carro-tabela-fipe",title:"Quantos por cento o carro está acima ou abaixo da FIPE?",
    answer:"Subtraia a FIPE do preço anunciado, divida a diferença pela FIPE e multiplique por 100. Um resultado negativo indica preço abaixo da tabela.",
    keywords:["percentual","calcular","desconto","abaixo","fipe"],source:fipe,path:"/comparar",cta:"Comparar veículos",
    steps:[
      ["Escolha a mesma base","Pesquise a versão exata e fixe um mês de referência. Use o preço à vista do veículo, sem somar juros e sem descontar uma entrada."],
      ["Faça a conta em reais","Em um exemplo hipotético, a referência é R$ 50.000 e o anúncio pede R$ 47.500. A diferença é de menos R$ 2.500. Dividindo por 50.000 e multiplicando por 100, o resultado é −5%."],
      ["Inclua os reparos no orçamento","Se houver R$ 2.000 em reparos orçados, o gasto inicial do exemplo sobe para R$ 49.500. Restam R$ 500 de diferença antes de despesas de transferência. Peça orçamentos antes de decidir."]
    ]
  },
  {
    slug:"consultar-placa-moto-usada-gratis",title:"Como consultar a placa de uma moto usada grátis antes da visita?",
    answer:"Digite a placa da moto no PlacaLivre e compare os dados básicos disponíveis com o anúncio. Confirme a versão no documento e verifique restrições no canal oficial.",
    keywords:["moto","placa","grátis","mercosul"],source:fipe,path:"/consultar",cta:"Consultar a placa",
    steps:[
      ["Transcreva a placa","Confira se todas as letras e números estão legíveis. Se a foto cortar parte da placa, solicite uma imagem melhor. Uma busca sem resultado pode indicar erro de leitura ou indisponibilidade da fonte."],
      ["Cruze as informações","Confira marca, modelo, ano e cor quando esses campos aparecerem. Se a oferta mencionar ABS e o resultado só identificar a família da moto, a versão continua em aberto. Peça a identificação completa antes de cotar na FIPE."],
      ["Planeje a visita","Leve a lista de divergências. Compare a identificação da moto com o documento na presença do vendedor e peça uma avaliação mecânica. A busca básica por placa não atesta a procedência."]
    ]
  },
  {
    slug:"consultar-recall-pendente-placa-chassi",title:"Como consultar recall pendente pela placa ou pelo chassi?",
    answer:"Acesse o serviço de recall da Senatran, escolha placa ou chassi e consulte o veículo. Se houver campanha pendente, confirme o atendimento com a fabricante.",
    keywords:["recall","pendente","chassi","senatran"],source:"https://www.gov.br/pt-br/servicos/realizar-consulta-sobre-recall-de-veiculos",path:"/copiloto-vistoria",cta:"Preparar a vistoria",
    steps:[
      ["Confira a identificação","Use o link oficial abaixo e siga as instruções de acesso. Verifique os caracteres no documento, principalmente se estiver usando uma foto do anúncio."],
      ["Leia o alcance do resultado","Observe a data da consulta e a cobertura indicada pelo serviço. Para um veículo antigo ou em caso de dúvida, consulte também a fabricante com o chassi."],
      ["Peça o comprovante","Se o vendedor disser que já fez o reparo, peça a ordem de serviço com a identificação do veículo e a campanha atendida. Se houver divergência, esclareça com a rede autorizada antes de fechar."]
    ]
  },
  {
    slug:"verificar-restricoes-carro-usado-antes-do-sinal",title:"Como verificar restrições de um carro usado antes de pagar o sinal?",
    answer:"Peça ao vendedor para abrir a consulta de restrições e indicadores da Senatran com você. Confira também a situação no Detran do estado do veículo.",
    keywords:["restrições","sinal","indicadores","senatran"],source:"https://www.gov.br/pt-br/servicos/consultar-informacoes-sobre-restricoes-e-indicadores-de-veiculos",path:"/crlv-debitos",cta:"Localizar o Detran",
    steps:[
      ["Faça a consulta em conjunto","O serviço oficial pode exigir login, placa, Renavam e CPF ou CNPJ do proprietário. Deixe o vendedor preencher os campos no portal. Evite circular documentos pessoais por mensagem."],
      ["Leia cada indicador","Se aparecer uma restrição, anote a descrição e o órgão responsável. Consulte o Detran sobre o efeito na transferência e quais comprovantes são necessários para regularizar a situação."],
      ["Atualize a pesquisa","Uma captura antiga pode estar desatualizada. Repita a verificação no dia da negociação e aguarde a confirmação oficial de baixa de qualquer impedimento antes de avançar."]
    ]
  }
];
