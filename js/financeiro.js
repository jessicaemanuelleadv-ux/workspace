/* =========================================================
   financeiro.js — tela "Financeiro" (por espaço e total geral)

   DE ONDE VÊM OS NÚMEROS
   - Escritório: parcelas de honorários marcadas como recebidas (pelo mês
     em que foram recebidas). Você escolhe contar todos os honorários ou
     só a sua parte nos casos que indicou. Orçamentos não contam.
   - Amoratta: encomendas entregues (pelo dia da entrega) + vendas avulsas.
   - Despesas: lançadas aqui. As compras de insumos feitas pelo botão
     "Comprei" (tela Insumos) entram sozinhas como despesa "Insumos".
   - Lucro = receitas − despesas.
   O gráfico é desenhado em SVG, sem biblioteca (função criarGraficoDeLinhas).
   ========================================================= */

const CATEGORIAS_DE_DESPESA = {
  escritorio: ['Anuidade da OAB', 'Sistemas e assinaturas', 'Deslocamento', 'Custas adiantadas', 'Cursos e eventos', 'Material de escritório', 'Outros'],
  amoratta: ['Insumos', 'Embalagens', 'Gás e energia', 'Equipamentos', 'Taxas e aplicativos', 'Marketing', 'Outros']
};
const NOMES_CURTOS_DOS_MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

const estadoDoFinanceiro = {
  ano: Number(hojeTexto().slice(0, 4)),
  mes: Number(hojeTexto().slice(5, 7))
};


/* ---------- Contas ---------- */
function mesesZerados() {
  return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
}

// "todos" = todos os honorários recebidos; "indicados" = só a sua parte nos casos indicados
function baseDoEscritorio() {
  return dados.configuracoes.financeiroEscritorioBase === 'indicados' ? 'indicados' : 'todos';
}

function receitasDoEscritorioPorMes(ano) {
  const meses = mesesZerados();
  const base = baseDoEscritorio();
  dados.honorarios.forEach(function (honorario) {
    if (honorario.situacao === 'orcamento') return;
    (honorario.parcelas || []).forEach(function (parcela) {
      if (parcela.status !== 'recebido' || !parcela.recebidoEm || parcela.recebidoEm.slice(0, 4) !== String(ano)) return;
      const valor = base === 'indicados' ? minhaParteDaParcela(honorario, parcela) : (Number(parcela.valor) || 0);
      meses[Number(parcela.recebidoEm.slice(5, 7)) - 1] += valor;
    });
  });
  return meses;
}

function receitasDaAmorattaPorMes(ano) {
  const meses = mesesZerados();
  dados.encomendas.forEach(function (encomenda) {
    if (encomenda.status !== 'entregue' || String(encomenda.dataEntrega).slice(0, 4) !== String(ano)) return;
    meses[Number(encomenda.dataEntrega.slice(5, 7)) - 1] += Number(encomenda.valorTotal) || 0;
  });
  dados.vendasAvulsas.forEach(function (venda) {
    if (String(venda.data).slice(0, 4) !== String(ano)) return;
    meses[Number(venda.data.slice(5, 7)) - 1] += Number(venda.valor) || 0;
  });
  return meses;
}

function despesasPorMes(espaco, ano) {
  const meses = mesesZerados();
  filtrarPorEspaco(dados.despesas, espaco).forEach(function (despesa) {
    if (String(despesa.data).slice(0, 4) !== String(ano)) return;
    meses[Number(despesa.data.slice(5, 7)) - 1] += Number(despesa.valor) || 0;
  });
  return meses;
}

function receitasPorMes(espaco, ano) {
  if (espaco === 'escritorio') return receitasDoEscritorioPorMes(ano);
  if (espaco === 'amoratta') return receitasDaAmorattaPorMes(ano);
  const escritorio = receitasDoEscritorioPorMes(ano);
  const amoratta = receitasDaAmorattaPorMes(ano);
  return escritorio.map(function (valor, i) { return valor + amoratta[i]; });
}

function somar(lista) {
  return lista.reduce(function (soma, valor) { return soma + (Number(valor) || 0); }, 0);
}

// Tudo o que a tela precisa de um espaço, para o ano e o mês escolhidos
function resumoFinanceiro(espaco, ano, mes) {
  const receitas = receitasPorMes(espaco, ano);
  const despesas = despesasPorMes(espaco, ano);
  const receitaAnterior = mes > 1 ? receitas[mes - 2] : receitasPorMes(espaco, ano - 1)[11];
  const receitaMes = receitas[mes - 1];
  return {
    receitas: receitas, despesas: despesas,
    receitaMes: receitaMes, receitaAnterior: receitaAnterior,
    variacao: receitaAnterior > 0 ? ((receitaMes - receitaAnterior) / receitaAnterior) * 100 : null,
    receitaAno: somar(receitas), despesaMes: despesas[mes - 1], despesaAno: somar(despesas),
    lucroMes: receitaMes - despesas[mes - 1], lucroAno: somar(receitas) - somar(despesas)
  };
}

