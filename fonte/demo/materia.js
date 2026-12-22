// A "matéria" de cada produto: como ele é ao sair da embalagem, como fica enquanto cura
// e o texto que explica a cura. É o que dá a cor, o brilho e a textura dos cordões e filmes.
// Os tempos e os textos vêm das fichas técnicas oficiais da pasta FichaTecnica/ (endereço em `fonte`).
import * as THREE from 'three';
import { mistura, limita } from './motor.js';
import { FICHAS, caminhoFicha } from '../fichas.js';

// Cor da amostra curada do Banheiro e Cozinha na placa Henkel em formato de casa, medida nas
// fotos de 17/11/2026 (com a cor da luz corrigida pelo branco da placa): #ebf0f4.

// estados: do produto fresco (0) ao curado (último). cor, rugosidade, verniz (brilho molhado), opacidade
//   borda:  quanto a luz "atravessa" a borda do cordão (dá o aspecto de pasta translúcida, e não de plástico)
//           negativo: a borda escurece (pasta branca e opaca: o contorno separa o cordão da parede branca)
//   filme:  como fica uma camada fina espalhada sobre uma superfície (veja criarMateria com `sobre`)
export const MATERIA = {
  'silicone-banheiro-cozinha': {
    estados: [
      { cor: '#f5f8fa', rug: 0.08, verniz: 1 },      // pasta branca, bem brilhante
      { cor: '#eff3f6', rug: 0.16, verniz: 0.7 },    // formou película
      { cor: '#e9eef1', rug: 0.24, verniz: 0.5 },    // borracha branca, acetinada (amostra da placa)
    ],
    relevo: { tipo: 'liso', forca: 0.22 },
    borda: -0.22,
    comoCura: 'Silicone de cura acética: durante a aplicação, tem odor característico de vinagre.',
    cura: [['5–10 min', 'forma a película'], ['2–3 mm a cada 24 h', 'tempo de cura'], ['24–72 h', 'cura total']],
    fonte: { nome: 'Ficha técnica Cascola Banheiro e Cozinha', url: caminhoFicha(FICHAS['silicone-banheiro-cozinha']) },
  },
  // Cola de Contato Extraforte (ficha "Cascola Extra Sem Toluol"): líquido viscoso amarelado.
  // Espalhada (filme), escurece a superfície e brilha molhada; seca, fica acetinada (ponto de colagem).
  'contato-extraforte': {
    estados: [
      { cor: '#cf9c3e', rug: 0.04, verniz: 1, opac: 0.9 },     // líquido viscoso amarelado, translúcido, cor de mel
      { cor: '#cba04c', rug: 0.3, verniz: 0.45, opac: 0.9 },   // perdendo o solvente
      { cor: '#c6a25c', rug: 0.55, verniz: 0.1, opac: 0.9 },   // seco ao toque: âmbar, sem brilho de molhado
    ],
    relevo: { tipo: 'liso', forca: 0.14 },
    borda: 0.12,
    filme: { escurece: 0.8, tinta: 0.38, opacMolhado: 0.88, opacSeco: 0.66 },
    comoCura: 'Adesivo de contato à base de policloropreno e solventes orgânicos: aplicado nas duas partes, seca de 5 a 10 minutos antes de unir.',
    cura: [['10 min', 'secagem da demão na fita de borda'], ['60 min', 'tempo em aberto'], ['24 h', 'para acabamento ou esforço']],
    fonte: { nome: 'Ficha técnica Cascola Extra Sem Toluol', url: caminhoFicha(FICHAS['contato-extraforte']) },
  },
  // Cola de Contato Tradicional (ficha "Cascola Tradicional Sem Toluol"): líquido viscoso amarelado,
  // livre de grumos. Espalhada com a espátula dentada, brilha molhada; seca ao toque, fica acetinada.
  'contato-tradicional': {
    estados: [
      { cor: '#c08a34', rug: 0.04, verniz: 1, opac: 0.82 },    // líquido viscoso amarelado, cor de mel (como no galão)
      { cor: '#c49448', rug: 0.3, verniz: 0.45, opac: 0.85 },  // perdendo o solvente
      { cor: '#c6a062', rug: 0.55, verniz: 0.1, opac: 0.88 },  // seca ao toque: pronta para unir
    ],
    relevo: { tipo: 'liso', forca: 0.14 },
    borda: 0.12,
    // seca: brilho acetinado uniforme (nas fichas de adesivos de contato, a camada seca na medida certa
    // fica brilhante por igual; mancha fosca é sinal de cola de menos)
    filme: { escurece: 0.72, tinta: 0.86, opacMolhado: 1, opacSeco: 0.9, seco: { rug: 0.36, verniz: 0.3 } },
    comoCura: 'Adesivo de contato à base de policloropreno e solventes orgânicos: aplicado nas duas partes, seca de 5 a 10 minutos antes de unir; depois de seco, as peças ainda podem ser unidas por até 90 minutos.',
    cura: [['20–30 min', 'segunda demão em material poroso, como o MDF'], ['5–10 min', 'secagem antes de unir'], ['90 min', 'tempo em aberto após a secagem']],
    fonte: { nome: 'Ficha técnica Cascola Tradicional Sem Toluol', url: caminhoFicha(FICHAS['contato-tradicional']) },
  },
  // Cola Madeira (PVAc em dispersão aquosa): sai amarela e o filme seco continua amarelado.
  // A cor fresca é um pouco mais saturada que a amostra da placa (#fbe88b): com a luz forte, o
  // amarelo claro desbota.
  'cola-madeira': {
    estados: [
      { cor: '#e8c752', rug: 0.06, verniz: 1, opac: 1 },        // líquido amarelo e viscoso
      { cor: '#e4c24e', rug: 0.16, verniz: 0.75, opac: 0.95 },  // secando
      { cor: '#dfbc48', rug: 0.3, verniz: 0.45, opac: 0.88 },   // seca: filme amarelo
    ],
    relevo: { tipo: 'liso', forca: 0.1 },
    borda: 0.1,
    filme: { escurece: 0.92, tinta: 0.72, opacMolhado: 0.9, opacSeco: 0.7, relevo: 0.3 },
    comoCura: 'Adesivo PVAc em dispersão aquosa: junte as partes em até 5 minutos e mantenha prensado até a secagem completa.',
    cura: [['até 5 min', 'entre montar e prensar'], ['prensado', 'até a secagem completa'], ['24 h', 'antes de esforço mecânico']],
    fonte: { nome: 'Ficha técnica Cascola Cascorez Cola Madeira', url: caminhoFicha(FICHAS['cola-madeira']) },
  },
  // Cascorez Extraforte (ficha "Cascola Cascorez Extra", PVAc em dispersão aquosa): sai da embalagem
  // branca e viscosa e "seca transparente". A opacidade cai na secagem.
  'pva-extraforte': {
    estados: [
      { cor: '#f7f6f1', rug: 0.08, verniz: 1, opac: 0.97 },    // líquido branco, viscoso
      { cor: '#f1f3ee', rug: 0.1, verniz: 1, opac: 0.66 },     // secando: leitosa
      { cor: '#eaf0ec', rug: 0.12, verniz: 0.9, opac: 0.2 },   // seca: filme transparente
    ],
    relevo: { tipo: 'liso', forca: 0.12 },
    borda: 0.18,
    filme: { escurece: 0.92, tinta: 0.78, opacMolhado: 0.9, opacSeco: 0.2, relevo: 0.3 },
    comoCura: 'Adesivo PVAc em dispersão aquosa: sai branco e seca transparente. Junte as partes logo e mantenha sob pressão até a secagem completa.',
    cura: [['até 5 min', 'entre montar e prensar'], ['prensado', 'até a secagem completa'], ['seca', 'filme transparente']],
    fonte: { nome: 'Ficha técnica Cascola Cascorez Extra', url: caminhoFicha(FICHAS['pva-extraforte']) },
  },
  // PL600: pasta bege e homogênea (ficha). Curada, a amostra da placa Henkel mede #c0b398.
  pl600: {
    estados: [
      { cor: '#d8c8a3', rug: 0.22, verniz: 0.6 },    // pasta bege, acetinada
      { cor: '#cdbd9b', rug: 0.42, verniz: 0.25 },   // começou a endurecer
      { cor: '#c0b398', rug: 0.6, verniz: 0.08 },    // curada (amostra da placa)
    ],
    relevo: { tipo: 'estria', forca: 0.55 },
    borda: 0.06,
    comoCura: 'Adesivo de montagem à base de borrachas sintéticas e solventes orgânicos: dá para ajustar a peça por até 5 minutos; depois ele começa a endurecer.',
    cura: [['5 min', 'tempo máximo para ajustar'], ['24 h', 'resistência de 50 a 70 kgf/cm²'], ['24–72 h', 'cura total']],
    fonte: { nome: 'Ficha técnica Cascola PL600', url: caminhoFicha(FICHAS.pl600) },
  },
  // PL700: pasta incolor; depois de curado, filme transparente e flexível (ficha técnica).
  // opac < 1 liga a transparência do material (criarMateria); a opacidade cai na cura.
    pl700: {
    // Gel incolor: opacidade baixa e verniz alto nos três estados, inclusive no curado.
    // A borda translúcida (fresnel) e o brilho marcam o contorno do cordão sobre o vidro e a parede.
    estados: [
      { cor: '#e8f1f4', rug: 0.03, verniz: 1, opac: 0.38 },   // gel úmido, bem brilhante
      { cor: '#e8f1f4', rug: 0.05, verniz: 1, opac: 0.34 },   // formou película
      { cor: '#e8f1f4', rug: 0.08, verniz: 0.9, opac: 0.30 },  // curado: continua transparente
    ],
    relevo: { tipo: 'liso', forca: 0.18 },
    borda: 0.6,   // contorno mais marcado, para o cordão não sumir
    comoCura: 'Polímero modificado por silano. Depois de curado, fica transparente e flexível.',
    cura: [['10 min', 'para ajustar a peça'], ['10–20 min', 'forma a película'], ['24–72 h', 'cura total']],
    fonte: { nome: 'Ficha técnica Cascola PL700', url: caminhoFicha(FICHAS.pl700) },
  },
  // Não Mais Pregos: "pasta branca, homogênea", à base de resina acrílica e água (ficha técnica).
  // Seca branco e fosco; depois de seco aceita pintura.
  'nao-mais-pregos': {
    estados: [
      { cor: '#f6f4ef', rug: 0.28, verniz: 0.55 },   // pasta branca, acetinada
      { cor: '#f1efe8', rug: 0.48, verniz: 0.22 },   // começou a endurecer
      { cor: '#ebe8e0', rug: 0.72, verniz: 0.04 },   // curado: branco fosco
    ],
    relevo: { tipo: 'estria', forca: 0.5 },
    borda: -0.22,
    comoCura: 'Adesivo de montagem à base de resina acrílica e água: dá para ajustar a peça por até 10 minutos; depois ele começa a endurecer.',
    cura: [['10 min', 'tempo máximo para ajustar'], ['24 h', 'resistência de 50 a 70 kgf/cm²'], ['24–72 h', 'cura total']],
    fonte: { nome: 'Ficha técnica Não Mais Pregos', url: caminhoFicha(FICHAS['nao-mais-pregos']) },
  },
  // Selante acrílico Acabamentos (ficha técnica): "pasta branca, homogênea", à base d'água. Sai da
  // pistola acetinado; forma película em 20 a 25 minutos (fica fosco) e cura branco fosco.
  'acabamentos': {
    estados: [
      { cor: '#f7f6f2', rug: 0.34, verniz: 0.4 },    // pasta branca, acetinada
      { cor: '#f3f2ee', rug: 0.55, verniz: 0.12 },   // formou película
      { cor: '#efeeea', rug: 0.78, verniz: 0.02 },   // curado: branco fosco
    ],
    relevo: { tipo: 'liso', forca: 0.18 },
    borda: -0.22,
    comoCura: 'Selante acrílico à base d\'água: forma película em 20 a 25 minutos; depois de curado, fica flexível e aceita pintura.',
    cura: [['20–25 min', 'forma a película'], ['2,5 mm a cada 24 h', 'cura em superfícies porosas'], ['24–72 h', 'cura total']],
    fonte: { nome: 'Ficha técnica Cascola Acabamentos', url: caminhoFicha(FICHAS['acabamentos']) },
  },
  // Selante acrílico Portas & Janelas: a mesma pasta branca e os mesmos tempos da ficha técnica.
  'portas-janelas': {
    estados: [
      { cor: '#f7f6f2', rug: 0.34, verniz: 0.4 },
      { cor: '#f3f2ee', rug: 0.55, verniz: 0.12 },
      { cor: '#efeeea', rug: 0.78, verniz: 0.02 },
    ],
    relevo: { tipo: 'liso', forca: 0.18 },
    borda: -0.22,
    comoCura: 'Selante acrílico à base d\'água: forma película em 20 a 25 minutos; depois de curado, fica flexível e aceita pintura.',
    cura: [['20–25 min', 'forma a película'], ['2,5 mm a cada 24 h', 'cura em superfícies porosas'], ['24–72 h', 'cura total']],
    fonte: { nome: 'Ficha técnica Cascola Portas & Janelas', url: caminhoFicha(FICHAS['portas-janelas']) },
  },
  // Cascorez Artesanato (PVAc em dispersão aquosa): "líquido branco, viscoso" e o "filme seco
  // transparente", com alto brilho e flexível (ficha técnica). A opacidade cai na secagem.
  'cascorez-artesanato': {
    estados: [
      { cor: '#f5f4ef', rug: 0.07, verniz: 1, opac: 0.96 },   // líquido branco, viscoso
      { cor: '#eef2f1', rug: 0.06, verniz: 1, opac: 0.62 },   // secando: fica leitoso e translúcido
      { cor: '#eaf2f4', rug: 0.04, verniz: 1, opac: 0.22 },   // seco: transparente, com alto brilho
    ],
    relevo: { tipo: 'liso', forca: 0.12 },
    borda: 0.22,
    filme: { escurece: 0.92, tinta: 0.78, opacMolhado: 0.9, opacSeco: 0.2, relevo: 0.3 },
    comoCura: 'Adesivo PVAc em dispersão aquosa: sai branco e, depois de seco, fica transparente, com alto brilho e flexível.',
    cura: [['ao aplicar', 'branca e leitosa'], ['24 h', 'seca transparente, com brilho'], ['seca', 'flexível, com alta força de colagem']],
    fonte: { nome: 'Ficha técnica Cascola Cascorez Artesanato', url: caminhoFicha(FICHAS['cascorez-artesanato']) },
  },
};

