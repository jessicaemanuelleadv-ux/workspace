/* =========================================================
   hoje.js — tela "Hoje"
   Saudação, resumo (tarefas da semana, próximo prazo, sequência
   do diário, conquistas), agenda do dia, Top 3, alertas,
   registro rápido no diário e progresso das metas.
   Tudo filtrado pelo espaço escolhido no topo.
   ========================================================= */

const FRASES_DO_ESPACO = {
  geral: 'Aqui está o seu dia no Escritório e na Amoratta.',
  escritorio: 'Foco no Escritório: prazos, audiências e clientes.',
  amoratta: 'Foco na Amoratta: encomendas, produção e clientes.'
};

// Lembrete na lista de alertas quando o último backup tiver mais de 7 dias
const LEMBRETE_DE_BACKUP_ATIVO = true;

registrarTela('hoje', {
  titulo: 'Hoje',

  renderizar: function (container) {
    const nome = dados.configuracoes.nome;
    const espaco = espacoSelecionado();

    container.appendChild(criarElemento(
      '<section class="saudacao">' +
        '<h2 class="saudacao-titulo">' + saudacaoDoHorario() +
          (nome ? ', <span class="saudacao-nome">' + escaparHtml(primeiroNome(nome)) + '</span>' : '') + '.</h2>' +
        '<p class="saudacao-texto">' + FRASES_DO_ESPACO[espaco] + '</p>' +
      '</section>'
    ));

    if (!nome) container.appendChild(criarCartaoDoNome());

    // Dados de exemplo: avisa que estão carregados (ou convida a carregar, se o app estiver vazio)
    const exemplos = contarItensDeExemplo();
    if (exemplos > 0) {
      const faixa = criarElemento('<p class="faixa-aviso">' + icone('informacao') + '<span>Você está vendo <strong>dados de exemplo</strong> (nomes fictícios). ' +
        'Quando quiser começar de verdade, apague só os exemplos: o que você cadastrou fica.</span>' +
        '<button type="button" class="botao botao-secundario botao-pequeno">Apagar exemplos</button></p>');
      faixa.querySelector('button').addEventListener('click', apagarDadosDeExemplo);
      container.appendChild(faixa);
    } else if (contarTodosOsItens() === 0) {
      const convite = criarElemento('<section class="cartao convite-exemplos"><div><h2 class="cartao-titulo">Quer ver o app funcionando?</h2>' +
        '<p class="texto-suave">Carregue dados de exemplo (nomes fictícios) para explorar todas as telas. Depois é só apagar os exemplos.</p></div>' +
        '<button type="button" class="botao botao-secundario">' + icone('estrela') + 'Carregar exemplos</button></section>');
      convite.querySelector('button').addEventListener('click', carregarDadosDeExemplo);
      container.appendChild(convite);
    }

    container.appendChild(criarResumoDoDia(espaco));

    // Duas colunas no computador; no celular, uma só, na ordem definida no CSS
    const colunas = criarElemento(
      '<div class="colunas-hoje"><div class="pilha" data-coluna="esquerda"></div><div class="pilha" data-coluna="direita"></div></div>'
    );
    const esquerda = colunas.querySelector('[data-coluna="esquerda"]');
    const direita = colunas.querySelector('[data-coluna="direita"]');
    esquerda.appendChild(criarCartaoAgendaDoDia(espaco));
    esquerda.appendChild(criarCartaoAlertas(espaco));
    esquerda.appendChild(criarCartaoRegistroRapido(espaco));
    direita.appendChild(criarCartaoTop3());
    direita.appendChild(criarCartaoMetas(espaco));
    container.appendChild(colunas);
  }
});


/* ---------- Primeiro uso: nome ---------- */
function criarCartaoDoNome() {
  const cartao = criarElemento(
    '<section class="cartao">' +
      '<h2 class="cartao-titulo">Boas-vindas ao Work Girl</h2>' +
      '<p class="texto-suave">Como você quer ser chamada na saudação?</p>' +
      '<form class="linha-formulario">' +
        '<input type="text" name="nome" placeholder="Seu nome" maxlength="40" autocomplete="given-name" required>' +
        '<button type="submit" class="botao botao-primario">Salvar</button>' +
      '</form>' +
    '</section>'
  );
  cartao.querySelector('form').addEventListener('submit', function (evento) {
    evento.preventDefault();
    const nomeDigitado = evento.target.elements.nome.value.trim();
    if (!nomeDigitado) return;
    alterarConfiguracao('nome', nomeDigitado);
    mostrarAviso('Prontinho! Nome salvo.');
    atualizarTela();
  });
  return cartao;
}


