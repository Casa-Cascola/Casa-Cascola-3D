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
import { embalagem, pincel, rolete, lixa, pano, girar, orientar } from '../pecas.js';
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
    fitaBaixo: { camera: [3.62, 3.73, -2.52], alvo: [3.585, 3.67, -2.84] },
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
    const trincha = pincel(0.014), rolo = rolete(0.014, 0.012), taco = lixa(0.016, 0.05), trapo = pano('#f2efe4', 0.02);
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
    r.objeto('pincel', trincha, { pos: ESPERA_PINCEL, rot: SOBE, vis: false });
    const ESPERA_ROLO = [3.45, 4.35, -2.6];
    r.objeto('rolo', rolo, { pos: ESPERA_ROLO, rot: girar([0, 0, 1], [0, -1, 0]), vis: false });
    for (const [k, v] of Object.entries({ destaque: 0, bisB: 0, bisF: 0, aperta: 0, mA: 0, mB: 0, vA: 0, vB: 0, lixa: 0, limpa: 0, ferramenta: 0, ponto: 0, rola: -2, cura: 0 })) r.inicio(k, v);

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
      r.mostra('pincel').vai('pincel.pos', [xPlano, yM, zPlano + 0.06], 1.0).vai('pincel.pos', [xPlano, yM, zPlano + 0.0007], 0.3);
      r.tomada(quadro + 'Cima', 1.8, true).anima(ca, 1, 1.8, reto).vai('pincel.pos', [xPlano, yE, zPlano + 0.0007], 1.8, reto);
      r.tomada(quadro, 1.0);
      r.vai('pincel.pos', [xPlano, yE + 0.01, zPlano + 0.05], 0.35).anima('pincel.rot', DESCE, 0.6).vai('pincel.pos', [xPlano, yM, zPlano + 0.05], 0.45).vai('pincel.pos', [xPlano, yM, zPlano + 0.0007], 0.3);
      r.tomada(quadro + 'Baixo', 1.8, true).anima(cb, 1, 1.8, reto).vai('pincel.pos', [xPlano, yS, zPlano + 0.0007], 1.8, reto);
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
    r.tomada('fita', 1.6).vai('fita.pos', FITA_FORA, 0.6).anima('fita.rot', [0, Math.PI, 0], 1.0).vai('fita.pos', FITA_LADO, 1.0);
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

    r.etapa('resultado').cura(2).tomada('geral', 1.6).vai('porta.rot', [0, 0, 0], 1.6);
    r.legenda('Fita de borda colada. Aguarde 24 horas antes de dar acabamento ou fazer esforço na peça.').espera(4.6);
    r.legenda('Resistente à umidade, perfeita para colagens curvas e sem toluol.').destaca().espera(4.2);

    // ---- a cada quadro
    const dW = new THREE.Vector3(), qi = new THREE.Quaternion(), eixo = new THREE.Vector3(), lado = new THREE.Vector3();
    // cerdas: as pontas ficam para trás do movimento (dobra no referencial do pincel) e abrem com a pressão
    const curvar = (mov, pressao) => {
      dW.copy(mov).multiplyScalar(-0.004);
      qi.copy(trincha.quaternion).invert(); dW.applyQuaternion(qi);
      trincha.userData.dobrar(dW.x, dW.z, pressao * 0.002);
      trincha.userData.abrir(pressao * 0.16);
    };
    const subindo = new THREE.Vector3(0, 1, 0), descendo = new THREE.Vector3(0, -1, 0), parado = new THREE.Vector3();
    r.liga((v, t) => {
      destaque.material.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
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
