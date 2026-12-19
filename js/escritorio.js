/* =========================================================
   escritorio.js — telas do espaço Escritório:
   Processos, Clientes, Agenda e Honorários (Prazos fica em prazos.js).

   SIGILO: clientes menores de idade guardam só as iniciais, e processos
   marcados como sigilosos aparecem como "Sigiloso" nas listas.
   ========================================================= */


/* =========================================================
   PEÇAS EM COMUM
   ========================================================= */

const STATUS_DO_PROCESSO = {
  ativo: { rotulo: 'Ativo', cor: 'salvia' },
  suspenso: { rotulo: 'Suspenso', cor: 'ambar' },
  arquivado: { rotulo: 'Arquivado', cor: 'neutra' }
};
const POLOS = { autor: 'Autor(a)', reu: 'Réu/ré' };
const FASES_COMUNS = ['Pré-processual', 'Inicial / distribuição', 'Citação', 'Contestação', 'Réplica', 'Instrução',
  'Aguardando sentença', 'Sentença', 'Recurso', 'Cumprimento de sentença', 'Execução', 'Acordo', 'Encerrado'];
const TRIBUNAIS_COMUNS = ['TJSP', 'TJRJ', 'TJMG', 'TJRS', 'TJPR', 'TJSC', 'TJBA', 'TJPE', 'TJCE', 'TJGO', 'TJDFT',
  'TRF1', 'TRF2', 'TRF3', 'TRF4', 'TRF5', 'TRF6', 'TRT2', 'TRT15', 'Juizado Especial Cível', 'STJ', 'STF'];

const STATUS_DO_ATENDIMENTO = {
  'triagem': { rotulo: 'Triagem', cor: 'neutra' },
  'aguardando-documentos': { rotulo: 'Aguardando documentos', cor: 'ambar' },
  'orcamento-enviado': { rotulo: 'Orçamento enviado', cor: 'escritorio' },
  'fechado': { rotulo: 'Fechado', cor: 'salvia' },
  'nao-fechou': { rotulo: 'Não fechou', cor: 'vermelho' }
};
const ORIGENS_COMUNS = ['Indicação', 'WhatsApp', 'Instagram', 'Site', 'Google', 'Escritório', 'Amigos e família', 'Outro'];
const DOCUMENTOS_COMUNS = ['RG e CPF', 'Comprovante de residência', 'Procuração assinada', 'Contrato de honorários assinado',
  'Declaração de hipossuficiência', 'Certidão de nascimento', 'Certidão de casamento', 'Comprovante de renda'];

const TIPOS_DE_HONORARIO = { fixo: 'Fixo', parcelado: 'Parcelado', exito: 'Êxito', sucumbencia: 'Sucumbência', 'rpv-alvara': 'RPV/alvará' };
const SITUACOES_DE_HONORARIO = { orcamento: 'Orçamento', contrato: 'Contrato' };
const STATUS_DA_PARCELA = {
  'a-receber': { rotulo: 'A receber', cor: 'neutra' },
  'recebido': { rotulo: 'Recebido', cor: 'salvia' },
  'atrasado': { rotulo: 'Atrasado', cor: 'vermelho' }
};

// TIPOS_DE_COMPROMISSO fica em hoje.js (audiência, reunião, atendimento)
const CORES_DOS_COMPROMISSOS = { audiencia: 'escritorio', reuniao: 'salvia', atendimento: 'ambar' };

// Transforma uma lista de textos em opções para <datalist>
function opcoesDeDatalist(textos) {
  return textos.map(function (texto) { return '<option value="' + escaparHtml(texto) + '">'; }).join('');
}

function opcoesDeClientes(rotuloVazio) {
  const clientes = dados.clientesEscritorio.slice().sort(function (a, b) {
    return nomeDoClienteEscritorio(a.id).localeCompare(nomeDoClienteEscritorio(b.id), 'pt-BR');
  });
  return [{ valor: '', rotulo: rotuloVazio || 'Nenhum' }].concat(clientes.map(function (c) {
    return { valor: c.id, rotulo: nomeDoClienteEscritorio(c.id) || 'Cliente sem nome' };
  }));
}

function opcoesDeProcessos(rotuloVazio, idAtual) {
  const processos = dados.processos.filter(function (p) { return p.status !== 'arquivado' || p.id === idAtual; });
  return [{ valor: '', rotulo: rotuloVazio || 'Nenhum' }].concat(processos.map(function (p) {
    return { valor: p.id, rotulo: nomeDoProcesso(p.id) };
  }));
}

// Uma linha "rótulo: valor" nos detalhes (some se não houver valor)
function linhaDeDetalhe(rotulo, valorHtml, ocupaTudo) {
  if (!valorHtml) return '';
  return '<div' + (ocupaTudo ? ' class="ocupa-tudo"' : '') + '><dt>' + rotulo + '</dt><dd>' + valorHtml + '</dd></div>';
}

function etiqueta(texto, cor, nomeDoIcone) {
  return '<span class="etiqueta etiqueta-' + cor + '">' + (nomeDoIcone ? icone(nomeDoIcone) : '') + escaparHtml(texto) + '</span>';
}

// Liga o clique nas linhas de uma lista: botões com data-acao, ou a linha inteira
function ligarCliquesDaLista(lista, aoAgir) {
  lista.addEventListener('click', function (evento) {
    if (evento.target.closest('a[href]')) return; // links funcionam normalmente
    const linha = evento.target.closest('[data-id]');
    if (!linha) return;
    const botao = evento.target.closest('[data-acao]');
    aoAgir(botao ? botao.dataset.acao : 'abrir', linha.dataset.id, botao);
  });
  lista.addEventListener('keydown', function (evento) {
    if ((evento.key === 'Enter' || evento.key === ' ') && evento.target.matches('.linha-item[data-id]')) {
      evento.preventDefault();
      aoAgir('abrir', evento.target.dataset.id);
    }
  });
}


/* =========================================================
   PROCESSOS
   ========================================================= */

const filtrosDosProcessos = { busca: '', status: 'andamento', advogada: 'todas' };

registrarTela('processos', {
  titulo: 'Processos',
  renderizar: function (container) {
    if (dados.processos.length === 0) {
      const cartao = criarElemento('<section class="cartao"></section>');
      cartao.appendChild(criarEstadoVazio({
        icone: 'balanca',
        titulo: 'Nenhum processo ainda',
        texto: 'Cadastre os processos em que você atua. Depois você liga prazos, audiências, tarefas e honorários a eles.',
        rotuloBotao: 'Cadastrar processo',
        aoClicar: function () { abrirFormularioDeProcesso(); }
      }));
      container.appendChild(cartao);
      return;
    }
    container.appendChild(criarBarraDeFiltrosDosProcessos());
    container.appendChild(criarElemento('<section class="cartao cartao-lista"><div id="lista-de-processos" class="lista-linhas"></div></section>'));
    desenharListaDeProcessos();
  }
});

function criarBarraDeFiltrosDosProcessos() {
  const advogadas = dados.configuracoes.advogadas || [];
  const opcoesDeStatus = [
    { valor: 'andamento', rotulo: 'Ativos e suspensos' },
    { valor: 'ativo', rotulo: 'Só ativos' },
    { valor: 'suspenso', rotulo: 'Só suspensos' },
    { valor: 'arquivado', rotulo: 'Arquivados' },
    { valor: 'todos', rotulo: 'Todos' }
  ];
  const opcoesDeAdvogada = [{ valor: 'todas', rotulo: 'Todas as advogadas' }].concat(advogadas.map(function (nome) { return { valor: nome, rotulo: nome }; }));

  const barra = criarElemento(
    '<section class="barra-filtros">' +
      '<input type="search" id="busca-processos" placeholder="Buscar por número, cliente ou parte…" aria-label="Buscar processo" value="' + escaparHtml(filtrosDosProcessos.busca) + '">' +
      '<select id="filtro-status-processo" aria-label="Filtrar por status">' + opcoesDeSelect(opcoesDeStatus, filtrosDosProcessos.status) + '</select>' +
      (advogadas.length > 1 ? '<select id="filtro-advogada" aria-label="Filtrar por advogada">' + opcoesDeSelect(opcoesDeAdvogada, filtrosDosProcessos.advogada) + '</select>' : '') +
      '<button type="button" class="botao botao-primario" id="botao-novo-processo">' + icone('mais') + 'Novo processo</button>' +
    '</section>'
  );
  barra.querySelector('#busca-processos').addEventListener('input', function (evento) {
    filtrosDosProcessos.busca = evento.target.value;
    desenharListaDeProcessos();
  });
  barra.querySelector('#filtro-status-processo').addEventListener('change', function (evento) {
    filtrosDosProcessos.status = evento.target.value;
    desenharListaDeProcessos();
  });
  const filtroAdvogada = barra.querySelector('#filtro-advogada');
  if (filtroAdvogada) {
    filtroAdvogada.addEventListener('change', function (evento) {
      filtrosDosProcessos.advogada = evento.target.value;
      desenharListaDeProcessos();
    });
  }
  barra.querySelector('#botao-novo-processo').addEventListener('click', function () { abrirFormularioDeProcesso(); });
  return barra;
}

function processoPassaNosFiltros(processo) {
  const status = filtrosDosProcessos.status;
  if (status === 'andamento' && processo.status === 'arquivado') return false;
  if (status !== 'andamento' && status !== 'todos' && processo.status !== status) return false;
  if (filtrosDosProcessos.advogada !== 'todas' && processo.advogada !== filtrosDosProcessos.advogada) return false;

  const busca = filtrosDosProcessos.busca.trim();
  if (!busca) return true;
  const cliente = buscarItem('clientesEscritorio', processo.clienteId);
  const textoDoProcesso = [processo.numero, processo.parteContraria, processo.tipoAcao, processo.comarca, processo.vara,
    cliente ? cliente.nome : '', cliente ? cliente.iniciais : ''].join(' ');
  const numerosDaBusca = busca.replace(/\D/g, '');
  // Busca pelo número sem precisar digitar pontos e traço
  if (numerosDaBusca.length >= 4 && String(processo.numero || '').replace(/\D/g, '').indexOf(numerosDaBusca) !== -1) return true;
  return textoContem(textoDoProcesso, busca);
}

// Próximo prazo em aberto do processo (o de vencimento mais perto)
function proximoPrazoDoProcesso(processoId) {
  return dados.prazos
    .filter(function (prazo) { return prazo.processoId === processoId && !prazo.cumprido && prazo.dataFinal; })
    .sort(function (a, b) { return a.dataFinal.localeCompare(b.dataFinal); })[0] || null;
}

function desenharListaDeProcessos() {
  const lista = document.getElementById('lista-de-processos');
  if (!lista) return;
  const filtrados = dados.processos.filter(processoPassaNosFiltros).sort(function (a, b) {
    // Com prazo mais perto primeiro; depois os sem prazo, pelos mais recentes
    const prazoA = proximoPrazoDoProcesso(a.id);
    const prazoB = proximoPrazoDoProcesso(b.id);
    if (prazoA && prazoB) return prazoA.dataFinal.localeCompare(prazoB.dataFinal);
    if (prazoA) return -1;
    if (prazoB) return 1;
    return String(b.alteradoEm).localeCompare(String(a.alteradoEm));
  });

  if (filtrados.length === 0) {
    lista.innerHTML = '<p class="aviso-filtro">' + icone('informacao') + 'Nenhum processo com esses filtros.</p>';
    return;
  }

  lista.innerHTML = filtrados.map(htmlDaLinhaDoProcesso).join('');
  ligarCliquesDaLista(lista, function (acao, id) {
    const processo = buscarItem('processos', id);
    if (!processo) return;
    if (acao === 'abrir') abrirDetalhesDoProcesso(processo);
    if (acao === 'editar') abrirFormularioDeProcesso(processo);
    if (acao === 'excluir') excluirProcesso(processo);
  });
}

