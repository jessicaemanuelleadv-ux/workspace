/* =========================================================
   prazos.js — tela "Prazos" e o cálculo de prazos do CPC

   COMO O CÁLCULO FUNCIONA (resumo):
   1. Descobre a data da ciência:
      - DJE: considera-se publicado no 1º dia útil depois da disponibilização.
      - Portal: vale o dia em que você abriu a intimação ou, se não abriu,
        a ciência automática 10 dias corridos depois do envio.
      - Outro meio: a data da ciência que você informar.
      Se a ciência cair em dia sem expediente, passa para o 1º dia útil seguinte.
   2. A contagem começa no dia útil SEGUINTE (o dia do começo não conta).
   3. Conta os dias (úteis ou corridos). O recesso de 20/12 a 20/01 nunca conta.
      Nos dias úteis, também pula fins de semana, feriados e dias sem expediente.
   4. O dia do vencimento conta. Se cair em dia sem expediente, passa para o próximo dia útil.
   5. Prazo interno = N dias úteis antes do fatal (usado nos alertas).
   O resultado é uma ajuda: SEMPRE confira no sistema do tribunal.
   ========================================================= */

const TIPOS_DE_CIENCIA = {
  dje: 'Publicação no DJE',
  portal: 'Intimação pelo portal eletrônico',
  outro: 'Outro meio (mandado, audiência, carga…)'
};

const TIPOS_DE_CONTAGEM = {
  uteis: 'Dias úteis (CPC e Juizados)',
  corridos: 'Dias corridos'
};

// Sugestões para o campo "Descrição" (com a quantidade de dias mais comum)
const PRAZOS_COMUNS = [
  ['Contestação', 15], ['Réplica', 15], ['Apelação', 15], ['Contrarrazões de apelação', 15],
  ['Embargos de declaração', 5], ['Agravo de instrumento', 15], ['Agravo interno', 15],
  ['Recurso especial', 15], ['Recurso extraordinário', 15],
  ['Recurso inominado (Juizado)', 10], ['Contrarrazões ao recurso inominado', 10],
  ['Embargos de declaração (Juizado)', 5],
  ['Impugnação ao cumprimento de sentença', 15], ['Pagamento voluntário (art. 523)', 15],
  ['Emenda à inicial', 15], ['Especificação de provas', 5], ['Manifestação', 5]
];

const DIAS_PARA_CIENCIA_AUTOMATICA = 10;
const AVISO_CONFIRA_NO_TRIBUNAL = 'O cálculo é uma ajuda. Confira sempre no sistema do tribunal antes de protocolar.';

// Filtros da tela (valem enquanto a página estiver aberta)
const filtrosDosPrazos = { busca: '', processoId: 'todos', mostrarCumpridos: false };


/* =========================================================
   PARTE 1 — O CÁLCULO
   ========================================================= */

// Diz por que o dia NÃO conta no prazo (ou null se conta).
// Igual a motivoDeNaoSerDiaUtil(), mas também considera o recesso forense.
function motivoDeNaoContar(data, tribunal) {
  if (ehRecessoForense(data)) return 'recesso forense';
  return motivoDeNaoSerDiaUtil(data, tribunal);
}

// Próximo dia com expediente depois de "data". Anota em "pulados" os dias que ficaram para trás.
function proximoDiaComExpediente(data, tribunal, pulados) {
  let dia = somarDias(data, 1);
  let motivo = motivoDeNaoContar(dia, tribunal);
  let seguranca = 0;
  while (motivo && seguranca < 2000) {
    pulados.push({ data: dia, motivo: motivo });
    dia = somarDias(dia, 1);
    motivo = motivoDeNaoContar(dia, tribunal);
    seguranca++;
  }
  return dia;
}

// Conta os dias a partir do início (o início já é o dia 1)
function contarDiasDoPrazo(inicio, total, contagem, tribunal, pulados) {
  let dia = inicio;
  let contados = 1;
  let seguranca = 0;
  while (contados < total && seguranca < 5000) {
    dia = somarDias(dia, 1);
    seguranca++;
    // Em dias corridos, só o recesso deixa de contar
    const motivo = contagem === 'corridos'
      ? (ehRecessoForense(dia) ? 'recesso forense' : null)
      : motivoDeNaoContar(dia, tribunal);
    if (motivo) pulados.push({ data: dia, motivo: motivo });
    else contados++;
  }

  // Vencimento em dia sem expediente (só acontece em dias corridos): passa para o próximo dia útil
  let prorrogadoDe = null;
  const motivoNoVencimento = motivoDeNaoContar(dia, tribunal);
  if (motivoNoVencimento) {
    prorrogadoDe = { data: dia, motivo: motivoNoVencimento };
    pulados.push({ data: dia, motivo: motivoNoVencimento });
    dia = proximoDiaComExpediente(dia, tribunal, pulados);
  }
  return { vencimento: dia, prorrogadoDe: prorrogadoDe };
}

// Prazo interno: volta N dias úteis a partir do fatal.
// Aqui o recesso NÃO é pulado: ele suspende a contagem do prazo, mas você pode trabalhar
// nesses dias. Assim, um prazo que vence em 21/01 tem prazo interno em 19/01, e não em dezembro.
function calcularDataInterna(dataFinal, diasUteisAntes, tribunal) {
  let dia = dataFinal;
  let voltados = 0;
  let seguranca = 0;
  while (voltados < diasUteisAntes && seguranca < 1000) {
    dia = somarDias(dia, -1);
    seguranca++;
    if (!motivoDeNaoSerDiaUtil(dia, tribunal)) voltados++;
  }
  return dia;
}

