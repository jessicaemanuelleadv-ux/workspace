/* =========================================================
   metas.js — tela "Metas"
   Metas do ano escolhido, por categoria. Cada meta tem prazo e
   marcos: o progresso é a porcentagem de marcos feitos.
   (calcularProgressoDaMeta() fica em hoje.js e é usada aqui também.)
   ========================================================= */

// espaco: null = você escolhe se a meta é do Escritório ou da Amoratta
const CATEGORIAS_DE_META = {
  'escritorio':  { rotulo: 'Escritório',        icone: 'balanca',  espaco: 'escritorio' },
  'carreira':    { rotulo: 'Carreira jurídica', icone: 'livro',    espaco: 'escritorio', dica: 'Cursos, OAB, publicações, eventos' },
  'amoratta':    { rotulo: 'Amoratta',          icone: 'bolo',     espaco: 'amoratta' },
  'financeiro':  { rotulo: 'Financeiro',        icone: 'moeda',    espaco: null },
  'aprendizado': { rotulo: 'Aprendizado',       icone: 'estrela',  espaco: null },
  'networking':  { rotulo: 'Networking',        icone: 'pessoas',  espaco: null },
  'bem-estar':   { rotulo: 'Bem-estar',         icone: 'coracao',  espaco: null }
};

// Ano mostrado. Em novembro e dezembro, já começa pelo ano seguinte (planejamento do ano novo).
const estadoDasMetas = {
  ano: Number(hojeTexto().slice(0, 4)) + (Number(hojeTexto().slice(5, 7)) >= 11 ? 1 : 0)
};

function metasDoAno(ano, espaco) {
  return filtrarPorEspaco(dados.metas, espaco).filter(function (meta) { return Number(meta.ano) === Number(ano); });
}

function progressoGeral(metas) {
  if (metas.length === 0) return 0;
  return Math.round(metas.reduce(function (soma, meta) { return soma + calcularProgressoDaMeta(meta); }, 0) / metas.length);
}

