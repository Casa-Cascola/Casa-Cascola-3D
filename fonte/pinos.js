// Gotas laranja dos cômodos: botões HTML que acompanham a casa 3D.
// A posição de cada gota (em metros) fica em fonte/dados.js, no campo `pino`.
import * as THREE from 'three';
import { COMODOS } from './dados.js';
import { $, estado, produtoPorId } from './util.js';
import { clonar, preencher } from './html.js';

const palco = $('[data-palco]');
const blocoAbertura = $('[data-abertura]');
export const camadaPinos = $('[data-pinos]');

// Uma gota por cômodo, copiada do <template data-modelo="pino"> do index.html.
const pinos = COMODOS.flatMap((c) => {
  const b = clonar('pino');
  if (!b) return [];
  b.dataset.comodo = c.id;
  b.setAttribute('aria-label', c.nome);
  camadaPinos.appendChild(preencher(b, c));
  return [{ el: b, c, p: new THREE.Vector3(...c.pino), n: c.normal ? new THREE.Vector3(...c.normal) : null }];
});

// Atualiza as classes das gotas a partir do estado:
//   - com um cômodo escolhido (estado.comodo), a gota dele fica ativa (is-ativo) e as outras apagadas;
//   - sem cômodo e com um produto na vista "Ver cômodos" (estado.produto), as gotas dos cômodos do
//     produto (campo `comodos` em dados.js) ficam em destaque (is-destaque) e as outras apagadas;
//   - sem nenhum dos dois, todas as gotas ficam normais.
export function atualizarPinos() {
  const doProduto = !estado.comodo && estado.produto ? new Set(produtoPorId[estado.produto]?.comodos || []) : null;
  for (const { el, c } of pinos) {
    const destaque = !!doProduto && doProduto.has(c.id);
    el.classList.toggle('is-ativo', estado.comodo === c.id);
    el.classList.toggle('is-destaque', destaque);
    el.classList.toggle('is-apagado', (!!estado.comodo && estado.comodo !== c.id) || (!!doProduto && !destaque));
  }
}

// Medidas dos elementos da gota em pixels: raio da gota e tamanho de cada nome. São lidas do layout
// uma vez e de novo quando a largura da tela muda (a letra muda de tamanho com a tela).
const med = { largura: 0, gota: 0, vao: 0 };
function medir(largura) {
  med.largura = largura;
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  med.gota = pinos[0]?.el.querySelector('.pino__gota')?.offsetWidth || 1.9 * rem;
  med.vao = 0.5 * rem;
  for (const pin of pinos) {
    const nome = pin.el.querySelector('.pino__nome');
    // o nome escondido (display: none) mede zero: mostra para medir
    pin.el.classList.remove('is-sem-nome');
    pin.w = nome?.offsetWidth || 0; pin.h = nome?.offsetHeight || 0;
    pin.lado = 'direita';
  }
}

// Gotas que cairiam uma em cima da outra (casa pequena na tela do celular) se afastam ao longo da
// linha entre elas, no máximo AFASTA da largura da gota a partir do ponto do cômodo.
const AFASTA = 0.7;
function afastarGotas(lista) {
  const min = med.gota * 0.98;
  for (let volta = 0; volta < 6; volta++) for (let i = 0; i < lista.length; i++) for (let j = i + 1; j < lista.length; j++) {
    const a = lista[i], b = lista[j];
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= min) continue;
    if (d < 0.01) { dx = 1; dy = 0; d = 1; }
    const e = (min - d) / 2 / d;
    a.x -= dx * e; a.y -= dy * e; b.x += dx * e; b.y += dy * e;
  }
  const lim = med.gota * AFASTA;
  for (const p of lista) {
    const dx = p.x - p.x0, dy = p.y - p.y0, d = Math.hypot(dx, dy);
    if (d > lim) { p.x = p.x0 + dx * lim / d; p.y = p.y0 + dy * lim / d; }
  }
}

