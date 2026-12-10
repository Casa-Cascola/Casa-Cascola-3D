// Cola de Contato Extraforte: colagem da fita de borda na borda da porta maior do gabinete.
// Roteiro baseado na ficha "Cascola Extra Sem Toluol" (fonte/fichas.js e FichaTecnica/):
//   - item 8 (fita de borda): lixar a fita e limpar a poeira; uma demão com pincel; aguardar
//     10 minutos; juntar e esfregar com uma ferramenta para tirar o ar; 24 horas para acabamento;
//   - item 7 (modo de aplicação): aplicar nas duas partes e unir do centro para as bordas.
// Etapas: "Por que usar" (a porta abre e a borda acende), "Aplicação" e "Resultado".
//
// Peças (banheiro.glb, gabinete de ferramentas/trocar_gabinete.py): Banheiro_Gabinete_Porta (miolo
// de MDF com as bordas cruas) gira em volta do eixo vertical que passa por H; a fita da borda de
// abrir é a filha Banheiro_Gabinete_Porta_Fita_Esq (1 mm x 18 mm x 446 mm).
//
// Dois sistemas de medida (metros, Y para cima): "fechada" é a porta no lugar, como no .glb (a
// borda da esquerda é o plano x = XE, voltado para -X); com a porta aberta 90°, aberta(p) leva um
// ponto da porta fechada para onde ele fica (a borda vira o plano z = -2,897, voltado para +Z,
// de frente para quem olha). O que fica preso na porta (cola na borda, destaque) é criado nas
// medidas da porta fechada e posto dentro do pivô dela; as ferramentas andam nas medidas abertas.
import * as THREE from 'three';
import { Caminho, criarCordao, perfilFita, perfilRedondo } from '../cordao.js';
import { embalagem, pincelCascola, fundoNaDirecao, rolete, lixa, pano, estilete, girar, orientar } from '../pecas.js';
import { reto, mistura, limita } from '../motor.js';

// Eixo da dobradiça: vertical, no canto da frente e da direita da porta. A porta abre para fora e o
// canto de trás passa na frente da lateral (girando no canto de trás, o canto entraria 1 mm nela).
const H = [3.528, 3.755, -3.372];
const XE = 3.034, Y0 = 3.533, Y1 = 3.977, Z0 = -3.39, Z1 = -3.372, ZM = (Z0 + Z1) / 2;   // borda (porta fechada)
const LARG = Z1 - Z0;                                   // largura da borda (18 mm)
// gira um ponto da porta fechada 90° em volta do eixo vertical da dobradiça
const aberta = (p) => { const dx = p[0] - H[0], dz = p[2] - H[2]; return [H[0] + dz, p[1], H[2] - dx]; };
// borda com a porta aberta: plano z = ZB, de x = BX0 a BX1
const [BXM, , ZB] = aberta([XE, 0, ZM]);
// verso da fita quando ela vai para o lado (posição local da fita dentro da porta: sai 3 cm da borda
// e anda 7 cm no sentido da largura) e gira 180° (o verso fica de frente para quem olha)
const SAI_FITA = 0.03, LADO_FITA = 0.07;
const [FXM, , FZ] = aberta([XE - 0.0005 - SAI_FITA - 0.0005, 0, ZM + LADO_FITA]);
const yM = (Y0 + Y1) / 2, MEIA = 0.06, yS = Y0 + 0.006, yE = Y1 - 0.006;
// Sobra da fita nova: SOBRA_PONTA a mais em cada ponta (comprimento) e SOBRA_LADO a mais em cada lado
// (largura). O estilete corta rente à porta, já aberta (medidas abertas, em metros):
//   - topo da porta (fita de cima) em y = Y_TOPO e base (fita de baixo) em y = Y_BASE;
//   - faces da porta aberta: a de fora em x = X_FORA (virada para +X) e a de dentro em x = X_DENTRO
//     (virada para -X); a face de fora da fita da borda fica em z = Z_FITA (virada para +Z);
//   - a ponta da lâmina passa 1,5 mm na frente da fita (Z_PONTA), no ar.
const SOBRA_PONTA = 0.010, SOBRA_LADO = 0.002;
const Y_TOPO = 3.978, Y_BASE = 3.532, X_FORA = 3.528, X_DENTRO = 3.510, Z_FITA = -2.877, Z_PONTA = Z_FITA + 0.0015;
const TAPETE = 3.165;                                    // topo do tapete embaixo da porta aberta

