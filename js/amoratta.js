/* =========================================================
   amoratta.js — telas do espaço Amoratta:
   Encomendas, Produção, Cardápio, Insumos e Clientes da doceria.

   Organização do arquivo:
   PARTE 1 — Unidades e contas (conversão, custo, preço, insumos das encomendas)
   PARTE 2 — Insumos e lista de compras
   PARTE 3 — Cardápio (ficha técnica e precificação)
   PARTE 4 — Encomendas
   PARTE 5 — Produção
   PARTE 6 — Clientes da doceria
   ========================================================= */


/* =========================================================
   PARTE 1 — UNIDADES E CONTAS
   ========================================================= */

// Toda quantidade é convertida para uma "unidade base": gramas, mililitros ou unidades.
// Ex.: 1 kg = 1000 g; 1 dúzia = 12 un.
const UNIDADES = {
  g:     { curto: 'g',     longo: 'gramas (g)',      base: 'g',  fator: 1 },
  kg:    { curto: 'kg',    longo: 'quilos (kg)',     base: 'g',  fator: 1000 },
  ml:    { curto: 'ml',    longo: 'mililitros (ml)', base: 'ml', fator: 1 },
  L:     { curto: 'L',     longo: 'litros (L)',      base: 'ml', fator: 1000 },
  un:    { curto: 'un',    longo: 'unidades',        base: 'un', fator: 1 },
  duzia: { curto: 'dúzia', longo: 'dúzias',          base: 'un', fator: 12 }
};
const NOMES_DE_EMBALAGEM = ['lata', 'caixa', 'pacote', 'saco', 'pote', 'garrafa', 'barra', 'bandeja', 'unidade'];
const CATEGORIAS_DO_CARDAPIO = ['Brigadeiros', 'Docinhos', 'Doces finos', 'Bolos', 'Bolos de pote', 'Tortas', 'Sobremesas', 'Kits e presentes'];

function unidadeBaseDe(unidade) {
  return (UNIDADES[unidade] || UNIDADES.g).base;
}

// 2 kg → 2000 (g)
function paraUnidadeBase(quantidade, unidade) {
  const definicao = UNIDADES[unidade];
  return definicao ? (Number(quantidade) || 0) * definicao.fator : 0;
}

// Quanto vem em uma embalagem, na unidade base (ex.: lata de 395 g → 395)
function tamanhoDaEmbalagem(insumo) {
  return paraUnidadeBase(insumo.embalagemQuantidade, insumo.embalagemUnidade);
}

// Preço de 1 g, 1 ml ou 1 unidade do insumo
function precoPorUnidadeBase(insumo) {
  const tamanho = tamanhoDaEmbalagem(insumo);
  return tamanho > 0 ? (Number(insumo.precoEmbalagem) || 0) / tamanho : 0;
}

// Quantas casas decimais mostrar (395 → 0; 12,5 → 1; 1,25 → 2)
function casasParaMostrar(valor) {
  const arredondado = Math.round(valor * 100) / 100;
  if (Number.isInteger(arredondado)) return 0;
  if (Number.isInteger(Math.round(arredondado * 100) / 10)) return 1; // 2,5 em vez de 2,50
  return Math.abs(arredondado) < 10 ? 2 : 1;
}

// 1500 g → "1,5 kg"; 250 ml → "250 ml"; 30 un → "30 un"
function formatarQuantidade(valor, base) {
  const numero = Number(valor) || 0;
  if (base === 'g' && Math.abs(numero) >= 1000) return formatarNumero(numero / 1000, casasParaMostrar(numero / 1000)) + ' kg';
  if (base === 'ml' && Math.abs(numero) >= 1000) return formatarNumero(numero / 1000, casasParaMostrar(numero / 1000)) + ' L';
  return formatarNumero(numero, casasParaMostrar(numero)) + ' ' + (base || 'g');
}

// "lata de 395 g · R$ 7,50"
function descreverEmbalagem(insumo) {
  const quantidade = Number(insumo.embalagemQuantidade) || 0;
  const unidade = UNIDADES[insumo.embalagemUnidade] || UNIDADES.g;
  const nomeDaUnidade = insumo.embalagemUnidade === 'duzia' && quantidade !== 1 ? 'dúzias' : unidade.curto;
  return (insumo.embalagemNome ? insumo.embalagemNome + ' de ' : '') +
    formatarNumero(quantidade, casasParaMostrar(quantidade)) + ' ' + nomeDaUnidade + ' · ' + formatarDinheiro(insumo.precoEmbalagem);
}

// Preço de referência: por kg, por litro ou por unidade
function descreverPrecoDoInsumo(insumo) {
  const preco = precoPorUnidadeBase(insumo);
  if (insumo.unidadeBase === 'g') return formatarDinheiro(preco * 1000) + '/kg';
  if (insumo.unidadeBase === 'ml') return formatarDinheiro(preco * 1000) + '/L';
  return formatarDinheiro(preco) + '/un';
}

// Campo vazio = usar o padrão das Configurações
function percentualOuPadrao(valor, padrao) {
  if (valor === null || valor === undefined || valor === '') return Number(padrao) || 0;
  return Number(valor) || 0;
}

/* Custos e preço de um produto do cardápio.
   - Custo da receita = soma dos ingredientes (quantidade × preço do insumo)
   - Custo por unidade = custo da receita ÷ rendimento
   - Custo direto = custo por unidade + embalagem
   - Custo total = custo direto + custos indiretos (%)
   - Preço sugerido = custo total ÷ (1 − taxa − margem)
     A taxa da maquininha e a margem são porcentagens DO PREÇO DE VENDA:
     com margem de 40%, 40% de cada venda é lucro. */
function calcularCustosDoProduto(produto) {
  const config = dados.configuracoes;
  const linhas = [];
  const problemas = [];
  let custoDaReceita = 0;

  (produto.ingredientes || []).forEach(function (ingrediente) {
    const insumo = buscarItem('insumos', ingrediente.insumoId);
    if (!insumo) { problemas.push('Um ingrediente foi excluído da lista de insumos.'); return; }
    const unidade = UNIDADES[ingrediente.unidade];
    if (!unidade || unidade.base !== insumo.unidadeBase) {
      problemas.push(insumo.nome + ': a unidade da receita não combina com a do insumo.');
      linhas.push({ insumo: insumo, quantidadeBase: 0, custo: 0, problema: true });
      return;
    }
    const quantidadeBase = paraUnidadeBase(ingrediente.quantidade, ingrediente.unidade);
    const custo = quantidadeBase * precoPorUnidadeBase(insumo);
    if (!(Number(insumo.precoEmbalagem) > 0)) problemas.push(insumo.nome + ' está sem preço.');
    custoDaReceita += custo;
    linhas.push({ insumo: insumo, quantidadeBase: quantidadeBase, custo: custo });
  });

  const rendimento = Number(produto.rendimentoQuantidade) || 0;
  if (!rendimento) problemas.push('Informe quanto a receita rende.');
  const custoPorUnidade = rendimento > 0 ? custoDaReceita / rendimento : 0;
  const embalagem = Number(produto.custoEmbalagem) || 0;
  const percentualIndiretos = percentualOuPadrao(produto.custosIndiretosPercentual, config.custosIndiretosPercentual);
  const percentualTaxa = percentualOuPadrao(produto.taxaMaquininhaPercentual, config.taxaMaquininhaPercentual);
  const percentualMargem = percentualOuPadrao(produto.margemPercentual, config.margemPadraoPercentual);

  const custoDireto = custoPorUnidade + embalagem;
  const indiretos = custoDireto * percentualIndiretos / 100;
  const custoTotal = custoDireto + indiretos;
  const divisor = 1 - (percentualTaxa + percentualMargem) / 100;
  if (divisor <= 0) problemas.push('Taxa + margem passam de 100%: não dá para calcular o preço.');
  const precoSugerido = divisor > 0 ? Math.ceil((custoTotal / divisor) * 100) / 100 : 0;
  const lucroSugerido = precoSugerido - precoSugerido * percentualTaxa / 100 - custoTotal;

  const precoVenda = Number(produto.precoVenda) || 0;
  const lucroReal = precoVenda > 0 ? precoVenda - precoVenda * percentualTaxa / 100 - custoTotal : null;
  const margemReal = precoVenda > 0 ? (lucroReal / precoVenda) * 100 : null;

  return {
    linhas: linhas, problemas: problemas,
    custoDaReceita: custoDaReceita, rendimento: rendimento, custoPorUnidade: custoPorUnidade,
    embalagem: embalagem, percentualIndiretos: percentualIndiretos, indiretos: indiretos,
    custoTotal: custoTotal, percentualTaxa: percentualTaxa, percentualMargem: percentualMargem,
    precoSugerido: precoSugerido, lucroSugerido: lucroSugerido,
    precoVenda: precoVenda, lucroReal: lucroReal, margemReal: margemReal
  };
}

// Preço usado nas encomendas: o seu preço de venda ou, se não tiver, o sugerido
function precoDoProduto(produto) {
  if (!produto) return 0;
  if (Number(produto.precoVenda) > 0) return Number(produto.precoVenda);
  return calcularCustosDoProduto(produto).precoSugerido;
}

// Insumos que UM item de encomenda consome: quantidade pedida ÷ rendimento × receita.
// Devolve null se o item não tem ficha técnica (produto sem ingredientes ou "outro item").
function insumosDoItem(item) {
  const produto = buscarItem('produtos', item.produtoId);
  if (!produto) return null;
  const rendimento = Number(produto.rendimentoQuantidade) || 0;
  if (!rendimento || !(produto.ingredientes || []).length) return null;
  const receitas = (Number(item.quantidade) || 0) / rendimento;
  return produto.ingredientes.map(function (ingrediente) {
    const insumo = buscarItem('insumos', ingrediente.insumoId);
    const unidade = UNIDADES[ingrediente.unidade];
    if (!insumo || !unidade || unidade.base !== insumo.unidadeBase) return null;
    return { insumoId: insumo.id, quantidade: paraUnidadeBase(ingrediente.quantidade, ingrediente.unidade) * receitas };
  }).filter(Boolean);
}

// Soma os insumos de várias encomendas: { porInsumo: { idDoInsumo: quantidade }, itensSemFicha }
function somarInsumosDasEncomendas(encomendas) {
  const porInsumo = {};
  let itensSemFicha = 0;
  encomendas.forEach(function (encomenda) {
    (encomenda.itens || []).forEach(function (item) {
      const consumo = insumosDoItem(item);
      if (!consumo) { itensSemFicha++; return; }
      consumo.forEach(function (parte) { porInsumo[parte.insumoId] = (porInsumo[parte.insumoId] || 0) + parte.quantidade; });
    });
  });
  return { porInsumo: porInsumo, itensSemFicha: itensSemFicha };
}

// Lista de unidades que combinam com uma unidade base (para o <select> da receita)
function opcoesDeUnidade(base) {
  return Object.keys(UNIDADES).filter(function (chave) { return !base || UNIDADES[chave].base === base; })
    .map(function (chave) { return { valor: chave, rotulo: UNIDADES[chave].curto }; });
}

function etiquetaAmoratta(texto, cor, nomeDoIcone) {
  return '<span class="etiqueta etiqueta-' + cor + '">' + (nomeDoIcone ? icone(nomeDoIcone) : '') + escaparHtml(texto) + '</span>';
}

function estadoVazioEmCartao(container, opcoes) {
  const cartao = criarElemento('<section class="cartao"></section>');
  cartao.appendChild(criarEstadoVazio(opcoes));
  container.appendChild(cartao);
}


/* =========================================================
   PARTE 2 — INSUMOS E LISTA DE COMPRAS
   ========================================================= */

const filtrosDosInsumos = { busca: '' };

// Situação do estoque de um insumo
function situacaoDoEstoque(insumo) {
  const estoque = Number(insumo.estoqueAtual) || 0;
  const minimo = Number(insumo.estoqueMinimo) || 0;
  if (estoque <= 0) return { rotulo: 'Sem estoque', cor: 'vermelho' };
  if (minimo > 0 && estoque <= minimo) return { rotulo: 'Acabando', cor: 'ambar' };
  return { rotulo: 'Em estoque', cor: 'salvia' };
}

// Encomendas dos próximos 7 dias que ainda vão gastar insumos (sem baixa feita)
function encomendasQueVaoGastarInsumos(dias) {
  const hoje = hojeTexto();
  const limite = somarDias(hoje, dias || 7);
  return dados.encomendas.filter(function (e) {
    return (e.status === 'confirmada' || e.status === 'producao') && !e.baixaEstoqueFeita &&
      e.dataEntrega && e.dataEntrega >= hoje && e.dataEntrega <= limite;
  });
}

/* Lista de compras automática. Entra na lista o insumo que:
   - está no estoque mínimo ou abaixo dele, ou
   - não dá para as encomendas confirmadas dos próximos 7 dias.
   A quantidade sugerida leva o estoque até o dobro do mínimo
   (ou até o necessário para as encomendas + o mínimo, o que for maior). */
function calcularListaDeCompras() {
  const necessidade = somarInsumosDasEncomendas(encomendasQueVaoGastarInsumos(7)).porInsumo;
  return dados.insumos.map(function (insumo) {
    const estoque = Number(insumo.estoqueAtual) || 0;
    const minimo = Number(insumo.estoqueMinimo) || 0;
    const precisa = necessidade[insumo.id] || 0;
    const abaixoDoMinimo = minimo > 0 && estoque <= minimo;
    const naoDaParaEncomendas = precisa > estoque;
    if (!abaixoDoMinimo && !naoDaParaEncomendas) return null;
    const alvo = Math.max(minimo * 2, precisa + minimo);
    const falta = Math.max(0, alvo - estoque);
    const tamanho = tamanhoDaEmbalagem(insumo);
    const embalagens = tamanho > 0 ? Math.max(1, Math.ceil(falta / tamanho)) : 1;
    return {
      insumo: insumo, falta: falta, embalagens: embalagens,
      custo: embalagens * (Number(insumo.precoEmbalagem) || 0),
      motivo: naoDaParaEncomendas ? 'não dá para as encomendas dos próximos 7 dias' : 'no estoque mínimo ou abaixo'
    };
  }).filter(Boolean).sort(function (a, b) { return a.insumo.nome.localeCompare(b.insumo.nome, 'pt-BR'); });
}

function textoDaListaDeCompras(lista) {
  const total = lista.reduce(function (soma, item) { return soma + item.custo; }, 0);
  return 'Lista de compras — Amoratta (' + formatarData(hojeTexto()) + ')\n' +
    lista.map(function (item) {
      return '- ' + item.insumo.nome + ': ' + item.embalagens + ' × ' + descreverEmbalagem(item.insumo).split(' · ')[0] + ' (≈ ' + formatarDinheiro(item.custo) + ')';
    }).join('\n') + '\nTotal estimado: ' + formatarDinheiro(total);
}

registrarTela('insumos', {
  titulo: 'Insumos',
  renderizar: function (container) {
    if (dados.insumos.length === 0) {
      estadoVazioEmCartao(container, {
        icone: 'caixa',
        titulo: 'Nenhum insumo ainda',
        texto: 'Cadastre os insumos do jeito que você compra (ex.: leite condensado, lata de 395 g, R$ 7,50). Eles alimentam o custo das receitas e o estoque.',
        rotuloBotao: 'Cadastrar insumo',
        aoClicar: function () { abrirFormularioDeInsumo(); }
      });
      return;
    }

    container.appendChild(criarCartaoDaListaDeCompras());

    const barra = criarElemento(
      '<section class="barra-filtros">' +
        '<input type="search" id="busca-insumos" placeholder="Buscar insumo…" aria-label="Buscar insumo" value="' + escaparHtml(filtrosDosInsumos.busca) + '">' +
        '<button type="button" class="botao botao-primario" id="botao-novo-insumo">' + icone('mais') + 'Novo insumo</button>' +
      '</section>'
    );
    barra.querySelector('#busca-insumos').addEventListener('input', function (evento) { filtrosDosInsumos.busca = evento.target.value; desenharListaDeInsumos(); });
    barra.querySelector('#botao-novo-insumo').addEventListener('click', function () { abrirFormularioDeInsumo(); });
    container.appendChild(barra);
    container.appendChild(criarElemento('<section class="cartao cartao-lista"><div id="lista-de-insumos" class="lista-linhas"></div></section>'));
    desenharListaDeInsumos();
  }
});

