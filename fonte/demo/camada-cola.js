// Película de cola espalhada: a camada que o pincel (ou a espátula lisa) deixa sobre uma face plana.
// A textura nasce de um campo de alturas calculado em metros, então os riscos das cerdas têm o mesmo
// tamanho numa fita de 2 cm e numa gaveta de 50 cm. Do campo saem dois mapas:
//   alpha    quanto a camada cobre (mais cola, mais cor; nos riscos rasos a peça aparece por baixo)
//   normal   o relevo: riscos, cordões de acúmulo nas emendas das pinceladas e bolhas de ar
//
// O campo é um retângulo a x b: `a` atravessa as pinceladas e `b` vai ao longo delas. O que entra:
//   - riscos das cerdas: ruído fino em a, quase constante ao longo de b (o rastro de cada fio);
//   - acúmulo na emenda de duas pinceladas vizinhas (a cola que sobra na lateral do pincel);
//   - mais cola onde o fio foi posto (`fio`: posição de 0 a 1 ao longo de b, ou 'comprido' quando o
//     fio corre no meio de cada pincelada, ao longo dela) e menos nas pontas, onde a pincelada acaba;
//   - bolhas de ar: um anel mais alto com o miolo mais baixo;
//   - beirada irregular: nos últimos milímetros a camada afina até sumir.
//
// A mesma textura serve às demonstrações do quebra-cabeça (sala-quadro.js), da gaveta da cozinha e do
// gabinete do banheiro.
import * as THREE from 'three';
import { criarCamada, criarCordao, perfilRedondo, Caminho } from './cordao.js';
import { limita, mistura } from './motor.js';