// Junta dias pulados seguidos com o mesmo motivo: "26/12 a 27/12 · fim de semana"
function agruparDiasPulados(pulados) {
  const jaVistos = {};
  const unicos = pulados.filter(function (item) {
    if (jaVistos[item.data]) return false;
    jaVistos[item.data] = true;
    return true;
  }).sort(function (a, b) { return a.data.localeCompare(b.data); });

  function categoria(motivo) {
    if (motivo === 'recesso forense') return 'recesso';
    if (motivo === 'sábado' || motivo === 'domingo') return 'fim-de-semana';
    return motivo;
  }

  const grupos = [];
  unicos.forEach(function (item) {
    const ultimo = grupos[grupos.length - 1];
    const cat = categoria(item.motivo);
    if (ultimo && ultimo.categoria === cat && somarDias(ultimo.ate, 1) === item.data) {
      ultimo.ate = item.data;
      ultimo.quantidade++;
    } else {
      grupos.push({ de: item.data, ate: item.data, categoria: cat, motivo: item.motivo, quantidade: 1 });
    }
  });

  grupos.forEach(function (grupo) {
    if (grupo.categoria === 'recesso') grupo.rotulo = 'Recesso forense (20/12 a 20/01): a contagem fica suspensa';
    else if (grupo.categoria === 'fim-de-semana') grupo.rotulo = grupo.quantidade > 1 ? 'Fim de semana' : capitalizar(grupo.motivo);
    else grupo.rotulo = capitalizar(grupo.motivo);
  });
  return grupos;
}

// Calcula UM cenário. entrada = { tipoCiencia, dataDisponibilizacao, dataEnvioPortal, dataAberturaPortal,
//   dataCiencia, dias, contagem, emDobro, prazoInternoDias, tribunal }
function calcularCenarioDoPrazo(entrada) {
  const tribunal = entrada.tribunal || '';
  const dias = parseInt(entrada.dias, 10);
  if (!(dias >= 1 && dias <= 999)) return { erro: 'Informe a quantidade de dias do prazo.' };

  const total = entrada.emDobro ? dias * 2 : dias;
  const contagem = entrada.contagem === 'corridos' ? 'corridos' : 'uteis';
  const pulados = [];
  const passos = [];
  const avisos = [];
  let ciencia;
  let nomeDoMarco;

  if (entrada.tipoCiencia === 'dje') {
    if (!ehDataValida(entrada.dataDisponibilizacao)) return { erro: 'Informe a data de disponibilização no DJE.' };
    passos.push({ data: entrada.dataDisponibilizacao, rotulo: 'Disponibilizado no DJE' });
    ciencia = proximoDiaComExpediente(entrada.dataDisponibilizacao, tribunal, pulados);
    passos.push({ data: ciencia, rotulo: 'Considera-se publicado', nota: '1º dia útil seguinte à disponibilização' });
    nomeDoMarco = 'publicação';

  } else if (entrada.tipoCiencia === 'portal') {
    const envio = entrada.dataEnvioPortal;
    if (!ehDataValida(envio)) return { erro: 'Informe a data de envio da intimação no portal.' };
    const automatica = somarDias(envio, DIAS_PARA_CIENCIA_AUTOMATICA);
    passos.push({ data: envio, rotulo: 'Intimação enviada ao portal', nota: 'ciência automática em ' + formatarData(automatica) + ' se não for aberta' });

    const abertura = entrada.dataAberturaPortal;
    if (abertura) {
      if (!ehDataValida(abertura)) return { erro: 'A data em que você abriu a intimação não é válida.' };
      if (abertura < envio) return { erro: 'A data em que você abriu não pode ser antes do envio.' };
    }
    if (abertura && abertura <= automatica) {
      ciencia = abertura;
      passos.push({ data: abertura, rotulo: 'Você abriu a intimação', nota: 'a ciência é neste dia' });
    } else {
      ciencia = automatica;
      passos.push({ data: automatica, rotulo: 'Ciência automática', nota: DIAS_PARA_CIENCIA_AUTOMATICA + ' dias corridos depois do envio' });
      if (abertura) avisos.push('Você abriu a intimação depois dos 10 dias, então vale a ciência automática.');
    }
    nomeDoMarco = 'ciência';

  } else {
    if (!ehDataValida(entrada.dataCiencia)) return { erro: 'Informe a data da ciência.' };
    ciencia = entrada.dataCiencia;
    passos.push({ data: ciencia, rotulo: 'Ciência', nota: 'data informada por você' });
    nomeDoMarco = 'ciência';
  }

  // Ciência (ou abertura) em dia sem expediente: considera feita no 1º dia útil seguinte
  if (entrada.tipoCiencia !== 'dje') {
    const motivo = motivoDeNaoContar(ciencia, tribunal);
    if (motivo) {
      pulados.push({ data: ciencia, motivo: motivo });
      ciencia = proximoDiaComExpediente(ciencia, tribunal, pulados);
      passos.push({ data: ciencia, rotulo: 'Ciência passa para o 1º dia útil', nota: 'a data caiu em dia sem expediente (' + motivo + ')' });
    }
  }

  const inicio = proximoDiaComExpediente(ciencia, tribunal, pulados);
  passos.push({ data: inicio, rotulo: 'Início da contagem', nota: 'dia útil seguinte à ' + nomeDoMarco + ' · conta como dia 1 de ' + total });

  const resultadoDaContagem = contarDiasDoPrazo(inicio, total, contagem, tribunal, pulados);
  if (resultadoDaContagem.prorrogadoDe) {
    passos.push({
      data: resultadoDaContagem.prorrogadoDe.data, rotulo: 'Dia ' + total + ' cai em dia sem expediente',
      nota: resultadoDaContagem.prorrogadoDe.motivo + ' · o vencimento passa para o próximo dia útil'
    });
  }
  const dataFinal = resultadoDaContagem.vencimento;
  passos.push({
    data: dataFinal, rotulo: 'Vencimento (prazo fatal)', destaque: true,
    nota: (resultadoDaContagem.prorrogadoDe ? 'prorrogado para o 1º dia útil' : 'dia ' + total) +
      (entrada.emDobro ? ' · prazo em dobro: 2 × ' + dias : '') +
      ' · ' + (contagem === 'corridos' ? 'dias corridos' : 'dias úteis')
  });

  const diasInternos = Math.max(0, parseInt(entrada.prazoInternoDias, 10) || 0);
  const dataInterna = calcularDataInterna(dataFinal, diasInternos, tribunal);

  if (pulados.some(function (item) { return item.motivo === 'recesso forense'; })) {
    avisos.push('O prazo atravessa o recesso forense (20/12 a 20/01), que suspende a contagem.');
  }
  if (contagem === 'corridos') {
    avisos.push('Contagem em dias corridos: use só quando a lei mandar (ex.: alguns prazos de direito material ou processos penais).');
  }

  return {
    erro: null,
    ciencia: ciencia,
    dataInicio: inicio,
    dataFinal: dataFinal,
    dataInterna: dataInterna,
    diasInternos: diasInternos,
    total: total,
    passos: passos,
    pulados: agruparDiasPulados(pulados),
    avisos: avisos
  };
}

