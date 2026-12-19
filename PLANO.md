# Work Girl — Plano do projeto

App de planejamento de trabalho com dois espaços (Escritório e Amoratta) e uma Visão geral.
HTML, CSS e JavaScript puro. Abre com dois cliques no `index.html`.

## Etapas

- [x] **1. Estrutura, menu, visual, modo escuro e salvamento**
  - Pastas e arquivos, menu lateral, barra inferior no celular, seletor de espaço
  - Cores por espaço, modo escuro, modo discreto
  - Salvamento no localStorage (com versão e migração) e anexos no IndexedDB
  - Janelas de confirmação e avisos
  - Configurações: nome, tema, modo discreto, verificação do armazenamento
- [x] **2. Hoje, Tarefas e Diário**
  - Hoje: saudação, resumo (tarefas da semana, próximo prazo, sequência, conquistas), agenda do dia,
    Top 3, alertas, registro rápido (com atalho "Com provas") e metas
  - Tarefas: quadro Kanban, arrastar e soltar, setas, busca, filtros, formulário com ligações
  - Diário: provas (Ctrl+V, arquivos, mensagens, links), conquistas, meses, relatório em Markdown
  - Regras: a sequência do diário não quebra no fim de semana; "tarefas da semana" = vencem ou
    foram concluídas de segunda a domingo; o lembrete de backup liga na etapa 6
    (`LEMBRETE_DE_BACKUP_ATIVO` em hoje.js)
- [x] **3. Escritório** (Processos, Prazos, Agenda, Clientes, Honorários, Sigilo) + feriados e dias sem expediente
  - Processos: máscara CNJ, conferência do dígito verificador, tribunal sugerido pelo número,
    detalhes com anotações datadas, busca por número sem pontos, sigilo (nomes escondidos nas listas)
  - Prazos (prazos.js): DJE, portal (ciência automática em 10 dias, com a "outra possibilidade")
    e outro meio; dias úteis ou corridos; em dobro; passo a passo; lista por urgência; cumprido
  - Clientes: funil por status, documentos com marcação de recebidos, próximo passo, indicação;
    menor de idade guarda só as iniciais (o nome completo não é salvo)
  - Agenda: audiência, reunião e atendimento, presencial ou online (link só https)
  - Honorários: orçamento/contrato, gerador de parcelas mensais, "atrasado" automático,
    sua parte nos casos indicados e marcação de repasse
  - Configurações: advogadas, prazo interno padrão, feriados (sugeridos por ano) e dias sem expediente
  - Regras do cálculo: o recesso (20/12 a 20/01) não conta, nem em dias corridos; ciência em dia sem
    expediente passa para o 1º dia útil; vencimento em dia sem expediente é prorrogado; o prazo
    interno volta N dias úteis do fatal SEM pular o recesso; ao mudar feriados, dias sem expediente
    ou o tribunal do processo, os prazos em aberto são recalculados e o app avisa
  - Feriados sugeridos: nacionais vêm marcados; os "forenses" (Carnaval, Semana Santa, Corpus Christi,
    11/08, 01/11, 08/12) vêm desmarcados, porque um dia a mais por engano empurra o prazo para depois
- [x] **4. Amoratta** (Encomendas, Produção, Cardápio, Insumos, Clientes da doceria)
  - Insumos: cadastro como se compra (lata de 395 g, R$ 7,50), conversão kg/g, L/ml, un/dúzia,
    preço por kg/L/un, estoque e mínimo, ajuste rápido (comprei, usei, contei) e lista de compras automática
  - Cardápio: ficha técnica, rendimento, embalagem, custos indiretos, taxa, margem, preço sugerido,
    lucro no preço sugerido e lucro real no seu preço
  - Encomendas: lista e calendário, itens do cardápio ou escritos, total calculado (ou valor combinado),
    sinal e restante, foto de referência (arquivo ou Ctrl+V), WhatsApp com mensagem pronta,
    botão de avançar o status
  - Baixa no estoque: ao entrar em produção, o app pergunta e mostra o que sai; ao voltar ou cancelar
    depois da baixa, oferece devolver
  - Produção: produtos somados por dia (com nº de receitas) e insumos necessários x estoque
  - Clientes da doceria: entram sozinhas ao salvar uma encomenda; histórico, total gasto (entregues),
    datas especiais com botão "Oferecer encomenda" pelo WhatsApp
  - Configurações: custos indiretos, taxa de maquininha e margem padrão
  - Regras: preço sugerido = custo total ÷ (1 − taxa − margem), arredondado para cima no centavo;
    lista de compras leva o estoque ao dobro do mínimo (ou ao necessário para as encomendas
    confirmadas dos próximos 7 dias + o mínimo)