const sorteador = (semente) => { let s = 1 + (semente * 7919) % 2147483646; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// Campo de alturas (Na x Nb valores, de 0 a ~1,3). Medidas em metros.
//   passadas  número de pinceladas lado a lado ao longo de a
//   cerda     quanto os riscos pesam; emenda: idem para o acúmulo entre as pinceladas
//   beira     largura da faixa irregular em que a camada some, em metros (0: corta reto)
//   pente     passo dos dentes da espátula dentada (m): sulcos paralelos em vez do rastro solto das cerdas
//   feixe     peso das faixas largas (1 a 3 cm) em que a ferramenta deixou mais ou menos cola
//   ladrilho  a textura se repete ao longo de a: a emenda das passadas aparece também nas duas bordas
export function alturaDaCamada({ a, b, passadas = 1, fio = 'comprido', cerda = 0.55, emenda = 0.28, bolhas = 1, beira = 0.0025, pente = 0, feixe = 0, ladrilho = false, semente = 29, Na, Nb }) {
  const rnd = sorteador(semente);
  const da = a / Na, db = b / Nb;                                       // metros por pixel
  const H = new Float32Array(Na * Nb);
  const suave = (v, r) => { const n = v.length, k = Math.max(0, Math.round(r)); return v.map((_, i) => { let s = 0; for (let j = -k; j <= k; j++) s += v[(i + j + n) % n]; return s / (2 * k + 1); }); };
  // a média de vizinhos diminui o contraste do ruído: volta a usar a faixa de 0 a 1
  const esticar = (v) => { let m = Infinity, M = -Infinity; for (const x of v) { if (x < m) m = x; if (x > M) M = x; } return v.map((x) => (x - m) / (M - m || 1)); };
  const ruido = (n, r) => esticar(suave(Float32Array.from({ length: n }, rnd), r));
  const fino = ruido(Na, 0.0005 / da), medio = ruido(Na, 0.0026 / da);  // riscos de ~1 mm e feixes de ~5 mm
  const largo = feixe ? ruido(Na, 0.0075 / da) : null, falha = pente ? ruido(Na, pente * 0.7 / da) : null;
  // o risco não é uma reta perfeita: a mão treme e a pincelada anda um pouco para os lados
  const treme = ruido(Nb, 0.03 / db).map((x) => (x - 0.5) * 0.0016 / da);
  const cargaB = ruido(Nb, 0.018 / db), beiraA0 = ruido(Nb, 0.002 / db), beiraA1 = ruido(Nb, 0.002 / db), beiraB0 = ruido(Na, 0.0009 / da), beiraB1 = ruido(Na, 0.0009 / da);
  const em = (v, i) => { const n = v.length, x = ((i % n) + n) % n, j = Math.floor(x), f = x - j; return v[j] * (1 - f) + v[(j + 1) % n] * f; };
  const sobe = (d, larg) => { const k = limita(d / larg); return k * k * (3 - 2 * k); };
  for (let ib = 0; ib < Nb; ib++) {
    const fb = (ib + 0.5) / Nb, mb = Math.min(fb, 1 - fb) * b;           // distância até a ponta mais perto (m)
    const ponta = limita(mb / 0.017);
    const centroB = typeof fio === 'number' ? Math.exp(-(((fb - fio) * b / 0.02) ** 2)) : 0;
    for (let ia = 0; ia < Na; ia++) {
      const fa = (ia + 0.5) / Na, naFaixa = (fa * passadas) % 1, ladoFaixa = Math.min(naFaixa, 1 - naFaixa) * a / passadas;
      const interna = ladrilho || (fa * passadas > 0.5 && fa * passadas < passadas - 0.5);
      const acumulo = interna ? Math.exp(-((ladoFaixa / 0.0016) ** 2)) : 0;
      const meioFaixa = fio === 'comprido' ? Math.exp(-(((naFaixa - 0.5) * a / passadas / 0.0045) ** 2)) : 0;
      const ondaB = Math.sin(fb * b * 76 + ia * 0.07) * 0.5 + 0.5;
      const x = ia + treme[ib];
      let h = 0.5 + (em(fino, x) - 0.5) * cerda * 0.72 * (0.7 + 0.3 * ondaB) + (em(medio, x) - 0.5) * 0.34
        + (cargaB[ib] - 0.5) * 0.16
        + acumulo * emenda * (0.75 + 0.25 * Math.sin(fb * b * 46 + fa * 9))
        + centroB * 0.32 * (0.8 + 0.2 * Math.sin(fa * a * 170))
        + meioFaixa * 0.2 * (0.7 + 0.6 * cargaB[(ib + 37) % Nb]);
      if (pente) h += 0.34 * Math.cos(2 * Math.PI * x * da / pente) * (0.45 + 0.75 * em(falha, x));
      if (feixe) h += (em(largo, x + 3 * Math.sin(fb * b * 9)) - 0.5) * feixe;
      h *= 0.6 + 0.4 * ponta;
      if (beira > 0) {
        const ma0 = fa * a - beira * (0.15 + 0.85 * beiraA0[ib]), ma1 = (1 - fa) * a - beira * (0.15 + 0.85 * beiraA1[ib]);
        const mb0 = fb * b - beira * 1.6 * (0.1 + 0.9 * beiraB0[ia]), mb1 = (1 - fb) * b - beira * 1.6 * (0.1 + 0.9 * beiraB1[ia]);
        h *= sobe(Math.min(ma0, ma1, mb0, mb1), 0.0014);
      }
      H[ib * Na + ia] = h;
    }
  }
  // bolhas de ar: raio de 0,8 a 2,2 mm, uma a cada ~8 cm² em cada unidade de `bolhas`
  const quantas = Math.round(bolhas * a * b * 1250);
  for (let k = 0; k < quantas; k++) {
    const ca = rnd() * Na, cb = rnd() * Nb, raio = 0.0008 + rnd() * 0.0014, ra = Math.ceil(raio * 1.6 / da), rb = Math.ceil(raio * 1.6 / db);
    for (let jb = -rb; jb <= rb; jb++) for (let ja = -ra; ja <= ra; ja++) {
      const ia = Math.round(ca + ja), ib = Math.round(cb + jb);
      if (ia < 0 || ib < 0 || ia >= Na || ib >= Nb) continue;
      const d = Math.hypot(ja * da, jb * db) / raio, o = ib * Na + ia;
      if (d > 1.6 || H[o] < 0.2) continue;
      H[o] += d < 1 ? -0.25 * (1 - d) : 0.18 * (1.6 - d) / 0.6 * (d < 1.3 ? 1 : 0.5);
    }
  }
  return H;
}

// Os dois mapas de um campo de alturas. `aoLongoDeX`: as pinceladas vão ao longo do u da malha (b = u);
// senão, b = v. `relevo` multiplica a inclinação das normais; `cobre` (0 a 1) aumenta a cobertura por igual,
// para camadas mais cheias em peças pequenas.
export function mapasDaCamada(H, { a, b, Na, Nb, aoLongoDeX = false, relevo = 1, cobre = 0 }) {
  const W = aoLongoDeX ? Nb : Na, A = aoLongoDeX ? Na : Nb;
  const alt = (x, y) => { const u = Math.min(W - 1, Math.max(0, x)), v = Math.min(A - 1, Math.max(0, y)); return aoLongoDeX ? H[u * Na + v] : H[v * Na + u]; };
  const px = (aoLongoDeX ? b : a) / W, py = (aoLongoDeX ? a : b) / A;    // metros por pixel em u e em v
  const fazer = (pixel) => {
    const c = document.createElement('canvas'); c.width = W; c.height = A;
    const g = c.getContext('2d'), img = g.createImageData(W, A);
    for (let y = 0; y < A; y++) for (let x = 0; x < W; x++) {
      const [r, gg, bb] = pixel(x, A - 1 - y);                           // a primeira linha do canvas é v = 1
      const o = (y * W + x) * 4; img.data[o] = r; img.data[o + 1] = gg; img.data[o + 2] = bb; img.data[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c); t.anisotropy = 8;
    return t;
  };
  const alpha = fazer((x, v) => { const h = alt(x, v), k = Math.round(255 * limita(h < 0.03 ? h * 2 : 0.05 + 1.1 * h + cobre * limita((h - 0.03) / 0.2))); return [k, k, k]; });
  const F = 0.00165 * relevo;                                            // altura da película na escala das normais (m)
  const normal = fazer((x, v) => {
    const nx = -(alt(x + 1, v) - alt(x - 1, v)) * F / px, ny = -(alt(x, v + 1) - alt(x, v - 1)) * F / py, l = Math.hypot(nx, ny, 1);
    return [Math.round((nx / l * 0.5 + 0.5) * 255), Math.round((ny / l * 0.5 + 0.5) * 255), Math.round((1 / l * 0.5 + 0.5) * 255)];
  });
  return { alpha, normal };
}

// Mapas da camada aberta com a espátula dentada: um ladrilho de duas passadas (2 x `passada` de largura e a
// profundidade inteira `prof`) que se repete ao longo da peça. `larg` é a largura da malha e `desloca`, quanto
// ela começa antes da primeira passada.
export function mapasDaEspatula({ passada, prof, larg, desloca = 0, passo = 0.0025, semente = 7, cobre = 0.42, relevo = 1 }) {
  const a = 2 * passada, Na = 512, Nb = 512;
  const H = alturaDaCamada({ a, b: prof, Na, Nb, passadas: 2, fio: 0.5, cerda: 0.3, emenda: 0.55, bolhas: 0, beira: 0, pente: passo, feixe: 0.75, ladrilho: true, semente });
  const mapas = mapasDaCamada(H, { a, b: prof, Na, Nb, relevo, cobre });
  for (const t of Object.values(mapas)) { t.wrapS = THREE.RepeatWrapping; t.repeat.set(larg / a, 1); t.offset.x = -desloca / a; }
  return mapas;
}

// Como a película de cada cola fica molhada (0), secando (1) e seca (2).
//   opac      opacidade onde a camada é grossa; relevo: força do mapa de normais
const PELICULAS = {
  'cola-madeira': [
    { cor: '#edcd62', rug: 0.1, verniz: 1, opac: 0.96, relevo: 1.5 },     // líquido amarelo, viscoso e brilhante
    { cor: '#e8c65a', rug: 0.2, verniz: 0.7, opac: 0.88, relevo: 1.2 },
    { cor: '#dbb54c', rug: 0.36, verniz: 0.35, opac: 0.7, relevo: 0.8 }, // filme seco amarelado
  ],
  'pva-extraforte': [
    { cor: '#f8f7f2', rug: 0.1, verniz: 1, opac: 0.92, relevo: 1.5 },     // líquido branco, viscoso
    { cor: '#f3f4f0', rug: 0.12, verniz: 1, opac: 0.6, relevo: 1.1 },
    { cor: '#eef2f0', rug: 0.14, verniz: 1, opac: 0.12, relevo: 0.6 },    // filme seco transparente
  ],
  'cascorez-artesanato': [
    { cor: '#f8f7f2', rug: 0.1, verniz: 1, opac: 0.9, relevo: 1.5 },
    { cor: '#f3f4f0', rug: 0.1, verniz: 1, opac: 0.6, relevo: 1.1 },
    { cor: '#eef2f0', rug: 0.08, verniz: 1, opac: 0.08, relevo: 0.6 },
  ],
  'contato-extraforte': [
    { cor: '#c99a3e', rug: 0.06, verniz: 1, opac: 0.86, relevo: 1.4 },    // líquido viscoso amarelado
    { cor: '#c79f50', rug: 0.26, verniz: 0.5, opac: 0.84, relevo: 1.2 },
    { cor: '#c4a263', rug: 0.46, verniz: 0.16, opac: 0.82, relevo: 1.0 }, // seca ao toque, acetinada
  ],
};

// Camada retangular no plano XY (de frente para +Z), de x0 a x1 e de y0 a y1, que aparece por faixas
// conforme o pincel passa (as faixas e userData.progresso são os de criarCamada, cordao.js).
//   produto    dá a cor e a transparência (PELICULAS); passadas, fio, cerda, beira...: veja alturaDaCamada
//   ao         'x' ou 'y': direção das pinceladas; curvar, seg: camada em superfície curva (criarCamada)
//   userData.estado(k)  0 molhada, 1 secando, 2 seca (aceita valores quebrados)
export function peliculaDeCola(x0, x1, y0, y1, faixas, { produto, ao = 'x', z = 0, relevo = 1, cobre = 0, curvar = null, seg = [1, 1], ...campo }) {
  const w = x1 - x0, h = y1 - y0, a = ao === 'x' ? h : w, b = ao === 'x' ? w : h;
  const tam = (m, min, max, passo) => Math.max(min, Math.min(max, Math.round(m / passo)));
  const Na = tam(a, 48, 512, 0.00045), Nb = tam(b, 128, 768, 0.0008);
  const mapas = mapasDaCamada(alturaDaCamada({ a, b, Na, Nb, ...campo }), { a, b, Na, Nb, aoLongoDeX: ao === 'x', relevo, cobre });
  const mat = new THREE.MeshPhysicalMaterial({
    transparent: true, depthWrite: false, alphaMap: mapas.alpha, normalMap: mapas.normal,
    clearcoatRoughness: 0.06, sheen: 0.4, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.4,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  const malha = criarCamada(x0, x1, y0, y1, mat, faixas, { z, curvar, seg });
  malha.name = 'PeliculaDeCola'; malha.renderOrder = 2;
  const e = PELICULAS[produto] || PELICULAS['pva-extraforte'], c0 = new THREE.Color(), c1 = new THREE.Color();
  malha.userData.estado = (k) => {
    const i = Math.min(e.length - 2, Math.floor(limita(k, 0, e.length - 1))), f = limita(k, 0, e.length - 1) - i, de = e[i], para = e[i + 1];
    mat.color.copy(c0.set(de.cor)).lerp(c1.set(para.cor), f);
    mat.roughness = mistura(de.rug, para.rug, f);
    mat.clearcoat = mistura(de.verniz, para.verniz, f);
    mat.opacity = mistura(de.opac, para.opac, f);
    mat.normalScale.setScalar(mistura(de.relevo, para.relevo, f));
    mat.sheen = 0.4 * mat.clearcoat * mat.opacity;
  };
  malha.userData.estado(0);
  return malha;
}

// A cola que o pincel empurra: um cordãozinho na frente das cerdas, no sentido do movimento, só com o pincel
// apoiado. Diminui conforme a pincelada gasta a cola.
//   largura   das cerdas (m); material: o da cola fresca; escala: do cordãozinho (1: 4,8 x 2,4 mm)
//   userData.atualiza(r, t, { nome, normal, plano, gasto })
//       nome: trilhas do pincel no roteiro (nome.pos e nome.pressao); normal: da superfície (para fora);
//       plano: um ponto da superfície; gasto: 0 (cheio) a 1 (acabou)
export function colaNaFrenteDoPincel(material, largura, escala = 1) {
  const g = new THREE.Group(); g.name = 'ColaNaFrente';
  const m = criarCordao(new Caminho([[-largura / 2, 0, 0], [largura / 2, 0, 0]], { normal: [0, 1, 0] }),
    perfilRedondo(0.0048 * escala, 0.0024 * escala), material, { passo: 0.001, pontas: 'cupula', variacao: 0.35, ondula: 0.12, semente: 3 });
  m.userData.mostrar(0, 1);
  g.add(m);
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), x = new THREE.Vector3(), b = new THREE.Matrix4(), q = new THREE.Vector3();
  g.userData.atualiza = (r, t, { nome = 'pincel', normal, plano, gasto = 0 }) => {
    p1.fromArray(r.valor(nome + '.pos', t)); p0.fromArray(r.valor(nome + '.pos', Math.max(0, t - 0.05)));
    n.fromArray(normal).normalize();
    d.subVectors(p1, p0); d.addScaledVector(n, -d.dot(n));
    const vel = d.length() / 0.05;
    g.visible = r.valor(nome + '.pressao', t) > 0.5 && vel > 0.05 && gasto < 0.97;
    if (!g.visible) return;
    d.normalize(); x.crossVectors(n, d);
    q.fromArray(plano); p1.addScaledVector(n, q.sub(p1).dot(n) + 0.0003).addScaledVector(d, 0.006 * escala);   // rente à superfície, à frente das cerdas
    g.position.copy(p1);
    g.quaternion.setFromRotationMatrix(b.makeBasis(x, n, d));
    const k = 1 - limita(gasto);
    g.scale.set(1, 0.35 + 0.65 * k, 0.5 + 0.5 * k);
  };
  return g;
}
