/* =========================================================
   dados.js — salvar, carregar e migrar os dados do app
   - Textos e números: localStorage (chave "workgirl-dados")
   - Arquivos anexados (prints, PDFs, fotos): IndexedDB
   A estrutura completa dos dados está descrita no PLANO.md.
   ========================================================= */

const CHAVE_DOS_DADOS = 'workgirl-dados';

// Aumente este número SEMPRE que mudar a estrutura dos dados,
// e escreva a migração correspondente em MIGRACOES (mais abaixo).
const VERSAO_DOS_DADOS = 1;

// Todas as listas ("gavetas") do app
const COLECOES = [
  'tarefas', 'diario',
  'processos', 'prazos', 'agenda', 'clientesEscritorio', 'honorarios', 'despesas',
  'encomendas', 'produtos', 'insumos', 'clientesDoceria', 'vendasAvulsas',
  'metas', 'revisoesSemanais',
  'feriados', 'diasSemExpediente'
];

// Mensagem guardada se algo der errado ao carregar (o app.js mostra depois)
let problemaAoCarregar = null;
// Fica true se os dados vierem de uma versão MAIS NOVA do app: aí não salvamos por cima
let salvamentoBloqueado = false;


/* ---------- Dados vazios (primeiro uso) ---------- */
function criarDadosVazios() {
  const novosDados = {
    versaoDados: VERSAO_DOS_DADOS,
    configuracoes: {
      nome: '',
      tema: 'automatico',          // claro | escuro | automatico (segue o sistema)
      modoDiscreto: false,
      espacoAtual: 'geral',        // geral | escritorio | amoratta
      advogadas: [],
      prazoInternoDiasUteis: 2,
      custosIndiretosPercentual: 15,
      taxaMaquininhaPercentual: 4,
      margemPadraoPercentual: 40,  // margem de lucro sugerida para os produtos novos
      financeiroEscritorioBase: 'todos', // Financeiro do Escritório: "todos" os honorários ou só a parte dos "indicados"
      ultimoBackup: null
    },
    top3: {},    // { "aaaa-mm-dd": [ { texto, feito }, ... ] }
    focos: {},   // { "semana-aaaa-mm-dd": "...", "mes-aaaa-mm": "...", "ano-aaaa": "..." }
    metasDeFaturamento: {}  // { "2027": { escritorio: 60000, amoratta: 30000 } }
  };
  COLECOES.forEach(function (nome) { novosDados[nome] = []; });
  return novosDados;
}


/* ---------- Migrações ---------- */
// Cada número é a versão de DESTINO. Exemplo para o futuro:
//   2: function (dadosAntigos) {
//     dadosAntigos.tarefas.forEach(function (tarefa) { if (!tarefa.etiquetas) tarefa.etiquetas = []; });
//   }
const MIGRACOES = {};

function migrarDados(dadosLidos, textoOriginal) {
  const versaoLida = Number(dadosLidos.versaoDados) || 1;

  if (versaoLida > VERSAO_DOS_DADOS) {
    salvamentoBloqueado = true;
    problemaAoCarregar = 'Estes dados foram salvos por uma versão mais nova do app. ' +
      'Para não estragar nada, as alterações não serão salvas.';
    return dadosLidos;
  }

  if (versaoLida < VERSAO_DOS_DADOS) {
    // Guarda uma cópia de segurança antes de mexer
    try { localStorage.setItem(CHAVE_DOS_DADOS + '-copia-v' + versaoLida, textoOriginal); } catch (erro) { /* sem espaço: segue */ }

    for (let versao = versaoLida + 1; versao <= VERSAO_DOS_DADOS; versao++) {
      if (MIGRACOES[versao]) MIGRACOES[versao](dadosLidos);
    }
    dadosLidos.versaoDados = VERSAO_DOS_DADOS;
  }

  completarCamposQueFaltam(dadosLidos);
  return dadosLidos;
}

// Cria listas e configurações novas que ainda não existiam, sem apagar nada
function completarCamposQueFaltam(dadosLidos) {
  const vazios = criarDadosVazios();
  Object.keys(vazios).forEach(function (chave) {
    if (dadosLidos[chave] === undefined || dadosLidos[chave] === null) dadosLidos[chave] = vazios[chave];
  });
  Object.keys(vazios.configuracoes).forEach(function (chave) {
    if (dadosLidos.configuracoes[chave] === undefined) dadosLidos.configuracoes[chave] = vazios.configuracoes[chave];
  });
}


