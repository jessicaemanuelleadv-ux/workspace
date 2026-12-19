/* =========================================================
   utilidades.js — funções de apoio usadas por todo o app
   Datas, dinheiro, dias úteis, textos, ícones e pedaços de tela.
   Este é o PRIMEIRO script carregado: não depende de nenhum outro.
   ========================================================= */


/* ---------- Registro das telas ---------- */
// Cada arquivo de tela (hoje.js, tarefas.js...) se registra aqui.
// Depois o app.js procura a tela pelo id e chama renderizar(container).
const Telas = {};

function registrarTela(idDaTela, definicao) {
  Telas[idDaTela] = definicao;
}


/* ---------- Identificadores ---------- */
// Cria um código único para cada item. Ex.: "tarefa-lx3k9a-4f8e2b"
function gerarId(prefixo) {
  const tempo = Date.now().toString(36);
  const sorteio = Math.random().toString(36).slice(2, 8);
  return (prefixo || 'item') + '-' + tempo + '-' + sorteio;
}


/* ---------- Datas ---------- */
// REGRA DO APP: datas do calendário ficam guardadas como texto "aaaa-mm-dd".
// Nunca use new Date("aaaa-mm-dd") direto: o navegador entende como meia-noite
// em Londres, e no Brasil a data aparece um dia antes. Use as funções abaixo.

const NOMES_DOS_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho',
  'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const NOMES_DOS_DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira',
  'quinta-feira', 'sexta-feira', 'sábado'];
const NOMES_CURTOS_DOS_DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

function doisDigitos(numero) {
  return String(numero).padStart(2, '0');
}

// Date → "aaaa-mm-dd" (usando o horário local)
function dataParaTexto(data) {
  return data.getFullYear() + '-' + doisDigitos(data.getMonth() + 1) + '-' + doisDigitos(data.getDate());
}

// "aaaa-mm-dd" → Date ao meio-dia local (meio-dia evita qualquer problema de fuso)
function textoParaData(texto) {
  const partes = texto.split('-').map(Number);
  return new Date(partes[0], partes[1] - 1, partes[2], 12, 0, 0);
}

function hojeTexto() {
  return dataParaTexto(new Date());
}

function ehDataValida(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto || '')) return false;
  return dataParaTexto(textoParaData(texto)) === texto; // recusa 31/02, por exemplo
}

// "2026-12-19" → "19/12/2026"
function formatarData(texto) {
  if (!texto) return '';
  const partes = texto.split('-');
  return partes[2] + '/' + partes[1] + '/' + partes[0];
}

// "19/12/2026" → "2026-12-19" (ou null se for inválida)
function lerDataBrasileira(texto) {
  const partes = String(texto || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!partes) return null;
  const resultado = partes[3] + '-' + doisDigitos(partes[2]) + '-' + doisDigitos(partes[1]);
  return ehDataValida(resultado) ? resultado : null;
}

// "2026-12-19" → "Sábado, 19 de dezembro de 2026"
function formatarDataPorExtenso(texto, mostrarAno) {
  const data = textoParaData(texto);
  let resultado = NOMES_DOS_DIAS[data.getDay()] + ', ' + data.getDate() + ' de ' + NOMES_DOS_MESES[data.getMonth()];
  if (mostrarAno !== false) resultado += ' de ' + data.getFullYear();
  return capitalizar(resultado);
}

function somarDias(texto, quantidade) {
  const data = textoParaData(texto);
  data.setDate(data.getDate() + quantidade);
  return dataParaTexto(data);
}

// Quantos dias de "dataInicial" até "dataFinal" (negativo se já passou)
function diferencaEmDias(dataInicial, dataFinal) {
  const umDia = 24 * 60 * 60 * 1000;
  return Math.round((textoParaData(dataFinal) - textoParaData(dataInicial)) / umDia);
}

// 0 = domingo, 1 = segunda ... 6 = sábado
function diaDaSemana(texto) {
  return textoParaData(texto).getDay();
}

// Segunda-feira da semana da data
function inicioDaSemana(texto) {
  const dia = diaDaSemana(texto);
  const recuo = dia === 0 ? 6 : dia - 1;
  return somarDias(texto, -recuo);
}

