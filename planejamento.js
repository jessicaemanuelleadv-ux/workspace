/* =========================================================
   planejamento.js — tela "Planejamento" (abas Semana, Mês e Ano)
   - Semana: 7 colunas com tudo o que acontece em cada dia + revisão semanal
   - Mês: calendário com marcadores coloridos por espaço
   - Ano: 12 cartões com o resumo de cada mês + metas do ano
   Cada aba tem um campo de "foco" que fica salvo em dados.focos.
   ========================================================= */

const estadoDoPlanejamento = {
  aba: 'semana',
  semana: inicioDaSemana(hojeTexto()),           // segunda-feira da semana mostrada
  ano: Number(hojeTexto().slice(0, 4)),
  mes: Number(hojeTexto().slice(5, 7)),
  diaSelecionado: hojeTexto(),
  anoDoAno: Number(hojeTexto().slice(0, 4))
};


/* ---------- Tudo o que acontece num período ---------- */
// Devolve { "aaaa-mm-dd": [ { titulo, detalhe, hora, espaco, tela, icone, feito, urgente, sensivel } ] }
function itensDoPeriodo(inicio, fim, espaco) {
  const porDia = {};
  function noPeriodo(data) { return data && data >= inicio && data <= fim; }
  function incluir(data, item) { (porDia[data] = porDia[data] || []).push(item); }
  const veEscritorio = espaco !== 'amoratta';
  const veAmoratta = espaco !== 'escritorio';

  filtrarPorEspaco(dados.tarefas, espaco).forEach(function (tarefa) {
    if (!noPeriodo(tarefa.prazo)) return;
    incluir(tarefa.prazo, { titulo: tarefa.titulo, detalhe: 'Tarefa', espaco: tarefa.espaco, tela: 'tarefas', icone: 'quadro', feito: tarefa.status === 'concluida' });
  });

  if (veEscritorio) {
    dados.prazos.forEach(function (prazo) {
      const processo = nomeDoProcesso(prazo.processoId);
      if (noPeriodo(prazo.dataFinal)) {
        incluir(prazo.dataFinal, { titulo: 'Prazo fatal: ' + prazo.descricao, detalhe: processo, sensivel: true, espaco: 'escritorio', tela: 'prazos', icone: 'relogio', feito: prazo.cumprido, urgente: !prazo.cumprido });
      }
      if (prazo.dataInterna && prazo.dataInterna !== prazo.dataFinal && noPeriodo(prazo.dataInterna) && !prazo.cumprido) {
        incluir(prazo.dataInterna, { titulo: 'Prazo interno: ' + prazo.descricao, detalhe: processo, sensivel: true, espaco: 'escritorio', tela: 'prazos', icone: 'relogio' });
      }
    });
    dados.agenda.forEach(function (compromisso) {
      if (!noPeriodo(compromisso.data)) return;
      incluir(compromisso.data, { titulo: compromisso.titulo || TIPOS_DE_COMPROMISSO[compromisso.tipo], hora: compromisso.hora, detalhe: TIPOS_DE_COMPROMISSO[compromisso.tipo], espaco: 'escritorio', tela: 'agenda', icone: 'agenda' });
    });
    dados.honorarios.forEach(function (honorario) {
      if (honorario.situacao === 'orcamento') return;
      (honorario.parcelas || []).forEach(function (parcela) {
        if (!noPeriodo(parcela.vencimento)) return;
        incluir(parcela.vencimento, { titulo: 'Parcela de honorários', detalhe: (nomeDoClienteEscritorio(honorario.clienteId) || 'Cliente') + ' · ' + formatarDinheiro(parcela.valor), sensivel: true, espaco: 'escritorio', tela: 'honorarios', icone: 'moeda', feito: parcela.status === 'recebido' });
      });
    });
    dados.clientesEscritorio.forEach(function (cliente) {
      if (!cliente.proximoPasso || !noPeriodo(cliente.proximoPassoData)) return;
      incluir(cliente.proximoPassoData, { titulo: cliente.proximoPasso, detalhe: nomeDoClienteEscritorio(cliente.id), sensivel: true, espaco: 'escritorio', tela: 'clientes', icone: 'pessoas' });
    });
  }

  if (veAmoratta) {
    dados.encomendas.forEach(function (encomenda) {
      if (encomenda.status === 'cancelada' || !noPeriodo(encomenda.dataEntrega)) return;
      incluir(encomenda.dataEntrega, { titulo: (encomenda.formaEntrega === 'entrega' ? 'Entrega: ' : 'Retirada: ') + encomenda.clienteNome, hora: encomenda.horaEntrega, detalhe: resumoDosItens(encomenda), sensivel: true, espaco: 'amoratta', tela: 'encomendas', icone: 'bolo', feito: encomenda.status === 'entregue' });
    });
    // Datas especiais de clientes (aniversários) que caem no período
    dados.clientesDoceria.forEach(function (cliente) {
      (cliente.datasEspeciais || []).forEach(function (dataEspecial) {
        if (!dataEspecial.diaMes) return;
        for (let ano = Number(inicio.slice(0, 4)); ano <= Number(fim.slice(0, 4)); ano++) {
          const data = ano + '-' + dataEspecial.diaMes;
          if (ehDataValida(data) && noPeriodo(data)) {
            incluir(data, { titulo: (dataEspecial.descricao || 'Data especial') + ': ' + cliente.nome, detalhe: 'Ofereça uma encomenda', sensivel: true, espaco: 'amoratta', tela: 'clientes-doceria', icone: 'coracao' });
          }
        }
      });
    });
  }

  filtrarPorEspaco(dados.diario, espaco).forEach(function (registro) {
    if (!noPeriodo(registro.data)) return;
    incluir(registro.data, { titulo: registro.conquista ? 'Conquista registrada' : 'Registro no diário', detalhe: registro.texto, espaco: registro.espaco, tela: 'diario', icone: registro.conquista ? 'estrela' : 'livro', feito: true, ehDiario: true });
  });

  // Em cada dia: com horário primeiro (em ordem), depois o resto
  Object.keys(porDia).forEach(function (data) {
    porDia[data].sort(function (a, b) {
      if (a.hora && !b.hora) return -1;
      if (!a.hora && b.hora) return 1;
      if (a.hora && b.hora) return a.hora.localeCompare(b.hora);
      return (a.ehDiario ? 1 : 0) - (b.ehDiario ? 1 : 0);
    });
  });
  return porDia;
}