export default {
  id: 'banheiro-fita-borda', produto: 'contato-extraforte', comodo: 'banheiro',
  titulo: 'Fita de borda da porta',
  // Câmeras dentro do vão livre do banheiro e na frente do vaso (z < -2,374, acima do assento);
  // alvos no ar, na frente da borda (com a porta aberta a borda fica em z = -2,878 e a fita, ao
  // lado dela, em x = 3,589). `borda` e `fita` ficam de frente para a borda, a uns 45 cm, na
  // altura do meio dela, um pouco pela direita (aparece a face de fora da porta, de lado). As
  // variantes Cima e Baixo acompanham o pincel quando ele sobe e desce (tomadas em linha reta).
  tomadas: {
    geral: { camera: [3.02, 4.26, -2.30], alvo: [3.30, 3.76, -3.12] },
    aberta: { camera: [3.20, 4.05, -2.36], alvo: [3.50, 3.76, -2.92] },
    borda: { camera: [3.56, 3.84, -2.50], alvo: [3.525, 3.78, -2.86] },
    bordaCima: { camera: [3.56, 3.95, -2.52], alvo: [3.525, 3.88, -2.86] },
    bordaBaixo: { camera: [3.56, 3.73, -2.52], alvo: [3.525, 3.67, -2.86] },
    fita: { camera: [3.62, 3.84, -2.50], alvo: [3.585, 3.78, -2.84] },
    fitaCima: { camera: [3.62, 3.95, -2.52], alvo: [3.585, 3.88, -2.84] },
    // a ponta de cima da fita nova, com a sobra (a fita está ao lado da borda, virada para a câmera)
    sobra: { camera: [3.64, 4.04, -2.60], alvo: [3.589, 3.955, -2.85] },
    fitaBaixo: { camera: [3.62, 3.73, -2.52], alvo: [3.585, 3.67, -2.84] },
    // corte das sobras: as pontas (de cima e de baixo, olhando para o canto da porta) e os lados (de
    // fora e de dentro), com variantes Cima e Baixo que acompanham a lâmina descendo
    cortaCima: { camera: [3.62, 4.13, -2.66], alvo: [3.52, 4.005, -2.88] },
    cortaBaixo: { camera: [3.42, 3.61, -2.70], alvo: [3.52, 3.55, -2.88] },
    foraCima: { camera: [3.70, 4.00, -2.66], alvo: [3.53, 3.93, -2.89] },
    foraBaixo: { camera: [3.70, 3.66, -2.66], alvo: [3.53, 3.58, -2.89] },
    dentroCima: { camera: [3.34, 4.00, -2.66], alvo: [3.51, 3.93, -2.89] },
    dentroBaixo: { camera: [3.34, 3.66, -2.66], alvo: [3.51, 3.58, -2.89] },
    tapete: { camera: [3.30, 3.62, -2.40], alvo: [3.52, 3.20, -2.86] },
  },
  luz: { pos: [3.15, 4.8, -2.35], alvo: [3.54, 3.75, -2.9], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    // porta (com as fitas e as dobradiças, que são filhas dela) num pivô na dobradiça
    const porta = ctx.pivo(['Banheiro_Gabinete_Porta'], H);
    r.objeto('porta', porta, { rot: [0, 0, 0] });
    const naPorta = (o) => { o.position.sub(new THREE.Vector3(...H)); porta.add(o); return o; };   // malha nas medidas da porta fechada
    const fita = ctx.pega('Banheiro_Gabinete_Porta_Fita_Esq');
    const FITA = fita.position.toArray();
    const FITA_FORA = [FITA[0] - SAI_FITA, FITA[1], FITA[2]], FITA_LADO = [FITA[0] - SAI_FITA, FITA[1], FITA[2] + LADO_FITA];
    r.objeto('fita', fita, { pos: FITA, rot: [0, 0, 0] });

    // ---- sobras da fita nova (presas na fita). Medidas locais da fita: espessura em X, comprimento em
    // Y e largura em Z (o lado +Z é o de fora da porta). Cada sobra é um grupo com a origem na linha
    // em que ela encosta na fita; a malha fica deslocada para fora dessa linha, e a escala do grupo
    // no eixo da sobra faz ela crescer a partir da fita (de 0 a 1) quando a fita nova aparece.
    fita.geometry.computeBoundingBox();
    const fb = fita.geometry.boundingBox, ESP = fb.max.x - fb.min.x, MEIO_C = fb.max.y, MEIA_L = fb.max.z;
    // material próprio das sobras: cópia do da fita (mesma madeira), para elas poderem acender em
    // laranja (emissivo) enquanto a legenda fala da sobra, sem mudar a fita nem a porta
    const matFita = fita.material.clone();
    matFita.emissive = new THREE.Color('#f47216'); matFita.emissiveIntensity = 0;
    // caixa com as coordenadas de textura proporcionais às medidas de cada face (1 = 25 cm)
    const caixaUV = (w, h, d) => {
      const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
      const faces = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // (u, v) de +X, -X, +Y, -Y, +Z, -Z
      for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * faces[f][0] / 0.25, uv.getY(i) * faces[f][1] / 0.25); }
      return geo;
    };
    const SOBRAS = {
      // nome: [medidas da malha (x, y, z), linha onde encosta na fita, eixo em que cresce]
      pontaCima: [[ESP, SOBRA_PONTA, 2 * (MEIA_L + SOBRA_LADO)], [0, MEIO_C, 0], 'y', 1],
      pontaBaixo: [[ESP, SOBRA_PONTA, 2 * (MEIA_L + SOBRA_LADO)], [0, -MEIO_C, 0], 'y', -1],
      ladoFora: [[ESP, 2 * MEIO_C, SOBRA_LADO], [0, 0, MEIA_L], 'z', 1],
      ladoDentro: [[ESP, 2 * MEIO_C, SOBRA_LADO], [0, 0, -MEIA_L], 'z', -1],
    };
    const presas = {}, soltas = {};
    for (const [nome, [med, ancora, eixoC, sinal]] of Object.entries(SOBRAS)) {
      const g = new THREE.Group(); g.name = 'Sobra_' + nome; g.position.set(...ancora);
      g.userData.cortavel = true;                       // a lâmina do estilete passa por ela de propósito (o corte)
      const m = new THREE.Mesh(caixaUV(...med), matFita); m.name = 'Sobra_' + nome;
      m.position[eixoC] = (sinal * med[eixoC === 'y' ? 1 : 2]) / 2;
      m.castShadow = true; m.receiveShadow = true;
      g.add(m); g.userData.eixo = eixoC; g.visible = false;
      fita.add(g); presas[nome] = g;
    }
    // Pose da porta aberta com a fita colada (a mesma do corte): a posição e a rotação de cada sobra
    // no mundo saem da matriz do mundo, calculada com a porta girada 90°. A cópia solta de cada sobra
    // começa exatamente ali e cai até o tapete.
    porta.rotation.set(0, Math.PI / 2, 0); fita.position.set(...FITA); fita.rotation.set(0, 0, 0);
    raiz.updateMatrixWorld(true);
    const pW = new THREE.Vector3(), qW = new THREE.Quaternion(), eW = new THREE.Euler();
    for (const [nome, g] of Object.entries(presas)) {
      const m = g.children[0];
      m.matrixWorld.decompose(pW, qW, new THREE.Vector3());
      const solta = new THREE.Mesh(m.geometry, matFita); solta.name = 'SobraSolta_' + nome;
      solta.castShadow = true; solta.receiveShadow = true;
      raiz.add(solta);
      soltas[nome] = { obj: solta, pos: pW.toArray(), rot: eW.setFromQuaternion(qW).toArray().slice(0, 3) };
      r.objeto('solta_' + nome, solta, { pos: soltas[nome].pos, rot: soltas[nome].rot, vis: false });
    }
    porta.rotation.set(0, 0, 0); raiz.updateMatrixWorld(true);
    // como cada sobra fica no tapete: as pontas deitadas (espessura para cima), os lados deitados ao
    // comprido no sentido Z (medidas locais: X -> Y do mundo, Y -> Z, Z -> X)
    const DEITADA_PONTA = [0, 0.35, Math.PI / 2];
    const DEITADA_LADO = eW.setFromRotationMatrix(new THREE.Matrix4().set(0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1)).toArray().slice(0, 3);
    const NO_TAPETE = {
      pontaCima: [3.512, TAPETE + ESP / 2, -2.600], pontaBaixo: [3.505, TAPETE + ESP / 2, -2.632],
      ladoFora: [3.560, TAPETE + ESP / 2, -2.870], ladoDentro: [3.460, TAPETE + ESP / 2, -2.870],
    };

    // destaque laranja na borda (etapa "Por que usar"), na frente da fita
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(LARG + 0.004, Y1 - Y0 + 0.004),
      new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    destaque.rotation.y = -Math.PI / 2;                 // de frente para -X
    destaque.position.set(XE - 0.0012, yM, ZM);
    destaque.renderOrder = 3; destaque.name = 'Destaque';
    naPorta(destaque);

    // ---- a cola na borda do MDF (presa na porta): uma linha no meio e o filme do pincel
    const cola = ctx.materia('contato-extraforte');
    const linhaBorda = (a, b, semente) => naPorta(criarCordao(new Caminho([[XE - 0.0006, a, ZM], [XE - 0.0006, b, ZM]], { normal: [-1, 0, 0] }), perfilRedondo(0.0055, 0.003), cola.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.12, ondula: 0.05, semente }));
    const bordaCima = linhaBorda(yM, yM + MEIA, 4), bordaBaixo = linhaBorda(yM - MEIA, yM, 5);
    const filmeMdfMat = ctx.materia('contato-extraforte', { sobre: '#a07c55' });
    const filmeMdf = naPorta(criarCordao(new Caminho([[XE - 0.00025, yS, ZM], [XE - 0.00025, yE, ZM]], { normal: [-1, 0, 0] }), perfilFita(LARG - 0.002, 0.00025), filmeMdfMat.mat, { passo: 0.003, ladrilho: 0.04 }));
    // ---- a cola no verso da fita (presa na fita: o verso é a face +X dela, a que encosta na borda)
    const naFita = (o) => { o.position.set(-FITA[0], -FITA[1], -FITA[2]); fita.add(o); return o; };
    const XV = FITA[0] + 0.0005;                          // verso da fita, nas medidas da porta fechada
    const yMf = FITA[1] + H[1], yP = (y) => y - H[1];      // a fita está dentro da porta: y local = y - H
    const linhaFita = (a, b, semente) => naFita(criarCordao(new Caminho([[XV + 0.0006, yP(a), FITA[2]], [XV + 0.0006, yP(b), FITA[2]]], { normal: [1, 0, 0] }), perfilRedondo(0.0055, 0.003), cola.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.12, ondula: 0.05, semente }));
    const fitaCima = linhaFita(yMf, yMf + MEIA, 6), fitaBaixo = linhaFita(yMf - MEIA, yMf, 7);
    const filmeFitaMat = ctx.materia('contato-extraforte', { sobre: '#d8c3a2' });
    const filmeFita = naFita(criarCordao(new Caminho([[XV + 0.00025, yP(yS), FITA[2]], [XV + 0.00025, yP(yE), FITA[2]]], { normal: [1, 0, 0] }), perfilFita(LARG - 0.002, 0.00025), filmeFitaMat.mat, { passo: 0.003, ladrilho: 0.04 }));
    const sM = (yM - yS) / (yE - yS);

    // ---- produto e ferramentas
    const bis = new THREE.Group(), tubo = embalagem('contato-extraforte', 0.105, { achatar: true });
    tubo.rotation.z = Math.PI; tubo.position.y = 0.105; bis.add(tubo);   // bico na origem, corpo para +Y
    // pincel do Blender (pincel.blend) em meia escala: cerdas de 1,7 cm, na largura da borda de 18 mm
    const trincha = pincelCascola(0.5), rolo = rolete(0.014, 0.012), taco = lixa(0.016, 0.05), trapo = pano('#f2efe4', 0.02);
    bis.name = 'Bisnaga'; trincha.name = 'Pincel'; rolo.name = 'Rolete'; taco.name = 'Lixa'; trapo.name = 'Pano';
    raiz.add(bis, trincha, rolo, taco, trapo);
    // a bisnaga espera deitada na ponta direita da bancada (à direita da cuba, longe da torneira)
    const BANCADA = 4.00, NA_BANCADA = { pos: [3.46, BANCADA + 0.011, -3.62], rot: girar([0.5, 0, 0.87], [0, 1, 0]) };
    const BIS_APLICA = girar([0.15, 0.45, 1], [1, 0, 0]);          // bico na superfície, corpo para a frente e para cima
    r.objeto('bis', bis, NA_BANCADA);
    // pincel: cerdas na superfície, cabo para trás do movimento (ângulo i) e um pouco para a
    // esquerda (-X): do lado direito fica a fita
    const giroPincel = (m, i = 0.62) => girar([-0.15, -m[1] * Math.sin(i), Math.cos(i)], m);
    const SOBE = giroPincel([0, 1, 0]), DESCE = giroPincel([0, -1, 0]);
    const ESPERA_PINCEL = [3.25, 4.3, -2.6];
    // distância das pontas das cerdas até a superfície (normal +Z) na passada: inclinado, o pincel
    // encosta pelo canto das cerdas, que fica mais perto da borda que a ponta do meio
    const quatDe = (pose) => new THREE.Quaternion().setFromEuler(new THREE.Euler(...pose));
    const ENCOSTA = 0.0003 + Math.max(fundoNaDirecao(trincha, quatDe(SOBE), [0, 0, 1]), fundoNaDirecao(trincha, quatDe(DESCE), [0, 0, 1]));
    r.objeto('pincel', trincha, { pos: ESPERA_PINCEL, rot: SOBE, vis: false });
    const ESPERA_ROLO = [3.45, 4.35, -2.6];
    // ---- estilete: ponta da lâmina na origem, corpo para +Y, fio para +Z (lado do movimento). Em cada
    // corte a lâmina fica quase deitada na face da porta, com o corpo 20° para fora dela (para o corpo
    // não encostar na porta), apontando para dentro da porta (-Z); o fio vai na frente do movimento.
    const faca = estilete(); faca.name = 'Estilete';
    raiz.add(faca);
    const INCL = 0.35;
    const POSE_TOPO = girar([0, Math.sin(INCL), -Math.cos(INCL)], [-1, 0, 0]);      // em cima do topo, andando para -X
    const POSE_BASE = girar([0, -Math.sin(INCL), -Math.cos(INCL)], [-1, 0, 0]);     // embaixo da base, andando para -X
    const POSE_FORA = girar([Math.sin(INCL), 0, -Math.cos(INCL)], [0, -1, 0]);      // na face de fora, descendo
    const POSE_DENTRO = girar([-Math.sin(INCL), 0, -Math.cos(INCL)], [0, -1, 0]);   // na face de dentro, descendo
    // folga da origem (ponta) até a face: o ponto mais baixo da ferramenta fica 0,3 mm acima dela
    const folga = (pose, normal) => 0.0003 + fundoNaDirecao(faca, quatDe(pose), normal);
    const F_TOPO = folga(POSE_TOPO, [0, 1, 0]), F_BASE = folga(POSE_BASE, [0, -1, 0]);
    const F_FORA = folga(POSE_FORA, [1, 0, 0]), F_DENTRO = folga(POSE_DENTRO, [-1, 0, 0]);
    const ESPERA_FACA = [3.30, 4.25, -2.70];
    r.objeto('faca', faca, { pos: ESPERA_FACA, rot: POSE_TOPO, vis: false });
    r.objeto('rolo', rolo, { pos: ESPERA_ROLO, rot: girar([0, 0, 1], [0, -1, 0]), vis: false });
    for (const [k, v] of Object.entries({ destaque: 0, bisB: 0, bisF: 0, aperta: 0, mA: 0, mB: 0, vA: 0, vB: 0, lixa: 0, limpa: 0, ferramenta: 0, ponto: 0, rola: -2, cura: 0, sobras: 0, lamina: 0, cortado_pontaCima: 0, cortado_pontaBaixo: 0, cortado_ladoFora: 0, cortado_ladoDentro: 0, realceSobra: 0 })) r.inicio(k, v);

    // a bisnaga faz a linha no plano z = zPlano, em x = xPlano, de baixo para cima
    const ACIMA = BANCADA + 0.12, FRENTE = -2.70;
    const bisnagaLinha = (xPlano, zPlano, chave) => {
      r.vai('bis.pos', [NA_BANCADA.pos[0], ACIMA, NA_BANCADA.pos[2]], 0.5).vai('bis.pos', [NA_BANCADA.pos[0], ACIMA, FRENTE], 0.7);
      r.anima('bis.rot', BIS_APLICA, 1.0).vai('bis.pos', [xPlano, yM - MEIA, FRENTE], 0.8).vai('bis.pos', [xPlano, yM - MEIA, zPlano + 0.0035], 0.5);
      r.anima('aperta', 1, 0.4).anima(chave, 1, 2.2, reto).vai('bis.pos', [xPlano, yM + MEIA, zPlano + 0.0035], 2.2, reto).vai('aperta', 0, 0.3);
      r.vai('bis.pos', [xPlano, yM + MEIA, FRENTE], 0.5).vai('bis.pos', [NA_BANCADA.pos[0], ACIMA, FRENTE], 0.6).anima('bis.rot', NA_BANCADA.rot, 1.0);
      r.vai('bis.pos', [NA_BANCADA.pos[0], ACIMA, NA_BANCADA.pos[2]], 0.7).vai('bis.pos', NA_BANCADA.pos, 0.4);
    };
    // o pincel espalha no plano z = zPlano, em x = xPlano: do meio para cima e do meio para baixo;
    // a câmera (tomadas `quadro`, `quadro`Cima e `quadro`Baixo) acompanha cada passada
    const pincelada = (xPlano, zPlano, ca, cb, quadro) => {
      r.mostra('pincel').vai('pincel.pos', [xPlano, yM, zPlano + 0.06], 1.0).vai('pincel.pos', [xPlano, yM, zPlano + ENCOSTA], 0.3);
      r.tomada(quadro + 'Cima', 1.8, true).anima(ca, 1, 1.8, reto).vai('pincel.pos', [xPlano, yE, zPlano + ENCOSTA], 1.8, reto);
      r.tomada(quadro, 1.0);
      r.vai('pincel.pos', [xPlano, yE + 0.01, zPlano + 0.05], 0.35).anima('pincel.rot', DESCE, 0.6).vai('pincel.pos', [xPlano, yM, zPlano + 0.05], 0.45).vai('pincel.pos', [xPlano, yM, zPlano + ENCOSTA], 0.3);
      r.tomada(quadro + 'Baixo', 1.8, true).anima(cb, 1, 1.8, reto).vai('pincel.pos', [xPlano, yS, zPlano + ENCOSTA], 1.8, reto);
      r.tomada(quadro, 1.2);
      r.vai('pincel.pos', [xPlano, yS - 0.01, zPlano + 0.06], 0.4).anima('pincel.rot', SOBE, 0.6).vai('pincel.pos', ESPERA_PINCEL, 0.9).mostra('pincel', false);
    };

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('A fita de borda fecha a borda do MDF da porta e protege a madeira da umidade do banheiro.').espera(4.4);
    r.tomada('aberta', 2.0).vai('porta.rot', [0, Math.PI / 2, 0], 1.8).anima('destaque', 1, 0.8);
    r.legenda('A Cola de Contato Extraforte resiste à umidade e é perfeita para colagens curvas ou maleáveis, como a fita de borda.').destaca(/umidade/, /curvas/).espera(5.2);
    r.legenda('É sem toluol e fica sem cheiro depois de 10 minutos.').destaca(/toluol/, /cheiro/).espera(3.8);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    // a fita sai da borda, vai para o lado e gira: o verso fica de frente para quem olha
    r.tomada('fita', 1.6).vai('fita.pos', FITA_FORA, 0.6).anima('sobras', 1, 0.8).anima('fita.rot', [0, Math.PI, 0], 1.0).vai('fita.pos', FITA_LADO, 1.0);
    r.tomada('sobra', 1.0).legenda('A fita nova vem com sobra: um pouco mais comprida e mais larga que a borda.').anima('realceSobra', 1, 0.6).espera(3.2).anima('realceSobra', 0, 0.6).tomada('fita', 1.0);
    r.legenda('Lixe o verso da fita de borda e limpe a poeira.');
    r.vai('ferramenta', 1, 0.01).anima('lixa', 1, 2.6, reto).espera(2.6).vai('ferramenta', 2, 0.01).anima('limpa', 1, 1.8, reto).espera(1.8).vai('ferramenta', 0, 0.01);
    r.tomada('borda', 1.4).legenda('Aplique a Extraforte nas duas partes. Faça uma linha no meio da borda do MDF.');
    bisnagaLinha(BXM, ZB, 'bisB');
    r.legenda('Com o pincel, espalhe uma demão fina, do meio para as pontas.');
    pincelada(BXM, ZB, 'mA', 'mB', 'borda');
    r.tomada('fita', 1.4).legenda('Faça o mesmo no verso da fita: uma linha no meio e o pincel do meio para as pontas.');
    bisnagaLinha(FXM, FZ, 'bisF');
    pincelada(FXM, FZ, 'vA', 'vB', 'fita');
    r.tomada('aberta', 1.4).legenda('Aguarde 10 minutos para secar: o filme perde o brilho de molhado. É o ponto de colagem.');
    r.cura(0).vai('ponto', 2, 5);
    r.tomada('borda', 1.4).legenda('Junte as partes na posição exata: as duas faces se unem na hora.');
    r.cura(1).vai('fita.pos', FITA_FORA, 1.0).anima('fita.rot', [0, 0, 0], 1.0).espera(0.2).vai('fita.pos', FITA, 0.8);
    r.legenda('Esfregue com uma ferramenta do centro para as pontas, para tirar o ar de dentro.');
    const naFitaColada = (y) => [BXM, y, ZB + 0.0011];
    r.mostra('rolo').vai('rolo.pos', [BXM, yM, ZB + 0.06], 1.1).vai('rolo.pos', naFitaColada(yM), 0.3).vai('rola', 0, 0.01);
    r.tomada('bordaCima', 1.4, true).vai('rola', 1, 1.4, reto).tomada('borda', 1.1, true).vai('rola', 0, 1.1, reto);
    r.tomada('bordaBaixo', 1.4, true).vai('rola', -1, 1.4, reto).tomada('borda', 1.1, true).vai('rola', 0, 1.1, reto).vai('rola', -2, 0.01);
    r.vai('rolo.pos', [BXM, yM, ZB + 0.06], 0.3).vai('rolo.pos', ESPERA_ROLO, 0.9).mostra('rolo', false);

    // ---- corte das sobras com o estilete, logo depois de esfregar (antes das 24 horas de secagem)
    r.tomada('aberta', 1.4).legenda('Logo em seguida, corte a sobra da fita com um estilete, rente à porta: primeiro as pontas, depois os lados.');
    // a sobra cai: afasta da porta (o estilete já saiu de perto), cai acelerando até o tapete e deita
    const cai = (nome, afasta) => {
      const s = soltas[nome], p0 = s.pos, fora = [p0[0] + afasta[0], p0[1] + afasta[1], p0[2] + afasta[2]];
      r.vai('cortado_' + nome, 1, 0.01).mostra('solta_' + nome).vai('solta_' + nome + '.pos', fora, 0.25);
      r.anima('solta_' + nome + '.rot', /ponta/.test(nome) ? DEITADA_PONTA : DEITADA_LADO, 0.42).vai('solta_' + nome + '.pos', NO_TAPETE[nome], 0.6, (k) => k * k);
    };
    // Caminho do estilete (posição da ponta da lâmina). Nas viagens a ponta fica em z = Z_VIAGEM, 8 cm
    // na frente da borda: o corpo aponta para -Z (para dentro da porta) e nunca vai para o lado das
    // câmeras. As trocas de pose são feitas ao lado da porta (x = LADO_FORA ou LADO_DENTRO) ou embaixo
    // dela (y = EMBAIXO), onde o corpo, ao girar, não alcança a porta nem a fita.
    const Z_VIAGEM = Z_FITA + 0.08, LADO_FORA = X_FORA + 0.03, LADO_DENTRO = X_DENTRO - 0.04, EMBAIXO = Y_BASE - 0.06;
    const xPonta0 = X_FORA + 0.009, xPonta1 = X_DENTRO - 0.009;          // começo e fim do corte das pontas
    const yTopo = Y_TOPO + F_TOPO, yBase = Y_BASE - F_BASE, xFora = X_FORA + F_FORA, xDentro = X_DENTRO - F_DENTRO;
    // 1) ponta de cima: a lâmina deitada no topo da porta passa de +X para -X pela sobra
    r.mostra('faca').vai('faca.pos', [xPonta0, yTopo + 0.03, Z_VIAGEM], 1.2).vai('lamina', 1, 0.5);
    r.tomada('cortaCima', 1.2, true).vai('faca.pos', [xPonta0, yTopo, Z_VIAGEM], 0.4).vai('faca.pos', [xPonta0, yTopo, Z_PONTA], 0.5);
    r.vai('faca.pos', [xPonta1, yTopo, Z_PONTA], 0.9, reto).vai('faca.pos', [xPonta1, yTopo + 0.03, Z_PONTA], 0.3).vai('faca.pos', [xPonta1, yTopo + 0.03, Z_VIAGEM], 0.4);
    cai('pontaCima', [0, 0, 0.008]);
    // 2) ponta de baixo: desce pelo lado de fora da porta, gira embaixo dela e passa pela sobra de baixo
    // desce pelo lado de fora ainda com a câmera de cima (a de baixo fica no caminho) e só então troca
    r.vai('faca.pos', [xPonta0, yTopo + 0.03, Z_VIAGEM], 0.4).vai('faca.pos', [xPonta0, EMBAIXO, Z_VIAGEM], 1.2).tomada('cortaBaixo', 1.4, true);
    r.vai('faca.rot', POSE_BASE, 0.6).vai('faca.pos', [xPonta0, yBase, Z_VIAGEM], 0.3).vai('faca.pos', [xPonta0, yBase, Z_PONTA], 0.5);
    r.vai('faca.pos', [xPonta1, yBase, Z_PONTA], 0.9, reto).vai('faca.pos', [xPonta1, EMBAIXO, Z_PONTA], 0.3).vai('faca.pos', [xPonta1, EMBAIXO, Z_VIAGEM], 0.4);
    r.vai('faca.pos', [LADO_FORA, EMBAIXO, Z_VIAGEM], 0.4);
    cai('pontaBaixo', [0, 0, 0.008]);
    // 3) lado de fora: gira ao lado da porta, sobe e desce com a lâmina deitada na face de fora (a
    // câmera de fora entra antes, para o estilete não subir na frente da câmera de baixo)
    r.tomada('foraBaixo', 0.8).vai('faca.rot', POSE_FORA, 0.6).tomada('foraCima', 1.0, true).vai('faca.pos', [LADO_FORA, Y_TOPO + 0.015, Z_VIAGEM], 1.0);
    r.vai('faca.pos', [xFora, Y_TOPO + 0.015, Z_VIAGEM], 0.3).vai('faca.pos', [xFora, Y_TOPO + 0.015, Z_PONTA], 0.5);
    r.tomada('foraBaixo', 2.6, true).vai('faca.pos', [xFora, Y_BASE - 0.022, Z_PONTA], 2.6, reto);
    r.vai('faca.pos', [LADO_FORA, Y_BASE - 0.022, Z_PONTA], 0.3).vai('faca.pos', [LADO_FORA, EMBAIXO, Z_VIAGEM], 0.4).vai('faca.pos', [LADO_DENTRO, EMBAIXO, Z_VIAGEM], 0.7);
    cai('ladoFora', [0.008, 0, 0]);
    // 4) lado de dentro: gira embaixo da porta, sobe pelo lado de dentro e desce na face de dentro
    r.tomada('dentroBaixo', 0.8).vai('faca.rot', POSE_DENTRO, 0.6).tomada('dentroCima', 1.0, true).vai('faca.pos', [LADO_DENTRO, Y_TOPO + 0.015, Z_VIAGEM], 1.0);
    r.vai('faca.pos', [xDentro, Y_TOPO + 0.015, Z_VIAGEM], 0.3).vai('faca.pos', [xDentro, Y_TOPO + 0.015, Z_PONTA], 0.5);
    r.tomada('dentroBaixo', 2.6, true).vai('faca.pos', [xDentro, Y_BASE - 0.022, Z_PONTA], 2.6, reto);
    r.vai('faca.pos', [LADO_DENTRO, Y_BASE - 0.022, Z_PONTA], 0.3).vai('faca.pos', [LADO_DENTRO, Y_BASE - 0.022, Z_VIAGEM], 0.4);
    r.vai('lamina', 0, 0.4).vai('faca.pos', [LADO_DENTRO, 4.15, Z_VIAGEM], 1.0);
    cai('ladoDentro', [-0.008, 0, 0]);
    r.vai('faca.pos', ESPERA_FACA, 0.8).mostra('faca', false);
    r.tomada('tapete', 1.4).legenda('As sobras saem inteiras, sem rasgar a fita.').espera(3.0);
    // de perto na borda (o tapete fica fora do quadro): as sobras são recolhidas do tapete
    r.tomada('borda', 1.4).legenda('A fita fica rente às faces da porta.').espera(1.6);
    for (const nome of Object.keys(soltas)) r.mostra('solta_' + nome, false);
    r.espera(0.4);

    // ---- secagem: 24 horas depois do corte, antes do acabamento
    r.tomada('aberta', 1.4).cura(2).legenda('Aguarde 24 horas antes de dar acabamento.').espera(3.4);

    r.etapa('resultado').tomada('geral', 1.6).vai('porta.rot', [0, 0, 0], 1.6);
    r.legenda('Fita de borda colada e refilada: depois das 24 horas, a peça já pode receber acabamento e esforço.').espera(4.6);
    r.legenda('Resistente à umidade, perfeita para colagens curvas e sem toluol.').destaca().espera(4.2);

    // ---- a cada quadro
    const dW = new THREE.Vector3(), qi = new THREE.Quaternion(), eixo = new THREE.Vector3(), lado = new THREE.Vector3();
    // cerdas: as pontas ficam para trás do movimento (dobra no referencial do pincel) e abrem com a pressão
    const curvar = (mov, pressao) => {
      dW.copy(mov).multiplyScalar(-0.004);
      qi.copy(trincha.quaternion).invert(); dW.applyQuaternion(qi);
      // as três componentes no espaço do pincel: o deslocamento fica paralelo à borda (sem entrar nela)
      trincha.userData.dobrar(dW.x, dW.z, dW.y * pressao + pressao * 0.0011);
      trincha.userData.abrir(pressao * 0.16);
    };
    const subindo = new THREE.Vector3(0, 1, 0), descendo = new THREE.Vector3(0, -1, 0), parado = new THREE.Vector3();
    r.liga((v, t) => {
      destaque.material.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // sobras presas: crescem a partir da fita quando a fita nova aparece e somem quando são cortadas
      // (no lugar delas aparece a cópia solta, que cai)
      const k = v('sobras');
      for (const [nome, g] of Object.entries(presas)) {
        g.visible = k > 0.01 && v('cortado_' + nome) < 0.5;
        g.scale.set(1, 1, 1); g.scale[g.userData.eixo] = Math.max(0.001, k);
      }
      faca.userData.lamina(v('lamina'));
      matFita.emissiveIntensity = 1.4 * v('realceSobra') * (0.75 + 0.25 * Math.sin(t * 3.2));
      tubo.scale.set(1 + 0.04 * v('aperta'), 1, 1 - 0.12 * v('aperta'));
      // linha da bisnaga (de baixo para cima) e o pincel recolhendo cada metade e deixando o filme
      const linhas = (cima, baixo, filme, bs, a, b) => {
        cima.userData.mostrar(limita(a * (yE - yM) / MEIA), Math.max(0, bs * 2 - 1));
        baixo.userData.mostrar(0, Math.min(limita(bs * 2), 1 - limita(b * (yM - yS) / MEIA)));
        filme.userData.mostrar(sM * (1 - b), sM + (1 - sM) * a);
      };
      const a = v('mA'), b = v('mB'), va = v('vA'), vb = v('vB');
      linhas(bordaCima, bordaBaixo, filmeMdf, v('bisB'), a, b);
      linhas(fitaCima, fitaBaixo, filmeFita, v('bisF'), va, vb);
      const pinta = [a, b, va, vb].some((k) => k > 0 && k < 1);
      const sobe = (a > 0 && a < 1) || (va > 0 && va < 1);
      curvar(pinta ? (sobe ? subindo : descendo) : parado, pinta ? 1 : 0);
      trincha.userData.molhar(Math.min(1, (a + b + va + vb) * 3), '#cfa95e');
      filmeMdfMat.estado(v('ponto')); filmeFitaMat.estado(v('ponto'));
      cola.estado(v('ponto'));
      // lixa e pano no verso da fita (ao lado da borda, virado para +Z): vão e voltam três vezes
      const f = v('ferramenta');
      taco.visible = f === 1; trapo.visible = f === 2;
      if (f === 1 || f === 2) {
        const k = f === 1 ? v('lixa') : v('limpa'), vaivem = 0.5 - 0.5 * Math.cos(k * Math.PI * 6);
        const obj = f === 1 ? taco : trapo;
        obj.position.set(FXM, mistura(yS + 0.03, yE - 0.03, vaivem), FZ + 0.0004);
        orientar(obj, eixo.set(0, 0, 1), lado.set(0, Math.sin(k * Math.PI * 6) >= 0 ? 1 : -1, 0));
      }
      // rolete na fita colada: do meio (0) até a ponta de cima (1) e até a de baixo (-1); -2 = guardado
      const rr = v('rola');
      if (rr > -1.5) {
        const y = rr >= 0 ? mistura(yM, yE - 0.006, rr) : mistura(yM, yS + 0.006, -rr);
        rolo.position.set(...naFitaColada(y)); rolo.userData.rolo.rotation.x = y * 80;
      }
    });
  },
};