function htmlDaLinhaDoProcesso(processo) {
  const status = STATUS_DO_PROCESSO[processo.status] || STATUS_DO_PROCESSO.ativo;
  const cliente = nomeDoClienteEscritorio(processo.clienteId);
  const prazo = proximoPrazoDoProcesso(processo.id);
  const partes = processo.sigiloso
    ? '<span class="texto-sigilo">' + icone('cadeado') + 'Partes em sigilo</span>'
    : '<span class="sensivel">' + escaparHtml(cliente || 'Sem cliente') + '</span>' +
      (processo.parteContraria ? ' <span class="texto-fraco">×</span> <span class="sensivel">' + escaparHtml(processo.parteContraria) + '</span>' : '');
  const detalhes = [processo.tipoAcao, processo.tribunal, [processo.vara, processo.comarca].filter(Boolean).join(' · '), processo.fase, processo.advogada]
    .filter(Boolean).map(escaparHtml).join(' · ');

  return '<article class="linha-item" data-id="' + processo.id + '" tabindex="0" aria-label="Abrir processo">' +
    '<div class="linha-item-corpo">' +
      '<div class="cartao-tarefa-etiquetas">' +
        etiqueta(status.rotulo, status.cor) +
        (processo.polo ? etiqueta(POLOS[processo.polo] || processo.polo, 'neutra') : '') +
        (processo.sigiloso ? etiqueta('Sigiloso', 'escritorio', 'cadeado') : '') +
        (prazo ? '<span class="etiqueta etiqueta-' + situacaoDoPrazo(prazo).cor + '">' + icone('relogio') + escaparHtml(prazo.descricao) + ' · ' + formatarData(prazo.dataFinal).slice(0, 5) + '</span>' : '') +
      '</div>' +
      '<h3 class="numero-processo">' + escaparHtml(processo.numero || 'Sem número') + '</h3>' +
      '<p class="linha-item-partes">' + partes + '</p>' +
      (detalhes ? '<p class="linha-item-detalhe">' + detalhes + '</p>' : '') +
    '</div>' +
    '<div class="acoes-pequenas">' +
      (ehLinkSeguro(processo.link) ? '<a class="botao-mini" href="' + escaparHtml(processo.link) + '" target="_blank" rel="noopener noreferrer" title="Abrir no site do tribunal" aria-label="Abrir no site do tribunal">' + icone('link') + '</a>' : '') +
      '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar processo">' + icone('editar') + '</button>' +
      '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir processo">' + icone('lixeira') + '</button>' +
    '</div>' +
  '</article>';
}

function excluirProcesso(processo) {
  const prazos = dados.prazos.filter(function (p) { return p.processoId === processo.id; }).length;
  const ligados = dados.agenda.concat(dados.honorarios, dados.tarefas).filter(function (item) { return item.processoId === processo.id; }).length;
  let mensagem = 'O processo ' + (processo.numero || 'sem número') + ' será excluído.';
  if (prazos > 0) mensagem += ' ' + (prazos === 1 ? 'O prazo ligado a ele também será excluído.' : 'Os ' + prazos + ' prazos ligados a ele também serão excluídos.');
  if (ligados > 0) mensagem += ' Compromissos, tarefas e honorários continuam, mas sem o processo.';
  mensagem += ' Se o processo só terminou, prefira marcá-lo como Arquivado.';

  confirmar(mensagem, { titulo: 'Excluir processo?', rotuloConfirmar: 'Excluir', perigo: true }).then(function (confirmou) {
    if (!confirmou) return;
    dados.prazos = dados.prazos.filter(function (p) { return p.processoId !== processo.id; });
    dados.agenda.concat(dados.honorarios, dados.tarefas).forEach(function (item) {
      if (item.processoId === processo.id) item.processoId = null;
    });
    removerItem('processos', processo.id); // também salva
    mostrarAviso('Processo excluído');
    atualizarTela();
  });
}


/* ---------- Detalhes do processo ---------- */
function abrirDetalhesDoProcesso(processo) {
  let mostrarNomes = !processo.sigiloso;
  let mudouAlgo = false;

  const janela = abrirJanela({
    titulo: 'Processo',
    conteudo: '',
    largo: true,
    botoes: [
      { rotulo: 'Fechar', estilo: 'secundario' },
      { rotulo: 'Editar', estilo: 'primario', aoClicar: function () { setTimeout(function () { abrirFormularioDeProcesso(processo); }, 0); } }
    ],
    aoFechar: function () { if (mudouAlgo) atualizarTela(); }
  });

  function desenhar() {
    const atual = buscarItem('processos', processo.id);
    if (!atual) { janela.fechar(); return; }
    const status = STATUS_DO_PROCESSO[atual.status] || STATUS_DO_PROCESSO.ativo;
    const cliente = nomeDoClienteEscritorio(atual.clienteId);
    const conferencia = conferirNumeroCnj(atual.numero);

    const nomeOculto = '<span class="texto-sigilo">' + icone('cadeado') + 'Em sigilo</span>';
    const prazos = dados.prazos.filter(function (p) { return p.processoId === atual.id; })
      .sort(function (a, b) { return String(a.dataFinal).localeCompare(String(b.dataFinal)); });
    const compromissos = dados.agenda.filter(function (c) { return c.processoId === atual.id && c.data >= hojeTexto(); })
      .sort(function (a, b) { return (a.data + (a.hora || '')).localeCompare(b.data + (b.hora || '')); });
    const anotacoes = (atual.anotacoes || []).map(function (anotacao, posicao) { return Object.assign({ posicao: posicao }, anotacao); })
      .sort(function (a, b) { return b.data.localeCompare(a.data) || b.posicao - a.posicao; });

    janela.corpo.innerHTML =
      '<div class="detalhes">' +
        '<div class="detalhes-topo">' +
          '<div class="cartao-tarefa-etiquetas">' + etiqueta(status.rotulo, status.cor) +
            (atual.sigiloso ? etiqueta('Sigiloso', 'escritorio', 'cadeado') : '') +
            (atual.polo ? etiqueta('Cliente é ' + (POLOS[atual.polo] || atual.polo).toLowerCase(), 'neutra') : '') + '</div>' +
          '<div class="numero-com-botao"><h3 class="numero-processo numero-grande">' + escaparHtml(atual.numero || 'Sem número') + '</h3>' +
            (atual.numero ? '<button type="button" class="botao-mini" data-acao="copiar" title="Copiar número" aria-label="Copiar número">' + icone('documento') + '</button>' : '') + '</div>' +
          (conferencia === false ? '<p class="texto-ajuda texto-ambar">' + icone('alerta') + ' O dígito verificador deste número não confere. Confira se foi digitado certo.</p>' : '') +
        '</div>' +
        (atual.sigiloso ? '<button type="button" class="botao botao-fantasma botao-pequeno" data-acao="nomes">' + icone(mostrarNomes ? 'olhoFechado' : 'olho') + (mostrarNomes ? 'Esconder nomes' : 'Mostrar nomes') + '</button>' : '') +
        '<dl class="lista-detalhes">' +
          linhaDeDetalhe('Cliente', mostrarNomes ? '<span class="sensivel">' + escaparHtml(cliente || 'Sem cliente') + '</span>' : nomeOculto) +
          linhaDeDetalhe('Parte contrária', atual.parteContraria ? (mostrarNomes ? '<span class="sensivel">' + escaparHtml(atual.parteContraria) + '</span>' : nomeOculto) : '') +
          linhaDeDetalhe('Tipo de ação', escaparHtml(atual.tipoAcao)) +
          linhaDeDetalhe('Fase', escaparHtml(atual.fase)) +
          linhaDeDetalhe('Tribunal', escaparHtml(atual.tribunal)) +
          linhaDeDetalhe('Comarca e vara', escaparHtml([atual.vara, atual.comarca].filter(Boolean).join(' · '))) +
          linhaDeDetalhe('Advogada responsável', escaparHtml(atual.advogada)) +
          linhaDeDetalhe('Link', ehLinkSeguro(atual.link) ? '<a href="' + escaparHtml(atual.link) + '" target="_blank" rel="noopener noreferrer" class="link-discreto">' + icone('link') + ' Abrir no site do tribunal</a>' : '') +
        '</dl>' +

        '<section class="detalhes-secao">' +
          '<div class="cartao-cabecalho"><h4>Prazos</h4><button type="button" class="botao botao-secundario botao-pequeno" data-acao="novo-prazo">' + icone('mais') + 'Novo prazo</button></div>' +
          (prazos.length === 0 ? '<p class="texto-suave texto-pequeno">Nenhum prazo cadastrado para este processo.</p>' :
            '<ul class="lista-simples">' + prazos.map(function (prazo) {
              const situacao = situacaoDoPrazo(prazo);
              return '<li><span>' + escaparHtml(prazo.descricao) + ' · fatal ' + formatarDataComDia(prazo.dataFinal) + '</span>' + etiqueta(situacao.texto, situacao.cor) + '</li>';
            }).join('') + '</ul>') +
        '</section>' +

        (compromissos.length > 0 ? '<section class="detalhes-secao"><h4>Próximos compromissos</h4><ul class="lista-simples">' +
          compromissos.map(function (c) {
            return '<li><span>' + escaparHtml(c.titulo || TIPOS_DE_COMPROMISSO[c.tipo]) + '</span><span class="texto-suave">' + formatarDataComDia(c.data) + (c.hora ? ' · ' + c.hora : '') + '</span></li>';
          }).join('') + '</ul></section>' : '') +

        '<section class="detalhes-secao">' +
          '<h4>Anotações</h4>' +
          '<form class="nova-anotacao" data-form-anotacao>' +
            '<input type="date" name="data" value="' + hojeTexto() + '" aria-label="Data da anotação" required>' +
            '<textarea name="texto" rows="2" placeholder="Ex.: Juntada de petição; despacho determinando perícia…" aria-label="Texto da anotação"></textarea>' +
            '<button type="submit" class="botao botao-secundario">' + icone('mais') + 'Anotar</button>' +
          '</form>' +
          (anotacoes.length === 0 ? '<p class="texto-suave texto-pequeno">Ainda sem anotações. Elas formam o histórico do processo e entram no relatório do Diário.</p>' :
            '<ol class="historico">' + anotacoes.map(function (anotacao) {
              return '<li><span class="historico-data">' + formatarData(anotacao.data) + '</span><p>' + escaparHtml(anotacao.texto) + '</p>' +
                '<button type="button" class="botao-mini perigo" data-acao="apagar-anotacao" data-posicao="' + anotacao.posicao + '" title="Apagar anotação" aria-label="Apagar anotação">' + icone('lixeira') + '</button></li>';
            }).join('') + '</ol>') +
        '</section>' +
      '</div>';
  }

  janela.corpo.addEventListener('click', function (evento) {
    const botao = evento.target.closest('[data-acao]');
    if (!botao) return;
    const atual = buscarItem('processos', processo.id);
    const acao = botao.dataset.acao;
    if (acao === 'nomes') { mostrarNomes = !mostrarNomes; desenhar(); }
    if (acao === 'copiar' && navigator.clipboard) {
      navigator.clipboard.writeText(atual.numero).then(function () { mostrarAviso('Número copiado'); });
    }
    if (acao === 'novo-prazo') {
      janela.fechar();
      abrirFormularioDePrazo(null, { processoId: processo.id });
    }
    if (acao === 'apagar-anotacao') {
      const posicao = Number(botao.dataset.posicao);
      confirmar('Apagar esta anotação do histórico?', { titulo: 'Apagar anotação?', rotuloConfirmar: 'Apagar', perigo: true }).then(function (sim) {
        if (!sim) return;
        const anotacoes = (atual.anotacoes || []).slice();
        anotacoes.splice(posicao, 1);
        atualizarItem('processos', atual.id, { anotacoes: anotacoes });
        mudouAlgo = true;
        desenhar();
      });
    }
  });

  janela.corpo.addEventListener('submit', function (evento) {
    if (!evento.target.matches('[data-form-anotacao]')) return;
    evento.preventDefault();
    const valores = lerFormulario(evento.target);
    if (!valores.texto) { evento.target.elements.texto.focus(); return; }
    const atual = buscarItem('processos', processo.id);
    const anotacoes = (atual.anotacoes || []).concat([{ data: valores.data || hojeTexto(), texto: valores.texto }]);
    atualizarItem('processos', atual.id, { anotacoes: anotacoes });
    mudouAlgo = true;
    mostrarAviso('Anotação salva');
    desenhar();
  });

  desenhar();
}