function htmlDoItemDoPlano(item, mostrarEspaco) {
  return '<li><a href="#/' + item.tela + '" class="item-plano item-' + item.espaco + (item.feito ? ' feito' : '') + (item.urgente ? ' urgente' : '') + '"' +
    (item.detalhe ? ' title="' + escaparHtml(item.detalhe) + '"' : '') + '>' +
    icone(item.icone) +
    '<span class="item-plano-texto">' + (item.hora ? '<span class="item-plano-hora">' + item.hora + '</span> ' : '') +
      '<span class="' + (item.sensivel ? 'sensivel' : '') + '">' + escaparHtml(item.titulo) + '</span></span>' +
    (mostrarEspaco ? '<span class="ponto ponto-' + item.espaco + '" title="' + NOMES_DOS_ESPACOS[item.espaco] + '"></span>' : '') +
  '</a></li>';
}

// Campo de foco (semana, mês ou ano), salvo ao sair do campo
function criarCampoDeFoco(chave, rotulo, exemplo) {
  const cartao = criarElemento(
    '<section class="cartao foco">' +
      '<label class="campo"><span class="campo-rotulo">' + icone('alvo') + rotulo + '</span>' +
        '<input type="text" maxlength="200" placeholder="' + escaparHtml(exemplo) + '" value="' + escaparHtml(dados.focos[chave] || '') + '"></label>' +
    '</section>'
  );
  const campo = cartao.querySelector('input');
  campo.addEventListener('change', function () {
    if (campo.value.trim()) dados.focos[chave] = campo.value.trim();
    else delete dados.focos[chave];
    if (salvarDados()) mostrarAviso('Foco salvo');
  });
  campo.addEventListener('keydown', function (evento) { if (evento.key === 'Enter') campo.blur(); });
  return cartao;
}


