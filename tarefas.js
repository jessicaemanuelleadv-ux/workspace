/* =========================================================
   tarefas.js — tela "Tarefas" (quadro Kanban)
   Colunas: A fazer → Em andamento → Concluída.
   No computador dá para arrastar os cartões; no celular, usar as setas.
   ========================================================= */

const COLUNAS_DO_QUADRO = [
  { status: 'a-fazer', titulo: 'A fazer', vazio: 'Nada por fazer. Que tal criar uma tarefa?' },
  { status: 'andamento', titulo: 'Em andamento', vazio: 'Arraste para cá o que você começou.' },
  { status: 'concluida', titulo: 'Concluída', vazio: 'As tarefas feitas aparecem aqui.' }
];
const ORDEM_DOS_STATUS = ['a-fazer', 'andamento', 'concluida'];

const PRIORIDADES = {
  alta: { rotulo: 'Alta', cor: 'vermelho', ordem: 0 },
  media: { rotulo: 'Média', cor: 'ambar', ordem: 1 },
  baixa: { rotulo: 'Baixa', cor: 'salvia', ordem: 2 }
};

// Quantas concluídas mostrar antes do botão "ver mais"
const LIMITE_DE_CONCLUIDAS = 12;

// Filtros da tela (valem enquanto a página estiver aberta)
const filtrosDasTarefas = { prioridade: 'todas', vinculo: 'todos', busca: '', verTodasConcluidas: false };

registrarTela('tarefas', {
  titulo: 'Tarefas',
  renderizar: function (container) {
    container.appendChild(criarBarraDeFiltrosDasTarefas());
    container.appendChild(criarElemento('<div id="area-do-quadro"></div>'));
    desenharQuadro();
  }
});


/* ---------- Ligações da tarefa (processo, cliente, encomenda) ---------- */
function vinculosDaTarefa(tarefa) {
  const vinculos = [];
  if (tarefa.processoId) vinculos.push({ chave: 'processo:' + tarefa.processoId, icone: 'balanca', nome: nomeDoProcesso(tarefa.processoId) || 'Processo excluído' });
  if (tarefa.clienteId) vinculos.push({ chave: 'cliente:' + tarefa.clienteId, icone: 'pessoas', nome: nomeDoClienteEscritorio(tarefa.clienteId) || 'Cliente excluído' });
  if (tarefa.encomendaId) vinculos.push({ chave: 'encomenda:' + tarefa.encomendaId, icone: 'bolo', nome: nomeDaEncomenda(tarefa.encomendaId) || 'Encomenda excluída' });
  return vinculos;
}


/* ---------- Barra de filtros ---------- */
function criarBarraDeFiltrosDasTarefas() {
  const tarefasDoEspaco = filtrarPorEspaco(dados.tarefas, espacoSelecionado());

  // Só oferece no filtro os processos/clientes/encomendas que têm tarefas
  const vinculosUsados = {};
  tarefasDoEspaco.forEach(function (tarefa) {
    vinculosDaTarefa(tarefa).forEach(function (vinculo) { vinculosUsados[vinculo.chave] = vinculo.nome; });
  });
  if (!vinculosUsados[filtrosDasTarefas.vinculo]) filtrosDasTarefas.vinculo = 'todos';

  const opcoesDePrioridade = [{ valor: 'todas', rotulo: 'Todas as prioridades' }].concat(
    Object.keys(PRIORIDADES).map(function (chave) { return { valor: chave, rotulo: 'Prioridade ' + PRIORIDADES[chave].rotulo.toLowerCase() }; })
  );
  const opcoesDeVinculo = [{ valor: 'todos', rotulo: 'Todos os processos, clientes e encomendas' }].concat(
    Object.keys(vinculosUsados).map(function (chave) { return { valor: chave, rotulo: vinculosUsados[chave] }; })
  );

  const barra = criarElemento(
    '<section class="barra-filtros">' +
      '<input type="search" id="busca-tarefas" placeholder="Buscar tarefa…" aria-label="Buscar tarefa" value="' + escaparHtml(filtrosDasTarefas.busca) + '">' +
      '<select id="filtro-prioridade" aria-label="Filtrar por prioridade">' + opcoesDeSelect(opcoesDePrioridade, filtrosDasTarefas.prioridade) + '</select>' +
      (Object.keys(vinculosUsados).length > 0
        ? '<select id="filtro-vinculo" aria-label="Filtrar por processo, cliente ou encomenda">' + opcoesDeSelect(opcoesDeVinculo, filtrosDasTarefas.vinculo) + '</select>'
        : '') +
      '<button type="button" class="botao botao-primario" id="botao-nova-tarefa">' + icone('mais') + 'Nova tarefa</button>' +
    '</section>'
  );

  barra.querySelector('#busca-tarefas').addEventListener('input', function (evento) {
    filtrosDasTarefas.busca = evento.target.value;
    desenharQuadro();
  });
  barra.querySelector('#filtro-prioridade').addEventListener('change', function (evento) {
    filtrosDasTarefas.prioridade = evento.target.value;
    desenharQuadro();
  });
  const filtroVinculo = barra.querySelector('#filtro-vinculo');
  if (filtroVinculo) {
    filtroVinculo.addEventListener('change', function (evento) {
      filtrosDasTarefas.vinculo = evento.target.value;
      desenharQuadro();
    });
  }
  barra.querySelector('#botao-nova-tarefa').addEventListener('click', function () { abrirFormularioDeTarefa(); });
  return barra;
}