function criarCartaoDaListaDeCompras() {
  const lista = calcularListaDeCompras();
  if (lista.length === 0) {
    return criarElemento('<section class="cartao"><p class="tudo-certo">' + icone('check') +
      'Nada para comprar agora: o estoque está acima do mínimo e dá para as encomendas da semana.</p></section>');
  }
  const total = lista.reduce(function (soma, item) { return soma + item.custo; }, 0);
  const cartao = criarElemento(
    '<section class="cartao cartao-compras">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Lista de compras</h2>' +
        '<button type="button" class="botao botao-secundario botao-pequeno" data-acao="copiar-lista">' + icone('documento') + 'Copiar lista</button></div>' +
      '<ul class="lista-compras">' + lista.map(function (item) {
        const base = item.insumo.unidadeBase;
        return '<li data-id="' + item.insumo.id + '">' +
          '<div><strong>' + escaparHtml(item.insumo.nome) + '</strong>' +
            '<span class="texto-suave texto-pequeno">' + item.embalagens + ' × ' + escaparHtml(descreverEmbalagem(item.insumo).split(' · ')[0]) +
            ' · tem ' + formatarQuantidade(item.insumo.estoqueAtual, base) + ' · ' + item.motivo + '</span></div>' +
          '<span class="sensivel">≈ ' + formatarDinheiro(item.custo) + '</span>' +
          '<button type="button" class="botao botao-fantasma botao-pequeno" data-acao="comprei" data-embalagens="' + item.embalagens + '">' + icone('check') + 'Comprei</button>' +
        '</li>';
      }).join('') + '</ul>' +
      '<p class="total-compras">Total estimado <strong class="sensivel">' + formatarDinheiro(total) + '</strong></p>' +
    '</section>'
  );
  cartao.addEventListener('click', function (evento) {
    const botao = evento.target.closest('[data-acao]');
    if (!botao) return;
    if (botao.dataset.acao === 'copiar-lista') {
      const texto = textoDaListaDeCompras(lista);
      if (navigator.clipboard) navigator.clipboard.writeText(texto).then(function () { mostrarAviso('Lista copiada: cole no WhatsApp ou nas notas'); }, function () { mostrarAviso('Não consegui copiar. Tente de novo.', 'erro'); });
    }
    if (botao.dataset.acao === 'comprei') {
      const insumo = buscarItem('insumos', botao.closest('[data-id]').dataset.id);
      const embalagens = Number(botao.dataset.embalagens);
      const quantidade = embalagens * tamanhoDaEmbalagem(insumo);
      atualizarItem('insumos', insumo.id, { estoqueAtual: (Number(insumo.estoqueAtual) || 0) + quantidade });
      registrarCompraDeInsumo(insumo, embalagens, embalagens * (Number(insumo.precoEmbalagem) || 0));
      mostrarAviso(insumo.nome + ': +' + formatarQuantidade(quantidade, insumo.unidadeBase) + ' no estoque e despesa lançada no Financeiro (edite lá se pagou outro valor)', 'sucesso', 5000);
      atualizarTela();
    }
  });
  return cartao;
}

function desenharListaDeInsumos() {
  const lista = document.getElementById('lista-de-insumos');
  if (!lista) return;
  const filtrados = dados.insumos.filter(function (insumo) {
    return !filtrosDosInsumos.busca || textoContem(insumo.nome, filtrosDosInsumos.busca);
  }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });

  if (filtrados.length === 0) {
    lista.innerHTML = '<p class="aviso-filtro">' + icone('informacao') + 'Nenhum insumo com esse nome.</p>';
    return;
  }

  lista.innerHTML = filtrados.map(function (insumo) {
    const situacao = situacaoDoEstoque(insumo);
    const base = insumo.unidadeBase;
    const tamanho = tamanhoDaEmbalagem(insumo);
    const emEmbalagens = tamanho > 0 ? (Number(insumo.estoqueAtual) || 0) / tamanho : 0;
    const usadoEm = dados.produtos.filter(function (p) { return (p.ingredientes || []).some(function (i) { return i.insumoId === insumo.id; }); }).length;
    return '<article class="linha-item" data-id="' + insumo.id + '" tabindex="0" aria-label="Editar insumo">' +
      '<div class="linha-item-corpo">' +
        '<div class="cartao-tarefa-etiquetas">' + etiquetaAmoratta(situacao.rotulo, situacao.cor) +
          (usadoEm ? etiquetaAmoratta('Em ' + plural(usadoEm, 'receita', 'receitas'), 'neutra') : '') + '</div>' +
        '<h3 class="linha-item-titulo">' + escaparHtml(insumo.nome) + '</h3>' +
        '<p class="linha-item-detalhe">' + escaparHtml(descreverEmbalagem(insumo)) + ' · ' + descreverPrecoDoInsumo(insumo) + '</p>' +
      '</div>' +
      '<div class="estoque-resumo">' +
        '<strong>' + formatarQuantidade(insumo.estoqueAtual, base) + '</strong>' +
        '<span class="texto-suave texto-pequeno">' + (tamanho > 0 ? '≈ ' + formatarNumero(emEmbalagens, casasParaMostrar(emEmbalagens)) + ' ' + escaparHtml(insumo.embalagemNome || 'embalage' + (emEmbalagens === 1 ? 'm' : 'ns')) + (insumo.embalagemNome && emEmbalagens !== 1 ? 's' : '') : '') + '</span>' +
        (Number(insumo.estoqueMinimo) > 0 ? '<span class="texto-suave texto-pequeno">mínimo ' + formatarQuantidade(insumo.estoqueMinimo, base) + '</span>' : '') +
      '</div>' +
      '<div class="acoes-pequenas">' +
        '<button type="button" class="botao-mini" data-acao="estoque" title="Ajustar estoque" aria-label="Ajustar estoque">' + icone('caixa') + '</button>' +
        '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar insumo">' + icone('editar') + '</button>' +
        '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir insumo">' + icone('lixeira') + '</button>' +
      '</div>' +
    '</article>';
  }).join('');

  ligarCliquesDaLista(lista, function (acao, id) {
    const insumo = buscarItem('insumos', id);
    if (!insumo) return;
    if (acao === 'estoque') abrirAjusteDeEstoque(insumo);
    if (acao === 'editar' || acao === 'abrir') abrirFormularioDeInsumo(insumo);
    if (acao === 'excluir') excluirInsumo(insumo);
  });
}

function excluirInsumo(insumo) {
  const receitas = dados.produtos.filter(function (p) { return (p.ingredientes || []).some(function (i) { return i.insumoId === insumo.id; }); });
  confirmar('"' + insumo.nome + '" será excluído.' +
    (receitas.length ? ' Ele sai também ' + (receitas.length === 1 ? 'da receita de ' + receitas[0].nome : 'de ' + receitas.length + ' receitas') + ', e o custo delas muda.' : '') +
    ' Isso não pode ser desfeito.', { titulo: 'Excluir insumo?', rotuloConfirmar: 'Excluir', perigo: true }).then(function (sim) {
    if (!sim) return;
    receitas.forEach(function (produto) {
      produto.ingredientes = produto.ingredientes.filter(function (i) { return i.insumoId !== insumo.id; });
    });
    removerItem('insumos', insumo.id);
    mostrarAviso('Insumo excluído');
    atualizarTela();
  });
}

// Compra de insumo vira despesa "Insumos" da Amoratta no Financeiro
function registrarCompraDeInsumo(insumo, embalagens, valor) {
  if (!(valor > 0)) return;
  adicionarItem('despesas', {
    espaco: 'amoratta', data: hojeTexto(), categoria: 'Insumos', insumoId: insumo.id,
    descricao: insumo.nome + ' (' + formatarNumero(embalagens, casasParaMostrar(embalagens)) + ' × ' + descreverEmbalagem(insumo).split(' · ')[0] + ')',
    valor: Math.round(valor * 100) / 100
  });
}

// Ajuste rápido: comprei, usei ou contei o estoque
function abrirAjusteDeEstoque(insumo) {
  const base = insumo.unidadeBase;
  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<p class="ocupa-tudo">Estoque atual: <strong>' + formatarQuantidade(insumo.estoqueAtual, base) + '</strong></p>' +
      '<label class="campo"><span class="campo-rotulo">O que aconteceu?</span><select name="tipo">' +
        opcoesDeSelect([
          { valor: 'comprei', rotulo: 'Comprei (somar embalagens)' },
          { valor: 'usei', rotulo: 'Usei (tirar quantidade)' },
          { valor: 'contei', rotulo: 'Contei (o estoque agora é…)' }
        ], 'comprei') + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo" data-rotulo-quantidade>Quantas embalagens?</span>' +
        '<input type="number" name="quantidade" min="0" step="any" inputmode="decimal" value="1"></label>' +
      '<p class="texto-ajuda ocupa-tudo" data-explicacao></p>' +
      '<label class="campo" data-so-compra><span class="campo-rotulo">Quanto pagou (R$)</span>' +
        '<input type="text" name="valorPago" inputmode="decimal" value="' + formatarNumero(insumo.precoEmbalagem, 2) + '"></label>' +
      '<label class="interruptor interruptor-sem-margem" data-so-compra><input type="checkbox" name="lancarDespesa" checked>' +
        '<span class="interruptor-trilho"></span><span>Lançar no Financeiro como despesa</span></label>' +
    '</form>'
  );
  const campos = formulario.elements;
  // O valor pago acompanha a quantidade de embalagens (até a pessoa mudar à mão)
  let valorEditadoAMao = false;
  campos.valorPago.addEventListener('input', function () { valorEditadoAMao = true; });
  campos.quantidade.addEventListener('input', function () {
    if (campos.tipo.value === 'comprei' && !valorEditadoAMao) {
      campos.valorPago.value = formatarNumero(lerDinheiro(campos.quantidade.value) * (Number(insumo.precoEmbalagem) || 0), 2);
    }
  });
  function atualizarRotulo() {
    const tipo = campos.tipo.value;
    formulario.querySelectorAll('[data-so-compra]').forEach(function (campo) { campo.hidden = tipo !== 'comprei'; });
    formulario.querySelector('[data-rotulo-quantidade]').textContent = tipo === 'comprei'
      ? 'Quantas embalagens? (' + descreverEmbalagem(insumo).split(' · ')[0] + ')'
      : 'Quantidade em ' + base;
    formulario.querySelector('[data-explicacao]').textContent = tipo === 'comprei'
      ? 'Cada embalagem soma ' + formatarQuantidade(tamanhoDaEmbalagem(insumo), base) + ' ao estoque.'
      : (tipo === 'usei' ? 'A quantidade sai do estoque.' : 'O estoque passa a ser exatamente este valor.');
  }
  campos.tipo.addEventListener('change', function () {
    campos.quantidade.value = campos.tipo.value === 'comprei' ? 1 : '';
    atualizarRotulo();
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  atualizarRotulo();

  abrirJanela({
    titulo: 'Estoque · ' + insumo.nome,
    conteudo: formulario,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: 'Salvar', estilo: 'primario',
        aoClicar: function () {
          const quantidade = lerDinheiro(campos.quantidade.value);
          const atual = Number(insumo.estoqueAtual) || 0;
          let novo = atual;
          if (campos.tipo.value === 'comprei') novo = atual + quantidade * tamanhoDaEmbalagem(insumo);
          if (campos.tipo.value === 'usei') novo = Math.max(0, atual - quantidade);
          if (campos.tipo.value === 'contei') novo = Math.max(0, quantidade);
          atualizarItem('insumos', insumo.id, { estoqueAtual: Math.round(novo * 100) / 100 });
          const lancou = campos.tipo.value === 'comprei' && campos.lancarDespesa.checked && lerDinheiro(campos.valorPago.value) > 0;
          if (lancou) registrarCompraDeInsumo(insumo, quantidade, lerDinheiro(campos.valorPago.value));
          mostrarAviso(insumo.nome + ': estoque agora é ' + formatarQuantidade(novo, base) + (lancou ? '. Despesa lançada no Financeiro.' : ''));
          atualizarTela();
          return true;
        }
      }
    ]
  });
}

