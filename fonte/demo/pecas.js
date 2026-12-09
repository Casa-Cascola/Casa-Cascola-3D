// Embalagens e ferramentas das demonstrações, modeladas em código.
// As embalagens usam a foto oficial do produto (modelos/rotulos.js): o contorno da foto
// vira um sólido de revolução e a própria foto é projetada de volta, como rótulo.
// Convenção das ferramentas: a ponta que trabalha fica na origem e o cabo vai para +Y.
import * as THREE from 'three';
import { mistura, degrau } from './motor.js';
import { relevo } from './materia.js';

const mat = (cor, rug = 0.5, metal = 0, extra = {}) => new THREE.MeshStandardMaterial({ color: cor, roughness: rug, metalness: metal, ...extra });
const ACO = () => mat('#b9bcc0', 0.32, 0.9);
const FERRO = () => mat('#2c3037', 0.5, 0.6);
const sombras = (o) => { o.traverse((x) => { if (x.isMesh) { x.castShadow = true; x.receiveShadow = true; } }); return o; };
function caixa(w, h, d, m, x = 0, y = 0, z = 0) { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); return o; }
function cilindro(rTopo, rBase, h, m, x = 0, y = 0, z = 0, lados = 24) { const o = new THREE.Mesh(new THREE.CylinderGeometry(rTopo, rBase, h, lados), m); o.position.set(x, y, z); return o; }

// ---------------------------------------------------------------- rótulos
let pedido;
export function carregarRotulos() {
  return (pedido ||= new Promise((ok, erro) => {
    if (window.CASCOLA_ROTULOS) return ok();
    const s = document.createElement('script');
    s.src = 'modelos/rotulos.js';
    s.onload = () => ok();
    s.onerror = () => erro(new Error('Falta o arquivo modelos/rotulos.js'));
    document.head.appendChild(s);
  }));
}
function texturaDoRotulo(r) {
  const t = new THREE.TextureLoader().load(r.img);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Embalagem com `altura` metros, em pé, com a base na origem e a frente do rótulo para +Z.
// `achatar`: bisnaga (redonda no ombro, achatada no fundo).
export function embalagem(id, altura, { achatar = false } = {}) {
  const r = window.CASCOLA_ROTULOS?.[id];
  if (!r) return sombras(cilindro(altura * 0.11, altura * 0.11, altura, mat('#0e2b58', 0.4), 0, altura / 2, 0));
  const plastico = new THREE.MeshPhysicalMaterial({ map: texturaDoRotulo(r), roughness: 0.36, clearcoat: 0.35, clearcoatRoughness: 0.25 });
  if (r.tipo === 'caixa') {
    const larg = altura * r.aspecto * 0.915, prof = altura * 0.2;
    plastico.map.repeat.set(0.915, 1); plastico.map.offset.set(0.085, 0);
    const azul = mat('#0f2a5a', 0.45);
    const o = new THREE.Mesh(new THREE.BoxGeometry(larg, altura, prof), [azul, azul, azul, azul, plastico, azul]);
    o.position.y = altura / 2;
    const g = new THREE.Group(); g.add(o);
    return sombras(g);
  }
  const pts = [new THREE.Vector2(0, 0), ...r.perfil.map(([raio, y]) => new THREE.Vector2(Math.max(raio, 0.002) * altura, y * altura)), new THREE.Vector2(0, altura)];
  const g = new THREE.LatheGeometry(pts, 40);
  const p = g.attributes.position, uv = g.attributes.uv, rmax = r.raio * altura;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / altura;
    if (achatar) p.setZ(i, p.getZ(i) * mistura(0.07, 1, degrau(0.02, 0.62, y)));
    uv.setXY(i, 0.5 + (0.46 * p.getX(i)) / rmax, Math.max(y, 0.06));   // a foto é projetada de frente; o fundo usa a cor do corpo, e não a sombra da foto
  }
  g.computeVertexNormals();
  return sombras(new THREE.Mesh(g, plastico));
}

// ---------------------------------------------------------------- pistola aplicadora com cartucho
// A ponta do bico fica na origem; o corpo segue por +Y; o cabo fica do lado +Z.
// Pistola comum de silicone: berço em meia-cana de aço zincado, placa da frente com o encaixe
// do bico, cabo de empunhadura emborrachado, gatilho de aço e haste com argola atrás.
//   userData.apertar(k): k de 0 a 1, quanto do produto já saiu (a haste entra; o gatilho pulsa)
// ---------------------------------------------------------------- pistola do Blender
// A pistola aplicadora modelada no Blender (ferramentas_cascola.blend -> modelos/ferramentas/pistola.glb,
// pelo ferramentas/exportar_pistola.py), com o cartucho Banheiro e Cozinha. Mesma pose da pistola
// feita aqui embaixo: ponta do bico na origem, cartucho para +Y, cabo para +Z.
// Os cartuchos dos outros produtos vêm de modelos/ferramentas/cartuchos_cascola.glb (também do
// Blender): um nó Cartucho_<nome> por produto, com os filhos Cartucho_<nome>_Bico, _Corpo (plástico
// + rótulo) e _Embolo, na mesma posição local do cartucho que está dentro da pistola.
// Sem a pistola, ou para um produto sem cartucho, fica a pistola feita aqui.
const ARQUIVO_PISTOLA = 'modelos/ferramentas/pistola.glb';
const ARQUIVO_CARTUCHOS = 'modelos/ferramentas/cartuchos_cascola.glb';
const PRODUTO_DA_PISTOLA = 'silicone-banheiro-cozinha';
const PARTES_DO_CARTUCHO = ['Bico', 'Corpo', 'Embolo'];
// <nome> no arquivo de cartuchos -> id do produto em dados.js, quando os dois são diferentes
const ID_DO_CARTUCHO = { 'adesivo-montagem-pl500': 'pl500', 'adesivo-montagem-pl600': 'pl600', 'adesivo-montagem-pl700': 'pl700' };
const cartuchos = {};                            // id do produto -> nó Cartucho_<nome> do arquivo
let pistolaBlender = null, carregandoPistola = null;

// Indexa os cartuchos do arquivo pelo id do produto. Os nós ficam só na memória (não vão para a
// cena); as cópias usadas na pistola compartilham malhas, materiais e texturas com eles.
function indexarCartuchos(raiz) {
  for (const no of raiz.children) {
    const nome = no.name.replace(/^Cartucho_/, '');
    if (nome === no.name) continue;
    cartuchos[ID_DO_CARTUCHO[nome] || nome] = no;
  }
}

// Carrega a pistola e os cartuchos do Blender. Chamada uma vez; as chamadas seguintes devolvem a
// mesma promessa. Se a pistola falhar, as demonstrações usam a pistola feita em código; se só os
// cartuchos falharem, a pistola do Blender continua com o cartucho Banheiro e Cozinha.
export function carregarFerramentas(carregar) {
  carregandoPincel ||= carregar(ARQUIVO_PINCEL).then((m) => (pincelBlender = m), (e) => {
    console.warn('O pincel do Blender não carregou; as demonstrações usam o pincel feito em código.', e);
    return null;
  });
  carregandoPistola ||= Promise.all([
    carregar(ARQUIVO_PISTOLA),
    carregar(ARQUIVO_CARTUCHOS).then(indexarCartuchos, (e) => console.warn('Os cartuchos do Blender não carregaram.', e)),
  ]).then(([m]) => (pistolaBlender = m), (e) => {
    console.warn('A pistola do Blender não carregou; as demonstrações usam a pistola simples.', e);
    return null;
  });
  carregandoEspatula ||= carregar(ARQUIVO_ESPATULA).then((m) => (espatulaBlender = m), (e) => {
    console.warn('A espátula dentada do Blender não carregou; as demonstrações usam a espátula feita em código.', e);
    return null;
  });
  carregandoEstilete ||= carregar(ARQUIVO_ESTILETE).then((m) => (estileteBlender = m), (e) => {
    console.warn('O estilete do Blender não carregou; as demonstrações usam o estilete feito em código.', e);
    return null;
  });
  carregandoSargento ||= carregar(ARQUIVO_SARGENTO).then((m) => (sargentoBlender = m), (e) => {
    console.warn('O sargento do Blender não carregou; as demonstrações usam o sargento feito em código.', e);
    return null;
  });
  return Promise.all([carregandoPistola, carregandoPincel, carregandoEspatula, carregandoEstilete, carregandoSargento]);
}