/* ---------- A tela ---------- */
registrarTela('planejamento', {
  titulo: 'Planejamento',
  renderizar: function (container) {
    const abas = criarElemento(
      '<div class="grupo-opcoes abas-planejamento" role="tablist" aria-label="Período">' +
        [['semana', 'Semana'], ['mes', 'Mês'], ['ano', 'Ano']].map(function (aba) {
          const ativa = estadoDoPlanejamento.aba === aba[0];
          return '<button type="button" role="tab" aria-selected="' + ativa + '" class="opcao' + (ativa ? ' ativa' : '') + '" data-aba="' + aba[0] + '">' + aba[1] + '</button>';
        }).join('') +
      '</div>'
    );
    abas.addEventListener('click', function (evento) {
      const botao = evento.target.closest('[data-aba]');
      if (botao) { estadoDoPlanejamento.aba = botao.dataset.aba; renderizarTelaAtual(); }
    });
    container.appendChild(abas);

    if (estadoDoPlanejamento.aba === 'mes') desenharAbaDoMes(container);
    else if (estadoDoPlanejamento.aba === 'ano') desenharAbaDoAno(container);
    else desenharAbaDaSemana(container);
  }
});

// Barra com setas para navegar (semana, mês ou ano)
function criarNavegacao(titulo, subtitulo, aoMudar, aoVoltarParaHoje, rotuloHoje) {
  const barra = criarElemento(
    '<section class="cartao barra-mes">' +
      '<div class="navegacao-mes">' +
        '<button type="button" class="botao-icone" data-mudar="-1" aria-label="Anterior">' + icone('setaEsquerda') + '</button>' +
        '<div class="navegacao-mes-titulo"><h2>' + titulo + '</h2>' + (subtitulo ? '<p>' + subtitulo + '</p>' : '') + '</div>' +
        '<button type="button" class="botao-icone" data-mudar="1" aria-label="Próximo">' + icone('setaDireita') + '</button>' +
      '</div>' +
      '<div class="barra-mes-botoes"><button type="button" class="botao botao-secundario" data-voltar>' + rotuloHoje + '</button></div>' +
    '</section>'
  );
  barra.addEventListener('click', function (evento) {
    const mudar = evento.target.closest('[data-mudar]');
    if (mudar) aoMudar(Number(mudar.dataset.mudar));
    if (evento.target.closest('[data-voltar]')) aoVoltarParaHoje();
  });
  return barra;
}


/* ---------- Aba Semana ---------- */
function desenharAbaDaSemana(container) {
  const estado = estadoDoPlanejamento;
  const espaco = espacoSelecionado();
  const inicio = estado.semana;
  const fim = somarDias(inicio, 6);
  const hoje = hojeTexto();
  const porDia = itensDoPeriodo(inicio, fim, espaco);
  const total = Object.keys(porDia).reduce(function (soma, dia) { return soma + porDia[dia].filter(function (i) { return !i.ehDiario; }).length; }, 0);

  const titulo = 'Semana de ' + Number(inicio.slice(8, 10)) + (inicio.slice(5, 7) !== fim.slice(5, 7) ? ' de ' + NOMES_DOS_MESES[Number(inicio.slice(5, 7)) - 1] : '') +
    ' a ' + Number(fim.slice(8, 10)) + ' de ' + NOMES_DOS_MESES[Number(fim.slice(5, 7)) - 1];
  container.appendChild(criarNavegacao(titulo, plural(total, 'compromisso', 'compromissos') + ' · ' + NOMES_DOS_ESPACOS[espaco],
    function (direcao) { estado.semana = somarDias(estado.semana, 7 * direcao); renderizarTelaAtual(); },
    function () { estado.semana = inicioDaSemana(hoje); renderizarTelaAtual(); }, 'Esta semana'));

  container.appendChild(criarCampoDeFoco('semana-' + inicio, 'Foco da semana', 'Ex.: Fechar 2 contratos e entregar as encomendas de Natal sem correria'));

  let colunas = '';
  for (let i = 0; i < 7; i++) {
    const dia = somarDias(inicio, i);
    const itens = porDia[dia] || [];
    // Nome do feriado; no Escritório, os dias úteis do recesso aparecem como "Recesso forense"
    const motivo = motivoDeNaoSerDiaUtil(dia);
    let feriado = motivo && motivo.indexOf('feriado') === 0 ? motivo.replace('feriado: ', '') : '';
    if (!feriado && espaco !== 'amoratta' && ehRecessoForense(dia) && !ehFimDeSemana(dia)) feriado = 'Recesso forense';
    colunas += '<section class="dia-da-semana' + (dia === hoje ? ' hoje' : '') + (dia < hoje ? ' passado' : '') + '">' +
      '<header><span class="dia-da-semana-nome">' + NOMES_CURTOS_DOS_DIAS[diaDaSemana(dia)] + '</span>' +
        '<span class="dia-da-semana-numero">' + Number(dia.slice(8, 10)) + '</span>' +
        (feriado ? '<span class="dia-da-semana-feriado" title="' + escaparHtml(feriado) + '">' + escaparHtml(feriado) + '</span>' : '') + '</header>' +
      // Na semana, a cor da borda já mostra o espaço (sem bolinha, para sobrar espaço no texto)
      (itens.length ? '<ul class="itens-do-dia">' + itens.map(function (item) { return htmlDoItemDoPlano(item, false); }).join('') + '</ul>'
        : '<p class="dia-vazio">Livre</p>') +
    '</section>';
  }
  container.appendChild(criarElemento('<div class="semana-planejamento">' + colunas + '</div>'));
  container.appendChild(criarRevisaoSemanal(inicio));
}