/* ---------- Cálculos ---------- */
// Tarefas da semana (segunda a domingo): as que vencem na semana ou foram concluídas nela
function resumoDasTarefasDaSemana(espaco) {
  const inicio = inicioDaSemana(hojeTexto());
  const fim = somarDias(inicio, 6);
  const naSemana = function (data) { return !!data && data >= inicio && data <= fim; };
  const daSemana = filtrarPorEspaco(dados.tarefas, espaco).filter(function (tarefa) {
    return naSemana(tarefa.prazo) || (tarefa.status === 'concluida' && naSemana(tarefa.concluidaEm));
  });
  return {
    feitas: daSemana.filter(function (t) { return t.status === 'concluida'; }).length,
    total: daSemana.length
  };
}

// Sequência de dias com registro no diário. Fins de semana sem registro não quebram a sequência,
// e se você ainda não registrou hoje, conta até ontem.
function calcularSequenciaDoDiario(espaco) {
  const diasComRegistro = {};
  filtrarPorEspaco(dados.diario, espaco).forEach(function (registro) { diasComRegistro[registro.data] = true; });

  const hoje = hojeTexto();
  let dia = diasComRegistro[hoje] ? hoje : somarDias(hoje, -1);
  let sequencia = 0;
  for (let voltas = 0; voltas < 3660; voltas++) {
    if (diasComRegistro[dia]) sequencia++;
    else if (!ehFimDeSemana(dia)) break;
    dia = somarDias(dia, -1);
  }
  return { dias: sequencia, registrouHoje: !!diasComRegistro[hoje] };
}

// O próximo compromisso com data: prazo processual, tarefa ou encomenda
function buscarProximoPrazo(espaco) {
  const hoje = hojeTexto();
  const candidatos = [];

  if (espaco !== 'amoratta') {
    dados.prazos.forEach(function (prazo) {
      if (!prazo.cumprido && prazo.dataFinal && prazo.dataFinal >= hoje) {
        candidatos.push({ data: prazo.dataFinal, titulo: prazo.descricao || 'Prazo processual', tipo: 'Prazo', tela: 'prazos' });
      }
    });
  }
  if (espaco !== 'escritorio') {
    dados.encomendas.forEach(function (encomenda) {
      const pendente = ['cancelada', 'entregue'].indexOf(encomenda.status) === -1;
      if (pendente && encomenda.dataEntrega && encomenda.dataEntrega >= hoje) {
        candidatos.push({ data: encomenda.dataEntrega, titulo: 'Entrega · ' + (encomenda.clienteNome || 'encomenda'), tipo: 'Encomenda', tela: 'encomendas' });
      }
    });
  }
  filtrarPorEspaco(dados.tarefas, espaco).forEach(function (tarefa) {
    if (tarefa.status !== 'concluida' && tarefa.prazo && tarefa.prazo >= hoje) {
      candidatos.push({ data: tarefa.prazo, titulo: tarefa.titulo, tipo: 'Tarefa', tela: 'tarefas' });
    }
  });

  candidatos.sort(function (a, b) { return a.data.localeCompare(b.data); });
  return candidatos[0] || null;
}

function calcularProgressoDaMeta(meta) {
  const marcos = meta.marcos || [];
  if (marcos.length === 0) return 0;
  const feitos = marcos.filter(function (marco) { return marco.feito; }).length;
  return Math.round((feitos / marcos.length) * 100);
}