// Cálculo completo. No portal, também calcula a "outra possibilidade".
function calcularPrazo(entrada) {
  const principal = calcularCenarioDoPrazo(entrada);
  if (principal.erro || entrada.tipoCiencia !== 'portal') return principal;

  const automatica = somarDias(entrada.dataEnvioPortal, DIAS_PARA_CIENCIA_AUTOMATICA);
  const abriuDentroDoPrazo = entrada.dataAberturaPortal && entrada.dataAberturaPortal <= automatica;

  if (abriuDentroDoPrazo) {
    // Como seria se você não tivesse aberto
    const semAbrir = calcularCenarioDoPrazo(Object.assign({}, entrada, { dataAberturaPortal: '' }));
    if (!semAbrir.erro) {
      principal.alternativa = {
        titulo: 'Se a intimação não tivesse sido aberta (ciência automática em ' + formatarData(automatica) + ')',
        dataFinal: semAbrir.dataFinal, dataInterna: semAbrir.dataInterna
      };
    }
  } else if (!entrada.dataAberturaPortal) {
    // Ainda não abriu: mostra o que acontece se abrir hoje
    const hoje = hojeTexto();
    if (hoje >= entrada.dataEnvioPortal && hoje < automatica) {
      const abrindoHoje = calcularCenarioDoPrazo(Object.assign({}, entrada, { dataAberturaPortal: hoje }));
      if (!abrindoHoje.erro) {
        principal.alternativa = {
          titulo: 'Se você abrir a intimação hoje (' + formatarData(hoje) + ')',
          dataFinal: abrindoHoje.dataFinal, dataInterna: abrindoHoje.dataInterna
        };
      }
    }
  }
  // Se a outra possibilidade dá o mesmo vencimento, não precisa mostrar
  if (principal.alternativa && principal.alternativa.dataFinal === principal.dataFinal) delete principal.alternativa;
  return principal;
}

// Monta a entrada do cálculo a partir de um prazo salvo
function entradaDoPrazo(prazo) {
  const processo = buscarItem('processos', prazo.processoId);
  return {
    tipoCiencia: prazo.tipoCiencia,
    dataDisponibilizacao: prazo.dataDisponibilizacao,
    dataEnvioPortal: prazo.dataEnvioPortal,
    dataAberturaPortal: prazo.dataAberturaPortal,
    dataCiencia: prazo.dataCiencia,
    dias: prazo.dias,
    contagem: prazo.contagem,
    emDobro: prazo.emDobro,
    prazoInternoDias: prazo.prazoInternoDias,
    tribunal: processo ? processo.tribunal : ''
  };
}

// Depois de mudar feriados ou dias sem expediente: recalcula os prazos ainda não cumpridos.
// Devolve a lista dos que mudaram, para avisar.
function recalcularPrazosAbertos() {
  const mudaram = [];
  dados.prazos.forEach(function (prazo) {
    if (prazo.cumprido) return;
    const resultado = calcularPrazo(entradaDoPrazo(prazo));
    if (resultado.erro) return;
    if (resultado.dataFinal !== prazo.dataFinal || resultado.dataInterna !== prazo.dataInterna) {
      mudaram.push({ descricao: prazo.descricao, antes: prazo.dataFinal, depois: resultado.dataFinal });
      prazo.dataFinal = resultado.dataFinal;
      prazo.dataInterna = resultado.dataInterna;
      prazo.alteradoEm = agoraIso();
    }
  });
  if (mudaram.length > 0) salvarDados();
  return mudaram;
}

// Anos em que há prazo aberto (ou o ano atual) mas nenhum feriado cadastrado
function anosSemFeriadosCadastrados() {
  const anos = {};
  anos[hojeTexto().slice(0, 4)] = true;
  dados.prazos.forEach(function (prazo) {
    if (prazo.cumprido || !prazo.dataFinal) return;
    anos[prazo.dataFinal.slice(0, 4)] = true;
  });
  return Object.keys(anos).sort().filter(function (ano) {
    return !dados.feriados.some(function (feriado) { return feriado.data.slice(0, 4) === ano; });
  });
}


/* ---------- Feriados sugeridos (usados nas Configurações) ---------- */
// Data da Páscoa (algoritmo de Meeus/Jones/Butcher)
function dataDaPascoa(ano) {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mes = Math.floor((h + l - 7 * m + 114) / 31);
  const dia = ((h + l - 7 * m + 114) % 31) + 1;
  return ano + '-' + doisDigitos(mes) + '-' + doisDigitos(dia);
}