function metaDeFaturamento(espaco, ano) {
  const doAno = (dados.metasDeFaturamento || {})[ano] || {};
  if (espaco === 'geral') return (Number(doAno.escritorio) || 0) + (Number(doAno.amoratta) || 0);
  return Number(doAno[espaco]) || 0;
}

// "R$ 1,2 mil" (para os eixos do gráfico)
function formatarDinheiroCurto(valor) {
  const numero = Number(valor) || 0;
  if (Math.abs(numero) >= 1000) return 'R$ ' + formatarNumero(numero / 1000, numero % 1000 === 0 ? 0 : 1) + ' mil';
  return 'R$ ' + formatarNumero(numero);
}

// Meses ainda por vir (no ano atual) ficam vazios no gráfico, em vez de aparecer como zero
function cortarMesesFuturos(valores, ano) {
  const hoje = hojeTexto();
  const anoAtual = Number(hoje.slice(0, 4));
  if (ano < anoAtual) return valores.slice();
  if (ano > anoAtual) return valores.map(function () { return null; });
  const mesAtual = Number(hoje.slice(5, 7));
  return valores.map(function (valor, i) { return i < mesAtual ? valor : null; });
}


/* ---------- Gráfico de linhas em SVG ---------- */
// opcoes = { series: [{ nome, valores: [12 números ou null], cor: 'var(--violeta)', tracejado }], rotulos, rotuloDaTabela }
function criarGraficoDeLinhas(opcoes) {
  const series = opcoes.series;
  const rotulos = opcoes.rotulos || NOMES_CURTOS_DOS_MESES;
  const legenda = series.map(function (serie) {
    return '<span class="legenda-item"><svg width="22" height="10" aria-hidden="true"><line x1="1" y1="5" x2="21" y2="5" style="stroke:' + serie.cor + ';stroke-width:2' +
      (serie.tracejado ? ';stroke-dasharray:4 3' : '') + '"/></svg>' + escaparHtml(serie.nome) + '</span>';
  }).join('');
  const linhasDaTabela = rotulos.map(function (rotulo, i) {
    return '<tr><th scope="row">' + rotulo + '</th>' + series.map(function (serie) {
      return '<td class="sensivel">' + (serie.valores[i] === null ? '—' : formatarDinheiro(serie.valores[i])) + '</td>';
    }).join('') + '</tr>';
  }).join('');

  const figura = criarElemento(
    '<figure class="grafico">' +
      '<figcaption class="grafico-legenda">' + legenda + '</figcaption>' +
      '<div class="grafico-area"><div class="grafico-dica" role="status" hidden></div></div>' +
      '<details class="grafico-tabela"><summary>Ver os números em tabela</summary>' +
        '<div class="tabela-rolavel"><table><thead><tr><th scope="col">' + (opcoes.rotuloDaTabela || 'Mês') + '</th>' +
        series.map(function (serie) { return '<th scope="col">' + escaparHtml(serie.nome) + '</th>'; }).join('') + '</tr></thead>' +
        '<tbody>' + linhasDaTabela + '</tbody></table></div></details>' +
    '</figure>'
  );
  const area = figura.querySelector('.grafico-area');
  const dica = figura.querySelector('.grafico-dica');
  let medidas = null;

  function desenhar() {
    const largura = Math.max(280, Math.round(area.clientWidth || 600));
    const altura = 230;
    const margem = { esquerda: 62, direita: 84, topo: 14, baixo: 28 };
    const larguraUtil = largura - margem.esquerda - margem.direita;
    const alturaUtil = altura - margem.topo - margem.baixo;

    // Escala de 0 até um valor "redondo" acima do maior valor
    let maior = 0;
    series.forEach(function (serie) { serie.valores.forEach(function (v) { if (v !== null && v > maior) maior = v; }); });
    if (maior <= 0) maior = 100;
    const passoBruto = maior / 4;
    const potencia = Math.pow(10, Math.floor(Math.log10(passoBruto)));
    const passo = [1, 2, 2.5, 5, 10].map(function (f) { return f * potencia; }).find(function (p) { return p >= passoBruto; });
    const topo = passo * Math.ceil(maior / passo);

    const n = rotulos.length;
    function x(i) { return margem.esquerda + (n === 1 ? larguraUtil / 2 : (i * larguraUtil) / (n - 1)); }
    function y(v) { return margem.topo + alturaUtil - (v / topo) * alturaUtil; }

    let svg = '<svg class="grafico-svg" width="' + largura + '" height="' + altura + '" viewBox="0 0 ' + largura + ' ' + altura + '" role="img" aria-label="Gráfico mês a mês">';
    // Linhas de grade e valores do eixo
    for (let valor = 0; valor <= topo + 0.001; valor += passo) {
      svg += '<line x1="' + margem.esquerda + '" x2="' + (largura - margem.direita) + '" y1="' + y(valor) + '" y2="' + y(valor) + '" class="grafico-grade"/>' +
        '<text x="' + (margem.esquerda - 8) + '" y="' + (y(valor) + 4) + '" text-anchor="end" class="grafico-texto">' + formatarDinheiroCurto(valor) + '</text>';
    }
    // Nomes dos meses (no celular, um sim, um não)
    const pulo = larguraUtil < 360 ? 2 : 1;
    rotulos.forEach(function (rotulo, i) {
      if (i % pulo !== 0) return;
      svg += '<text x="' + x(i) + '" y="' + (altura - 8) + '" text-anchor="middle" class="grafico-texto">' + rotulo + '</text>';
    });
    // Linha da mira (aparece ao passar o mouse)
    svg += '<line class="grafico-mira" x1="0" x2="0" y1="' + margem.topo + '" y2="' + (margem.topo + alturaUtil) + '" visibility="hidden"/>';

    // As linhas (quebram onde não há dado)
    const finais = [];
    series.forEach(function (serie, indice) {
      let caminho = '';
      let desenhando = false;
      serie.valores.forEach(function (valor, i) {
        if (valor === null) { desenhando = false; return; }
        caminho += (desenhando ? ' L ' : ' M ') + x(i).toFixed(1) + ' ' + y(valor).toFixed(1);
        desenhando = true;
      });
      svg += '<path d="' + caminho + '" fill="none" style="stroke:' + serie.cor + ';stroke-width:2;stroke-linejoin:round;stroke-linecap:round' +
        (serie.tracejado ? ';stroke-dasharray:5 4' : '') + '"/>';
      serie.valores.forEach(function (valor, i) {
        if (valor === null) return;
        svg += '<circle cx="' + x(i) + '" cy="' + y(valor) + '" r="4" class="grafico-ponto" data-serie="' + indice + '" data-indice="' + i + '" style="fill:' + serie.cor + '"/>';
      });
      // Onde fica o nome no fim da linha
      for (let i = serie.valores.length - 1; i >= 0; i--) {
        if (serie.valores[i] !== null) { finais.push({ nome: serie.nome, x: x(i) + 8, y: y(serie.valores[i]) + 4 }); break; }
      }
    });
    // Nomes no fim das linhas, afastados se ficarem um em cima do outro
    finais.sort(function (a, b) { return a.y - b.y; });
    for (let i = 1; i < finais.length; i++) {
      if (finais[i].y - finais[i - 1].y < 14) finais[i].y = finais[i - 1].y + 14;
    }
    finais.forEach(function (final) {
      svg += '<text x="' + final.x + '" y="' + final.y + '" class="grafico-texto grafico-nome">' + escaparHtml(final.nome) + '</text>';
    });

    // Área invisível que recebe o mouse/dedo
    svg += '<rect x="' + margem.esquerda + '" y="' + margem.topo + '" width="' + larguraUtil + '" height="' + alturaUtil + '" fill="transparent" class="grafico-alvo"/></svg>';

    const antigo = area.querySelector('svg');
    if (antigo) antigo.remove();
    area.insertAdjacentHTML('afterbegin', svg);
    medidas = { x: x, larguraUtil: larguraUtil, margem: margem, n: n, largura: largura };
  }

  function mostrarDica(evento) {
    if (!medidas) return;
    const svg = area.querySelector('svg');
    const caixa = svg.getBoundingClientRect();
    const posicaoX = (evento.clientX - caixa.left) * (medidas.largura / caixa.width);
    const indice = Math.max(0, Math.min(medidas.n - 1, Math.round(((posicaoX - medidas.margem.esquerda) / medidas.larguraUtil) * (medidas.n - 1))));
    const temDado = series.some(function (serie) { return serie.valores[indice] !== null; });
    const mira = svg.querySelector('.grafico-mira');
    svg.querySelectorAll('.grafico-ponto.ativo').forEach(function (p) { p.classList.remove('ativo'); });
    if (!temDado) { dica.hidden = true; mira.setAttribute('visibility', 'hidden'); return; }
    mira.setAttribute('x1', medidas.x(indice));
    mira.setAttribute('x2', medidas.x(indice));
    mira.setAttribute('visibility', 'visible');
    svg.querySelectorAll('.grafico-ponto[data-indice="' + indice + '"]').forEach(function (p) { p.classList.add('ativo'); });
    dica.innerHTML = '<strong>' + capitalizar(NOMES_DOS_MESES[indice] || rotulos[indice]) + '</strong>' + series.map(function (serie) {
      return '<span><svg width="16" height="8" aria-hidden="true"><line x1="0" y1="4" x2="16" y2="4" style="stroke:' + serie.cor + ';stroke-width:2' + (serie.tracejado ? ';stroke-dasharray:4 3' : '') + '"/></svg>' +
        escaparHtml(serie.nome) + ' <b class="sensivel">' + (serie.valores[indice] === null ? '—' : formatarDinheiro(serie.valores[indice])) + '</b></span>';
    }).join('');
    dica.hidden = false;
    const xNaTela = (medidas.x(indice) / medidas.largura) * caixa.width;
    const larguraDaDica = dica.offsetWidth;
    dica.style.left = Math.max(0, Math.min(caixa.width - larguraDaDica, xNaTela - larguraDaDica / 2)) + 'px';
  }
  function esconderDica() {
    dica.hidden = true;
    const svg = area.querySelector('svg');
    if (!svg) return;
    svg.querySelector('.grafico-mira').setAttribute('visibility', 'hidden');
    svg.querySelectorAll('.grafico-ponto.ativo').forEach(function (p) { p.classList.remove('ativo'); });
  }
  area.addEventListener('pointermove', mostrarDica);
  area.addEventListener('pointerdown', mostrarDica);
  area.addEventListener('pointerleave', esconderDica);

  // Desenha quando a figura já estiver na tela, e de novo se a largura mudar
  if (window.ResizeObserver) {
    let larguraAnterior = 0;
    new ResizeObserver(function () {
      if (Math.abs(area.clientWidth - larguraAnterior) < 2) return;
      larguraAnterior = area.clientWidth;
      desenhar();
    }).observe(area);
  } else {
    setTimeout(desenhar, 0);
  }
  return figura;
}