/* ---------- Formulário do processo ---------- */
// valoresIniciais: { clienteId } quando criado a partir de um cliente
function abrirFormularioDeProcesso(processoExistente, valoresIniciais) {
  const processo = Object.assign({ status: 'ativo', polo: 'autor' }, valoresIniciais || {}, processoExistente || {});
  const editando = !!processoExistente;
  const advogadas = (dados.configuracoes.advogadas || []).slice();
  if (processo.advogada && advogadas.indexOf(processo.advogada) === -1) advogadas.push(processo.advogada);

  const opcoesDeStatus = Object.keys(STATUS_DO_PROCESSO).map(function (k) { return { valor: k, rotulo: STATUS_DO_PROCESSO[k].rotulo }; });
  const opcoesDePolo = Object.keys(POLOS).map(function (k) { return { valor: k, rotulo: POLOS[k] }; });
  const opcoesDeAdvogada = [{ valor: '', rotulo: advogadas.length ? 'Escolha…' : 'Nenhuma cadastrada' }].concat(advogadas.map(function (nome) { return { valor: nome, rotulo: nome }; }));

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Número do processo (CNJ)</span>' +
        '<input type="text" name="numero" inputmode="numeric" autocomplete="off" maxlength="25" class="numero-processo-campo" placeholder="0000000-00.0000.0.00.0000" value="' + escaparHtml(processo.numero) + '">' +
        '<span class="texto-ajuda" data-conferencia>Pode deixar em branco se ainda não foi distribuído.</span></label>' +
      '<label class="campo"><span class="campo-rotulo">Cliente</span>' +
        '<select name="clienteId">' + opcoesDeSelect(opcoesDeClientes(dados.clientesEscritorio.length ? 'Nenhum' : 'Nenhum cliente cadastrado'), processo.clienteId) + '</select>' +
        (dados.clientesEscritorio.length === 0 ? '<span class="texto-ajuda">Cadastre clientes na tela Clientes para escolher aqui.</span>' : '') + '</label>' +
      '<label class="campo"><span class="campo-rotulo">Polo da cliente</span>' +
        '<select name="polo">' + opcoesDeSelect(opcoesDePolo, processo.polo) + '</select></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Parte contrária</span>' +
        '<input type="text" name="parteContraria" maxlength="160" value="' + escaparHtml(processo.parteContraria) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Tipo de ação</span>' +
        '<input type="text" name="tipoAcao" maxlength="120" placeholder="Ex.: Ação de alimentos" value="' + escaparHtml(processo.tipoAcao) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Fase</span>' +
        '<input type="text" name="fase" maxlength="80" list="fases-comuns" value="' + escaparHtml(processo.fase) + '">' +
        '<datalist id="fases-comuns">' + opcoesDeDatalist(FASES_COMUNS) + '</datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Tribunal</span>' +
        '<input type="text" name="tribunal" maxlength="60" list="tribunais-comuns" placeholder="Ex.: TJSP" value="' + escaparHtml(processo.tribunal) + '">' +
        '<datalist id="tribunais-comuns">' + opcoesDeDatalist(TRIBUNAIS_COMUNS) + '</datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Comarca</span>' +
        '<input type="text" name="comarca" maxlength="80" value="' + escaparHtml(processo.comarca) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Vara</span>' +
        '<input type="text" name="vara" maxlength="80" placeholder="Ex.: 2ª Vara de Família" value="' + escaparHtml(processo.vara) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Advogada responsável</span>' +
        '<select name="advogada">' + opcoesDeSelect(opcoesDeAdvogada, processo.advogada) + '</select>' +
        (advogadas.length === 0 ? '<span class="texto-ajuda">Cadastre a lista em Configurações.</span>' : '') + '</label>' +
      '<label class="campo"><span class="campo-rotulo">Status</span>' +
        '<select name="status">' + opcoesDeSelect(opcoesDeStatus, processo.status) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Link do processo</span>' +
        '<input type="url" name="link" maxlength="500" placeholder="https://…" value="' + escaparHtml(processo.link) + '"></label>' +
      '<label class="interruptor ocupa-tudo"><input type="checkbox" name="sigiloso"' + (processo.sigiloso ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Processo sigiloso <span class="texto-suave texto-pequeno">(esconde os nomes nas listas; use para menores de idade e segredo de justiça)</span></span></label>' +
    '</form>'
  );

  const campos = formulario.elements;
  const conferencia = formulario.querySelector('[data-conferencia]');

  // Máscara do número CNJ + conferência do dígito + tribunal automático
  function atualizarNumero() {
    const posicaoDoCursorNoFim = campos.numero.selectionStart === campos.numero.value.length;
    campos.numero.value = formatarNumeroCnj(campos.numero.value);
    if (posicaoDoCursorNoFim) campos.numero.setSelectionRange(campos.numero.value.length, campos.numero.value.length);

    const quantidade = campos.numero.value.replace(/\D/g, '').length;
    const resultado = conferirNumeroCnj(campos.numero.value);
    conferencia.classList.remove('texto-ambar', 'texto-salvia');
    if (quantidade === 0) conferencia.textContent = 'Pode deixar em branco se ainda não foi distribuído.';
    else if (resultado === null) conferencia.textContent = 'Faltam ' + plural(20 - quantidade, 'número', 'números') + '.';
    else if (resultado) { conferencia.textContent = 'Número conferido.'; conferencia.classList.add('texto-salvia'); }
    else { conferencia.textContent = 'O dígito verificador não confere. Confira se digitou certo (dá para salvar assim mesmo).'; conferencia.classList.add('texto-ambar'); }

    const tribunal = tribunalPeloNumeroCnj(campos.numero.value);
    if (tribunal && !campos.tribunal.value) campos.tribunal.value = tribunal;
  }
  campos.numero.addEventListener('input', atualizarNumero);
  if (campos.numero.value) atualizarNumero();

  // Cliente menor de idade: sugere marcar como sigiloso
  campos.clienteId.addEventListener('change', function () {
    const cliente = buscarItem('clientesEscritorio', campos.clienteId.value);
    if (cliente && cliente.menorDeIdade && !campos.sigiloso.checked) {
      campos.sigiloso.checked = true;
      mostrarAviso('Cliente menor de idade: o processo foi marcado como sigiloso.', 'info');
    }
  });

  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  abrirJanela({
    titulo: editando ? 'Editar processo' : 'Novo processo',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      { rotulo: editando ? 'Salvar' : 'Cadastrar processo', estilo: 'primario', aoClicar: function () { return salvarFormularioDeProcesso(formulario, processoExistente); } }
    ]
  });
}

function salvarFormularioDeProcesso(formulario, processoExistente) {
  const valores = lerFormulario(formulario);
  const quantidade = valores.numero.replace(/\D/g, '').length;
  if (quantidade > 0 && quantidade < 20) {
    mostrarAviso('O número do processo está incompleto: o padrão CNJ tem 20 números.', 'erro');
    formulario.elements.numero.focus();
    return false;
  }
  const repetido = valores.numero && dados.processos.some(function (p) {
    return p.numero === valores.numero && (!processoExistente || p.id !== processoExistente.id);
  });
  if (repetido) {
    mostrarAviso('Já existe um processo com este número.', 'erro');
    return false;
  }
  if (valores.link && !ehLinkSeguro(valores.link)) {
    mostrarAviso('O link precisa começar com https:// (ou http://).', 'erro');
    formulario.elements.link.focus();
    return false;
  }
  if (!valores.numero && !valores.clienteId && !valores.parteContraria && !valores.tipoAcao) {
    mostrarAviso('Preencha pelo menos o número, o cliente, a parte contrária ou o tipo de ação.', 'erro');
    return false;
  }

  const campos = {
    espaco: 'escritorio',
    numero: valores.numero,
    clienteId: valores.clienteId || null,
    parteContraria: valores.parteContraria,
    comarca: valores.comarca,
    vara: valores.vara,
    tribunal: valores.tribunal,
    tipoAcao: valores.tipoAcao,
    polo: valores.polo,
    fase: valores.fase,
    advogada: valores.advogada,
    status: valores.status,
    link: valores.link,
    sigiloso: valores.sigiloso
  };

  if (processoExistente) {
    const tribunalMudou = (processoExistente.tribunal || '') !== campos.tribunal;
    atualizarItem('processos', processoExistente.id, campos);
    // O tribunal muda os dias sem expediente: recalcula os prazos abertos
    const mudaram = tribunalMudou ? recalcularPrazosAbertos() : [];
    mostrarAviso(mudaram.length ? 'Processo salvo. ' + plural(mudaram.length, 'prazo foi recalculado', 'prazos foram recalculados') + ' pelo novo tribunal.' : 'Processo salvo');
  } else {
    campos.anotacoes = [];
    adicionarItem('processos', campos);
    mostrarAviso('Processo cadastrado');
  }
  atualizarTela();
  return true;
}


/* =========================================================
   CLIENTES E ATENDIMENTOS
   ========================================================= */

const filtrosDosClientes = { busca: '', status: 'todos', soIndicados: false };

registrarTela('clientes', {
  titulo: 'Clientes',
  renderizar: function (container) {
    if (dados.clientesEscritorio.length === 0) {
      const cartao = criarElemento('<section class="cartao"></section>');
      cartao.appendChild(criarEstadoVazio({
        icone: 'pessoas',
        titulo: 'Nenhum cliente ainda',
        texto: 'Cadastre clientes e possíveis clientes: acompanhe do primeiro contato ao contrato, com documentos e próximo passo.',
        rotuloBotao: 'Cadastrar cliente',
        aoClicar: function () { abrirFormularioDeCliente(); }
      }));
      container.appendChild(cartao);
      return;
    }
    container.appendChild(criarFunilDeAtendimento());
    container.appendChild(criarBarraDeFiltrosDosClientes());
    container.appendChild(criarElemento('<section class="cartao cartao-lista"><div id="lista-de-clientes" class="lista-linhas"></div></section>'));
    desenharListaDeClientes();
  }
});

// Os 5 status do atendimento com a quantidade de cada um (clicar filtra)
function criarFunilDeAtendimento() {
  const contagem = { todos: dados.clientesEscritorio.length };
  dados.clientesEscritorio.forEach(function (cliente) {
    contagem[cliente.statusAtendimento] = (contagem[cliente.statusAtendimento] || 0) + 1;
  });
  const etapas = [{ chave: 'todos', rotulo: 'Todos' }].concat(Object.keys(STATUS_DO_ATENDIMENTO).map(function (chave) {
    return { chave: chave, rotulo: STATUS_DO_ATENDIMENTO[chave].rotulo };
  }));

  const funil = criarElemento('<nav class="funil" aria-label="Filtrar por status do atendimento">' + etapas.map(function (etapaDoFunil) {
    return '<button type="button" class="funil-etapa' + (filtrosDosClientes.status === etapaDoFunil.chave ? ' ativa' : '') + '" data-status="' + etapaDoFunil.chave + '">' +
      '<span class="funil-numero">' + (contagem[etapaDoFunil.chave] || 0) + '</span><span>' + etapaDoFunil.rotulo + '</span></button>';
  }).join('') + '</nav>');

  funil.addEventListener('click', function (evento) {
    const botao = evento.target.closest('[data-status]');
    if (!botao) return;
    filtrosDosClientes.status = botao.dataset.status;
    funil.querySelectorAll('.funil-etapa').forEach(function (outro) { outro.classList.toggle('ativa', outro === botao); });
    desenharListaDeClientes();
  });
  return funil;
}