/* ---------- Resumo (4 números do topo) ---------- */
function criarResumoDoDia(espaco) {
  const semana = resumoDasTarefasDaSemana(espaco);
  let detalheDaSemana;
  if (espaco === 'geral') {
    const escritorio = resumoDasTarefasDaSemana('escritorio');
    const amoratta = resumoDasTarefasDaSemana('amoratta');
    detalheDaSemana = 'Escritório ' + escritorio.feitas + '/' + escritorio.total + ' · Amoratta ' + amoratta.feitas + '/' + amoratta.total;
  } else {
    detalheDaSemana = semana.total
      ? Math.round((semana.feitas / semana.total) * 100) + '% concluído'
      : 'Nenhuma tarefa nesta semana';
  }

  const proximo = buscarProximoPrazo(espaco);
  const sequencia = calcularSequenciaDoDiario(espaco);
  const mesAtual = hojeTexto().slice(0, 7);
  const conquistasDoMes = filtrarPorEspaco(dados.diario, espaco).filter(function (registro) {
    return registro.conquista && registro.data && registro.data.slice(0, 7) === mesAtual;
  }).length;

  function estatistica(destino, nomeDoIcone, rotulo, valor, detalhe) {
    return '<a class="cartao estatistica" href="#/' + destino + '">' +
      '<p class="estatistica-rotulo">' + icone(nomeDoIcone) + rotulo + '</p>' +
      '<p class="estatistica-valor">' + valor + '</p>' +
      '<p class="estatistica-detalhe">' + detalhe + '</p>' +
    '</a>';
  }

  return criarElemento(
    '<section class="resumo" aria-label="Resumo">' +
      estatistica('tarefas', 'quadro', 'Tarefas da semana', semana.feitas + '<span>/' + semana.total + '</span>', detalheDaSemana) +
      estatistica(proximo ? proximo.tela : 'tarefas', 'relogio', 'Próximo prazo',
        proximo ? descreverVencimento(proximo.data).texto : '—',
        proximo
          ? '<span class="sensivel">' + escaparHtml(proximo.titulo) + '</span> · ' + formatarData(proximo.data).slice(0, 5)
          : 'Nenhum prazo pela frente') +
      estatistica('diario', 'livro', 'Sequência no diário', plural(sequencia.dias, 'dia', 'dias'),
        sequencia.registrouHoje ? 'Você já registrou hoje' : (sequencia.dias ? 'Registre hoje para manter' : 'Comece hoje mesmo')) +
      estatistica('diario', 'estrela', 'Conquistas do mês', String(conquistasDoMes),
        'em ' + NOMES_DOS_MESES[Number(mesAtual.slice(5, 7)) - 1]) +
    '</section>'
  );
}


/* ---------- Agenda do dia ---------- */
const TIPOS_DE_COMPROMISSO = { audiencia: 'Audiência', reuniao: 'Reunião', atendimento: 'Atendimento' };

function montarAgendaDoDia(espaco) {
  const hoje = hojeTexto();
  const itens = [];

  if (espaco !== 'amoratta') {
    dados.agenda.forEach(function (compromisso) {
      if (compromisso.data !== hoje) return;
      itens.push({
        hora: compromisso.hora || '',
        titulo: compromisso.titulo || TIPOS_DE_COMPROMISSO[compromisso.tipo] || 'Compromisso',
        detalhe: [TIPOS_DE_COMPROMISSO[compromisso.tipo], compromisso.modalidade === 'online' ? 'online' : compromisso.local].filter(Boolean).join(' · '),
        espaco: 'escritorio', tela: 'agenda'
      });
    });
    dados.prazos.forEach(function (prazo) {
      if (prazo.cumprido) return;
      if (prazo.dataFinal === hoje) {
        itens.push({ hora: '', titulo: 'Prazo fatal: ' + (prazo.descricao || 'prazo'), detalhe: nomeDoProcesso(prazo.processoId), detalheSensivel: true, espaco: 'escritorio', tela: 'prazos', urgente: true });
      } else if (prazo.dataInterna === hoje) {
        itens.push({ hora: '', titulo: 'Prazo interno: ' + (prazo.descricao || 'prazo'), detalhe: 'Fatal em ' + formatarData(prazo.dataFinal), espaco: 'escritorio', tela: 'prazos' });
      }
    });
  }

  if (espaco !== 'escritorio') {
    dados.encomendas.forEach(function (encomenda) {
      if (encomenda.dataEntrega !== hoje || ['cancelada', 'entregue'].indexOf(encomenda.status) !== -1) return;
      itens.push({
        hora: encomenda.horaEntrega || '',
        titulo: (encomenda.formaEntrega === 'entrega' ? 'Entregar: ' : 'Retirada: ') + (encomenda.clienteNome || 'encomenda'),
        tituloSensivel: true,
        detalhe: 'Encomenda', espaco: 'amoratta', tela: 'encomendas'
      });
    });
  }

  filtrarPorEspaco(dados.tarefas, espaco).forEach(function (tarefa) {
    if (tarefa.prazo === hoje && tarefa.status !== 'concluida') {
      itens.push({ hora: '', titulo: tarefa.titulo, detalhe: 'Tarefa para hoje', espaco: tarefa.espaco, tela: 'tarefas' });
    }
  });

  // Com horário primeiro, em ordem; depois os sem horário
  itens.sort(function (a, b) {
    if (a.hora && !b.hora) return -1;
    if (!a.hora && b.hora) return 1;
    return a.hora.localeCompare(b.hora);
  });
  return itens;
}