/* ---------- A tela ---------- */
registrarTela('financeiro', {
  titulo: 'Financeiro',
  renderizar: function (container) {
    const espaco = espacoSelecionado();
    const estado = estadoDoFinanceiro;

    const barra = criarElemento(
      '<section class="cartao barra-mes">' +
        '<div class="navegacao-mes">' +
          '<button type="button" class="botao-icone" data-mudar-ano="-1" aria-label="Ano anterior">' + icone('setaEsquerda') + '</button>' +
          '<div class="navegacao-mes-titulo"><h2>' + estado.ano + '</h2><p>' + NOMES_DOS_ESPACOS[espaco] + '</p></div>' +
          '<button type="button" class="botao-icone" data-mudar-ano="1" aria-label="Próximo ano">' + icone('setaDireita') + '</button>' +
          '<select class="select-compacto" data-mes aria-label="Mês de referência">' +
            opcoesDeSelect(NOMES_DOS_MESES.map(function (nome, i) { return { valor: i + 1, rotulo: capitalizar(nome) }; }), estado.mes) + '</select>' +
        '</div>' +
        '<div class="barra-mes-botoes">' +
          (espaco !== 'escritorio' ? '<button type="button" class="botao botao-secundario" data-acao="nova-venda">' + icone('mais') + 'Venda avulsa</button>' : '') +
          '<button type="button" class="botao botao-primario" data-acao="nova-despesa">' + icone('mais') + 'Despesa</button>' +
        '</div>' +
      '</section>'
    );
    barra.addEventListener('click', function (evento) {
      const mudar = evento.target.closest('[data-mudar-ano]');
      if (mudar) { estado.ano += Number(mudar.dataset.mudarAno); renderizarTelaAtual(); }
      if (evento.target.closest('[data-acao="nova-despesa"]')) abrirFormularioDeDespesa();
      if (evento.target.closest('[data-acao="nova-venda"]')) abrirFormularioDeVendaAvulsa();
    });
    barra.querySelector('[data-mes]').addEventListener('change', function (evento) { estado.mes = Number(evento.target.value); atualizarTela(); });
    container.appendChild(barra);

    if (espaco === 'geral') container.appendChild(criarSecaoDoTotalGeral());
    if (espaco !== 'amoratta') container.appendChild(criarSecaoDoEspaco('escritorio'));
    if (espaco !== 'escritorio') container.appendChild(criarSecaoDoEspaco('amoratta'));
  }
});