function passaNosFiltros(tarefa) {
  if (filtrosDasTarefas.prioridade !== 'todas' && tarefa.prioridade !== filtrosDasTarefas.prioridade) return false;
  if (filtrosDasTarefas.vinculo !== 'todos') {
    const temVinculo = vinculosDaTarefa(tarefa).some(function (vinculo) { return vinculo.chave === filtrosDasTarefas.vinculo; });
    if (!temVinculo) return false;
  }
  if (filtrosDasTarefas.busca) {
    return textoContem(tarefa.titulo + ' ' + (tarefa.notas || ''), filtrosDasTarefas.busca);
  }
  return true;
}

// Ordem dentro da coluna: concluídas pela data em que foram feitas (mais recentes primeiro);
// as outras por prazo (sem prazo no fim) e depois por prioridade.
function compararTarefas(a, b) {
  if (a.status === 'concluida') return String(b.concluidaEm || '').localeCompare(String(a.concluidaEm || ''));
  const prazoA = a.prazo || '9999-99-99';
  const prazoB = b.prazo || '9999-99-99';
  if (prazoA !== prazoB) return prazoA < prazoB ? -1 : 1;
  const prioridadeA = (PRIORIDADES[a.prioridade] || PRIORIDADES.media).ordem;
  const prioridadeB = (PRIORIDADES[b.prioridade] || PRIORIDADES.media).ordem;
  if (prioridadeA !== prioridadeB) return prioridadeA - prioridadeB;
  return String(a.criadoEm).localeCompare(String(b.criadoEm));
}