function criarCartaoAgendaDoDia(espaco) {
  const itens = montarAgendaDoDia(espaco);
  const cartao = criarElemento(
    '<section class="cartao cartao-agenda-do-dia">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Agenda de hoje</h2>' +
      '<span class="texto-suave texto-pequeno">' + plural(itens.length, 'item', 'itens') + '</span></div>' +
    '</section>'
  );

  if (itens.length === 0) {
    cartao.appendChild(criarElemento('<p class="tudo-certo">' + icone('sol') + 'Nada marcado para hoje. Bom dia para adiantar o que está na fila.</p>'));
    return cartao;
  }

  cartao.appendChild(criarElemento('<ul class="lista-agenda">' + itens.map(function (item) {
    return '<li><a href="#/' + item.tela + '"' + (item.urgente ? ' class="urgente"' : '') + '>' +
      '<span class="item-agenda-hora">' + (item.hora || '—') + '</span>' +
      '<span class="item-agenda-corpo">' +
        '<span class="item-agenda-titulo' + (item.tituloSensivel ? ' sensivel' : '') + '">' + escaparHtml(item.titulo) + '</span>' +
        (item.detalhe ? '<span class="item-agenda-detalhe' + (item.detalheSensivel ? ' sensivel' : '') + '">' + escaparHtml(item.detalhe) + '</span>' : '') +
      '</span>' +
      (espaco === 'geral' ? etiquetaDoEspaco(item.espaco) : '') +
    '</a></li>';
  }).join('') + '</ul>'));
  return cartao;
}


/* ---------- Alertas ---------- */
const STATUS_DE_ENCOMENDA_EM_ABERTO = ['orcamento', 'confirmada', 'producao', 'pronta'];