function htmlDaVariacao(resumo) {
  if (resumo.variacao === null) return '<span class="estatistica-detalhe">sem comparação com o mês anterior</span>';
  if (Math.abs(resumo.variacao) < 0.05) return '<span class="estatistica-detalhe">igual a ' + NOMES_CURTOS_DOS_MESES[(estadoDoFinanceiro.mes + 10) % 12] + '</span>';
  const subiu = resumo.variacao >= 0;
  return '<span class="estatistica-detalhe ' + (subiu ? 'texto-salvia' : 'texto-vermelho') + '">' + (subiu ? '▲ +' : '▼ ') +
    formatarPorcentagem(resumo.variacao, Math.abs(resumo.variacao) < 10 ? 1 : 0) + ' sobre ' + NOMES_CURTOS_DOS_MESES[(estadoDoFinanceiro.mes + 10) % 12] + '</span>';
}

function htmlDasEstatisticas(resumo, rotuloDaReceita) {
  const mes = NOMES_DOS_MESES[estadoDoFinanceiro.mes - 1];
  return '<div class="resumo">' +
    '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('moeda') + rotuloDaReceita + ' em ' + mes + '</span>' +
      '<span class="estatistica-valor sensivel">' + formatarDinheiro(resumo.receitaMes) + '</span>' + htmlDaVariacao(resumo) + '</div>' +
    '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('grafico') + rotuloDaReceita + ' no ano</span>' +
      '<span class="estatistica-valor sensivel">' + formatarDinheiro(resumo.receitaAno) + '</span><span class="estatistica-detalhe">' + estadoDoFinanceiro.ano + '</span></div>' +
    '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('caixa') + 'Despesas em ' + mes + '</span>' +
      '<span class="estatistica-valor sensivel">' + formatarDinheiro(resumo.despesaMes) + '</span><span class="estatistica-detalhe sensivel">' + formatarDinheiro(resumo.despesaAno) + ' no ano</span></div>' +
    '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('estrela') + 'Lucro em ' + mes + '</span>' +
      '<span class="estatistica-valor sensivel' + (resumo.lucroMes < 0 ? ' texto-vermelho' : '') + '">' + formatarDinheiro(resumo.lucroMes) + '</span>' +
      '<span class="estatistica-detalhe sensivel">' + formatarDinheiro(resumo.lucroAno) + ' no ano</span></div>' +
  '</div>';
}