// Material que anda entre os estados: estado(0) fresco ... estado(n - 1) curado; aceita valores quebrados.
// Com `sobre` (a cor da superfície), vira a camada fina espalhada sobre ela: molhada escurece e brilha,
// seca fica fosca. Usa o `filme` do produto.
export function criarMateria(id, { sobre = null, ...extra } = {}) {
  const m = MATERIA[id];
  let e = m.estados;
  if (sobre && m.filme) {
    const f = m.filme, base = new THREE.Color(sobre), cola = new THREE.Color(e[0].cor), seca = new THREE.Color(e[e.length - 1].cor);
    const camada = (esc, tinta, cor) => '#' + base.clone().multiplyScalar(esc).lerp(cor, tinta).getHexString();
    e = [
      { cor: camada(f.escurece, f.tinta, cola), rug: 0.05, verniz: 1, opac: f.opacMolhado },
      { cor: camada((f.escurece + 1) / 2, f.tinta, cola), rug: 0.4, verniz: 0.35, opac: (f.opacMolhado + f.opacSeco) / 2 },
      { cor: camada(0.97, f.tinta * 0.8, seca), rug: f.seco?.rug ?? 0.62, verniz: f.seco?.verniz ?? 0.06, opac: f.opacSeco },
    ];
  }
  const temOpac = e.some((s) => s.opac != null && s.opac < 1);
  const mat = new THREE.MeshPhysicalMaterial({ transparent: temOpac, side: THREE.DoubleSide, ...extra });
  if (temOpac) mat.depthWrite = !sobre;      // filme fino não esconde o que está embaixo
  const rel = sobre ? { tipo: 'pincel', forca: m.filme?.relevo ?? 0.85 } : m.relevo;   // as marcas do pincel (ou da espátula) na camada
  if (rel) { mat.normalMap = relevo(rel.tipo); mat.normalScale.setScalar(rel.forca); mat.roughnessMap = rugosidadeDe(rel.tipo); }
  if (!sobre && m.borda) bordaTranslucida(mat, m.borda, temOpac);
  const a = new THREE.Color(), b = new THREE.Color();
  const estado = (k) => {
    k = limita(k, 0, e.length - 1);
    const i = Math.min(e.length - 2, Math.floor(k)), f = e.length > 1 ? k - i : 0;
    const de = e[Math.max(0, i)], para = e[Math.min(e.length - 1, i + 1)];
    mat.color.copy(a.set(de.cor)).lerp(b.set(para.cor), f);
    mat.roughness = mistura(de.rug, para.rug, f);
    mat.clearcoat = mistura(de.verniz, para.verniz, f);
    mat.clearcoatRoughness = 0.08 + 0.3 * (1 - mat.clearcoat);
    if (temOpac) mat.opacity = mistura(de.opac ?? 1, para.opac ?? 1, f);
  };
  estado(0);
  return { mat, estado };
}