function criarRevisaoSemanal(semana) {
  const existente = dados.revisoesSemanais.find(function (r) { return r.semana === semana; }) || {};
  const anteriores = dados.revisoesSemanais.filter(function (r) { return r.semana !== semana; })
    .sort(function (a, b) { return b.semana.localeCompare(a.semana); });

  const cartao = criarElemento(
    '<section class="cartao revisao-semanal">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Revisão da semana</h2>' +
        (existente.id ? '<span class="etiqueta etiqueta-salvia">' + icone('check') + 'Feita</span>' : '<span class="texto-suave texto-pequeno">Bom para sexta ou domingo</span>') + '</div>' +
      '<form class="formulario" data-revisao>' +
        '<label class="campo"><span class="campo-rotulo">O que deu certo?</span><textarea name="deuCerto" rows="3">' + escaparHtml(existente.deuCerto) + '</textarea></label>' +
        '<label class="campo"><span class="campo-rotulo">O que posso melhorar?</span><textarea name="melhorar" rows="3">' + escaparHtml(existente.melhorar) + '</textarea></label>' +
        '<label class="campo ocupa-tudo"><span class="campo-rotulo">Qual o foco da próxima semana?</span><input type="text" name="focoProximaSemana" maxlength="200" value="' + escaparHtml(existente.focoProximaSemana) + '"></label>' +
        '<div class="ocupa-tudo"><button type="submit" class="botao botao-primario">' + icone('check') + 'Salvar revisão</button></div>' +
      '</form>' +
      (anteriores.length ? '<details class="historico-revisoes"><summary>Revisões anteriores (' + anteriores.length + ')</summary>' +
        anteriores.map(function (revisao) {
          return '<article class="revisao-antiga"><h4>Semana de ' + formatarData(revisao.semana) +
            ' <button type="button" class="botao botao-fantasma botao-pequeno" data-abrir-semana="' + revisao.semana + '">Abrir semana</button></h4>' +
            (revisao.deuCerto ? '<p><strong>Deu certo:</strong> ' + escaparHtml(revisao.deuCerto) + '</p>' : '') +
            (revisao.melhorar ? '<p><strong>Melhorar:</strong> ' + escaparHtml(revisao.melhorar) + '</p>' : '') +
            (revisao.focoProximaSemana ? '<p><strong>Foco seguinte:</strong> ' + escaparHtml(revisao.focoProximaSemana) + '</p>' : '') +
          '</article>';
        }).join('') + '</details>' : '') +
    '</section>'
  );

  cartao.addEventListener('submit', function (evento) {
    evento.preventDefault();
    const valores = lerFormulario(evento.target);
    if (!valores.deuCerto && !valores.melhorar && !valores.focoProximaSemana) { mostrarAviso('Escreva pelo menos uma resposta.', 'info'); return; }
    const campos = { semana: semana, deuCerto: valores.deuCerto, melhorar: valores.melhorar, focoProximaSemana: valores.focoProximaSemana };
    if (existente.id) atualizarItem('revisoesSemanais', existente.id, campos);
    else adicionarItem('revisoesSemanais', campos);
    // O foco da próxima semana já vira o foco dela (se ainda não tiver um)
    const proxima = 'semana-' + somarDias(semana, 7);
    let mensagem = 'Revisão salva';
    if (valores.focoProximaSemana && !dados.focos[proxima]) {
      dados.focos[proxima] = valores.focoProximaSemana;
      salvarDados();
      mensagem += '. O foco já ficou marcado na próxima semana.';
    }
    mostrarAviso(mensagem);
    atualizarTela();
  });
  cartao.addEventListener('click', function (evento) {
    const abrir = evento.target.closest('[data-abrir-semana]');
    if (abrir) { estadoDoPlanejamento.semana = abrir.dataset.abrirSemana; renderizarTelaAtual(); }
  });
  return cartao;
}