/* ---------- Quadro ---------- */
function desenharQuadro() {
  const area = document.getElementById('area-do-quadro');
  if (!area) return;
  const espaco = espacoSelecionado();
  const todas = filtrarPorEspaco(dados.tarefas, espaco);
  const filtradas = todas.filter(passaNosFiltros);
  area.innerHTML = '';

  if (todas.length === 0) {
    const cartao = criarElemento('<section class="cartao"></section>');
    cartao.appendChild(criarEstadoVazio({
      icone: 'quadro',
      titulo: 'Nenhuma tarefa ainda',
      texto: espaco === 'geral'
        ? 'Crie sua primeira tarefa do Escritório ou da Amoratta. Ela aparece aqui e na tela Hoje.'
        : 'Crie a primeira tarefa da ' + (espaco === 'amoratta' ? 'Amoratta' : 'área do Escritório') + '.',
      rotuloBotao: 'Nova tarefa',
      aoClicar: function () { abrirFormularioDeTarefa(); }
    }));
    area.appendChild(cartao);
    return;
  }

  if (filtradas.length === 0) {
    area.appendChild(criarElemento('<p class="aviso-filtro">' + icone('informacao') + 'Nenhuma tarefa com esses filtros.</p>'));
  }

  const quadro = criarElemento('<div class="quadro"></div>');

  COLUNAS_DO_QUADRO.forEach(function (coluna) {
    let daColuna = filtradas.filter(function (tarefa) { return tarefa.status === coluna.status; }).sort(compararTarefas);
    const total = daColuna.length;
    let escondidas = 0;
    if (coluna.status === 'concluida' && !filtrosDasTarefas.verTodasConcluidas && total > LIMITE_DE_CONCLUIDAS) {
      escondidas = total - LIMITE_DE_CONCLUIDAS;
      daColuna = daColuna.slice(0, LIMITE_DE_CONCLUIDAS);
    }

    const elementoDaColuna = criarElemento(
      '<section class="coluna coluna-' + coluna.status + '" data-status="' + coluna.status + '" aria-label="' + coluna.titulo + '">' +
        '<header class="coluna-topo"><h2 class="coluna-titulo">' + coluna.titulo + '</h2>' +
        '<span class="coluna-contador">' + total + '</span></header>' +
        '<div class="coluna-cartoes"></div>' +
      '</section>'
    );
    const lista = elementoDaColuna.querySelector('.coluna-cartoes');

    if (daColuna.length === 0) lista.innerHTML = '<p class="coluna-vazia">' + coluna.vazio + '</p>';
    daColuna.forEach(function (tarefa) { lista.appendChild(criarCartaoDeTarefa(tarefa, espaco)); });

    if (escondidas > 0) {
      const botaoVerMais = criarElemento('<button type="button" class="botao botao-fantasma">Ver mais ' + plural(escondidas, 'concluída', 'concluídas') + '</button>');
      botaoVerMais.addEventListener('click', function () {
        filtrosDasTarefas.verTodasConcluidas = true;
        desenharQuadro();
      });
      lista.appendChild(botaoVerMais);
    }

    ligarArrastarNaColuna(elementoDaColuna);
    quadro.appendChild(elementoDaColuna);
  });

  quadro.addEventListener('click', cliqueNoQuadro);
  quadro.addEventListener('dragstart', function (evento) {
    const cartao = evento.target.closest('.cartao-tarefa');
    if (!cartao) return;
    evento.dataTransfer.setData('text/plain', cartao.dataset.id);
    evento.dataTransfer.effectAllowed = 'move';
    cartao.classList.add('arrastando');
  });
  quadro.addEventListener('dragend', function (evento) {
    const cartao = evento.target.closest('.cartao-tarefa');
    if (cartao) cartao.classList.remove('arrastando');
    quadro.querySelectorAll('.recebendo').forEach(function (coluna) { coluna.classList.remove('recebendo'); });
  });

  area.appendChild(quadro);
}

function criarCartaoDeTarefa(tarefa, espaco) {
  const prioridade = PRIORIDADES[tarefa.prioridade] || PRIORIDADES.media;
  const posicao = ORDEM_DOS_STATUS.indexOf(tarefa.status);
  const concluida = tarefa.status === 'concluida';

  let seloDoPrazo = '';
  if (concluida && tarefa.concluidaEm) {
    seloDoPrazo = '<span class="etiqueta etiqueta-salvia">' + icone('check') + 'Feita ' + formatarData(tarefa.concluidaEm).slice(0, 5) + '</span>';
  } else if (!concluida && tarefa.prazo) {
    seloDoPrazo = seloDeVencimento(tarefa.prazo);
  }

  const vinculos = vinculosDaTarefa(tarefa).map(function (vinculo) {
    return '<span class="vinculo">' + icone(vinculo.icone) + '<span class="sensivel">' + escaparHtml(vinculo.nome) + '</span></span>';
  }).join('');

  const anterior = COLUNAS_DO_QUADRO[posicao - 1];
  const proxima = COLUNAS_DO_QUADRO[posicao + 1];

  return criarElemento(
    '<article class="cartao-tarefa prioridade-' + (tarefa.prioridade || 'media') + (concluida ? ' concluida' : '') + '" draggable="true" data-id="' + tarefa.id + '">' +
      '<div class="cartao-tarefa-etiquetas">' +
        (espaco === 'geral' ? etiquetaDoEspaco(tarefa.espaco) : '') +
        '<span class="etiqueta etiqueta-' + prioridade.cor + '">' + prioridade.rotulo + '</span>' +
        seloDoPrazo +
      '</div>' +
      '<h3 class="cartao-tarefa-titulo">' + escaparHtml(tarefa.titulo) + '</h3>' +
      (tarefa.notas ? '<p class="cartao-tarefa-notas">' + escaparHtml(tarefa.notas) + '</p>' : '') +
      (vinculos ? '<div class="cartao-tarefa-vinculos">' + vinculos + '</div>' : '') +
      '<div class="cartao-tarefa-rodape">' +
        '<div class="acoes-pequenas">' +
          '<button type="button" class="botao-mini" data-acao="voltar"' + (anterior ? ' title="Voltar para ' + anterior.titulo + '" aria-label="Voltar para ' + anterior.titulo + '"' : ' disabled aria-label="Voltar"') + '>' + icone('setaEsquerda') + '</button>' +
          '<button type="button" class="botao-mini" data-acao="avancar"' + (proxima ? ' title="Mover para ' + proxima.titulo + '" aria-label="Mover para ' + proxima.titulo + '"' : ' disabled aria-label="Avançar"') + '>' + icone('setaDireita') + '</button>' +
        '</div>' +
        '<div class="acoes-pequenas">' +
          '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar tarefa">' + icone('editar') + '</button>' +
          '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir tarefa">' + icone('lixeira') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>'
  );
}