/* ---------- Carregar e salvar ---------- */
function carregarDados() {
  let texto = null;
  try {
    texto = localStorage.getItem(CHAVE_DOS_DADOS);
  } catch (erro) {
    salvamentoBloqueado = true;
    problemaAoCarregar = 'Este navegador está bloqueando o salvamento de dados. Nada do que você fizer ficará guardado.';
    return criarDadosVazios();
  }

  if (!texto) return criarDadosVazios(); // primeiro uso

  try {
    return migrarDados(JSON.parse(texto), texto);
  } catch (erro) {
    // Dados corrompidos: guarda o texto original à parte, para não perder nada
    try { localStorage.setItem(CHAVE_DOS_DADOS + '-corrompido-' + Date.now(), texto); } catch (e) { /* sem espaço */ }
    problemaAoCarregar = 'Não consegui ler os dados salvos. Guardei uma cópia à parte e comecei do zero. Se tiver um backup, restaure-o.';
    return criarDadosVazios();
  }
}

// O objeto com TODOS os dados do app. As telas leem e alteram "dados" e depois chamam salvarDados().
let dados = carregarDados();

function salvarDados() {
  if (salvamentoBloqueado) {
    avisarSePuder('As alterações não estão sendo salvas (veja o aviso ao abrir o app).', 'erro');
    return false;
  }
  try {
    localStorage.setItem(CHAVE_DOS_DADOS, JSON.stringify(dados));
    return true;
  } catch (erro) {
    console.error('Erro ao salvar:', erro);
    const espacoCheio = erro && (erro.name === 'QuotaExceededError' || erro.code === 22);
    avisarSePuder(espacoCheio
      ? 'O espaço do navegador está cheio e a última alteração NÃO foi salva. Faça um backup e apague itens antigos.'
      : 'Não foi possível salvar a última alteração. Tente de novo antes de fechar a página.', 'erro', 9000);
    return false;
  }
}

// mostrarAviso() fica no app.js; esta função só evita erro se ele ainda não tiver carregado
function avisarSePuder(texto, tipo, duracao) {
  if (typeof mostrarAviso === 'function') mostrarAviso(texto, tipo, duracao);
  else console.warn(texto);
}


/* ---------- Atalhos para mexer nas listas ---------- */
function agoraIso() {
  return new Date().toISOString();
}

// Prefixo do id a partir do nome da lista: "tarefas" → "tarefa"
const PREFIXOS_DE_ID = {
  tarefas: 'tarefa', diario: 'registro', processos: 'processo', prazos: 'prazo', agenda: 'compromisso',
  clientesEscritorio: 'cliente', honorarios: 'honorario', despesas: 'despesa', encomendas: 'encomenda',
  produtos: 'produto', insumos: 'insumo', clientesDoceria: 'clienteDoce', vendasAvulsas: 'venda',
  metas: 'meta', revisoesSemanais: 'revisao', feriados: 'feriado', diasSemExpediente: 'semExpediente'
};

function adicionarItem(nomeDaLista, campos) {
  const item = Object.assign({ id: gerarId(PREFIXOS_DE_ID[nomeDaLista]) }, campos, {
    criadoEm: agoraIso(),
    alteradoEm: agoraIso()
  });
  dados[nomeDaLista].push(item);
  salvarDados();
  return item;
}

function buscarItem(nomeDaLista, id) {
  return dados[nomeDaLista].find(function (item) { return item.id === id; }) || null;
}

function atualizarItem(nomeDaLista, id, campos) {
  const item = buscarItem(nomeDaLista, id);
  if (!item) return null;
  Object.assign(item, campos, { alteradoEm: agoraIso() });
  salvarDados();
  return item;
}

function removerItem(nomeDaLista, id) {
  const posicao = dados[nomeDaLista].findIndex(function (item) { return item.id === id; });
  if (posicao === -1) return null;
  const removido = dados[nomeDaLista].splice(posicao, 1)[0];
  salvarDados();
  return removido;
}

// Na Visão geral ("geral") devolve tudo; nos espaços, só os itens daquele espaço
function filtrarPorEspaco(lista, espaco) {
  if (espaco === 'geral') return lista;
  return lista.filter(function (item) { return item.espaco === espaco; });
}

function alterarConfiguracao(chave, valor) {
  dados.configuracoes[chave] = valor;
  return salvarDados();
}


/* ---------- Nomes para mostrar na tela ---------- */
// Usados quando uma tarefa ou registro está ligado a um processo, cliente ou encomenda.

function nomeDoClienteEscritorio(id) {
  const cliente = id ? buscarItem('clientesEscritorio', id) : null;
  if (!cliente) return '';
  // Clientes menores de idade: só as iniciais
  if (cliente.menorDeIdade && cliente.iniciais) return cliente.iniciais;
  return cliente.nome || '';
}

