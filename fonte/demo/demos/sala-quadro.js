// Cascorez Artesanato como verniz: o quebra-cabeça montado é fixado e enquadrado.
// Passo a passo (texto da Cascola sobre quebra-cabeça e ficha técnica da Cascorez Artesanato):
//  1. antes da colagem, a superfície do quebra-cabeça precisa estar livre de pó, óleo e gordura:
//     higienizar as peças;
//  2. com o quebra-cabeça pronto, passar a cola com um pincel sobre a ilustração; depois de 24 h a cola
//     seca transparente, sem deixar vestígios, com alta força de colagem e brilho;
//  3. com a figura fixada, levar o quebra-cabeça a um quadro com a medida dele.
// A cola sai no centro da figura e o pincel espalha do centro para as bordas.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). O rack fica na parede do painel (x = 4,85),
// com o tampo em y = 0,53. Em cima dele: a folha de papelão (Sala_Quadro_Papelao) e o quebra-cabeça
// (Sala_Quadro_QuebraCabeca, 35 x 50 cm, 2 mm, peças de verdade), com origem no meio, embaixo, em PQ.
// O alto da figura aponta para +x (a parede do painel) e a largura dela vai ao longo de z.
// O quadro (o pivô do quebra-cabeça) começa girado 180° em volta do eixo vertical: no espaço dele, o
// alto da figura é -x e a última peça, o fio de cola, a camada e a moldura são postos em coordenadas
// desse espaço ("locais"). mundo(x, y, z) leva um ponto local para o mundo.
//   A última peça (Sala_Quadro_QuebraCabeca_Peca, com a silhueta de casa) está solta ao lado; o buraco
//   dela fica em BURACO (local). Ela foi girada 0,37 rad no Blender em volta do eixo vertical.
// No fim, o quadro vai para a parede do fundo (z = -0,30), entre a passagem da escada e a porta,
// centrado em x = 1,40, y = 1,55.
import * as THREE from 'three';
import { Caminho, criarCordao, criarCamada, perfilRedondo } from '../cordao.js';
import { embalagem, pincelCascola, pano, seguirCaminho, girar } from '../pecas.js';
import { pincelar } from '../pinceladas.js';
import { reto, limita } from '../motor.js';
import { frascoPVA } from '../frascos.js';
import { relevo } from '../materia.js';

// ---------------------------------------------------------------- textura da cola pincelada
// Altura da camada de cola (0 a 1) num quadrado a x b: a vai de uma borda lateral à outra (10 faixas
// do pincel) e b vai ao longo das pinceladas (0 e 1 são as pontas, 0,5 é o centro, onde a cola foi
// posta). O que entra:
//   - riscos das cerdas: ruído fino em a, quase constante ao longo de b (o rastro de cada fio);
//   - cordão de acúmulo na emenda de duas faixas (a cola que sobra na lateral do pincel);
//   - mais cola no centro, onde caiu o fio, e menos nas pontas, onde a pincelada termina;
//   - bolhas de ar: um anel mais alto com o miolo mais baixo.
function alturaDaCola(N = 512) {
  let sem = 29; const rnd = () => ((sem = (sem * 16807) % 2147483647) / 2147483647);
  const H = new Float32Array(N * N);
  // ruído 1D suavizado para os riscos (um valor por coluna, mais um segundo, mais lento, ao longo de b)
  const risco = new Float32Array(N), lento = new Float32Array(N);
  for (let i = 0; i < N; i++) { risco[i] = rnd(); lento[i] = rnd(); }
  const suave = (v, r) => v.map((_, i) => { let s = 0; for (let k = -r; k <= r; k++) s += v[(i + k + N) % N]; return s / (2 * r + 1); });
  const r1 = suave(risco, 1), r2 = suave(lento, 6);
  for (let ib = 0; ib < N; ib++) {
    const b = (ib + 0.5) / N;
    const centro = Math.exp(-(((b - 0.5) / 0.07) ** 2));
    const ponta = Math.min(1, Math.min(b, 1 - b) / 0.035);
    for (let ia = 0; ia < N; ia++) {
      const a = (ia + 0.5) / N;
      const naFaixa = (a * FAIXAS) % 1;                               // 0 e 1: emendas entre faixas
      const emenda = Math.exp(-(((Math.min(naFaixa, 1 - naFaixa)) / 0.06) ** 2));
      const ondaB = Math.sin(b * 38 + ia * 0.07) * 0.5 + 0.5;
      const h = 0.5 + (r1[ia] - 0.5) * 0.55 * (0.7 + 0.3 * ondaB) + (r2[ia] - 0.5) * 0.25
        + emenda * 0.28 * (0.75 + 0.25 * Math.sin(b * 23 + a * 9))
        + centro * 0.32 * (0.8 + 0.2 * Math.sin(a * 60));
      H[ib * N + ia] = h * (0.55 + 0.45 * ponta);
    }
  }
  // bolhas de ar
  for (let k = 0; k < 220; k++) {
    const ca = rnd() * N, cb = rnd() * N, raio = 1.2 + rnd() * 2.6;
    for (let db = -5; db <= 5; db++) for (let da = -5; da <= 5; da++) {
      const ia = Math.round(ca + da), ib = Math.round(cb + db);
      if (ia < 0 || ib < 0 || ia >= N || ib >= N) continue;
      const d = Math.hypot(da, db) / raio;
      if (d > 1.6) continue;
      H[ib * N + ia] += d < 1 ? -0.25 * (1 - d) : 0.18 * (1.6 - d) / 0.6 * (d < 1.3 ? 1 : 0.5);
    }
  }
  return H;
}