// Texto curto para prazos: "Atrasada 2d", "Hoje", "Amanhã", "Em 5d"
function descreverVencimento(texto) {
  const dias = diferencaEmDias(hojeTexto(), texto);
  if (dias < 0) return { texto: 'Atrasada ' + (-dias) + 'd', nivel: 'atrasado' };
  if (dias === 0) return { texto: 'Hoje', nivel: 'hoje' };
  if (dias === 1) return { texto: 'Amanhã', nivel: 'amanha' };
  return { texto: 'Em ' + dias + 'd', nivel: dias <= 7 ? 'proximo' : 'futuro' };
}


// Selo colorido de prazo para tarefas: "Atrasada 2d" (vermelho), "Hoje"/"Amanhã" (âmbar) ou a data
function seloDeVencimento(prazo) {
  const vencimento = descreverVencimento(prazo);
  const cores = { atrasado: 'vermelho', hoje: 'ambar', amanha: 'ambar', proximo: 'neutra', futuro: 'neutra' };
  const texto = (vencimento.nivel === 'proximo' || vencimento.nivel === 'futuro')
    ? formatarData(prazo).slice(0, 5)
    : vencimento.texto;
  return '<span class="etiqueta etiqueta-' + cores[vencimento.nivel] + '" title="Prazo: ' + formatarData(prazo) + '">' +
    icone('relogio') + texto + '</span>';
}

// Quantos dias faltam para uma data que se repete todo ano ("mm-dd"), como um aniversário
function diasAteDataAnual(diaMes) {
  const hoje = hojeTexto();
  const ano = Number(hoje.slice(0, 4));
  function dataNoAno(anoDesejado) {
    let texto = anoDesejado + '-' + diaMes;
    if (!ehDataValida(texto)) texto = anoDesejado + '-02-28'; // 29/02 em ano que não é bissexto
    return texto;
  }
  let proxima = dataNoAno(ano);
  if (proxima < hoje) proxima = dataNoAno(ano + 1);
  return diferencaEmDias(hoje, proxima);
}

// "Dezembro de 2026"
function nomeDoMesComAno(ano, mes) {
  return capitalizar(NOMES_DOS_MESES[mes - 1]) + ' de ' + ano;
}

// "2027-01-31" + 1 mês → "2027-02-28" (se o dia não existir, usa o último dia do mês)
function somarMeses(texto, quantidade) {
  const partes = texto.split('-').map(Number);
  const indiceDoMes = partes[1] - 1 + quantidade;
  const ano = partes[0] + Math.floor(indiceDoMes / 12);
  const mes = ((indiceDoMes % 12) + 12) % 12;
  const ultimoDiaDoMes = new Date(ano, mes + 1, 0).getDate();
  return ano + '-' + doisDigitos(mes + 1) + '-' + doisDigitos(Math.min(partes[2], ultimoDiaDoMes));
}

// "2026-12-17" → "qui, 17/12/2026"
function formatarDataComDia(texto) {
  if (!texto) return '';
  return NOMES_CURTOS_DOS_DIAS[diaDaSemana(texto)] + ', ' + formatarData(texto);
}


/* ---------- Dias úteis ---------- */
// Base para o cálculo de prazos (a regra completa do CPC fica em prazos.js, etapa 3).

function ehFimDeSemana(texto) {
  const dia = diaDaSemana(texto);
  return dia === 0 || dia === 6;
}

// Recesso forense: de 20/12 a 20/01 (art. 220 do CPC)
function ehRecessoForense(texto) {
  const mes = Number(texto.slice(5, 7));
  const dia = Number(texto.slice(8, 10));
  return (mes === 12 && dia >= 20) || (mes === 1 && dia <= 20);
}