function criarSecaoDoTotalGeral() {
  const estado = estadoDoFinanceiro;
  const resumo = resumoFinanceiro('geral', estado.ano, estado.mes);
  const secao = criarElemento(
    '<div class="pilha secao-financeira">' +
      '<h2 class="titulo-secao">' + icone('grafico') + 'Total geral</h2>' +
      htmlDasEstatisticas(resumo, 'Entrou') +
      htmlDaMetaDeFaturamento('geral', resumo) +
      '<section class="cartao"><div class="cartao-cabecalho"><h3 class="cartao-titulo">Quanto entrou em cada espaço, mês a mês</h3></div><div data-lugar-grafico></div></section>' +
    '</div>'
  );
  secao.querySelector('[data-lugar-grafico]').appendChild(criarGraficoDeLinhas({
    series: [
      { nome: 'Escritório', valores: cortarMesesFuturos(receitasPorMes('escritorio', estado.ano), estado.ano), cor: 'var(--violeta)' },
      { nome: 'Amoratta', valores: cortarMesesFuturos(receitasPorMes('amoratta', estado.ano), estado.ano), cor: 'var(--rose)', tracejado: true }
    ]
  }));
  ligarMetaDeFaturamento(secao);
  return secao;
}

function htmlDaMetaDeFaturamento(espaco, resumo) {
  const ano = estadoDoFinanceiro.ano;
  const meta = metaDeFaturamento(espaco, ano);
  const editavel = espaco !== 'geral';
  if (!meta) {
    return editavel
      ? '<section class="cartao meta-faturamento"><p class="texto-suave">' + icone('alvo') + ' Sem meta de faturamento para ' + ano + '.</p>' +
        '<button type="button" class="botao botao-secundario botao-pequeno" data-definir-meta="' + espaco + '">Definir meta</button></section>'
      : '';
  }
  const porcentagem = Math.min(100, Math.round((resumo.receitaAno / meta) * 100));
  const falta = Math.max(0, meta - resumo.receitaAno);
  return '<section class="cartao meta-faturamento">' +
    '<div class="cartao-cabecalho"><h3 class="cartao-titulo titulo-com-icone">' + icone('alvo') + 'Meta de faturamento de ' + ano + '</h3>' +
      (editavel ? '<button type="button" class="botao-mini" data-definir-meta="' + espaco + '" title="Mudar a meta" aria-label="Mudar a meta">' + icone('editar') + '</button>' : '') + '</div>' +
    '<div class="meta-faturamento-numeros"><span><strong class="sensivel">' + formatarDinheiro(resumo.receitaAno) + '</strong> de <span class="sensivel">' + formatarDinheiro(meta) + '</span></span>' +
      '<strong>' + porcentagem + '%</strong></div>' +
    '<div class="barra-progresso barra-grossa"><span style="width:' + porcentagem + '%"></span></div>' +
    '<p class="texto-pequeno ' + (falta ? 'texto-suave' : 'texto-salvia') + '">' + (falta ? 'Faltam <span class="sensivel">' + formatarDinheiro(falta) + '</span>' : 'Meta batida. Parabéns!') + '</p>' +
  '</section>';
}