function nomeDoProcesso(id) {
  const processo = id ? buscarItem('processos', id) : null;
  if (!processo) return '';
  const cliente = processo.sigiloso ? 'Sigiloso' : nomeDoClienteEscritorio(processo.clienteId);
  return (processo.numero || 'Processo sem número') + (cliente ? ' · ' + cliente : '');
}

function nomeDaEncomenda(id) {
  const encomenda = id ? buscarItem('encomendas', id) : null;
  if (!encomenda) return '';
  return (encomenda.clienteNome || 'Encomenda') + (encomenda.dataEntrega ? ' · ' + formatarData(encomenda.dataEntrega) : '');
}

function nomeDaTarefa(id) {
  const tarefa = id ? buscarItem('tarefas', id) : null;
  return tarefa ? tarefa.titulo : '';
}

// ligadoA = { tipo: 'tarefa' | 'processo' | 'encomenda', id } → { icone, nome }
function descreverLigacao(ligadoA) {
  if (!ligadoA || !ligadoA.id) return null;
  const tipos = {
    tarefa: { icone: 'quadro', nome: nomeDaTarefa(ligadoA.id) },
    processo: { icone: 'balanca', nome: nomeDoProcesso(ligadoA.id) },
    encomenda: { icone: 'bolo', nome: nomeDaEncomenda(ligadoA.id) }
  };
  const ligacao = tipos[ligadoA.tipo];
  if (!ligacao) return null;
  if (!ligacao.nome) ligacao.nome = 'Item excluído';
  return ligacao;
}

// "tarefa:tarefa-abc123" → { tipo: 'tarefa', id: 'tarefa-abc123' }
function lerLigacao(texto) {
  if (!texto) return null;
  const posicao = texto.indexOf(':');
  if (posicao === -1) return null;
  return { tipo: texto.slice(0, posicao), id: texto.slice(posicao + 1) };
}


/* ---------- Anexos no IndexedDB ---------- */
// O IndexedDB guarda arquivos grandes. Os registros guardam só o "anexoId".
const NOME_DO_BANCO_DE_ANEXOS = 'workgirl-anexos';
const NOME_DA_LOJA_DE_ANEXOS = 'anexos';
let promessaDoBanco = null;

function abrirBancoDeAnexos() {
  if (promessaDoBanco) return promessaDoBanco;
  promessaDoBanco = new Promise(function (resolver, rejeitar) {
    if (!window.indexedDB) { rejeitar(new Error('IndexedDB indisponível')); return; }
    const pedido = indexedDB.open(NOME_DO_BANCO_DE_ANEXOS, 1);
    pedido.onupgradeneeded = function () {
      pedido.result.createObjectStore(NOME_DA_LOJA_DE_ANEXOS, { keyPath: 'id' });
    };
    pedido.onsuccess = function () { resolver(pedido.result); };
    pedido.onerror = function () { rejeitar(pedido.error); };
  });
  promessaDoBanco.catch(function () { promessaDoBanco = null; }); // permite tentar de novo
  return promessaDoBanco;
}

// Executa uma ação na loja de anexos e espera terminar
function usarLojaDeAnexos(modo, acao) {
  return abrirBancoDeAnexos().then(function (banco) {
    return new Promise(function (resolver, rejeitar) {
      const transacao = banco.transaction(NOME_DA_LOJA_DE_ANEXOS, modo);
      const pedido = acao(transacao.objectStore(NOME_DA_LOJA_DE_ANEXOS));
      transacao.oncomplete = function () { resolver(pedido ? pedido.result : undefined); };
      transacao.onerror = function () { rejeitar(transacao.error); };
      transacao.onabort = function () { rejeitar(transacao.error || new Error('Operação cancelada')); };
    });
  });
}

// Guarda um arquivo (File ou Blob) e devolve as informações básicas (sem o conteúdo)
function salvarAnexo(arquivo, nomeOpcional) {
  const anexo = {
    id: gerarId('anexo'),
    nome: nomeOpcional || arquivo.name || 'arquivo',
    tipo: arquivo.type || 'application/octet-stream',
    tamanho: arquivo.size,
    criadoEm: agoraIso(),
    conteudo: arquivo
  };
  return usarLojaDeAnexos('readwrite', function (loja) { return loja.put(anexo); }).then(function () {
    return { id: anexo.id, nome: anexo.nome, tipo: anexo.tipo, tamanho: anexo.tamanho };
  });
}