function calcularAlertas(espaco) {
  const hoje = hojeTexto();
  const amanha = somarDias(hoje, 1);
  const alertas = [];
  const veEscritorio = espaco !== 'amoratta';
  const veAmoratta = espaco !== 'escritorio';

  if (veEscritorio) {
    // Prazos processuais (os alertas usam o prazo interno)
    dados.prazos.forEach(function (prazo) {
      if (prazo.cumprido || !prazo.dataFinal) return;
      const interno = prazo.dataInterna || prazo.dataFinal;
      const detalhe = (prazo.descricao || 'Prazo') + ' · ' + nomeDoProcesso(prazo.processoId) + ' · fatal ' + formatarData(prazo.dataFinal);
      if (prazo.dataFinal < hoje) {
        alertas.push({ nivel: 'vermelho', texto: 'Prazo vencido', detalhe: detalhe, tela: 'prazos' });
      } else if (prazo.dataFinal === hoje) {
        alertas.push({ nivel: 'vermelho', texto: 'Prazo fatal vence hoje', detalhe: detalhe, tela: 'prazos' });
      } else if (prazo.dataFinal === amanha) {
        alertas.push({ nivel: 'vermelho', texto: 'Prazo fatal vence amanhã', detalhe: detalhe, tela: 'prazos' });
      } else if (interno <= amanha) {
        const quando = interno < hoje ? 'já passou' : (interno === hoje ? 'é hoje' : 'é amanhã');
        alertas.push({ nivel: 'ambar', texto: 'Prazo interno ' + quando, detalhe: detalhe, tela: 'prazos' });
      }
    });

    // Honorários atrasados
    dados.honorarios.forEach(function (honorario) {
      if (honorario.situacao === 'orcamento') return; // orçamento ainda não é cobrança
      (honorario.parcelas || []).forEach(function (parcela) {
        if (parcela.status !== 'recebido' && parcela.vencimento && parcela.vencimento < hoje) {
          alertas.push({
            nivel: 'vermelho', texto: 'Honorário atrasado',
            detalhe: (nomeDoClienteEscritorio(honorario.clienteId) || 'Cliente') + ' · parcela ' + (parcela.numero || '') +
              ' · ' + formatarDinheiro(parcela.valor) + ' · venceu ' + formatarData(parcela.vencimento),
            tela: 'honorarios'
          });
        }
      });
    });
  }

  if (veAmoratta) {
    // Encomendas de amanhã sem sinal
    dados.encomendas.forEach(function (encomenda) {
      if (encomenda.dataEntrega === amanha && STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(encomenda.status) !== -1 && !(Number(encomenda.sinalPago) > 0)) {
        alertas.push({
          nivel: 'ambar', texto: 'Encomenda de amanhã sem sinal pago',
          detalhe: (encomenda.clienteNome || 'Cliente') + (encomenda.horaEntrega ? ' · ' + encomenda.horaEntrega : ''),
          tela: 'encomendas'
        });
      }
    });

    // Insumos acabando
    dados.insumos.forEach(function (insumo) {
      if (Number(insumo.estoqueMinimo) > 0 && Number(insumo.estoqueAtual) <= Number(insumo.estoqueMinimo)) {
        alertas.push({ nivel: 'ambar', texto: 'Insumo acabando: ' + insumo.nome, detalhe: 'Confira a lista de compras', tela: 'insumos', detalheNaoSensivel: true });
      }
    });

    // Datas especiais de clientes nos próximos 7 dias
    dados.clientesDoceria.forEach(function (cliente) {
      (cliente.datasEspeciais || []).forEach(function (dataEspecial) {
        if (!dataEspecial.diaMes) return;
        const faltam = diasAteDataAnual(dataEspecial.diaMes);
        if (faltam <= 7) {
          alertas.push({
            nivel: 'info', texto: faltam === 0 ? 'Data especial hoje' : 'Data especial em ' + plural(faltam, 'dia', 'dias'),
            detalhe: cliente.nome + ' · ' + (dataEspecial.descricao || 'data especial') + ' · ofereça uma encomenda',
            tela: 'clientes-doceria'
          });
        }
      });
    });
  }

  // Tarefas atrasadas (agrupa se forem muitas)
  const atrasadas = filtrarPorEspaco(dados.tarefas, espaco).filter(function (tarefa) {
    return tarefa.status !== 'concluida' && tarefa.prazo && tarefa.prazo < hoje;
  }).sort(function (a, b) { return a.prazo.localeCompare(b.prazo); });
  if (atrasadas.length > 3) {
    alertas.push({ nivel: 'vermelho', texto: atrasadas.length + ' tarefas atrasadas', detalhe: 'A mais antiga: ' + atrasadas[0].titulo, tela: 'tarefas', detalheNaoSensivel: true });
  } else {
    atrasadas.forEach(function (tarefa) {
      alertas.push({ nivel: 'vermelho', texto: 'Tarefa ' + descreverVencimento(tarefa.prazo).texto.toLowerCase(), detalhe: tarefa.titulo, tela: 'tarefas', detalheNaoSensivel: true });
    });
  }

  // Backup (ativado na etapa 6)
  if (LEMBRETE_DE_BACKUP_ATIVO) {
    const ultimo = dados.configuracoes.ultimoBackup;
    const diasSemBackup = ultimo ? diferencaEmDias(ultimo.slice(0, 10), hoje) : null;
    if (diasSemBackup === null || diasSemBackup > 7) {
      alertas.push({
        nivel: 'info', texto: ultimo ? 'Último backup há ' + diasSemBackup + ' dias' : 'Você ainda não fez nenhum backup',
        detalhe: 'Leva poucos segundos e protege seus dados', tela: 'configuracoes', detalheNaoSensivel: true
      });
    }
  }

  const ordem = { vermelho: 0, ambar: 1, info: 2 };
  return alertas.sort(function (a, b) { return ordem[a.nivel] - ordem[b.nivel]; });
}