// ---------------------------------------------------------------- estilete do Blender
// Estilete de lâmina de 18 mm (estilete.blend -> modelos/ferramentas/estilete.glb, pelo
// ferramentas/exportar_estilete.py): ponta da lâmina na origem, corpo para +Y, lâmina no plano YZ
// (espessura em X) com o fio no lado +Z. Peças que andam: Estilete_Lamina e Estilete_Trava, que
// recolhem 32 mm em +Y.
const ARQUIVO_ESTILETE = 'modelos/ferramentas/estilete.glb';
let estileteBlender = null, carregandoEstilete = null;
const RECOLHE_LAMINA = 0.032;

// userData.lamina(k): k = 1 lâmina para fora (30 mm), k = 0 recolhida dentro do corpo. Sem o
// arquivo, um estilete simples feito em código, com as mesmas medidas e a mesma pose.
export function estilete() {
  const g = new THREE.Group();
  let lamina, trava, yLamina = 0, yTrava = 0;
  if (estileteBlender) {
    const modelo = estileteBlender.clone(true);
    modelo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    g.add(modelo);
    lamina = modelo.getObjectByName('Estilete_Lamina'); trava = modelo.getObjectByName('Estilete_Trava');
  } else {
    // corpo (14 x 25 mm, de y = 30 a 165 mm) e lâmina (0,5 mm, 18 mm de largura, ponta na origem)
    g.add(caixa(0.014, 0.135, 0.025, mat('#f2c200', 0.4), 0, 0.0975, -0.009));
    lamina = new THREE.Group();
    const forma = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.0108, -0.018), new THREE.Vector2(0.06, -0.018), new THREE.Vector2(0.06, 0)]);
    const chapa = new THREE.Mesh(new THREE.ExtrudeGeometry(forma, { depth: 0.0005, bevelEnabled: false }), mat('#c9ccd1', 0.25, 1));
    // a forma é desenhada no plano XY e extrudada em Z; a rotação leva X da forma para Y da ferramenta,
    // Y para Z e Z (espessura) para X; o deslocamento centra a espessura em x = 0
    chapa.quaternion.setFromRotationMatrix(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1));
    chapa.position.x = -0.00025;
    lamina.add(chapa); g.add(lamina);
    trava = caixa(0.006, 0.012, 0.004, mat('#1b1b1b', 0.6), 0, 0.06, -0.0235); g.add(trava);
  }
  // a lâmina corta: nos testes de colisão, ela pode passar por peças marcadas userData.cortavel
  if (lamina) { yLamina = lamina.position.y; lamina.userData.corta = true; }
  if (trava) yTrava = trava.position.y;
  g.userData.lamina = (k) => {
    if (lamina) lamina.position.y = yLamina + (1 - k) * RECOLHE_LAMINA;
    if (trava) trava.position.y = yTrava + (1 - k) * RECOLHE_LAMINA;
  };
  return sombras(g);
}

// ---------------------------------------------------------------- sargento do Blender
// Sargento (grampo F) modelado no Blender (sargento.blend -> modelos/ferramentas/sargento.glb, pelo
// ferramentas/exportar_sargento.py), na convenção do sargento() de código: sapata fixa com a face em
// x = 0 (virada para +X), barra em y = 0,055 (garganta), grupo Sargento_Movel com a origem na face da
// sapata móvel (posição x = abertura) e Sargento_Manopla (sapata, fuso e cabo) girando em volta de X.
const ARQUIVO_SARGENTO = 'modelos/ferramentas/sargento.glb';
let sargentoBlender = null, carregandoSargento = null;
const GARGANTA_BLENDER = 0.055;

// userData.abrir(v): abertura entre as sapatas (m); userData.girar(a): ângulo da manopla (rad).
// Sem o arquivo (ou com outra garganta), o sargento feito em código.
export function sargentoCascola(maximo = 0.14, garganta = GARGANTA_BLENDER) {
  if (!sargentoBlender || Math.abs(garganta - GARGANTA_BLENDER) > 1e-4) {
    const g = sargento(maximo, garganta);
    g.userData.girar = () => {};
    return g;
  }
  const g = new THREE.Group(), modelo = sargentoBlender.clone(true);
  modelo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(modelo);
  const movel = modelo.getObjectByName('Sargento_Movel'), manopla = modelo.getObjectByName('Sargento_Manopla');
  g.userData.abrir = (v) => { movel.position.x = v; };
  g.userData.girar = (a) => { manopla.rotation.x = a; };
  g.userData.abrir(maximo);
  return g;
}

// ---------------------------------------------------------------- espátula dentada do Blender
// A espátula de plástico modelada no Blender (espatula_dentada.blend -> modelos/ferramentas/
// espatula_dentada.glb, pelo ferramentas/exportar_espatula.py): ponta dos dentes na origem, cabo para
// +Y, largura (10 cm) ao longo de X, espessura ao longo de Z, a mesma pose da espatula() de código.
const ARQUIVO_ESPATULA = 'modelos/ferramentas/espatula_dentada.glb';
let espatulaBlender = null, carregandoEspatula = null;
// Entalhes da espátula (medidos na espatula_dentada.blend, em metros, escala 1): 17 entalhes de
// 1,2 mm de largura e 2,6 mm de fundo, com o centro em x = k · 5,575 mm (k = -8 ... 8). A cola passa
// pelos entalhes e fica em filetes; os dentes raspam o resto até uma camada fina.
export const ENTALHES_ESPATULA = { passo: 0.005575, k: 8, largura: 0.0012, fundo: 0.0026, largura_total: 0.0996 };

// Espátula dentada na escala pedida (1 = 10 cm de largura). Sem o arquivo, uma espátula lisa de
// plástico com a mesma largura.
export function espatulaDentada(escala = 1) {
  if (!espatulaBlender) return espatula(0.0996 * escala, { corLamina: '#ecebe6', corCabo: '#ecebe6', comprimento: 0.09 * escala });
  const g = new THREE.Group(), modelo = espatulaBlender.clone(true);
  modelo.scale.setScalar(escala);
  modelo.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.add(modelo);
  return g;
}

// ---------------------------------------------------------------- pincel do Blender
// O pincel de 1 polegada modelado no Blender (pincel.blend -> modelos/ferramentas/pincel.glb, pelo
// ferramentas/exportar_pincel.py): ponta das cerdas na origem, cabo para +Y, largura ao longo de X,
// a mesma pose do pincel feito em código. As cerdas (Pincel_1pol_Cerdas) ganham o mesmo shader do
// pincel de código: dobram no vertex shader e ficam da cor da cola, brilhando, na parte molhada.
const ARQUIVO_PINCEL = 'modelos/ferramentas/pincel.glb';
let pincelBlender = null, carregandoPincel = null;
const RAIZ_CERDAS = 0.046;                       // altura em que as cerdas entram na virola (do .blend)

// Mesmos userData do pincel(): dobrar(dx, dz, dy), abrir(k), molhar(k, cor). Largura das cerdas:
// 3,4 cm × escala. `escala` aumenta ou diminui o pincel inteiro por igual (0,5 = pincel de meia
// polegada, para bordas estreitas). Sem o arquivo, devolve o pincel feito em código com a mesma largura.
export function pincelCascola(escala = 1) {
  if (!pincelBlender) return pincel(0.034 * escala);
  const g = new THREE.Group(), modelo = pincelBlender.clone(true);
  modelo.scale.setScalar(escala);
  const u = { dobra: { value: new THREE.Vector3() }, abre: { value: 0 }, cola: { value: 0 }, corCola: { value: new THREE.Color('#f3f1ea') }, L: { value: RAIZ_CERDAS } };
  modelo.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    if (!/Cerdas/.test(o.name)) return;
    o.material = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
      const c = m.clone();
      c.side = THREE.DoubleSide;
      // y = altura na malha (0 na ponta, RAIZ_CERDAS na virola): a ponta dobra mais que a raiz
      c.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, { uDobra: u.dobra, uAbre: u.abre, uCola: u.cola, uCorCola: u.corCola, uL: u.L });
        sh.vertexShader = 'uniform vec3 uDobra; uniform float uAbre; uniform float uL; varying float vAlturaCerda;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
          #include <begin_vertex>
          float soltaCerda = clamp(1.0 - position.y / uL, 0.0, 1.0);
          float curvaCerda = soltaCerda * soltaCerda;
          transformed.x += uDobra.x * curvaCerda + position.x * uAbre * 0.9 * curvaCerda;
          transformed.z += uDobra.z * curvaCerda;
          transformed.y += uDobra.y * curvaCerda;
          vAlturaCerda = position.y / uL;`);
        sh.fragmentShader = 'uniform float uCola; uniform vec3 uCorCola; varying float vAlturaCerda;\n' + sh.fragmentShader
          .replace('#include <color_fragment>', `#include <color_fragment>
          // a cola sobe pelas cerdas a partir da ponta; a borda da parte molhada é irregular
          float limiteCola = 0.36 + 0.06 * sin(vAlturaCerda * 90.0 + gl_FragCoord.x * 0.05);
          float molhado = uCola * (1.0 - smoothstep(limiteCola, limiteCola + 0.14, vAlturaCerda));
          diffuseColor.rgb = mix(diffuseColor.rgb, uCorCola * 0.95, molhado * 0.88);`)
          .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = mix(roughnessFactor, 0.1, molhado);`);
      };
      c.customProgramCacheKey = () => 'cerdas-pincel-blender-' + m.name;
      return c;
    });
    if (o.material.length === 1) o.material = o.material[0];
  });
  g.add(modelo);
  // a dobra chega em metros do mundo; o shader trabalha nas medidas da malha (antes da escala)
  g.userData.dobrar = (dx, dz, dy = 0) => u.dobra.value.set(dx / escala, dy / escala, dz / escala);
  g.userData.abrir = (k) => { u.abre.value = k; };
  g.userData.molhar = (k, c) => { u.cola.value = k; if (c) u.corCola.value.set(c); };
  return g;
}