/* ---------- Aba Mês ---------- */
function desenharAbaDoMes(container) {
  const estado = estadoDoPlanejamento;
  const espaco = espacoSelecionado();
  const primeiro = estado.ano + '-' + doisDigitos(estado.mes) + '-01';
  const inicio = inicioDaSemana(primeiro);
  const fim = somarDias(inicioDaSemana(somarDias(somarMeses(primeiro, 1), -1)), 6);
  const porDia = itensDoPeriodo(inicio, fim, espaco);
  const hoje = hojeTexto();

  container.appendChild(criarNavegacao(nomeDoMesComAno(estado.ano, estado.mes), NOMES_DOS_ESPACOS[espaco],
    function (direcao) {
      const novo = somarMeses(primeiro, direcao);
      estado.ano = Number(novo.slice(0, 4)); estado.mes = Number(novo.slice(5, 7));
      estado.diaSelecionado = novo.slice(0, 7) === hoje.slice(0, 7) ? hoje : novo;
      renderizarTelaAtual();
    },
    function () { estado.ano = Number(hoje.slice(0, 4)); estado.mes = Number(hoje.slice(5, 7)); estado.diaSelecionado = hoje; renderizarTelaAtual(); }, 'Este mês'));

  container.appendChild(criarCampoDeFoco('mes-' + primeiro.slice(0, 7), 'Foco do mês', 'Ex.: Organizar a carteira de clientes e lançar o cardápio de Páscoa'));

  const legenda = espaco === 'geral'
    ? '<p class="legenda-calendario"><span><span class="ponto ponto-escritorio"></span>Escritório</span><span><span class="ponto ponto-amoratta"></span>Amoratta</span></p>' : '';
  const calendario = criarElemento('<section class="cartao calendario-planejamento">' + legenda +
    htmlDoCalendarioDoMes(estado.ano, estado.mes, function (dia) {
      const itens = (porDia[dia] || []).filter(function (item) { return !item.ehDiario; });
      const motivo = motivoDeNaoSerDiaUtil(dia);
      const feriado = motivo && motivo.indexOf('feriado') === 0 ? '<span class="calendario-feriado">' + escaparHtml(motivo.replace('feriado: ', '')) + '</span>' : '';
      if (!itens.length) return feriado;
      const marcas = itens.slice(0, 5).map(function (item) { return '<span class="ponto ponto-' + item.espaco + (item.urgente ? ' ponto-urgente' : '') + '"></span>'; }).join('');
      return '<span class="calendario-marcas">' + marcas + '</span><span class="calendario-contagem">' + itens.length + '</span>' +
        '<span class="calendario-previa">' + escaparHtml(itens[0].titulo) + '</span>' + feriado;
    }, estado.diaSelecionado) + '</section>');
  calendario.addEventListener('click', function (evento) {
    const dia = evento.target.closest('[data-dia]');
    if (!dia) return;
    estado.diaSelecionado = dia.dataset.dia;
    if (dia.classList.contains('fora-do-mes')) { estado.ano = Number(dia.dataset.dia.slice(0, 4)); estado.mes = Number(dia.dataset.dia.slice(5, 7)); }
    atualizarTela();
  });
  container.appendChild(calendario);

  const doDia = porDia[estado.diaSelecionado] || [];
  container.appendChild(criarElemento(
    '<section class="cartao">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">' + formatarDataPorExtenso(estado.diaSelecionado) + '</h2>' +
      '<span class="texto-suave texto-pequeno">' + plural(doDia.length, 'item', 'itens') + '</span></div>' +
      (doDia.length ? '<ul class="itens-do-dia itens-do-dia-largo">' + doDia.map(function (item) { return htmlDoItemDoPlano(item, espaco === 'geral'); }).join('') + '</ul>'
        : '<p class="tudo-certo">' + icone('sol') + 'Nada marcado neste dia.</p>') +
    '</section>'
  ));
}


