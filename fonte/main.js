
// Ponto de partida: liga os cliques da página às outras partes do código.
//
//   dados.js     textos dos produtos e dos cômodos, posições das gotas e da câmera
//   fichas.js    dados técnicos de cada produto
//   util.js      ajudantes e o estado da tela
//   html.js      preenche os espaços marcados no index.html (data-texto, data-lista...)
//   menu.js      menu lateral de produtos
//   detalhes.js  ficha do produto, abaixo da casa
//   pinos.js     gotas laranja dos cômodos
//   cena.js      cena 3D: luz, câmera e desenho
//   modelo.js    carregamento do Casa.glb e ajustes de exportação
//   interior.js  entrar e sair dos cômodos (cômodo por dentro, barreira da câmera)
//   espelho.js   reflexo do espelho do banheiro
//   demo/        demonstrações de aplicação dos produtos

import { VISAO_GERAL, PALMEIRA, OBJETOS } from './dados.js';
import { $, $$, estado, comodoPorId, produtoPorId, reduzMovimento, rolagem } from './util.js';
import { montarMenu, abrirMenu, mostrarTodos, mostrarComodo, mostrarProduto, filtrar } from './menu.js';
import { montarDetalhes, mostrarDetalhes } from './detalhes.js';
import { camadaPinos, atualizarPinos } from './pinos.js';
import { iniciarCena } from './cena.js';
import { iniciarInterior, temInterior, entrar, sair } from './interior.js';
import { iniciarDemos, abrirDemo, fecharDemo, demoAberta, tocarOuPausar, irParaEtapa } from './demo/palco.js';
import { DEMOS } from './demo/demos.js';

// ?tela=celular|tablet|notebook|tv no endereço: usa o CSS daquela tela, seja qual for o tamanho
// (na TV da feira, que às vezes informa uma largura menor do que tem)
{
  const tela = new URLSearchParams(location.search).get('tela');
  const links = [...document.querySelectorAll('link[data-tela]')];
  if (tela && links.some((l) => l.dataset.tela === tela)) {
    for (const l of links) l.media = l.dataset.tela === tela ? 'all' : 'not all';
    document.documentElement.dataset.tela = tela;
  }
}

const palco = $('[data-palco]');
const botaoVoltar = $('[data-acao="voltar"]');
let cena = null;        // comandos da cena 3D (null se o navegador não abrir o 3D)
let esperaMenu = 0;     // no celular, o menu espera a câmera chegar ao cômodo

// ---------------------------------------------------------------- navegação
function menu(sim) {
  clearTimeout(esperaMenu);
  abrirMenu(sim);
  if (sim) entrarNaCasa();
  cena?.redesenhar();
  cena?.acomodar();   // no celular, a casa se ajusta ao espaço que o menu deixa livre
}

// "Ver a casa 3D": tira o título da frente e libera girar e aproximar
function entrarNaCasa() {
  if (estado.modo === 'explorar') return;
  estado.modo = 'explorar';
  palco.dataset.modo = 'explorar';
  botaoVoltar.hidden = false;
  cena?.aoMudarModo();
}

const estreito = () => matchMedia('(max-width: 720px)').matches;

// Gota de um cômodo: a câmera vai até ele e o menu mostra os produtos indicados.
// O banheiro tem o cômodo por dentro: a câmera entra nele.
function selecionarComodo(id) {
  entrarNaCasa();
  estado.produto = null;
  estado.comodo = id;
  mostrarComodo(id);
  atualizarPinos();
  if (cena && temInterior(id)) {
    // dentro do cômodo o menu começa fechado: quem manda são as gotas do vaso e do box.
    // Os produtos do cômodo continuam na alça "Produtos".
    menu(false);
    entrar(id);
    return;
  }
  if (cena) sair(comodoPorId[id]);   // sai do banheiro, se estiver dentro (ou entrando), e vai até o cômodo
  // em tela estreita o menu cobre a casa: primeiro a câmera chega, depois ele abre
  if (estreito() && cena && !estado.menuAberto && !reduzMovimento) {
    clearTimeout(esperaMenu);
    esperaMenu = setTimeout(() => menu(true), estado.dentro ? 2600 : 1300);
  } else {
    menu(true);
  }
}

// "Todos os produtos": sai do cômodo e volta a mostrar a casa inteira
function sairDoComodo() {
  clearTimeout(esperaMenu);
  estado.comodo = null;
  estado.produto = null;
  mostrarTodos();
  atualizarPinos();
  if (cena) sair(VISAO_GERAL);
}