function ligarMetaDeFaturamento(elemento) {
  elemento.addEventListener('click', function (evento) {
    const botao = evento.target.closest('[data-definir-meta]');
    if (botao) abrirFormularioDeMetaDeFaturamento(botao.dataset.definirMeta);
  });
}

function criarSecaoDoEspaco(espaco) {
  const estado = estadoDoFinanceiro;
  const resumo = resumoFinanceiro(espaco, estado.ano, estado.mes);
  const ehEscritorio = espaco === 'escritorio';
  let extras = '';

  if (ehEscritorio) {
    const totais = totaisDosHonorarios();
    const base = baseDoEscritorio();
    extras =
      '<section class="cartao linha-de-numeros">' +
        '<div class="grupo-opcoes" role="group" aria-label="O que contar como receita">' +
          '<button type="button" class="opcao' + (base === 'todos' ? ' ativa' : '') + '" data-base="todos">Todos os honorários</button>' +
          '<button type="button" class="opcao' + (base === 'indicados' ? ' ativa' : '') + '" data-base="indicados">Só a minha parte (indicações)</button>' +
        '</div>' +
        '<span>A receber <strong class="sensivel">' + formatarDinheiro(totais.aReceber) + '</strong></span>' +
        '<span>Atrasado <strong class="sensivel' + (totais.atrasado ? ' texto-vermelho' : '') + '">' + formatarDinheiro(totais.atrasado) + '</strong></span>' +
        '<span>Repasses a receber <strong class="sensivel">' + formatarDinheiro(totais.repassesPendentes) + '</strong></span>' +
        '<a class="link-discreto" href="#/honorarios">Ver honorários</a>' +
      '</section>';
  }

  const secao = criarElemento(
    '<div class="pilha secao-financeira">' +
      '<h2 class="titulo-secao ' + (ehEscritorio ? '' : 'titulo-amoratta') + '">' + icone(ehEscritorio ? 'balanca' : 'bolo') + NOMES_DOS_ESPACOS[espaco] + '</h2>' +
      htmlDasEstatisticas(resumo, ehEscritorio ? 'Recebido' : 'Vendido') +
      extras +
      htmlDaMetaDeFaturamento(espaco, resumo) +
      '<section class="cartao"><div class="cartao-cabecalho"><h3 class="cartao-titulo">Mês a mês em ' + estado.ano + '</h3></div><div data-lugar-grafico></div></section>' +
      '<section class="cartao" data-lancamentos></section>' +
    '</div>'
  );

  secao.querySelector('[data-lugar-grafico]').appendChild(criarGraficoDeLinhas({
    series: [
      { nome: ehEscritorio ? 'Recebido' : 'Vendido', valores: cortarMesesFuturos(resumo.receitas, estado.ano), cor: ehEscritorio ? 'var(--violeta)' : 'var(--rose)' },
      { nome: 'Despesas', valores: cortarMesesFuturos(resumo.despesas, estado.ano), cor: 'var(--texto-suave)', tracejado: true }
    ]
  }));
  preencherLancamentosDoMes(secao.querySelector('[data-lancamentos]'), espaco);

  secao.addEventListener('click', function (evento) {
    const base = evento.target.closest('[data-base]');
    if (base) {
      alterarConfiguracao('financeiroEscritorioBase', base.dataset.base);
      mostrarAviso(base.dataset.base === 'todos' ? 'Contando todos os honorários recebidos' : 'Contando só a sua parte nos casos indicados', 'info');
      atualizarTela();
    }
  });
  ligarMetaDeFaturamento(secao);
  return secao;
}