registrarTela('metas', {
  titulo: 'Metas',
  renderizar: function (container) {
    const espaco = espacoSelecionado();
    const ano = estadoDasMetas.ano;
    const metas = metasDoAno(ano, espaco);

    const barra = criarElemento(
      '<section class="cartao barra-mes">' +
        '<div class="navegacao-mes">' +
          '<button type="button" class="botao-icone" data-mudar-ano="-1" aria-label="Ano anterior">' + icone('setaEsquerda') + '</button>' +
          '<div class="navegacao-mes-titulo"><h2>Metas de ' + ano + '</h2>' +
            '<p>' + plural(metas.length, 'meta', 'metas') + (espaco !== 'geral' ? ' · ' + NOMES_DOS_ESPACOS[espaco] : '') + '</p></div>' +
          '<button type="button" class="botao-icone" data-mudar-ano="1" aria-label="Próximo ano">' + icone('setaDireita') + '</button>' +
        '</div>' +
        '<div class="barra-mes-botoes">' +
          '<button type="button" class="botao botao-primario" data-acao="nova-meta">' + icone('mais') + 'Nova meta</button>' +
        '</div>' +
      '</section>'
    );
    barra.addEventListener('click', function (evento) {
      const mudar = evento.target.closest('[data-mudar-ano]');
      if (mudar) { estadoDasMetas.ano += Number(mudar.dataset.mudarAno); renderizarTelaAtual(); }
      if (evento.target.closest('[data-acao="nova-meta"]')) abrirFormularioDeMeta();
    });
    container.appendChild(barra);

    if (metas.length === 0) {
      const cartao = criarElemento('<section class="cartao"></section>');
      cartao.appendChild(criarEstadoVazio({
        icone: 'alvo',
        titulo: 'Nenhuma meta para ' + ano,
        texto: 'Escolha poucas metas e quebre cada uma em marcos pequenos: o progresso aparece aqui, na tela Hoje e no Planejamento.',
        rotuloBotao: 'Criar a primeira meta',
        aoClicar: function () { abrirFormularioDeMeta(); }
      }));
      // Metas do ano anterior que ficaram pela metade podem vir junto
      const pendentes = metasDoAno(ano - 1, espaco).filter(function (meta) { return calcularProgressoDaMeta(meta) < 100; });
      if (pendentes.length) {
        const trazer = criarElemento('<p class="texto-centralizado"><button type="button" class="botao botao-fantasma">' + icone('setaDireita') +
          'Trazer ' + plural(pendentes.length, 'meta não concluída', 'metas não concluídas') + ' de ' + (ano - 1) + '</button></p>');
        trazer.querySelector('button').addEventListener('click', function () { trazerMetasPendentes(pendentes, ano); });
        cartao.appendChild(trazer);
      }
      container.appendChild(cartao);
      return;
    }

    container.appendChild(criarResumoDasMetas(metas, ano));

    // Um cartão por categoria, na ordem fixa
    const grade = criarElemento('<div class="grade grade-2 grade-metas"></div>');
    Object.keys(CATEGORIAS_DE_META).forEach(function (chave) {
      const daCategoria = metas.filter(function (meta) { return meta.categoria === chave; });
      if (daCategoria.length === 0) return;
      const categoria = CATEGORIAS_DE_META[chave];
      const cartao = criarElemento(
        '<section class="cartao categoria-de-meta">' +
          '<div class="cartao-cabecalho"><h2 class="cartao-titulo titulo-com-icone">' + icone(categoria.icone) + categoria.rotulo + '</h2>' +
          '<span class="texto-suave texto-pequeno">' + progressoGeral(daCategoria) + '%</span></div>' +
          '<div class="lista-de-metas">' + daCategoria.sort(function (a, b) { return String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')); })
            .map(function (meta) { return htmlDaMeta(meta, espaco); }).join('') + '</div>' +
        '</section>'
      );
      ligarAcoesDasMetas(cartao);
      grade.appendChild(cartao);
    });
    container.appendChild(grade);
  }
});

function criarResumoDasMetas(metas, ano) {
  const geral = progressoGeral(metas);
  let marcosFeitos = 0;
  let marcosTotal = 0;
  metas.forEach(function (meta) {
    (meta.marcos || []).forEach(function (marco) { marcosTotal++; if (marco.feito) marcosFeitos++; });
  });
  const concluidas = metas.filter(function (meta) { return calcularProgressoDaMeta(meta) === 100; }).length;
  return criarElemento(
    '<section class="cartao resumo-metas">' +
      '<div class="resumo-metas-numero"><span class="estatistica-rotulo">' + icone('alvo') + 'Progresso geral de ' + ano + '</span>' +
        '<span class="estatistica-valor">' + geral + '%</span></div>' +
      '<div class="resumo-metas-barra"><div class="barra-progresso barra-grossa"><span style="width:' + geral + '%"></span></div>' +
        '<p class="texto-suave texto-pequeno">' + plural(concluidas, 'meta concluída', 'metas concluídas') + ' de ' + metas.length +
        ' · ' + marcosFeitos + ' de ' + plural(marcosTotal, 'marco feito', 'marcos feitos') + '</p></div>' +
    '</section>'
  );
}

function htmlDaMeta(meta, espaco) {
  const progresso = calcularProgressoDaMeta(meta);
  const marcos = meta.marcos || [];
  let seloDoPrazo = '';
  if (meta.prazo) {
    const atrasada = progresso < 100 && meta.prazo < hojeTexto();
    seloDoPrazo = '<span class="etiqueta etiqueta-' + (atrasada ? 'vermelho' : 'neutra') + '">' + icone('relogio') + 'até ' + formatarData(meta.prazo) + '</span>';
  }
  return '<article class="meta' + (progresso === 100 ? ' meta-concluida' : '') + '" data-id="' + meta.id + '">' +
    '<div class="meta-topo">' +
      '<div class="meta-titulo-area">' +
        '<div class="cartao-tarefa-etiquetas">' + (espaco === 'geral' ? etiquetaDoEspaco(meta.espaco) : '') + seloDoPrazo +
          (progresso === 100 ? '<span class="etiqueta etiqueta-salvia">' + icone('check') + 'Concluída</span>' : '') + '</div>' +
        '<h3 class="linha-item-titulo">' + escaparHtml(meta.titulo) + '</h3>' +
      '</div>' +
      '<span class="meta-porcentagem">' + progresso + '%</span>' +
      '<div class="acoes-pequenas">' +
        '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar meta">' + icone('editar') + '</button>' +
        '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir meta">' + icone('lixeira') + '</button>' +
      '</div>' +
    '</div>' +
    '<div class="barra-progresso"><span style="width:' + progresso + '%"></span></div>' +
    (marcos.length === 0 ? '<p class="texto-suave texto-pequeno">Adicione marcos (os passos da meta) para acompanhar o progresso.</p>' :
      '<ul class="marcos">' + marcos.map(function (marco, posicao) {
        return '<li><label><input type="checkbox" class="marcador" data-marco="' + posicao + '"' + (marco.feito ? ' checked' : '') + '>' +
          '<span' + (marco.feito ? ' class="riscado"' : '') + '>' + escaparHtml(marco.texto) + '</span></label>' +
          (marco.feito && marco.feitoEm ? '<small class="texto-suave">' + formatarData(marco.feitoEm).slice(0, 5) + '</small>' : '') + '</li>';
      }).join('') + '</ul>') +
    '<form class="novo-marco" data-novo-marco><input type="text" name="texto" maxlength="140" placeholder="Novo marco…" aria-label="Novo marco">' +
      '<button type="submit" class="botao-mini" title="Adicionar marco" aria-label="Adicionar marco">' + icone('mais') + '</button></form>' +
  '</article>';
}

function ligarAcoesDasMetas(elemento) {
  elemento.addEventListener('change', function (evento) {
    const caixa = evento.target.closest('[data-marco]');
    if (!caixa) return;
    const meta = buscarItem('metas', caixa.closest('[data-id]').dataset.id);
    const marcos = (meta.marcos || []).map(function (m) { return Object.assign({}, m); });
    const marco = marcos[Number(caixa.dataset.marco)];
    marco.feito = caixa.checked;
    marco.feitoEm = caixa.checked ? hojeTexto() : null;
    atualizarItem('metas', meta.id, { marcos: marcos });
    if (calcularProgressoDaMeta(meta) === 100) mostrarAviso('Meta concluída: "' + meta.titulo + '". Que orgulho!');
    atualizarTela();
  });
  elemento.addEventListener('submit', function (evento) {
    if (!evento.target.matches('[data-novo-marco]')) return;
    evento.preventDefault();
    const texto = evento.target.elements.texto.value.trim();
    if (!texto) return;
    const meta = buscarItem('metas', evento.target.closest('[data-id]').dataset.id);
    atualizarItem('metas', meta.id, { marcos: (meta.marcos || []).concat([{ texto: texto, feito: false, feitoEm: null }]) });
    atualizarTela();
    // Devolve o cursor para o campo de novo marco da mesma meta
    const campo = document.querySelector('.meta[data-id="' + meta.id + '"] [data-novo-marco] input');
    if (campo) campo.focus();
  });
  elemento.addEventListener('click', function (evento) {
    const botao = evento.target.closest('[data-acao]');
    if (!botao) return;
    const meta = buscarItem('metas', botao.closest('[data-id]').dataset.id);
    if (botao.dataset.acao === 'editar') abrirFormularioDeMeta(meta);
    if (botao.dataset.acao === 'excluir') {
      confirmar('A meta "' + meta.titulo + '" e os marcos dela serão excluídos. Isso não pode ser desfeito.', {
        titulo: 'Excluir meta?', rotuloConfirmar: 'Excluir', perigo: true
      }).then(function (sim) {
        if (!sim) return;
        removerItem('metas', meta.id);
        mostrarAviso('Meta excluída');
        atualizarTela();
      });
    }
  });
}

// Copia as metas não concluídas para o novo ano (só os marcos que faltam)
function trazerMetasPendentes(pendentes, ano) {
  pendentes.forEach(function (meta) {
    adicionarItem('metas', {
      ano: ano, espaco: meta.espaco, categoria: meta.categoria, titulo: meta.titulo, prazo: null,
      marcos: (meta.marcos || []).filter(function (m) { return !m.feito; }).map(function (m) { return { texto: m.texto, feito: false, feitoEm: null }; })
    });
  });
  mostrarAviso(plural(pendentes.length, 'meta trazida', 'metas trazidas') + ' para ' + ano + '. Defina os novos prazos.');
  atualizarTela();
}

function abrirFormularioDeMeta(metaExistente) {
  const espacoDaTela = espacoSelecionado();
  const categoriaInicial = espacoDaTela === 'amoratta' ? 'amoratta' : 'escritorio';
  const meta = Object.assign({ ano: estadoDasMetas.ano, categoria: categoriaInicial, espaco: espacoDaTela !== 'geral' ? espacoDaTela : 'escritorio' }, metaExistente || {});
  const editando = !!metaExistente;
  const marcos = (meta.marcos || []).map(function (m) { return Object.assign({}, m); });
  if (!editando) marcos.push({ texto: '', feito: false, feitoEm: null });

  const opcoesDeCategoria = Object.keys(CATEGORIAS_DE_META).map(function (k) {
    return { valor: k, rotulo: CATEGORIAS_DE_META[k].rotulo + (CATEGORIAS_DE_META[k].dica ? ' (' + CATEGORIAS_DE_META[k].dica + ')' : '') };
  });

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Meta</span>' +
        '<input type="text" name="titulo" required maxlength="140" placeholder="Ex.: Fazer uma pós em Direito de Família" value="' + escaparHtml(meta.titulo) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Categoria</span><select name="categoria">' + opcoesDeSelect(opcoesDeCategoria, meta.categoria) + '</select></label>' +
      '<label class="campo" data-campo-espaco><span class="campo-rotulo">Espaço</span><select name="espaco">' + opcoesDeSelect(OPCOES_DE_ESPACO, meta.espaco) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Ano</span><input type="number" name="ano" min="2000" max="2100" value="' + escaparHtml(meta.ano) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Prazo</span><input type="date" name="prazo" value="' + (meta.prazo || '') + '"></label>' +
      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Marcos (os passos até a meta)</span>' +
        '<div class="marcos-formulario" data-marcos></div>' +
        '<div><button type="button" class="botao botao-fantasma botao-pequeno" data-adicionar-marco>' + icone('mais') + 'Adicionar marco</button></div>' +
      '</div>' +
    '</form>'
  );
  const campos = formulario.elements;
  const areaDosMarcos = formulario.querySelector('[data-marcos]');

  function mostrarCampoDeEspaco() {
    const fixo = CATEGORIAS_DE_META[campos.categoria.value].espaco;
    formulario.querySelector('[data-campo-espaco]').hidden = !!fixo;
    if (fixo) campos.espaco.value = fixo;
  }
  function desenharMarcos() {
    areaDosMarcos.innerHTML = marcos.map(function (marco, posicao) {
      return '<div class="marco-editavel" data-posicao="' + posicao + '">' +
        '<input type="checkbox" class="marcador" data-feito' + (marco.feito ? ' checked' : '') + ' aria-label="Feito">' +
        '<input type="text" data-texto maxlength="140" placeholder="Ex.: Escolher o curso" value="' + escaparHtml(marco.texto) + '" aria-label="Marco ' + (posicao + 1) + '">' +
        '<button type="button" class="botao-mini perigo" data-remover-marco="' + posicao + '" aria-label="Remover marco">' + icone('fechar') + '</button></div>';
    }).join('');
  }
  formulario.addEventListener('input', function (evento) {
    const linha = evento.target.closest('[data-posicao]');
    if (linha && evento.target.matches('[data-texto]')) marcos[Number(linha.dataset.posicao)].texto = evento.target.value;
  });
  formulario.addEventListener('change', function (evento) {
    if (evento.target === campos.categoria) mostrarCampoDeEspaco();
    const linha = evento.target.closest('[data-posicao]');
    if (linha && evento.target.matches('[data-feito]')) {
      const marco = marcos[Number(linha.dataset.posicao)];
      marco.feito = evento.target.checked;
      marco.feitoEm = evento.target.checked ? (marco.feitoEm || hojeTexto()) : null;
    }
  });
  formulario.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-adicionar-marco]')) {
      marcos.push({ texto: '', feito: false, feitoEm: null });
      desenharMarcos();
      areaDosMarcos.querySelector('.marco-editavel:last-child [data-texto]').focus();
    }
    const remover = evento.target.closest('[data-remover-marco]');
    if (remover) { marcos.splice(Number(remover.dataset.removerMarco), 1); desenharMarcos(); }
  });
  // Enter num marco cria o próximo
  formulario.addEventListener('keydown', function (evento) {
    if (evento.key === 'Enter' && evento.target.matches('[data-texto]')) {
      evento.preventDefault();
      marcos.push({ texto: '', feito: false, feitoEm: null });
      desenharMarcos();
      areaDosMarcos.querySelector('.marco-editavel:last-child [data-texto]').focus();
    }
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  mostrarCampoDeEspaco();
  desenharMarcos();

  abrirJanela({
    titulo: editando ? 'Editar meta' : 'Nova meta',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Criar meta', estilo: 'primario',
        aoClicar: function () {
          const valores = lerFormulario(formulario);
          if (!valores.titulo) { mostrarAviso('Escreva a meta.', 'erro'); campos.titulo.focus(); return false; }
          const ano = parseInt(valores.ano, 10);
          if (!(ano >= 2000 && ano <= 2100)) { mostrarAviso('Confira o ano.', 'erro'); return false; }
          const dadosDaMeta = {
            ano: ano,
            espaco: CATEGORIAS_DE_META[valores.categoria].espaco || valores.espaco,
            categoria: valores.categoria,
            titulo: valores.titulo,
            prazo: valores.prazo || null,
            marcos: marcos.filter(function (m) { return m.texto.trim(); }).map(function (m) { return { texto: m.texto.trim(), feito: !!m.feito, feitoEm: m.feito ? m.feitoEm : null }; })
          };
          if (editando) atualizarItem('metas', metaExistente.id, dadosDaMeta);
          else adicionarItem('metas', dadosDaMeta);
          estadoDasMetas.ano = ano;
          mostrarAviso(editando ? 'Meta salva' : 'Meta criada. Bora!');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}