function abrirFormularioDeInsumo(insumoExistente) {
  const insumo = Object.assign({ embalagemUnidade: 'g' }, insumoExistente || {});
  const editando = !!insumoExistente;
  const opcoesDeEmbalagem = Object.keys(UNIDADES).map(function (k) { return { valor: k, rotulo: UNIDADES[k].longo }; });

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Nome</span>' +
        '<input type="text" name="nome" required maxlength="80" placeholder="Ex.: Leite condensado" value="' + escaparHtml(insumo.nome) + '"></label>' +
      '<p class="ocupa-tudo subtitulo texto-sem-margem">Como você compra</p>' +
      '<label class="campo"><span class="campo-rotulo">Embalagem</span>' +
        '<input type="text" name="embalagemNome" maxlength="30" list="nomes-de-embalagem" placeholder="Ex.: lata" value="' + escaparHtml(insumo.embalagemNome) + '">' +
        '<datalist id="nomes-de-embalagem">' + NOMES_DE_EMBALAGEM.map(function (n) { return '<option value="' + n + '">'; }).join('') + '</datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Preço da embalagem (R$)</span>' +
        '<input type="text" name="precoEmbalagem" inputmode="decimal" required placeholder="7,50" value="' + (insumo.precoEmbalagem ? formatarNumero(insumo.precoEmbalagem, 2) : '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Quanto vem</span>' +
        '<input type="number" name="embalagemQuantidade" min="0" step="any" required inputmode="decimal" placeholder="395" value="' + escaparHtml(insumo.embalagemQuantidade) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Unidade</span>' +
        '<select name="embalagemUnidade">' + opcoesDeSelect(opcoesDeEmbalagem, insumo.embalagemUnidade) + '</select></label>' +
      '<p class="texto-ajuda ocupa-tudo texto-sem-margem" data-preco-base></p>' +
      '<p class="ocupa-tudo subtitulo texto-sem-margem">Estoque</p>' +
      '<label class="campo"><span class="campo-rotulo" data-rotulo-estoque>Estoque atual</span>' +
        '<input type="number" name="estoqueAtual" min="0" step="any" inputmode="decimal" value="' + escaparHtml(insumo.estoqueAtual) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo" data-rotulo-minimo>Estoque mínimo</span>' +
        '<input type="number" name="estoqueMinimo" min="0" step="any" inputmode="decimal" value="' + escaparHtml(insumo.estoqueMinimo) + '"></label>' +
      '<p class="texto-ajuda ocupa-tudo texto-sem-margem">Quando o estoque chegar no mínimo, o insumo entra na lista de compras e aparece um alerta na tela Hoje.</p>' +
    '</form>'
  );
  const campos = formulario.elements;

  // Mostra o preço por kg/litro/unidade e a unidade do estoque enquanto a pessoa digita
  function atualizarExplicacao() {
    const base = unidadeBaseDe(campos.embalagemUnidade.value);
    const provisorio = {
      embalagemQuantidade: campos.embalagemQuantidade.value, embalagemUnidade: campos.embalagemUnidade.value,
      precoEmbalagem: lerDinheiro(campos.precoEmbalagem.value), unidadeBase: base
    };
    const tamanho = tamanhoDaEmbalagem(provisorio);
    formulario.querySelector('[data-preco-base]').textContent = tamanho > 0 && provisorio.precoEmbalagem > 0
      ? 'Sai a ' + descreverPrecoDoInsumo(provisorio) + '. Uma embalagem = ' + formatarQuantidade(tamanho, base) + '.'
      : 'Preencha quanto vem e o preço para ver o custo por ' + (base === 'g' ? 'kg' : base === 'ml' ? 'litro' : 'unidade') + '.';
    formulario.querySelector('[data-rotulo-estoque]').textContent = 'Estoque atual (em ' + base + ')';
    formulario.querySelector('[data-rotulo-minimo]').textContent = 'Estoque mínimo (em ' + base + ')';
  }
  formulario.addEventListener('input', atualizarExplicacao);
  formulario.addEventListener('change', atualizarExplicacao);
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  atualizarExplicacao();

  abrirJanela({
    titulo: editando ? 'Editar insumo' : 'Novo insumo',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Cadastrar insumo', estilo: 'primario',
        aoClicar: function () {
          const valores = lerFormulario(formulario);
          if (!valores.nome) { mostrarAviso('Informe o nome do insumo.', 'erro'); campos.nome.focus(); return false; }
          if (!(Number(valores.embalagemQuantidade) > 0)) { mostrarAviso('Informe quanto vem na embalagem.', 'erro'); campos.embalagemQuantidade.focus(); return false; }
          const novaBase = unidadeBaseDe(valores.embalagemUnidade);
          // Trocar gramas por mililitros (ou unidades) quebraria as receitas que usam este insumo
          if (editando && insumoExistente.unidadeBase && insumoExistente.unidadeBase !== novaBase) {
            const usado = dados.produtos.some(function (p) { return (p.ingredientes || []).some(function (i) { return i.insumoId === insumoExistente.id; }); });
            if (usado) {
              mostrarAviso('Este insumo está em receitas medidas em ' + insumoExistente.unidadeBase + '. Ajuste as receitas antes de mudar para ' + novaBase + '.', 'erro', 7000);
              return false;
            }
          }
          const dadosDoInsumo = {
            espaco: 'amoratta',
            nome: valores.nome,
            embalagemNome: valores.embalagemNome,
            embalagemQuantidade: Number(valores.embalagemQuantidade),
            embalagemUnidade: valores.embalagemUnidade,
            precoEmbalagem: lerDinheiro(valores.precoEmbalagem),
            unidadeBase: novaBase,
            estoqueAtual: Math.max(0, Number(valores.estoqueAtual) || 0),
            estoqueMinimo: Math.max(0, Number(valores.estoqueMinimo) || 0)
          };
          if (editando) atualizarItem('insumos', insumoExistente.id, dadosDoInsumo);
          else adicionarItem('insumos', dadosDoInsumo);
          mostrarAviso(editando ? 'Insumo salvo' : 'Insumo cadastrado');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}


/* =========================================================
   PARTE 3 — CARDÁPIO (FICHA TÉCNICA E PRECIFICAÇÃO)
   ========================================================= */

const filtrosDoCardapio = { busca: '', categoria: 'todas', mostrarInativos: false };

registrarTela('cardapio', {
  titulo: 'Cardápio',
  renderizar: function (container) {
    if (dados.produtos.length === 0) {
      estadoVazioEmCartao(container, {
        icone: 'cardapio',
        titulo: 'Cardápio vazio',
        texto: dados.insumos.length === 0
          ? 'Comece cadastrando os insumos (tela Insumos). Depois monte aqui a ficha técnica de cada produto: o app calcula o custo e sugere o preço.'
          : 'Monte a ficha técnica do primeiro produto: ingredientes, rendimento e embalagem. O app calcula o custo e sugere o preço.',
        rotuloBotao: 'Novo produto',
        aoClicar: function () { abrirFormularioDeProduto(); }
      });
      return;
    }

    const categorias = {};
    dados.produtos.forEach(function (p) { if (p.categoria) categorias[p.categoria] = true; });
    const opcoesDeCategoria = [{ valor: 'todas', rotulo: 'Todas as categorias' }].concat(Object.keys(categorias).sort().map(function (c) { return { valor: c, rotulo: c }; }));

    const barra = criarElemento(
      '<section class="barra-filtros">' +
        '<input type="search" id="busca-cardapio" placeholder="Buscar produto…" aria-label="Buscar produto" value="' + escaparHtml(filtrosDoCardapio.busca) + '">' +
        (Object.keys(categorias).length > 1 ? '<select id="filtro-categoria" aria-label="Filtrar por categoria">' + opcoesDeSelect(opcoesDeCategoria, filtrosDoCardapio.categoria) + '</select>' : '') +
        '<label class="interruptor interruptor-compacto"><input type="checkbox" id="mostrar-inativos"' + (filtrosDoCardapio.mostrarInativos ? ' checked' : '') + '>' +
          '<span class="interruptor-trilho"></span><span>Mostrar fora do cardápio</span></label>' +
        '<button type="button" class="botao botao-primario" id="botao-novo-produto">' + icone('mais') + 'Novo produto</button>' +
      '</section>'
    );
    barra.querySelector('#busca-cardapio').addEventListener('input', function (evento) { filtrosDoCardapio.busca = evento.target.value; desenharCardapio(); });
    const filtroCategoria = barra.querySelector('#filtro-categoria');
    if (filtroCategoria) filtroCategoria.addEventListener('change', function (evento) { filtrosDoCardapio.categoria = evento.target.value; desenharCardapio(); });
    barra.querySelector('#mostrar-inativos').addEventListener('change', function (evento) { filtrosDoCardapio.mostrarInativos = evento.target.checked; desenharCardapio(); });
    barra.querySelector('#botao-novo-produto').addEventListener('click', function () { abrirFormularioDeProduto(); });
    container.appendChild(barra);
    container.appendChild(criarElemento('<div id="area-do-cardapio" class="grade grade-2"></div>'));
    desenharCardapio();
  }
});

function desenharCardapio() {
  const area = document.getElementById('area-do-cardapio');
  if (!area) return;
  const filtrados = dados.produtos.filter(function (produto) {
    if (!filtrosDoCardapio.mostrarInativos && produto.ativo === false) return false;
    if (filtrosDoCardapio.categoria !== 'todas' && produto.categoria !== filtrosDoCardapio.categoria) return false;
    return !filtrosDoCardapio.busca || textoContem(produto.nome + ' ' + produto.categoria, filtrosDoCardapio.busca);
  }).sort(function (a, b) {
    return (a.categoria || '').localeCompare(b.categoria || '', 'pt-BR') || a.nome.localeCompare(b.nome, 'pt-BR');
  });

  if (filtrados.length === 0) {
    area.innerHTML = '<p class="aviso-filtro ocupa-tudo">' + icone('informacao') + 'Nenhum produto com esses filtros.</p>';
    return;
  }

  area.innerHTML = filtrados.map(function (produto) {
    const custos = calcularCustosDoProduto(produto);
    const temPreco = custos.precoVenda > 0;
    const lucro = temPreco ? custos.lucroReal : custos.lucroSugerido;
    const margem = temPreco ? custos.margemReal : custos.percentualMargem;
    let corDoLucro = 'salvia';
    if (lucro < 0) corDoLucro = 'vermelho';
    else if (temPreco && custos.margemReal < custos.percentualMargem - 0.5) corDoLucro = 'ambar';

    return '<article class="cartao produto' + (produto.ativo === false ? ' inativo' : '') + '" data-id="' + produto.id + '">' +
      '<div class="honorario-topo">' +
        '<div>' +
          '<div class="cartao-tarefa-etiquetas">' +
            (produto.categoria ? etiquetaAmoratta(produto.categoria, 'amoratta') : '') +
            (produto.ativo === false ? etiquetaAmoratta('Fora do cardápio', 'neutra') : '') +
            (custos.problemas.length ? '<span class="etiqueta etiqueta-ambar" title="' + escaparHtml(custos.problemas.join(' ')) + '">' + icone('alerta') + 'Confira a ficha</span>' : '') +
          '</div>' +
          '<h3 class="linha-item-titulo">' + escaparHtml(produto.nome) + '</h3>' +
          '<p class="linha-item-detalhe">' + (custos.rendimento ? 'Receita rende ' + formatarNumero(custos.rendimento, casasParaMostrar(custos.rendimento)) + ' ' + escaparHtml(produto.rendimentoUnidade || 'unidades') : 'Sem rendimento informado') +
            ' · ' + plural((produto.ingredientes || []).length, 'ingrediente', 'ingredientes') + '</p>' +
        '</div>' +
        '<div class="acoes-pequenas">' +
          '<button type="button" class="botao-mini" data-acao="editar" title="Editar ficha" aria-label="Editar produto">' + icone('editar') + '</button>' +
          '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir produto">' + icone('lixeira') + '</button>' +
        '</div>' +
      '</div>' +
      '<dl class="numeros-produto">' +
        '<div><dt>Custo por unidade</dt><dd class="sensivel">' + formatarDinheiro(custos.custoTotal) + '</dd></div>' +
        '<div><dt>Preço sugerido</dt><dd class="sensivel">' + formatarDinheiro(custos.precoSugerido) + '</dd></div>' +
        '<div><dt>Seu preço</dt><dd class="sensivel">' + (temPreco ? formatarDinheiro(custos.precoVenda) : '<span class="texto-suave">—</span>') + '</dd></div>' +
        '<div><dt>Lucro por unidade' + (temPreco ? '' : ' (sugerido)') + '</dt><dd class="texto-' + corDoLucro + ' sensivel">' + formatarDinheiro(lucro) +
          ' <small>(' + formatarPorcentagem(margem, 0) + ')</small></dd></div>' +
      '</dl>' +
    '</article>';
  }).join('');

  area.onclick = function (evento) {
    const cartao = evento.target.closest('[data-id]');
    if (!cartao) return;
    const produto = buscarItem('produtos', cartao.dataset.id);
    const botao = evento.target.closest('[data-acao]');
    if (botao && botao.dataset.acao === 'excluir') excluirProduto(produto);
    else abrirFormularioDeProduto(produto);
  };
}

function excluirProduto(produto) {
  const emAberto = dados.encomendas.filter(function (e) {
    return STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(e.status) !== -1 && (e.itens || []).some(function (i) { return i.produtoId === produto.id; });
  }).length;
  confirmar('"' + produto.nome + '" será excluído do cardápio.' +
    (emAberto ? ' Ele está em ' + plural(emAberto, 'encomenda em aberto', 'encomendas em aberto') + ': elas mantêm o nome e o preço, mas deixam de contar os insumos.' : '') +
    ' Se só parou de vender, prefira desmarcar "No cardápio".', { titulo: 'Excluir produto?', rotuloConfirmar: 'Excluir', perigo: true }).then(function (sim) {
    if (!sim) return;
    removerItem('produtos', produto.id);
    mostrarAviso('Produto excluído');
    atualizarTela();
  });
}

function abrirFormularioDeProduto(produtoExistente) {
  const config = dados.configuracoes;
  const produto = Object.assign({ ativo: true, rendimentoUnidade: 'unidades' }, produtoExistente || {});
  const editando = !!produtoExistente;
  const ingredientes = (produto.ingredientes || []).map(function (i) { return Object.assign({}, i); });
  const opcoesDeInsumo = [{ valor: '', rotulo: 'Escolha o insumo…' }].concat(
    dados.insumos.slice().sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); })
      .map(function (i) { return { valor: i.id, rotulo: i.nome }; })
  );
  function valorOuVazio(valor) { return valor === null || valor === undefined ? '' : escaparHtml(valor); }

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Nome do produto</span>' +
        '<input type="text" name="nome" required maxlength="80" placeholder="Ex.: Brigadeiro tradicional" value="' + escaparHtml(produto.nome) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Categoria</span>' +
        '<input type="text" name="categoria" maxlength="40" list="categorias-cardapio" value="' + escaparHtml(produto.categoria) + '">' +
        '<datalist id="categorias-cardapio">' + CATEGORIAS_DO_CARDAPIO.map(function (c) { return '<option value="' + c + '">'; }).join('') + '</datalist></label>' +

      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Ingredientes da receita</span>' +
        (dados.insumos.length === 0 ? '<p class="texto-ajuda texto-sem-margem">Cadastre os insumos na tela Insumos para montar a receita e calcular o custo.</p>' : '') +
        '<div class="ingredientes" data-ingredientes></div>' +
        (dados.insumos.length ? '<div><button type="button" class="botao botao-fantasma botao-pequeno" data-adicionar-ingrediente>' + icone('mais') + 'Adicionar ingrediente</button></div>' : '') +
      '</div>' +

      '<label class="campo"><span class="campo-rotulo">A receita rende</span>' +
        '<input type="number" name="rendimentoQuantidade" min="0" step="any" inputmode="decimal" placeholder="30" value="' + valorOuVazio(produto.rendimentoQuantidade) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Unidade do rendimento</span>' +
        '<input type="text" name="rendimentoUnidade" maxlength="40" placeholder="brigadeiros, fatias, bolo de 2 kg…" value="' + escaparHtml(produto.rendimentoUnidade) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Embalagem por unidade (R$)</span>' +
        '<input type="text" name="custoEmbalagem" inputmode="decimal" placeholder="0,00" value="' + (produto.custoEmbalagem ? formatarNumero(produto.custoEmbalagem, 2) : '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Custos indiretos (%)</span>' +
        '<input type="number" name="custosIndiretosPercentual" min="0" max="300" step="any" placeholder="padrão: ' + formatarNumero(config.custosIndiretosPercentual) + '%" value="' + valorOuVazio(produto.custosIndiretosPercentual) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Taxa de maquininha/app (%)</span>' +
        '<input type="number" name="taxaMaquininhaPercentual" min="0" max="50" step="any" placeholder="padrão: ' + formatarNumero(config.taxaMaquininhaPercentual) + '%" value="' + valorOuVazio(produto.taxaMaquininhaPercentual) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Margem de lucro desejada (%)</span>' +
        '<input type="number" name="margemPercentual" min="0" max="95" step="any" placeholder="padrão: ' + formatarNumero(config.margemPadraoPercentual) + '%" value="' + valorOuVazio(produto.margemPercentual) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Seu preço de venda (R$)</span>' +
        '<input type="text" name="precoVenda" inputmode="decimal" placeholder="deixe vazio para usar o sugerido" value="' + (produto.precoVenda ? formatarNumero(produto.precoVenda, 2) : '') + '"></label>' +
      '<label class="interruptor"><input type="checkbox" name="ativo"' + (produto.ativo !== false ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>No cardápio</span></label>' +
      '<p class="texto-ajuda ocupa-tudo texto-sem-margem">Campos de % vazios usam o padrão das Configurações. Custos indiretos = gás, energia, mão de obra.</p>' +

      '<div class="ocupa-tudo" data-ficha></div>' +
    '</form>'
  );

  const campos = formulario.elements;
  const areaDosIngredientes = formulario.querySelector('[data-ingredientes]');
  const areaDaFicha = formulario.querySelector('[data-ficha]');

  function lerProdutoDoFormulario() {
    const valores = lerFormulario(formulario);
    function percentual(texto) { return texto === '' ? null : Number(texto); }
    return {
      nome: valores.nome, categoria: valores.categoria, ingredientes: ingredientes.filter(function (i) { return i.insumoId; }),
      rendimentoQuantidade: Number(valores.rendimentoQuantidade) || 0, rendimentoUnidade: valores.rendimentoUnidade,
      custoEmbalagem: lerDinheiro(valores.custoEmbalagem),
      custosIndiretosPercentual: percentual(valores.custosIndiretosPercentual),
      taxaMaquininhaPercentual: percentual(valores.taxaMaquininhaPercentual),
      margemPercentual: percentual(valores.margemPercentual),
      precoVenda: lerDinheiro(valores.precoVenda), ativo: valores.ativo
    };
  }

  function desenharIngredientes() {
    const custos = calcularCustosDoProduto({ ingredientes: ingredientes, rendimentoQuantidade: 1 });
    areaDosIngredientes.innerHTML = ingredientes.map(function (ingrediente, posicao) {
      const insumo = buscarItem('insumos', ingrediente.insumoId);
      const base = insumo ? insumo.unidadeBase : null;
      const linha = custos.linhas.find(function (l) { return insumo && l.insumo.id === insumo.id && !l.problema; });
      return '<div class="ingrediente" data-posicao="' + posicao + '">' +
        '<select data-campo="insumoId" aria-label="Insumo">' + opcoesDeSelect(opcoesDeInsumo, ingrediente.insumoId) + '</select>' +
        '<input type="number" data-campo="quantidade" min="0" step="any" inputmode="decimal" placeholder="Qtd." aria-label="Quantidade" value="' + escaparHtml(ingrediente.quantidade) + '">' +
        '<select data-campo="unidade" aria-label="Unidade">' + opcoesDeSelect(opcoesDeUnidade(base), ingrediente.unidade) + '</select>' +
        '<span class="ingrediente-custo sensivel">' + (linha ? formatarDinheiro(linha.custo) : '—') + '</span>' +
        '<button type="button" class="botao-mini perigo" data-remover-ingrediente="' + posicao + '" aria-label="Remover ingrediente">' + icone('fechar') + '</button>' +
      '</div>';
    }).join('');
  }

  function desenharFicha() {
    const custos = calcularCustosDoProduto(lerProdutoDoFormulario());
    const unidade = escaparHtml(campos.rendimentoUnidade.value || 'unidade');
    function linha(rotulo, valor, classe) {
      return '<li' + (classe ? ' class="' + classe + '"' : '') + '><span>' + rotulo + '</span><strong class="sensivel">' + valor + '</strong></li>';
    }
    let html = '<div class="ficha-custo"><h4 class="subtitulo">Ficha de custo</h4><ul>' +
      linha('Custo da receita inteira', formatarDinheiro(custos.custoDaReceita)) +
      linha('Custo por unidade (÷ ' + formatarNumero(custos.rendimento, casasParaMostrar(custos.rendimento)) + ')', formatarDinheiro(custos.custoPorUnidade)) +
      linha('+ Embalagem', formatarDinheiro(custos.embalagem)) +
      linha('+ Custos indiretos (' + formatarPorcentagem(custos.percentualIndiretos, casasParaMostrar(custos.percentualIndiretos)) + ')', formatarDinheiro(custos.indiretos)) +
      linha('= Custo total por unidade', formatarDinheiro(custos.custoTotal), 'ficha-total') +
      linha('Preço sugerido (taxa ' + formatarPorcentagem(custos.percentualTaxa, casasParaMostrar(custos.percentualTaxa)) + ' + margem ' + formatarPorcentagem(custos.percentualMargem, casasParaMostrar(custos.percentualMargem)) + ')', formatarDinheiro(custos.precoSugerido), 'ficha-destaque') +
      linha('Lucro por unidade no preço sugerido', formatarDinheiro(custos.lucroSugerido));
    if (custos.precoVenda > 0) {
      const cor = custos.lucroReal < 0 ? 'texto-vermelho' : (custos.margemReal < custos.percentualMargem - 0.5 ? 'texto-ambar' : 'texto-salvia');
      html += linha('Lucro real no seu preço (' + formatarDinheiro(custos.precoVenda) + ')',
        '<span class="' + cor + '">' + formatarDinheiro(custos.lucroReal) + ' (' + formatarPorcentagem(custos.margemReal, 1) + ')</span>', 'ficha-real');
    }
    html += '</ul>';
    if (custos.precoSugerido > 0) {
      html += '<button type="button" class="botao botao-secundario botao-pequeno" data-usar-sugerido>' + icone('check') + 'Usar o preço sugerido</button>';
    }
    if (custos.problemas.length) {
      html += '<ul class="avisos-do-calculo">' + custos.problemas.map(function (p) { return '<li>' + icone('alerta') + '<span>' + escaparHtml(p) + '</span></li>'; }).join('') + '</ul>';
    }
    html += '<p class="texto-ajuda">Valores por ' + unidade.replace(/s$/, '') + '. A margem e a taxa são porcentagens do preço de venda.</p></div>';
    areaDaFicha.innerHTML = html;
  }

  formulario.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-adicionar-ingrediente]')) {
      ingredientes.push({ insumoId: '', quantidade: '', unidade: 'g' });
      desenharIngredientes();
      const ultimo = areaDosIngredientes.querySelector('.ingrediente:last-child select');
      if (ultimo) ultimo.focus();
    }
    const remover = evento.target.closest('[data-remover-ingrediente]');
    if (remover) { ingredientes.splice(Number(remover.dataset.removerIngrediente), 1); desenharIngredientes(); desenharFicha(); }
    if (evento.target.closest('[data-usar-sugerido]')) {
      campos.precoVenda.value = formatarNumero(calcularCustosDoProduto(lerProdutoDoFormulario()).precoSugerido, 2);
      desenharFicha();
    }
  });

  function aoMudarIngrediente(evento) {
    const linha = evento.target.closest('.ingrediente');
    if (!linha || !evento.target.dataset.campo) return false;
    const ingrediente = ingredientes[Number(linha.dataset.posicao)];
    const campo = evento.target.dataset.campo;
    ingrediente[campo] = campo === 'quantidade' ? evento.target.value : evento.target.value;
    if (campo === 'insumoId') {
      // Novo insumo: a unidade passa a ser a base dele (g, ml ou un)
      const insumo = buscarItem('insumos', ingrediente.insumoId);
      ingrediente.unidade = insumo ? insumo.unidadeBase : 'g';
      desenharIngredientes();
    } else if (evento.type === 'change') {
      desenharIngredientes();
    }
    return true;
  }
  formulario.addEventListener('input', function (evento) {
    if (evento.target.dataset.campo === 'quantidade') {
      ingredientes[Number(evento.target.closest('.ingrediente').dataset.posicao)].quantidade = evento.target.value;
    }
    desenharFicha();
  });
  formulario.addEventListener('change', function (evento) {
    aoMudarIngrediente(evento);
    desenharFicha();
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  desenharIngredientes();
  desenharFicha();

  abrirJanela({
    titulo: editando ? 'Ficha técnica · ' + produto.nome : 'Novo produto',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Salvar produto', estilo: 'primario',
        aoClicar: function () {
          const novo = lerProdutoDoFormulario();
          if (!novo.nome) { mostrarAviso('Informe o nome do produto.', 'erro'); campos.nome.focus(); return false; }
          const semQuantidade = novo.ingredientes.some(function (i) { return !(Number(i.quantidade) > 0); });
          if (semQuantidade) { mostrarAviso('Informe a quantidade de todos os ingredientes (ou remova os vazios).', 'erro'); return false; }
          novo.espaco = 'amoratta';
          novo.ingredientes = novo.ingredientes.map(function (i) { return { insumoId: i.insumoId, quantidade: Number(i.quantidade), unidade: i.unidade }; });
          if (editando) atualizarItem('produtos', produtoExistente.id, novo);
          else adicionarItem('produtos', novo);
          mostrarAviso(editando ? 'Ficha técnica salva' : 'Produto cadastrado');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}


/* =========================================================
   PARTE 4 — ENCOMENDAS
   ========================================================= */

const STATUS_DA_ENCOMENDA = {
  orcamento:  { rotulo: 'Orçamento',   cor: 'neutra',   proximo: 'confirmada', acao: 'Confirmar' },
  confirmada: { rotulo: 'Confirmada',  cor: 'amoratta', proximo: 'producao',   acao: 'Começar produção' },
  producao:   { rotulo: 'Em produção', cor: 'ambar',    proximo: 'pronta',     acao: 'Está pronta' },
  pronta:     { rotulo: 'Pronta',      cor: 'salvia',   proximo: 'entregue',   acao: 'Foi entregue' },
  entregue:   { rotulo: 'Entregue',    cor: 'salvia',   proximo: null },
  cancelada:  { rotulo: 'Cancelada',   cor: 'vermelho', proximo: null }
};
// STATUS_DE_ENCOMENDA_EM_ABERTO fica em hoje.js: orçamento, confirmada, produção e pronta

const estadoDasEncomendas = {
  visao: 'lista', filtro: 'abertas', busca: '',
  ano: Number(hojeTexto().slice(0, 4)), mes: Number(hojeTexto().slice(5, 7)), diaSelecionado: hojeTexto()
};

function totalCalculadoDaEncomenda(encomenda) {
  const itens = (encomenda.itens || []).reduce(function (soma, item) {
    return soma + (Number(item.quantidade) || 0) * (Number(item.precoUnitario) || 0);
  }, 0);
  const taxa = encomenda.formaEntrega === 'entrega' ? (Number(encomenda.taxaEntrega) || 0) : 0;
  return Math.round((itens + taxa) * 100) / 100;
}

function restanteDaEncomenda(encomenda) {
  return Math.max(0, (Number(encomenda.valorTotal) || 0) - (Number(encomenda.sinalPago) || 0));
}

// Nome do item: o nome do produto (se ainda existir) ou o texto guardado
function nomeDoItem(item) {
  const produto = buscarItem('produtos', item.produtoId);
  return (produto ? produto.nome : item.descricao) || 'Item';
}

// "50× Brigadeiro (tradicional) · 1× Bolo de ninho"
function resumoDosItens(encomenda) {
  return (encomenda.itens || []).map(function (item) {
    return formatarNumero(item.quantidade, casasParaMostrar(Number(item.quantidade) || 0)) + '× ' + nomeDoItem(item) + (item.sabor ? ' (' + item.sabor + ')' : '');
  }).join(' · ');
}

function mensagemDeConfirmacao(encomenda) {
  const nome = primeiroNome(encomenda.clienteNome);
  const taxa = encomenda.formaEntrega === 'entrega' ? Number(encomenda.taxaEntrega) || 0 : 0;
  const linhas = [
    'Olá' + (nome ? ', ' + nome : '') + '! Aqui é da Amoratta. Confirmando a sua encomenda:',
    '',
    'Data: ' + formatarDataPorExtenso(encomenda.dataEntrega, false) + (encomenda.horaEntrega ? ', às ' + encomenda.horaEntrega : ''),
    encomenda.formaEntrega === 'entrega' ? 'Entrega em: ' + (encomenda.endereco || '(endereço a combinar)') : 'Retirada',
    '',
    'Itens:'
  ].concat((encomenda.itens || []).map(function (item) {
    return '- ' + formatarNumero(item.quantidade, casasParaMostrar(Number(item.quantidade) || 0)) + ' ' + nomeDoItem(item) +
      (item.sabor ? ', sabor ' + item.sabor : '') + (item.observacoes ? ' (' + item.observacoes + ')' : '');
  })).concat([
    '',
    'Valor total: ' + formatarDinheiro(encomenda.valorTotal) + (taxa ? ' (inclui ' + formatarDinheiro(taxa) + ' de entrega)' : ''),
    'Sinal pago: ' + formatarDinheiro(encomenda.sinalPago),
    'Restante: ' + formatarDinheiro(restanteDaEncomenda(encomenda)),
    '',
    'Qualquer dúvida, é só me chamar. Obrigada pela preferência!'
  ]);
  return linhas.join('\n');
}

// Sem telefone, o WhatsApp abre para você escolher o contato
function linkDeConfirmacao(encomenda) {
  const mensagem = mensagemDeConfirmacao(encomenda);
  return encomenda.telefone ? linkDoWhatsapp(encomenda.telefone, mensagem) : 'https://wa.me/?text=' + encodeURIComponent(mensagem);
}

function buscarClienteDoceriaPeloNome(nome) {
  const procurado = normalizarTexto(String(nome || '').trim());
  if (!procurado) return null;
  return dados.clientesDoceria.find(function (c) { return normalizarTexto(c.nome.trim()) === procurado; }) || null;
}

registrarTela('encomendas', {
  titulo: 'Encomendas',
  renderizar: function (container) {
    liberarMiniaturas();
    if (dados.encomendas.length === 0) {
      estadoVazioEmCartao(container, {
        icone: 'bolo',
        titulo: 'Nenhuma encomenda ainda',
        texto: 'Cadastre a primeira encomenda: itens do cardápio, data de entrega, sinal e foto de referência. Dá para mandar a confirmação pronta pelo WhatsApp.',
        rotuloBotao: 'Nova encomenda',
        aoClicar: function () { abrirFormularioDeEncomenda(); }
      });
      return;
    }
    container.appendChild(criarResumoDasEncomendas());
    container.appendChild(criarBarraDasEncomendas());
    container.appendChild(criarElemento('<div id="area-das-encomendas" class="pilha"></div>'));
    desenharEncomendas();
  }
});

function criarResumoDasEncomendas() {
  const hoje = hojeTexto();
  const fimDaSemana = somarDias(inicioDaSemana(hoje), 6);
  const mesAtual = hoje.slice(0, 7);
  const abertas = dados.encomendas.filter(function (e) { return STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(e.status) !== -1; });
  const deHoje = abertas.filter(function (e) { return e.dataEntrega === hoje; }).length;
  const daSemana = abertas.filter(function (e) { return e.dataEntrega >= hoje && e.dataEntrega <= fimDaSemana && e.status !== 'orcamento'; });
  const aReceber = abertas.filter(function (e) { return e.status !== 'orcamento'; }).reduce(function (soma, e) { return soma + restanteDaEncomenda(e); }, 0);
  const entreguesNoMes = dados.encomendas.filter(function (e) { return e.status === 'entregue' && String(e.dataEntrega).slice(0, 7) === mesAtual; });
  const faturado = entreguesNoMes.reduce(function (soma, e) { return soma + (Number(e.valorTotal) || 0); }, 0);

  return criarElemento(
    '<section class="resumo">' +
      '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('bolo') + 'Entregas hoje</span>' +
        '<span class="estatistica-valor">' + deHoje + '</span><span class="estatistica-detalhe">' + plural(abertas.length, 'encomenda em aberto', 'encomendas em aberto') + '</span></div>' +
      '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('calendario') + 'Até domingo</span>' +
        '<span class="estatistica-valor">' + daSemana.length + '</span><span class="estatistica-detalhe">confirmadas a entregar</span></div>' +
      '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('moeda') + 'A receber</span>' +
        '<span class="estatistica-valor sensivel">' + formatarDinheiro(aReceber) + '</span><span class="estatistica-detalhe">restante das confirmadas</span></div>' +
      '<div class="cartao estatistica"><span class="estatistica-rotulo">' + icone('grafico') + 'Entregue no mês</span>' +
        '<span class="estatistica-valor sensivel">' + formatarDinheiro(faturado) + '</span><span class="estatistica-detalhe">' + plural(entreguesNoMes.length, 'encomenda', 'encomendas') + '</span></div>' +
    '</section>'
  );
}

function criarBarraDasEncomendas() {
  const opcoesDeFiltro = [
    { valor: 'abertas', rotulo: 'Em aberto' },
    { valor: 'todas', rotulo: 'Todas' }
  ].concat(Object.keys(STATUS_DA_ENCOMENDA).map(function (k) { return { valor: k, rotulo: 'Só ' + STATUS_DA_ENCOMENDA[k].rotulo.toLowerCase() }; }));

  const barra = criarElemento(
    '<section class="barra-filtros">' +
      '<input type="search" id="busca-encomendas" placeholder="Buscar cliente ou item…" aria-label="Buscar encomenda" value="' + escaparHtml(estadoDasEncomendas.busca) + '">' +
      '<select id="filtro-encomendas" aria-label="Filtrar por status">' + opcoesDeSelect(opcoesDeFiltro, estadoDasEncomendas.filtro) + '</select>' +
      '<div class="grupo-opcoes" role="group" aria-label="Visão">' +
        '<button type="button" class="opcao' + (estadoDasEncomendas.visao === 'lista' ? ' ativa' : '') + '" data-visao="lista">Lista</button>' +
        '<button type="button" class="opcao' + (estadoDasEncomendas.visao === 'calendario' ? ' ativa' : '') + '" data-visao="calendario">Calendário</button>' +
      '</div>' +
      '<button type="button" class="botao botao-primario" id="botao-nova-encomenda">' + icone('mais') + 'Nova encomenda</button>' +
    '</section>'
  );
  barra.querySelector('#busca-encomendas').addEventListener('input', function (evento) { estadoDasEncomendas.busca = evento.target.value; desenharEncomendas(); });
  barra.querySelector('#filtro-encomendas').addEventListener('change', function (evento) { estadoDasEncomendas.filtro = evento.target.value; desenharEncomendas(); });
  barra.querySelectorAll('[data-visao]').forEach(function (botao) {
    botao.addEventListener('click', function () {
      estadoDasEncomendas.visao = botao.dataset.visao;
      barra.querySelectorAll('[data-visao]').forEach(function (outro) { outro.classList.toggle('ativa', outro === botao); });
      desenharEncomendas();
    });
  });
  barra.querySelector('#botao-nova-encomenda').addEventListener('click', function () {
    abrirFormularioDeEncomenda(null, estadoDasEncomendas.visao === 'calendario' ? { dataEntrega: estadoDasEncomendas.diaSelecionado } : null);
  });
  return barra;
}

function encomendaPassaNoFiltro(encomenda) {
  const filtro = estadoDasEncomendas.filtro;
  if (filtro === 'abertas' && STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(encomenda.status) === -1) return false;
  if (filtro !== 'abertas' && filtro !== 'todas' && encomenda.status !== filtro) return false;
  if (estadoDasEncomendas.busca) {
    return textoContem(encomenda.clienteNome + ' ' + resumoDosItens(encomenda) + ' ' + (encomenda.notas || ''), estadoDasEncomendas.busca);
  }
  return true;
}

function desenharEncomendas() {
  const area = document.getElementById('area-das-encomendas');
  if (!area) return;
  area.innerHTML = '';
  if (estadoDasEncomendas.visao === 'calendario') desenharCalendarioDeEncomendas(area);
  else desenharListaDeEncomendas(area);
}

function desenharListaDeEncomendas(area) {
  const hoje = hojeTexto();
  const filtradas = dados.encomendas.filter(encomendaPassaNoFiltro);
  if (filtradas.length === 0) {
    area.appendChild(criarElemento('<p class="aviso-filtro">' + icone('informacao') +
      (estadoDasEncomendas.filtro === 'abertas' ? 'Nenhuma encomenda em aberto. Escolha "Todas" para ver as entregues.' : 'Nenhuma encomenda com esses filtros.') + '</p>'));
    return;
  }

  // Em aberto: da mais próxima para a mais distante. Encerradas: das mais recentes para as antigas.
  const soEncerradas = filtradas.every(function (e) { return STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(e.status) === -1; });
  const chave = function (e) { return (e.dataEntrega || '9999-99-99') + ' ' + (e.horaEntrega || '99:99'); };
  filtradas.sort(function (a, b) { return soEncerradas ? chave(b).localeCompare(chave(a)) : chave(a).localeCompare(chave(b)); });

  const grupos = [];
  filtradas.forEach(function (encomenda) {
    const atrasada = STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(encomenda.status) !== -1 && encomenda.dataEntrega && encomenda.dataEntrega < hoje;
    const titulo = atrasada ? 'Atrasadas (data já passou)' : tituloDoDiaDaEncomenda(encomenda.dataEntrega);
    let grupo = grupos.find(function (g) { return g.titulo === titulo; });
    if (!grupo) { grupo = { titulo: titulo, atrasada: atrasada, itens: [] }; grupos.push(grupo); }
    grupo.itens.push(encomenda);
  });
  grupos.sort(function (a, b) { return (b.atrasada ? 1 : 0) - (a.atrasada ? 1 : 0); });

  grupos.forEach(function (grupo) {
    const bloco = criarElemento('<section class="cartao' + (grupo.atrasada ? ' cartao-atrasado' : '') + '">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">' + grupo.titulo + '</h2>' +
      '<span class="texto-suave texto-pequeno">' + plural(grupo.itens.length, 'encomenda', 'encomendas') + '</span></div>' +
      '<div class="lista-encomendas">' + grupo.itens.map(htmlDaEncomenda).join('') + '</div></section>');
    ligarAcoesDasEncomendas(bloco);
    area.appendChild(bloco);
  });
  carregarMiniaturas(area);
}

function tituloDoDiaDaEncomenda(data) {
  if (!data) return 'Sem data';
  const distancia = diferencaEmDias(hojeTexto(), data);
  const apelido = distancia === 0 ? 'Hoje · ' : distancia === 1 ? 'Amanhã · ' : '';
  return apelido + formatarDataPorExtenso(data, data.slice(0, 4) !== hojeTexto().slice(0, 4));
}

function htmlDaEncomenda(encomenda) {
  const status = STATUS_DA_ENCOMENDA[encomenda.status] || STATUS_DA_ENCOMENDA.orcamento;
  const emAberto = STATUS_DE_ENCOMENDA_EM_ABERTO.indexOf(encomenda.status) !== -1;
  const semSinal = emAberto && encomenda.status !== 'orcamento' && !(Number(encomenda.sinalPago) > 0);
  const restante = restanteDaEncomenda(encomenda);
  const proximo = status.proximo ? STATUS_DA_ENCOMENDA[status.proximo] : null;

  return '<article class="encomenda" data-id="' + encomenda.id + '">' +
    (encomenda.fotoAnexoId ? '<button type="button" class="encomenda-foto prova-imagem" data-abrir-imagem="' + encomenda.fotoAnexoId + '" title="Foto de referência">' +
      '<img alt="Foto de referência" class="sensivel-imagem" data-miniatura="' + encomenda.fotoAnexoId + '"></button>' : '') +
    '<div class="encomenda-corpo">' +
      '<div class="cartao-tarefa-etiquetas">' +
        '<span class="encomenda-hora">' + icone('relogio') + (encomenda.horaEntrega || 'sem horário') + '</span>' +
        etiquetaAmoratta(status.rotulo, status.cor) +
        etiquetaAmoratta(encomenda.formaEntrega === 'entrega' ? 'Entrega' : 'Retirada', 'neutra', encomenda.formaEntrega === 'entrega' ? 'local' : 'caixa') +
        (semSinal ? etiquetaAmoratta('Sem sinal', 'ambar', 'alerta') : '') +
        (encomenda.baixaEstoqueFeita ? '<span class="etiqueta etiqueta-neutra" title="Os insumos já saíram do estoque">' + icone('check') + 'Baixa no estoque</span>' : '') +
      '</div>' +
      '<h3 class="linha-item-titulo sensivel">' + escaparHtml(encomenda.clienteNome || 'Cliente') + '</h3>' +
      '<p class="encomenda-itens">' + escaparHtml(resumoDosItens(encomenda) || 'Sem itens') + '</p>' +
      (encomenda.formaEntrega === 'entrega' && encomenda.endereco ? '<p class="linha-item-detalhe sensivel">' + icone('local') + ' ' + escaparHtml(encomenda.endereco) + '</p>' : '') +
      (encomenda.notas ? '<p class="linha-item-detalhe">' + escaparHtml(encomenda.notas) + '</p>' : '') +
      '<div class="honorario-valores">' +
        '<span>Total <strong class="sensivel">' + formatarDinheiro(encomenda.valorTotal) + '</strong></span>' +
        '<span>Sinal <strong class="sensivel">' + formatarDinheiro(encomenda.sinalPago) + '</strong></span>' +
        (emAberto ? '<span>Falta receber <strong class="sensivel' + (restante > 0 ? '' : ' texto-salvia') + '">' + formatarDinheiro(restante) + '</strong></span>' : '') +
      '</div>' +
      '<div class="encomenda-acoes">' +
        (proximo ? '<button type="button" class="botao botao-secundario botao-pequeno" data-acao="avancar">' + icone('setaDireita') + status.acao + '</button>' : '') +
        '<a class="botao botao-fantasma botao-pequeno" href="' + escaparHtml(linkDeConfirmacao(encomenda)) + '" target="_blank" rel="noopener noreferrer">' + icone('telefone') + 'WhatsApp</a>' +
        '<span class="espacador"></span>' +
        '<div class="acoes-pequenas">' +
          '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar encomenda">' + icone('editar') + '</button>' +
          '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir encomenda">' + icone('lixeira') + '</button>' +
        '</div>' +
      '</div>' +
    '</div>' +
  '</article>';
}

function ligarAcoesDasEncomendas(elemento) {
  elemento.addEventListener('click', function (evento) {
    const botaoImagem = evento.target.closest('[data-abrir-imagem]');
    if (botaoImagem) { abrirImagem(botaoImagem.dataset.abrirImagem); return; }
    const botao = evento.target.closest('[data-acao]');
    if (!botao) return;
    const encomenda = buscarItem('encomendas', botao.closest('[data-id]').dataset.id);
    if (!encomenda) return;
    if (botao.dataset.acao === 'avancar') mudarStatusDaEncomenda(encomenda, STATUS_DA_ENCOMENDA[encomenda.status].proximo);
    if (botao.dataset.acao === 'editar') abrirFormularioDeEncomenda(encomenda);
    if (botao.dataset.acao === 'excluir') excluirEncomenda(encomenda);
  });
}

function desenharCalendarioDeEncomendas(area) {
  const estado = estadoDasEncomendas;
  const doMes = dados.encomendas.filter(function (e) { return e.status !== 'cancelada' && encomendaPassaNoFiltro(e); });
  const porDia = {};
  doMes.forEach(function (e) { (porDia[e.dataEntrega] = porDia[e.dataEntrega] || []).push(e); });

  const cartao = criarElemento(
    '<section class="cartao">' +
      '<div class="navegacao-mes navegacao-mes-calendario">' +
        '<button type="button" class="botao-icone" data-mudar-mes="-1" aria-label="Mês anterior">' + icone('setaEsquerda') + '</button>' +
        '<div class="navegacao-mes-titulo"><h2>' + nomeDoMesComAno(estado.ano, estado.mes) + '</h2></div>' +
        '<button type="button" class="botao-icone" data-mudar-mes="1" aria-label="Próximo mês">' + icone('setaDireita') + '</button>' +
        '<button type="button" class="botao botao-fantasma botao-pequeno" data-ir-hoje>Hoje</button>' +
      '</div>' +
      htmlDoCalendarioDoMes(estado.ano, estado.mes, function (dia) {
        const lista = porDia[dia] || [];
        if (!lista.length) return '';
        const pontos = lista.slice(0, 4).map(function (e) {
          return '<span class="ponto ponto-' + (STATUS_DA_ENCOMENDA[e.status] || STATUS_DA_ENCOMENDA.orcamento).cor + '"></span>';
        }).join('');
        return '<span class="calendario-marcas">' + pontos + '</span><span class="calendario-contagem">' + lista.length + '</span>';
      }, estado.diaSelecionado) +
    '</section>'
  );
  cartao.addEventListener('click', function (evento) {
    const mudar = evento.target.closest('[data-mudar-mes]');
    if (mudar) {
      const novo = somarMeses(estado.ano + '-' + doisDigitos(estado.mes) + '-01', Number(mudar.dataset.mudarMes));
      estado.ano = Number(novo.slice(0, 4));
      estado.mes = Number(novo.slice(5, 7));
      desenharEncomendas();
      return;
    }
    if (evento.target.closest('[data-ir-hoje]')) {
      const hoje = hojeTexto();
      estado.ano = Number(hoje.slice(0, 4)); estado.mes = Number(hoje.slice(5, 7)); estado.diaSelecionado = hoje;
      desenharEncomendas();
      return;
    }
    const dia = evento.target.closest('[data-dia]');
    if (dia) {
      estado.diaSelecionado = dia.dataset.dia;
      if (dia.classList.contains('fora-do-mes')) { estado.ano = Number(dia.dataset.dia.slice(0, 4)); estado.mes = Number(dia.dataset.dia.slice(5, 7)); }
      desenharEncomendas();
    }
  });
  area.appendChild(cartao);

  // Encomendas do dia escolhido
  const doDia = (porDia[estado.diaSelecionado] || []).sort(function (a, b) { return (a.horaEntrega || '99').localeCompare(b.horaEntrega || '99'); });
  const bloco = criarElemento('<section class="cartao"><div class="cartao-cabecalho"><h2 class="cartao-titulo">' + tituloDoDiaDaEncomenda(estado.diaSelecionado) + '</h2>' +
    '<button type="button" class="botao botao-secundario botao-pequeno" data-nova-no-dia>' + icone('mais') + 'Encomenda neste dia</button></div>' +
    (doDia.length ? '<div class="lista-encomendas">' + doDia.map(htmlDaEncomenda).join('') + '</div>' : '<p class="tudo-certo">' + icone('sol') + 'Nenhuma encomenda neste dia.</p>') +
    '</section>');
  bloco.querySelector('[data-nova-no-dia]').addEventListener('click', function () { abrirFormularioDeEncomenda(null, { dataEntrega: estado.diaSelecionado }); });
  ligarAcoesDasEncomendas(bloco);
  area.appendChild(bloco);
  carregarMiniaturas(area);
}


/* ---------- Mudança de status e baixa no estoque ---------- */
function mudarStatusDaEncomenda(encomenda, novoStatus) {
  if (!novoStatus || novoStatus === encomenda.status) return;
  const anterior = encomenda.status;
  atualizarItem('encomendas', encomenda.id, { status: novoStatus });
  mostrarAviso('Encomenda: ' + STATUS_DA_ENCOMENDA[novoStatus].rotulo.toLowerCase() + (novoStatus === 'entregue' ? '. Parabéns!' : ''));
  atualizarTela();
  depoisDeMudarStatus(buscarItem('encomendas', encomenda.id), anterior);
}

// Entrou em produção: oferece a baixa dos insumos. Voltou ou cancelou depois da baixa: oferece devolver.
function depoisDeMudarStatus(encomenda, statusAnterior) {
  if (!encomenda || encomenda.status === statusAnterior) return;
  if (encomenda.status === 'producao' && !encomenda.baixaEstoqueFeita) {
    oferecerMovimentoDeEstoque(encomenda, 'baixa');
  } else if (encomenda.baixaEstoqueFeita && ['orcamento', 'confirmada', 'cancelada'].indexOf(encomenda.status) !== -1) {
    oferecerMovimentoDeEstoque(encomenda, 'devolucao');
  }
}

// tipo: "baixa" (tira do estoque) ou "devolucao" (devolve ao estoque)
function oferecerMovimentoDeEstoque(encomenda, tipo) {
  const consumo = somarInsumosDasEncomendas([encomenda]);
  const ids = Object.keys(consumo.porInsumo);
  if (ids.length === 0) {
    if (tipo === 'baixa' && consumo.itensSemFicha > 0) {
      mostrarAviso('Os itens desta encomenda não têm ficha técnica, então não há insumos para baixar do estoque.', 'info', 5000);
    }
    if (tipo === 'devolucao') atualizarItem('encomendas', encomenda.id, { baixaEstoqueFeita: false });
    return;
  }
  const baixa = tipo === 'baixa';
  let faltaAlgo = false;
  const linhas = ids.map(function (id) {
    const insumo = buscarItem('insumos', id);
    const quantidade = consumo.porInsumo[id];
    const antes = Number(insumo.estoqueAtual) || 0;
    const depois = baixa ? antes - quantidade : antes + quantidade;
    if (depois < 0) faltaAlgo = true;
    return '<li><span>' + escaparHtml(insumo.nome) + '</span><span>' + (baixa ? '−' : '+') + formatarQuantidade(quantidade, insumo.unidadeBase) + '</span>' +
      '<span class="texto-suave">' + formatarQuantidade(antes, insumo.unidadeBase) + ' → <strong class="' + (depois < 0 ? 'texto-vermelho' : '') + '">' + formatarQuantidade(Math.max(0, depois), insumo.unidadeBase) + '</strong></span></li>';
  }).join('');

  abrirJanela({
    titulo: baixa ? 'Dar baixa no estoque?' : 'Devolver insumos ao estoque?',
    largo: true,
    conteudo: '<div class="pilha">' +
      '<p>' + (baixa
        ? 'A encomenda de <strong class="sensivel">' + escaparHtml(encomenda.clienteNome) + '</strong> entrou em produção. Estes insumos saem do estoque:'
        : 'Os insumos da encomenda de <strong class="sensivel">' + escaparHtml(encomenda.clienteNome) + '</strong> já tinham saído do estoque. Devolver?') + '</p>' +
      '<ul class="lista-movimento">' + linhas + '</ul>' +
      (faltaAlgo ? '<p class="faixa-aviso faixa-ambar">' + icone('alerta') + '<span>O estoque cadastrado não é suficiente para tudo. O que faltar fica zerado: confira a lista de compras.</span></p>' : '') +
      (consumo.itensSemFicha ? '<p class="texto-ajuda">' + plural(consumo.itensSemFicha, 'item não tem', 'itens não têm') + ' ficha técnica e não entra' + (consumo.itensSemFicha === 1 ? '' : 'm') + ' na conta.</p>' : '') +
    '</div>',
    botoes: [
      { rotulo: 'Agora não', estilo: 'secundario' },
      {
        rotulo: baixa ? 'Dar baixa' : 'Devolver', estilo: 'primario',
        aoClicar: function () {
          ids.forEach(function (id) {
            const insumo = buscarItem('insumos', id);
            const atual = Number(insumo.estoqueAtual) || 0;
            const novo = baixa ? Math.max(0, atual - consumo.porInsumo[id]) : atual + consumo.porInsumo[id];
            insumo.estoqueAtual = Math.round(novo * 100) / 100;
            insumo.alteradoEm = agoraIso();
          });
          atualizarItem('encomendas', encomenda.id, { baixaEstoqueFeita: baixa }); // também salva os insumos
          mostrarAviso(baixa ? 'Baixa feita no estoque' : 'Insumos devolvidos ao estoque');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}

function excluirEncomenda(encomenda) {
  confirmar('A encomenda de "' + (encomenda.clienteNome || 'cliente') + '" (' + formatarData(encomenda.dataEntrega) + ') será excluída' +
    (encomenda.fotoAnexoId ? ', junto com a foto de referência' : '') + '. Isso não pode ser desfeito.' +
    (encomenda.baixaEstoqueFeita && encomenda.status !== 'entregue' ? ' Os insumos que já saíram do estoque não voltam sozinhos: se quiser devolvê-los, cancele a encomenda em vez de excluir.' : ''),
  { titulo: 'Excluir encomenda?', rotuloConfirmar: 'Excluir', perigo: true }).then(function (sim) {
    if (!sim) return;
    if (encomenda.fotoAnexoId) apagarAnexo(encomenda.fotoAnexoId).catch(function () { /* já não existia */ });
    removerItem('encomendas', encomenda.id);
    mostrarAviso('Encomenda excluída');
    atualizarTela();
  });
}


/* ---------- Formulário da encomenda ---------- */
// valoresIniciais: { dataEntrega } ou { clienteId, clienteNome, telefone }
function abrirFormularioDeEncomenda(encomendaExistente, valoresIniciais) {
  const encomenda = Object.assign({ status: 'confirmada', formaEntrega: 'retirada', dataEntrega: hojeTexto() }, valoresIniciais || {}, encomendaExistente || {});
  const editando = !!encomendaExistente;
  const itens = (encomenda.itens || []).map(function (i) { return Object.assign({}, i); });
  if (itens.length === 0) itens.push({ produtoId: '', descricao: '', quantidade: 1, sabor: '', observacoes: '', precoUnitario: 0 });

  let fotoNova = null;                              // arquivo escolhido agora (ainda não salvo)
  let fotoAtualId = encomenda.fotoAnexoId || null;  // foto já salva
  let enderecoDaPrevia = null;

  const produtosAtivos = dados.produtos.filter(function (p) {
    return p.ativo !== false || itens.some(function (i) { return i.produtoId === p.id; });
  }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
  const opcoesDeProduto = produtosAtivos.map(function (p) { return { valor: p.id, rotulo: p.nome }; })
    .concat([{ valor: '', rotulo: 'Outro item (escrever)' }]);
  const opcoesDeStatus = Object.keys(STATUS_DA_ENCOMENDA).map(function (k) { return { valor: k, rotulo: STATUS_DA_ENCOMENDA[k].rotulo }; });

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Cliente</span>' +
        '<input type="text" name="clienteNome" required maxlength="100" list="clientes-da-doceria" autocomplete="off" value="' + escaparHtml(encomenda.clienteNome) + '">' +
        '<datalist id="clientes-da-doceria">' + dados.clientesDoceria.map(function (c) { return '<option value="' + escaparHtml(c.nome) + '">'; }).join('') + '</datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Telefone (WhatsApp)</span>' +
        '<input type="tel" name="telefone" maxlength="30" placeholder="(11) 99999-9999" value="' + escaparHtml(encomenda.telefone) + '"></label>' +
      '<label class="interruptor ocupa-tudo interruptor-sem-margem" data-salvar-cliente hidden><input type="checkbox" name="salvarCliente" checked>' +
        '<span class="interruptor-trilho"></span><span>Salvar na lista de clientes da doceria</span></label>' +
      '<label class="campo"><span class="campo-rotulo">Data de entrega</span>' +
        '<input type="date" name="dataEntrega" required value="' + (encomenda.dataEntrega || '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Horário</span>' +
        '<input type="time" name="horaEntrega" value="' + (encomenda.horaEntrega || '') + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Como vai receber?</span><select name="formaEntrega">' +
        opcoesDeSelect([{ valor: 'retirada', rotulo: 'Retirada' }, { valor: 'entrega', rotulo: 'Entrega' }], encomenda.formaEntrega) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Status</span><select name="status">' + opcoesDeSelect(opcoesDeStatus, encomenda.status) + '</select></label>' +
      '<label class="campo" data-so-entrega><span class="campo-rotulo">Endereço</span>' +
        '<input type="text" name="endereco" maxlength="200" value="' + escaparHtml(encomenda.endereco) + '"></label>' +
      '<label class="campo" data-so-entrega><span class="campo-rotulo">Taxa de entrega (R$)</span>' +
        '<input type="text" name="taxaEntrega" inputmode="decimal" placeholder="0,00" value="' + (encomenda.taxaEntrega ? formatarNumero(encomenda.taxaEntrega, 2) : '') + '"></label>' +

      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Itens</span>' +
        (dados.produtos.length === 0 ? '<p class="texto-ajuda texto-sem-margem">Dica: cadastre os produtos no Cardápio para escolher daqui com o preço certo e calcular os insumos.</p>' : '') +
        '<div class="itens-encomenda" data-itens></div>' +
        '<div><button type="button" class="botao botao-fantasma botao-pequeno" data-adicionar-item>' + icone('mais') + 'Adicionar item</button></div>' +
      '</div>' +

      '<div class="ocupa-tudo totais-encomenda">' +
        '<div><span class="resultado-rotulo">Total calculado</span><strong data-total-calculado></strong></div>' +
        '<label class="interruptor interruptor-sem-margem"><input type="checkbox" name="valorTotalManual"' + (encomenda.valorTotalManual ? ' checked' : '') + '>' +
          '<span class="interruptor-trilho"></span><span>Combinei outro valor</span></label>' +
        '<label class="campo" data-so-manual><span class="campo-rotulo">Valor combinado (R$)</span>' +
          '<input type="text" name="valorTotal" inputmode="decimal" value="' + (encomenda.valorTotalManual ? formatarNumero(encomenda.valorTotal, 2) : '') + '"></label>' +
        '<label class="campo"><span class="campo-rotulo">Sinal pago (R$)</span>' +
          '<input type="text" name="sinalPago" inputmode="decimal" placeholder="0,00" value="' + (encomenda.sinalPago ? formatarNumero(encomenda.sinalPago, 2) : '') + '"></label>' +
        '<div><span class="resultado-rotulo">Falta receber</span><strong data-restante></strong></div>' +
      '</div>' +

      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Foto de referência</span>' +
        '<div class="foto-referencia" data-foto></div>' +
        '<p class="texto-ajuda texto-sem-margem">Escolha uma imagem ou cole um print com Ctrl+V.</p>' +
      '</div>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Observações</span>' +
        '<textarea name="notas" rows="2" placeholder="Tema da festa, alergias, cores…">' + escaparHtml(encomenda.notas) + '</textarea></label>' +
    '</form>'
  );

  const campos = formulario.elements;
  const areaDosItens = formulario.querySelector('[data-itens]');
  const areaDaFoto = formulario.querySelector('[data-foto]');

  function mostrarCamposCondicionais() {
    const entrega = campos.formaEntrega.value === 'entrega';
    formulario.querySelectorAll('[data-so-entrega]').forEach(function (c) { c.hidden = !entrega; });
    formulario.querySelector('[data-so-manual]').hidden = !campos.valorTotalManual.checked;
    // Cliente novo? Oferece salvar na lista
    const existente = buscarClienteDoceriaPeloNome(campos.clienteNome.value);
    formulario.querySelector('[data-salvar-cliente]').hidden = !!existente || !campos.clienteNome.value.trim() || !!encomenda.clienteId;
  }

  function desenharItens() {
    areaDosItens.innerHTML = itens.map(function (item, posicao) {
      const subtotal = (Number(item.quantidade) || 0) * (Number(item.precoUnitario) || 0);
      return '<div class="item-encomenda" data-posicao="' + posicao + '">' +
        '<select data-campo="produtoId" aria-label="Produto">' + opcoesDeSelect(opcoesDeProduto, item.produtoId || '') + '</select>' +
        '<input type="text" data-campo="descricao" maxlength="100" placeholder="Nome do item" aria-label="Nome do item" value="' + escaparHtml(item.descricao) + '"' + (item.produtoId ? ' hidden' : '') + '>' +
        '<label class="mini-campo"><span>Qtd.</span><input type="number" data-campo="quantidade" min="0" step="any" inputmode="decimal" value="' + escaparHtml(item.quantidade) + '"></label>' +
        '<label class="mini-campo"><span>Preço un.</span><input type="text" data-campo="precoUnitario" inputmode="decimal" value="' + formatarNumero(item.precoUnitario, 2) + '"></label>' +
        '<span class="item-subtotal sensivel">' + formatarDinheiro(subtotal) + '</span>' +
        '<button type="button" class="botao-mini perigo" data-remover-item="' + posicao + '" aria-label="Remover item"' + (itens.length === 1 ? ' disabled' : '') + '>' + icone('fechar') + '</button>' +
        '<input type="text" data-campo="sabor" maxlength="60" placeholder="Sabor" aria-label="Sabor" value="' + escaparHtml(item.sabor) + '">' +
        '<input type="text" data-campo="observacoes" maxlength="160" placeholder="Observações do item" aria-label="Observações do item" value="' + escaparHtml(item.observacoes) + '">' +
      '</div>';
    }).join('');
  }

  function atualizarTotais() {
    const provisoria = { itens: itens, formaEntrega: campos.formaEntrega.value, taxaEntrega: lerDinheiro(campos.taxaEntrega.value) };
    const calculado = totalCalculadoDaEncomenda(provisoria);
    const total = campos.valorTotalManual.checked ? lerDinheiro(campos.valorTotal.value) : calculado;
    formulario.querySelector('[data-total-calculado]').textContent = formatarDinheiro(calculado);
    formulario.querySelector('[data-restante]').textContent = formatarDinheiro(Math.max(0, total - lerDinheiro(campos.sinalPago.value)));
    areaDosItens.querySelectorAll('.item-encomenda').forEach(function (linha) {
      const item = itens[Number(linha.dataset.posicao)];
      linha.querySelector('.item-subtotal').textContent = formatarDinheiro((Number(item.quantidade) || 0) * (Number(item.precoUnitario) || 0));
    });
  }

  function desenharFoto() {
    if (enderecoDaPrevia) { URL.revokeObjectURL(enderecoDaPrevia); enderecoDaPrevia = null; }
    const botoes = '<label class="botao botao-secundario botao-pequeno">' + icone('anexo') + (fotoNova || fotoAtualId ? 'Trocar foto' : 'Escolher foto') +
      '<input type="file" accept="image/*" data-arquivo-foto hidden></label>' +
      (fotoNova || fotoAtualId ? '<button type="button" class="botao botao-fantasma botao-pequeno" data-remover-foto>' + icone('lixeira') + 'Remover</button>' : '');
    areaDaFoto.innerHTML = '<img class="foto-previa sensivel-imagem" alt="Foto de referência" hidden>' + '<div class="linha-acoes">' + botoes + '</div>';
    const imagem = areaDaFoto.querySelector('img');
    if (fotoNova) {
      enderecoDaPrevia = URL.createObjectURL(fotoNova);
      imagem.src = enderecoDaPrevia; imagem.hidden = false;
    } else if (fotoAtualId) {
      lerAnexo(fotoAtualId).then(function (anexo) {
        if (!anexo) return;
        enderecoDaPrevia = URL.createObjectURL(anexo.conteudo);
        imagem.src = enderecoDaPrevia; imagem.hidden = false;
      }).catch(function () { /* sem prévia */ });
    }
  }

  function escolherFoto(arquivo) {
    if (!arquivo || !/^image\//.test(arquivo.type)) { mostrarAviso('Escolha um arquivo de imagem.', 'erro'); return; }
    if (arquivo.size > TAMANHO_MAXIMO_DE_ANEXO) { mostrarAviso('A imagem passa de 25 MB. Escolha uma menor.', 'erro'); return; }
    fotoNova = arquivo;
    desenharFoto();
  }

  // Quando o produto muda, usa o nome e o preço dele
  formulario.addEventListener('change', function (evento) {
    const linha = evento.target.closest('.item-encomenda');
    if (linha && evento.target.dataset.campo) {
      const item = itens[Number(linha.dataset.posicao)];
      const campo = evento.target.dataset.campo;
      if (campo === 'produtoId') {
        const produto = buscarItem('produtos', evento.target.value);
        item.produtoId = evento.target.value || null;
        if (produto) { item.descricao = produto.nome; item.precoUnitario = precoDoProduto(produto); }
        desenharItens();
      } else if (campo === 'precoUnitario') {
        item.precoUnitario = lerDinheiro(evento.target.value);
        evento.target.value = formatarNumero(item.precoUnitario, 2);
      }
    }
    if (evento.target.matches('[data-arquivo-foto]')) escolherFoto(evento.target.files[0]);
    if (evento.target === campos.clienteNome) {
      const cliente = buscarClienteDoceriaPeloNome(campos.clienteNome.value);
      if (cliente && !campos.telefone.value) campos.telefone.value = cliente.telefone || '';
    }
    mostrarCamposCondicionais();
    atualizarTotais();
  });
  formulario.addEventListener('input', function (evento) {
    const linha = evento.target.closest('.item-encomenda');
    if (linha && evento.target.dataset.campo) {
      const item = itens[Number(linha.dataset.posicao)];
      const campo = evento.target.dataset.campo;
      if (campo === 'quantidade') item.quantidade = Number(evento.target.value) || 0;
      else if (campo === 'precoUnitario') item.precoUnitario = lerDinheiro(evento.target.value);
      else item[campo] = evento.target.value;
    }
    if (evento.target === campos.clienteNome) mostrarCamposCondicionais();
    atualizarTotais();
  });
  formulario.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-adicionar-item]')) {
      itens.push({ produtoId: '', descricao: '', quantidade: 1, sabor: '', observacoes: '', precoUnitario: 0 });
      desenharItens(); atualizarTotais();
    }
    const remover = evento.target.closest('[data-remover-item]');
    if (remover && itens.length > 1) { itens.splice(Number(remover.dataset.removerItem), 1); desenharItens(); atualizarTotais(); }
    if (evento.target.closest('[data-remover-foto]')) { fotoNova = null; fotoAtualId = null; desenharFoto(); }
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });

  // Novos itens começam no primeiro produto do cardápio, com o preço dele
  itens.forEach(function (item) {
    if (!item.produtoId && !item.descricao && produtosAtivos.length && !editando) {
      item.produtoId = produtosAtivos[0].id;
      item.descricao = produtosAtivos[0].nome;
      item.precoUnitario = precoDoProduto(produtosAtivos[0]);
    }
  });

  desenharItens();
  desenharFoto();
  mostrarCamposCondicionais();
  atualizarTotais();

  const janela = abrirJanela({
    titulo: editando ? 'Editar encomenda' : 'Nova encomenda',
    conteudo: formulario,
    largo: true,
    aoFechar: function () { if (enderecoDaPrevia) URL.revokeObjectURL(enderecoDaPrevia); },
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Salvar encomenda', estilo: 'primario',
        aoClicar: function (estaJanela) {
          salvarFormularioDeEncomenda(formulario, encomendaExistente, itens, { nova: fotoNova, atualId: fotoAtualId }).then(function (salvou) {
            if (salvou) estaJanela.fechar();
          });
          return false; // fecha só depois de salvar (a foto leva um instante)
        }
      }
    ]
  });

  // Colar um print com Ctrl+V vira a foto de referência
  janela.elemento.addEventListener('paste', function (evento) {
    const imagem = Array.prototype.find.call(evento.clipboardData ? evento.clipboardData.items : [], function (item) { return item.type.indexOf('image/') === 0; });
    if (!imagem) return;
    evento.preventDefault();
    const arquivo = imagem.getAsFile();
    const agora = new Date();
    escolherFoto(new File([arquivo], 'referencia-' + dataParaTexto(agora) + '.' + (arquivo.type.split('/')[1] || 'png'), { type: arquivo.type }));
  });
}

function salvarFormularioDeEncomenda(formulario, encomendaExistente, itens, foto) {
  const valores = lerFormulario(formulario);
  if (!valores.clienteNome) { mostrarAviso('Informe o nome da cliente.', 'erro'); formulario.elements.clienteNome.focus(); return Promise.resolve(false); }
  if (!ehDataValida(valores.dataEntrega)) { mostrarAviso('Informe a data de entrega.', 'erro'); formulario.elements.dataEntrega.focus(); return Promise.resolve(false); }
  const itensValidos = itens.filter(function (item) { return (item.produtoId || item.descricao) && Number(item.quantidade) > 0; })
    .map(function (item) {
      const produto = buscarItem('produtos', item.produtoId);
      return {
        produtoId: produto ? produto.id : null,
        descricao: produto ? produto.nome : item.descricao,
        quantidade: Number(item.quantidade),
        sabor: item.sabor || '', observacoes: item.observacoes || '',
        precoUnitario: Number(item.precoUnitario) || 0
      };
    });
  if (itensValidos.length === 0 && !valores.valorTotalManual) {
    mostrarAviso('Adicione pelo menos um item (com quantidade) ou informe o valor combinado.', 'erro');
    return Promise.resolve(false);
  }

  // 1) Foto: guarda a nova no IndexedDB e apaga a antiga, se foi trocada ou removida
  const fotoAntiga = encomendaExistente ? encomendaExistente.fotoAnexoId : null;
  const salvarFoto = foto.nova ? salvarAnexo(foto.nova) : Promise.resolve(null);

  return salvarFoto.then(function (anexoNovo) {
    const fotoFinal = anexoNovo ? anexoNovo.id : foto.atualId;
    if (fotoAntiga && fotoAntiga !== fotoFinal) apagarAnexo(fotoAntiga).catch(function () { /* já não existia */ });

    // 2) Cliente: liga a uma cliente da doceria (ou cria uma nova, se pedido)
    let cliente = buscarClienteDoceriaPeloNome(valores.clienteNome) ||
      (encomendaExistente && encomendaExistente.clienteId ? buscarItem('clientesDoceria', encomendaExistente.clienteId) : null);
    if (!cliente && valores.salvarCliente) {
      cliente = adicionarItem('clientesDoceria', { espaco: 'amoratta', nome: valores.clienteNome, telefone: valores.telefone, datasEspeciais: [], notas: '' });
    } else if (cliente && valores.telefone && !cliente.telefone) {
      atualizarItem('clientesDoceria', cliente.id, { telefone: valores.telefone });
    }

    // 3) A encomenda
    const entrega = valores.formaEntrega === 'entrega';
    const campos = {
      espaco: 'amoratta',
      clienteId: cliente ? cliente.id : null,
      clienteNome: valores.clienteNome,
      telefone: valores.telefone,
      dataEntrega: valores.dataEntrega,
      horaEntrega: valores.horaEntrega,
      formaEntrega: valores.formaEntrega,
      endereco: entrega ? valores.endereco : '',
      taxaEntrega: entrega ? lerDinheiro(valores.taxaEntrega) : 0,
      itens: itensValidos,
      fotoAnexoId: fotoFinal || null,
      valorTotalManual: valores.valorTotalManual,
      sinalPago: lerDinheiro(valores.sinalPago),
      status: valores.status,
      notas: valores.notas
    };
    campos.valorTotal = valores.valorTotalManual ? lerDinheiro(valores.valorTotal) : totalCalculadoDaEncomenda(campos);

    let salva;
    const statusAnterior = encomendaExistente ? encomendaExistente.status : null;
    if (encomendaExistente) {
      salva = atualizarItem('encomendas', encomendaExistente.id, campos);
      mostrarAviso('Encomenda salva');
    } else {
      campos.baixaEstoqueFeita = false;
      salva = adicionarItem('encomendas', campos);
      mostrarAviso('Encomenda salva' + (campos.status === 'confirmada' ? ': mande a confirmação pelo WhatsApp' : ''));
    }
    atualizarTela();
    depoisDeMudarStatus(salva, statusAnterior);
    return true;
  }).catch(function (erro) {
    console.error(erro);
    mostrarAviso('Não consegui salvar a foto. A encomenda não foi salva: tente de novo.', 'erro');
    return false;
  });
}


/* =========================================================
   PARTE 5 — PRODUÇÃO
   ========================================================= */

const estadoDaProducao = { dias: 7, incluirOrcamentos: false };

registrarTela('producao', {
  titulo: 'Produção',
  renderizar: function (container) {
    const hoje = hojeTexto();
    const limite = somarDias(hoje, estadoDaProducao.dias - 1);
    const statusQueContam = estadoDaProducao.incluirOrcamentos ? ['orcamento', 'confirmada', 'producao'] : ['confirmada', 'producao'];
    const encomendas = dados.encomendas.filter(function (e) {
      return statusQueContam.indexOf(e.status) !== -1 && e.dataEntrega >= hoje && e.dataEntrega <= limite;
    }).sort(function (a, b) { return (a.dataEntrega + (a.horaEntrega || '99')).localeCompare(b.dataEntrega + (b.horaEntrega || '99')); });

    const barra = criarElemento(
      '<section class="barra-filtros">' +
        '<div class="grupo-opcoes" role="group" aria-label="Período">' + [[1, 'Hoje'], [2, 'Hoje e amanhã'], [7, '7 dias'], [14, '14 dias']].map(function (opcao) {
          return '<button type="button" class="opcao' + (estadoDaProducao.dias === opcao[0] ? ' ativa' : '') + '" data-dias="' + opcao[0] + '">' + opcao[1] + '</button>';
        }).join('') + '</div>' +
        '<label class="interruptor interruptor-compacto"><input type="checkbox" id="incluir-orcamentos"' + (estadoDaProducao.incluirOrcamentos ? ' checked' : '') + '>' +
          '<span class="interruptor-trilho"></span><span>Incluir orçamentos</span></label>' +
      '</section>'
    );
    barra.addEventListener('click', function (evento) {
      const botao = evento.target.closest('[data-dias]');
      if (botao) { estadoDaProducao.dias = Number(botao.dataset.dias); atualizarTela(); }
    });
    barra.querySelector('#incluir-orcamentos').addEventListener('change', function (evento) { estadoDaProducao.incluirOrcamentos = evento.target.checked; atualizarTela(); });
    container.appendChild(barra);

    if (encomendas.length === 0) {
      estadoVazioEmCartao(container, {
        icone: 'tigela',
        titulo: 'Nada para produzir neste período',
        texto: 'Aqui aparecem as encomendas confirmadas e em produção, somadas por dia, com os insumos necessários.',
        rotuloBotao: 'Ver encomendas',
        aoClicar: function () { irPara('encomendas'); }
      });
      return;
    }

    container.appendChild(criarCartaoDeInsumosDaProducao(encomendas));

    // Um cartão por dia, com os produtos somados
    const porDia = {};
    encomendas.forEach(function (e) { (porDia[e.dataEntrega] = porDia[e.dataEntrega] || []).push(e); });
    const grade = criarElemento('<div class="grade grade-2"></div>');
    Object.keys(porDia).sort().forEach(function (dia) {
      const somados = {};
      porDia[dia].forEach(function (encomenda) {
        (encomenda.itens || []).forEach(function (item) {
          const chave = (item.produtoId || normalizarTexto(item.descricao)) + '|' + normalizarTexto(item.sabor);
          if (!somados[chave]) somados[chave] = { nome: nomeDoItem(item), sabor: item.sabor, quantidade: 0, produto: buscarItem('produtos', item.produtoId) };
          somados[chave].quantidade += Number(item.quantidade) || 0;
        });
      });
      const linhas = Object.keys(somados).map(function (chave) { return somados[chave]; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
      grade.appendChild(criarElemento(
        '<section class="cartao dia-de-producao">' +
          '<div class="cartao-cabecalho"><h2 class="cartao-titulo">' + tituloDoDiaDaEncomenda(dia) + '</h2>' +
          '<span class="texto-suave texto-pequeno">' + plural(porDia[dia].length, 'encomenda', 'encomendas') + '</span></div>' +
          '<ul class="lista-producao">' + linhas.map(function (linha) {
            const receitas = linha.produto && Number(linha.produto.rendimentoQuantidade) > 0 ? linha.quantidade / Number(linha.produto.rendimentoQuantidade) : null;
            return '<li><strong>' + formatarNumero(linha.quantidade, casasParaMostrar(linha.quantidade)) + '×</strong>' +
              '<span>' + escaparHtml(linha.nome) + (linha.sabor ? ' <span class="texto-suave">· ' + escaparHtml(linha.sabor) + '</span>' : '') + '</span>' +
              (receitas ? '<span class="texto-suave texto-pequeno">' + formatarNumero(receitas, casasParaMostrar(receitas)) + ' ' + (receitas === 1 ? 'receita' : 'receitas') + '</span>' : '<span></span>') + '</li>';
          }).join('') + '</ul>' +
          '<ul class="lista-simples encomendas-do-dia">' + porDia[dia].map(function (e) {
            return '<li><span class="sensivel">' + escaparHtml(e.clienteNome) + '</span><span class="texto-suave">' + (e.horaEntrega || 'sem horário') + ' · ' +
              (STATUS_DA_ENCOMENDA[e.status] || {}).rotulo + '</span></li>';
          }).join('') + '</ul>' +
        '</section>'
      ));
    });
    container.appendChild(grade);
  }
});

function criarCartaoDeInsumosDaProducao(encomendas) {
  // As que já tiveram baixa no estoque não entram: os insumos delas já saíram
  const semBaixa = encomendas.filter(function (e) { return !e.baixaEstoqueFeita; });
  const consumo = somarInsumosDasEncomendas(semBaixa);
  const ids = Object.keys(consumo.porInsumo).sort(function (a, b) {
    return buscarItem('insumos', a).nome.localeCompare(buscarItem('insumos', b).nome, 'pt-BR');
  });
  let faltas = 0;

  const linhas = ids.map(function (id) {
    const insumo = buscarItem('insumos', id);
    const precisa = consumo.porInsumo[id];
    const estoque = Number(insumo.estoqueAtual) || 0;
    const falta = precisa - estoque;
    if (falta > 0) faltas++;
    return '<li class="' + (falta > 0 ? 'falta' : '') + '"><span>' + escaparHtml(insumo.nome) + '</span>' +
      '<span>' + formatarQuantidade(precisa, insumo.unidadeBase) + '</span>' +
      '<span class="texto-suave">tem ' + formatarQuantidade(estoque, insumo.unidadeBase) + '</span>' +
      (falta > 0 ? etiquetaAmoratta('Faltam ' + formatarQuantidade(falta, insumo.unidadeBase), 'vermelho', 'alerta') : etiquetaAmoratta('OK', 'salvia', 'check')) + '</li>';
  }).join('');

  return criarElemento(
    '<section class="cartao">' +
      '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Insumos necessários</h2>' +
        (faltas ? '<a href="#/insumos" class="link-discreto">Ver lista de compras</a>' : '') + '</div>' +
      (ids.length ? '<ul class="lista-insumos-producao">' + linhas + '</ul>' : '<p class="texto-suave texto-pequeno">Nenhum insumo a calcular.</p>') +
      (faltas ? '<p class="faixa-aviso faixa-ambar">' + icone('alerta') + '<span>O estoque não é suficiente para ' + plural(faltas, 'insumo', 'insumos') + '.</span></p>' : '') +
      (consumo.itensSemFicha ? '<p class="texto-ajuda">' + plural(consumo.itensSemFicha, 'item não tem', 'itens não têm') + ' ficha técnica no Cardápio e ficam de fora desta conta.</p>' : '') +
      (semBaixa.length < encomendas.length ? '<p class="texto-ajuda">' + plural(encomendas.length - semBaixa.length, 'encomenda já teve', 'encomendas já tiveram') + ' baixa no estoque e não ' + (encomendas.length - semBaixa.length === 1 ? 'entra' : 'entram') + ' nesta soma.</p>' : '') +
    '</section>'
  );
}


/* =========================================================
   PARTE 6 — CLIENTES DA DOCERIA
   ========================================================= */

const filtrosDasClientesDoceria = { busca: '' };

function pedidosDaCliente(cliente) {
  return dados.encomendas.filter(function (e) {
    return e.clienteId === cliente.id || (!e.clienteId && normalizarTexto(e.clienteNome) === normalizarTexto(cliente.nome));
  }).sort(function (a, b) { return String(b.dataEntrega).localeCompare(String(a.dataEntrega)); });
}

function resumoDaCliente(cliente) {
  const pedidos = pedidosDaCliente(cliente);
  const entregues = pedidos.filter(function (e) { return e.status === 'entregue'; });
  return {
    pedidos: pedidos,
    quantidade: pedidos.filter(function (e) { return e.status !== 'cancelada'; }).length,
    totalGasto: entregues.reduce(function (soma, e) { return soma + (Number(e.valorTotal) || 0); }, 0),
    ultimo: entregues[0] || null
  };
}

// Datas especiais com quantos dias faltam, da mais próxima para a mais distante
function proximasDatasEspeciais(cliente) {
  return (cliente.datasEspeciais || []).filter(function (d) { return d.diaMes; }).map(function (d) {
    return { descricao: d.descricao, diaMes: d.diaMes, faltam: diasAteDataAnual(d.diaMes) };
  }).sort(function (a, b) { return a.faltam - b.faltam; });
}

function mensagemDeDataEspecial(cliente, data) {
  return 'Oi, ' + (primeiroNome(cliente.nome) || 'tudo bem') + '! Aqui é da Amoratta. Vi que ' +
    (data.descricao ? 'o/a ' + data.descricao.toLowerCase() : 'uma data especial') + ' está chegando (' + data.diaMes.split('-').reverse().join('/') + ')! ' +
    'Que tal adoçar o dia com uma encomenda? Posso te mandar o cardápio.';
}

registrarTela('clientes-doceria', {
  titulo: 'Clientes da doceria',
  renderizar: function (container) {
    if (dados.clientesDoceria.length === 0) {
      estadoVazioEmCartao(container, {
        icone: 'coracao',
        titulo: 'Nenhuma cliente ainda',
        texto: 'As clientes entram aqui sozinhas quando você salva uma encomenda, ou você pode cadastrar. Guarde aniversários e outras datas para lembrar de oferecer uma encomenda.',
        rotuloBotao: 'Cadastrar cliente',
        aoClicar: function () { abrirFormularioDeClienteDoceria(); }
      });
      return;
    }

    // Datas especiais nos próximos 30 dias
    const proximas = [];
    dados.clientesDoceria.forEach(function (cliente) {
      proximasDatasEspeciais(cliente).forEach(function (data) { if (data.faltam <= 30) proximas.push({ cliente: cliente, data: data }); });
    });
    proximas.sort(function (a, b) { return a.data.faltam - b.data.faltam; });
    if (proximas.length) {
      container.appendChild(criarElemento(
        '<section class="cartao">' +
          '<div class="cartao-cabecalho"><h2 class="cartao-titulo">Datas especiais nos próximos 30 dias</h2></div>' +
          '<ul class="lista-datas-especiais">' + proximas.map(function (item) {
            return '<li><span class="data-especial-quando">' + (item.data.faltam === 0 ? 'Hoje' : 'em ' + plural(item.data.faltam, 'dia', 'dias')) + '</span>' +
              '<span><strong class="sensivel">' + escaparHtml(item.cliente.nome) + '</strong> · ' + escaparHtml(item.data.descricao || 'data especial') + ' · ' + item.data.diaMes.split('-').reverse().join('/') + '</span>' +
              '<a class="botao botao-fantasma botao-pequeno" target="_blank" rel="noopener noreferrer" href="' +
                escaparHtml(item.cliente.telefone ? linkDoWhatsapp(item.cliente.telefone, mensagemDeDataEspecial(item.cliente, item.data)) : 'https://wa.me/?text=' + encodeURIComponent(mensagemDeDataEspecial(item.cliente, item.data))) +
                '">' + icone('telefone') + 'Oferecer encomenda</a></li>';
          }).join('') + '</ul>' +
        '</section>'
      ));
    }

    const barra = criarElemento(
      '<section class="barra-filtros">' +
        '<input type="search" id="busca-clientes-doceria" placeholder="Buscar cliente ou telefone…" aria-label="Buscar cliente" value="' + escaparHtml(filtrosDasClientesDoceria.busca) + '">' +
        '<button type="button" class="botao botao-primario" id="botao-nova-cliente-doceria">' + icone('mais') + 'Nova cliente</button>' +
      '</section>'
    );
    barra.querySelector('#busca-clientes-doceria').addEventListener('input', function (evento) { filtrosDasClientesDoceria.busca = evento.target.value; desenharClientesDoceria(); });
    barra.querySelector('#botao-nova-cliente-doceria').addEventListener('click', function () { abrirFormularioDeClienteDoceria(); });
    container.appendChild(barra);
    container.appendChild(criarElemento('<section class="cartao cartao-lista"><div id="lista-clientes-doceria" class="lista-linhas"></div></section>'));
    desenharClientesDoceria();
  }
});

function desenharClientesDoceria() {
  const lista = document.getElementById('lista-clientes-doceria');
  if (!lista) return;
  const filtradas = dados.clientesDoceria.filter(function (c) {
    return !filtrosDasClientesDoceria.busca || textoContem(c.nome + ' ' + (c.telefone || ''), filtrosDasClientesDoceria.busca);
  }).map(function (cliente) { return { cliente: cliente, resumo: resumoDaCliente(cliente) }; })
    .sort(function (a, b) { return b.resumo.totalGasto - a.resumo.totalGasto || a.cliente.nome.localeCompare(b.cliente.nome, 'pt-BR'); });

  if (filtradas.length === 0) {
    lista.innerHTML = '<p class="aviso-filtro">' + icone('informacao') + 'Nenhuma cliente com esse nome.</p>';
    return;
  }
  lista.innerHTML = filtradas.map(function (item) {
    const cliente = item.cliente;
    const resumo = item.resumo;
    const datas = proximasDatasEspeciais(cliente);
    return '<article class="linha-item" data-id="' + cliente.id + '" tabindex="0" aria-label="Abrir cliente">' +
      '<div class="linha-item-corpo">' +
        '<h3 class="linha-item-titulo sensivel">' + escaparHtml(cliente.nome) + '</h3>' +
        (cliente.telefone ? '<p class="linha-item-detalhe sensivel">' + escaparHtml(cliente.telefone) + '</p>' : '') +
        '<div class="linha-item-rodape">' +
          '<span class="vinculo">' + icone('bolo') + plural(resumo.quantidade, 'pedido', 'pedidos') + '</span>' +
          '<span class="vinculo">' + icone('moeda') + '<span class="sensivel">' + formatarDinheiro(resumo.totalGasto) + '</span>&nbsp;já gastos</span>' +
          (resumo.ultimo ? '<span class="vinculo">' + icone('relogio') + 'último ' + formatarData(resumo.ultimo.dataEntrega) + '</span>' : '') +
          datas.slice(0, 2).map(function (d) {
            return etiquetaAmoratta((d.descricao || 'Data') + ' · ' + d.diaMes.split('-').reverse().join('/') + (d.faltam <= 30 ? ' · em ' + d.faltam + 'd' : ''), d.faltam <= 7 ? 'ambar' : 'amoratta', 'coracao');
          }).join('') +
        '</div>' +
      '</div>' +
      '<div class="acoes-pequenas">' +
        (cliente.telefone ? '<a class="botao-mini" href="' + escaparHtml(linkDoWhatsapp(cliente.telefone)) + '" target="_blank" rel="noopener noreferrer" title="Abrir conversa no WhatsApp" aria-label="Abrir WhatsApp">' + icone('telefone') + '</a>' : '') +
        '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar cliente">' + icone('editar') + '</button>' +
        '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir cliente">' + icone('lixeira') + '</button>' +
      '</div>' +
    '</article>';
  }).join('');

  ligarCliquesDaLista(lista, function (acao, id) {
    const cliente = buscarItem('clientesDoceria', id);
    if (!cliente) return;
    if (acao === 'abrir') abrirDetalhesDaClienteDoceria(cliente);
    if (acao === 'editar') abrirFormularioDeClienteDoceria(cliente);
    if (acao === 'excluir') {
      confirmar('"' + cliente.nome + '" sai da lista de clientes. As encomendas dela continuam, com o nome guardado.', {
        titulo: 'Excluir cliente?', rotuloConfirmar: 'Excluir', perigo: true
      }).then(function (sim) {
        if (!sim) return;
        dados.encomendas.forEach(function (e) { if (e.clienteId === cliente.id) e.clienteId = null; });
        removerItem('clientesDoceria', cliente.id);
        mostrarAviso('Cliente excluída');
        atualizarTela();
      });
    }
  });
}

function abrirDetalhesDaClienteDoceria(cliente) {
  const resumo = resumoDaCliente(cliente);
  const datas = proximasDatasEspeciais(cliente);
  abrirJanela({
    titulo: cliente.nome,
    largo: true,
    conteudo:
      '<div class="detalhes">' +
        '<dl class="lista-detalhes">' +
          linhaDeDetalhe('Telefone', cliente.telefone ? '<span class="sensivel">' + escaparHtml(cliente.telefone) + '</span> <a class="link-discreto" target="_blank" rel="noopener noreferrer" href="' + escaparHtml(linkDoWhatsapp(cliente.telefone)) + '">WhatsApp</a>' : '') +
          linhaDeDetalhe('Total já gasto', '<span class="sensivel">' + formatarDinheiro(resumo.totalGasto) + '</span> em ' + plural(resumo.pedidos.filter(function (e) { return e.status === 'entregue'; }).length, 'pedido entregue', 'pedidos entregues')) +
          linhaDeDetalhe('Datas especiais', datas.map(function (d) {
            return escaparHtml(d.descricao || 'Data') + ' · ' + d.diaMes.split('-').reverse().join('/') + ' <span class="texto-suave">(em ' + plural(d.faltam, 'dia', 'dias') + ')</span>';
          }).join('<br>'), true) +
          linhaDeDetalhe('Notas', cliente.notas ? '<span class="texto-com-quebras">' + escaparHtml(cliente.notas) + '</span>' : '', true) +
        '</dl>' +
        '<section class="detalhes-secao"><h4>Histórico de pedidos</h4>' +
          (resumo.pedidos.length === 0 ? '<p class="texto-suave texto-pequeno">Ainda sem pedidos.</p>' :
            '<ul class="lista-simples">' + resumo.pedidos.map(function (e) {
              const status = STATUS_DA_ENCOMENDA[e.status] || STATUS_DA_ENCOMENDA.orcamento;
              return '<li><span>' + formatarData(e.dataEntrega) + ' · ' + escaparHtml(resumoDosItens(e) || 'sem itens') + '</span>' +
                '<span><span class="sensivel">' + formatarDinheiro(e.valorTotal) + '</span> ' + etiquetaAmoratta(status.rotulo, status.cor) + '</span></li>';
            }).join('') + '</ul>') +
        '</section>' +
      '</div>',
    botoes: [
      { rotulo: 'Fechar', estilo: 'secundario' },
      { rotulo: 'Editar', estilo: 'secundario', aoClicar: function () { setTimeout(function () { abrirFormularioDeClienteDoceria(cliente); }, 0); } },
      { rotulo: 'Nova encomenda', estilo: 'primario', aoClicar: function () {
        setTimeout(function () { abrirFormularioDeEncomenda(null, { clienteId: cliente.id, clienteNome: cliente.nome, telefone: cliente.telefone }); }, 0);
      } }
    ]
  });
}

function abrirFormularioDeClienteDoceria(clienteExistente) {
  const cliente = Object.assign({}, clienteExistente || {});
  const editando = !!clienteExistente;
  const datas = (cliente.datasEspeciais || []).map(function (d) { return Object.assign({}, d); });
  const opcoesDeDia = [{ valor: '', rotulo: 'Dia' }].concat(Array.from({ length: 31 }, function (_, i) { return { valor: doisDigitos(i + 1), rotulo: String(i + 1) }; }));
  const opcoesDeMes = [{ valor: '', rotulo: 'Mês' }].concat(NOMES_DOS_MESES.map(function (nome, i) { return { valor: doisDigitos(i + 1), rotulo: capitalizar(nome) }; }));

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo"><span class="campo-rotulo">Nome</span><input type="text" name="nome" required maxlength="100" value="' + escaparHtml(cliente.nome) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Telefone (WhatsApp)</span><input type="tel" name="telefone" maxlength="30" value="' + escaparHtml(cliente.telefone) + '"></label>' +
      '<div class="campo ocupa-tudo"><span class="campo-rotulo">Datas especiais</span><div class="datas-especiais" data-datas></div>' +
        '<div><button type="button" class="botao botao-fantasma botao-pequeno" data-adicionar-data>' + icone('mais') + 'Adicionar data</button></div></div>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Notas</span><textarea name="notas" rows="3" placeholder="Sabores preferidos, alergias, família…">' + escaparHtml(cliente.notas) + '</textarea></label>' +
    '</form>'
  );
  const areaDasDatas = formulario.querySelector('[data-datas]');

  function desenharDatas() {
    areaDasDatas.innerHTML = datas.map(function (data, posicao) {
      const partes = (data.diaMes || '-').split('-');
      return '<div class="data-especial" data-posicao="' + posicao + '">' +
        '<input type="text" data-campo="descricao" maxlength="60" placeholder="Ex.: Aniversário da filha" aria-label="Descrição" value="' + escaparHtml(data.descricao) + '">' +
        '<select data-campo="dia" aria-label="Dia">' + opcoesDeSelect(opcoesDeDia, partes[1]) + '</select>' +
        '<select data-campo="mes" aria-label="Mês">' + opcoesDeSelect(opcoesDeMes, partes[0]) + '</select>' +
        '<button type="button" class="botao-mini perigo" data-remover-data="' + posicao + '" aria-label="Remover data">' + icone('fechar') + '</button></div>';
    }).join('');
  }
  formulario.addEventListener('click', function (evento) {
    if (evento.target.closest('[data-adicionar-data]')) { datas.push({ descricao: 'Aniversário', diaMes: '' }); desenharDatas(); }
    const remover = evento.target.closest('[data-remover-data]');
    if (remover) { datas.splice(Number(remover.dataset.removerData), 1); desenharDatas(); }
  });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  desenharDatas();

  abrirJanela({
    titulo: editando ? 'Editar cliente' : 'Nova cliente',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Cadastrar', estilo: 'primario',
        aoClicar: function () {
          const valores = lerFormulario(formulario);
          if (!valores.nome) { mostrarAviso('Informe o nome.', 'erro'); return false; }
          const repetida = dados.clientesDoceria.some(function (c) {
            return normalizarTexto(c.nome.trim()) === normalizarTexto(valores.nome) && (!editando || c.id !== clienteExistente.id);
          });
          if (repetida) { mostrarAviso('Já existe uma cliente com esse nome.', 'erro'); return false; }
          // Lê as datas (dia e mês) de cada linha
          const datasLidas = [];
          let incompleta = false;
          areaDasDatas.querySelectorAll('.data-especial').forEach(function (linha) {
            const dia = linha.querySelector('[data-campo="dia"]').value;
            const mes = linha.querySelector('[data-campo="mes"]').value;
            const descricao = linha.querySelector('[data-campo="descricao"]').value.trim();
            if (!dia && !mes && !descricao) return;
            if (!dia || !mes || !ehDataValida('2024-' + mes + '-' + dia)) { incompleta = true; return; } // 2024 aceita 29/02
            datasLidas.push({ descricao: descricao, diaMes: mes + '-' + dia });
          });
          if (incompleta) { mostrarAviso('Confira o dia e o mês das datas especiais.', 'erro'); return false; }
          const campos = { espaco: 'amoratta', nome: valores.nome, telefone: valores.telefone, datasEspeciais: datasLidas, notas: valores.notas };
          if (editando) {
            atualizarItem('clientesDoceria', clienteExistente.id, campos);
            // Mantém o nome das encomendas ligadas igual ao novo nome
            dados.encomendas.forEach(function (e) { if (e.clienteId === clienteExistente.id) e.clienteNome = valores.nome; });
            salvarDados();
          } else {
            adicionarItem('clientesDoceria', campos);
          }
          mostrarAviso(editando ? 'Cliente salva' : 'Cliente cadastrada');
          atualizarTela();
          return true;
        }
      }
    ]
  });
}