- [x] **5. Planejamento, Financeiro e Metas**
  - Planejamento: abas Semana (7 dias com tarefas, prazos, audiências, parcelas, próximos passos,
    encomendas, datas especiais e diário; feriados e recesso marcados), Mês (calendário com
    marcadores por espaço) e Ano (12 cartões + metas); foco salvo em cada aba; revisão semanal
    com histórico (o foco da próxima semana já vira o foco dela)
  - Financeiro: total geral + Escritório + Amoratta; mês e ano; variação sobre o mês anterior;
    despesas e vendas avulsas; meta de faturamento por espaço; gráfico de linhas em SVG com
    quadro ao passar o mouse e tabela com os números
  - Escritório pode contar "todos os honorários" ou "só a minha parte (indicações)"
    (configuracoes.financeiroEscritorioBase)
  - Compras de insumos ("Comprei") viram despesa "Insumos" da Amoratta automaticamente
  - Metas: por ano e categoria, marcos com data em que foram feitos, progresso por meta e geral,
    botão para trazer metas não concluídas do ano anterior. Em nov/dez a tela abre no ano seguinte
- [x] **6. Backup, dados de exemplo, README e revisão no celular**
  - Backup completo (com anexos em base64) ou sem anexos, em .json; opção de senha
    (AES-GCM 256 com chave PBKDF2-SHA-256, 310 mil iterações, via Web Crypto)
  - Restauração: lê o arquivo, pede a senha se for protegido, mostra o resumo e pede confirmação;
    guarda os dados anteriores em `workgirl-dados-antes-da-restauracao`; recusa backup de versão mais nova
  - Lembrete de backup na tela Hoje ligado (`LEMBRETE_DE_BACKUP_ATIVO = true`)
  - Dados de exemplo em todas as telas (itens com `exemplo: true`), aviso na tela Hoje e botão
    para apagar só os exemplos (e os anexos deles); com o app vazio, a tela Hoje convida a carregar
  - README.md em português
  - Revisão: todas as telas nos 3 espaços, nos modos claro e escuro, e 16 janelas, sem nada
    passando da largura do celular

## Ideias para o futuro (sugeridas, não implementadas)

- **Captação e indicações**: de onde vêm os clientes, taxa de conversão do funil e quanto as indicações renderam
- **Modelos de peças e checklists**: modelos de petição e listas de documentos por tipo de ação
- **Portfólio da carreira**: certificados, cursos, horas de estudo, publicações e eventos (alimenta o currículo)
- **Rotina e energia**: blocos de tempo por espaço e registro de horas, para ver quanto cada lado ocupa
- **Marketing da Amoratta**: calendário de posts, datas comemorativas e campanhas sazonais
- **Indicadores da Amoratta**: produtos mais vendidos, ticket médio, clientes recorrentes e margem real por produto
- **Fornecedores e compras**: histórico de preços dos insumos e comparação entre fornecedores
- **Leituras e estudos**: jurisprudência salva, livros e anotações de cursos

## Telas por espaço

| Tela | Visão geral | Escritório | Amoratta |
|---|:-:|:-:|:-:|
| Hoje, Tarefas, Diário, Planejamento, Financeiro, Metas, Configurações | ✓ | ✓ | ✓ |
| Processos, Prazos, Agenda, Clientes, Honorários | | ✓ | |
| Encomendas, Produção, Cardápio, Insumos, Clientes da doceria | | | ✓ |

Nas telas comuns, o conteúdo é filtrado pelo espaço escolhido. Na Visão geral aparece tudo, com etiqueta colorida.
Se eu abrir uma tela específica (ex.: Prazos) estando na Visão geral, o app troca sozinho para o espaço dela.

**Atalhos da barra inferior no celular**
- Visão geral: Hoje, Tarefas, Planejamento, Diário, Mais
- Escritório: Hoje, Prazos, Tarefas, Processos, Mais
- Amoratta: Hoje, Encomendas, Produção, Tarefas, Mais

## Arquivos

| Arquivo | O que faz |
|---|---|
| `index.html` | Esqueleto da página e ordem dos scripts |
| `style.css` | Todo o visual (cores, modo escuro, celular) |
| `js/utilidades.js` | Datas, dinheiro, dias úteis, ícones, pedaços de tela |
| `js/dados.js` | Salvar, carregar e migrar dados; anexos no IndexedDB |
| `js/hoje.js` … `js/configuracoes.js` | Uma tela (ou grupo de telas) por arquivo |
| `js/app.js` | Menu, navegação, avisos e janelas. Carregado por último |

## Regras dos dados

- Tudo fica em **uma chave** do localStorage: `workgirl-dados`.
- `versaoDados` guarda a versão da estrutura. Se a estrutura mudar, criar uma função em `MIGRACOES` (dados.js) que converte os dados antigos. Antes de migrar, o app guarda uma cópia de segurança.
- Listas novas que não existiam são criadas vazias sozinhas (sem apagar nada).
- Datas do calendário: texto `"aaaa-mm-dd"`. Horários: `"hh:mm"`. Nunca usar `new Date("aaaa-mm-dd")` direto: usar `textoParaData()` e `dataParaTexto()`.
- Valores em R$: número (ex.: `1250.5`), formatado só na hora de mostrar.
- Todo item das listas tem: `id`, `criadoEm`, `alteradoEm` e, se for de exemplo, `exemplo: true`.
- Todo item que pertence a um espaço tem `espaco`: `"escritorio"` ou `"amoratta"`.