function lerAnexo(id) {
  return usarLojaDeAnexos('readonly', function (loja) { return loja.get(id); });
}

function apagarAnexo(id) {
  return usarLojaDeAnexos('readwrite', function (loja) { return loja.delete(id); });
}

function listarAnexos() {
  return usarLojaDeAnexos('readonly', function (loja) { return loja.getAll(); });
}


/* ---------- Contagens ---------- */
function contarTodosOsItens() {
  return COLECOES.reduce(function (soma, nome) { return soma + (dados[nome] || []).length; }, 0);
}

function contarItensDeExemplo() {
  return COLECOES.reduce(function (soma, nome) {
    return soma + (dados[nome] || []).filter(function (item) { return item.exemplo; }).length;
  }, 0);
}


/* =========================================================
   BACKUP E RESTAURAÇÃO
   Arquivo .json com todos os dados e, se quiser, os anexos (em base64).
   Com senha: o conteúdo é criptografado com AES-GCM (256 bits), e a chave
   vem da senha via PBKDF2-SHA-256. Tudo feito pelo próprio navegador
   (Web Crypto). Sem a senha, NÃO há como abrir o arquivo.
   ========================================================= */
const VERSAO_DO_BACKUP = 1;
const ITERACOES_DA_SENHA = 310000; // quanto mais, mais difícil adivinhar a senha por tentativa

// Bytes ↔ texto base64 (em pedaços, para arquivos grandes não travarem)
function bytesParaBase64(bytes) {
  let texto = '';
  const pedaco = 0x8000;
  for (let i = 0; i < bytes.length; i += pedaco) {
    texto += String.fromCharCode.apply(null, bytes.subarray(i, i + pedaco));
  }
  return btoa(texto);
}

function base64ParaBytes(base64) {
  const texto = atob(base64);
  const bytes = new Uint8Array(texto.length);
  for (let i = 0; i < texto.length; i++) bytes[i] = texto.charCodeAt(i);
  return bytes;
}

async function blobParaBase64(blob) {
  return bytesParaBase64(new Uint8Array(await blob.arrayBuffer()));
}

// Monta o objeto do backup. comAnexos: true inclui os arquivos do IndexedDB.
async function montarBackup(comAnexos) {
  const backup = {
    app: 'work-girl',
    tipo: 'backup',
    versaoDoBackup: VERSAO_DO_BACKUP,
    criadoEm: agoraIso(),
    versaoDados: dados.versaoDados,
    comAnexos: !!comAnexos,
    dados: JSON.parse(JSON.stringify(dados)),
    anexos: []
  };
  if (comAnexos) {
    const anexos = await listarAnexos();
    for (const anexo of anexos) {
      backup.anexos.push({
        id: anexo.id, nome: anexo.nome, tipo: anexo.tipo, tamanho: anexo.tamanho, criadoEm: anexo.criadoEm,
        conteudoBase64: await blobParaBase64(anexo.conteudo)
      });
    }
  }
  return backup;
}

function criptografiaDisponivel() {
  return !!(window.crypto && window.crypto.subtle && window.TextEncoder);
}

async function derivarChaveDaSenha(senha, sal, iteracoes) {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(senha), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt: sal, iterations: iteracoes, hash: 'SHA-256' },
    material, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}

// Guarda o backup dentro de um "envelope" criptografado
async function criptografarBackup(backup, senha) {
  const sal = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const chave = await derivarChaveDaSenha(senha, sal, ITERACOES_DA_SENHA);
  const conteudo = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, chave, new TextEncoder().encode(JSON.stringify(backup)));
  return {
    app: 'work-girl',
    tipo: 'backup-protegido',
    versaoDoBackup: VERSAO_DO_BACKUP,
    criadoEm: backup.criadoEm,
    aviso: 'Backup protegido por senha. Só abre no Work Girl, com a senha certa.',
    algoritmo: 'AES-GCM-256', derivacao: 'PBKDF2-SHA-256', iteracoes: ITERACOES_DA_SENHA,
    sal: bytesParaBase64(sal), iv: bytesParaBase64(iv),
    conteudo: bytesParaBase64(new Uint8Array(conteudo))
  };
}

// Abre o envelope. Senha errada (ou arquivo alterado) → erro "senha-incorreta"
async function descriptografarBackup(envelope, senha) {
  const chave = await derivarChaveDaSenha(senha, base64ParaBytes(envelope.sal), Number(envelope.iteracoes) || ITERACOES_DA_SENHA);
  let aberto;
  try {
    aberto = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: base64ParaBytes(envelope.iv) }, chave, base64ParaBytes(envelope.conteudo));
  } catch (erro) {
    throw new Error('senha-incorreta');
  }
  return JSON.parse(new TextDecoder().decode(aberto));
}

