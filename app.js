/* =========================================================
   app.js — menu, navegação e peças gerais da interface
   (avisos rápidos e janelas de confirmação).
   É o ÚLTIMO script carregado: todas as telas já estão registradas.
   ========================================================= */


/* ---------- Itens do menu ---------- */
// grupo "comum": aparece em todos os espaços
// grupo "escritorio" / "amoratta": só aparece naquele espaço
// grupo "sistema": Configurações (fica no rodapé do menu)
const ITENS_DO_MENU = [
  { id: 'hoje',             rotulo: 'Hoje',                icone: 'sol',        grupo: 'comum' },
  { id: 'tarefas',          rotulo: 'Tarefas',             icone: 'quadro',     grupo: 'comum' },
  { id: 'diario',           rotulo: 'Diário',              icone: 'livro',      grupo: 'comum' },
  { id: 'planejamento',     rotulo: 'Planejamento',        icone: 'calendario', grupo: 'comum' },
  { id: 'financeiro',       rotulo: 'Financeiro',          icone: 'grafico',    grupo: 'comum' },
  { id: 'metas',            rotulo: 'Metas',               icone: 'alvo',       grupo: 'comum' },

  { id: 'processos',        rotulo: 'Processos',           icone: 'balanca',    grupo: 'escritorio' },
  { id: 'prazos',           rotulo: 'Prazos',              icone: 'relogio',    grupo: 'escritorio' },
  { id: 'agenda',           rotulo: 'Agenda',              icone: 'agenda',     grupo: 'escritorio' },
  { id: 'clientes',         rotulo: 'Clientes',            icone: 'pessoas',    grupo: 'escritorio' },
  { id: 'honorarios',       rotulo: 'Honorários',          icone: 'moeda',      grupo: 'escritorio' },

  { id: 'encomendas',       rotulo: 'Encomendas',          icone: 'bolo',       grupo: 'amoratta' },
  { id: 'producao',         rotulo: 'Produção',            icone: 'tigela',     grupo: 'amoratta' },
  { id: 'cardapio',         rotulo: 'Cardápio',            icone: 'cardapio',   grupo: 'amoratta' },
  { id: 'insumos',          rotulo: 'Insumos',             icone: 'caixa',      grupo: 'amoratta' },
  { id: 'clientes-doceria', rotulo: 'Clientes da doceria', icone: 'coracao',    grupo: 'amoratta' },

  { id: 'configuracoes',    rotulo: 'Configurações',       icone: 'ajustes',    grupo: 'sistema' }
];

// Atalhos da barra inferior no celular (o último botão é sempre "Mais")
const ATALHOS_DO_CELULAR = {
  geral:      ['hoje', 'tarefas', 'planejamento', 'diario'],
  escritorio: ['hoje', 'prazos', 'tarefas', 'processos'],
  amoratta:   ['hoje', 'encomendas', 'producao', 'tarefas']
};

const TELA_INICIAL = 'hoje';

function buscarItemDoMenu(id) {
  return ITENS_DO_MENU.find(function (item) { return item.id === id; }) || null;
}

// Itens que aparecem no espaço escolhido
function itensDoMenu(espaco) {
  return ITENS_DO_MENU.filter(function (item) {
    return item.grupo === 'comum' || item.grupo === 'sistema' || item.grupo === espaco;
  });
}

function espacoSelecionado() {
  return dados.configuracoes.espacoAtual || 'geral';
}

