// Palco das demonstrações: monta a cena de uma demonstração dentro do cômodo, toca a linha
// do tempo e cuida do painel (etapas, legenda, cura e barra de tempo).
// O HTML do painel fica no index.html, em [data-demo-painel].
// Quem leva a câmera para dentro do cômodo é o fonte/interior.js; aqui a demonstração só começa
// quando a câmera já está lá dentro.
import * as THREE from 'three';
import { $, $$, estado, produtoPorId } from '../util.js';
import { preencher } from '../html.js';
import { entrar, objetoDoComodo, vistaDe, luzDeTrabalho, sombraNasAssadas } from '../interior.js';
import { Roteiro, mistura, suave } from './motor.js';
import { MATERIA, criarMateria } from './materia.js';
import { carregarRotulos, carregarFerramentas } from './pecas.js';
import { carregarFrascos } from './frascos.js';
import { carregarGlb } from '../modelo.js';
import { DEMOS } from './demos.js';
import { COMODOS3D } from './comodos.js';

const palco = $('[data-palco]');
const painel = $('[data-demo-painel]');
const elLegenda = $('[data-demo-legenda]');
const elTempo = $('[data-demo-tempo]');
const elTocar = $('[data-acao="demo-tocar"]');
const elDiferenciais = painel?.querySelector('[data-lista="diferenciais"]');

let cena = null;            // comandos da cena (fonte/cena.js)
let tres = null;            // { scene, camera, controles, renderer }
let atual = null;           // a demonstração aberta
let ultimoQuadro = 0;
const guardado = {};        // ajustes da câmera, para devolver ao fechar

// Enquadramento `nome` da demonstração para a tela atual: se a tela está em pé (largura menor que
// a altura) e a tomada tem a variante `retrato`, usa a variante; senão, a tomada normal.
function tomadaDe(def, nome) {
  const t = def.tomadas[nome], c = tres?.renderer.domElement;
  return t?.retrato && c && c.clientWidth < c.clientHeight ? t.retrato : t;
}

// Enquadramento do roteiro no instante t ({ camera, alvo }): a tomada em curso e, enquanto o voo
// dela não termina, a mistura com a tomada anterior (linear nas tomadas `reto`, suave nas outras,
// como em cena.voar). Antes da primeira tomada vale a `geral`.
function enquadramentoEm(eu, t) {
  const lista = eu.r.tomadas, tm = eu.r.ultima(lista, t);
  if (!tm) return tomadaDe(eu.def, 'geral');
  const i = lista.indexOf(tm), destino = tomadaDe(eu.def, tm.nome);
  if (i === 0 || t >= tm.t + tm.dur) return destino;
  const de = tomadaDe(eu.def, lista[i - 1].nome), f = Math.max(0, (t - tm.t) / tm.dur), k = tm.reto ? f : suave(f);
  return { camera: mistura(de.camera, destino.camera, k), alvo: mistura(de.alvo, destino.alvo, k) };
}
// Depois que a pessoa solta a câmera, quanto tempo (ms) até ela voltar para o roteiro
const VOLTA_AO_ROTEIRO = 4000, VOO_DE_VOLTA = 1.4;

// As demonstrações de um produto (no cômodo `comodo`, ou em todos se for null), na ordem da lista.
export const demosDe = (produto, comodo) => Object.values(DEMOS).filter((d) => d.produto === produto && (!comodo || d.comodo === comodo));
export const demoAberta = () => !!atual;

export function iniciarDemos(comandosDaCena) {
  cena = comandosDaCena;
  tres = cena.tres;
  cena.aoQuadro(quadro);
  elTempo?.addEventListener('input', () => { if (atual?.pronto) { atual.tocando = false; ir(+elTempo.value / 1000 * atual.r.dur, true); } });
}