function cliqueNoQuadro(evento) {
  const botao = evento.target.closest('[data-acao]');
  if (!botao) return;
  const tarefa = buscarItem('tarefas', botao.closest('[data-id]').dataset.id);
  if (!tarefa) return;
  const posicao = ORDEM_DOS_STATUS.indexOf(tarefa.status);

  if (botao.dataset.acao === 'voltar') moverTarefa(tarefa.id, ORDEM_DOS_STATUS[posicao - 1]);
  if (botao.dataset.acao === 'avancar') moverTarefa(tarefa.id, ORDEM_DOS_STATUS[posicao + 1]);
  if (botao.dataset.acao === 'editar') abrirFormularioDeTarefa(tarefa);
  if (botao.dataset.acao === 'excluir') excluirTarefa(tarefa);
}

function ligarArrastarNaColuna(coluna) {
  coluna.addEventListener('dragover', function (evento) {
    evento.preventDefault();
    evento.dataTransfer.dropEffect = 'move';
    coluna.classList.add('recebendo');
  });
  coluna.addEventListener('dragleave', function (evento) {
    if (!coluna.contains(evento.relatedTarget)) coluna.classList.remove('recebendo');
  });
  coluna.addEventListener('drop', function (evento) {
    evento.preventDefault();
    coluna.classList.remove('recebendo');
    moverTarefa(evento.dataTransfer.getData('text/plain'), coluna.dataset.status);
  });
}

function moverTarefa(id, novoStatus) {
  const tarefa = buscarItem('tarefas', id);
  if (!tarefa || !novoStatus || tarefa.status === novoStatus) return;
  atualizarItem('tarefas', id, {
    status: novoStatus,
    concluidaEm: novoStatus === 'concluida' ? hojeTexto() : null
  });
  if (novoStatus === 'concluida') mostrarAviso('Tarefa concluída. Muito bem!');
  desenharQuadro();
}

function excluirTarefa(tarefa) {
  confirmar('A tarefa "' + tarefa.titulo + '" será excluída. Isso não pode ser desfeito.', {
    titulo: 'Excluir tarefa?', rotuloConfirmar: 'Excluir', perigo: true
  }).then(function (confirmou) {
    if (!confirmou) return;
    removerItem('tarefas', tarefa.id);
    mostrarAviso('Tarefa excluída');
    atualizarTela();
  });
}