// "Voltar": fecha tudo e traz o título de volta
function voltarParaAbertura() {
  if (demoAberta()) fecharDemo();
  menu(false);
  estado.modo = 'abertura';
  estado.comodo = null;
  estado.produto = null;
  palco.dataset.modo = 'abertura';
  botaoVoltar.hidden = true;
  mostrarTodos();
  atualizarPinos();
  cena?.aoMudarModo();
  if (cena) sair(VISAO_GERAL);
}

const subir = () => window.scrollTo({ top: 0, behavior: rolagem() });

// Vista geral girada em volta da casa até um lado em que as gotas dos cômodos `ids` aparecem. A gota
// de um cômodo só aparece com a câmera do lado da parede dele (campo `normal` em dados.js): a da
// cozinha fica na lateral esquerda e a da lavanderia, nos fundos. Testa giros de 15 em 15 graus e
// escolhe o que mostra mais gotas; no empate, o menor giro a partir da vista geral. Os cômodos em
// `comDemo` (em que já dá para ver a aplicação) contam em dobro.
function vistaDosComodos(ids, comDemo = []) {
  const { camera, alvo } = VISAO_GERAL;
  const x = camera[0] - alvo[0], z = camera[2] - alvo[2], comodos = ids.map((i) => comodoPorId[i]).filter((c) => c?.normal);
  // na tela compacta a câmera pode ficar mais perto que a da vista geral: a conta usa a menor distância
  const perto = 20 / Math.hypot(x, z);
  let melhor = null;
  for (let g = 0; g <= 180; g += 15) for (const s of g ? [1, -1] : [1]) {
    const a = (s * g * Math.PI) / 180, dx = x * Math.cos(a) + z * Math.sin(a), dz = z * Math.cos(a) - x * Math.sin(a);
    const vistas = comodos.reduce((soma, { id, pino: p, normal: n }) => {
      const vx = alvo[0] + dx * perto - p[0], vz = alvo[2] + dz * perto - p[2], d = Math.hypot(vx, vz);
      // distância da palmeira até a linha entre a gota e a câmera (só conta quando ela está entre as duas)
      const ax = PALMEIRA.x - p[0], az = PALMEIRA.z - p[2], frente = (ax * vx + az * vz) / d;
      if (frente > 0 && frente < d && Math.abs(ax * vz - az * vx) / d < PALMEIRA.raio) return soma;
      return (n[0] * vx + n[2] * vz) / d > 0.32 ? soma + (comDemo.includes(id) ? 2 : 1) : soma;
    }, 0);
    if (!melhor || vistas > melhor.vistas) melhor = { vistas, camera: [alvo[0] + dx, camera[1], alvo[2] + dz] };
  }
  return melhor ? { ...VISAO_GERAL, camera: melhor.camera } : VISAO_GERAL;
}

// "Ver cômodos" (no cartão do produto): o menu continua aberto e passa para a vista do produto,
// com os objetos que recebem o produto; estado.produto faz o pinos.js destacar as gotas dos
// cômodos do produto e apagar as outras. A câmera mostra a casa inteira pelo lado em que as gotas
// destacadas aparecem.
function comodosDoProduto(id) {
  entrarNaCasa();
  estado.comodo = null;
  estado.produto = id;
  mostrarProduto(id);
  atualizarPinos();
  menu(true);
  if (cena) sair(vistaDosComodos(produtoPorId[id].comodos, OBJETOS.filter((o) => o.produto === id && o.demo).map((o) => o.comodo)));
}

// "Todos os produtos" na vista do produto: volta à lista de produtos e tira o destaque das gotas.
function voltarAosProdutos() {
  estado.produto = null;
  mostrarTodos();
  atualizarPinos();
}

// "Ver aplicação" (no cartão do produto ou na gota do vaso e do box): abre a demonstração.
// Se a câmera ainda está fora, ela entra no cômodo antes.
function verAplicacao(id) {
  const def = DEMOS[id];
  if (!cena || !def) return;
  entrarNaCasa();
  menu(false);
  subir();
  estado.produto = null;
  if (estado.comodo !== def.comodo) { estado.comodo = def.comodo; mostrarComodo(def.comodo); }
  atualizarPinos();
  abrirDemo(id);
}
// Sai da demonstração e volta para a vista do cômodo
function sairDaDemo() {
  if (!demoAberta()) return;
  fecharDemo();
  botaoVoltar.hidden = false;
}