// ---------------------------------------------------------------- abrir e fechar
// Abre a demonstração `id`. Se a câmera ainda não está no cômodo, entra nele antes.
export async function abrirDemo(id, { t = 0, pausado = false, direto = false } = {}) {
  const def = DEMOS[id];
  if (!def || !cena) return;
  if (atual) fecharDemo(true);
  const eu = (atual = { def, t, tocando: false, pronto: false, desfazer: [], marcas: {} });
  if (estado.dentro !== def.comodo) {
    const ok = await entrar(def.comodo, { direto });
    if (!ok || atual !== eu) { if (atual === eu) atual = null; return; }
  }
  const produto = produtoPorId[def.produto] || { nome: def.produto };
  const materia = MATERIA[def.produto];

  estado.modo = 'demo';
  palco.dataset.modo = 'demo';
  if (painel) {
    preencher(painel, {
      produto: produto.nome, titulo: def.titulo, comoCura: materia?.comoCura,
      cura: (materia?.cura || []).map(([tempo, texto]) => ({ tempo, texto })),
      fonteNome: materia?.fonte.nome, fonteUrl: materia?.fonte.url,
    });
    painel.hidden = false;
    painel.dataset.carregando = 'true';
  }
  if (elLegenda) elLegenda.textContent = 'Preparando a demonstração…';
  prepararCamera(def);
  cena.aoMudarModo();
  cena.voar({ ...tomadaDe(def, 'geral'), exato: true }, 1.4);

  try {
    // def.frascos: a demonstração usa os frascos de cola PVA do Blender (frascos.js)
    const [comodo] = await Promise.all([objetoDoComodo(def.comodo), carregarRotulos(), carregarFerramentas((url) => carregarGlb(url, tres.renderer)),
      def.frascos ? carregarFrascos((url) => carregarGlb(url, tres.renderer)) : null]);
    if (atual !== eu) return;           // fecharam ou trocaram enquanto carregava
    montar(eu, comodo.grupo);
    montarDiferenciais(eu, produto.diferenciais || []);
    try { await tres.renderer.compileAsync(eu.raiz, tres.camera, tres.scene); } catch (e) { /* compila no primeiro desenho */ }
    if (atual !== eu) return;
  } catch (e) {
    console.error(e);
    if (atual === eu && elLegenda) elLegenda.textContent = 'Não foi possível abrir esta demonstração. Confira se a pasta modelos foi enviada junto com o site.';
    return;
  }
  if (painel) painel.dataset.carregando = 'false';
  eu.pronto = true;
  eu.tocando = !pausado;
  ultimoQuadro = 0;
  ir(t, true);
}

// Os diferenciais do produto no painel, na ordem em que a demonstração fala deles.
// Cada um guarda os instantes em que foi citado (r.destaca): acende no primeiro e pisca em cada um.
function montarDiferenciais(eu, lista) {
  eu.chips = null;
  if (!elDiferenciais) return;
  const marcas = eu.r.destaques;
  // ordem: primeira marca que cita o diferencial e, na mesma marca, a ordem dos padrões (a da legenda)
  const citado = lista.map((texto) => {
    const minhas = marcas.filter((m) => !m.padroes.length || m.padroes.some((p) => p.test(texto)));
    const primeira = minhas[0], k = primeira ? Math.max(0, primeira.padroes.findIndex((p) => p.test(texto))) : 0;
    return { texto, tempos: minhas.map((m) => m.t), chave: primeira ? primeira.t * 100 + k : Infinity };
  });
  const ordem = citado.filter((c) => c.tempos.length).sort((a, b) => a.chave - b.chave);
  preencher(elDiferenciais, { diferenciais: ordem.map((c) => c.texto) });
  eu.chips = [...elDiferenciais.children].map((el, i) => ({ el, tempos: ordem[i].tempos }));
}