// Lugar do nome de cada gota: à direita, à esquerda, em cima ou embaixo, o primeiro que não cobre
// outra gota, outro nome nem sai da tela; se nenhum serve, a gota fica sem nome. As gotas em destaque
// escolhem primeiro e, depois delas, as mais perto da câmera. O lugar atual tem preferência, para o
// nome não ficar trocando de lado enquanto a casa gira.
const LUGARES = ['direita', 'esquerda', 'acima', 'abaixo'];
const fixos = [$('[data-acao="voltar"]'), $('.gaveta__alca'), $('.gaveta__corpo')];
function arrumarNomes(lista, w, esq, topo) {
  const r = med.gota / 2, ocupado = lista.map((p) => ({ dono: p, x0: p.x - r, x1: p.x + r, y0: p.y - med.gota, y1: p.y }));
  // o botão Voltar, a alça e o menu também ocupam lugar (retângulos na tela, levados para o canvas)
  for (const el of fixos) {
    const c = el && !el.hidden && el.getBoundingClientRect();
    if (c && c.width) ocupado.push({ dono: el, x0: c.left - esq, x1: c.right - esq, y0: c.top - topo, y1: c.bottom - topo });
  }
  const livre = (c, dono) => c.x0 > 2 && c.x1 < w - 2 && c.y0 > 2 && !ocupado.some((o) => o.dono !== dono && c.x0 < o.x1 + 2 && c.x1 > o.x0 - 2 && c.y0 < o.y1 + 1 && c.y1 > o.y0 - 1);
  const peso = (p) => (p.el.classList.contains('is-ativo') || p.el.classList.contains('is-destaque') ? 0 : p.el.classList.contains('is-apagado') ? 2 : 1);
  for (const p of [...lista].sort((a, b) => peso(a) - peso(b) || a.z - b.z)) {
    const caixa = (lado) => {
      const x0 = lado === 'direita' ? p.x + r + med.vao : lado === 'esquerda' ? p.x - r - med.vao - p.w : p.x - p.w / 2;
      const y0 = lado === 'acima' ? p.y - med.gota * 1.12 - p.h - 2 : lado === 'abaixo' ? p.y + med.gota * 0.12 + 2 : p.y - r - p.h / 2;
      return { dono: p, x0, x1: x0 + p.w, y0, y1: y0 + p.h };
    };
    const lado = [p.lado, ...LUGARES.filter((l) => l !== p.lado)].find((l) => livre(caixa(l), p));
    if (lado) { p.lado = lado; ocupado.push(caixa(lado)); }
    for (const l of LUGARES) p.el.classList.toggle('is-' + l, l !== 'direita' && p.lado === l);
    p.el.classList.toggle('is-sem-nome', !lado);
  }
}

// Chamada pela cena a cada quadro desenhado: leva cada gota para o ponto da tela
// onde o cômodo está, e esconde as que ficaram atrás da casa.
const tmp = new THREE.Vector3();
const olhar = new THREE.Vector3();
export function posicionarPinos(camera, canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  // na abertura, a gota não fica por cima do título
  const rs = estado.modo === 'abertura' ? [...blocoAbertura.children].map((el) => el.getBoundingClientRect()) : [];
  const { top, left } = palco.getBoundingClientRect();
  if (w !== med.largura && camadaPinos.offsetWidth) medir(w);
  const visiveis = [];
  for (const pin of pinos) {
    tmp.copy(pin.p).project(camera);
    let oculto = tmp.z > 1 || Math.abs(tmp.x) > 1.1 || Math.abs(tmp.y) > 1.1;
    if (!oculto && pin.n) oculto = olhar.copy(camera.position).sub(pin.p).normalize().dot(pin.n) < 0.12;
    const x = (tmp.x * 0.5 + 0.5) * w, y = (-tmp.y * 0.5 + 0.5) * h;
    if (!oculto) for (const r of rs) if (x > r.left - 20 && x < r.right + 140 && y + top > r.top - 30 && y + top < r.bottom + 10) oculto = true;
    pin.el.classList.toggle('is-oculto', oculto);
    if (oculto) continue;
    pin.x = pin.x0 = x; pin.y = pin.y0 = y; pin.z = tmp.z;
    visiveis.push(pin);
  }
  afastarGotas(visiveis);
  arrumarNomes(visiveis, w, left, top);
  for (const pin of visiveis) pin.el.style.transform = `translate3d(${pin.x.toFixed(1)}px, ${pin.y.toFixed(1)}px, 0)`;
}