// Quanto a ferramenta `obj` passa da origem dela para o lado de dentro de uma superfície com normal
// `normal` (vetor do mundo, para fora da superfície) quando ela está girada por `quat`: o maior
// -(ponto · normal) entre os vértices de todas as malhas (metros, 0 se nada passa). Serve para
// apoiar a ferramenta pela parte que encosta primeiro: um pincel inclinado encosta pelo canto das
// cerdas, que fica mais baixo que a ponta do meio (a origem).
export function fundoNaDirecao(obj, quat, normal = [0, 1, 0]) {
  obj.updateMatrixWorld(true);
  const n = new THREE.Vector3(...normal).normalize(), inv = obj.matrixWorld.clone().invert();
  const m = new THREE.Matrix4(), p = new THREE.Vector3();
  let fundo = 0;
  obj.traverse((o) => {
    if (!o.isMesh) return;
    m.copy(inv).multiply(o.matrixWorld);                // vértice -> espaço da ferramenta
    const pos = o.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      p.fromBufferAttribute(pos, i).applyMatrix4(m).applyQuaternion(quat);
      fundo = Math.max(fundo, -p.dot(n));
    }
  });
  return fundo;
}

// Troca o cartucho de dentro da pistola `g` pelo cartucho do produto `id`: cada parte
// (Cartucho_Bico, _Corpo, _Embolo) é substituída por uma cópia da parte correspondente do arquivo
// de cartuchos, com o mesmo nome, o mesmo pai e a mesma posição local da parte original, para que
// apertar() e virarRotulo() continuem achando as peças pelo nome.
function trocarCartucho(g, id) {
  const fonte = cartuchos[id];
  if (!fonte) return;
  for (const parte of PARTES_DO_CARTUCHO) {
    const velha = g.getObjectByName('Cartucho_' + parte), modelo = fonte.getObjectByName(fonte.name + '_' + parte);
    if (!velha || !modelo) continue;
    const nova = modelo.clone(true);
    nova.name = velha.name;
    nova.position.copy(velha.position);
    nova.quaternion.copy(velha.quaternion);
    nova.scale.copy(velha.scale);
    const pai = velha.parent;
    pai.remove(velha);
    pai.add(nova);
  }
}

// O corpo do cartucho do Blender é um cilindro maciço com um rebaixo raso no fundo (o disco do fundo
// fica a 4 mm da borda). A haste e o êmbolo, que andam para dentro do cartucho, atravessavam esse
// disco. Esta função transforma o fundo num tubo aberto, como o cartucho de verdade:
//   1) apaga os triângulos do disco do fundo (todos no mesmo plano y = yDisco do espaço da pistola e
//      dentro do raio interno da borda);
//   2) acrescenta a parede interna do tubo (cilindro de raio rDisco, de yDisco até FUNDO_TUBO metros
//      para dentro), por onde o êmbolo corre.
// As contas são feitas no espaço local da pistola (eixo do cartucho = Y, ponta do bico em y = 0) e
// os vértices novos voltam para o espaço da malha pela matriz inversa. A geometria é compartilhada
// entre as cópias: a marca userData.fundoAberto faz o trabalho uma vez só.
// Devolve a posição y (espaço da pistola) do fundo aberto.
const FUNDO_TUBO = 0.075;
function abrirFundoDoCartucho(g, corpo) {
  g.updateMatrixWorld(true);
  const paraPistola = new THREE.Matrix4(), p = new THREE.Vector3();
  const invG = g.matrixWorld.clone().invert();
  let yFundo = null;
  corpo.traverse((m) => {
    if (!m.isMesh || /Rotulo/i.test(m.material.name)) return;
    paraPistola.copy(invG).multiply(m.matrixWorld);
    const geo = m.geometry;
    if (geo.userData.fundoAberto != null) { yFundo = geo.userData.fundoAberto; return; }
    const pos = geo.attributes.position;
    // disco do fundo: o vértice do centro (raio ~0) mais para trás (maior y)
    let yDisco = -Infinity;
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(paraPistola); if (Math.hypot(p.x, p.z) < 1e-4 && p.y > yDisco) yDisco = p.y; }
    if (!isFinite(yDisco)) return;
    let rDisco = 0;
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(paraPistola); if (Math.abs(p.y - yDisco) < 4e-4) rDisco = Math.max(rDisco, Math.hypot(p.x, p.z)); }
    // 1) geometria sem índice (cada triângulo com os seus 3 vértices) e sem os triângulos do disco
    const solta = geo.index ? geo.toNonIndexed() : geo.clone();
    const nomes = Object.keys(solta.attributes), sp = solta.attributes.position;
    const fica = [];
    for (let t = 0; t < sp.count / 3; t++) {
      let noDisco = true;
      for (let k = 0; k < 3; k++) {
        p.fromBufferAttribute(sp, t * 3 + k).applyMatrix4(paraPistola);
        if (Math.abs(p.y - yDisco) > 4e-4 || Math.hypot(p.x, p.z) > rDisco + 2e-4) { noDisco = false; break; }
      }
      if (!noDisco) fica.push(t);
    }
    // 2) parede interna: N faixas em volta do eixo, de yDisco - FUNDO_TUBO até yDisco, normal para o eixo
    const N = 48, paraMalha = paraPistola.clone().invert(), normalMalha = new THREE.Matrix3().getNormalMatrix(paraMalha);
    const novos = [];   // [posição (malha), normal (malha), u, v] de cada vértice novo
    const vert = (ang, y) => {
      const pp = new THREE.Vector3(Math.cos(ang) * rDisco, y, Math.sin(ang) * rDisco).applyMatrix4(paraMalha);
      const nn = new THREE.Vector3(-Math.cos(ang), 0, -Math.sin(ang)).applyMatrix3(normalMalha).normalize();
      return [pp, nn, ang / (Math.PI * 2), (yDisco - y) / FUNDO_TUBO];
    };
    for (let i = 0; i < N; i++) {
      const a0 = (i / N) * Math.PI * 2, a1 = ((i + 1) / N) * Math.PI * 2, y0 = yDisco - FUNDO_TUBO, y1 = yDisco;
      const A = vert(a0, y0), B = vert(a1, y0), C = vert(a1, y1), D = vert(a0, y1);
      novos.push(A, C, B, A, D, C);
    }
    // 3) junta: atributos dos triângulos que ficam + os vértices novos (atributos que não são posição,
    //    normal ou uv recebem zero)
    const total = fica.length * 3 + novos.length, nova = new THREE.BufferGeometry();
    for (const nome of nomes) {
      const at = solta.attributes[nome], tam = at.itemSize, arr = new Float32Array(total * tam);
      let o = 0;
      for (const t of fica) for (let k = 0; k < 3; k++) { for (let c = 0; c < tam; c++) arr[o + c] = at.getComponent(t * 3 + k, c); o += tam; }
      for (const [pp, nn, u, v] of novos) {
        if (nome === 'position') arr.set([pp.x, pp.y, pp.z], o);
        else if (nome === 'normal') arr.set([nn.x, nn.y, nn.z], o);
        else if (nome === 'uv') arr.set([u, v], o);
        o += tam;
      }
      nova.setAttribute(nome, new THREE.BufferAttribute(arr, tam));
    }
    nova.userData.fundoAberto = yDisco;
    geo.copy(nova);                      // troca o conteúdo da geometria compartilhada (todas as cópias)
    geo.computeBoundingBox(); geo.computeBoundingSphere();
    yFundo = yDisco;
  });
  return yFundo;
}