// Despesas (e vendas avulsas / entregas, na Amoratta) do mês escolhido
function preencherLancamentosDoMes(cartao, espaco) {
  const chave = estadoDoFinanceiro.ano + '-' + doisDigitos(estadoDoFinanceiro.mes);
  const nomeDoMes = NOMES_DOS_MESES[estadoDoFinanceiro.mes - 1];
  const despesas = dados.despesas.filter(function (d) { return d.espaco === espaco && String(d.data).slice(0, 7) === chave; })
    .sort(function (a, b) { return b.data.localeCompare(a.data); });

  let html = '<div class="cartao-cabecalho"><h3 class="cartao-titulo">Lançamentos de ' + nomeDoMes + '</h3></div>';

  if (espaco === 'amoratta') {
    const entregues = dados.encomendas.filter(function (e) { return e.status === 'entregue' && String(e.dataEntrega).slice(0, 7) === chave; });
    const vendas = dados.vendasAvulsas.filter(function (v) { return String(v.data).slice(0, 7) === chave; }).sort(function (a, b) { return b.data.localeCompare(a.data); });
    html += '<h4 class="subtitulo">Entradas</h4><ul class="lancamentos">' +
      '<li><span class="lancamento-data">' + icone('bolo') + '</span><span>' + plural(entregues.length, 'encomenda entregue', 'encomendas entregues') +
        ' <a class="link-discreto" href="#/encomendas">ver</a></span><strong class="sensivel">' + formatarDinheiro(somar(entregues.map(function (e) { return e.valorTotal; }))) + '</strong><span></span></li>' +
      vendas.map(function (venda) {
        return '<li data-tipo="venda" data-id="' + venda.id + '"><span class="lancamento-data">' + formatarData(venda.data).slice(0, 5) + '</span><span>' + escaparHtml(venda.descricao || 'Venda avulsa') +
          ' <span class="etiqueta etiqueta-neutra">avulsa</span></span><strong class="sensivel">' + formatarDinheiro(venda.valor) + '</strong>' + botoesDoLancamento() + '</li>';
      }).join('') + '</ul>';
  }

  html += '<h4 class="subtitulo">Despesas</h4>' + (despesas.length === 0
    ? '<p class="texto-suave texto-pequeno">Nenhuma despesa em ' + nomeDoMes + '.</p>'
    : '<ul class="lancamentos">' + despesas.map(function (despesa) {
      return '<li data-tipo="despesa" data-id="' + despesa.id + '"><span class="lancamento-data">' + formatarData(despesa.data).slice(0, 5) + '</span>' +
        '<span>' + escaparHtml(despesa.descricao || despesa.categoria) + (despesa.categoria ? ' <span class="etiqueta etiqueta-neutra">' + escaparHtml(despesa.categoria) + '</span>' : '') + '</span>' +
        '<strong class="sensivel">− ' + formatarDinheiro(despesa.valor) + '</strong>' + botoesDoLancamento() + '</li>';
    }).join('') + '</ul>');
  cartao.innerHTML = html;

  cartao.addEventListener('click', function (evento) {
    const botao = evento.target.closest('[data-acao]');
    if (!botao) return;
    const linha = botao.closest('[data-id]');
    const lista = linha.dataset.tipo === 'venda' ? 'vendasAvulsas' : 'despesas';
    const item = buscarItem(lista, linha.dataset.id);
    if (botao.dataset.acao === 'editar') {
      if (lista === 'despesas') abrirFormularioDeDespesa(item); else abrirFormularioDeVendaAvulsa(item);
    }
    if (botao.dataset.acao === 'excluir') {
      confirmar('Excluir "' + (item.descricao || item.categoria || 'lançamento') + '" de ' + formatarDinheiro(item.valor) + '?', { titulo: 'Excluir lançamento?', rotuloConfirmar: 'Excluir', perigo: true })
        .then(function (sim) { if (sim) { removerItem(lista, item.id); mostrarAviso('Lançamento excluído'); atualizarTela(); } });
    }
  });
}

function botoesDoLancamento() {
  return '<span class="acoes-pequenas">' +
    '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar">' + icone('editar') + '</button>' +
    '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir">' + icone('lixeira') + '</button></span>';
}


/* ---------- Formulários ---------- */
// Data sugerida: hoje, se o mês escolhido for o atual; senão, o dia 1 do mês escolhido
function dataSugeridaDoFinanceiro() {
  const chave = estadoDoFinanceiro.ano + '-' + doisDigitos(estadoDoFinanceiro.mes);
  return hojeTexto().slice(0, 7) === chave ? hojeTexto() : chave + '-01';
}