// grupo "nacional": feriados de lei federal (vêm marcados)
// grupo "forense": sem expediente em muitos tribunais, mas não em todos (vêm desmarcados)
function feriadosSugeridosDoAno(ano) {
  const pascoa = dataDaPascoa(ano);
  const lista = [
    { data: ano + '-01-01', nome: 'Confraternização Universal', grupo: 'nacional' },
    { data: somarDias(pascoa, -2), nome: 'Sexta-feira Santa', grupo: 'nacional' },
    { data: ano + '-04-21', nome: 'Tiradentes', grupo: 'nacional' },
    { data: ano + '-05-01', nome: 'Dia do Trabalho', grupo: 'nacional' },
    { data: ano + '-09-07', nome: 'Independência do Brasil', grupo: 'nacional' },
    { data: ano + '-10-12', nome: 'Nossa Senhora Aparecida', grupo: 'nacional' },
    { data: ano + '-11-02', nome: 'Finados', grupo: 'nacional' },
    { data: ano + '-11-15', nome: 'Proclamação da República', grupo: 'nacional' },
    { data: ano + '-11-20', nome: 'Dia da Consciência Negra', grupo: 'nacional' },
    { data: ano + '-12-25', nome: 'Natal', grupo: 'nacional' },

    { data: somarDias(pascoa, -48), nome: 'Carnaval (segunda-feira)', grupo: 'forense' },
    { data: somarDias(pascoa, -47), nome: 'Carnaval (terça-feira)', grupo: 'forense' },
    { data: somarDias(pascoa, -4), nome: 'Quarta-feira Santa', grupo: 'forense' },
    { data: somarDias(pascoa, -3), nome: 'Quinta-feira Santa', grupo: 'forense' },
    { data: somarDias(pascoa, 60), nome: 'Corpus Christi', grupo: 'forense' },
    { data: ano + '-08-11', nome: 'Criação dos cursos jurídicos', grupo: 'forense' },
    { data: ano + '-11-01', nome: 'Dia de Todos os Santos', grupo: 'forense' },
    { data: ano + '-12-08', nome: 'Dia da Justiça', grupo: 'forense' }
  ];
  return lista.sort(function (a, b) { return a.data.localeCompare(b.data); });
}


/* =========================================================
   PARTE 2 — A TELA
   ========================================================= */

// Situação do prazo para cores e etiquetas
function situacaoDoPrazo(prazo) {
  if (prazo.cumprido) {
    return { cor: 'salvia', grupo: 'cumprido', texto: 'Cumprido' + (prazo.cumpridoEm ? ' em ' + formatarData(prazo.cumpridoEm).slice(0, 5) : '') };
  }
  const hoje = hojeTexto();
  const dias = diferencaEmDias(hoje, prazo.dataFinal);
  const interno = prazo.dataInterna || prazo.dataFinal;
  if (dias < 0) return { cor: 'vermelho', grupo: 'atencao', texto: 'Venceu há ' + plural(-dias, 'dia', 'dias') };
  if (dias === 0) return { cor: 'vermelho', grupo: 'atencao', texto: 'Vence hoje' };
  if (dias === 1) return { cor: 'vermelho', grupo: 'atencao', texto: 'Vence amanhã' };
  if (interno < hoje) return { cor: 'ambar', grupo: 'atencao', texto: 'Prazo interno passou · fatal em ' + dias + 'd' };
  if (interno === hoje) return { cor: 'ambar', grupo: 'atencao', texto: 'Prazo interno é hoje' };
  if (dias <= 5) return { cor: 'ambar', grupo: 'proximo', texto: 'Em ' + dias + ' dias' };
  return { cor: 'neutra', grupo: 'proximo', texto: 'Em ' + dias + ' dias' };
}

function descreverCienciaDoPrazo(prazo) {
  if (prazo.tipoCiencia === 'dje') return 'DJE disponibilizado em ' + formatarData(prazo.dataDisponibilizacao);
  if (prazo.tipoCiencia === 'portal') {
    return 'Portal: enviado em ' + formatarData(prazo.dataEnvioPortal) +
      (prazo.dataAberturaPortal ? ', aberto em ' + formatarData(prazo.dataAberturaPortal) : ', não aberto');
  }
  return 'Ciência em ' + formatarData(prazo.dataCiencia);
}

registrarTela('prazos', {
  titulo: 'Prazos',
  renderizar: function (container) {
    container.appendChild(criarElemento(
      '<p class="faixa-aviso">' + icone('alerta') + '<span><strong>Confira no sistema do tribunal.</strong> ' +
      'O app calcula pelas regras do CPC e pelos feriados que você cadastrou, mas a conferência final é sempre sua.</span></p>'
    ));

    const anosFaltando = anosSemFeriadosCadastrados();
    if (anosFaltando.length > 0) {
      container.appendChild(criarElemento(
        '<p class="faixa-aviso faixa-ambar">' + icone('calendario') + '<span>Nenhum feriado cadastrado para ' +
        anosFaltando.join(' e ') + '. Sem eles, o cálculo só pula fins de semana e o recesso. ' +
        '<a href="#/configuracoes" class="link-discreto">Cadastrar feriados</a></span></p>'
      ));
    }

    if (dados.processos.length === 0 && dados.prazos.length === 0) {
      const cartao = criarElemento('<section class="cartao"></section>');
      cartao.appendChild(criarEstadoVazio({
        icone: 'relogio',
        titulo: 'Primeiro, cadastre um processo',
        texto: 'Cada prazo fica ligado a um processo. Depois de cadastrar, volte aqui para calcular o primeiro prazo.',
        rotuloBotao: 'Cadastrar processo',
        aoClicar: function () { abrirFormularioDeProcesso(); }
      }));
      container.appendChild(cartao);
      return;
    }

    container.appendChild(criarBarraDeFiltrosDosPrazos());
    container.appendChild(criarElemento('<div id="area-dos-prazos" class="pilha"></div>'));
    desenharListaDePrazos();
  }
});