function criarBarraDeFiltrosDosClientes() {
  const barra = criarElemento(
    '<section class="barra-filtros">' +
      '<input type="search" id="busca-clientes" placeholder="Buscar cliente, telefone ou origem…" aria-label="Buscar cliente" value="' + escaparHtml(filtrosDosClientes.busca) + '">' +
      '<label class="interruptor interruptor-compacto"><input type="checkbox" id="so-indicados"' + (filtrosDosClientes.soIndicados ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Só os que eu indiquei</span></label>' +
      '<button type="button" class="botao botao-primario" id="botao-novo-cliente">' + icone('mais') + 'Novo cliente</button>' +
    '</section>'
  );
  barra.querySelector('#busca-clientes').addEventListener('input', function (evento) {
    filtrosDosClientes.busca = evento.target.value;
    desenharListaDeClientes();
  });
  barra.querySelector('#so-indicados').addEventListener('change', function (evento) {
    filtrosDosClientes.soIndicados = evento.target.checked;
    desenharListaDeClientes();
  });
  barra.querySelector('#botao-novo-cliente').addEventListener('click', function () { abrirFormularioDeCliente(); });
  return barra;
}

function desenharListaDeClientes() {
  const lista = document.getElementById('lista-de-clientes');
  if (!lista) return;
  const filtrados = dados.clientesEscritorio.filter(function (cliente) {
    if (filtrosDosClientes.status !== 'todos' && cliente.statusAtendimento !== filtrosDosClientes.status) return false;
    if (filtrosDosClientes.soIndicados && !cliente.indicadoPorMim) return false;
    if (filtrosDosClientes.busca) {
      return textoContem([cliente.nome, cliente.iniciais, cliente.telefone, cliente.email, cliente.origem, cliente.proximoPasso].join(' '), filtrosDosClientes.busca);
    }
    return true;
  }).sort(function (a, b) {
    // Quem tem próximo passo com data vem primeiro (a data mais perto no topo)
    const dataA = a.proximoPassoData || '9999-99-99';
    const dataB = b.proximoPassoData || '9999-99-99';
    if (dataA !== dataB) return dataA.localeCompare(dataB);
    return nomeDoClienteEscritorio(a.id).localeCompare(nomeDoClienteEscritorio(b.id), 'pt-BR');
  });

  if (filtrados.length === 0) {
    lista.innerHTML = '<p class="aviso-filtro">' + icone('informacao') + 'Nenhum cliente com esses filtros.</p>';
    return;
  }
  lista.innerHTML = filtrados.map(htmlDaLinhaDoCliente).join('');
  ligarCliquesDaLista(lista, function (acao, id) {
    const cliente = buscarItem('clientesEscritorio', id);
    if (!cliente) return;
    if (acao === 'abrir') abrirDetalhesDoCliente(cliente);
    if (acao === 'editar') abrirFormularioDeCliente(cliente);
    if (acao === 'excluir') excluirCliente(cliente);
  });
}

function resumoDosDocumentos(cliente) {
  const documentos = cliente.documentos || [];
  const recebidos = documentos.filter(function (d) { return d.recebido; }).length;
  return { total: documentos.length, recebidos: recebidos };
}

function htmlDaLinhaDoCliente(cliente) {
  const status = STATUS_DO_ATENDIMENTO[cliente.statusAtendimento] || STATUS_DO_ATENDIMENTO.triagem;
  const documentos = resumoDosDocumentos(cliente);
  const processos = dados.processos.filter(function (p) { return p.clienteId === cliente.id; }).length;
  const contato = [cliente.telefone, cliente.email].filter(Boolean).map(escaparHtml).join(' · ');

  return '<article class="linha-item" data-id="' + cliente.id + '" tabindex="0" aria-label="Abrir cliente">' +
    '<div class="linha-item-corpo">' +
      '<div class="cartao-tarefa-etiquetas">' +
        etiqueta(status.rotulo, status.cor) +
        (cliente.origem ? etiqueta(cliente.origem, 'neutra') : '') +
        (cliente.indicadoPorMim ? etiqueta('Indicação minha', 'salvia', 'estrela') : '') +
        (cliente.menorDeIdade ? etiqueta('Menor de idade', 'escritorio', 'cadeado') : '') +
      '</div>' +
      '<h3 class="linha-item-titulo sensivel">' + escaparHtml(nomeDoClienteEscritorio(cliente.id) || 'Sem nome') + '</h3>' +
      (contato ? '<p class="linha-item-detalhe sensivel">' + contato + '</p>' : '') +
      '<div class="linha-item-rodape">' +
        (documentos.total > 0 ? '<span class="vinculo">' + icone('documento') + documentos.recebidos + ' de ' + documentos.total + ' documentos</span>' : '') +
        (processos > 0 ? '<span class="vinculo">' + icone('balanca') + plural(processos, 'processo', 'processos') + '</span>' : '') +
        (cliente.proximoPasso ? '<span class="vinculo">' + icone('setaDireita') + escaparHtml(cliente.proximoPasso) + '</span>' : '') +
        (cliente.proximoPassoData ? seloDeVencimento(cliente.proximoPassoData) : '') +
      '</div>' +
    '</div>' +
    '<div class="acoes-pequenas">' +
      (cliente.telefone && !cliente.menorDeIdade ? '<a class="botao-mini" href="' + escaparHtml(linkDoWhatsapp(cliente.telefone)) + '" target="_blank" rel="noopener noreferrer" title="Abrir conversa no WhatsApp" aria-label="Abrir WhatsApp">' + icone('telefone') + '</a>' : '') +
      '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar cliente">' + icone('editar') + '</button>' +
      '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir cliente">' + icone('lixeira') + '</button>' +
    '</div>' +
  '</article>';
}

function excluirCliente(cliente) {
  const ligados = dados.processos.concat(dados.agenda, dados.honorarios, dados.tarefas).filter(function (item) { return item.clienteId === cliente.id; }).length;
  confirmar('O cliente "' + (nomeDoClienteEscritorio(cliente.id) || 'sem nome') + '" será excluído.' +
    (ligados > 0 ? ' Processos, compromissos, tarefas e honorários ligados a ele continuam, mas sem o cliente.' : '') +
    ' Isso não pode ser desfeito.', { titulo: 'Excluir cliente?', rotuloConfirmar: 'Excluir', perigo: true }).then(function (confirmou) {
    if (!confirmou) return;
    dados.processos.concat(dados.agenda, dados.honorarios, dados.tarefas).forEach(function (item) {
      if (item.clienteId === cliente.id) item.clienteId = null;
    });
    removerItem('clientesEscritorio', cliente.id);
    mostrarAviso('Cliente excluído');
    atualizarTela();
  });
}


/* ---------- Detalhes do cliente ---------- */
function abrirDetalhesDoCliente(cliente) {
  let mudouAlgo = false;
  const janela = abrirJanela({
    titulo: 'Cliente',
    conteudo: '',
    largo: true,
    botoes: [
      { rotulo: 'Fechar', estilo: 'secundario' },
      { rotulo: 'Editar', estilo: 'primario', aoClicar: function () { setTimeout(function () { abrirFormularioDeCliente(cliente); }, 0); } }
    ],
    aoFechar: function () { if (mudouAlgo) atualizarTela(); }
  });

  function desenhar() {
    const atual = buscarItem('clientesEscritorio', cliente.id);
    if (!atual) { janela.fechar(); return; }
    const status = STATUS_DO_ATENDIMENTO[atual.statusAtendimento] || STATUS_DO_ATENDIMENTO.triagem;
    const documentos = atual.documentos || [];
    const processos = dados.processos.filter(function (p) { return p.clienteId === atual.id; });
    const honorarios = dados.honorarios.filter(function (h) { return h.clienteId === atual.id; });
    const compromissos = dados.agenda.filter(function (c) { return c.clienteId === atual.id && c.data >= hojeTexto(); });

    janela.corpo.innerHTML =
      '<div class="detalhes">' +
        '<div class="detalhes-topo">' +
          '<div class="cartao-tarefa-etiquetas">' + etiqueta(status.rotulo, status.cor) +
            (atual.indicadoPorMim ? etiqueta('Indicação minha', 'salvia', 'estrela') : '') +
            (atual.menorDeIdade ? etiqueta('Menor de idade: só iniciais', 'escritorio', 'cadeado') : '') + '</div>' +
          '<h3 class="detalhes-titulo sensivel">' + escaparHtml(nomeDoClienteEscritorio(atual.id) || 'Sem nome') + '</h3>' +
        '</div>' +
        '<dl class="lista-detalhes">' +
          linhaDeDetalhe('Telefone', atual.telefone ? '<span class="sensivel">' + escaparHtml(atual.telefone) + '</span>' +
            (!atual.menorDeIdade ? ' <a class="link-discreto" href="' + escaparHtml(linkDoWhatsapp(atual.telefone)) + '" target="_blank" rel="noopener noreferrer">WhatsApp</a>' : '') : '') +
          linhaDeDetalhe('E-mail', atual.email ? '<span class="sensivel">' + escaparHtml(atual.email) + '</span>' : '') +
          linhaDeDetalhe('Origem', escaparHtml(atual.origem)) +
          linhaDeDetalhe('Próximo passo', atual.proximoPasso ? escaparHtml(atual.proximoPasso) + (atual.proximoPassoData ? ' ' + seloDeVencimento(atual.proximoPassoData) : '') : '', true) +
          linhaDeDetalhe('Notas', atual.notas ? '<span class="texto-com-quebras">' + escaparHtml(atual.notas) + '</span>' : '', true) +
        '</dl>' +

        '<section class="detalhes-secao">' +
          '<div class="cartao-cabecalho"><h4>Documentos pedidos</h4>' +
            (documentos.length ? '<span class="texto-suave texto-pequeno">' + resumoDosDocumentos(atual).recebidos + ' de ' + documentos.length + ' recebidos</span>' : '') + '</div>' +
          (documentos.length === 0 ? '<p class="texto-suave texto-pequeno">Nenhum documento pedido. Adicione em Editar.</p>' :
            '<ul class="lista-documentos">' + documentos.map(function (documento, posicao) {
              return '<li><label><input type="checkbox" class="marcador" data-documento="' + posicao + '"' + (documento.recebido ? ' checked' : '') + '>' +
                '<span' + (documento.recebido ? ' class="riscado"' : '') + '>' + escaparHtml(documento.nome) + '</span></label></li>';
            }).join('') + '</ul>') +
        '</section>' +

        '<section class="detalhes-secao">' +
          '<div class="cartao-cabecalho"><h4>Processos</h4><button type="button" class="botao botao-secundario botao-pequeno" data-acao="novo-processo">' + icone('mais') + 'Novo processo</button></div>' +
          (processos.length === 0 ? '<p class="texto-suave texto-pequeno">Nenhum processo ligado a este cliente.</p>' :
            '<ul class="lista-simples">' + processos.map(function (p) {
              const st = STATUS_DO_PROCESSO[p.status] || STATUS_DO_PROCESSO.ativo;
              return '<li><span class="numero-processo">' + escaparHtml(p.numero || 'Sem número') + '</span>' + etiqueta(st.rotulo, st.cor) + '</li>';
            }).join('') + '</ul>') +
        '</section>' +

        (honorarios.length > 0 ? '<section class="detalhes-secao"><h4>Honorários</h4><ul class="lista-simples">' + honorarios.map(function (h) {
          return '<li><span>' + escaparHtml(h.descricao || TIPOS_DE_HONORARIO[h.tipo] || 'Honorário') + ' · ' + (SITUACOES_DE_HONORARIO[h.situacao] || '') + '</span>' +
            '<span class="sensivel">' + formatarDinheiro(h.valorTotal) + '</span></li>';
        }).join('') + '</ul></section>' : '') +

        (compromissos.length > 0 ? '<section class="detalhes-secao"><h4>Próximos compromissos</h4><ul class="lista-simples">' + compromissos.map(function (c) {
          return '<li><span>' + escaparHtml(c.titulo || TIPOS_DE_COMPROMISSO[c.tipo]) + '</span><span class="texto-suave">' + formatarDataComDia(c.data) + (c.hora ? ' · ' + c.hora : '') + '</span></li>';
        }).join('') + '</ul></section>' : '') +
      '</div>';
  }

  // Marcar documento como recebido direto nos detalhes
  janela.corpo.addEventListener('change', function (evento) {
    if (!evento.target.matches('[data-documento]')) return;
    const atual = buscarItem('clientesEscritorio', cliente.id);
    const documentos = (atual.documentos || []).map(function (d) { return Object.assign({}, d); });
    const documento = documentos[Number(evento.target.dataset.documento)];
    if (!documento) return;
    documento.recebido = evento.target.checked;
    atualizarItem('clientesEscritorio', atual.id, { documentos: documentos });
    mudouAlgo = true;
    desenhar();
  });
  janela.corpo.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-acao="novo-processo"]')) {
      janela.fechar();
      abrirFormularioDeProcesso(null, { clienteId: cliente.id, sigiloso: !!cliente.menorDeIdade });
    }
  });
  desenhar();
}