// Endereço da página: "index.html#/prazos" → "prazos"
function idDaTelaNoEndereco() {
  return location.hash.replace(/^#\/?/, '') || TELA_INICIAL;
}

function irPara(idDaTela) {
  location.hash = '#/' + idDaTela;
}


/* ---------- Desenho do menu lateral ---------- */
function htmlDoItemDoMenu(item, idAtual) {
  const ativo = item.id === idAtual;
  return '<a href="#/' + item.id + '" class="item-menu' + (ativo ? ' ativo' : '') + '"' +
    (ativo ? ' aria-current="page"' : '') + '>' + icone(item.icone) + '<span>' + item.rotulo + '</span></a>';
}

function montarMenuLateral() {
  const espaco = espacoSelecionado();
  const idAtual = idDaTelaNoEndereco();

  const comuns = ITENS_DO_MENU.filter(function (item) { return item.grupo === 'comum'; });
  const doEspaco = ITENS_DO_MENU.filter(function (item) { return item.grupo === espaco; });

  let html = '<p class="menu-grupo">Geral</p>' + comuns.map(function (item) { return htmlDoItemDoMenu(item, idAtual); }).join('');
  if (doEspaco.length > 0) {
    html += '<p class="menu-grupo">' + NOMES_DOS_ESPACOS[espaco] + '</p>' +
      doEspaco.map(function (item) { return htmlDoItemDoMenu(item, idAtual); }).join('');
  }
  document.getElementById('menu-navegacao').innerHTML = html;

  // Rodapé: Configurações + quem está usando
  const nome = dados.configuracoes.nome;
  document.getElementById('menu-rodape').innerHTML =
    htmlDoItemDoMenu(buscarItemDoMenu('configuracoes'), idAtual) +
    '<div class="usuaria">' +
      '<span class="usuaria-avatar">' + escaparHtml(iniciais(nome) || 'WG') + '</span>' +
      '<span>' + (nome ? '<span class="usuaria-nome">' + escaparHtml(nome) + '</span>' : 'Defina seu nome em Configurações') + '</span>' +
    '</div>';
}


/* ---------- Barra inferior e painel "Mais" (celular) ---------- */
function montarBarraInferior() {
  const espaco = espacoSelecionado();
  const idAtual = idDaTelaNoEndereco();
  const atalhos = ATALHOS_DO_CELULAR[espaco];
  const telaAtualEstaNosAtalhos = atalhos.indexOf(idAtual) !== -1;

  let html = atalhos.map(function (id) {
    const item = buscarItemDoMenu(id);
    const ativo = id === idAtual;
    return '<a href="#/' + id + '"' + (ativo ? ' class="ativo" aria-current="page"' : '') + '>' +
      icone(item.icone) + '<span>' + item.rotulo + '</span></a>';
  }).join('');

  html += '<button type="button" id="botao-mais"' + (telaAtualEstaNosAtalhos ? '' : ' class="ativo"') + '>' +
    icone('grade') + '<span>Mais</span></button>';

  const barra = document.getElementById('barra-inferior');
  barra.innerHTML = html;
  document.getElementById('botao-mais').addEventListener('click', abrirPainelMais);
}

function abrirPainelMais() {
  const espaco = espacoSelecionado();
  const idAtual = idDaTelaNoEndereco();

  function blocoDeItens(titulo, itens) {
    if (itens.length === 0) return '';
    return '<p class="folha-grupo">' + titulo + '</p><div class="folha-grade">' +
      itens.map(function (item) {
        return '<a href="#/' + item.id + '" class="folha-item' + (item.id === idAtual ? ' ativo' : '') + '">' +
          icone(item.icone) + '<span>' + item.rotulo + '</span></a>';
      }).join('') + '</div>';
  }

  const comuns = ITENS_DO_MENU.filter(function (item) { return item.grupo === 'comum'; });
  const doEspaco = ITENS_DO_MENU.filter(function (item) { return item.grupo === espaco; });

  document.getElementById('folha-conteudo').innerHTML =
    blocoDeItens(espaco === 'geral' ? 'Telas' : NOMES_DOS_ESPACOS[espaco], doEspaco) +
    blocoDeItens('Geral', comuns) +
    blocoDeItens('Sistema', [buscarItemDoMenu('configuracoes')]);

  document.getElementById('folha-mais').hidden = false;
}

function fecharPainelMais() {
  document.getElementById('folha-mais').hidden = true;
}


/* ---------- Seletor de espaço ---------- */
function atualizarSeletorDeEspaco() {
  const espaco = espacoSelecionado();
  document.querySelectorAll('#seletor-espaco button').forEach(function (botao) {
    const ativo = botao.dataset.espaco === espaco;
    botao.classList.toggle('ativo', ativo);
    botao.setAttribute('aria-selected', ativo ? 'true' : 'false');
  });
  document.body.dataset.espaco = espaco;
}

function trocarEspaco(novoEspaco) {
  if (novoEspaco === espacoSelecionado()) return;
  alterarConfiguracao('espacoAtual', novoEspaco);
  atualizarSeletorDeEspaco();

  // Se a tela aberta não existe no novo espaço (ex.: Prazos → Amoratta), volta para Hoje
  const idAtual = idDaTelaNoEndereco();
  const existeNoEspaco = itensDoMenu(novoEspaco).some(function (item) { return item.id === idAtual; });
  if (existeNoEspaco) renderizarTelaAtual();
  else irPara(TELA_INICIAL);
}


/* ---------- Tema (claro/escuro) e modo discreto ---------- */
const consultaDoTemaDoSistema = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;

function temaEmUso() {
  const tema = dados.configuracoes.tema;
  if (tema === 'claro' || tema === 'escuro') return tema;
  return consultaDoTemaDoSistema && consultaDoTemaDoSistema.matches ? 'escuro' : 'claro';
}

function aplicarTema() {
  const tema = temaEmUso();
  document.documentElement.dataset.tema = tema;
  const botao = document.getElementById('botao-tema');
  const proximo = tema === 'escuro' ? 'claro' : 'escuro';
  botao.innerHTML = icone(tema === 'escuro' ? 'sol' : 'lua');
  botao.title = 'Mudar para o modo ' + proximo;
  botao.setAttribute('aria-label', botao.title);
  const corDaBarra = document.querySelector('meta[name="theme-color"]');
  if (corDaBarra) corDaBarra.content = tema === 'escuro' ? '#120b15' : '#2a1730';
}

function alternarTema() {
  alterarConfiguracao('tema', temaEmUso() === 'escuro' ? 'claro' : 'escuro');
  aplicarTema();
  if (idDaTelaNoEndereco() === 'configuracoes') renderizarTelaAtual(); // atualiza os botões de tema
}

function aplicarModoDiscreto() {
  const ligado = !!dados.configuracoes.modoDiscreto;
  document.body.classList.toggle('modo-discreto', ligado);
  const botao = document.getElementById('botao-discreto');
  botao.innerHTML = icone(ligado ? 'olhoFechado' : 'olho');
  botao.classList.toggle('ativo', ligado);
  botao.title = ligado ? 'Modo discreto ligado: clique para mostrar nomes e valores' : 'Modo discreto: esconder nomes e valores';
  botao.setAttribute('aria-label', botao.title);
  botao.setAttribute('aria-pressed', ligado ? 'true' : 'false');
}

function alternarModoDiscreto() {
  alterarConfiguracao('modoDiscreto', !dados.configuracoes.modoDiscreto);
  aplicarModoDiscreto();
  mostrarAviso(dados.configuracoes.modoDiscreto ? 'Modo discreto ligado' : 'Modo discreto desligado', 'info');
  if (idDaTelaNoEndereco() === 'configuracoes') renderizarTelaAtual();
}


/* ---------- Desenhar a tela atual ---------- */
// Redesenha a tela atual sem voltar ao topo (use depois de salvar algo)
function atualizarTela() {
  renderizarTelaAtual({ manterRolagem: true });
}

function renderizarTelaAtual(opcoes) {
  const manterRolagem = !!(opcoes && opcoes.manterRolagem === true);
  const rolagemAnterior = window.scrollY;
  let idDaTela = idDaTelaNoEndereco();
  const itemDoMenu = buscarItemDoMenu(idDaTela);

  // Endereço desconhecido → volta para Hoje
  if (!itemDoMenu || !Telas[idDaTela]) {
    history.replaceState(null, '', '#/' + TELA_INICIAL);
    idDaTela = TELA_INICIAL;
  } else if (itemDoMenu.grupo === 'escritorio' || itemDoMenu.grupo === 'amoratta') {
    // Tela de um espaço específico: troca para esse espaço automaticamente
    if (espacoSelecionado() !== itemDoMenu.grupo) {
      alterarConfiguracao('espacoAtual', itemDoMenu.grupo);
      atualizarSeletorDeEspaco();
    }
  }

  const tela = Telas[idDaTela];
  document.getElementById('titulo-da-tela').textContent = tela.titulo;
  document.title = tela.titulo + ' · Work Girl';
  document.getElementById('data-de-hoje').textContent = formatarDataPorExtenso(hojeTexto());

  montarMenuLateral();
  montarBarraInferior();
  fecharPainelMais();

  const conteudo = document.getElementById('conteudo');
  conteudo.innerHTML = '';
  try {
    tela.renderizar(conteudo);
  } catch (erro) {
    console.error('Erro ao desenhar a tela', idDaTela, erro);
    conteudo.innerHTML = '';
    conteudo.appendChild(criarEstadoVazio({
      icone: 'alerta',
      titulo: 'Algo deu errado nesta tela',
      texto: 'Seus dados continuam salvos. Tente recarregar a página. Detalhe técnico: ' + erro.message
    }));
  }
  window.scrollTo(0, manterRolagem ? rolagemAnterior : 0);
}


/* ---------- Avisos rápidos ---------- */
// tipo: "sucesso" | "erro" | "info"
function mostrarAviso(texto, tipo, duracao) {
  const tipoDoAviso = tipo || 'sucesso';
  const nomeDoIcone = { sucesso: 'check', erro: 'alerta', info: 'informacao' }[tipoDoAviso] || 'check';
  const aviso = criarElemento('<div class="aviso aviso-' + tipoDoAviso + '" role="status">' +
    icone(nomeDoIcone) + '<span>' + escaparHtml(texto) + '</span></div>');
  document.getElementById('avisos').appendChild(aviso);

  setTimeout(function () {
    aviso.classList.add('saindo');
    setTimeout(function () { aviso.remove(); }, 300);
  }, duracao || (tipoDoAviso === 'erro' ? 6000 : 2800));
}


/* ---------- Janelas (modais) ---------- */
// Exemplo de uso:
// abrirJanela({
//   titulo: 'Nova tarefa',
//   conteudo: '<p>...</p>',               (texto HTML ou elemento)
//   botoes: [
//     { rotulo: 'Cancelar', estilo: 'secundario' },
//     { rotulo: 'Salvar', estilo: 'primario', aoClicar: function (janela) { ...; return true; } }
//   ]
// });
// Se aoClicar devolver false, a janela continua aberta (útil para validar formulário).
function abrirJanela(opcoes) {
  const camada = criarElemento(
    '<div class="camada-modal">' +
      '<div class="modal" role="dialog" aria-modal="true" aria-label="' + escaparHtml(opcoes.titulo) + '">' +
        '<div class="modal-topo"><h2>' + escaparHtml(opcoes.titulo) + '</h2>' +
          '<button type="button" class="botao-icone" data-fechar aria-label="Fechar">' + icone('fechar') + '</button></div>' +
        '<div class="modal-corpo"></div>' +
        '<div class="modal-rodape"></div>' +
      '</div>' +
    '</div>'
  );
  if (opcoes.largo) camada.classList.add('modal-largo');
  const corpo = camada.querySelector('.modal-corpo');
  const rodape = camada.querySelector('.modal-rodape');
  const elementoQueTinhaFoco = document.activeElement;

  if (typeof opcoes.conteudo === 'string') corpo.innerHTML = opcoes.conteudo;
  else if (opcoes.conteudo) corpo.appendChild(opcoes.conteudo);

  const janela = { elemento: camada.querySelector('.modal'), corpo: corpo, fechar: fechar };

  function fechar() {
    document.removeEventListener('keydown', aoApertarTecla);
    camada.remove();
    if (opcoes.aoFechar) opcoes.aoFechar();
    if (elementoQueTinhaFoco && elementoQueTinhaFoco.focus) elementoQueTinhaFoco.focus();
  }

  function aoApertarTecla(evento) {
    if (evento.key === 'Escape') fechar();
  }

  (opcoes.botoes || []).forEach(function (definicao) {
    const botao = document.createElement('button');
    botao.type = 'button';
    botao.className = 'botao botao-' + (definicao.estilo || 'secundario');
    botao.textContent = definicao.rotulo;
    botao.addEventListener('click', function () {
      const resultado = definicao.aoClicar ? definicao.aoClicar(janela) : true;
      if (resultado !== false) fechar();
    });
    rodape.appendChild(botao);
  });

  camada.querySelector('[data-fechar]').addEventListener('click', fechar);
  camada.addEventListener('mousedown', function (evento) {
    if (evento.target === camada) fechar(); // clicou fora da janela
  });
  document.addEventListener('keydown', aoApertarTecla);

  document.body.appendChild(camada);
  const primeiroCampo = corpo.querySelector('input, select, textarea');
  (primeiroCampo || rodape.lastElementChild || camada.querySelector('[data-fechar]')).focus();
  return janela;
}

// Pergunta "tem certeza?" e devolve uma promessa com true/false
// Ex.: confirmar('Excluir esta tarefa?', { perigo: true, rotuloConfirmar: 'Excluir' }).then(function (sim) { ... })
function confirmar(mensagem, opcoes) {
  const ajustes = opcoes || {};
  return new Promise(function (resolver) {
    let respondeu = false;
    abrirJanela({
      titulo: ajustes.titulo || 'Tem certeza?',
      conteudo: '<p>' + escaparHtml(mensagem) + '</p>',
      botoes: [
        { rotulo: ajustes.rotuloCancelar || 'Cancelar', estilo: 'secundario' },
        {
          rotulo: ajustes.rotuloConfirmar || 'Confirmar',
          estilo: ajustes.perigo ? 'perigo' : 'primario',
          aoClicar: function () { respondeu = true; resolver(true); }
        }
      ],
      aoFechar: function () { if (!respondeu) resolver(false); }
    });
  });
}


/* ---------- Início ---------- */
function iniciarApp() {
  atualizarSeletorDeEspaco();
  aplicarTema();
  aplicarModoDiscreto();

  document.querySelectorAll('#seletor-espaco button').forEach(function (botao) {
    botao.addEventListener('click', function () { trocarEspaco(botao.dataset.espaco); });
  });
  document.getElementById('botao-tema').addEventListener('click', alternarTema);
  document.getElementById('botao-discreto').addEventListener('click', alternarModoDiscreto);
  document.querySelector('[data-fechar-folha]').addEventListener('click', fecharPainelMais);
  document.addEventListener('keydown', function (evento) {
    if (evento.key === 'Escape') fecharPainelMais();
  });

  // Se o tema for "automático", acompanha a mudança do sistema
  if (consultaDoTemaDoSistema && consultaDoTemaDoSistema.addEventListener) {
    consultaDoTemaDoSistema.addEventListener('change', function () {
      if (dados.configuracoes.tema === 'automatico') aplicarTema();
    });
  }

  window.addEventListener('hashchange', renderizarTelaAtual);

  // Se a página ficou aberta de um dia para o outro, atualiza a data ao voltar
  let diaDesenhado = hojeTexto();
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && hojeTexto() !== diaDesenhado) {
      diaDesenhado = hojeTexto();
      renderizarTelaAtual();
    }
  });

  if (!location.hash) history.replaceState(null, '', '#/' + TELA_INICIAL);
  renderizarTelaAtual();

  if (problemaAoCarregar) mostrarAviso(problemaAoCarregar, 'erro', 12000);
}

iniciarApp();