function pistolaDoBlender(id = PRODUTO_DA_PISTOLA) {
  const g = pistolaBlender.clone(true);          // malhas e materiais compartilhados entre as cópias
  const peca = (nome) => g.getObjectByName(nome);
  trocarCartucho(g, id);
  const haste = peca('Pistola_Haste'), embolo = peca('Cartucho_Embolo'), gatilho = peca('Pistola_Gatilho');
  const corpo = peca('Cartucho_Corpo');
  // fundo do cartucho aberto; o êmbolo (e a haste, encaixada atrás dele) vão para o fundo do tubo:
  // a face de trás do êmbolo fica 0,2 mm para dentro da abertura
  const yFundo = abrirFundoDoCartucho(g, corpo);
  if (yFundo != null) {
    g.updateMatrixWorld(true);
    const invG = g.matrixWorld.clone().invert(), p = new THREE.Vector3();
    let yTras = -Infinity;
    const pe = embolo.isMesh ? [embolo] : []; embolo.traverse((m) => { if (m.isMesh && !pe.includes(m)) pe.push(m); });
    for (const m of pe) { const pos = m.geometry.attributes.position, M = invG.clone().multiply(m.matrixWorld); for (let i = 0; i < pos.count; i++) yTras = Math.max(yTras, p.fromBufferAttribute(pos, i).applyMatrix4(M).y); }
    const recua = yFundo - 0.0002 - yTras;      // metros, no eixo Y da pistola (o pai de cada peça não gira nem escala)
    haste.position.y += recua; embolo.position.y += recua;
  }
  const yHaste = haste.position.y, yEmbolo = embolo.position.y;
  const apertar = gatilho.userData.cascola_apertar_rad ?? -0.314;
  // a haste empurra o êmbolo para o bico enquanto o cordão sai; o gatilho bombeia
  g.userData.apertar = (k) => {
    const curso = 0.06 * k;
    haste.position.y = yHaste - curso;
    embolo.position.y = yEmbolo - curso;
    gatilho.rotation.x = apertar * Math.abs(Math.sin(k * 40));
  };
  // O rótulo inteiro à vista: o berço é um meio tubo aberto do lado oposto ao cabo (-Z), e o
  // rótulo do arquivo olha para +X, na beirada da abertura. O cartucho gira no próprio eixo para o
  // rótulo ficar no meio da abertura e, dentro dela, virado para a câmera (até 43° para cada lado).
  // O cartucho é um cilindro: girar no eixo não muda o contorno, só o lado do rótulo que aparece.
  const ABERTURA = Math.PI / 2, FOLGA = 0.75, local = new THREE.Vector3();
  corpo.rotation.y = ABERTURA;
  g.userData.virarRotulo = (camera) => {
    local.setFromMatrixPosition(camera.matrixWorld);
    corpo.parent.worldToLocal(local);
    const para = Math.atan2(-local.z, local.x);                      // ângulo que leva +X até a câmera
    const d = THREE.MathUtils.euclideanModulo(para - ABERTURA + Math.PI, Math.PI * 2) - Math.PI;
    corpo.rotation.y = ABERTURA + THREE.MathUtils.clamp(d, -FOLGA, FOLGA);
  };
  g.userData.doBlender = true;
  g.traverse((o) => { o.userData.compartilhado = true; });
  return g;
}

// Pistola com o cartucho do produto `id`: a do Blender, quando ela carregou e existe cartucho do
// produto (o de dentro da pistola ou um do arquivo de cartuchos); senão, a pistola feita em código.
export function pistola(id, opcoes = {}) {
  if (pistolaBlender && (id === PRODUTO_DA_PISTOLA || cartuchos[id])) return pistolaDoBlender(id);
  return pistolaSimples(id, opcoes);
}

// Pistola feita em código (a de antes do modelo do Blender).
export function pistolaSimples(id, { corBico = '#f1f0ea' } = {}) {
  const g = new THREE.Group();
  const zinco = mat('#c4c7cb', 0.34, 0.85), borracha = mat('#1c1e22', 0.72, 0.05);
  // bico do cartucho (plástico branco leitoso) e a rosca dele
  const plasticoBico = new THREE.MeshPhysicalMaterial({ color: corBico, roughness: 0.38, transmission: 0, clearcoat: 0.3, clearcoatRoughness: 0.4 });
  const bico = cilindro(0.0086, 0.0022, 0.095, plasticoBico, 0, 0.0475, 0, 20);
  const rosca = cilindro(0.0118, 0.0118, 0.018, plasticoBico, 0, 0.103, 0, 24);
  for (let i = 0; i < 4; i++) { const f = cilindro(0.0123, 0.0123, 0.0016, plasticoBico, 0, 0.097 + i * 0.004, 0, 24); g.add(f); }   // filetes da rosca
  // cartucho de ponta-cabeça: o bico do cartucho aponta para a ponta
  const cart = embalagem(id, 0.225);
  cart.rotation.z = Math.PI; cart.position.y = 0.335;
  // berço em meia-cana (do lado do cabo), com a borda enrolada
  const berco = new THREE.Mesh(new THREE.CylinderGeometry(0.0298, 0.0298, 0.222, 30, 1, true, -Math.PI / 2, Math.PI), new THREE.MeshStandardMaterial({ color: '#c4c7cb', roughness: 0.34, metalness: 0.85, side: THREE.DoubleSide }));
  berco.position.y = 0.226;
  const bordaE = cilindro(0.0018, 0.0018, 0.222, zinco, -0.0298, 0.226, 0, 8), bordaD = cilindro(0.0018, 0.0018, 0.222, zinco, 0.0298, 0.226, 0, 8);
  // placa da frente: segura o cartucho e tem o encaixe em U do bico
  const frente = new THREE.Shape();
  frente.moveTo(-0.033, -0.02); frente.lineTo(-0.0125, -0.02); frente.lineTo(-0.0125, 0);
  frente.absarc(0, 0, 0.0125, Math.PI, 0, true);
  frente.lineTo(0.0125, -0.02); frente.lineTo(0.033, -0.02); frente.lineTo(0.033, 0.03);
  frente.absarc(0, 0.03, 0.033, 0, Math.PI, false); frente.lineTo(-0.033, -0.02);
  const placa = new THREE.Mesh(new THREE.ExtrudeGeometry(frente, { depth: 0.004, bevelEnabled: true, bevelSize: 0.0008, bevelThickness: 0.0008, bevelSegments: 1, curveSegments: 16 }), zinco);
  placa.rotation.x = Math.PI / 2; placa.position.y = 0.116;   // o desenho (x, y) vira (x, z): o U abre para o lado oposto ao cabo
  // corpo de trás: onde ficam o cabo, o gatilho e a trava da haste
  const corpoGeo = new THREE.BoxGeometry(0.06, 0.03, 0.062, 2, 2, 2);
  const corpo = new THREE.Mesh(corpoGeo, zinco); corpo.position.set(0, 0.35, 0.012);
  const tampa = cilindro(0.031, 0.031, 0.006, zinco, 0, 0.338, 0, 30);
  // cabo emborrachado, inclinado para trás, com frisos para os dedos
  const cabo = new THREE.Mesh(new THREE.CapsuleGeometry(0.0145, 0.085, 6, 16), borracha);
  cabo.scale.set(0.82, 1, 1); cabo.rotation.x = Math.PI / 2 + 0.3; cabo.position.set(0, 0.383, 0.088);
  // gatilho de aço: alavanca curva na frente do cabo
  const gat = new THREE.Group();
  const alavanca = new THREE.Mesh(new THREE.CapsuleGeometry(0.0075, 0.075, 4, 12), zinco);
  alavanca.scale.set(1.25, 1, 0.5); alavanca.rotation.x = Math.PI / 2 + 0.18; alavanca.position.set(0, -0.006, 0.05);
  gat.add(alavanca); gat.position.set(0, 0.33, 0.02);
  // haste com o êmbolo (dentro do cartucho) e a argola atrás
  const haste = new THREE.Group();
  haste.add(cilindro(0.0036, 0.0036, 0.24, ACO(), 0, 0.12, 0, 12));
  haste.add(cilindro(0.022, 0.022, 0.004, FERRO(), 0, -0.002, 0, 24));
  const argola = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.003, 8, 24), ACO()); argola.rotation.y = Math.PI / 2; argola.position.y = 0.254; haste.add(argola);
  haste.position.y = 0.335;
  // trava da haste (a plaquinha que solta o êmbolo), em cima do corpo
  const trava = caixa(0.026, 0.004, 0.022, zinco, 0, 0.367, -0.006); trava.rotation.x = -0.35;
  g.add(bico, rosca, cart, berco, bordaE, bordaD, placa, corpo, tampa, cabo, gat, haste, trava);
  g.userData.apertar = (k) => { haste.position.y = 0.335 - 0.14 * k; gat.rotation.x = -0.16 * Math.abs(Math.sin(k * 40)); };
  return sombras(g);
}