function criarCartaoAlertas(espaco) {
  const alertas = calcularAlertas(espaco);
  const cartao = criarElemento(
    '<section class="cartao cartao-alertas">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Alertas</h2>' +
      (alertas.length ? '<span class="etiqueta etiqueta-' + alertas[0].nivel.replace('info', 'neutra') + '">' + alertas.length + '</span>' : '') +
      '</div>' +
    '</section>'
  );

  if (alertas.length === 0) {
    cartao.appendChild(criarElemento('<p class="tudo-certo">' + icone('check') + 'Tudo em dia! Nenhum alerta agora.</p>'));
    return cartao;
  }

  const iconesDoNivel = { vermelho: 'alerta', ambar: 'relogio', info: 'informacao' };
  cartao.appendChild(criarElemento('<ul class="lista-alertas">' + alertas.map(function (alerta) {
    return '<li class="alerta alerta-' + alerta.nivel + '"><a href="#/' + alerta.tela + '">' +
      '<span class="alerta-icone">' + icone(iconesDoNivel[alerta.nivel]) + '</span>' +
      '<span><span class="alerta-texto">' + escaparHtml(alerta.texto) + '</span>' +
      '<span class="alerta-detalhe' + (alerta.detalheNaoSensivel ? '' : ' sensivel') + '">' + escaparHtml(alerta.detalhe) + '</span></span>' +
    '</a></li>';
  }).join('') + '</ul>'));
  return cartao;
}


/* ---------- Top 3 de hoje ---------- */
function criarCartaoTop3() {
  const hoje = hojeTexto();
  const salvas = dados.top3[hoje] || [];
  const prioridades = [0, 1, 2].map(function (posicao) {
    return { texto: (salvas[posicao] && salvas[posicao].texto) || '', feito: !!(salvas[posicao] && salvas[posicao].feito) };
  });

  function contarFeitas() {
    return prioridades.filter(function (p) { return p.texto && p.feito; }).length;
  }

  const cartao = criarElemento(
    '<section class="cartao cartao-top3">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Top 3 de hoje</h2>' +
      '<span class="texto-suave texto-pequeno" data-contador>' + contarFeitas() + '/3 feitas</span></div>' +
      '<div class="top3">' + prioridades.map(function (prioridade, posicao) {
        return '<div class="top3-linha' + (prioridade.feito ? ' feito' : '') + '" data-posicao="' + posicao + '">' +
          '<span class="top3-numero">' + (posicao + 1) + '</span>' +
          '<input type="text" maxlength="140" placeholder="' + ['A coisa mais importante de hoje', 'Segunda prioridade', 'Terceira prioridade'][posicao] + '" ' +
            'aria-label="Prioridade ' + (posicao + 1) + '" value="' + escaparHtml(prioridade.texto) + '">' +
          '<input type="checkbox" class="marcador" aria-label="Marcar prioridade ' + (posicao + 1) + ' como feita"' + (prioridade.feito ? ' checked' : '') + '>' +
        '</div>';
      }).join('') + '</div>' +
    '</section>'
  );

  function salvar() {
    dados.top3[hoje] = prioridades.map(function (p) { return { texto: p.texto, feito: p.feito }; });
    salvarDados();
    cartao.querySelector('[data-contador]').textContent = contarFeitas() + '/3 feitas';
  }

  cartao.querySelectorAll('.top3-linha').forEach(function (linha) {
    const posicao = Number(linha.dataset.posicao);
    const campoTexto = linha.querySelector('input[type="text"]');
    const caixa = linha.querySelector('input[type="checkbox"]');
    campoTexto.addEventListener('change', function () {
      prioridades[posicao].texto = campoTexto.value.trim();
      salvar();
    });
    campoTexto.addEventListener('keydown', function (evento) {
      if (evento.key === 'Enter') campoTexto.blur();
    });
    caixa.addEventListener('change', function () {
      prioridades[posicao].feito = caixa.checked;
      linha.classList.toggle('feito', caixa.checked);
      salvar();
      if (caixa.checked && contarFeitas() === 3) mostrarAviso('As 3 prioridades de hoje estão feitas!');
    });
  });
  return cartao;
}