/* ---------- Formulário (nova tarefa / editar) ---------- */
function abrirFormularioDeTarefa(tarefaExistente) {
  const tarefa = tarefaExistente || {};
  const editando = !!tarefaExistente;
  const espacoDaTela = espacoSelecionado();
  const espacoInicial = tarefa.espaco || (espacoDaTela !== 'geral' ? espacoDaTela : 'escritorio');

  const opcoesDePrioridade = Object.keys(PRIORIDADES).map(function (chave) { return { valor: chave, rotulo: PRIORIDADES[chave].rotulo }; });
  const opcoesDeStatus = COLUNAS_DO_QUADRO.map(function (coluna) { return { valor: coluna.status, rotulo: coluna.titulo }; });

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Título</span>' +
        '<input type="text" name="titulo" required maxlength="160" placeholder="Ex.: Protocolar contestação" value="' + escaparHtml(tarefa.titulo) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Espaço</span>' +
        '<select name="espaco">' + opcoesDeSelect(OPCOES_DE_ESPACO, espacoInicial) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Prioridade</span>' +
        '<select name="prioridade">' + opcoesDeSelect(opcoesDePrioridade, tarefa.prioridade || 'media') + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Prazo</span>' +
        '<input type="date" name="prazo" value="' + (tarefa.prazo || '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Situação</span>' +
        '<select name="status">' + opcoesDeSelect(opcoesDeStatus, tarefa.status || 'a-fazer') + '</select></label>' +
      '<div class="ocupa-tudo" data-area-vinculos></div>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Notas</span>' +
        '<textarea name="notas" rows="3" placeholder="Detalhes, links, o que falta…">' + escaparHtml(tarefa.notas) + '</textarea></label>' +
    '</form>'
  );

  // Os campos de ligação mudam conforme o espaço escolhido
  const areaDosVinculos = formulario.querySelector('[data-area-vinculos]');
  function desenharCamposDeVinculo() {
    const espaco = formulario.elements.espaco.value;
    if (espaco === 'escritorio') {
      const processos = dados.processos.map(function (p) { return { valor: p.id, rotulo: nomeDoProcesso(p.id) }; });
      const clientes = dados.clientesEscritorio.map(function (c) { return { valor: c.id, rotulo: nomeDoClienteEscritorio(c.id) }; });
      if (processos.length === 0 && clientes.length === 0) {
        areaDosVinculos.innerHTML = '<p class="texto-ajuda">Quando houver processos ou clientes cadastrados, você poderá ligá-los a esta tarefa aqui.</p>';
        return;
      }
      areaDosVinculos.innerHTML = '<div class="formulario">' +
        '<label class="campo"><span class="campo-rotulo">Processo</span><select name="processoId">' +
          opcoesDeSelect([{ valor: '', rotulo: 'Nenhum' }].concat(processos), tarefa.processoId) + '</select></label>' +
        '<label class="campo"><span class="campo-rotulo">Cliente</span><select name="clienteId">' +
          opcoesDeSelect([{ valor: '', rotulo: 'Nenhum' }].concat(clientes), tarefa.clienteId) + '</select></label>' +
      '</div>';
    } else {
      const encomendas = dados.encomendas
        .filter(function (e) { return e.status !== 'cancelada' || e.id === tarefa.encomendaId; })
        .map(function (e) { return { valor: e.id, rotulo: nomeDaEncomenda(e.id) }; });
      if (encomendas.length === 0) {
        areaDosVinculos.innerHTML = '<p class="texto-ajuda">Quando houver encomendas cadastradas, você poderá ligar uma a esta tarefa aqui.</p>';
        return;
      }
      areaDosVinculos.innerHTML = '<label class="campo"><span class="campo-rotulo">Encomenda</span><select name="encomendaId">' +
        opcoesDeSelect([{ valor: '', rotulo: 'Nenhuma' }].concat(encomendas), tarefa.encomendaId) + '</select></label>';
    }
  }
  formulario.elements.espaco.addEventListener('change', desenharCamposDeVinculo);
  desenharCamposDeVinculo();

  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  abrirJanela({
    titulo: editando ? 'Editar tarefa' : 'Nova tarefa',
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Criar tarefa',
        estilo: 'primario',
        aoClicar: function () { return salvarFormularioDeTarefa(formulario, tarefaExistente); }
      }
    ]
  });
}

function salvarFormularioDeTarefa(formulario, tarefaExistente) {
  if (!formulario.reportValidity()) return false; // mantém a janela aberta
  const valores = lerFormulario(formulario);
  const ehEscritorio = valores.espaco === 'escritorio';

  const campos = {
    titulo: valores.titulo,
    espaco: valores.espaco,
    prioridade: valores.prioridade,
    prazo: valores.prazo || null,
    status: valores.status,
    notas: valores.notas || '',
    processoId: ehEscritorio ? (valores.processoId || null) : null,
    clienteId: ehEscritorio ? (valores.clienteId || null) : null,
    encomendaId: !ehEscritorio ? (valores.encomendaId || null) : null
  };

  if (tarefaExistente) {
    if (campos.status !== tarefaExistente.status) campos.concluidaEm = campos.status === 'concluida' ? hojeTexto() : null;
    atualizarItem('tarefas', tarefaExistente.id, campos);
    mostrarAviso('Tarefa salva');
  } else {
    campos.concluidaEm = campos.status === 'concluida' ? hojeTexto() : null;
    adicionarItem('tarefas', campos);
    mostrarAviso('Tarefa criada');
  }
  atualizarTela();
  return true;
}