// ---------------------------------------------------------------- cliques e teclado
document.addEventListener('click', (e) => {
  const t = e.target.closest('button, a');
  if (!t) return;
  const { acao, filtro, detalhes, verComodo, verComodos, comodo, demo, ponto, etapa } = t.dataset;
  if (demo) return verAplicacao(demo);
  if (ponto) return verAplicacao(ponto);
  if (acao === 'fechar-demo') return sairDaDemo();
  if (acao === 'demo-tocar') return tocarOuPausar();
  if (etapa) return irParaEtapa(etapa);
  if (acao === 'menu') return menu(!estado.menuAberto);
  if (acao === 'produtos') { e.preventDefault(); subir(); return menu(true); }
  if (acao === 'todos') return sairDoComodo();
  if (acao === 'voltar-produtos') return voltarAosProdutos();
  if (verComodos) return comodosDoProduto(verComodos);
  // dentro do banheiro, "Voltar" sai para a casa; da casa, volta para o título
  if (acao === 'voltar') return estado.dentro ? sairDoComodo() : voltarParaAbertura();
  if (acao === 'ver-casa') { entrarNaCasa(); cena?.voar(VISAO_GERAL); return; }
  if (acao === 'topo') return subir();
  if (filtro) return filtrar(filtro);
  if (detalhes) return mostrarDetalhes(detalhes);
  if (verComodo) { subir(); return selecionarComodo(verComodo); }
  if (comodo && t.closest('[data-pinos]')) return selecionarComodo(comodo);
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (demoAberta()) return sairDaDemo();
  if (estado.menuAberto) menu(false);
  else if (estado.comodo) sairDoComodo();
  else if (estado.modo === 'explorar') voltarParaAbertura();
});

// ---------------------------------------------------------------- linha do tempo
// cordão de cola: desenha uma vez, quando aparece na tela
(function cordao() {
  const svg = $('[data-cordao]');
  if (!svg || reduzMovimento || !('IntersectionObserver' in window)) return;
  const paths = $$('path', svg);
  paths.forEach((p) => { const L = p.getTotalLength(); p.style.strokeDasharray = L; p.style.strokeDashoffset = L; });
  const io = new IntersectionObserver(([en]) => {
    if (!en.isIntersecting) return;
    svg.classList.add('is-desenhando');
    requestAnimationFrame(() => paths.forEach((p) => { p.style.strokeDashoffset = 0; }));
    io.disconnect();
  }, { threshold: 0.4 });
  io.observe(svg);
})();

// ---------------------------------------------------------------- partida
montarMenu();
montarDetalhes();

function aviso(texto) {
  const el = $('[data-aviso]');
  if (!el) return;
  el.textContent = texto;
  el.hidden = false;
}
// A barra de carregamento é opcional: se o HTML não tiver, nada acontece.
const progresso = (fracao) => { const barra = $('[data-carregando-barra]'); if (barra) barra.style.width = `${Math.round(fracao * 100)}%`; };
const esconderCarregando = () => { const el = $('[data-carregando]'); if (el) el.hidden = true; };

const endereco = new URLSearchParams(location.search);
(async function () {
  cena = iniciarCena($('[data-cena]'), { aoProgresso: progresso });
  if (!cena) {
    esconderCarregando();
    camadaPinos.hidden = true;
    aviso('Este navegador não abriu o 3D. A imagem mostra a casa, e o menu Produtos funciona normalmente.');
    return;
  }
  try {
    // endereço com ?semcasa abre sem o modelo da casa (só para testar o banheiro e as demonstrações mais rápido)
    if (!endereco.has('semcasa')) await cena.carregar();
    progresso(1);
    palco.classList.add('is-pronto');
    cena.redesenhar();
    cena.iniciarLoop();
    setTimeout(esconderCarregando, 800);
    window.__casaPronta = true;
    iniciarInterior(cena);
    iniciarDemos(cena);
    // endereço direto para uma demonstração: index.html?demo=banheiro-vaso (com &t=12 abre pausada em 12 s)
    const demo = endereco.get('demo');
    if (DEMOS[demo]) {
      entrarNaCasa();
      estado.comodo = DEMOS[demo].comodo; mostrarComodo(estado.comodo); atualizarPinos();
      abrirDemo(demo, { t: +endereco.get('t') || 0, pausado: endereco.has('t'), direto: true });
    } else if (temInterior(endereco.get('comodo'))) selecionarComodo(endereco.get('comodo'));
  } catch (e) {
    console.error(e);
    esconderCarregando();
    camadaPinos.hidden = true;
    aviso(e.message === 'arquivo-local'
      ? 'Falta o arquivo modelos/casa.glb.js para abrir a casa direto do disco. Veja o LEIA-ME.'
      : 'Não foi possível carregar a casa 3D. Confira se a pasta modelos foi enviada junto com o site.');
    window.__casaErro = String(e);
  }
})();