/* ---------- Formulário do cliente ---------- */
function abrirFormularioDeCliente(clienteExistente) {
  const cliente = Object.assign({ statusAtendimento: 'triagem' }, clienteExistente || {});
  const editando = !!clienteExistente;
  const documentos = (cliente.documentos || []).map(function (d) { return Object.assign({}, d); });
  const opcoesDeStatus = Object.keys(STATUS_DO_ATENDIMENTO).map(function (k) { return { valor: k, rotulo: STATUS_DO_ATENDIMENTO[k].rotulo }; });

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo ocupa-tudo" data-so-adulto><span class="campo-rotulo">Nome</span>' +
        '<input type="text" name="nome" maxlength="120" autocomplete="off" value="' + escaparHtml(cliente.nome) + '"></label>' +
      '<label class="campo ocupa-tudo" data-so-menor><span class="campo-rotulo">Iniciais</span>' +
        '<input type="text" name="iniciais" maxlength="20" autocomplete="off" placeholder="Ex.: A.L.L.D.S." value="' + escaparHtml(cliente.iniciais) + '">' +
        '<span class="texto-ajuda">' + (editando && cliente.nome ? 'Ao salvar, o nome completo será apagado e só as iniciais ficam guardadas.' : 'O nome completo não é guardado.') + '</span></label>' +
      '<label class="interruptor ocupa-tudo interruptor-sem-margem"><input type="checkbox" name="menorDeIdade"' + (cliente.menorDeIdade ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Cliente menor de idade <span class="texto-suave texto-pequeno">(guardar só as iniciais)</span></span></label>' +
      '<label class="campo"><span class="campo-rotulo">Telefone</span>' +
        '<input type="tel" name="telefone" maxlength="30" placeholder="(11) 99999-9999" value="' + escaparHtml(cliente.telefone) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">E-mail</span>' +
        '<input type="email" name="email" maxlength="120" value="' + escaparHtml(cliente.email) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Origem</span>' +
        '<input type="text" name="origem" maxlength="60" list="origens-comuns" placeholder="Indicação, WhatsApp, Instagram…" value="' + escaparHtml(cliente.origem) + '">' +
        '<datalist id="origens-comuns">' + opcoesDeDatalist(ORIGENS_COMUNS) + '</datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Status do atendimento</span>' +
        '<select name="statusAtendimento">' + opcoesDeSelect(opcoesDeStatus, cliente.statusAtendimento) + '</select></label>' +
      '<label class="interruptor ocupa-tudo"><input type="checkbox" name="indicadoPorMim"' + (cliente.indicadoPorMim ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Fui eu que indiquei este cliente ao escritório</span></label>' +
      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Documentos pedidos</span>' +
        '<ul class="lista-documentos editavel" data-documentos></ul>' +
        '<div class="linha-formulario"><input type="text" data-novo-documento maxlength="120" placeholder="Nome do documento" aria-label="Nome do documento">' +
          '<button type="button" class="botao botao-secundario" data-adicionar-documento>' + icone('mais') + 'Adicionar</button></div>' +
        '<div class="sugestoes" data-sugestoes></div>' +
      '</div>' +
      '<label class="campo"><span class="campo-rotulo">Próximo passo</span>' +
        '<input type="text" name="proximoPasso" maxlength="160" placeholder="Ex.: Enviar orçamento" value="' + escaparHtml(cliente.proximoPasso) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Data do próximo passo</span>' +
        '<input type="date" name="proximoPassoData" value="' + (cliente.proximoPassoData || '') + '"></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Notas</span>' +
        '<textarea name="notas" rows="3">' + escaparHtml(cliente.notas) + '</textarea></label>' +
    '</form>'
  );

  const campos = formulario.elements;
  const listaDeDocumentos = formulario.querySelector('[data-documentos]');
  const campoNovoDocumento = formulario.querySelector('[data-novo-documento]');
  const areaDeSugestoes = formulario.querySelector('[data-sugestoes]');

  function mostrarCamposPorIdade() {
    const menor = campos.menorDeIdade.checked;
    formulario.querySelector('[data-so-adulto]').hidden = menor;
    formulario.querySelector('[data-so-menor]').hidden = !menor;
    // Sugere as iniciais a partir do nome, se ainda não houver
    if (menor && !campos.iniciais.value && campos.nome.value) {
      // Primeira letra de cada parte do nome (ignora números e símbolos)
      campos.iniciais.value = campos.nome.value.trim().split(/\s+/).map(function (parte) {
        const letra = parte.match(/\p{L}/u);
        return letra ? letra[0].toUpperCase() + '.' : '';
      }).join('');
    }
  }

  function desenharDocumentos() {
    listaDeDocumentos.innerHTML = documentos.map(function (documento, posicao) {
      return '<li><label><input type="checkbox" class="marcador" data-recebido="' + posicao + '"' + (documento.recebido ? ' checked' : '') + ' aria-label="Recebido">' +
        '<span>' + escaparHtml(documento.nome) + '</span></label>' +
        '<button type="button" class="botao-mini perigo" data-remover-documento="' + posicao + '" aria-label="Remover documento">' + icone('fechar') + '</button></li>';
    }).join('');
    const nomes = documentos.map(function (d) { return normalizarTexto(d.nome); });
    areaDeSugestoes.innerHTML = DOCUMENTOS_COMUNS.filter(function (nome) { return nomes.indexOf(normalizarTexto(nome)) === -1; })
      .map(function (nome) { return '<button type="button" class="sugestao" data-sugestao="' + escaparHtml(nome) + '">' + icone('mais') + escaparHtml(nome) + '</button>'; }).join('');
  }

  function adicionarDocumento(nome) {
    const limpo = String(nome || '').trim();
    if (!limpo) return;
    documentos.push({ nome: limpo, recebido: false });
    desenharDocumentos();
  }

  formulario.addEventListener('click', function (evento) {
    const remover = evento.target.closest('[data-remover-documento]');
    if (remover) { documentos.splice(Number(remover.dataset.removerDocumento), 1); desenharDocumentos(); }
    const sugestao = evento.target.closest('[data-sugestao]');
    if (sugestao) adicionarDocumento(sugestao.dataset.sugestao);
    if (evento.target.closest('[data-adicionar-documento]')) {
      adicionarDocumento(campoNovoDocumento.value);
      campoNovoDocumento.value = '';
      campoNovoDocumento.focus();
    }
  });
  formulario.addEventListener('change', function (evento) {
    if (evento.target.matches('[data-recebido]')) documentos[Number(evento.target.dataset.recebido)].recebido = evento.target.checked;
    if (evento.target === campos.menorDeIdade) mostrarCamposPorIdade();
  });
  campoNovoDocumento.addEventListener('keydown', function (evento) {
    if (evento.key === 'Enter') {
      evento.preventDefault();
      adicionarDocumento(campoNovoDocumento.value);
      campoNovoDocumento.value = '';
    }
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  mostrarCamposPorIdade();
  desenharDocumentos();

  abrirJanela({
    titulo: editando ? 'Editar cliente' : 'Novo cliente',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      { rotulo: editando ? 'Salvar' : 'Cadastrar cliente', estilo: 'primario', aoClicar: function () { return salvarFormularioDeCliente(formulario, clienteExistente, documentos); } }
    ]
  });
}

function salvarFormularioDeCliente(formulario, clienteExistente, documentos) {
  const valores = lerFormulario(formulario);
  const menor = valores.menorDeIdade;
  if (menor && !valores.iniciais) {
    mostrarAviso('Informe as iniciais do cliente menor de idade.', 'erro');
    formulario.elements.iniciais.focus();
    return false;
  }
  if (!menor && !valores.nome) {
    mostrarAviso('Informe o nome do cliente.', 'erro');
    formulario.elements.nome.focus();
    return false;
  }

  // Sobrou texto no campo de documento sem clicar em Adicionar? Guarda também.
  const documentoDigitado = formulario.querySelector('[data-novo-documento]').value.trim();
  if (documentoDigitado) documentos.push({ nome: documentoDigitado, recebido: false });

  const campos = {
    espaco: 'escritorio',
    nome: menor ? '' : valores.nome,          // menor de idade: o nome completo NÃO é guardado
    iniciais: menor ? valores.iniciais.toUpperCase() : '',
    menorDeIdade: menor,
    telefone: valores.telefone,
    email: valores.email,
    origem: valores.origem,
    statusAtendimento: valores.statusAtendimento,
    indicadoPorMim: valores.indicadoPorMim,
    documentos: documentos,
    proximoPasso: valores.proximoPasso,
    proximoPassoData: valores.proximoPassoData || null,
    notas: valores.notas
  };

  if (clienteExistente) {
    atualizarItem('clientesEscritorio', clienteExistente.id, campos);
    // Virou menor de idade: marca os processos dele como sigilosos
    if (menor) {
      dados.processos.forEach(function (p) { if (p.clienteId === clienteExistente.id) p.sigiloso = true; });
      salvarDados();
    }
    mostrarAviso('Cliente salvo');
  } else {
    adicionarItem('clientesEscritorio', campos);
    mostrarAviso('Cliente cadastrado');
  }
  atualizarTela();
  return true;
}


/* =========================================================
   AGENDA
   ========================================================= */

const filtrosDaAgenda = { tipo: 'todos', mostrarAnteriores: false };

registrarTela('agenda', {
  titulo: 'Agenda',
  renderizar: function (container) {
    if (dados.agenda.length === 0) {
      const cartao = criarElemento('<section class="cartao"></section>');
      cartao.appendChild(criarEstadoVazio({
        icone: 'agenda',
        titulo: 'Agenda vazia',
        texto: 'Cadastre audiências, reuniões e atendimentos. Eles aparecem na tela Hoje e no Planejamento.',
        rotuloBotao: 'Novo compromisso',
        aoClicar: function () { abrirFormularioDeCompromisso(); }
      }));
      container.appendChild(cartao);
      return;
    }

    const opcoesDeTipo = [{ valor: 'todos', rotulo: 'Todos os tipos' }].concat(Object.keys(TIPOS_DE_COMPROMISSO).map(function (k) {
      return { valor: k, rotulo: TIPOS_DE_COMPROMISSO[k] + (k === 'reuniao' ? 'es' : 's') };
    }));
    const barra = criarElemento(
      '<section class="barra-filtros">' +
        '<select id="filtro-tipo-agenda" aria-label="Filtrar por tipo">' + opcoesDeSelect(opcoesDeTipo, filtrosDaAgenda.tipo) + '</select>' +
        '<label class="interruptor interruptor-compacto"><input type="checkbox" id="mostrar-anteriores"' + (filtrosDaAgenda.mostrarAnteriores ? ' checked' : '') + '>' +
          '<span class="interruptor-trilho"></span><span>Mostrar anteriores</span></label>' +
        '<span class="espacador"></span>' +
        '<button type="button" class="botao botao-primario" id="botao-novo-compromisso">' + icone('mais') + 'Novo compromisso</button>' +
      '</section>'
    );
    barra.querySelector('#filtro-tipo-agenda').addEventListener('change', function (evento) { filtrosDaAgenda.tipo = evento.target.value; desenharAgenda(); });
    barra.querySelector('#mostrar-anteriores').addEventListener('change', function (evento) { filtrosDaAgenda.mostrarAnteriores = evento.target.checked; desenharAgenda(); });
    barra.querySelector('#botao-novo-compromisso').addEventListener('click', function () { abrirFormularioDeCompromisso(); });
    container.appendChild(barra);
    container.appendChild(criarElemento('<div id="area-da-agenda" class="pilha"></div>'));
    desenharAgenda();
  }
});

function desenharAgenda() {
  const area = document.getElementById('area-da-agenda');
  if (!area) return;
  const hoje = hojeTexto();
  const doTipo = dados.agenda.filter(function (c) { return filtrosDaAgenda.tipo === 'todos' || c.tipo === filtrosDaAgenda.tipo; });
  const chave = function (c) { return c.data + ' ' + (c.hora || '99:99'); };
  const proximos = doTipo.filter(function (c) { return c.data >= hoje; }).sort(function (a, b) { return chave(a).localeCompare(chave(b)); });
  const anteriores = doTipo.filter(function (c) { return c.data < hoje; }).sort(function (a, b) { return chave(b).localeCompare(chave(a)); });
  area.innerHTML = '';

  function secao(titulo, lista, textoVazio) {
    const bloco = criarElemento('<section class="cartao"><div class="cartao-cabecalho"><h2 class="cartao-titulo">' + titulo + '</h2>' +
      '<span class="texto-suave texto-pequeno">' + plural(lista.length, 'compromisso', 'compromissos') + '</span></div><div class="lista-agenda-completa"></div></section>');
    const conteudo = bloco.querySelector('.lista-agenda-completa');
    if (lista.length === 0) {
      conteudo.innerHTML = '<p class="tudo-certo">' + icone('sol') + textoVazio + '</p>';
    } else {
      let ultimoDia = null;
      let html = '';
      lista.forEach(function (compromisso) {
        if (compromisso.data !== ultimoDia) {
          ultimoDia = compromisso.data;
          const distancia = diferencaEmDias(hoje, compromisso.data);
          const apelido = distancia === 0 ? 'Hoje · ' : distancia === 1 ? 'Amanhã · ' : '';
          html += '<h3 class="dia-titulo">' + apelido + formatarDataPorExtenso(compromisso.data, compromisso.data.slice(0, 4) !== hoje.slice(0, 4)) + '</h3>';
        }
        html += htmlDoCompromisso(compromisso);
      });
      conteudo.innerHTML = html;
      ligarCliquesDaLista(conteudo, function (acao, id) {
        const compromisso = buscarItem('agenda', id);
        if (!compromisso) return;
        if (acao === 'editar' || acao === 'abrir') abrirFormularioDeCompromisso(compromisso);
        if (acao === 'excluir') excluirCompromisso(compromisso);
      });
    }
    area.appendChild(bloco);
  }

  secao('Próximos', proximos, 'Nenhum compromisso pela frente.');
  if (filtrosDaAgenda.mostrarAnteriores) secao('Anteriores', anteriores, 'Nenhum compromisso anterior.');
}

function htmlDoCompromisso(compromisso) {
  const cor = CORES_DOS_COMPROMISSOS[compromisso.tipo] || 'neutra';
  const online = compromisso.modalidade === 'online';
  const vinculos = [];
  if (compromisso.processoId) vinculos.push('<span class="vinculo">' + icone('balanca') + '<span class="sensivel">' + escaparHtml(nomeDoProcesso(compromisso.processoId) || 'Processo excluído') + '</span></span>');
  if (compromisso.clienteId) vinculos.push('<span class="vinculo">' + icone('pessoas') + '<span class="sensivel">' + escaparHtml(nomeDoClienteEscritorio(compromisso.clienteId) || 'Cliente excluído') + '</span></span>');

  let lugar = '';
  if (online && ehLinkSeguro(compromisso.link)) {
    lugar = '<a class="botao botao-secundario botao-pequeno" href="' + escaparHtml(compromisso.link) + '" target="_blank" rel="noopener noreferrer">' + icone('video') + 'Entrar na sala</a>';
  } else if (!online && compromisso.local) {
    lugar = '<span class="vinculo">' + icone('local') + escaparHtml(compromisso.local) + '</span>';
  }

  return '<article class="compromisso linha-item" data-id="' + compromisso.id + '" tabindex="0" aria-label="Editar compromisso">' +
    '<span class="compromisso-hora">' + (compromisso.hora || '—') + '</span>' +
    '<div class="linha-item-corpo">' +
      '<div class="cartao-tarefa-etiquetas">' + etiqueta(TIPOS_DE_COMPROMISSO[compromisso.tipo] || 'Compromisso', cor) +
        etiqueta(online ? 'Online' : 'Presencial', 'neutra', online ? 'video' : 'local') + '</div>' +
      '<h3 class="linha-item-titulo">' + escaparHtml(compromisso.titulo || TIPOS_DE_COMPROMISSO[compromisso.tipo]) + '</h3>' +
      (vinculos.length || lugar ? '<div class="linha-item-rodape">' + vinculos.join('') + lugar + '</div>' : '') +
      (compromisso.notas ? '<p class="linha-item-detalhe">' + escaparHtml(compromisso.notas) + '</p>' : '') +
    '</div>' +
    '<div class="acoes-pequenas">' +
      '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar compromisso">' + icone('editar') + '</button>' +
      '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir compromisso">' + icone('lixeira') + '</button>' +
    '</div>' +
  '</article>';
}

function excluirCompromisso(compromisso) {
  confirmar('"' + (compromisso.titulo || 'Compromisso') + '" de ' + formatarData(compromisso.data) + ' será excluído.', {
    titulo: 'Excluir compromisso?', rotuloConfirmar: 'Excluir', perigo: true
  }).then(function (confirmou) {
    if (!confirmou) return;
    removerItem('agenda', compromisso.id);
    mostrarAviso('Compromisso excluído');
    atualizarTela();
  });
}

function abrirFormularioDeCompromisso(compromissoExistente) {
  const compromisso = Object.assign({ tipo: 'audiencia', modalidade: 'presencial', data: hojeTexto() }, compromissoExistente || {});
  const editando = !!compromissoExistente;
  const opcoesDeTipo = Object.keys(TIPOS_DE_COMPROMISSO).map(function (k) { return { valor: k, rotulo: TIPOS_DE_COMPROMISSO[k] }; });
  const opcoesDeModalidade = [{ valor: 'presencial', rotulo: 'Presencial' }, { valor: 'online', rotulo: 'Online' }];

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Tipo</span><select name="tipo">' + opcoesDeSelect(opcoesDeTipo, compromisso.tipo) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Modalidade</span><select name="modalidade">' + opcoesDeSelect(opcoesDeModalidade, compromisso.modalidade) + '</select></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Título</span>' +
        '<input type="text" name="titulo" required maxlength="140" placeholder="Ex.: Audiência de conciliação" value="' + escaparHtml(compromisso.titulo) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Data</span><input type="date" name="data" required value="' + (compromisso.data || '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Horário</span><input type="time" name="hora" value="' + (compromisso.hora || '') + '"></label>' +
      '<label class="campo ocupa-tudo" data-modalidade="presencial"><span class="campo-rotulo">Local</span>' +
        '<input type="text" name="local" maxlength="200" placeholder="Ex.: Fórum Central, sala 3" value="' + escaparHtml(compromisso.local) + '"></label>' +
      '<label class="campo ocupa-tudo" data-modalidade="online"><span class="campo-rotulo">Link da sala</span>' +
        '<input type="url" name="link" maxlength="500" placeholder="https://…" value="' + escaparHtml(compromisso.link) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Processo</span><select name="processoId">' + opcoesDeSelect(opcoesDeProcessos('Nenhum', compromisso.processoId), compromisso.processoId) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Cliente</span><select name="clienteId">' + opcoesDeSelect(opcoesDeClientes('Nenhum'), compromisso.clienteId) + '</select></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Notas</span><textarea name="notas" rows="2" placeholder="O que levar, testemunhas, pauta…">' + escaparHtml(compromisso.notas) + '</textarea></label>' +
    '</form>'
  );
  const campos = formulario.elements;

  function mostrarCamposDaModalidade() {
    formulario.querySelectorAll('[data-modalidade]').forEach(function (bloco) { bloco.hidden = bloco.dataset.modalidade !== campos.modalidade.value; });
  }
  campos.modalidade.addEventListener('change', mostrarCamposDaModalidade);
  // Ao escolher o processo, preenche o cliente dele
  campos.processoId.addEventListener('change', function () {
    const processo = buscarItem('processos', campos.processoId.value);
    if (processo && processo.clienteId && !campos.clienteId.value) campos.clienteId.value = processo.clienteId;
  });
  // Título automático pelo tipo, se ainda estiver vazio
  campos.tipo.addEventListener('change', function () {
    const titulosAutomaticos = Object.keys(TIPOS_DE_COMPROMISSO).map(function (k) { return TIPOS_DE_COMPROMISSO[k]; });
    if (!campos.titulo.value || titulosAutomaticos.indexOf(campos.titulo.value) !== -1) campos.titulo.value = TIPOS_DE_COMPROMISSO[campos.tipo.value];
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  mostrarCamposDaModalidade();

  abrirJanela({
    titulo: editando ? 'Editar compromisso' : 'Novo compromisso',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Salvar compromisso', estilo: 'primario',
        aoClicar: function () {
          if (!formulario.reportValidity()) return false;
          const valores = lerFormulario(formulario);
          if (!ehDataValida(valores.data)) { mostrarAviso('Informe uma data válida.', 'erro'); return false; }
          const online = valores.modalidade === 'online';
          if (online && valores.link && !ehLinkSeguro(valores.link)) { mostrarAviso('O link precisa começar com https://', 'erro'); return false; }
          const campos = {
            espaco: 'escritorio', tipo: valores.tipo, titulo: valores.titulo, data: valores.data, hora: valores.hora,
            modalidade: valores.modalidade, local: online ? '' : valores.local, link: online ? valores.link : '',
            processoId: valores.processoId || null, clienteId: valores.clienteId || null, notas: valores.notas
          };
          if (editando) { atualizarItem('agenda', compromissoExistente.id, campos); mostrarAviso('Compromisso salvo'); }
          else { adicionarItem('agenda', campos); mostrarAviso('Compromisso salvo'); }
          atualizarTela();
          return true;
        }
      }
    ]
  });
}


/* =========================================================
   HONORÁRIOS
   ========================================================= */

const filtrosDosHonorarios = { busca: '', situacao: 'todos' };

// A parcela fica "atrasada" sozinha quando passa do vencimento sem ser recebida
function statusDaParcela(parcela) {
  if (parcela.status === 'recebido') return 'recebido';
  if (parcela.vencimento && parcela.vencimento < hojeTexto()) return 'atrasado';
  return 'a-receber';
}

// Quanto da parcela é seu (só nos casos que você indicou)
function minhaParteDaParcela(honorario, parcela) {
  if (!honorario.indicacao) return 0;
  return Math.round((Number(parcela.valor) || 0) * (Number(honorario.percentualMinhaParte) || 0)) / 100;
}

function totaisDosHonorarios() {
  const anoAtual = hojeTexto().slice(0, 4);
  const totais = { aReceber: 0, atrasado: 0, recebidoNoAno: 0, repassesPendentes: 0, quantidadeAtrasadas: 0, quantidadeRepasses: 0 };
  dados.honorarios.forEach(function (honorario) {
    if (honorario.situacao === 'orcamento') return; // orçamento ainda não é dinheiro a receber
    (honorario.parcelas || []).forEach(function (parcela) {
      const valor = Number(parcela.valor) || 0;
      const status = statusDaParcela(parcela);
      if (status === 'a-receber') totais.aReceber += valor;
      if (status === 'atrasado') { totais.atrasado += valor; totais.quantidadeAtrasadas++; }
      if (status === 'recebido' && String(parcela.recebidoEm || '').slice(0, 4) === anoAtual) totais.recebidoNoAno += valor;
      if (status === 'recebido' && honorario.indicacao && !parcela.repasseRecebido) {
        totais.repassesPendentes += minhaParteDaParcela(honorario, parcela);
        totais.quantidadeRepasses++;
      }
    });
  });
  return totais;
}

registrarTela('honorarios', {
  titulo: 'Honorários',
  renderizar: function (container) {
    if (dados.honorarios.length === 0) {
      const cartao = criarElemento('<section class="cartao"></section>');
      cartao.appendChild(criarEstadoVazio({
        icone: 'moeda',
        titulo: 'Nenhum honorário cadastrado',
        texto: 'Cadastre orçamentos e contratos com as parcelas. Nos casos que você indicou, o app calcula a sua parte e lembra do repasse.',
        rotuloBotao: 'Novo orçamento ou contrato',
        aoClicar: function () { abrirFormularioDeHonorario(); }
      }));
      container.appendChild(cartao);
      return;
    }

    const totais = totaisDosHonorarios();
    container.appendChild(criarElemento(
      '<section class="resumo">' +
        '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('relogio') + 'A receber</span>' +
          '<span class="estatistica-valor sensivel">' + formatarDinheiro(totais.aReceber) + '</span><span class="estatistica-detalhe">parcelas em dia</span></div>' +
        '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('alerta') + 'Atrasado</span>' +
          '<span class="estatistica-valor sensivel' + (totais.atrasado > 0 ? ' texto-vermelho' : '') + '">' + formatarDinheiro(totais.atrasado) + '</span>' +
          '<span class="estatistica-detalhe">' + plural(totais.quantidadeAtrasadas, 'parcela', 'parcelas') + '</span></div>' +
        '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('check') + 'Recebido em ' + hojeTexto().slice(0, 4) + '</span>' +
          '<span class="estatistica-valor sensivel">' + formatarDinheiro(totais.recebidoNoAno) + '</span><span class="estatistica-detalhe">total dos contratos</span></div>' +
        '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('estrela') + 'Repasses a receber</span>' +
          '<span class="estatistica-valor sensivel">' + formatarDinheiro(totais.repassesPendentes) + '</span>' +
          '<span class="estatistica-detalhe">sua parte nos casos indicados</span></div>' +
      '</section>'
    ));

    const opcoesDeSituacao = [
      { valor: 'todos', rotulo: 'Orçamentos e contratos' },
      { valor: 'contrato', rotulo: 'Só contratos' },
      { valor: 'orcamento', rotulo: 'Só orçamentos' },
      { valor: 'pendencias', rotulo: 'Com atraso ou repasse pendente' }
    ];
    const barra = criarElemento(
      '<section class="barra-filtros">' +
        '<input type="search" id="busca-honorarios" placeholder="Buscar cliente, processo ou descrição…" aria-label="Buscar honorário" value="' + escaparHtml(filtrosDosHonorarios.busca) + '">' +
        '<select id="filtro-situacao" aria-label="Filtrar">' + opcoesDeSelect(opcoesDeSituacao, filtrosDosHonorarios.situacao) + '</select>' +
        '<button type="button" class="botao botao-primario" id="botao-novo-honorario">' + icone('mais') + 'Novo</button>' +
      '</section>'
    );
    barra.querySelector('#busca-honorarios').addEventListener('input', function (evento) { filtrosDosHonorarios.busca = evento.target.value; desenharHonorarios(); });
    barra.querySelector('#filtro-situacao').addEventListener('change', function (evento) { filtrosDosHonorarios.situacao = evento.target.value; desenharHonorarios(); });
    barra.querySelector('#botao-novo-honorario').addEventListener('click', function () { abrirFormularioDeHonorario(); });
    container.appendChild(barra);
    container.appendChild(criarElemento('<div id="area-dos-honorarios" class="pilha"></div>'));
    desenharHonorarios();
  }
});

function honorarioTemPendencia(honorario) {
  if (honorario.situacao === 'orcamento') return false;
  return (honorario.parcelas || []).some(function (parcela) {
    const status = statusDaParcela(parcela);
    return status === 'atrasado' || (status === 'recebido' && honorario.indicacao && !parcela.repasseRecebido);
  });
}

function desenharHonorarios() {
  const area = document.getElementById('area-dos-honorarios');
  if (!area) return;
  const filtro = filtrosDosHonorarios.situacao;
  const filtrados = dados.honorarios.filter(function (h) {
    if (filtro === 'contrato' || filtro === 'orcamento') { if (h.situacao !== filtro) return false; }
    if (filtro === 'pendencias' && !honorarioTemPendencia(h)) return false;
    if (filtrosDosHonorarios.busca) {
      const cliente = buscarItem('clientesEscritorio', h.clienteId);
      const processo = buscarItem('processos', h.processoId);
      return textoContem([h.descricao, cliente ? cliente.nome + ' ' + cliente.iniciais : '', processo ? processo.numero : '', TIPOS_DE_HONORARIO[h.tipo]].join(' '), filtrosDosHonorarios.busca);
    }
    return true;
  }).sort(function (a, b) {
    // Pendências primeiro, depois os mais recentes
    const pendenciaA = honorarioTemPendencia(a) ? 0 : 1;
    const pendenciaB = honorarioTemPendencia(b) ? 0 : 1;
    if (pendenciaA !== pendenciaB) return pendenciaA - pendenciaB;
    return String(b.criadoEm).localeCompare(String(a.criadoEm));
  });

  area.innerHTML = '';
  if (filtrados.length === 0) {
    area.appendChild(criarElemento('<p class="aviso-filtro">' + icone('informacao') + 'Nenhum honorário com esses filtros.</p>'));
    return;
  }
  const lista = criarElemento('<div class="pilha"></div>');
  lista.innerHTML = filtrados.map(htmlDoHonorario).join('');
  lista.addEventListener('click', cliqueNosHonorarios);
  lista.addEventListener('change', cliqueNosHonorarios);
  area.appendChild(lista);
}

function htmlDoHonorario(honorario) {
  const parcelas = honorario.parcelas || [];
  const recebido = parcelas.reduce(function (soma, p) { return soma + (statusDaParcela(p) === 'recebido' ? Number(p.valor) || 0 : 0); }, 0);
  const total = Number(honorario.valorTotal) || parcelas.reduce(function (soma, p) { return soma + (Number(p.valor) || 0); }, 0);
  const porcentagem = total > 0 ? Math.min(100, Math.round((recebido / total) * 100)) : 0;
  const ehOrcamento = honorario.situacao === 'orcamento';
  const cliente = nomeDoClienteEscritorio(honorario.clienteId);

  const linhasDasParcelas = parcelas.map(function (parcela, posicao) {
    const status = statusDaParcela(parcela);
    const info = STATUS_DA_PARCELA[status];
    const recebida = status === 'recebido';
    return '<div class="parcela parcela-' + status + '">' +
      '<span class="parcela-numero">' + (parcela.numero || posicao + 1) + '/' + parcelas.length + '</span>' +
      '<span class="parcela-vencimento">' + (parcela.vencimento ? formatarData(parcela.vencimento) : 'sem data') + '</span>' +
      '<span class="parcela-valor sensivel">' + formatarDinheiro(parcela.valor) + '</span>' +
      '<span>' + (ehOrcamento ? etiqueta('Prevista', 'neutra') : etiqueta(info.rotulo + (recebida && parcela.recebidoEm ? ' ' + formatarData(parcela.recebidoEm).slice(0, 5) : ''), info.cor)) + '</span>' +
      (honorario.indicacao
        ? '<span class="parcela-minha-parte">Sua parte <span class="sensivel">' + formatarDinheiro(minhaParteDaParcela(honorario, parcela)) + '</span></span>'
        : '<span></span>') +
      '<span class="parcela-acoes">' +
        (ehOrcamento ? '' :
          '<label class="caixa-cumprido"><input type="checkbox" class="marcador" data-acao="receber" data-parcela="' + posicao + '"' + (recebida ? ' checked' : '') + '><span>Recebida</span></label>' +
          (honorario.indicacao ? '<label class="caixa-cumprido' + (recebida ? '' : ' desativada') + '" title="' + (recebida ? 'Marque quando o escritório te repassar a sua parte' : 'Disponível depois que a parcela for recebida') + '">' +
            '<input type="checkbox" class="marcador" data-acao="repasse" data-parcela="' + posicao + '"' + (parcela.repasseRecebido ? ' checked' : '') + (recebida ? '' : ' disabled') + '><span>Repasse</span></label>' : '')) +
      '</span>' +
    '</div>';
  }).join('');

  return '<article class="cartao honorario" data-id="' + honorario.id + '">' +
    '<div class="honorario-topo">' +
      '<div>' +
        '<div class="cartao-tarefa-etiquetas">' +
          etiqueta(SITUACOES_DE_HONORARIO[honorario.situacao] || 'Contrato', ehOrcamento ? 'ambar' : 'escritorio') +
          etiqueta(TIPOS_DE_HONORARIO[honorario.tipo] || 'Fixo', 'neutra') +
          (honorario.indicacao ? etiqueta('Indicação · sua parte ' + formatarPorcentagem(honorario.percentualMinhaParte), 'salvia', 'estrela') : '') +
        '</div>' +
        '<h3 class="linha-item-titulo"><span class="sensivel">' + escaparHtml(cliente || 'Sem cliente') + '</span>' +
          (honorario.descricao ? ' <span class="texto-suave">· ' + escaparHtml(honorario.descricao) + '</span>' : '') + '</h3>' +
        (honorario.processoId ? '<span class="vinculo">' + icone('balanca') + '<span class="sensivel">' + escaparHtml(nomeDoProcesso(honorario.processoId) || 'Processo excluído') + '</span></span>' : '') +
      '</div>' +
      '<div class="acoes-pequenas">' +
        (ehOrcamento ? '<button type="button" class="botao botao-secundario botao-pequeno" data-acao="fechar-contrato">' + icone('check') + 'Virou contrato</button>' : '') +
        '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar honorário">' + icone('editar') + '</button>' +
        '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir honorário">' + icone('lixeira') + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="honorario-valores">' +
      '<span>Total <strong class="sensivel">' + formatarDinheiro(total) + '</strong></span>' +
      (!ehOrcamento ? '<span>Recebido <strong class="sensivel">' + formatarDinheiro(recebido) + '</strong></span>' : '') +
      (honorario.indicacao ? '<span>Sua parte no total <strong class="sensivel">' + formatarDinheiro(Math.round(total * (Number(honorario.percentualMinhaParte) || 0)) / 100) + '</strong></span>' : '') +
    '</div>' +
    (!ehOrcamento && total > 0 ? '<div class="barra-progresso" title="' + porcentagem + '% recebido"><span style="width:' + porcentagem + '%"></span></div>' : '') +
    (parcelas.length ? '<div class="parcelas">' + linhasDasParcelas + '</div>' : '<p class="texto-suave texto-pequeno">Sem parcelas cadastradas.</p>') +
  '</article>';
}

function cliqueNosHonorarios(evento) {
  const alvo = evento.target.closest('[data-acao]');
  if (!alvo) return;
  const acao = alvo.dataset.acao;
  const ehCaixa = acao === 'receber' || acao === 'repasse';
  if (ehCaixa !== (evento.type === 'change')) return;
  const honorario = buscarItem('honorarios', alvo.closest('[data-id]').dataset.id);
  if (!honorario) return;

  if (ehCaixa) {
    const parcelas = (honorario.parcelas || []).map(function (p) { return Object.assign({}, p); });
    const parcela = parcelas[Number(alvo.dataset.parcela)];
    if (!parcela) return;
    if (acao === 'receber') {
      parcela.status = alvo.checked ? 'recebido' : 'a-receber';
      parcela.recebidoEm = alvo.checked ? hojeTexto() : null;
      if (!alvo.checked) parcela.repasseRecebido = false;
      mostrarAviso(alvo.checked ? 'Parcela recebida' : 'Parcela voltou para "a receber"', alvo.checked ? 'sucesso' : 'info');
    } else {
      parcela.repasseRecebido = alvo.checked;
      mostrarAviso(alvo.checked ? 'Repasse recebido' : 'Repasse marcado como pendente', alvo.checked ? 'sucesso' : 'info');
    }
    atualizarItem('honorarios', honorario.id, { parcelas: parcelas });
    atualizarTela();
    return;
  }

  if (acao === 'editar') abrirFormularioDeHonorario(honorario);
  if (acao === 'fechar-contrato') {
    atualizarItem('honorarios', honorario.id, { situacao: 'contrato' });
    mostrarAviso('Orçamento virou contrato. Parabéns!');
    atualizarTela();
  }
  if (acao === 'excluir') {
    confirmar('Este ' + (honorario.situacao === 'orcamento' ? 'orçamento' : 'contrato') + ' e as parcelas dele serão excluídos. Isso não pode ser desfeito.', {
      titulo: 'Excluir honorário?', rotuloConfirmar: 'Excluir', perigo: true
    }).then(function (confirmou) {
      if (!confirmou) return;
      removerItem('honorarios', honorario.id);
      mostrarAviso('Honorário excluído');
      atualizarTela();
    });
  }
}


/* ---------- Formulário de honorário ---------- */
function abrirFormularioDeHonorario(honorarioExistente) {
  const honorario = Object.assign({ situacao: 'contrato', tipo: 'fixo', percentualMinhaParte: 50 }, honorarioExistente || {});
  const editando = !!honorarioExistente;
  const parcelas = (honorario.parcelas || []).map(function (p) { return Object.assign({}, p); });

  const opcoesDeTipo = Object.keys(TIPOS_DE_HONORARIO).map(function (k) { return { valor: k, rotulo: TIPOS_DE_HONORARIO[k] }; });
  const opcoesDeSituacao = Object.keys(SITUACOES_DE_HONORARIO).map(function (k) { return { valor: k, rotulo: SITUACOES_DE_HONORARIO[k] }; });

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Cliente</span><select name="clienteId">' + opcoesDeSelect(opcoesDeClientes('Escolha…'), honorario.clienteId) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Processo</span><select name="processoId">' + opcoesDeSelect(opcoesDeProcessos('Nenhum', honorario.processoId), honorario.processoId) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Situação</span><select name="situacao">' + opcoesDeSelect(opcoesDeSituacao, honorario.situacao) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Tipo</span><select name="tipo">' + opcoesDeSelect(opcoesDeTipo, honorario.tipo) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Descrição</span><input type="text" name="descricao" maxlength="140" placeholder="Ex.: Honorários contratuais" value="' + escaparHtml(honorario.descricao) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Valor total (R$)</span><input type="text" name="valorTotal" inputmode="decimal" placeholder="0,00" value="' + (honorario.valorTotal ? formatarNumero(honorario.valorTotal, 2) : '') + '"></label>' +
      '<label class="interruptor"><input type="checkbox" name="indicacao"' + (honorario.indicacao ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Fui eu que indiquei este caso</span></label>' +
      '<label class="campo" data-so-indicacao><span class="campo-rotulo">Sua parte (%)</span><input type="number" name="percentualMinhaParte" min="0" max="100" step="0.5" value="' + escaparHtml(honorario.percentualMinhaParte) + '"></label>' +

      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Parcelas</span>' +
        '<div class="gerador-parcelas">' +
          '<label class="campo"><span class="campo-rotulo">Quantas?</span><input type="number" data-quantas min="1" max="120" value="' + (parcelas.length || 1) + '"></label>' +
          '<label class="campo"><span class="campo-rotulo">1º vencimento</span><input type="date" data-primeiro-vencimento value="' + ((parcelas[0] && parcelas[0].vencimento) || '') + '"></label>' +
          '<button type="button" class="botao botao-secundario" data-gerar>' + icone('calendario') + 'Gerar parcelas mensais</button>' +
        '</div>' +
        '<div class="parcelas-formulario" data-parcelas></div>' +
        '<div class="linha-acoes"><button type="button" class="botao botao-fantasma botao-pequeno" data-adicionar-parcela>' + icone('mais') + 'Adicionar parcela</button>' +
          '<span class="texto-pequeno" data-soma></span></div>' +
      '</div>' +
    '</form>'
  );

  const campos = formulario.elements;
  const areaDasParcelas = formulario.querySelector('[data-parcelas]');
  const textoDaSoma = formulario.querySelector('[data-soma]');

  function mostrarCampoDaIndicacao() {
    formulario.querySelector('[data-so-indicacao]').hidden = !campos.indicacao.checked;
  }

  function desenharParcelas() {
    areaDasParcelas.innerHTML = parcelas.length === 0
      ? '<p class="texto-suave texto-pequeno">Nenhuma parcela. Use "Gerar parcelas" ou adicione uma por uma.</p>'
      : parcelas.map(function (parcela, posicao) {
        return '<div class="parcela-editavel" data-posicao="' + posicao + '">' +
          '<span class="parcela-numero">' + (posicao + 1) + '</span>' +
          '<input type="date" data-campo="vencimento" value="' + (parcela.vencimento || '') + '" aria-label="Vencimento da parcela ' + (posicao + 1) + '">' +
          '<input type="text" data-campo="valor" inputmode="decimal" value="' + formatarNumero(parcela.valor, 2) + '" aria-label="Valor da parcela ' + (posicao + 1) + '">' +
          '<select data-campo="status" aria-label="Status da parcela ' + (posicao + 1) + '">' +
            opcoesDeSelect([{ valor: 'a-receber', rotulo: 'A receber' }, { valor: 'recebido', rotulo: 'Recebida' }], parcela.status === 'recebido' ? 'recebido' : 'a-receber') + '</select>' +
          '<button type="button" class="botao-mini perigo" data-remover-parcela="' + posicao + '" aria-label="Remover parcela">' + icone('fechar') + '</button>' +
        '</div>';
      }).join('');
    atualizarSoma();
  }

  function atualizarSoma() {
    const soma = parcelas.reduce(function (total, p) { return total + (Number(p.valor) || 0); }, 0);
    const valorTotal = lerDinheiro(campos.valorTotal.value);
    const diferente = parcelas.length > 0 && valorTotal > 0 && Math.abs(soma - valorTotal) > 0.009;
    textoDaSoma.className = 'texto-pequeno ' + (diferente ? 'texto-ambar' : 'texto-suave');
    textoDaSoma.textContent = parcelas.length === 0 ? '' : 'Soma das parcelas: ' + formatarDinheiro(soma) + (diferente ? ' (diferente do total ' + formatarDinheiro(valorTotal) + ')' : '');
  }

  // Divide o total em parcelas mensais iguais (os centavos que sobram vão na última)
  function gerarParcelas() {
    const quantidade = Math.max(1, Math.min(120, parseInt(formulario.querySelector('[data-quantas]').value, 10) || 1));
    const primeiro = formulario.querySelector('[data-primeiro-vencimento]').value;
    const total = lerDinheiro(campos.valorTotal.value);
    const valorDaParcela = Math.floor((total / quantidade) * 100) / 100;
    parcelas.length = 0;
    for (let i = 0; i < quantidade; i++) {
      const ultima = i === quantidade - 1;
      parcelas.push({
        numero: i + 1,
        vencimento: primeiro ? somarMeses(primeiro, i) : '',
        valor: ultima ? Math.round((total - valorDaParcela * (quantidade - 1)) * 100) / 100 : valorDaParcela,
        status: 'a-receber', recebidoEm: null, repasseRecebido: false
      });
    }
    desenharParcelas();
    if (total === 0) mostrarAviso('Informe o valor total para dividir entre as parcelas.', 'info');
  }

  formulario.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-gerar]')) {
      const temRecebida = parcelas.some(function (p) { return p.status === 'recebido'; });
      if (temRecebida) {
        confirmar('Gerar de novo substitui as parcelas atuais, inclusive as já recebidas.', { titulo: 'Substituir parcelas?', rotuloConfirmar: 'Substituir' })
          .then(function (sim) { if (sim) gerarParcelas(); });
      } else {
        gerarParcelas();
      }
    }
    if (evento.target.closest('[data-adicionar-parcela]')) {
      const ultima = parcelas[parcelas.length - 1];
      parcelas.push({ vencimento: ultima && ultima.vencimento ? somarMeses(ultima.vencimento, 1) : '', valor: 0, status: 'a-receber', recebidoEm: null, repasseRecebido: false });
      desenharParcelas();
    }
    const remover = evento.target.closest('[data-remover-parcela]');
    if (remover) { parcelas.splice(Number(remover.dataset.removerParcela), 1); desenharParcelas(); }
  });

  formulario.addEventListener('change', function (evento) {
    const linha = evento.target.closest('[data-posicao]');
    if (linha && evento.target.dataset.campo) {
      const parcela = parcelas[Number(linha.dataset.posicao)];
      const campo = evento.target.dataset.campo;
      if (campo === 'valor') { parcela.valor = lerDinheiro(evento.target.value); evento.target.value = formatarNumero(parcela.valor, 2); }
      if (campo === 'vencimento') parcela.vencimento = evento.target.value;
      if (campo === 'status') {
        parcela.status = evento.target.value;
        parcela.recebidoEm = parcela.status === 'recebido' ? (parcela.recebidoEm || hojeTexto()) : null;
        if (parcela.status !== 'recebido') parcela.repasseRecebido = false;
      }
      atualizarSoma();
    }
    if (evento.target === campos.indicacao) mostrarCampoDaIndicacao();
    if (evento.target === campos.valorTotal) {
      const valor = lerDinheiro(campos.valorTotal.value);
      campos.valorTotal.value = valor ? formatarNumero(valor, 2) : '';
      atualizarSoma();
    }
    // Novo honorário: se o cliente foi indicado por você, já liga a indicação
    if (evento.target === campos.clienteId && !editando) {
      const cliente = buscarItem('clientesEscritorio', campos.clienteId.value);
      campos.indicacao.checked = !!(cliente && cliente.indicadoPorMim);
      mostrarCampoDaIndicacao();
    }
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  mostrarCampoDaIndicacao();
  desenharParcelas();

  abrirJanela({
    titulo: editando ? 'Editar honorário' : 'Novo orçamento ou contrato',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Salvar honorário', estilo: 'primario',
        aoClicar: function () {
          const valores = lerFormulario(formulario);
          if (!valores.clienteId) { mostrarAviso('Escolha o cliente.', 'erro'); formulario.elements.clienteId.focus(); return false; }
          const semData = parcelas.some(function (p) { return !p.vencimento; });
          if (semData && valores.situacao === 'contrato' && ['exito', 'sucumbencia', 'rpv-alvara'].indexOf(valores.tipo) === -1) {
            mostrarAviso('Informe o vencimento de todas as parcelas.', 'erro');
            return false;
          }
          const percentual = Math.max(0, Math.min(100, Number(valores.percentualMinhaParte) || 0));
          const campos = {
            espaco: 'escritorio',
            clienteId: valores.clienteId,
            processoId: valores.processoId || null,
            situacao: valores.situacao,
            tipo: valores.tipo,
            descricao: valores.descricao,
            valorTotal: lerDinheiro(valores.valorTotal),
            indicacao: valores.indicacao,
            percentualMinhaParte: valores.indicacao ? percentual : 50,
            parcelas: parcelas.map(function (p, posicao) { return Object.assign({}, p, { numero: posicao + 1 }); })
          };
          if (editando) atualizarItem('honorarios', honorarioExistente.id, campos);
          else adicionarItem('honorarios', campos);
          mostrarAviso(editando ? 'Honorário salvo' : (campos.situacao === 'orcamento' ? 'Orçamento salvo' : 'Contrato salvo'));
          atualizarTela();
          return true;
        }
      }
    ]
  });
}