// Confere se o arquivo é um backup do Work Girl que dá para restaurar
function conferirBackup(backup) {
  if (!backup || backup.app !== 'work-girl') return { ok: false, erro: 'Este arquivo não é um backup do Work Girl.' };
  if (backup.tipo !== 'backup' || !backup.dados || typeof backup.dados !== 'object') return { ok: false, erro: 'O backup está incompleto ou danificado.' };
  if ((Number(backup.dados.versaoDados) || 1) > VERSAO_DOS_DADOS) {
    return { ok: false, erro: 'Este backup foi feito por uma versão mais nova do app. Atualize os arquivos do app antes de restaurar.' };
  }
  const contagens = {};
  COLECOES.forEach(function (nome) { contagens[nome] = Array.isArray(backup.dados[nome]) ? backup.dados[nome].length : 0; });
  return { ok: true, contagens: contagens, anexos: (backup.anexos || []).length };
}

// Substitui TODOS os dados atuais pelos do backup.
// Antes, guarda uma cópia dos dados atuais à parte (se couber no navegador).
async function restaurarBackup(backup) {
  try {
    localStorage.setItem(CHAVE_DOS_DADOS + '-antes-da-restauracao', JSON.stringify(dados));
  } catch (erro) { /* sem espaço para a cópia: segue assim mesmo (a pessoa confirmou) */ }

  const texto = JSON.stringify(backup.dados);
  const restaurados = migrarDados(JSON.parse(texto), texto);
  try {
    localStorage.setItem(CHAVE_DOS_DADOS, JSON.stringify(restaurados));
  } catch (erro) {
    // Pode ter faltado espaço por causa da cópia: tira a cópia e tenta de novo (se falhar, nada muda)
    localStorage.removeItem(CHAVE_DOS_DADOS + '-antes-da-restauracao');
    localStorage.setItem(CHAVE_DOS_DADOS, JSON.stringify(restaurados));
  }

  // Anexos: o backup completo traz os arquivos; o backup sem anexos mantém os que já estão aqui
  if (backup.comAnexos) {
    await usarLojaDeAnexos('readwrite', function (loja) { return loja.clear(); });
    for (const anexo of backup.anexos || []) {
      const arquivo = new Blob([base64ParaBytes(anexo.conteudoBase64)], { type: anexo.tipo || 'application/octet-stream' });
      await usarLojaDeAnexos('readwrite', function (loja) {
        return loja.put({ id: anexo.id, nome: anexo.nome, tipo: anexo.tipo, tamanho: anexo.tamanho, criadoEm: anexo.criadoEm, conteudo: arquivo });
      });
    }
  }
  dados = restaurados;
}


/* ---------- Verificação do armazenamento (tela Configurações) ---------- */
function verificarArmazenamento() {
  const resultado = { localStorage: false, indexedDB: false, tamanhoDosDadosKb: 0, quantidadeDeAnexos: 0, tamanhoDosAnexosKb: 0 };

  try {
    localStorage.setItem('workgirl-teste', '1');
    localStorage.removeItem('workgirl-teste');
    resultado.localStorage = true;
    resultado.tamanhoDosDadosKb = Math.round(((localStorage.getItem(CHAVE_DOS_DADOS) || '').length * 2) / 1024);
  } catch (erro) { /* bloqueado */ }

  return listarAnexos().then(function (anexos) {
    resultado.indexedDB = true;
    resultado.quantidadeDeAnexos = anexos.length;
    resultado.tamanhoDosAnexosKb = Math.round(anexos.reduce(function (soma, a) { return soma + (a.tamanho || 0); }, 0) / 1024);
    return resultado;
  }).catch(function () {
    return resultado;
  });
}

// Guarda um arquivinho de teste, lê de volta e apaga. Devolve true se tudo funcionou.
function testarAnexos() {
  const conteudoDeTeste = 'teste do Work Girl ' + Date.now();
  const arquivo = new Blob([conteudoDeTeste], { type: 'text/plain' });
  let idDoTeste = null;

  return salvarAnexo(arquivo, 'teste.txt')
    .then(function (info) { idDoTeste = info.id; return lerAnexo(info.id); })
    .then(function (anexoLido) { return anexoLido.conteudo.text(); })
    .then(function (textoLido) {
      return apagarAnexo(idDoTeste).then(function () { return textoLido === conteudoDeTeste; });
    })
    .catch(function (erro) {
      console.error('Teste de anexos falhou:', erro);
      return false;
    });
}