function criarBarraDeFiltrosDosPrazos() {
  const processosComPrazo = {};
  dados.prazos.forEach(function (prazo) { processosComPrazo[prazo.processoId] = true; });
  if (filtrosDosPrazos.processoId !== 'todos' && !processosComPrazo[filtrosDosPrazos.processoId]) filtrosDosPrazos.processoId = 'todos';
  const opcoesDeProcesso = [{ valor: 'todos', rotulo: 'Todos os processos' }].concat(
    Object.keys(processosComPrazo).map(function (id) { return { valor: id, rotulo: nomeDoProcesso(id) || 'Processo excluído' }; })
  );

  const barra = criarElemento(
    '<section class="barra-filtros">' +
      '<input type="search" id="busca-prazos" placeholder="Buscar prazo ou processo…" aria-label="Buscar prazo" value="' + escaparHtml(filtrosDosPrazos.busca) + '">' +
      (Object.keys(processosComPrazo).length > 1
        ? '<select id="filtro-processo-prazos" aria-label="Filtrar por processo">' + opcoesDeSelect(opcoesDeProcesso, filtrosDosPrazos.processoId) + '</select>'
        : '') +
      '<label class="interruptor interruptor-compacto"><input type="checkbox" id="mostrar-cumpridos"' + (filtrosDosPrazos.mostrarCumpridos ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Mostrar cumpridos</span></label>' +
      '<button type="button" class="botao botao-primario" id="botao-novo-prazo">' + icone('mais') + 'Novo prazo</button>' +
    '</section>'
  );

  barra.querySelector('#busca-prazos').addEventListener('input', function (evento) {
    filtrosDosPrazos.busca = evento.target.value;
    desenharListaDePrazos();
  });
  const filtroProcesso = barra.querySelector('#filtro-processo-prazos');
  if (filtroProcesso) {
    filtroProcesso.addEventListener('change', function (evento) {
      filtrosDosPrazos.processoId = evento.target.value;
      desenharListaDePrazos();
    });
  }
  barra.querySelector('#mostrar-cumpridos').addEventListener('change', function (evento) {
    filtrosDosPrazos.mostrarCumpridos = evento.target.checked;
    desenharListaDePrazos();
  });
  barra.querySelector('#botao-novo-prazo').addEventListener('click', function () { abrirFormularioDePrazo(); });
  return barra;
}

function desenharListaDePrazos() {
  const area = document.getElementById('area-dos-prazos');
  if (!area) return;
  area.innerHTML = '';

  if (dados.prazos.length === 0) {
    const cartao = criarElemento('<section class="cartao"></section>');
    cartao.appendChild(criarEstadoVazio({
      icone: 'relogio',
      titulo: 'Nenhum prazo cadastrado',
      texto: 'Informe a publicação ou intimação e a quantidade de dias: o app calcula o vencimento e mostra o passo a passo.',
      rotuloBotao: 'Calcular primeiro prazo',
      aoClicar: function () { abrirFormularioDePrazo(); }
    }));
    area.appendChild(cartao);
    return;
  }

  const filtrados = dados.prazos.filter(function (prazo) {
    if (filtrosDosPrazos.processoId !== 'todos' && prazo.processoId !== filtrosDosPrazos.processoId) return false;
    if (filtrosDosPrazos.busca && !textoContem(prazo.descricao + ' ' + nomeDoProcesso(prazo.processoId), filtrosDosPrazos.busca)) return false;
    return true;
  }).sort(function (a, b) {
    return String(a.dataFinal).localeCompare(String(b.dataFinal));
  });

  const grupos = { atencao: [], proximo: [], cumprido: [] };
  filtrados.forEach(function (prazo) { grupos[situacaoDoPrazo(prazo).grupo].push(prazo); });
  grupos.cumprido.reverse(); // cumpridos: mais recentes primeiro

  const secoes = [
    { chave: 'atencao', titulo: 'Precisa de atenção', vazio: null },
    { chave: 'proximo', titulo: 'Próximos', vazio: null },
    { chave: 'cumprido', titulo: 'Cumpridos', vazio: null }
  ];

  let mostrouAlgo = false;
  secoes.forEach(function (secao) {
    if (secao.chave === 'cumprido' && !filtrosDosPrazos.mostrarCumpridos) return;
    const lista = grupos[secao.chave];
    if (lista.length === 0) return;
    mostrouAlgo = true;
    const bloco = criarElemento(
      '<section class="cartao">' +
        '<div class="cartao-cabecalho"><h2 class="cartao-titulo">' + secao.titulo + '</h2>' +
        '<span class="texto-suave texto-pequeno">' + plural(lista.length, 'prazo', 'prazos') + '</span></div>' +
        '<div class="lista-prazos"></div>' +
      '</section>'
    );
    const listaElemento = bloco.querySelector('.lista-prazos');
    lista.forEach(function (prazo) { listaElemento.appendChild(criarCartaoDePrazo(prazo)); });
    listaElemento.addEventListener('click', cliqueNaListaDePrazos);
    listaElemento.addEventListener('change', cliqueNaListaDePrazos);
    area.appendChild(bloco);
  });

  if (!mostrouAlgo) {
    const escondidos = grupos.cumprido.length;
    area.appendChild(criarElemento('<p class="aviso-filtro">' + icone('informacao') +
      (escondidos > 0 && !filtrosDosPrazos.mostrarCumpridos
        ? 'Todos os prazos estão cumpridos. Ligue "Mostrar cumpridos" para vê-los.'
        : 'Nenhum prazo com esses filtros.') + '</p>'));
  }
}

function criarCartaoDePrazo(prazo) {
  const situacao = situacaoDoPrazo(prazo);
  const data = textoParaData(prazo.dataFinal);
  const dias = parseInt(prazo.dias, 10) || 0;

  return criarElemento(
    '<article class="prazo prazo-' + situacao.cor + (prazo.cumprido ? ' cumprido' : '') + '" data-id="' + prazo.id + '">' +
      '<div class="prazo-data" title="Prazo fatal">' +
        '<span class="prazo-dia">' + doisDigitos(data.getDate()) + '</span>' +
        '<span class="prazo-mes">' + NOMES_DOS_MESES[data.getMonth()].slice(0, 3) + '</span>' +
        '<span class="prazo-semana">' + NOMES_CURTOS_DOS_DIAS[data.getDay()] + '</span>' +
      '</div>' +
      '<div class="prazo-corpo">' +
        '<div class="cartao-tarefa-etiquetas">' +
          '<span class="etiqueta etiqueta-' + situacao.cor + '">' + escaparHtml(situacao.texto) + '</span>' +
          '<span class="etiqueta etiqueta-neutra">' + dias + (prazo.contagem === 'corridos' ? ' dias corridos' : ' dias úteis') + (prazo.emDobro ? ' · em dobro' : '') + '</span>' +
        '</div>' +
        '<h3 class="prazo-titulo">' + escaparHtml(prazo.descricao || 'Prazo') + '</h3>' +
        '<span class="vinculo">' + icone('balanca') + '<span class="sensivel">' + escaparHtml(nomeDoProcesso(prazo.processoId) || 'Processo excluído') + '</span></span>' +
        '<p class="prazo-datas">' +
          '<span><strong>Fatal:</strong> ' + formatarDataComDia(prazo.dataFinal) + '</span>' +
          (prazo.dataInterna && prazo.dataInterna !== prazo.dataFinal ? '<span><strong>Interno:</strong> ' + formatarDataComDia(prazo.dataInterna) + '</span>' : '') +
          '<span class="texto-suave">' + escaparHtml(descreverCienciaDoPrazo(prazo)) + '</span>' +
        '</p>' +
      '</div>' +
      '<div class="prazo-acoes">' +
        '<label class="caixa-cumprido"><input type="checkbox" class="marcador" data-acao="cumprir"' + (prazo.cumprido ? ' checked' : '') + '><span>Cumprido</span></label>' +
        '<div class="acoes-pequenas">' +
          '<button type="button" class="botao-mini" data-acao="calculo" title="Ver o passo a passo do cálculo" aria-label="Ver cálculo">' + icone('informacao') + '</button>' +
          '<button type="button" class="botao-mini" data-acao="editar" title="Editar" aria-label="Editar prazo">' + icone('editar') + '</button>' +
          '<button type="button" class="botao-mini perigo" data-acao="excluir" title="Excluir" aria-label="Excluir prazo">' + icone('lixeira') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>'
  );
}

function cliqueNaListaDePrazos(evento) {
  const alvo = evento.target.closest('[data-acao]');
  if (!alvo) return;
  const acao = alvo.dataset.acao;
  // A caixa "cumprido" responde ao "change"; os botões, ao "click"
  if ((acao === 'cumprir') !== (evento.type === 'change')) return;
  const prazo = buscarItem('prazos', alvo.closest('[data-id]').dataset.id);
  if (!prazo) return;

  if (acao === 'cumprir') marcarPrazoCumprido(prazo, alvo.checked);
  if (acao === 'calculo') mostrarCalculoDoPrazo(prazo);
  if (acao === 'editar') abrirFormularioDePrazo(prazo);
  if (acao === 'excluir') excluirPrazo(prazo);
}

function marcarPrazoCumprido(prazo, cumprido) {
  atualizarItem('prazos', prazo.id, { cumprido: cumprido, cumpridoEm: cumprido ? hojeTexto() : null });
  mostrarAviso(cumprido ? 'Prazo cumprido. Mais um!' : 'Prazo reaberto', cumprido ? 'sucesso' : 'info');
  atualizarTela();
}

function excluirPrazo(prazo) {
  confirmar('O prazo "' + (prazo.descricao || 'sem descrição') + '" será excluído. Isso não pode ser desfeito.', {
    titulo: 'Excluir prazo?', rotuloConfirmar: 'Excluir', perigo: true
  }).then(function (confirmou) {
    if (!confirmou) return;
    removerItem('prazos', prazo.id);
    mostrarAviso('Prazo excluído');
    atualizarTela();
  });
}


/* ---------- Passo a passo do cálculo ---------- */
function htmlDoResultadoDoPrazo(resultado) {
  if (resultado.erro) {
    return '<div class="resultado-prazo resultado-vazio">' + icone('informacao') + '<span>' + escaparHtml(resultado.erro) + '</span></div>';
  }

  // Linha do tempo: marcos do cálculo + dias pulados, em ordem de data
  const linhas = resultado.passos.map(function (passo, posicao) {
    return { data: passo.data, ordem: posicao, tipo: 'passo', passo: passo };
  }).concat(resultado.pulados.map(function (grupo) {
    return { data: grupo.de, ordem: 500, tipo: 'pulado', grupo: grupo };
  })).sort(function (a, b) {
    if (a.data !== b.data) return a.data.localeCompare(b.data);
    return a.ordem - b.ordem;
  });

  const itens = linhas.map(function (linha) {
    if (linha.tipo === 'pulado') {
      const grupo = linha.grupo;
      const periodo = grupo.de === grupo.ate
        ? formatarDataComDia(grupo.de)
        : formatarData(grupo.de).slice(0, 5) + ' a ' + formatarData(grupo.ate);
      return '<li class="passo passo-pulado"><span class="passo-data">' + periodo + '</span>' +
        '<span class="passo-texto"><span>Não conta: ' + escaparHtml(grupo.rotulo) + '</span>' +
        (grupo.quantidade > 1 ? '<small>' + grupo.quantidade + ' dias</small>' : '') + '</span></li>';
    }
    const passo = linha.passo;
    return '<li class="passo' + (passo.destaque ? ' passo-destaque' : '') + '"><span class="passo-data">' + formatarDataComDia(passo.data) + '</span>' +
      '<span class="passo-texto"><strong>' + escaparHtml(passo.rotulo) + '</strong>' +
      (passo.nota ? '<small>' + escaparHtml(passo.nota) + '</small>' : '') + '</span></li>';
  }).join('');

  const alternativa = resultado.alternativa
    ? '<div class="resultado-alternativa">' + icone('informacao') + '<div><strong>Outra possibilidade</strong>' +
      '<span>' + escaparHtml(resultado.alternativa.titulo) + ': fatal em ' + formatarDataComDia(resultado.alternativa.dataFinal) +
      ', interno em ' + formatarDataComDia(resultado.alternativa.dataInterna) + '.</span></div></div>'
    : '';

  const avisos = resultado.avisos.map(function (aviso) {
    return '<li>' + icone('alerta') + '<span>' + escaparHtml(aviso) + '</span></li>';
  }).join('');

  return '<div class="resultado-prazo">' +
    '<div class="resultado-principal">' +
      '<div><span class="resultado-rotulo">Prazo fatal</span><strong class="resultado-data">' + formatarDataPorExtenso(resultado.dataFinal) + '</strong></div>' +
      '<div><span class="resultado-rotulo">Prazo interno' + (resultado.diasInternos ? ' (' + plural(resultado.diasInternos, 'dia útil', 'dias úteis') + ' antes)' : '') + '</span>' +
        '<strong>' + formatarDataPorExtenso(resultado.dataInterna) + '</strong></div>' +
    '</div>' +
    alternativa +
    '<details class="passo-a-passo" open><summary>Passo a passo do cálculo</summary><ol class="linha-do-tempo">' + itens + '</ol></details>' +
    (avisos ? '<ul class="avisos-do-calculo">' + avisos + '</ul>' : '') +
    '<p class="texto-ajuda">' + icone('informacao') + ' ' + AVISO_CONFIRA_NO_TRIBUNAL + '</p>' +
  '</div>';
}

function mostrarCalculoDoPrazo(prazo) {
  const resultado = calcularPrazo(entradaDoPrazo(prazo));
  const mudou = !resultado.erro && !prazo.cumprido && resultado.dataFinal !== prazo.dataFinal;
  const processo = buscarItem('processos', prazo.processoId);

  const conteudo = criarElemento(
    '<div class="pilha">' +
      '<p class="texto-suave">' + escaparHtml(prazo.descricao || 'Prazo') + ' · <span class="sensivel">' + escaparHtml(nomeDoProcesso(prazo.processoId)) + '</span>' +
        (processo && processo.tribunal ? ' · ' + escaparHtml(processo.tribunal) : '') + '</p>' +
      (mudou ? '<p class="faixa-aviso faixa-ambar">' + icone('alerta') + '<span>Com os feriados cadastrados agora, o vencimento mudou de ' +
        formatarData(prazo.dataFinal) + ' para ' + formatarData(resultado.dataFinal) + '.</span></p>' : '') +
      htmlDoResultadoDoPrazo(resultado) +
    '</div>'
  );

  const botoes = [{ rotulo: 'Fechar', estilo: 'secundario' }];
  if (mudou) {
    botoes.push({
      rotulo: 'Atualizar o prazo', estilo: 'primario',
      aoClicar: function () {
        atualizarItem('prazos', prazo.id, { dataFinal: resultado.dataFinal, dataInterna: resultado.dataInterna });
        mostrarAviso('Prazo atualizado');
        atualizarTela();
      }
    });
  }
  abrirJanela({ titulo: 'Cálculo do prazo', conteudo: conteudo, botoes: botoes, largo: true });
}


/* ---------- Formulário (novo prazo / editar) ---------- */
// valoresIniciais: { processoId } quando o prazo é criado a partir de um processo
function abrirFormularioDePrazo(prazoExistente, valoresIniciais) {
  if (dados.processos.length === 0) {
    confirmar('Cada prazo fica ligado a um processo, e ainda não há nenhum cadastrado. Quer cadastrar agora?', {
      titulo: 'Cadastre um processo primeiro', rotuloConfirmar: 'Cadastrar processo'
    }).then(function (sim) { if (sim) abrirFormularioDeProcesso(); });
    return;
  }

  const prazo = Object.assign({
    tipoCiencia: 'dje', contagem: 'uteis', emDobro: false,
    prazoInternoDias: dados.configuracoes.prazoInternoDiasUteis
  }, valoresIniciais || {}, prazoExistente || {});
  const editando = !!prazoExistente;

  const processosAtivos = dados.processos.filter(function (p) { return p.status !== 'arquivado' || p.id === prazo.processoId; });
  const opcoesDeProcesso = [{ valor: '', rotulo: 'Escolha o processo…' }].concat(processosAtivos.map(function (p) {
    return { valor: p.id, rotulo: nomeDoProcesso(p.id) };
  }));
  const sugestoes = PRAZOS_COMUNS.map(function (item) {
    return '<option value="' + escaparHtml(item[0]) + '">' + item[1] + ' dias</option>';
  }).join('');

  const formulario = criarElemento(
    '<form class="formulario" novalidate>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Processo</span>' +
        '<select name="processoId" required>' + opcoesDeSelect(opcoesDeProcesso, prazo.processoId) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Descrição</span>' +
        '<input type="text" name="descricao" required maxlength="120" list="sugestoes-de-prazo" placeholder="Ex.: Contestação" value="' + escaparHtml(prazo.descricao) + '">' +
        '<datalist id="sugestoes-de-prazo">' + sugestoes + '</datalist></label>' +
      '<label class="campo"><span class="campo-rotulo">Quantidade de dias</span>' +
        '<input type="number" name="dias" required min="1" max="999" step="1" inputmode="numeric" placeholder="15" value="' + escaparHtml(prazo.dias) + '"></label>' +
      '<label class="campo"><span class="campo-rotulo">Contagem</span>' +
        '<select name="contagem">' + opcoesDeSelect(Object.keys(TIPOS_DE_CONTAGEM).map(function (k) { return { valor: k, rotulo: TIPOS_DE_CONTAGEM[k] }; }), prazo.contagem) + '</select></label>' +
      '<label class="campo"><span class="campo-rotulo">Prazo interno (dias úteis antes do fatal)</span>' +
        '<input type="number" name="prazoInternoDias" min="0" max="30" step="1" inputmode="numeric" value="' + escaparHtml(prazo.prazoInternoDias) + '"></label>' +
      '<label class="interruptor ocupa-tudo"><input type="checkbox" name="emDobro"' + (prazo.emDobro ? ' checked' : '') + '>' +
        '<span class="interruptor-trilho"></span><span>Prazo em dobro <span class="texto-suave texto-pequeno">(Fazenda Pública, Defensoria, MP, litisconsortes com advogados diferentes em autos físicos)</span></span></label>' +
      '<label class="campo ocupa-tudo"><span class="campo-rotulo">Como você foi intimada?</span>' +
        '<select name="tipoCiencia">' + opcoesDeSelect(Object.keys(TIPOS_DE_CIENCIA).map(function (k) { return { valor: k, rotulo: TIPOS_DE_CIENCIA[k] }; }), prazo.tipoCiencia) + '</select></label>' +

      '<div class="ocupa-tudo formulario" data-ciencia="dje">' +
        '<label class="campo"><span class="campo-rotulo">Data de disponibilização no DJE</span>' +
          '<input type="date" name="dataDisponibilizacao" value="' + (prazo.dataDisponibilizacao || '') + '"></label>' +
        '<p class="texto-ajuda">É a data que aparece como "disponibilizado em". A publicação é no dia útil seguinte.</p>' +
      '</div>' +
      '<div class="ocupa-tudo formulario" data-ciencia="portal">' +
        '<label class="campo"><span class="campo-rotulo">Data de envio ao portal</span>' +
          '<input type="date" name="dataEnvioPortal" value="' + (prazo.dataEnvioPortal || '') + '"></label>' +
        '<label class="campo"><span class="campo-rotulo">Data em que você abriu (se abriu)</span>' +
          '<input type="date" name="dataAberturaPortal" value="' + (prazo.dataAberturaPortal || '') + '"></label>' +
        '<p class="texto-ajuda ocupa-tudo">Se não abrir, a ciência é automática 10 dias corridos depois do envio. O app mostra as duas possibilidades.</p>' +
      '</div>' +
      '<div class="ocupa-tudo formulario" data-ciencia="outro">' +
        '<label class="campo"><span class="campo-rotulo">Data da ciência</span>' +
          '<input type="date" name="dataCiencia" value="' + (prazo.dataCiencia || '') + '"></label>' +
      '</div>' +

      '<div class="ocupa-tudo" data-previa></div>' +
    '</form>'
  );

  const campos = formulario.elements;
  const previa = formulario.querySelector('[data-previa]');
  let ultimoResultado = null;

  // Ao escolher uma descrição conhecida, preenche os dias (se ainda estiver vazio ou com o valor sugerido antes)
  let diasSugeridos = null;
  campos.descricao.addEventListener('input', function () {
    const conhecido = PRAZOS_COMUNS.find(function (item) { return normalizarTexto(item[0]) === normalizarTexto(campos.descricao.value); });
    if (conhecido && (!campos.dias.value || Number(campos.dias.value) === diasSugeridos)) {
      campos.dias.value = conhecido[1];
      diasSugeridos = conhecido[1];
    }
  });

  function mostrarCamposDaCiencia() {
    formulario.querySelectorAll('[data-ciencia]').forEach(function (bloco) {
      bloco.hidden = bloco.dataset.ciencia !== campos.tipoCiencia.value;
    });
  }

  function atualizarPrevia() {
    const valores = lerFormulario(formulario);
    const processo = buscarItem('processos', valores.processoId);
    valores.tribunal = processo ? processo.tribunal : '';
    ultimoResultado = calcularPrazo(valores);
    previa.innerHTML = htmlDoResultadoDoPrazo(ultimoResultado);
  }

  formulario.addEventListener('input', atualizarPrevia);
  formulario.addEventListener('change', function () { mostrarCamposDaCiencia(); atualizarPrevia(); });
  formulario.addEventListener('submit', function (evento) { evento.preventDefault(); });
  mostrarCamposDaCiencia();
  atualizarPrevia();

  abrirJanela({
    titulo: editando ? 'Editar prazo' : 'Novo prazo',
    conteudo: formulario,
    largo: true,
    botoes: [
      { rotulo: 'Cancelar', estilo: 'secundario' },
      {
        rotulo: editando ? 'Salvar' : 'Salvar prazo',
        estilo: 'primario',
        aoClicar: function () { return salvarFormularioDePrazo(formulario, prazoExistente, ultimoResultado); }
      }
    ]
  });
}

function salvarFormularioDePrazo(formulario, prazoExistente, resultado) {
  if (!formulario.reportValidity()) return false;
  if (!resultado || resultado.erro) {
    mostrarAviso(resultado ? resultado.erro : 'Confira os dados do prazo.', 'erro');
    return false;
  }
  const valores = lerFormulario(formulario);
  const tipo = valores.tipoCiencia;

  const campos = {
    espaco: 'escritorio',
    processoId: valores.processoId,
    descricao: valores.descricao,
    dias: parseInt(valores.dias, 10),
    tipoCiencia: tipo,
    // Guarda só as datas do tipo escolhido
    dataDisponibilizacao: tipo === 'dje' ? valores.dataDisponibilizacao : null,
    dataEnvioPortal: tipo === 'portal' ? valores.dataEnvioPortal : null,
    dataAberturaPortal: tipo === 'portal' ? (valores.dataAberturaPortal || null) : null,
    dataCiencia: tipo === 'outro' ? valores.dataCiencia : null,
    contagem: valores.contagem,
    emDobro: valores.emDobro,
    prazoInternoDias: Math.max(0, parseInt(valores.prazoInternoDias, 10) || 0),
    dataFinal: resultado.dataFinal,
    dataInterna: resultado.dataInterna
  };

  if (prazoExistente) {
    atualizarItem('prazos', prazoExistente.id, campos);
    mostrarAviso('Prazo salvo');
  } else {
    campos.cumprido = false;
    campos.cumpridoEm = null;
    adicionarItem('prazos', campos);
    mostrarAviso('Prazo salvo: vence em ' + formatarData(resultado.dataFinal));
  }
  atualizarTela();
  return true;
}