function montar(eu, grupo) {
  const { scene } = tres, def = eu.def;
  const raiz = new THREE.Group();
  raiz.name = 'Demo';
  scene.add(raiz);
  eu.raiz = raiz; eu.grupo = grupo;

  // luz de trabalho: ilumina o ponto e faz a sombra de contato das ferramentas.
  // Fica do outro lado do ponto, em relação à câmera: o reflexo cai fora da peça, e não na cara de quem olha.
  const g = def.tomadas.geral, alvo = new THREE.Vector3(...g.alvo), cam = new THREE.Vector3(...g.camera);
  const lado = cam.clone().sub(alvo).setY(0).normalize();
  const foco = luzDeTrabalho();
  foco.position.copy(def.luz?.pos ? new THREE.Vector3(...def.luz.pos) : alvo.clone().addScaledVector(lado, -0.45).add(new THREE.Vector3(0.2, 1.35, 0)));
  foco.target.position.copy(def.luz?.alvo ? new THREE.Vector3(...def.luz.alvo) : alvo);
  foco.target.updateMatrixWorld();
  foco.intensity = def.luz?.forca ?? 6;
  // a sombra da luz de trabalho só é redesenhada quando a cena muda (ir), e não quando a pessoa
  // gira a câmera com a animação parada
  foco.shadow.autoUpdate = false;
  foco.shadow.needsUpdate = true;
  eu.desfazer.push(() => { foco.intensity = 0; foco.shadow.autoUpdate = false; });
  // as paredes e o piso assados recebem a sombra das ferramentas só enquanto a demonstração está aberta
  sombraNasAssadas(true);
  eu.desfazer.push(() => sombraNasAssadas(false));

  const achar = (nome) => grupo.getObjectByName(nome) || scene.getObjectByName(nome);
  const guardar = (o) => {
    if (o.userData.__demo) return;
    o.userData.__demo = true;
    const antes = { pai: o.parent, pos: o.position.clone(), quat: o.quaternion.clone(), esc: o.scale.clone(), vis: o.visible, mat: o.material };
    eu.desfazer.push(() => {
      delete o.userData.__demo;
      if (o.parent !== antes.pai && antes.pai) antes.pai.add(o);
      o.position.copy(antes.pos); o.quaternion.copy(antes.quat); o.scale.copy(antes.esc); o.visible = antes.vis;
      if (antes.mat) o.material = antes.mat;
    });
  };
  const ctx = {
    THREE, raiz, grupo, def, r: new Roteiro(),
    // objeto do cômodo, pelo nome; tudo o que a demonstração mexer volta ao lugar ao fechar
    pega(nome) {
      const o = achar(nome);
      if (!o) { console.warn('Demonstração', def.id, ': não achei o objeto', nome); return new THREE.Object3D(); }
      guardar(o);
      return o;
    },
    esconde(...nomes) { for (const n of nomes) ctx.pega(n).visible = false; },
    // caixa (em coordenadas do mundo) que envolve um objeto
    caixa(nome) { const o = achar(nome); return o ? new THREE.Box3().setFromObject(o) : new THREE.Box3(new THREE.Vector3(), new THREE.Vector3()); },
    // Grupo posicionado em `ponto` (coordenadas do mundo) que passa a ser o pai dos objetos `nomes`
    // (nomes do cômodo ou objetos já criados). Object3D.attach troca o pai mantendo a posição no
    // mundo; girar ou mover o grupo gira ou move os objetos em volta de `ponto`. Os objetos do
    // cômodo voltam ao pai original ao fechar (pega).
    pivo(nomes, ponto) {
      const p = new THREE.Group();
      p.position.set(...ponto);
      raiz.add(p);
      p.updateMatrixWorld(true);
      for (const n of [].concat(nomes)) { const o = typeof n === 'string' ? ctx.pega(n) : n; o.updateMatrixWorld(true); p.attach(o); }
      return p;
    },
    materia: (idProduto, extra) => criarMateria(idProduto, extra),
    // Troca o material de uma malha do cômodo só durante a demonstração (o original volta ao fechar).
    trocarMaterial(malha, material) { guardar(malha); malha.material = material; },
    // A peça que a demonstração tira do lugar perde a luz assada (calculada com ela parada) e passa a
    // usar a luz calculada a cada quadro. O material original volta ao fechar.
    semAssar(...nomes) {
      for (const n of nomes) ctx.pega(n).traverse((o) => {
        if (!o.isMesh || !o.userData.assado) return;
        guardar(o);
        const tira = (m) => { if (!m.lightMap) return m; const c = m.clone(); c.lightMap = null; c.userData = { ...m.userData, cascola_assado: 0 }; return c; };
        o.material = Array.isArray(o.material) ? o.material.map(tira) : tira(o.material);
        o.receiveShadow = true;
        eu.desfazer.push(() => { o.receiveShadow = false; });
      });
    },
  };
  scene.updateMatrixWorld(true);
  def.montar(ctx);
  // peças com rótulo que acompanha a câmera (o cartucho da pistola do Blender)
  eu.rotulos = [];
  raiz.traverse((o) => { if (o.userData.virarRotulo) eu.rotulos.push(o); });
  eu.r = ctx.r.fecha();
}

export function fecharDemo(trocando = false) {
  if (!atual) return;
  const eu = atual;
  atual = null;
  for (const fn of eu.desfazer.reverse()) fn();
  if (eu.raiz) {
    eu.raiz.traverse((o) => {
      if (!o.isMesh || o.userData.compartilhado) return;   // a pistola do Blender reaproveita as malhas
      o.geometry?.dispose();
      for (const m of [].concat(o.material)) m?.dispose?.();
    });
    eu.raiz.removeFromParent();
  }
  devolverCamera();
  if (painel) painel.hidden = true;
  if (trocando) return;
  estado.modo = 'explorar';
  palco.dataset.modo = 'explorar';
  cena.aoMudarModo();
  cena.redesenhar();
  // de volta à vista do cômodo
  if (COMODOS3D[eu.def.comodo] && estado.dentro === eu.def.comodo) cena.voar(vistaDe(eu.def.comodo), 1.4);
}