// Diz por que a data NÃO é dia útil (ou null se for dia útil).
// "tribunal" é opcional: dias sem expediente podem valer só para um tribunal.
function motivoDeNaoSerDiaUtil(texto, tribunal) {
  if (ehFimDeSemana(texto)) return diaDaSemana(texto) === 0 ? 'domingo' : 'sábado';

  const feriado = (dados.feriados || []).find(function (item) { return item.data === texto; });
  if (feriado) return 'feriado: ' + feriado.nome;

  const semExpediente = (dados.diasSemExpediente || []).find(function (item) {
    const valeParaTodos = !item.tribunal || item.tribunal === 'todos';
    // Compara sem ligar para maiúsculas, acentos e espaços ("TJ-SP" = "tjsp")
    const mesmoTribunal = !!tribunal && normalizarTexto(item.tribunal).replace(/[^a-z0-9]/g, '') === normalizarTexto(tribunal).replace(/[^a-z0-9]/g, '');
    return item.data === texto && (valeParaTodos || mesmoTribunal);
  });
  if (semExpediente) return 'sem expediente: ' + semExpediente.motivo;

  return null;
}

function ehDiaUtil(texto, tribunal) {
  return motivoDeNaoSerDiaUtil(texto, tribunal) === null;
}

function proximoDiaUtil(texto, tribunal) {
  let data = somarDias(texto, 1);
  while (!ehDiaUtil(data, tribunal)) data = somarDias(data, 1);
  return data;
}


/* ---------- Dinheiro e números ---------- */
const formatadorDeDinheiro = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

// 1250 → "R$ 1.250,00"
function formatarDinheiro(valor) {
  return formatadorDeDinheiro.format(Number(valor) || 0);
}

// "R$ 1.250,00", "1250,5", "1.250" ou 1250 → número
function lerDinheiro(texto) {
  if (typeof texto === 'number') return texto;
  let limpo = String(texto || '').replace(/[^\d,.-]/g, '');
  if (limpo.includes(',')) {
    limpo = limpo.replace(/\./g, '').replace(',', '.');      // formato brasileiro
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(limpo)) {
    limpo = limpo.replace(/\./g, '');                         // "1.250" = mil duzentos e cinquenta
  }
  const numero = parseFloat(limpo);
  return isNaN(numero) ? 0 : Math.round(numero * 100) / 100;
}