// Duas texturas para cada disposição de UV: alpha (quanto a camada molhada cobre: mais cola, mais
// branco) e relevo (mapa de normais tirado da altura). `troca`: o quebra-cabeça tem a UV girada em
// relação à camada (u ao longo das pinceladas e v atravessando as faixas, de trás para a frente).
function texturasDaCola(H, N, troca) {
  const alt = (u, v) => {                                             // u, v em pixels da textura
    const iu = Math.min(N - 1, Math.max(0, u)), iv = Math.min(N - 1, Math.max(0, v));
    return troca ? H[iu * N + (N - 1 - iv)] : H[iv * N + iu];
  };
  const fazer = (pixel) => {
    const c = document.createElement('canvas'); c.width = c.height = N;
    const g = c.getContext('2d'), img = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const v = N - 1 - y;                                            // a primeira linha do canvas é v = 1
      const [r, gg, b] = pixel(x, v);
      const o = (y * N + x) * 4; img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = b; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 4;
    return t;
  };
  const alpha = fazer((x, v) => { const a = Math.round(255 * Math.min(1, Math.max(0, 0.05 + 1.1 * alt(x, v)))); return [a, a, a]; });
  const normal = fazer((x, v) => {
    const F = 2.2, nx = -(alt(x + 1, v) - alt(x - 1, v)) * F, ny = -(alt(x, v + 1) - alt(x, v - 1)) * F;
    const l = Math.hypot(nx, ny, 1);
    return [Math.round((nx / l * 0.5 + 0.5) * 255), Math.round((ny / l * 0.5 + 0.5) * 255), Math.round((1 / l * 0.5 + 0.5) * 255)];
  });
  return { alpha, normal };
}

const PQ = [4.60, 0.533, 1.80];              // origem do quebra-cabeça (meio, embaixo)
const MX = 0.175, MZ = 0.25;                 // meia altura (x) e meia largura (z) da figura
const ESP = 0.002;                           // espessura das peças
const BURACO = [0.0125, 0, -0.0875];         // centro da casa no quebra-cabeça (local)
const GIRO_PECA = 0.37;
const FAIXAS = 10, LF = (2 * MX) / FAIXAS;   // faixas do pincel de 1 polegada (3,5 cm), ao longo de x
const ORDEM = [4, 5, 3, 6, 2, 7, 1, 8, 0, 9];  // do meio para as bordas
const MOLDURA = { larg: 0.025, alt: 0.022, aba: 0.003 };   // perfil da moldura e quanto ela cobre a borda
const PAREDE = [1.40, 1.55, -0.30 + 0.0005];  // pivô do quadro pendurado (verso na parede)