function abrirFormularioDeDespesa(despesaExistente) {
  const espacoDaTela = espacoSelecionado();
  const despesa = Object.assign({ espaco: espacoDaTela !== 'geral' ? espacoDaTela : 'escritorio', data: dataSugeridaDoFinanceiro() }, despesaExistente || {});
  const editando = !!despesaExistente;
  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Espaço</span><select name="espaco">' + opcoesDeSelect(OPCOES_DE_ESPACO, despesa.espaco) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Data</span><input type="date" name="data" required value="' + (despesa.data || '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Categoria</span><input type="text" name="categoria" maxlength="60" list="categorias-despesa" value="' + escaparHtml(despesa.categoria) + '">' +
        '<datalist id="categorias-despesa"></datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Valor (R$)</span><input type="text" name="valor" inputmode="decimal" required placeholder="0,00" value="' + (despesa.valor ? formatarNumero(despesa.valor, 2) : '') + '"></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Descrição</span><input type="text" name="descricao" maxlength="140" placeholder="Ex.: Anuidade 2027 (parcela 1)" value="' + escaparHtml(despesa.descricao) + '"></label>' +
    '</form>'
  );
  const campos = formulario.elements;
  function atualizarCategorias() {
    formulario.querySelector('#categorias-despesa').innerHTML = CATEGORIAS_DE_DESPESA[campos.espaco.value].map(function (c) { return '<option value="' + c + '">'; }).join('');
  }
  campos.espaco.addEventListener('change', atualizarCategorias);
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  atualizarCategorias();

  abrirJanela({
    titulo: editando ? 'Editar despesa' : 'Nova despesa',
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: 'Salvar', estilo: 'primario',
        aoClicar: function () {
          const valores = lerFormulario(formulario);
          const valor = lerDinheiro(valores.valor);
          if (!ehDataValida(valores.data)) { mostrarAviso('Informe a data.', 'erro'); return false; }
          if (!(valor > 0)) { mostrarAviso('Informe o valor.', 'erro'); campos.valor.focus(); return false; }
          const campos2 = { espaco: valores.espaco, data: valores.data, categoria: valores.categoria, descricao: valores.descricao, valor: valor };
          if (editando) atualizarItem('despesas', despesaExistente.id, campos2);
          else adicionarItem('despesas', campos2);
          mostrarAviso('Despesa salva');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}

function abrirFormularioDeVendaAvulsa(vendaExistente) {
  const venda = Object.assign({ data: dataSugeridaDoFinanceiro() }, vendaExistente || {});
  const editando = !!vendaExistente;
  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Data</span><input type="date" name="data" required value="' + (venda.data || '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Valor (R$)</span><input type="text" name="valor" inputmode="decimal" required placeholder="0,00" value="' + (venda.valor ? formatarNumero(venda.valor, 2) : '') + '"></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Descrição</span><input type="text" name="descricao" maxlength="140" placeholder="Ex.: Brigadeiros vendidos na feira" value="' + escaparHtml(venda.descricao) + '"></label>' +
      '<p class="texto-ajuda ocupa-tudo texto-sem-margem">Para vendas que não passaram por uma encomenda (feira, pronta-entrega, vitrine).</p>' +
    '</form>'
  );
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  abrirJanela({
    titulo: editando ? 'Editar venda avulsa' : 'Nova venda avulsa',
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: 'Salvar', estilo: 'primario',
        aoClicar: function () {
          const valores = lerFormulario(formulario);
          const valor = lerDinheiro(valores.valor);
          if (!ehDataValida(valores.data)) { mostrarAviso('Informe a data.', 'erro'); return false; }
          if (!(valor > 0)) { mostrarAviso('Informe o valor.', 'erro'); return false; }
          const campos = { espaco: 'amoratta', data: valores.data, descricao: valores.descricao, valor: valor };
          if (editando) atualizarItem('vendasAvulsas', vendaExistente.id, campos);
          else adicionarItem('vendasAvulsas', campos);
          mostrarAviso('Venda salva');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}

function abrirFormularioDeMetaDeFaturamento(espaco) {
  const ano = estadoDoFinanceiro.ano;
  const atual = metaDeFaturamento(espaco, ano);
  const formulario = criarElemento(
    '<form novalidate><label class="campo"><span class="campo-rotulo">Quanto você quer faturar em ' + ano + ' (' + NOMES_DOS_ESPACOS[espaco] + ')?</span>' +
      '<input type="text" name="valor" inputmode="decimal" placeholder="Ex.: 60.000" value="' + (atual ? formatarNumero(atual, 2) : '') + '"></label>' +
      '<p class="texto-ajuda">Deixe em branco para tirar a meta.' + (espaco === 'escritorio' ? ' A meta é comparada com o que você escolheu contar (todos os honorários ou só a sua parte).' : '') + '</p></form>'
  );
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  abrirJanela({
    titulo: 'Meta de faturamento',
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: 'Salvar', estilo: 'primario',
        aoClicar: function () {
          const valor = lerDinheiro(formulario.elements.valor.value);
          if (!dados.metasDeFaturamento) dados.metasDeFaturamento = {};
          if (!dados.metasDeFaturamento[ano]) dados.metasDeFaturamento[ano] = {};
          dados.metasDeFaturamento[ano][espaco] = valor > 0 ? valor : 0;
          salvarDados();
          mostrarAviso(valor > 0 ? 'Meta de ' + ano + ': ' + formatarDinheiro(valor) : 'Meta removida');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}
