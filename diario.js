/* =========================================================
   diario.js — tela "Diário de trabalho"
   Registros por dia, com provas (prints, documentos, fotos,
   mensagens e links), conquistas e relatório do mês em Markdown.
   Os arquivos ficam no IndexedDB; o registro guarda só o anexoId.
   ========================================================= */

const TAMANHO_MAXIMO_DE_ANEXO = 25 * 1024 * 1024; // 25 MB

const ROTULOS_DAS_PROVAS = {
  print: { rotulo: 'Print', icone: 'grade' },
  foto: { rotulo: 'Foto', icone: 'grade' },
  documento: { rotulo: 'Documento', icone: 'anexo' },
  mensagem: { rotulo: 'Mensagem', icone: 'livro' },
  link: { rotulo: 'Link', icone: 'anexo' }
};

// Mês que está sendo visto (começa no mês atual)
const estadoDoDiario = {
  ano: Number(hojeTexto().slice(0, 4)),
  mes: Number(hojeTexto().slice(5, 7)),
  soConquistas: false
};

// Endereços temporários das miniaturas (liberados ao redesenhar, para não gastar memória)
let enderecosDasMiniaturas = [];

registrarTela('diario', {
  titulo: 'Diário',
  renderizar: renderizarDiario
});

function chaveDoMesDoDiario() {
  return estadoDoDiario.ano + '-' + doisDigitos(estadoDoDiario.mes);
}

function mudarMesDoDiario(quantidade) {
  let mes = estadoDoDiario.mes + quantidade;
  let ano = estadoDoDiario.ano;
  if (mes < 1) { mes = 12; ano--; }
  if (mes > 12) { mes = 1; ano++; }
  estadoDoDiario.mes = mes;
  estadoDoDiario.ano = ano;
  atualizarTela();
}

function registrosDoMes(espaco, chaveDoMes) {
  return filtrarPorEspaco(dados.diario, espaco).filter(function (registro) {
    return registro.data && registro.data.slice(0, 7) === chaveDoMes;
  });
}