// ---------------------------------------------------------------- câmera
// Durante a demonstração dá para chegar bem perto da junta.
function prepararCamera(def) {
  const { controles } = tres;
  if (guardado.camera) return;
  guardado.camera = { minD: controles.minDistance, maxD: controles.maxDistance };
  const g = def.tomadas.geral, d = new THREE.Vector3(...g.camera).distanceTo(new THREE.Vector3(...g.alvo));
  controles.minDistance = 0.15;
  controles.maxDistance = Math.max(controles.maxDistance, d * 1.4);
}
function devolverCamera() {
  const { controles } = tres, c = guardado.camera;
  if (!c) return;
  controles.minDistance = c.minD; controles.maxDistance = c.maxD;
  guardado.camera = null;
}

// ---------------------------------------------------------------- tocar
function quadro(agora) {
  if (!atual?.pronto) return;
  for (const o of atual.rotulos || []) o.userData.virarRotulo(tres.camera);   // rótulo para a câmera
  const dt = ultimoQuadro ? Math.min(0.1, (agora - ultimoQuadro) / 1000) : 0;
  ultimoQuadro = agora;
  if (!atual.tocando) return;
  const t = Math.min(atual.r.dur, atual.t + dt);
  if (t >= atual.r.dur) atual.tocando = false;
  ir(t, false);
}

// Mostra a demonstração no instante t. `pulo`: a câmera vai direto para a tomada daquele instante.
export function ir(t, pulo = false) {
  if (!atual?.r) return;
  const eu = atual, r = eu.r, m = eu.marcas;
  eu.t = Math.min(r.dur, Math.max(0, t));
  r.aplica(eu.t);
  luzDeTrabalho().shadow.needsUpdate = true;
  cena.redesenhar();

  const etapa = r.ultima(r.etapas, eu.t), legenda = r.ultima(r.legendas, eu.t), tomada = r.ultima(r.tomadas, eu.t), cura = r.ultima(r.curas, eu.t);
  if (etapa !== m.etapa) {
    m.etapa = etapa;
    $$('[data-etapa]', painel || document).forEach((b) => b.setAttribute('aria-current', String(b.dataset.etapa === etapa?.id)));
  }
  if (legenda !== m.legenda) { m.legenda = legenda; if (elLegenda) elLegenda.textContent = legenda ? legenda.texto : ''; }
  if (cura !== m.cura) {
    m.cura = cura;
    $$('[data-lista="cura"] > *', painel || document).forEach((li, i) => li.classList.toggle('is-ativo', !!cura && i <= cura.i));
    painel?.classList.toggle('is-curando', !!cura);
  }
  if (tomada && (tomada !== m.tomada || pulo)) {
    m.tomada = tomada;
    const destino = { ...tomadaDe(eu.def, tomada.nome), exato: true };
    // quem está girando a câmera não é interrompido (a volta ao roteiro cuida disso depois)
    const mexeu = cena.segurando() || performance.now() - cena.ultimoToque() < VOLTA_AO_ROTEIRO;
    if (pulo) {
      // chegou aqui de um salto: a câmera vai direto para onde estaria neste instante
      const i = r.tomadas.indexOf(tomada), f = tomada.reto && i > 0 ? Math.min(1, (eu.t - tomada.t) / tomada.dur) : 1;
      const de = i > 0 ? tomadaDe(eu.def, r.tomadas[i - 1].nome) : destino;
      cena.enquadrar({ camera: mistura(de.camera, destino.camera, f), alvo: mistura(de.alvo, destino.alvo, f), exato: true });
      if (f < 1 && eu.tocando) cena.voar(destino, tomada.dur * (1 - f), true);
    } else if (!mexeu) cena.voar(destino, tomada.dur, tomada.reto);
  }
  seguirRoteiro(eu, pulo);
  let primeiroNovo = null;
  for (const c of eu.chips || []) {
    c.el.classList.toggle('is-aceso', c.tempos[0] <= eu.t + 1e-6);
    const novo = c.tempos.some((tm) => eu.t >= tm - 1e-6 && eu.t - tm < 2.4);
    if (novo && !c.novo && !primeiroNovo) primeiroNovo = c.el;
    c.novo = novo;
    c.el.classList.toggle('is-novo', novo);
  }
  // no celular a linha rola de lado: o primeiro diferencial que acabou de ser dito vem para a vista
  if (primeiroNovo && elDiferenciais.scrollWidth > elDiferenciais.clientWidth + 1) {
    elDiferenciais.scrollTo({ left: primeiroNovo.offsetLeft - elDiferenciais.offsetLeft - 8, behavior: pulo ? 'auto' : 'smooth' });
  }
  if (elTempo && document.activeElement !== elTempo) elTempo.value = String(Math.round((eu.t / r.dur) * 1000));
  elTempo?.style.setProperty('--feito', (eu.t / r.dur * 100).toFixed(2) + '%');   // parte já vista da linha do tempo
  const fim = eu.t >= r.dur - 0.01;
  if (elTocar) { elTocar.dataset.estado = fim ? 'fim' : eu.tocando ? 'tocando' : 'pausado'; elTocar.setAttribute('aria-label', fim ? 'Repetir' : eu.tocando ? 'Pausar' : 'Continuar'); }
}

