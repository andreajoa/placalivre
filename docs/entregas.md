# Consultas pagas do PlacaLivre

Após a confirmação assinada da Stripe, o servidor concede os créditos individuais em D1. Quando a compra inclui placa válida, o primeiro crédito inicia a consulta automaticamente. Sem placa, o crédito fica em Minha conta até a escolha da placa. Uma recusa explícita por saldo insuficiente mantém a entrega na fila.

O Worker usa SALES, INTERNAL_STATE_SECRET, CREDPRO_API_KEY de produção, API_PLACAS_TOKEN e o remetente consultas@avisos.placalivre.click no binding EMAIL. Aplique cloudflare/entregas.sql antes da publicação. Ative o cron a cada minuto. Nunca coloque chaves no repositório, em argumentos do navegador ou na imagem. O dispositivo de alertas usa PL_ALERT_DEVICE separado, sem acesso a dados de pedidos.

## Acompanhamento

- Em /dashboard, consulte os preços por pesquisa e a seção de pedidos pagos. A tabela de planos é uma projeção sem cache e sem descontos. Um serviço com custo ausente exige conciliação. A margem de contribuição exclui tributos e despesas operacionais.
- Para saldo_credpro, abra https://cred-pro.com/parceiro-api-painel e recarregue a conta. Para saldo_placas, verifique https://apiplacas.com.br/comprar e a disponibilidade da API Placas. A fila retoma sem nova cobrança do cliente.
- O cliente recebe um aviso de andamento se a entrega demorar e uma mensagem ao final. Confira a cota e o log de envio do Cloudflare Email Service se houver email_pendente.
- Para revisao, confira o protocolo e o extrato do fornecedor. Uma resposta incerta após criação impede reenvio automático, pois pode já existir um débito. Confira o pagamento e a entrega antes de qualquer correção. Nunca some todas as infrações ao saldo estadual.
- Para conciliar uma venda, verifique o débito do fornecedor, a tarifa da Stripe e eventuais comissões. As taxas calculadas na ausência do lançamento definitivo da Stripe são estimativas. O cadastro completo custa o preço de tabela da API Placas quando acionado. A consulta à base própria pode dispensar esse custo.
- Não use os resultados da CredPro para formar uma base pública de veículos. Revise a autorização de revenda ao consumidor final com o fornecedor.