## Estrutura dos dados

```
configuracoes: nome, tema (claro|escuro|automatico), modoDiscreto, espacoAtual,
               advogadas [texto], prazoInternoDiasUteis (2), custosIndiretosPercentual (15),
               taxaMaquininhaPercentual (4), margemPadraoPercentual (40), ultimoBackup

top3:  { "aaaa-mm-dd": [ { texto, feito } ×3 ] }
focos: { "semana-aaaa-mm-dd" (segunda-feira), "mes-aaaa-mm", "ano-aaaa": texto }
metasDeFaturamento: { "aaaa": { escritorio: valor, amoratta: valor } }
(configuracoes também tem financeiroEscritorioBase: "todos" | "indicados")

tarefas:      titulo, espaco, status (a-fazer|andamento|concluida), prazo, prioridade (alta|media|baixa),
              notas, processoId, clienteId, encomendaId, concluidaEm
diario:       data, espaco, texto, conquista, ligadoA { tipo (tarefa|processo|encomenda), id },
              provas [ { tipo (print|documento|foto|mensagem|link), anexoId, nome, texto, url } ]
processos:    numero (CNJ), clienteId, parteContraria, comarca, vara, tribunal, tipoAcao, polo (autor|reu),
              fase, advogada, status (ativo|suspenso|arquivado), link, sigiloso, anotacoes [ { data, texto } ]
prazos:       espaco ("escritorio"), processoId, descricao, dias, tipoCiencia (dje|portal|outro), dataDisponibilizacao,
              dataEnvioPortal, dataAberturaPortal, dataCiencia, contagem (uteis|corridos), emDobro,
              prazoInternoDias, dataFinal, dataInterna, cumprido, cumpridoEm
agenda:       tipo (audiencia|reuniao|atendimento), titulo, data, hora, modalidade (presencial|online),
              local, link, processoId, clienteId, notas
clientesEscritorio: nome, iniciais, menorDeIdade, telefone, email, origem, statusAtendimento
              (triagem|aguardando-documentos|orcamento-enviado|fechado|nao-fechou), indicadoPorMim,
              documentos [ { nome, recebido } ], proximoPasso, proximoPassoData, notas
honorarios:   clienteId, processoId, situacao (orcamento|contrato), tipo (fixo|parcelado|exito|sucumbencia|rpv-alvara),
              descricao, valorTotal, indicacao, percentualMinhaParte (50),
              parcelas [ { numero, vencimento, valor, status (a-receber|recebido|atrasado), recebidoEm, repasseRecebido } ]
despesas:     espaco, data, categoria, descricao, valor, insumoId (quando veio de uma compra de insumo)

encomendas:   clienteId, clienteNome, telefone, dataEntrega, horaEntrega, formaEntrega (retirada|entrega),
              endereco, taxaEntrega, itens [ { produtoId, descricao, quantidade, sabor, observacoes, precoUnitario } ],
              fotoAnexoId, valorTotal (sempre guardado, já com a taxa), valorTotalManual, sinalPago,
              status (orcamento|confirmada|producao|pronta|entregue|cancelada), baixaEstoqueFeita, notas
produtos:     nome, categoria, ingredientes [ { insumoId, quantidade, unidade } ], rendimentoQuantidade,
              rendimentoUnidade, custoEmbalagem, custosIndiretosPercentual, taxaMaquininhaPercentual,
              margemPercentual, precoVenda, ativo
insumos:      nome, embalagemNome (lata, caixa…), embalagemQuantidade, embalagemUnidade (g|kg|ml|L|un|duzia), precoEmbalagem,
              unidadeBase (g|ml|un), estoqueAtual, estoqueMinimo (na unidade base)
clientesDoceria: nome, telefone, datasEspeciais [ { descricao, diaMes "mm-dd" } ], notas
vendasAvulsas: data, descricao, valor

metas:        ano, espaco, categoria (escritorio|carreira|amoratta|financeiro|aprendizado|networking|bem-estar),
              titulo, prazo, marcos [ { texto, feito, feitoEm } ]
revisoesSemanais: semana (segunda-feira), deuCerto, melhorar, focoProximaSemana

feriados:          data, nome
diasSemExpediente: data, tribunal ("todos" ou o nome), motivo
```

**Anexos** (IndexedDB, banco `workgirl-anexos`, loja `anexos`):
`id, nome, tipo, tamanho, criadoEm, conteudo (o arquivo em si)`.
Os registros guardam só o `anexoId`; o arquivo pesado fica no IndexedDB.