function formatarNumero(valor, casasDecimais) {
  const casas = casasDecimais || 0;
  return (Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
}

function formatarPorcentagem(valor, casasDecimais) {
  return formatarNumero(valor, casasDecimais) + '%';
}


/* ---------- Textos ---------- */
// Evita que um texto digitado (ex.: "<b>") vire código na tela. Use SEMPRE ao montar HTML.
function escaparHtml(texto) {
  const trocas = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  return String(texto === undefined || texto === null ? '' : texto).replace(/[&<>"']/g, function (letra) {
    return trocas[letra];
  });
}

function capitalizar(texto) {
  return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : '';
}

function primeiroNome(nomeCompleto) {
  return String(nomeCompleto || '').trim().split(/\s+/)[0];
}

function iniciais(nomeCompleto) {
  const partes = String(nomeCompleto || '').trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '';
  const primeira = partes[0].charAt(0);
  const ultima = partes.length > 1 ? partes[partes.length - 1].charAt(0) : '';
  return (primeira + ultima).toUpperCase();
}

function saudacaoDoHorario() {
  const hora = new Date().getHours();
  if (hora >= 5 && hora < 12) return 'Bom dia';
  if (hora >= 12 && hora < 18) return 'Boa tarde';
  return 'Boa noite';
}

// "1 registro" / "3 registros"
function plural(quantidade, singular, formaPlural) {
  return quantidade + ' ' + (quantidade === 1 ? singular : formaPlural);
}

// Compara textos sem ligar para maiúsculas e acentos ("Açúcar" encontra "acucar")
function normalizarTexto(texto) {
  return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function textoContem(texto, busca) {
  return normalizarTexto(texto).indexOf(normalizarTexto(busca)) !== -1;
}

// Só aceita links que começam com http:// ou https:// (segurança)
function ehLinkSeguro(endereco) {
  return /^https?:\/\/\S+$/i.test(String(endereco || '').trim());
}

/* ---------- Número do processo (padrão CNJ) ---------- */
// Formato: NNNNNNN-DD.AAAA.J.TR.OOOO (20 números)
// Vai colocando os pontos e o traço enquanto a pessoa digita.
function formatarNumeroCnj(texto) {
  const numeros = String(texto || '').replace(/\D/g, '').slice(0, 20);
  const pedacos = [[0, 7, ''], [7, 9, '-'], [9, 13, '.'], [13, 14, '.'], [14, 16, '.'], [16, 20, '.']];
  let resultado = '';
  pedacos.forEach(function (pedaco) {
    if (numeros.length > pedaco[0]) resultado += pedaco[2] + numeros.slice(pedaco[0], pedaco[1]);
  });
  return resultado;
}

// Confere o dígito verificador (DD) do número CNJ. Devolve true, false ou null (incompleto).
function conferirNumeroCnj(texto) {
  const numeros = String(texto || '').replace(/\D/g, '');
  if (numeros.length !== 20) return null;
  const digitoInformado = Number(numeros.slice(7, 9));
  const base = numeros.slice(0, 7) + numeros.slice(9) + '00';
  let resto = 0;
  for (let i = 0; i < base.length; i++) resto = (resto * 10 + Number(base[i])) % 97;
  return 98 - resto === digitoInformado;
}

// Descobre o tribunal pelo número (segmento J e TR). Ex.: ...8.26... → "TJSP"
const ESTADOS_NA_ORDEM_DO_CNJ = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DFT', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA',
  'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SE', 'SP', 'TO'];
function tribunalPeloNumeroCnj(texto) {
  const numeros = String(texto || '').replace(/\D/g, '');
  if (numeros.length < 16) return '';
  const justica = numeros.charAt(13);
  const regiao = Number(numeros.slice(14, 16));
  if (justica === '8' && ESTADOS_NA_ORDEM_DO_CNJ[regiao - 1]) return 'TJ' + ESTADOS_NA_ORDEM_DO_CNJ[regiao - 1];
  if (justica === '4' && regiao >= 1 && regiao <= 6) return 'TRF' + regiao;
  if (justica === '5' && regiao >= 1 && regiao <= 24) return 'TRT' + regiao;
  return '';
}

// Link do WhatsApp a partir de um telefone brasileiro (com mensagem pronta, se quiser)
function linkDoWhatsapp(telefone, mensagem) {
  let numeros = String(telefone || '').replace(/\D/g, '');
  if (!numeros) return '';
  if (numeros.length <= 11) numeros = '55' + numeros; // sem o código do país: assume Brasil
  return 'https://wa.me/' + numeros + (mensagem ? '?text=' + encodeURIComponent(mensagem) : '');
}

function formatarTamanho(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return formatarNumero(bytes / 1024) + ' KB';
  return formatarNumero(bytes / (1024 * 1024), 1) + ' MB';
}

const NOMES_DOS_ESPACOS = { geral: 'Visão geral', escritorio: 'Escritório', amoratta: 'Amoratta' };
const OPCOES_DE_ESPACO = [
  { valor: 'escritorio', rotulo: 'Escritório' },
  { valor: 'amoratta', rotulo: 'Amoratta' }
];

// Etiqueta colorida com o nome do espaço (usada na Visão geral)
function etiquetaDoEspaco(espaco) {
  return '<span class="etiqueta etiqueta-' + espaco + '">' + escaparHtml(NOMES_DOS_ESPACOS[espaco] || espaco) + '</span>';
}


/* ---------- Ícones (SVG de traço fino) ---------- */
const ICONES = {
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  lua: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  quadro: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M9 4v16M15 4v16"/>',
  livro: '<path d="M5 18.5V5.5A2.5 2.5 0 0 1 7.5 3H19v13.5H7.5A2.5 2.5 0 0 0 5 19a2.5 2.5 0 0 0 2.5 2.5H19"/><path d="M9 7.5h6"/>',
  calendario: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  agenda: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4M9 15.5l2 2 4-4"/>',
  grafico: '<path d="M4 4v16h16"/><path d="M7.5 14.5l3.5-4 3 3 5-6.5"/>',
  alvo: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  ajustes: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  balanca: '<path d="M12 3.5v17M7.5 20.5h9M5 7h14M12 3.5l0 0"/><path d="M5 7l-3 6.5a3 3 0 0 0 6 0zM19 7l-3 6.5a3 3 0 0 0 6 0z"/>',
  relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.2 2"/>',
  pessoas: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.6a3.5 3.5 0 0 1 0 6.8M18 14.2a6.5 6.5 0 0 1 3.5 5.8"/>',
  moeda: '<circle cx="12" cy="12" r="9"/><path d="M14.8 9.3c-.5-.9-1.5-1.4-2.8-1.4-1.6 0-2.8.8-2.8 2s1.2 1.7 2.8 2 2.8.8 2.8 2-1.2 2.1-2.8 2.1c-1.3 0-2.4-.5-2.9-1.5M12 6.2v1.7M12 16v1.8"/>',
  bolo: '<path d="M4 21h16M5 21v-7.5a1.5 1.5 0 0 1 1.5-1.5h11a1.5 1.5 0 0 1 1.5 1.5V21"/><path d="M5 16.5c1.8 1 3.2 1 4.7 0s3.1-1 4.6 0 2.9 1 4.7 0M12 12V9"/><path d="M12 6.8c-.8 0-1.4-.6-1.4-1.3 0-.9 1.4-2.5 1.4-2.5s1.4 1.6 1.4 2.5c0 .7-.6 1.3-1.4 1.3z"/>',
  tigela: '<path d="M3 11h18a9 7.5 0 0 1-18 0z"/><path d="M8.5 21h7M12 18.5V21M14 11l5-7.5"/>',
  cardapio: '<rect x="5" y="3" width="14" height="18" rx="2.5"/><path d="M9 8h6M9 12h6M9 16h3.5"/>',
  caixa: '<path d="M3.5 7.5L12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5L12 11.5l8.5-4M12 11.5v9"/>',
  coracao: '<path d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>',
  olho: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  olhoFechado: '<path d="M3 3l18 18"/><path d="M10.6 5.6A9.6 9.6 0 0 1 12 5.5c6 0 9.5 6.5 9.5 6.5a16 16 0 0 1-3 3.8M6.6 6.7A16 16 0 0 0 2.5 12s3.5 6.5 9.5 6.5a9.2 9.2 0 0 0 4.9-1.4"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  grade: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
  mais: '<path d="M12 5v14M5 12h14"/>',
  fechar: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
  lixeira: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  editar: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  setaEsquerda: '<path d="M15 5l-7 7 7 7"/>',
  setaDireita: '<path d="M9 5l7 7-7 7"/>',
  alerta: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.1"/>',
  informacao: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.1"/>',
  baixar: '<path d="M12 3.5v12M7 10.5l5 5 5-5M4 20.5h16"/>',
  cadeado: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  estrela: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/>',
  link: '<path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1"/><path d="M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1"/>',
  documento: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="M16 10.5l5-3v9l-5-3"/>',
  telefone: '<path d="M5 3.5h3.5l1.8 4.5-2.3 1.5a11 11 0 0 0 6.5 6.5l1.5-2.3 4.5 1.8V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.1 1.5 1.5 0 0 1 5 3.5z"/>',
  local: '<path d="M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
  anexo: '<path d="M20 11.5l-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.3 8.3a1.7 1.7 0 0 1-2.4-2.4l7.6-7.6"/>'
};

// Devolve o HTML do ícone pronto para colocar na tela
function icone(nome) {
  return '<svg class="icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
    'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONES[nome] || '') + '</svg>';
}


/* ---------- Pedaços de tela reutilizáveis ---------- */
// Transforma um texto HTML em elemento de verdade
function criarElemento(html) {
  const molde = document.createElement('template');
  molde.innerHTML = html.trim();
  return molde.content.firstElementChild;
}

// Lê todos os campos de um formulário: { titulo: '...', prazo: '...', conquista: true }
function lerFormulario(formulario) {
  const valores = {};
  new FormData(formulario).forEach(function (valor, chave) {
    valores[chave] = typeof valor === 'string' ? valor.trim() : valor;
  });
  // Caixas de marcar desmarcadas não aparecem no FormData: registra como false
  formulario.querySelectorAll('input[type="checkbox"][name]').forEach(function (caixa) {
    valores[caixa.name] = caixa.checked;
  });
  return valores;
}

// Monta as <option> de um <select>. opcoes = [{ valor, rotulo }]
function opcoesDeSelect(opcoes, valorAtual) {
  return opcoes.map(function (opcao) {
    const selecionada = String(opcao.valor) === String(valorAtual === undefined || valorAtual === null ? '' : valorAtual);
    return '<option value="' + escaparHtml(opcao.valor) + '"' + (selecionada ? ' selected' : '') + '>' +
      escaparHtml(opcao.rotulo) + '</option>';
  }).join('');
}

// Faz o navegador baixar um arquivo (texto ou Blob)
function baixarArquivo(nomeDoArquivo, conteudo, tipo) {
  const arquivo = conteudo instanceof Blob ? conteudo : new Blob([conteudo], { type: tipo || 'text/plain;charset=utf-8' });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement('a');
  link.href = endereco;
  link.download = nomeDoArquivo;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(function () { URL.revokeObjectURL(endereco); }, 2000);
}

// Mensagem amigável para quando ainda não há dados
function criarEstadoVazio(opcoes) {
  const temBotao = opcoes.rotuloBotao && opcoes.aoClicar;
  const elemento = criarElemento(
    '<div class="estado-vazio">' +
      '<div class="selo-icone">' + icone(opcoes.icone || 'estrela') + '</div>' +
      '<h3>' + escaparHtml(opcoes.titulo) + '</h3>' +
      (opcoes.texto ? '<p>' + escaparHtml(opcoes.texto) + '</p>' : '') +
      (temBotao ? '<button type="button" class="botao botao-primario">' + icone('mais') + escaparHtml(opcoes.rotuloBotao) + '</button>' : '') +
    '</div>'
  );
  if (temBotao) elemento.querySelector('button').addEventListener('click', opcoes.aoClicar);
  return elemento;
}

// Calendário de um mês (semanas começando na segunda-feira).
// conteudoDoDia(data) devolve o HTML que vai dentro de cada dia (marcadores, contagem...).
// Cada dia é um botão com data-dia="aaaa-mm-dd": quem usa liga o clique.
function htmlDoCalendarioDoMes(ano, mes, conteudoDoDia, diaSelecionado) {
  const primeiroDia = ano + '-' + doisDigitos(mes) + '-01';
  const ultimoDia = somarDias(somarMeses(primeiroDia, 1), -1);
  const hoje = hojeTexto();
  let dia = inicioDaSemana(primeiroDia);
  const fim = somarDias(inicioDaSemana(ultimoDia), 6);

  let html = '<div class="calendario" role="grid">' +
    ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(function (nome) {
      return '<span class="calendario-semana" role="columnheader">' + nome + '</span>';
    }).join('');

  while (dia <= fim) {
    const classes = ['calendario-dia'];
    if (dia.slice(0, 7) !== primeiroDia.slice(0, 7)) classes.push('fora-do-mes');
    if (dia === hoje) classes.push('hoje');
    if (dia === diaSelecionado) classes.push('selecionado');
    html += '<button type="button" class="' + classes.join(' ') + '" data-dia="' + dia + '" aria-label="' + formatarDataPorExtenso(dia) + '">' +
      '<span class="calendario-numero">' + Number(dia.slice(8, 10)) + '</span>' +
      (conteudoDoDia ? conteudoDoDia(dia) : '') + '</button>';
    dia = somarDias(dia, 1);
  }
  return html + '</div>';
}

// Cartão provisório para telas que ainda serão construídas
function mostrarTelaEmConstrucao(container, opcoes) {
  const itens = (opcoes.itens || []).map(function (texto) {
    return '<li>' + icone('check') + '<span>' + escaparHtml(texto) + '</span></li>';
  }).join('');

  container.appendChild(criarElemento(
    '<section class="cartao em-construcao">' +
      '<div class="selo-icone">' + icone(opcoes.icone) + '</div>' +
      '<div>' +
        '<p class="sobretitulo">Chega na etapa ' + opcoes.etapa + '</p>' +
        '<h2>' + escaparHtml(opcoes.titulo) + '</h2>' +
        '<p>' + escaparHtml(opcoes.descricao) + '</p>' +
        (itens ? '<ul class="lista-check">' + itens + '</ul>' : '') +
      '</div>' +
    '</section>'
  ));
}