// Câmera de quem mexeu durante a demonstração:
// 1. O foco acompanha a demonstração: a cada quadro, o alvo do roteiro anda `d` desde o quadro
//    anterior, e alvo e câmera andam o mesmo `d` (cena.mover). O ângulo e a distância que a pessoa
//    escolheu ficam; se a ferramenta desce (box), a câmera desce junto.
// 2. Volta ao roteiro: com a demonstração tocando, VOLTA_AO_ROTEIRO ms depois do último toque a
//    câmera voa até o enquadramento do roteiro no instante em que o voo termina. Se nesse instante
//    a tomada ainda está andando em linha reta (`reto`), ela continua até o fim dessa tomada.
// m.alvo: alvo do roteiro no quadro anterior; m.toque: último toque já visto; m.fora: a câmera saiu
// do roteiro por causa de um toque.
function seguirRoteiro(eu, pulo) {
  const m = eu.marcas, r = eu.r;
  const roteiro = enquadramentoEm(eu, eu.t);
  if (m.alvo && !pulo) cena.mover(roteiro.alvo.map((v, i) => v - m.alvo[i]));
  m.alvo = roteiro.alvo;

  const toque = cena.ultimoToque();
  if (m.toque === undefined || pulo) { m.toque = toque; m.fora = false; }
  else if (toque !== m.toque) { m.toque = toque; m.fora = true; }
  if (!m.fora || !eu.tocando || cena.segurando() || cena.emVoo() || performance.now() - toque < VOLTA_AO_ROTEIRO) return;
  m.fora = false;
  const chegada = Math.min(r.dur, eu.t + VOO_DE_VOLTA);
  cena.voar({ ...enquadramentoEm(eu, chegada), exato: true }, VOO_DE_VOLTA).then((chegou) => {
    if (!chegou || atual !== eu || !eu.tocando) return;
    const tm = r.ultima(r.tomadas, eu.t);
    if (tm?.reto && eu.t < tm.t + tm.dur) cena.voar({ ...tomadaDe(eu.def, tm.nome), exato: true }, tm.t + tm.dur - eu.t, true);
  });
}

// botão tocar/pausar (no fim, recomeça)
export function tocarOuPausar() {
  if (!atual?.pronto) return;
  if (atual.t >= atual.r.dur - 0.01) { atual.tocando = true; ultimoQuadro = 0; return ir(0, true); }
  atual.tocando = !atual.tocando;
  ultimoQuadro = 0;
  ir(atual.t);
}
// botões Por que usar / Aplicação / Resultado
export function irParaEtapa(id) {
  const e = atual?.r?.etapas.find((x) => x.id === id);
  if (!e) return;
  atual.tocando = true;
  ultimoQuadro = 0;
  ir(e.t + 0.001, true);
}

// para testes e para abrir direto num instante: window.__demo.ir(12.5)
if (typeof window !== 'undefined') window.__demo = { ir: (t) => { if (atual) { atual.tocando = false; ir(t, true); } }, dur: () => atual?.r?.dur, pronto: () => !!atual?.pronto, abrir: abrirDemo, lista: () => Object.keys(DEMOS), t: () => atual?.t, def: () => atual?.def, tomadas: () => atual?.r?.tomadas.map(({ t, nome, dur }) => ({ t, nome, dur })), tocar: () => { if (atual) atual.tocando = true; }, camera: () => [tres?.camera.position.toArray(), tres?.controles.target.toArray()], cena: () => tres?.scene };