/* ---------- Aba Ano ---------- */
function desenharAbaDoAno(container) {
  const estado = estadoDoPlanejamento;
  const espaco = espacoSelecionado();
  const ano = estado.anoDoAno;
  const hoje = hojeTexto();

  container.appendChild(criarNavegacao(String(ano), NOMES_DOS_ESPACOS[espaco],
    function (direcao) { estado.anoDoAno += direcao; renderizarTelaAtual(); },
    function () { estado.anoDoAno = Number(hoje.slice(0, 4)); renderizarTelaAtual(); }, 'Este ano'));
  container.appendChild(criarCampoDeFoco('ano-' + ano, 'Foco do ano', 'Ex.: Ano de crescer com consistência'));

  const veEscritorio = espaco !== 'amoratta';
  const veAmoratta = espaco !== 'escritorio';
  const honorarios = veEscritorio ? receitasDoEscritorioPorMes(ano) : null;
  const faturamento = veAmoratta ? receitasDaAmorattaPorMes(ano) : null;

  let cartoes = '';
  for (let mes = 1; mes <= 12; mes++) {
    const chave = ano + '-' + doisDigitos(mes);
    const tarefas = filtrarPorEspaco(dados.tarefas, espaco).filter(function (t) { return t.status === 'concluida' && String(t.concluidaEm).slice(0, 7) === chave; }).length;
    const conquistas = filtrarPorEspaco(dados.diario, espaco).filter(function (r) { return r.conquista && String(r.data).slice(0, 7) === chave; }).length;
    const ehAtual = chave === hoje.slice(0, 7);
    const futuro = chave > hoje.slice(0, 7);
    cartoes += '<button type="button" class="cartao mes-do-ano' + (ehAtual ? ' atual' : '') + (futuro ? ' futuro' : '') + '" data-mes="' + mes + '">' +
      '<h3>' + capitalizar(NOMES_DOS_MESES[mes - 1]) + '</h3>' +
      '<dl>' +
        '<div><dt>' + icone('check') + 'Tarefas feitas</dt><dd>' + tarefas + '</dd></div>' +
        '<div><dt>' + icone('estrela') + 'Conquistas</dt><dd>' + conquistas + '</dd></div>' +
        (veEscritorio ? '<div><dt>' + icone('balanca') + 'Honorários</dt><dd class="sensivel">' + formatarDinheiroCurto(honorarios[mes - 1]) + '</dd></div>' : '') +
        (veAmoratta ? '<div><dt>' + icone('bolo') + 'Amoratta</dt><dd class="sensivel">' + formatarDinheiroCurto(faturamento[mes - 1]) + '</dd></div>' : '') +
      '</dl>' +
    '</button>';
  }
  const grade = criarElemento('<div class="grade-do-ano">' + cartoes + '</div>');
  grade.addEventListener('click', function (evento) {
    const cartao = evento.target.closest('[data-mes]');
    if (!cartao) return;
    estado.aba = 'mes'; estado.ano = ano; estado.mes = Number(cartao.dataset.mes);
    estado.diaSelecionado = ano + '-' + doisDigitos(estado.mes) + '-01';
    renderizarTelaAtual();
  });
  container.appendChild(grade);

  // Metas do ano
  const metas = metasDoAno(ano, espaco);
  const cartaoDeMetas = criarElemento(
    '<section class="cartao">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Metas de ' + ano + '</h2><a class="link-discreto" href="#/metas" data-ir-metas>Ver metas</a></div>' +
      (metas.length === 0 ? '<p class="texto-suave texto-pequeno">Nenhuma meta para ' + ano + '. Cadastre na tela Metas.</p>' :
        '<div class="lista-metas"><div class="meta-linha meta-geral"><span>Progresso geral</span><strong>' + progressoGeral(metas) + '%</strong></div>' +
        '<div class="barra-progresso"><span style="width:' + progressoGeral(metas) + '%"></span></div>' +
        metas.map(function (meta) {
          const progresso = calcularProgressoDaMeta(meta);
          return '<div class="meta-item"><div class="meta-linha"><span>' + escaparHtml(meta.titulo) + '</span><span class="texto-suave">' + progresso + '%</span></div>' +
            '<div class="barra-progresso barra-fina"><span style="width:' + progresso + '%"></span></div></div>';
        }).join('') + '</div>') +
    '</section>'
  );
  cartaoDeMetas.querySelector('[data-ir-metas]').addEventListener('click', function () { estadoDasMetas.ano = ano; });
  container.appendChild(cartaoDeMetas);
}