/* ---------- Registro rápido no diário ---------- */
function criarCartaoRegistroRapido(espaco) {
  const cartao = criarElemento(
    '<section class="cartao cartao-registro-rapido">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Registro rápido</h2>' +
      '<a class="link-discreto" href="#/diario">Abrir diário</a></div>' +
      '<form>' +
        '<textarea name="texto" rows="3" required maxlength="2000" placeholder="O que você fez hoje? Ex.: Fechei contrato com a cliente indicada pela Ana."></textarea>' +
        '<div class="linha-acoes">' +
          (espaco === 'geral' ? '<select name="espaco" aria-label="Espaço" class="select-compacto">' + opcoesDeSelect(OPCOES_DE_ESPACO, 'escritorio') + '</select>' : '') +
          '<label class="interruptor interruptor-compacto"><input type="checkbox" name="conquista"><span class="interruptor-trilho"></span><span>Conquista</span></label>' +
          '<span class="espacador"></span>' +
          '<button type="button" class="botao botao-fantasma" data-com-provas>' + icone('anexo') + 'Com provas</button>' +
          '<button type="submit" class="botao botao-primario">Registrar</button>' +
        '</div>' +
      '</form>' +
    '</section>'
  );
  const formulario = cartao.querySelector('form');

  function espacoEscolhido() {
    return espaco === 'geral' ? formulario.elements.espaco.value : espaco;
  }

  formulario.addEventListener('submit', function (evento) {
    evento.preventDefault();
    const valores = lerFormulario(formulario);
    if (!valores.texto) return;
    adicionarItem('diario', {
      data: hojeTexto(),
      espaco: espacoEscolhido(),
      texto: valores.texto,
      conquista: !!valores.conquista,
      ligadoA: null,
      provas: []
    });
    mostrarAviso(valores.conquista ? 'Conquista registrada!' : 'Registrado no diário');
    atualizarTela();
  });

  // Abre o formulário completo do diário, já com o que foi digitado
  cartao.querySelector('[data-com-provas]').addEventListener('click', function () {
    abrirFormularioDeRegistro(null, {
      texto: formulario.elements.texto.value,
      espaco: espacoEscolhido(),
      conquista: formulario.elements.conquista.checked
    });
  });
  return cartao;
}


/* ---------- Metas ---------- */
function criarCartaoMetas(espaco) {
  const anoAtual = new Date().getFullYear();
  const metasFuturas = filtrarPorEspaco(dados.metas, espaco).filter(function (meta) { return Number(meta.ano) >= anoAtual; });
  // Mostra o ano mais próximo que tem metas (ex.: em dezembro, já as de 2027)
  const ano = metasFuturas.length ? Math.min.apply(null, metasFuturas.map(function (m) { return Number(m.ano); })) : anoAtual;
  const metasDoAno = metasFuturas.filter(function (meta) { return Number(meta.ano) === ano; });

  const cartao = criarElemento(
    '<section class="cartao cartao-metas">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Metas de ' + ano + '</h2>' +
      '<a class="link-discreto" href="#/metas">Ver metas</a></div>' +
    '</section>'
  );

  if (metasDoAno.length === 0) {
    cartao.appendChild(criarElemento('<p class="texto-suave texto-pequeno">Você ainda não cadastrou metas. Quando cadastrar, o progresso de cada uma aparece aqui.</p>'));
    return cartao;
  }

  const media = Math.round(metasDoAno.reduce(function (soma, meta) { return soma + calcularProgressoDaMeta(meta); }, 0) / metasDoAno.length);
  const principais = metasDoAno.slice().sort(function (a, b) { return calcularProgressoDaMeta(b) - calcularProgressoDaMeta(a); }).slice(0, 4);

  cartao.appendChild(criarElemento(
    '<div class="lista-metas">' +
      '<div class="meta-linha meta-geral"><span>Progresso geral</span><strong>' + media + '%</strong></div>' +
      '<div class="barra-progresso"><span style="width:' + media + '%"></span></div>' +
      principais.map(function (meta) {
        const progresso = calcularProgressoDaMeta(meta);
        return '<div class="meta-item"><div class="meta-linha"><span>' + escaparHtml(meta.titulo) + '</span><span class="texto-suave">' + progresso + '%</span></div>' +
          '<div class="barra-progresso barra-fina"><span style="width:' + progresso + '%"></span></div></div>';
      }).join('') +
      (metasDoAno.length > principais.length ? '<p class="texto-suave texto-pequeno">e mais ' + plural(metasDoAno.length - principais.length, 'meta', 'metas') + '</p>' : '') +
    '</div>'
  ));
  return cartao;
}