/* ---------- Tela ---------- */
function renderizarDiario(container) {
  liberarMiniaturas();
  const espaco = espacoSelecionado();
  const doMes = registrosDoMes(espaco, chaveDoMesDoDiario());
  const quantidadeDeConquistas = doMes.filter(function (r) { return r.conquista; }).length;
  const visiveis = (estadoDoDiario.soConquistas ? doMes.filter(function (r) { return r.conquista; }) : doMes)
    .slice()
    .sort(function (a, b) { return b.data.localeCompare(a.data) || String(b.criadoEm).localeCompare(String(a.criadoEm)); });

  // Barra do mês
  const barra = criarElemento(
    '<section class="cartao barra-mes">' +
      '<div class="navegacao-mes">' +
        '<button type="button" class="botao-icone" data-mudar-mes="-1" aria-label="Mês anterior">' + icone('setaEsquerda') + '</button>' +
        '<div class="navegacao-mes-titulo">' +
          '<h2>' + nomeDoMesComAno(estadoDoDiario.ano, estadoDoDiario.mes) + '</h2>' +
          '<p>' + plural(doMes.length, 'registro', 'registros') + ' · ' + plural(quantidadeDeConquistas, 'conquista', 'conquistas') + '</p>' +
        '</div>' +
        '<button type="button" class="botao-icone" data-mudar-mes="1" aria-label="Próximo mês">' + icone('setaDireita') + '</button>' +
      '</div>' +
      '<label class="interruptor interruptor-compacto">' +
        '<input type="checkbox" id="so-conquistas"' + (estadoDoDiario.soConquistas ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Só conquistas</span>' +
      '</label>' +
      '<div class="barra-mes-botoes">' +
        '<button type="button" class="botao botao-secundario" id="botao-exportar-relatorio">' + icone('baixar') + 'Relatório do mês</button>' +
        '<button type="button" class="botao botao-primario" id="botao-novo-registro">' + icone('mais') + 'Novo registro</button>' +
      '</div>' +
    '</section>'
  );
  barra.querySelectorAll('[data-mudar-mes]').forEach(function (botao) {
    botao.addEventListener('click', function () { mudarMesDoDiario(Number(botao.dataset.mudarMes)); });
  });
  barra.querySelector('#so-conquistas').addEventListener('change', function (evento) {
    estadoDoDiario.soConquistas = evento.target.checked;
    atualizarTela();
  });
  barra.querySelector('#botao-exportar-relatorio').addEventListener('click', exportarRelatorioDoMes);
  barra.querySelector('#botao-novo-registro').addEventListener('click', function () { abrirFormularioDeRegistro(); });
  container.appendChild(barra);

  // Nada para mostrar
  if (visiveis.length === 0) {
    const cartao = criarElemento('<section class="cartao"></section>');
    cartao.appendChild(criarEstadoVazio({
      icone: estadoDoDiario.soConquistas ? 'estrela' : 'livro',
      titulo: estadoDoDiario.soConquistas ? 'Nenhuma conquista neste mês' : 'Nenhum registro neste mês',
      texto: 'Anote o que você fez, com prints e mensagens. Na hora de negociar honorários, pedir indicação ou montar o portfólio da Amoratta, suas vitórias estarão todas aqui.',
      rotuloBotao: 'Novo registro',
      aoClicar: function () { abrirFormularioDeRegistro(); }
    }));
    container.appendChild(cartao);
    return;
  }

  // Agrupa por dia
  const porDia = {};
  visiveis.forEach(function (registro) {
    (porDia[registro.data] = porDia[registro.data] || []).push(registro);
  });

  // Os cliques são tratados num só lugar (a lista), que é recriada a cada desenho
  const listaDoDiario = criarElemento('<div class="lista-do-diario"></div>');
  Object.keys(porDia).sort().reverse().forEach(function (data) {
    const titulo = (data === hojeTexto() ? 'Hoje · ' : '') + formatarDataPorExtenso(data, false);
    listaDoDiario.appendChild(criarElemento(
      '<section class="cartao dia-do-diario">' +
        '<h3 class="dia-titulo">' + titulo + '</h3>' +
        porDia[data].map(function (registro) { return htmlDoRegistro(registro, espaco); }).join('') +
      '</section>'
    ));
  });
  listaDoDiario.addEventListener('click', cliqueNoDiario);
  container.appendChild(listaDoDiario);
  carregarMiniaturas(listaDoDiario);
}

function htmlDoRegistro(registro, espaco) {
  const ligacao = descreverLigacao(registro.ligadoA);
  return '<article class="registro' + (registro.conquista ? ' registro-conquista' : '') + '" data-id="' + registro.id + '">' +
    '<div class="registro-topo">' +
      (espaco === 'geral' ? etiquetaDoEspaco(registro.espaco) : '') +
      (registro.conquista ? '<span class="etiqueta etiqueta-ambar">' + icone('estrela') + 'Conquista</span>' : '') +
      (ligacao ? '<span class="vinculo">' + icone(ligacao.icone) + '<span class="sensivel">' + escaparHtml(ligacao.nome) + '</span></span>' : '') +
      '<div class="acoes-pequenas">' +
        '<button type="button" class="botao-mini" data-acao="editar-registro" title="Editar" aria-label="Editar registro">' + icone('editar') + '</button>' +
        '<button type="button" class="botao-mini perigo" data-acao="excluir-registro" title="Excluir" aria-label="Excluir registro">' + icone('lixeira') + '</button>' +
      '</div>' +
    '</div>' +
    '<p class="registro-texto">' + escaparHtml(registro.texto) + '</p>' +
    htmlDasProvas(registro.provas) +
  '</article>';
}

function htmlDasProvas(provas) {
  if (!provas || provas.length === 0) return '';
  const itens = provas.map(function (prova) {
    if (prova.tipo === 'mensagem') {
      return '<blockquote class="prova-mensagem">' + escaparHtml(prova.texto) + '</blockquote>';
    }
    if (prova.tipo === 'link') {
      if (!ehLinkSeguro(prova.url)) return '';
      return '<a class="prova-link" href="' + escaparHtml(prova.url) + '" target="_blank" rel="noopener noreferrer">' +
        icone('anexo') + '<span>' + escaparHtml(prova.url.replace(/^https?:\/\//i, '')) + '</span></a>';
    }
    if (prova.tipo === 'foto' || prova.tipo === 'print') {
      return '<button type="button" class="prova-imagem" data-abrir-imagem="' + prova.anexoId + '" title="' + escaparHtml(prova.nome) + '">' +
        '<img alt="' + escaparHtml(prova.nome) + '" data-miniatura="' + prova.anexoId + '"></button>';
    }
    return '<button type="button" class="prova-arquivo" data-baixar-anexo="' + prova.anexoId + '" title="Baixar ' + escaparHtml(prova.nome) + '">' +
      icone('baixar') + '<span>' + escaparHtml(prova.nome) + '</span>' +
      (prova.tamanho ? '<small>' + formatarTamanho(prova.tamanho) + '</small>' : '') + '</button>';
  }).join('');
  return '<div class="provas">' + itens + '</div>';
}

function cliqueNoDiario(evento) {
  const botaoImagem = evento.target.closest('[data-abrir-imagem]');
  if (botaoImagem) { abrirImagem(botaoImagem.dataset.abrirImagem); return; }

  const botaoArquivo = evento.target.closest('[data-baixar-anexo]');
  if (botaoArquivo) { baixarAnexo(botaoArquivo.dataset.baixarAnexo); return; }

  const botaoAcao = evento.target.closest('[data-acao]');
  if (!botaoAcao) return;
  const registro = buscarItem('diario', botaoAcao.closest('[data-id]').dataset.id);
  if (!registro) return;
  if (botaoAcao.dataset.acao === 'editar-registro') abrirFormularioDeRegistro(registro);
  if (botaoAcao.dataset.acao === 'excluir-registro') excluirRegistro(registro);
}


/* ---------- Anexos: miniaturas, ampliar e baixar ---------- */
function liberarMiniaturas() {
  enderecosDasMiniaturas.forEach(function (endereco) { URL.revokeObjectURL(endereco); });
  enderecosDasMiniaturas = [];
}

function carregarMiniaturas(container) {
  container.querySelectorAll('img[data-miniatura]').forEach(function (imagem) {
    lerAnexo(imagem.dataset.miniatura).then(function (anexo) {
      if (!anexo) {
        imagem.closest('button').classList.add('prova-faltando');
        imagem.closest('button').title = 'Arquivo não encontrado neste navegador';
        return;
      }
      const endereco = URL.createObjectURL(anexo.conteudo);
      enderecosDasMiniaturas.push(endereco);
      imagem.src = endereco;
    }).catch(function () { /* IndexedDB indisponível: fica sem miniatura */ });
  });
}

function abrirImagem(anexoId) {
  lerAnexo(anexoId).then(function (anexo) {
    if (!anexo) { mostrarAviso('Este arquivo não foi encontrado neste navegador.', 'erro'); return; }
    const endereco = URL.createObjectURL(anexo.conteudo);
    abrirJanela({
      titulo: anexo.nome,
      largo: true,
      conteudo: '<img class="imagem-ampliada sensivel-imagem" src="' + endereco + '" alt="' + escaparHtml(anexo.nome) + '">',
      botoes: [
        { rotulo: 'Baixar', estilo: 'secundario', aoClicar: function () { baixarArquivo(anexo.nome, anexo.conteudo); return false; } },
        { rotulo: 'Fechar', estilo: 'primario' }
      ],
      aoFechar: function () { URL.revokeObjectURL(endereco); }
    });
  });
}

function baixarAnexo(anexoId) {
  lerAnexo(anexoId).then(function (anexo) {
    if (!anexo) { mostrarAviso('Este arquivo não foi encontrado neste navegador.', 'erro'); return; }
    baixarArquivo(anexo.nome, anexo.conteudo);
  });
}


/* ---------- Excluir ---------- */
function excluirRegistro(registro) {
  const anexos = (registro.provas || []).filter(function (p) { return p.anexoId; });
  const aviso = anexos.length
    ? 'Este registro e ' + plural(anexos.length, 'arquivo anexado', 'arquivos anexados') + ' serão excluídos. Isso não pode ser desfeito.'
    : 'Este registro será excluído. Isso não pode ser desfeito.';
  confirmar(aviso, { titulo: 'Excluir registro?', rotuloConfirmar: 'Excluir', perigo: true }).then(function (confirmou) {
    if (!confirmou) return;
    removerItem('diario', registro.id);
    anexos.forEach(function (prova) { apagarAnexo(prova.anexoId).catch(function () {}); });
    mostrarAviso('Registro excluído');
    atualizarTela();
  });
}


/* ---------- Formulário (novo registro / editar) ---------- */
// valoresIniciais (opcional): { texto, espaco, conquista } — usado pelo registro rápido da tela Hoje
function abrirFormularioDeRegistro(registroExistente, valoresIniciais) {
  const registro = registroExistente || {};
  const iniciais = valoresIniciais || {};
  const editando = !!registroExistente;
  const espacoDaTela = espacoSelecionado();
  const espacoInicial = registro.espaco || iniciais.espaco || (espacoDaTela !== 'geral' ? espacoDaTela : 'escritorio');
  const conquistaInicial = editando ? registro.conquista : !!iniciais.conquista;

  // Lista de provas sendo editada. "existente" = já salva antes.
  let provas = (registro.provas || []).map(function (prova) {
    return Object.assign({ chave: gerarId('prova'), existente: true }, prova);
  });
  const anexosParaApagar = [];

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Data</span>' +
        '<input type="date" name="data" required value="' + (registro.data || hojeTexto()) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Espaço</span>' +
        '<select name="espaco">' + opcoesDeSelect(OPCOES_DE_ESPACO, espacoInicial) + '</select></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">O que você fez?</span>' +
        '<textarea name="texto" rows="4" required placeholder="Ex.: Fiz a audiência de conciliação e o cliente aceitou o acordo.">' +
        escaparHtml(registro.texto || iniciais.texto || '') + '</textarea></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Ligar a</span><select name="ligadoA"></select></label>' +
      '<label class="interruptor interruptor-compacto ocupa-tudo">' +
        '<input type="checkbox" name="conquista"' + (conquistaInicial ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Marcar como conquista</span></label>' +
      '<div class="ocupa-tudo">' +
        '<p class="campo-rotulo">Provas</p>' +
        '<div class="acoes acoes-compactas">' +
          '<label class="botao botao-secundario">' + icone('anexo') + 'Arquivo ou foto' +
            '<input type="file" multiple hidden data-entrada-de-arquivos></label>' +
          '<button type="button" class="botao botao-secundario" data-adicionar="mensagem">' + icone('livro') + 'Mensagem</button>' +
          '<button type="button" class="botao botao-secundario" data-adicionar="link">' + icone('anexo') + 'Link</button>' +
        '</div>' +
        '<p class="dica-colar">Dica: copie um print e aperte <strong>Ctrl+V</strong> com esta janela aberta para colar.</p>' +
        '<ul class="lista-provas-formulario"></ul>' +
      '</div>' +
    '</form>'
  );
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  // "Ligar a": tarefas do espaço, processos (Escritório) ou encomendas (Amoratta)
  const campoLigacao = formulario.elements.ligadoA;
  let ligacaoEscolhida = registro.ligadoA ? registro.ligadoA.tipo + ':' + registro.ligadoA.id : '';
  campoLigacao.addEventListener('change', function () { ligacaoEscolhida = campoLigacao.value; });

  function desenharOpcoesDeLigacao() {
    const espaco = formulario.elements.espaco.value;
    function grupo(rotulo, tipo, itens, nomeDoItem) {
      if (itens.length === 0) return '';
      return '<optgroup label="' + rotulo + '">' + opcoesDeSelect(itens.map(function (item) {
        return { valor: tipo + ':' + item.id, rotulo: nomeDoItem(item) };
      }), ligacaoEscolhida) + '</optgroup>';
    }
    const tarefas = dados.tarefas.filter(function (t) { return t.espaco === espaco; })
      .sort(function (a, b) { return String(b.alteradoEm).localeCompare(String(a.alteradoEm)); });
    let html = '<option value="">Nada</option>' + grupo('Tarefas', 'tarefa', tarefas, function (t) { return t.titulo; });
    if (espaco === 'escritorio') html += grupo('Processos', 'processo', dados.processos, function (p) { return nomeDoProcesso(p.id); });
    if (espaco === 'amoratta') html += grupo('Encomendas', 'encomenda', dados.encomendas, function (e) { return nomeDaEncomenda(e.id); });
    campoLigacao.innerHTML = html;
    if (campoLigacao.value !== ligacaoEscolhida) ligacaoEscolhida = campoLigacao.value; // não existe no novo espaço
  }
  formulario.elements.espaco.addEventListener('change', desenharOpcoesDeLigacao);
  desenharOpcoesDeLigacao();

  // Lista de provas
  const listaDeProvas = formulario.querySelector('.lista-provas-formulario');
  function desenharProvasDoFormulario() {
    listaDeProvas.innerHTML = '';
    provas.forEach(function (prova) {
      const info = ROTULOS_DAS_PROVAS[prova.tipo] || ROTULOS_DAS_PROVAS.documento;
      let corpo;
      if (prova.tipo === 'mensagem') {
        corpo = '<textarea rows="2" data-campo="texto" placeholder="Cole aqui a mensagem (ex.: elogio de cliente)">' + escaparHtml(prova.texto) + '</textarea>';
      } else if (prova.tipo === 'link') {
        corpo = '<input type="url" data-campo="url" placeholder="https://…" value="' + escaparHtml(prova.url) + '">';
      } else {
        corpo = '<p class="prova-pendente-nome">' + escaparHtml(prova.nome) + '</p>' +
          '<p class="prova-pendente-detalhe">' + info.rotulo + (prova.tamanho ? ' · ' + formatarTamanho(prova.tamanho) : '') + '</p>';
      }
      const item = criarElemento(
        '<li class="prova-pendente">' + icone(info.icone) + '<div>' + corpo + '</div>' +
        '<button type="button" class="botao-mini perigo" aria-label="Remover prova" title="Remover">' + icone('fechar') + '</button></li>'
      );
      const campo = item.querySelector('[data-campo]');
      if (campo) campo.addEventListener('input', function () { prova[campo.dataset.campo] = campo.value; });
      item.querySelector('button').addEventListener('click', function () {
        provas = provas.filter(function (outra) { return outra !== prova; });
        if (prova.existente && prova.anexoId) anexosParaApagar.push(prova.anexoId);
        desenharProvasDoFormulario();
      });
      listaDeProvas.appendChild(item);
    });
  }

  function adicionarArquivos(arquivos, tipoForcado) {
    Array.prototype.forEach.call(arquivos, function (arquivo) {
      if (arquivo.size > TAMANHO_MAXIMO_DE_ANEXO) {
        mostrarAviso('"' + arquivo.name + '" é grande demais (máximo 25 MB).', 'erro');
        return;
      }
      const ehImagem = (arquivo.type || '').indexOf('image/') === 0;
      provas.push({
        chave: gerarId('prova'),
        tipo: tipoForcado || (ehImagem ? 'foto' : 'documento'),
        nome: arquivo.name || 'arquivo',
        tamanho: arquivo.size,
        arquivo: arquivo
      });
    });
    desenharProvasDoFormulario();
  }

  const entradaDeArquivos = formulario.querySelector('[data-entrada-de-arquivos]');
  entradaDeArquivos.addEventListener('change', function () {
    adicionarArquivos(entradaDeArquivos.files);
    entradaDeArquivos.value = '';
  });
  formulario.querySelectorAll('[data-adicionar]').forEach(function (botao) {
    botao.addEventListener('click', function () {
      provas.push({ chave: gerarId('prova'), tipo: botao.dataset.adicionar, texto: '', url: '' });
      desenharProvasDoFormulario();
      const campos = listaDeProvas.querySelectorAll('[data-campo]');
      if (campos.length) campos[campos.length - 1].focus();
    });
  });
  desenharProvasDoFormulario();

  const janela = abrirJanela({
    titulo: editando ? 'Editar registro' : 'Novo registro no diário',
    largo: true,
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Registrar',
        estilo: 'primario',
        aoClicar: function (janelaAberta) {
          if (!formulario.reportValidity()) return false;
          const linkInvalido = provas.some(function (p) { return p.tipo === 'link' && p.url && !ehLinkSeguro(p.url); });
          if (linkInvalido) { mostrarAviso('Os links precisam começar com http:// ou https://', 'erro'); return false; }

          const botaoSalvar = janelaAberta.elemento.querySelector('.botao-primario');
          botaoSalvar.disabled = true;
          botaoSalvar.textContent = 'Salvando…';
          salvarRegistroDoDiario(lerFormulario(formulario), provas, anexosParaApagar, registroExistente)
            .then(function () {
              janelaAberta.fechar();
              mostrarAviso(editando ? 'Registro salvo' : 'Registrado no diário');
              atualizarTela();
            })
            .catch(function (erro) {
              console.error(erro);
              botaoSalvar.disabled = false;
              botaoSalvar.textContent = editando ? 'Salvar' : 'Registrar';
              mostrarAviso('Não foi possível salvar os anexos. Tente de novo.', 'erro');
            });
          return false; // a janela fecha sozinha quando terminar de salvar
        }
      }
    ]
  });

  // Colar print com Ctrl+V em qualquer lugar da janela
  janela.elemento.addEventListener('paste', function (evento) {
    const itens = evento.clipboardData ? Array.prototype.slice.call(evento.clipboardData.items) : [];
    const imagens = itens
      .filter(function (item) { return item.kind === 'file' && item.type.indexOf('image/') === 0; })
      .map(function (item) { return item.getAsFile(); })
      .filter(Boolean);
    if (imagens.length === 0) return; // é texto: deixa colar normalmente
    evento.preventDefault();
    const agora = new Date();
    const horario = doisDigitos(agora.getHours()) + 'h' + doisDigitos(agora.getMinutes());
    imagens.forEach(function (imagem, posicao) {
      const extensao = (imagem.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
      const nome = 'print-' + formatarData(hojeTexto()).replace(/\//g, '-') + '-' + horario + (posicao ? '-' + (posicao + 1) : '') + '.' + extensao;
      adicionarArquivos([new File([imagem], nome, { type: imagem.type })], 'print');
    });
    mostrarAviso(imagens.length === 1 ? 'Print colado' : plural(imagens.length, 'print colado', 'prints colados'));
  });
}

// Salva os arquivos novos no IndexedDB e depois o registro no localStorage
async function salvarRegistroDoDiario(valores, provas, anexosParaApagar, registroExistente) {
  const provasFinais = [];
  for (const prova of provas) {
    if (prova.tipo === 'mensagem') {
      if (prova.texto && prova.texto.trim()) provasFinais.push({ tipo: 'mensagem', texto: prova.texto.trim() });
    } else if (prova.tipo === 'link') {
      if (prova.url && prova.url.trim()) provasFinais.push({ tipo: 'link', url: prova.url.trim() });
    } else if (prova.existente) {
      provasFinais.push({ tipo: prova.tipo, anexoId: prova.anexoId, nome: prova.nome, tamanho: prova.tamanho });
    } else {
      const informacoes = await salvarAnexo(prova.arquivo, prova.nome);
      provasFinais.push({ tipo: prova.tipo, anexoId: informacoes.id, nome: informacoes.nome, tamanho: informacoes.tamanho });
    }
  }

  const campos = {
    data: valores.data,
    espaco: valores.espaco,
    texto: valores.texto,
    conquista: !!valores.conquista,
    ligadoA: lerLigacao(valores.ligadoA),
    provas: provasFinais
  };

  if (registroExistente) atualizarItem('diario', registroExistente.id, campos);
  else adicionarItem('diario', campos);

  // Só apaga os anexos removidos depois que o registro foi salvo
  anexosParaApagar.forEach(function (anexoId) { apagarAnexo(anexoId).catch(function () {}); });
}


/* ---------- Relatório do mês em Markdown ---------- */
function exportarRelatorioDoMes() {
  const espaco = espacoSelecionado();
  const chaveDoMes = chaveDoMesDoDiario();
  const espacos = espaco === 'geral' ? ['escritorio', 'amoratta'] : [espaco];
  const nomeDoArquivo = 'relatorio-workgirl-' + chaveDoMes + (espaco !== 'geral' ? '-' + espaco : '') + '.md';
  baixarArquivo(nomeDoArquivo, gerarRelatorioEmMarkdown(chaveDoMes, espacos), 'text/markdown;charset=utf-8');
  mostrarAviso('Relatório baixado: ' + nomeDoArquivo);
}

function gerarRelatorioEmMarkdown(chaveDoMes, espacos) {
  const ano = Number(chaveDoMes.slice(0, 4));
  const mes = Number(chaveDoMes.slice(5, 7));
  const doMes = function (data) { return !!data && data.slice(0, 7) === chaveDoMes; };
  const diaMes = function (data) { return formatarData(data).slice(0, 5); };
  const umaLinha = function (texto) { return String(texto || '').replace(/\s+/g, ' ').trim(); };

  const linhas = [
    '# Relatório de ' + NOMES_DOS_MESES[mes - 1] + ' de ' + ano,
    '',
    '_Gerado pelo Work Girl em ' + formatarData(hojeTexto()) + '._',
    ''
  ];

  function secao(titulo, itens, rodape) {
    linhas.push('### ' + titulo + ' (' + itens.length + ')', '');
    if (itens.length === 0) linhas.push('_Nada neste mês._');
    itens.forEach(function (item) { linhas.push('- ' + item); });
    if (rodape) linhas.push('', rodape);
    linhas.push('');
  }

  espacos.forEach(function (espaco) {
    const registros = dados.diario
      .filter(function (r) { return r.espaco === espaco && doMes(r.data); })
      .sort(function (a, b) { return a.data.localeCompare(b.data); });
    const tarefas = dados.tarefas
      .filter(function (t) { return t.espaco === espaco && t.status === 'concluida' && doMes(t.concluidaEm); })
      .sort(function (a, b) { return a.concluidaEm.localeCompare(b.concluidaEm); });

    linhas.push('## ' + NOMES_DOS_ESPACOS[espaco], '');

    secao('Conquistas', registros.filter(function (r) { return r.conquista; }).map(function (r) {
      return diaMes(r.data) + ' — ' + umaLinha(r.texto);
    }));

    secao('Tarefas concluídas', tarefas.map(function (t) { return diaMes(t.concluidaEm) + ' — ' + t.titulo; }));

    if (espaco === 'escritorio') {
      const movimentados = dados.processos.filter(function (p) {
        return (p.anotacoes || []).some(function (a) { return doMes(a.data); });
      });
      secao('Processos movimentados', movimentados.map(function (p) {
        const anotacoes = p.anotacoes.filter(function (a) { return doMes(a.data); }).sort(function (a, b) { return a.data.localeCompare(b.data); });
        const ultima = anotacoes[anotacoes.length - 1];
        return nomeDoProcesso(p.id) + ' — ' + plural(anotacoes.length, 'anotação', 'anotações') + '; última (' + diaMes(ultima.data) + '): ' + umaLinha(ultima.texto);
      }));
    } else {
      const entregues = dados.encomendas
        .filter(function (e) { return e.status === 'entregue' && doMes(e.dataEntrega); })
        .sort(function (a, b) { return a.dataEntrega.localeCompare(b.dataEntrega); });
      const total = entregues.reduce(function (soma, e) { return soma + (Number(e.valorTotal) || 0); }, 0);
      secao('Encomendas entregues', entregues.map(function (e) {
        return diaMes(e.dataEntrega) + ' — ' + (e.clienteNome || 'Cliente') + ' — ' + formatarDinheiro(e.valorTotal);
      }), entregues.length ? '**Total entregue no mês:** ' + formatarDinheiro(total) : null);
    }

    linhas.push('### Diário', '');
    if (registros.length === 0) linhas.push('_Nenhum registro neste mês._', '');
    let dataAnterior = null;
    registros.forEach(function (registro) {
      if (registro.data !== dataAnterior) {
        linhas.push('#### ' + formatarDataPorExtenso(registro.data, false), '');
        dataAnterior = registro.data;
      }
      const ligacao = descreverLigacao(registro.ligadoA);
      const texto = String(registro.texto || '').split('\n').join('\n  ');
      linhas.push('- ' + (registro.conquista ? '**[Conquista]** ' : '') + texto + (ligacao ? ' _(' + ligacao.nome + ')_' : ''));
      (registro.provas || []).forEach(function (prova) {
        if (prova.tipo === 'mensagem') linhas.push('  > ' + umaLinha(prova.texto));
        else if (prova.tipo === 'link') linhas.push('  - Link: ' + prova.url);
        else linhas.push('  - ' + (ROTULOS_DAS_PROVAS[prova.tipo] || ROTULOS_DAS_PROVAS.documento).rotulo + ': ' + prova.nome);
      });
    });
    linhas.push('');
  });

  return linhas.join('\n');
}