// ---------------------------------------------------------------- ferramentas de mão
// Espátula: lâmina com o fio na origem, cabo para +Y. Lâmina de aço (com bisel no fio e cantos
// arredondados) ou de plástico (corLamina), virola com rebites e cabo arredondado.
export function espatula(largura = 0.04, { corCabo = '#0e2b58', corLamina = null, comprimento = 0.07 } = {}) {
  const g = new THREE.Group();
  const plastico = !!corLamina, esp = plastico ? 0.0022 : 0.0007, raio = Math.min(largura * 0.12, 0.004);
  const topo = Math.min(largura, 0.026) / 2;
  const la = new THREE.Shape();
  la.moveTo(-largura / 2 + raio, 0); la.lineTo(largura / 2 - raio, 0); la.quadraticCurveTo(largura / 2, 0, largura / 2, raio);
  la.bezierCurveTo(largura / 2, comprimento * 0.55, topo * 1.1, comprimento * 0.75, topo, comprimento);
  la.lineTo(-topo, comprimento);
  la.bezierCurveTo(-topo * 1.1, comprimento * 0.75, -largura / 2, comprimento * 0.55, -largura / 2, raio);
  la.quadraticCurveTo(-largura / 2, 0, -largura / 2 + raio, 0);
  const lg = new THREE.ExtrudeGeometry(la, { depth: esp, bevelEnabled: true, bevelThickness: esp * 0.3, bevelSize: esp * 0.4, bevelSegments: 1, curveSegments: 8 });
  lg.translate(0, 0, -esp / 2);
  const pl = lg.attributes.position;
  for (let i = 0; i < pl.count; i++) { const y = pl.getY(i); if (y < 0.006) pl.setZ(i, pl.getZ(i) * (0.25 + 0.75 * y / 0.006)); }   // bisel: afina no fio
  lg.computeVertexNormals();
  const lamina = new THREE.Mesh(lg, plastico ? mat(corLamina, 0.45, 0, { side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: '#c3c7cc', roughness: 0.26, metalness: 0.95 }));
  // virola (só nas de aço) e cabo arredondado, um pouco achatado
  if (!plastico) {
    const vir = new THREE.Mesh(new THREE.CylinderGeometry(topo * 0.95, topo * 0.95, 0.012, 20), ACO());
    vir.scale.z = 0.38; vir.position.y = comprimento + 0.005;
    const rebite = new THREE.SphereGeometry(0.0013, 8, 6);
    for (const sx of [-0.45, 0.45]) for (const sz of [-1, 1]) { const rb = new THREE.Mesh(rebite, ACO()); rb.position.set(sx * topo, comprimento + 0.005, sz * topo * 0.36); rb.scale.z = 0.5; g.add(rb); }
    g.add(vir);
  }
  const perfil = [[0, 0], [topo * 0.92, 0], [topo * 1.05, 0.015], [topo * 0.95, 0.04], [topo * 1.15, 0.075], [topo * 1.1, 0.095], [topo * 0.7, 0.108], [0, 0.11]].map(([r, y]) => new THREE.Vector2(r, y));
  const cg = new THREE.LatheGeometry(perfil, 24); cg.scale(1, 1, plastico ? 0.5 : 0.62);
  const cabo = new THREE.Mesh(cg, new THREE.MeshPhysicalMaterial({ color: corCabo, roughness: 0.45, clearcoat: 0.3 }));
  cabo.position.y = comprimento + (plastico ? 0 : 0.01);
  g.add(lamina, cabo);
  return sombras(g);
}
// pano amassado, com a base na origem
export function pano(cor = '#f3f0e6', tamanho = 0.05) {
  const geo = new THREE.IcosahedronGeometry(tamanho, 3), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.16 * Math.sin(x * 190 + y * 70) * Math.cos(z * 160 + x * 40) + 0.08 * Math.sin(y * 300 + z * 90);
    p.setXYZ(i, x * k, Math.max(-tamanho * 0.4, y * 0.42 * k) + tamanho * 0.4, z * 0.8 * k);
  }
  geo.computeVertexNormals();
  return sombras(new THREE.Mesh(geo, mat(cor, 0.95)));
}
// ---------------------------------------------------------------- ferramenta que segue um caminho
// Trilhas usadas: `nome.s` (0 a 1 no caminho), `nome.recuo` (metros afastada, ao longo do próprio eixo)
// e `nome.livre` (1 = parada na posição de repouso, 0 = trabalhando no caminho).
//   repouso: onde a ferramenta espera antes de começar: { pos, eixo, lado }, ou { recua: metros }
//            (recuada ao longo do próprio eixo, a partir do começo do caminho: chega em linha reta, sem girar),
//            ou { desloca: [x, y, z] } (do começo do caminho, andando esse vetor, também sem girar)
//   saida:   para onde ela vai ao terminar (o mesmo formato; se faltar, volta para o repouso)
const _q = {}, _a = new THREE.Vector3(), _h = new THREE.Vector3(), _x = new THREE.Vector3(), _m = new THREE.Matrix4(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _p = new THREE.Vector3();
function quaternioDaBase(eixo, lado, sai) {
  _a.copy(eixo).normalize();
  _h.copy(lado).addScaledVector(_a, -lado.dot(_a)).normalize();
  _x.crossVectors(_a, _h);
  return sai.setFromRotationMatrix(_m.makeBasis(_x, _a, _h));
}
// liga a ferramenta ao roteiro; `pose(s, pos, quat)` diz onde ela fica no ponto s do caminho
function ligarFerramenta(r, nome, obj, pose, repouso, saida) {
  (r.objetos ||= new Set()).add(nome);   // a ferramenta lê nome.vis: conta como objeto ligado (conferência do roteiro)
  r.inicio(nome + '.s', 0); r.inicio(nome + '.recuo', 0); r.inicio(nome + '.livre', 1); r.inicio(nome + '.vis', 1);
  const descanso = (d, s) => {
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
    if (d.recua != null || d.desloca) {
      pose(s, pos, quat);
      if (d.recua) pos.addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(quat), d.recua);
      if (d.desloca) pos.add(new THREE.Vector3(...d.desloca));
    } else {
      pos.set(...d.pos);
      quaternioDaBase(new THREE.Vector3(...d.eixo), new THREE.Vector3(...d.lado), quat);
    }
    return { pos, quat };
  };
  const ini = descanso(repouso, 0), fim = descanso(saida || repouso, saida ? 1 : 0);
  const p = new THREE.Vector3(), q = new THREE.Quaternion(), eixo = new THREE.Vector3();
  r.liga((v) => {
    pose(v(nome + '.s'), p, q);
    p.addScaledVector(eixo.set(0, 1, 0).applyQuaternion(q), v(nome + '.recuo'));
    const livre = v(nome + '.livre'), d = v(nome + '.s') > 0.5 ? fim : ini;
    obj.position.lerpVectors(p, d.pos, livre);
    obj.quaternion.copy(q).slerp(d.quat, livre);
    obj.visible = v(nome + '.vis') > 0.5;
  });
}