export default {
  id: 'sala-quadro', produto: 'cascorez-artesanato', comodo: 'sala',
  titulo: 'Quadro de quebra-cabeça',
  frascos: true,                                         // usa o frasco de Cascorez Artesanato do Blender
  // Os alvos ficam no ar, na frente do rack (x > -0,60) ou na frente da parede (z > -0,30)
  // Os alvos ficam no ar, na frente do rack (x < 4,40) ou na frente da parede (z > -0,30)
  tomadas: {
    geral: { camera: [3.35, 1.30, 1.13], alvo: [4.54, 0.56, 1.73], retrato: { camera: [3.1, 1.45, 0.8], alvo: [4.52, 0.56, 1.75] } },
    peca: { camera: [4.10, 0.82, 1.37], alvo: [4.58, 0.55, 1.67], retrato: { camera: [3.85, 1.05, 1.05], alvo: [4.58, 0.55, 1.69] } },
    cola: { camera: [4.00, 1.04, 1.53], alvo: [4.60, 0.54, 1.81], retrato: { camera: [3.88, 1.14, 1.35], alvo: [4.6, 0.54, 1.81] } },
    pincel: { camera: [4.22, 0.80, 1.64], alvo: [4.60, 0.54, 1.82] },
    detalhe: { camera: [4.28, 0.70, 1.52], alvo: [4.62, 0.54, 1.84] },
    brilho: { camera: [3.94, 0.80, 1.12], alvo: [4.62, 0.54, 1.86] },
    moldura: { camera: [3.68, 1.10, 1.25], alvo: [4.58, 0.56, 1.80] },
    leva: { camera: [2.35, 1.50, 2.90], alvo: [3.20, 1.00, 1.10] },
    parede: { camera: [1.50, 1.40, 1.05], alvo: [1.40, 1.48, -0.20], retrato: { camera: [1.5, 1.42, 1.5], alvo: [1.4, 1.5, -0.2] } },
    reflexo: { camera: [1.15, 1.12, 0.95], alvo: [1.42, 1.56, -0.20] },
    fim: { camera: [3.55, 1.60, 3.20], alvo: [1.60, 1.05, -0.05] },
  },
  luz: { pos: [3.65, 1.95, 1.50], alvo: [4.6, 0.54, 1.8], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    const [PX, PY, PZ] = PQ;
    const mundo = (x, y, z) => [PX - x, PY + y, PZ - z];          // pivô parado (girado 180°): local -> mundo

    // ---- o quadro: pivô na origem do quebra-cabeça. A última peça (num pivô próprio), a cola e a
    // moldura são filhos dele e vão juntos para a parede.
    const quadro = ctx.pivo(['Sala_Quadro_QuebraCabeca'], PQ);
    // gira o pivô 180° sem mexer no quebra-cabeça: tira o filho, gira, põe de volta (attach mantém o mundo)
    const filhos = [...quadro.children];
    for (const f of filhos) raiz.attach(f);
    quadro.rotation.y = Math.PI; quadro.updateMatrixWorld(true);
    for (const f of filhos) quadro.attach(f);
    const pecaObj = ctx.pega('Sala_Quadro_QuebraCabeca_Peca');
    const peca = new THREE.Group(); peca.position.copy(pecaObj.position); raiz.add(peca);
    pecaObj.updateMatrixWorld(true); peca.attach(pecaObj); quadro.attach(peca);
    const PECA0 = peca.position.toArray();                           // solta no rack (relativo ao pivô)
    r.objeto('peca', peca, { pos: PECA0, rot: [0, Math.PI, 0] });   // (o quadro está girado 180°)
    r.inicio('quadro_lugar', PQ); r.inicio('gira', 0);
    // de pé na parede: a face vira para +z (sala) e o alto da figura (-x) vira para cima (+y)
    const EM_PE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
      new THREE.Vector3(0, -1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(-1, 0, 0)));
    const DEITADO = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI);

    // a figura ganha verniz (clearcoat) conforme a cola seca: material próprio só na demonstração. O
    // verniz seco guarda as marcas do pincel (clearcoatNormalMap com o relevo da camada, bem fraco).
    const N = 512, H = alturaDaCola(N);
    const naCamada = texturasDaCola(H, N, false), naFigura = texturasDaCola(H, N, true);
    const vernizes = [];
    for (const o of [ctx.pega('Sala_Quadro_QuebraCabeca'), pecaObj]) o.traverse((m) => {
      if (!m.isMesh || !m.material?.map) return;
      const v = new THREE.MeshPhysicalMaterial({ map: m.material.map, roughness: m.material.roughness ?? 0.5, clearcoat: 0, clearcoatRoughness: 0.1,
        clearcoatNormalMap: naFigura.normal, clearcoatNormalScale: new THREE.Vector2(0.35, 0.35) });
      ctx.trocarMaterial(m, v); vernizes.push(v);
    });

    // ---- a cola: um fio no centro da figura (em 10 pedaços, um por faixa do pincel) e a camada que o
    // pincel espalha do centro para as bordas. Molhada é branca e leitosa, com os riscos das cerdas, as
    // emendas das faixas e bolhas; seca, fica transparente.
    const cola = ctx.materia('cascorez-artesanato');
    const TOPO = ESP + 0.0003;
    const xFaixa = (i) => -MX + (i + 0.5) * LF;                     // meio da faixa i (x local)
    const pedacos = [];
    for (let i = FAIXAS - 1; i >= 0; i--) {                           // o frasco anda de +x para -x
      const a = Math.min(MX - 0.02, xFaixa(i) + LF / 2), b = Math.max(-MX + 0.02, xFaixa(i) - LF / 2);
      const m = criarCordao(new Caminho([[a, TOPO, 0], [b, TOPO, 0]], { normal: [0, 1, 0] }),
        perfilRedondo(0.0075, 0.0034), cola.mat, { passo: 0.0015, pontas: 'cupula', variacao: 0.24, ondula: 0.14, semente: 7 + i });
      quadro.add(m); pedacos[i] = m;
    }
    const matCamada = new THREE.MeshPhysicalMaterial({ color: '#f8f7f2', roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06,
      transparent: true, opacity: 0.9, alphaMap: naCamada.alpha, depthWrite: false, normalMap: naCamada.normal, normalScale: new THREE.Vector2(1.5, 1.5),
      sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4 });
    const mesa = new THREE.Group(); mesa.rotation.x = -Math.PI / 2; mesa.position.set(0, ESP + 0.0002, 0); quadro.add(mesa);
    // camada no plano XY do grupo deitado: x local = x do mundo, y local = -z do mundo
    const faixas = [];
    for (const i of ORDEM) {
      const x0 = xFaixa(i) - LF / 2, x1 = xFaixa(i) + LF / 2;
      faixas.push({ x0, x1, y0: 0, y1: -MZ + 0.003 }, { x0, x1, y0: 0, y1: MZ - 0.003 });   // para +z e para -z
    }
    const camada = criarCamada(-MX + 0.001, MX - 0.001, -MZ + 0.001, MZ - 0.001, matCamada, faixas);
    camada.name = 'CamadaCola';
    // a cola que o pincel empurra: um cordão na frente das cerdas, que vai diminuindo até a borda
    const empurrada = criarCordao(new Caminho([[-0.016, 0, 0], [0.016, 0, 0]], { normal: [0, 1, 0] }),
      perfilRedondo(0.0045, 0.0022), cola.mat, { passo: 0.001, pontas: 'cupula', variacao: 0.35, ondula: 0.2, semente: 3 });
    empurrada.userData.mostrar(0, 1);
    const frente = new THREE.Group(); frente.add(empurrada); raiz.add(frente);
    camada.renderOrder = 2;
    mesa.add(camada);

    // ---- moldura: quatro réguas de madeira escura. Cada régua tem a parte de fora (altura toda, do
    // lado de fora do quebra-cabeça) e a aba, que passa por cima da borda dele (de ESP + 0,3 mm até o
    // alto da régua): o rebaixo da moldura, onde o quebra-cabeça se encaixa.
    const madeira = new THREE.MeshStandardMaterial({ color: '#3d2b1f', roughness: 0.45, normalMap: relevo('grao'), normalScale: new THREE.Vector2(0.25, 0.25) });
    const moldura = new THREE.Group();
    moldura.name = 'Moldura';
    const { larg, alt, aba } = MOLDURA;
    const ix = MX - aba, iz = MZ - aba;                                // abertura da moldura
    const fora = larg - aba, yAba = ESP + 0.0003, altAba = alt - yAba;
    const regua = (sx, sy, sz, px, py, pz) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), madeira);
      m.position.set(px, py, pz); m.castShadow = m.receiveShadow = true;
      moldura.add(m);
    };
    for (const s of [1, -1]) {
      // réguas ao longo de x (lados z = ±): parte de fora e aba
      regua(2 * (ix + larg), alt, fora, 0, alt / 2, s * (MZ + fora / 2));
      regua(2 * (ix + larg), altAba, aba, 0, yAba + altAba / 2, s * (MZ - aba / 2));
      // réguas ao longo de z (lados x = ±), entre as outras duas
      regua(fora, alt, 2 * iz, s * (MX + fora / 2), alt / 2, 0);
      regua(aba, altAba, 2 * iz, s * (MX - aba / 2), yAba + altAba / 2, 0);
    }
    quadro.add(moldura);

    // ---- ferramentas
    // frasco de Cascorez Artesanato 250 g do Blender (colas_pva_cascola.glb): bico na origem, corpo
    // para +Y. Sem o .glb, a embalagem simples na mesma pose.
    let frasco = frascoPVA('Cascorez_Artesanato_250g');
    if (!frasco) {
      frasco = new THREE.Group();
      const garrafa = embalagem('cascorez-artesanato', 0.17);
      garrafa.rotation.z = Math.PI; garrafa.position.y = 0.17; frasco.add(garrafa);
      frasco.userData.apertar = (k) => garrafa.scale.set(1 + 0.05 * k, 1, 1 - 0.1 * k);
    }
    const trincha = pincelCascola(), trapo = pano('#e8b630', 0.025);   // pano: flanela amarela (aparece contra a figura clara)   // o pincel de 1 polegada do pincel.blend
    frasco.name = 'Frasco'; trincha.name = 'Pincel'; trapo.name = 'Pano';
    raiz.add(frasco, trincha, trapo);
    const EM_PE_FRASCO = girar([0, -1, 0], [-1, 0, -0.35]);          // de bico para cima, rótulo para a sala
    const APLICA = girar([-0.35, 0.9, -0.22], [-0.75, 0, -0.66]);     // bico para baixo, corpo para trás (para a sala)
    const ESPERA = [4.22, 0.84, 1.60];
    r.objeto('frasco', frasco, { pos: ESPERA, rot: EM_PE_FRASCO, vis: false });
    // pincel: cerdas na figura (normal +Y), largura das cerdas em +x e lado da ferramenta fixo em +z do
    // mundo; nas pinceladas o cabo balança para trás do movimento (pinceladas.js). poseDe(dw) é a pose
    // de espera (cabo inclinado para -dw em z).
    const poseDe = (dw, i = 0.62) => girar([0, Math.cos(i), -dw * Math.sin(i)], [0, dw * Math.sin(i), Math.cos(i)]);
    const ESPERA_PINCEL = [4.38, 0.78, 1.76];   // fora da frente da câmera da tomada "pincel" (≥ 15 cm)
    r.objeto('pincel', trincha, { pos: ESPERA_PINCEL, rot: poseDe(-1), vis: false, quaternio: true });
    // pano: três passadas em zigue-zague sobre a figura
    const zigue = [MZ - 0.04, 0, -MZ + 0.04].flatMap((z, i) => (i % 2 ? [[-MX + 0.04, z], [MX - 0.04, z]] : [[MX - 0.04, z], [-MX + 0.04, z]]));
    seguirCaminho(r, 'pano', trapo, new Caminho(zigue.map(([x, z]) => mundo(x, ESP + 0.0005, z)), { normal: [0, 1, 0] }), {
      inclina: 0, repouso: { desloca: [0.35, 0.25, 0.25] }, saida: { desloca: [0.35, 0.25, 0.2] },
    });
    r.inicio('pano.vis', 0);
    for (const [k, v] of Object.entries({ agita: 0, aperta: 0, fS: 0, cura: 0, moldura: 0 })) r.inicio(k, v);
    for (let i = 0; i < 2 * FAIXAS; i++) r.inicio('f' + i, 0);
    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('Falta só a última peça: com ela no lugar, o quebra-cabeça está pronto para virar quadro.').espera(0.8).tomada('peca', 1.6);
    const NO_BURACO = [BURACO[0], 0, BURACO[2]];
    r.vai('peca.pos', [PECA0[0], 0.04, PECA0[2]], 0.6).anima('peca.rot', [0, Math.PI - GIRO_PECA, 0], 1.4).vai('peca.pos', [NO_BURACO[0], 0.03, NO_BURACO[2]], 1.4);
    r.vai('peca.pos', NO_BURACO, 0.6).espera(1.2);
    r.tomada('geral', 1.8);
    r.legenda('A Cascorez Artesanato fixa as peças e dá o acabamento: seca transparente, com alto brilho.').destaca(/transparente/).espera(5);
    r.legenda('Tem mais cola e menos água e continua flexível depois de seca.').destaca(/Mais cola/, /Flexível/).espera(4.6);

    r.etapa('aplicacao').tomada('cola', 1.6);
    r.legenda('Antes de colar, a superfície precisa estar livre de pó, óleo e gordura: higienize as peças.');
    chegar('pano'); r.vai('pano.s', 1, 2.8, reto); terminar('pano');
    r.legenda('Agite o frasco antes de usar.');
    r.mostra('frasco').vai('agita', 1, 0.3).espera(1.6).vai('agita', 0, 0.3);
    r.legenda('Com o quebra-cabeça pronto, ponha um fio de cola no centro da figura.');
    const LA = MX - 0.02, LB = -MX + 0.02;
    r.viaja('frasco', mundo(LA, ESP + 0.005, 0), APLICA, { dur: 1.6, sobe: 0.08 });
    r.anima('aperta', 1, 0.3).anima('fS', 1, 2.6, reto).vai('frasco.pos', mundo(LB, ESP + 0.005, 0), 2.6, reto).vai('aperta', 0, 0.3);
    // no fim do fio o frasco está a 10 cm da parede, embaixo da TV: volta para o meio da figura antes de
    // subir (subindo ali, o fundo do frasco, que está para cima, encostava na borda de baixo da TV)
    r.vai('frasco.pos', mundo(LB + 0.14, ESP + 0.04, 0), 0.6);
    r.viaja('frasco', ESPERA, EM_PE_FRASCO, { dur: 1.4, sobe: 0.1 }).mostra('frasco', false);
    r.legenda('Com o pincel, passe a cola sobre toda a ilustração, do centro para as bordas.');
    r.tomada('pincel', 1.2).mostra('pincel');
    // cada faixa (na ORDEM, do meio para as bordas): uma pincelada longa do centro até a borda +z local
    // e, sem levantar, outra de volta, passando pelo centro, até a borda -z local; entre as faixas o
    // pincel levanta 3 cm (o salto fica no ritmo da demonstração; só o contato fica em ritmo natural).
    // Cada metade tem a sua trilha de cobertura (f2n e f2n+1).
    const BORDA = MZ - 0.006;
    ORDEM.forEach((i, n) => {
      const centro = mundo(xFaixa(i), ESP, 0);
      const base = { obj: trincha, normal: [0, 1, 0], lado: [0, 0, 1], velocidade: 0.8, inclinaIda: 0.5, lateral: 0.0015 };
      pincelar(r, { ...base, de: centro, para: mundo(xFaixa(i), ESP, BORDA), trajeto: [0, 1], cobertura: 'f' + 2 * n, semente: 11 + n,
        entrada: n === 0 ? { altura: 0.05, dur: 1.2 } : { altura: 0.03, dur: 0.4 } });
      pincelar(r, { ...base, de: centro, para: mundo(xFaixa(i), ESP, -BORDA), trajeto: [-1, 1], cobertura: 'f' + (2 * n + 1), semente: 31 + n,
        saida: { altura: 0.03, dur: 0.18 } });
      if (n === 1) r.tomada('cola', 2.5);
      if (n === 5) r.tomada('detalhe', 2.5);
    });
    r.viaja('pincel', ESPERA_PINCEL, poseDe(-1), { dur: 1.0, sobe: 0.04 }).mostra('pincel', false);
    r.tomada('brilho', 1.8).legenda('Molhada, a cola é branca. Depois de 24 horas, seca transparente, sem deixar vestígios.');
    r.cura(0).espera(0.6).cura(1).vai('cura', 1, 4.4);
    r.legenda('A figura fica fixa, com alta força de colagem e brilho.').cura(2).vai('cura', 2, 3.2);
    r.tomada('moldura', 1.6).legenda('Com a figura inteiramente fixada, leve o quebra-cabeça a um quadro com a medida dele.');
    r.vai('moldura', 1, 1.8).espera(0.8);

    r.etapa('resultado').legenda('Pronto!').tomada('leva', 1.8);
    r.vai('quadro_lugar', [4.15, 0.60, PZ], 0.8);
    r.anima('gira', 1, 2.0).vai('quadro_lugar', [3.00, 1.30, 1.00], 2.0);
    r.tomada('parede', 1.6).vai('quadro_lugar', [PAREDE[0], PAREDE[1], 0.15], 1.2).vai('quadro_lugar', PAREDE, 0.8);
    r.espera(0.8).tomada('reflexo', 2.2).legenda('Seca transparente, com alto brilho, e fica flexível depois de seca.').destaca().espera(4.4);
    r.tomada('fim', 2).espera(2.6);

    // ---- a cada quadro
    const q = new THREE.Quaternion(), p0 = new THREE.Vector3(), p1 = new THREE.Vector3();
    r.liga((v, t) => {
      // quadro: posição no mundo e giro (deitado -> de pé)
      quadro.position.fromArray(v('quadro_lugar'));
      quadro.quaternion.copy(q.copy(DEITADO).slerp(EM_PE, v('gira')));
      // frasco: chacoalha (agita) e amassa um pouco quando é apertado
      frasco.position.y += 0.035 * v('agita') * Math.sin(t * 26);
      frasco.userData.apertar(v('aperta'));
      // fio de cola: cada pedaço aparece atrás do bico e some quando o pincel passa na faixa dele
      const fS = v('fS');
      for (let i = 0; i < FAIXAS; i++) {
        const j = FAIXAS - 1 - i;                                    // ordem em que o frasco passa
        const n = ORDEM.indexOf(i);
        const leva = limita(v('f' + 2 * n) * 4);                     // a primeira passada recolhe o fio
        pedacos[i].userData.mostrar(0, leva > 0 ? 1 - leva : limita(fS * FAIXAS - j));   // (0, 0) esconde
      }
      for (let k = 0; k < 2 * FAIXAS; k++) camada.userData.progresso(k, v('f' + k));
      // pincel: a dobra e a abertura vêm de pinceladas.js; aqui as cerdas molham de branco
      trincha.userData.molhar(limita(v('f0') * 3), '#f3f1ea');
      // cordão empurrado: na frente das cerdas, no sentido do movimento em z (velocidade do pincel na
      // trilha, em 0,05 s), só com o pincel apoiado; diminui do centro para a borda
      p1.fromArray(r.valor('pincel.pos', t)); p0.fromArray(r.valor('pincel.pos', Math.max(0, t - 0.05)));
      const vz = (p1.z - p0.z) / 0.05, d = v('pincel.pressao') > 0.5 && Math.abs(vz) > 0.05 ? Math.sign(vz) : 0;
      frente.visible = d !== 0;
      if (d !== 0) {
        const anda = Math.min(1, Math.abs(trincha.position.z - PZ) / MZ);
        frente.position.set(trincha.position.x, PY + ESP + 0.0003, trincha.position.z + d * 0.006);
        frente.scale.set(1, 0.35 + 0.65 * (1 - anda), 0.5 + 0.5 * (1 - anda));
      }
      // cura: a camada branca fica transparente e a figura ganha o brilho do verniz
      const c = v('cura'), seca = limita(c - 0.6) / 1.4;
      matCamada.opacity = 0.9 * (1 - limita(seca * 1.15));
      matCamada.sheen = 0.4 * (1 - seca);
      camada.visible = matCamada.opacity > 0.005;
      for (const m of vernizes) { m.clearcoat = seca; m.roughness = 0.5 - 0.18 * seca; }
      cola.estado(c);
      // moldura: desce de cima e encaixa em volta da figura
      const km = v('moldura');
      moldura.visible = km > 0.001;
      moldura.position.y = 0.22 * (1 - km) ** 2;
    });
  },
};