// Na borda do cordão (onde a superfície fica de lado para quem olha) a pasta deixa passar um pouco
// de luz e fica mais clara; nos produtos translúcidos, a borda também fica mais opaca, como um gel.
function bordaTranslucida(mat, forca, gel) {
  const u = { value: forca };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uBordaCola = u;
    sh.fragmentShader = 'uniform float uBordaCola;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
      float fresnelCola = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      outgoingLight += diffuseColor.rgb * fresnelCola * uBordaCola;
      ${gel ? 'diffuseColor.a = mix(diffuseColor.a, 1.0, fresnelCola * 0.8);' : ''}
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'borda-cola-' + (gel ? 'gel' : 'pasta');
}

// ---------------------------------------------------------------- textura de relevo
// Mapa de normais (e de rugosidade) feito em canvas, sem arquivo, a partir de um campo de alturas
// de 256 x 256 que repete nas bordas:
//   'grao'    grão fino (MDF, lixa)
//   'liso'    ondas largas de pasta alisada, com microbolhas de ar
//   'estria'  estrias do bico ao longo do cordão (eixo u), com microbolhas
//   'pasta'   massa amassada
//   'pincel'  riscos das cerdas ao longo de u (camada espalhada)
//   'pente'   sulcos paralelos da espátula dentada ao longo de v (camada espalhada com espátula)
// Microbolhas: covinhas circulares rasas (raio de 0,3 a 1,4 mm com o ladrilho de 5 cm), sorteadas com
// semente fixa. O mapa de rugosidade
// (canal verde, como o three.js lê) varia de 0,78 a 1: o fundo das covinhas e os vales ficam mais
// lisos (brilham mais), o que separa a textura de um plástico uniforme.
const feitos = {};
function campo(tipo) {
  if (feitos[tipo]) return feitos[tipo];
  const N = 256, alt = new Float32Array(N * N);
  let semente = 12345 + tipo.length * 7919;
  const rnd = () => ((semente = (semente * 1664525 + 1013904223) >>> 0) / 4294967296);
  // ruído em grade (valor interpolado), repetível nas bordas; celX/celY = tamanho da célula em pixels
  const camada = (celX, celY, peso) => {
    const gx = Math.max(1, Math.round(N / celX)), gy = Math.max(1, Math.round(N / celY));
    const g = Float32Array.from({ length: gx * gy }, rnd);
    const liso = (t) => t * t * (3 - 2 * t);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const fx = (x / N) * gx, fy = (y / N) * gy, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = liso(fx - x0), ty = liso(fy - y0);
      const v = (i, j) => g[((j + gy) % gy) * gx + ((i + gx) % gx)];
      alt[y * N + x] += peso * ((v(x0, y0) * (1 - tx) + v(x0 + 1, y0) * tx) * (1 - ty) + (v(x0, y0 + 1) * (1 - tx) + v(x0 + 1, y0 + 1) * tx) * ty);
    }
  };
  // covinhas: `n` círculos de raio entre r0 e r1 pixels, profundidade `fundo` (perfil parabólico)
  const covas = new Float32Array(N * N);
  const bolhas = (n, r0, r1, fundo) => {
    for (let k = 0; k < n; k++) {
      const cx = rnd() * N, cy = rnd() * N, r = r0 + (r1 - r0) * rnd();
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        const d2 = (dx * dx + dy * dy) / (r * r);
        if (d2 >= 1) continue;
        const i = ((Math.floor(cy + dy) % N + N) % N) * N + ((Math.floor(cx + dx) % N + N) % N);
        const f = fundo * (1 - d2);
        alt[i] -= f; covas[i] = Math.max(covas[i], 1 - d2);
      }
    }
  };
  if (tipo === 'grao') { camada(6, 6, 1); camada(16, 16, 0.6); camada(2, 2, 0.35); }
  else if (tipo === 'liso') { camada(80, 36, 1); camada(32, 14, 0.4); camada(6, 6, 0.04); bolhas(14, 3, 7, 0.5); bolhas(30, 1.5, 3, 0.3); }
  else if (tipo === 'estria') { camada(256, 22, 1.4); camada(128, 10, 0.7); camada(18, 256, 0.35); camada(4, 4, 0.05); bolhas(10, 3, 6, 0.5); bolhas(20, 1.5, 3, 0.3); }
  else if (tipo === 'pente') {
    // sulcos da espátula dentada: com o ladrilho de 5 cm, 10 cordõezinhos de 5 mm (dente de 2,5 mm e
    // vão de 2,5 mm) ao longo de v, levemente tortos e com a crista já arredondada pelo nivelamento
    // desvio dos sulcos ao longo de v: soma de senos que fecha no ladrilho (sem emenda na repetição)
    const fases = [rnd(), rnd(), rnd()].map((v) => v * 6.283);
    const ondas = Float32Array.from({ length: N }, (_, y) => { const a = (y / N) * 6.283; return 0.6 * Math.sin(a + fases[0]) + 0.3 * Math.sin(3 * a + fases[1]) + 0.15 * Math.sin(7 * a + fases[2]); });
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const f = ((x + ondas[y] * 2.2) / (N / 10)) % 1;
      alt[y * N + x] += 1.6 * Math.pow(0.5 + 0.5 * Math.cos(f * 2 * Math.PI), 1.4);
    }
    camada(256, 30, 0.25); camada(6, 6, 0.04); bolhas(8, 1.5, 3, 0.25);
  }
  else if (tipo === 'pasta') { camada(44, 44, 1.6); camada(18, 18, 0.9); camada(6, 6, 0.35); bolhas(16, 3, 7, 0.55); }
  else { camada(128, 4.4, 1.4); camada(256, 10, 0.9); camada(40, 3, 0.5); camada(3, 3, 0.06); }   // 'pincel'
  return (feitos[tipo] = { N, alt, covas });
}
function tela(N) { const c = document.createElement('canvas'); c.width = c.height = N; return c; }
function textura(c) {
  const tx = new THREE.CanvasTexture(c);
  tx.wrapS = tx.wrapT = THREE.RepeatWrapping;
  tx.anisotropy = 4;
  return tx;
}
const normais = {}, rugosidades = {};
// Mapa de normais: derivada central do campo de alturas, codificada em RGB (0,5 = plano).
export function relevo(tipo) {
  if (normais[tipo]) return normais[tipo];
  const { N, alt } = campo(tipo), c = tela(N), cx = c.getContext('2d'), img = cx.createImageData(N, N);
  const h = (x, y) => alt[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (h(x + 1, y) - h(x - 1, y)) * 2.2, dy = (h(x, y + 1) - h(x, y - 1)) * 2.2, l = Math.hypot(dx, dy, 1), k = (y * N + x) * 4;
    img.data[k] = (-dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  return (normais[tipo] = textura(c));
}
// Mapa de rugosidade do mesmo campo: multiplica a rugosidade do material (0,78 a 1).
export function rugosidadeDe(tipo) {
  if (rugosidades[tipo]) return rugosidades[tipo];
  const { N, alt, covas } = campo(tipo), c = tela(N), cx = c.getContext('2d'), img = cx.createImageData(N, N);
  let min = Infinity, max = -Infinity;
  for (const v of alt) { if (v < min) min = v; if (v > max) max = v; }
  for (let i = 0; i < N * N; i++) {
    const alto = (alt[i] - min) / (max - min || 1);
    const v = 255 * Math.min(1, 0.8 + 0.2 * alto - 0.12 * covas[i]);
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v; img.data[i * 4 + 3] = 255;
  }
  cx.putImageData(img, 0, 0);
  return (rugosidades[tipo] = textura(c));
}