//   inclina: ângulo entre o eixo da ferramenta e a normal da superfície, tombando para trás (radianos);
//            negativo, ela tomba para a frente (empurra); pode ser uma função de s
//   tomba:   ângulo para o lado do perfil (útil em cantos); pode ser uma função de s
//   gira:    gira a ferramenta em volta do próprio eixo (radianos): põe o cabo da pistola para baixo, por exemplo
//   afasta:  metros que a ponta sai do canto, pela bissetriz entre a normal e o lado do perfil
//   fixo:    { eixo, lado } mantém a ferramenta sempre virada para o mesmo lado, em vez de acompanhar a curva
//            (ou uma função s => { eixo, lado }, para a ferramenta mudar de jeito ao longo do caminho)
//   cabo:    'baixo' deixa o cabo sempre do lado de baixo do corpo (pistola)
export function seguirCaminho(r, nome, obj, caminho, { inclina = 0.75, tomba = 0, gira = 0, afasta = 0, cabo = null, repouso, saida = null, inverte = false, fixo = null }) {
  const eixo = new THREE.Vector3(), lado = new THREE.Vector3(), q = {};
  const pose = (s, pos, quat) => {
    const sinal = inverte ? -1 : 1;
    caminho.em(s, q);
    if (fixo) { const f = typeof fixo === 'function' ? fixo(s) : fixo; eixo.set(...f.eixo); lado.set(...f.lado); } else {
      const i = typeof inclina === 'function' ? inclina(s) : inclina;
      eixo.copy(q.n).multiplyScalar(Math.cos(i)).addScaledVector(q.t, -sinal * Math.sin(i));
      const tb = typeof tomba === 'function' ? tomba(s) : tomba;
      if (tb) eixo.multiplyScalar(Math.cos(tb)).addScaledVector(q.b, Math.sin(tb));
      lado.copy(q.t).multiplyScalar(-sinal * Math.cos(i)).addScaledVector(q.n, -Math.sin(i));
    }
    if (cabo === 'baixo') {
      // o cabo fica embaixo do corpo, como quem segura a pistola em pé, do lado de fora
      eixo.normalize();
      const l = new THREE.Vector3(0, -1, 0).addScaledVector(eixo, eixo.y);
      if (l.lengthSq() > 1e-4) lado.copy(l);
    }
    if (gira) lado.applyAxisAngle(eixo.normalize(), gira);
    quaternioDaBase(eixo, lado, quat);
    pos.copy(q.p);
    if (afasta) pos.addScaledVector(q.n, afasta * Math.SQRT1_2).addScaledVector(q.b, afasta * Math.SQRT1_2);
  };
  ligarFerramenta(r, nome, obj, pose, repouso, saida);
}

// Espátula num canto (filete entre duas superfícies): o fio da lâmina fica atravessado no canto,
// a 45°, encostando nas duas superfícies, e a ferramenta se deita para trás no sentido em que anda.
// Assim a lâmina não entra no piso nem na parede (e é desse jeito que se alisa um filete).
//   largura: largura da lâmina (o fio encosta a largura/√2 de cada lado do canto)
//   inclina: quanto a ferramenta se deita para trás (radianos; ou uma função de s)
export function seguirCanto(r, nome, obj, caminho, { largura = 0.02, inclina = 0.7, repouso, saida = null }) {
  const bis = new THREE.Vector3(), fio = new THREE.Vector3(), eixo = new THREE.Vector3(), lado = new THREE.Vector3(), q = {};
  const pose = (s, pos, quat) => {
    caminho.em(s, q);
    bis.copy(q.n).add(q.b).normalize();                    // para fora do canto
    fio.copy(q.b).sub(q.n).normalize();                    // o fio, de uma superfície à outra
    const i = typeof inclina === 'function' ? inclina(s) : inclina;
    eixo.copy(bis).multiplyScalar(Math.cos(i)).addScaledVector(q.t, -Math.sin(i)).normalize();
    lado.crossVectors(fio, eixo).normalize();
    quaternioDaBase(eixo, lado, quat);
    pos.copy(q.p).addScaledVector(bis, largura / 2 + 0.0008);
  };
  ligarFerramenta(r, nome, obj, pose, repouso, saida);
}

// Rotação (Euler XYZ) de uma ferramenta com o eixo (ponta -> cabo) e o lado do cabo dados.
// Serve para as trilhas `nome.rot` do roteiro.
export function girar(eixo, lado) {
  const q = quaternioDaBase(new THREE.Vector3(...eixo), new THREE.Vector3(...lado), new THREE.Quaternion());
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ');
  return [e.x, e.y, e.z];
}

// Vira um objeto para que o eixo da ferramenta (ponta -> cabo) e o lado do cabo fiquem como pedido.
export function orientar(obj, eixo, lado) { quaternioDaBase(eixo, lado, obj.quaternion); }

// ---------------------------------------------------------------- fita crepe
// Papel crepe: bege, fosco, com o franzido fino do papel (riscos atravessados na fita).
let texturaCrepe = null;
function crepe() {
  if (texturaCrepe) return texturaCrepe;
  const W = 64, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H);
  let s = 31; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const linha = Array.from({ length: H }, () => rnd());
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const k = 0.93 + 0.05 * linha[j] + 0.03 * Math.sin(j * 1.7 + i * 0.05) + 0.02 * (rnd() - 0.5);
    const p = (j * W + i) * 4;
    img.data[p] = 233 * k; img.data[p + 1] = 217 * k; img.data[p + 2] = 168 * k; img.data[p + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  texturaCrepe = new THREE.CanvasTexture(c);
  texturaCrepe.colorSpace = THREE.SRGBColorSpace;
  texturaCrepe.wrapS = texturaCrepe.wrapT = THREE.RepeatWrapping;
  return texturaCrepe;
}
// material da fita esticada na parede (u ao longo da fita: o crepe repete a cada 5 cm)
export const materialFita = () => new THREE.MeshStandardMaterial({ map: crepe(), roughness: 0.88, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });

// Rolo de fita crepe: o ponto em que a fita encosta na superfície fica na origem, o rolo fica
// em +Y e o eixo dele é X (a largura da fita). Para orientar: orientar(rolo, normal, sentido).
//   userData.girar(a): gira o rolo (radianos), conforme ele anda
export function rolinhoFita(largura = 0.025, raio = 0.033) {
  const g = new THREE.Group();
  const nucleo = 0.021;
  // a fita enrolada: anel com a borda do papel (perfil retangular girado em volta do eixo)
  const anel = new THREE.LatheGeometry([new THREE.Vector2(nucleo + 0.002, -largura / 2), new THREE.Vector2(raio, -largura / 2), new THREE.Vector2(raio, largura / 2), new THREE.Vector2(nucleo + 0.002, largura / 2)], 40);
  const papel = new THREE.MeshStandardMaterial({ map: crepe(), color: '#f2e6bf', roughness: 0.9, side: THREE.DoubleSide });
  const rolo = new THREE.Group();
  const fita = new THREE.Mesh(anel, papel);
  // tubete de papelão
  const tubo = new THREE.Mesh(new THREE.CylinderGeometry(nucleo + 0.002, nucleo + 0.002, largura * 1.02, 32, 1, true), new THREE.MeshStandardMaterial({ color: '#a77d4f', roughness: 0.95, side: THREE.DoubleSide }));
  rolo.add(fita, tubo);
  rolo.rotation.z = Math.PI / 2;                     // eixo do torno (Y) vira o eixo X
  const giro = new THREE.Group();
  // o rolo apoia em cima da fita que ele vai deixando (0,5 mm acima da superfície): encostado na
  // superfície, a parte de baixo dele atravessava o pedaço de fita que sai (plano a 0,4 mm)
  giro.position.y = raio + 0.0005;
  giro.add(rolo);
  // o pedaço que sai do rolo e encosta na superfície
  const ponta = new THREE.Mesh(new THREE.PlaneGeometry(largura, raio * 0.9), papel);
  ponta.rotation.x = -Math.PI / 2; ponta.position.set(0, 0.0004, -raio * 0.45);
  g.add(giro, ponta);
  g.userData.girar = (a) => { giro.rotation.x = a; };
  return sombras(g);
}

// Pontinha da fita que está sendo puxada: um pedaço curvado, levantado da superfície.
// Mesma convenção do rolo: encosta na origem, sobe em +Y, largura em X.
export function pontaPuxada(largura = 0.025, raio = 0.009) {
  const geo = new THREE.CylinderGeometry(raio, raio, largura, 16, 1, true, 0, Math.PI * 1.25);
  geo.rotateZ(Math.PI / 2);
  geo.translate(0, raio, 0);
  const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: crepe(), color: '#f2e6bf', roughness: 0.9, side: THREE.DoubleSide }));
  return sombras(o);
}

// ---------------------------------------------------------------- trincha, rolete, sargento e lixa
// Textura de madeira envernizada do cabo da trincha (veios no sentido do comprimento), feita em canvas.
let madeiraCabo = null;
function texturaMadeira() {
  if (madeiraCabo) return madeiraCabo;
  const W = 64, H = 512, c = document.createElement('canvas'); c.width = W; c.height = H;
  const x = c.getContext('2d'), img = x.createImageData(W, H);
  let s = 77; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const fase = Array.from({ length: 6 }, rnd);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = i / W, v = j / H;
    // veios: faixas ao longo de v, levemente onduladas
    const w = u * 9 + 0.35 * Math.sin(v * 6.3 + fase[0] * 6) + 0.12 * Math.sin(v * 23 + fase[1] * 6);
    const veio = Math.pow(0.5 + 0.5 * Math.sin(w * Math.PI * 2), 6);
    const fino = 0.5 + 0.5 * Math.sin(u * 140 + Math.sin(v * 40) * 2);
    const k = 1 - 0.28 * veio - 0.06 * fino + 0.05 * (rnd() - 0.5);
    const p = (j * W + i) * 4;
    img.data[p] = 205 * k; img.data[p + 1] = 146 * k; img.data[p + 2] = 84 * k; img.data[p + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  madeiraCabo = new THREE.CanvasTexture(c);
  madeiraCabo.colorSpace = THREE.SRGBColorSpace;
  madeiraCabo.wrapS = madeiraCabo.wrapT = THREE.RepeatWrapping;
  return madeiraCabo;
}

// Trincha (pincel chato): cerdas fio a fio, virola de metal com frisos e cravos, cabo de madeira
// envernizada com furo. As pontas das cerdas ficam na origem; o cabo vai para +Y; a largura é X.
//   userData.dobrar(dx, dz): entorta as pontas (metros), como quando a trincha é pressionada e arrastada
//   userData.abrir(k):       abre o leque das cerdas (0 a 1)
//   userData.molhar(k, cor): quanto das cerdas está com cola (0 a 1) e a cor da cola
export function pincel(largura = 0.025, { corCabo = null } = {}) {
  const g = new THREE.Group();
  const L = Math.min(0.048, 0.024 + largura * 0.8), E = Math.max(0.0075, largura * 0.36);   // comprimento das cerdas e espessura do feixe
  // ---- cerdas: prismas finos, um por fio, num feixe retangular de cantos arredondados
  let sem = 11; const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  const pos = [], cor = [], idx = [];
  const passo = 0.00085, nx = Math.max(6, Math.round(largura / passo)), nz = Math.max(4, Math.round(E / passo));
  const fio = (x, z, comp, r, abreX, juntaZ, tom) => {
    const i0 = pos.length / 3, SEG = 5;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG, y = L - comp * (1 - t) - (L - comp);  // da raiz (y = L) até a ponta
      const yy = L - comp * t, rr = r * (1 - 0.55 * t);
      const ox = x + abreX * t * t, oz = z * (1 - juntaZ * t);   // as pontas abrem nas laterais e afinam no meio (bisel)
      for (let a = 0; a < 4; a++) {
        const an = (a / 4) * Math.PI * 2 + 0.4;
        pos.push(ox + Math.cos(an) * rr, yy, oz + Math.sin(an) * rr);
        const claro = 0.86 + 0.14 * t;                           // pontas um pouco mais claras
        cor.push(tom[0] * claro, tom[1] * claro, tom[2] * claro);
      }
      void y;
    }
    for (let k = 0; k < SEG; k++) for (let a = 0; a < 4; a++) {
      const p0 = i0 + k * 4 + a, p1 = i0 + k * 4 + ((a + 1) % 4), q0 = p0 + 4, q1 = p1 + 4;
      idx.push(p0, q0, p1, p1, q0, q1);
    }
  };
  const base = [0.86, 0.77, 0.58];
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const u = (i + 0.5) / nx - 0.5, w = (j + 0.5) / nz - 0.5;
    if (Math.abs(u) > 0.42 && Math.abs(w) > 0.38 && rnd() < 0.7) continue;   // cantos arredondados
    const x = u * largura + (rnd() - 0.5) * passo * 0.8, z = w * E + (rnd() - 0.5) * passo * 0.8;
    // bisel: os fios do meio são os mais compridos
    const comp = L * (0.86 + 0.14 * (1 - Math.abs(w) * 2)) - rnd() * 0.0025;
    const t = rnd(), tom = [base[0] * (0.88 + 0.16 * t), base[1] * (0.86 + 0.16 * t), base[2] * (0.8 + 0.22 * t)];
    fio(x, z, comp, 0.00052 + rnd() * 0.00008, u * largura * 0.08 + (rnd() - 0.5) * 0.0008, 0.35, tom);   // fios grossos o bastante para encostar uns nos outros
  }
  const gc = new THREE.BufferGeometry();
  gc.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  gc.setAttribute('color', new THREE.Float32BufferAttribute(cor, 3));
  gc.setIndex(idx);
  gc.computeVertexNormals();
  // miolo do feixe (por dentro dos fios, para não ver através)
  const miolo = new THREE.BoxGeometry(largura * 0.92, L * 0.9, E * 0.72, 1, 6, 1);
  miolo.translate(0, L * 0.52, 0);
  const pm = miolo.attributes.position;
  for (let i = 0; i < pm.count; i++) pm.setZ(i, pm.getZ(i) * (0.55 + 0.45 * Math.min(1, pm.getY(i) / L)));   // afina para a ponta
  const corMiolo = new Float32Array(pm.count * 3).fill(0.62);
  for (let i = 0; i < pm.count; i++) { corMiolo[i * 3] = 0.72; corMiolo[i * 3 + 1] = 0.62; corMiolo[i * 3 + 2] = 0.44; }
  miolo.setAttribute('color', new THREE.BufferAttribute(corMiolo, 3));
  // dobra e cola: no vertex shader as pontas se deslocam; no fragment a parte molhada fica da cor da cola e brilha
  const u = { dobra: { value: new THREE.Vector3() }, abre: { value: 0 }, cola: { value: 0 }, corCola: { value: new THREE.Color('#e6cf98') }, L: { value: L } };
  const cerdaMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, side: THREE.DoubleSide });
  cerdaMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uDobra: u.dobra, uAbre: u.abre, uCola: u.cola, uCorCola: u.corCola, uL: u.L });
    sh.vertexShader = 'uniform vec3 uDobra; uniform float uAbre; uniform float uL; varying float vAlturaCerda;\n' + sh.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      float soltaCerda = clamp(1.0 - position.y / uL, 0.0, 1.0);
      float curvaCerda = soltaCerda * soltaCerda;
      transformed.x += uDobra.x * curvaCerda + position.x * uAbre * 0.9 * curvaCerda;
      transformed.z += uDobra.z * curvaCerda;
      transformed.y += uDobra.y * curvaCerda;
      vAlturaCerda = position.y / uL;`);
    sh.fragmentShader = 'uniform float uCola; uniform vec3 uCorCola; varying float vAlturaCerda;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
      float molhado = uCola * (1.0 - smoothstep(0.42, 0.62, vAlturaCerda));
      diffuseColor.rgb = mix(diffuseColor.rgb, uCorCola * 0.92, molhado * 0.85);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, 0.12, molhado);`);
  };
  cerdaMat.customProgramCacheKey = () => 'cerdas-trincha';
  const cerdas = new THREE.Mesh(gc, cerdaMat), mioloM = new THREE.Mesh(miolo, cerdaMat);
  // ---- virola: chapa de metal em volta do feixe, com dois frisos e dois cravos de cada lado
  const VH = 0.024, vw = largura / 2 + 0.0016, ve = E / 2 + 0.0018, r = Math.min(ve * 0.9, 0.0035);
  const perfilVirola = new THREE.Shape();
  perfilVirola.moveTo(-vw + r, -ve); perfilVirola.lineTo(vw - r, -ve); perfilVirola.quadraticCurveTo(vw, -ve, vw, -ve + r);
  perfilVirola.lineTo(vw, ve - r); perfilVirola.quadraticCurveTo(vw, ve, vw - r, ve); perfilVirola.lineTo(-vw + r, ve);
  perfilVirola.quadraticCurveTo(-vw, ve, -vw, ve - r); perfilVirola.lineTo(-vw, -ve + r); perfilVirola.quadraticCurveTo(-vw, -ve, -vw + r, -ve);
  const virolaGeo = new THREE.ExtrudeGeometry(perfilVirola, { depth: VH, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0004, bevelSegments: 2, curveSegments: 6 });
  virolaGeo.rotateX(-Math.PI / 2);   // o perfil fica no plano XZ e a altura vai para +Y
  const pv = virolaGeo.attributes.position;
  for (let i = 0; i < pv.count; i++) {
    const y = pv.getY(i), k = 1 + 0.06 * Math.min(1, y / VH);   // abre um pouco para o lado do cabo
    let fr = 1;
    if (Math.abs(y - VH * 0.66) < 0.0011 || Math.abs(y - VH * 0.78) < 0.0011) fr = 0.965;   // frisos
    pv.setX(i, pv.getX(i) * k * fr); pv.setZ(i, pv.getZ(i) * k * fr);
  }
  virolaGeo.computeVertexNormals();
  const virola = new THREE.Mesh(virolaGeo, new THREE.MeshStandardMaterial({ color: '#c9ccd0', roughness: 0.28, metalness: 0.95 }));
  virola.position.y = L - 0.004;
  const cravo = new THREE.SphereGeometry(0.0011, 8, 6), cravoMat = new THREE.MeshStandardMaterial({ color: '#9da1a6', roughness: 0.35, metalness: 0.9 });
  for (const sx of [-0.3, 0.3]) for (const sz of [-1, 1]) {
    const c = new THREE.Mesh(cravo, cravoMat); c.scale.set(1, 1, 0.45);
    c.position.set(sx * largura, L - 0.004 + VH * 0.4, sz * ve * 1.04); g.add(c);
  }
  // ---- cabo: perfil chato com pescoço, pá larga e ponta arredondada com furo
  const y0 = L - 0.004 + VH - 0.004, hw0 = vw * 0.98, cab = new THREE.Shape();
  const hwPa = Math.max(0.011, largura * 0.62), comp = 0.135;
  cab.moveTo(-hw0, 0); cab.lineTo(hw0, 0);
  cab.bezierCurveTo(hw0, 0.02, hwPa * 0.62, 0.025, hwPa * 0.66, 0.04);
  cab.bezierCurveTo(hwPa * 0.72, 0.055, hwPa, 0.065, hwPa, 0.08);
  cab.lineTo(hwPa, comp - hwPa);
  cab.absarc(0, comp - hwPa, hwPa, 0, Math.PI, false);
  cab.lineTo(-hwPa, 0.08);
  cab.bezierCurveTo(-hwPa, 0.065, -hwPa * 0.72, 0.055, -hwPa * 0.66, 0.04);
  cab.bezierCurveTo(-hwPa * 0.62, 0.025, -hw0, 0.02, -hw0, 0);
  const furo = new THREE.Path(); furo.absarc(0, comp - hwPa, 0.0032, 0, Math.PI * 2, true); cab.holes.push(furo);
  const espCabo = Math.max(0.0065, E * 0.95);
  const caboGeo = new THREE.ExtrudeGeometry(cab, { depth: espCabo - 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0016, bevelSegments: 3, curveSegments: 14 });
  caboGeo.translate(0, 0, -(espCabo - 0.003) / 2);
  // UV dos veios: u pela largura, v pelo comprimento
  const pc = caboGeo.attributes.position, uvc = caboGeo.attributes.uv;
  for (let i = 0; i < pc.count; i++) uvc.setXY(i, pc.getX(i) / 0.04 + 0.5 + pc.getZ(i) * 3, pc.getY(i) / 0.17);
  const madeira = new THREE.MeshPhysicalMaterial({ map: texturaMadeira(), color: corCabo || '#ffffff', roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18 });
  const caboM = new THREE.Mesh(caboGeo, madeira); caboM.position.y = y0;
  g.add(cerdas, mioloM, virola, caboM);
  g.userData.cerdas = cerdas;
  // a dobra chega em metros do mundo; o shader trabalha nas medidas da malha (antes da escala)
  g.userData.dobrar = (dx, dz, dy = 0) => u.dobra.value.set(dx / escala, dy / escala, dz / escala);
  g.userData.abrir = (k) => { u.abre.value = k; };
  g.userData.molhar = (k, c) => { u.cola.value = k; if (c) u.corCola.value.set(c); };
  return sombras(g);
}

// Espátula: lâmina com o fio na origem, cabo para +Y. Lâmina de aço (com bisel no fio e cantos

// rolete de pressão: a linha de contato do rolo fica na origem, o eixo do rolo é X
export function rolete(largura = 0.04, raio = 0.016) {
  const g = new THREE.Group(), ferro = FERRO();
  const rolo = new THREE.Mesh(new THREE.CylinderGeometry(raio, raio, largura, 28), mat('#3a3d42', 0.75)); rolo.rotation.z = Math.PI / 2; rolo.position.y = raio;
  g.add(rolo, caixa(0.003, 0.05, 0.008, ferro, -largura / 2 - 0.003, raio + 0.02, 0.004), caixa(0.003, 0.05, 0.008, ferro, largura / 2 + 0.003, raio + 0.02, 0.004));
  g.add(caixa(largura + 0.009, 0.004, 0.008, ferro, 0, raio + 0.045, 0.006));
  const cabo = cilindro(0.011, 0.012, 0.11, mat('#0e2b58', 0.5), 0, raio + 0.1, 0.022, 16); cabo.rotation.x = 0.22;
  g.add(cabo);
  g.userData.rolo = rolo;
  return sombras(g);
}
// sargento (grampo F): a sapata fixa fica em x = 0 e a móvel em x = abertura; a barra passa por cima (y = garganta)
export function sargento(maximo = 0.14, garganta = 0.07) {
  const g = new THREE.Group(), ferro = mat('#23262b', 0.45, 0.7), laranja = mat('#e6691d', 0.5);
  g.add(caixa(maximo + 0.09, 0.02, 0.006, ACO(), (maximo + 0.05) / 2 - 0.02, garganta, 0));      // barra
  g.add(caixa(0.018, garganta + 0.012, 0.012, ferro, -0.009, garganta / 2, 0));                 // braço fixo
  g.add(cilindro(0.011, 0.011, 0.004, laranja, -0.002, 0, 0).rotateZ(Math.PI / 2));             // sapata fixa
  const movel = new THREE.Group();
  // braço móvel: a parte de baixo (até 1 mm abaixo da barra) e a luva que abraça a barra (tampa em
  // cima e duas paredes nos lados), com folga de 1 mm em Y e 0,5 mm em Z: a barra (20 x 6 mm) corre
  // por dentro da luva sem tocar nela
  movel.add(caixa(0.02, garganta - 0.003, 0.014, ferro, 0.038, (garganta - 0.019) / 2, 0));       // braço móvel
  movel.add(caixa(0.02, 0.003, 0.014, ferro, 0.038, garganta + 0.0125, 0));                        // luva: tampa
  for (const lado of [-1, 1]) movel.add(caixa(0.02, 0.022, 0.0035, ferro, 0.038, garganta, lado * 0.00525));   // luva: paredes
  movel.add(cilindro(0.004, 0.004, 0.085, ACO(), 0.0445, 0, 0, 12).rotateZ(Math.PI / 2));       // fuso (começa atrás da sapata)
  movel.add(cilindro(0.011, 0.011, 0.004, laranja, 0.002, 0, 0).rotateZ(Math.PI / 2));          // sapata móvel
  movel.add(cilindro(0.01, 0.012, 0.06, laranja, 0.112, 0, 0, 14).rotateZ(Math.PI / 2));        // manopla
  g.add(movel);
  g.userData.abrir = (v) => { movel.position.x = v; };
  g.userData.abrir(maximo);
  return sombras(g);
}

// Lixa presa num taco de madeira: a face da lixa fica na origem (plano XZ, virada para -Y) e o taco
// sobe em +Y. `largura` é a medida em X e `comprimento` a medida em Z da face.
export function lixa(largura = 0.03, comprimento = 0.06) {
  const g = new THREE.Group();
  const taco = caixa(largura, 0.024, comprimento, mat('#c99a63', 0.62), 0, 0.0128, 0);
  // papel da lixa: grão abrasivo (mapa de normais 'grao' repetido) sobre o fundo marrom
  const grao = relevo('grao').clone();
  grao.repeat.set(largura / 0.012, comprimento / 0.012);
  grao.needsUpdate = true;
  const papel = caixa(largura + 0.001, 0.0008, comprimento + 0.001, new THREE.MeshStandardMaterial({ color: '#7d4f32', roughness: 0.96, normalMap: grao, normalScale: new THREE.Vector2(1.4, 1.4) }), 0, 0.0004, 0);
  g.add(taco, papel);
  return sombras(g);
}
