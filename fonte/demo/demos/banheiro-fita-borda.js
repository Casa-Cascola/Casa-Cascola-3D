// Cola de Contato Extraforte: colagem da fita de borda na lateral de MDF do gabinete do banheiro.
// Roteiro baseado na ficha "Cascola Extra Sem Toluol" (fonte/fichas.js e FichaTecnica/):
//   - item 8 (fita de borda): lixar a fita e limpar a poeira; uma demão com pincel; aguardar
//     10 minutos; juntar e esfregar com uma ferramenta para tirar o ar; 24 horas para acabamento;
//   - item 7 (modo de aplicação): aplicar nas duas partes e unir do centro para as bordas.
// Etapas: "Por que usar" (a borda de MDF aberta, os diferenciais), "Aplicação" e "Resultado".
//
// Sistema de coordenadas: o da casa (metros, Y para cima). A borda da lateral esquerda do gabinete
// é o plano z = ZB, voltado para +z; a fita ocupa x de X0 a X1 e y de Y0 a Y1.
import * as THREE from 'three';
import { Caminho, criarCordao, perfilFita, perfilRedondo } from '../cordao.js';
import { embalagem, pincel, rolete, lixa, pano, girar, orientar } from '../pecas.js';
import { reto, degrau, mistura, limita } from '../motor.js';
import { relevo } from '../materia.js';

// medidas da Banheiro_Gabinete_FitaBorda_Frente no banheiro.glb
const X0 = 2.5, X1 = 2.518, Y0 = 3.5, Y1 = 3.98, ZB = -3.35;
// PRESO: trecho de baixo da fita que fica encostado na borda; ESP: espessura da fita;
// K: número de trechos da malha da fita (ela dobra trecho a trecho)
const PRESO = 0.17, LT = Y1 - Y0 - PRESO, ESP = 0.0012, K = 60;
const DS = (Y1 - Y0) / K, XM = (X0 + X1) / 2;

export default {
  id: 'banheiro-fita-borda', produto: 'contato-extraforte', comodo: 'banheiro',
  titulo: 'Fita de borda do gabinete',
  // Os alvos ficam no ar, na frente da borda (z > -3,33): a barreira da câmera usa a linha entre o
  // alvo e a câmera, e um alvo dentro do gabinete puxaria a câmera para cima dele. As câmeras ficam
  // dentro do vão livre do banheiro (x ≥ 2,25: a parede está em x = 2,15 e a folga é de 10 cm).
  tomadas: {
    geral: { camera: [2.30, 4.08, -2.50], alvo: [2.50, 3.78, -3.28] },
    lado: { camera: [2.28, 3.95, -2.80], alvo: [2.49, 3.80, -3.30] },
    cola: { camera: [2.30, 3.90, -2.98], alvo: [2.51, 3.84, -3.32] },
    sobe: { camera: [2.30, 3.96, -2.98], alvo: [2.51, 3.90, -3.32] },
    desce: { camera: [2.30, 3.82, -2.98], alvo: [2.51, 3.76, -3.32] },
    verso: { camera: [2.28, 3.92, -2.90], alvo: [2.51, 3.74, -3.16] },
    frente: { camera: [2.30, 3.92, -2.66], alvo: [2.51, 3.78, -3.30] },
  },
  luz: { pos: [2.45, 4.9, -2.7], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    ctx.esconde('Banheiro_ToalhaRosto');               // a toalha de rosto fica na frente da borda
    // a fita do .blend sai de cena; no lugar entra uma fita que dobra, com o mesmo material
    const original = ctx.pega('Banheiro_Gabinete_FitaBorda_Frente');
    const matFita = original.material;
    original.visible = false;

    // MDF cru na borda (aparece quando a fita abre). O UV é corrigido pela proporção da face para o
    // grão não esticar.
    const gMdf = new THREE.BoxGeometry(X1 - X0, Y1 - Y0, 0.0006), uvM = gMdf.attributes.uv;
    for (let i = 0; i < uvM.count; i++) uvM.setY(i, uvM.getY(i) * (Y1 - Y0) / (X1 - X0));
    const mdf = new THREE.Mesh(gMdf, new THREE.MeshStandardMaterial({ color: '#8f6d47', roughness: 0.95, normalMap: relevo('grao'), normalScale: new THREE.Vector2(0.45, 0.45) }));
    mdf.position.set(XM, (Y0 + Y1) / 2, ZB + 0.0002);
    mdf.name = 'MdfCru';
    raiz.add(mdf);
    // destaque laranja na borda que recebe a cola (só na etapa "Por que usar")
    // (o topo fica 1 mm abaixo de Y1: acima da borda começa o mármore da bancada)
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(X1 - X0 + 0.006, LT + 0.002),
      new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    destaque.position.set(XM, Y1 - 0.001 - (LT + 0.002) / 2, ZB + 0.0012);
    destaque.name = 'Destaque';
    destaque.renderOrder = 3;
    raiz.add(destaque);

    // ---- fita que dobra: tira de K trechos, cada um com 4 vértices (frente e verso, nos dois lados).
    // `abre` (0 a 1) solta a parte de cima; `largo` (0 a 1) abre até ela ficar quase deitada, com o
    // verso para cima. O ângulo de cada trecho é a soma de duas curvas suaves (degrau): uma logo
    // acima do trecho preso e outra perto da ponta.
    const pos = new Float32Array((K + 1) * 4 * 3), idx = [];
    for (let k = 0; k < K; k++) for (let j = 0; j < 4; j++) { const a = k * 4 + j, b = k * 4 + (j + 1) % 4, c = a + 4, d = b + 4; idx.push(a, b, c, b, d, c); }
    const gFita = new THREE.BufferGeometry();
    gFita.setAttribute('position', new THREE.BufferAttribute(pos, 3)); gFita.setIndex(idx);
    const fita = new THREE.Mesh(gFita, matFita); fita.name = 'FitaDobra'; fita.castShadow = fita.receiveShadow = true; fita.frustumCulled = false;
    // filme de cola no verso da fita (dois vértices por trecho, acompanha a dobra)
    const posF = new Float32Array((K + 1) * 2 * 3), idxF = [];
    for (let k = 0; k < K; k++) { const a = k * 2; idxF.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const gFilme = new THREE.BufferGeometry();
    gFilme.setAttribute('position', new THREE.BufferAttribute(posF, 3)); gFilme.setIndex(idxF);
    const filmeFitaMat = ctx.materia('contato-extraforte', { sobre: '#b8916a' });
    const filmeFita = new THREE.Mesh(gFilme, filmeFitaMat.mat); filmeFita.name = 'FilmeFita'; filmeFita.frustumCulled = false; filmeFita.receiveShadow = true;
    raiz.add(fita, filmeFita);
    const linha = [];                                    // ponto do verso em cada trecho: { y, z, ang }
    function dobrar(abre, largo) {
      let y = Y0, z = ZB + 0.0006;
      const A1 = 0.55 + 0.85 * largo, A2 = 0.5 * (1 - largo);
      for (let k = 0; k <= K; k++) {
        const s = k * DS - PRESO;                        // distância ao longo da fita, a partir de onde ela solta
        const ang = s <= 0 ? 0 : abre * (A1 * degrau(0, 0.13, s) + A2 * degrau(LT - 0.1, LT, s));
        const cs = Math.cos(ang), sn = Math.sin(ang);
        linha[k] = { y, z, ang };
        // seção: frente esquerda, frente direita, verso direita, verso esquerda
        const cantos = [[X0, ESP], [X1, ESP], [X1, 0], [X0, 0]];
        cantos.forEach(([x, e], j) => pos.set([x, y - sn * e, z + cs * e], (k * 4 + j) * 3));
        posF.set([X0 + 0.001, y + sn * 0.0002, z - cs * 0.0002], k * 6); posF.set([X1 - 0.001, y + sn * 0.0002, z - cs * 0.0002], k * 6 + 3);
        y += cs * DS; z += sn * DS;
      }
      gFita.attributes.position.needsUpdate = true; gFita.computeVertexNormals();
      gFilme.attributes.position.needsUpdate = true; gFilme.computeVertexNormals();
    }
    // trecho do verso que recebe cola (a parte reta da fita aberta) e o meio dele, em índices de trecho
    const kS = Math.round((PRESO + 0.14) / DS), kE = K - 1, kM = Math.round((kS + kE) / 2);
    // posição e ângulo do verso no trecho k (k quebrado: interpolação entre dois trechos)
    const noVerso = (k) => {
      const i = Math.min(K - 1, Math.max(0, Math.floor(k))), t = k - i, a = linha[i], b = linha[i + 1];
      return { y: mistura(a.y, b.y, t), z: mistura(a.z, b.z, t), ang: mistura(a.ang, b.ang, t) };
    };

    // ---- cola na borda do MDF: uma linha no meio, espalhada do meio para as pontas
    // A fita aberta dobra logo acima do trecho preso e fica quase deitada a partir de y ≈ 3,76
    // (Y0 + PRESO + 0,09): a cola no MDF começa acima disso, onde o pincel alcança sem tocar a fita.
    const yS = Y0 + PRESO + 0.105, yE = Y1 - 0.003, yM = (yS + yE) / 2, MEIA = 0.055;
    const cola = ctx.materia('contato-extraforte');      // a cola como sai da bisnaga
    const caminhoLinha = (a, b) => new Caminho([[XM, a, ZB + 0.0006], [XM, b, ZB + 0.0006]], { normal: [0, 0, 1] });
    const linhaCima = criarCordao(caminhoLinha(yM, yM + MEIA), perfilRedondo(0.0055, 0.003), cola.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.12, ondula: 0.05, semente: 4 });
    const linhaBaixo = criarCordao(caminhoLinha(yM - MEIA, yM), perfilRedondo(0.0055, 0.003), cola.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.12, ondula: 0.05, semente: 5 });
    const filmeMdfMat = ctx.materia('contato-extraforte', { sobre: '#8f6d47' });
    const filmeMdf = criarCordao(caminhoLinha(yS, yE), perfilFita(X1 - X0 - 0.002, 0.00025), filmeMdfMat.mat, { passo: 0.003, ladrilho: 0.04 });
    raiz.add(linhaCima, linhaBaixo, filmeMdf);
    const sM = (yM - yS) / (yE - yS);                    // o meio, no caminho do filme

    // ---- produto e ferramentas
    const bis = new THREE.Group(), tubo = embalagem('contato-extraforte', 0.105, { achatar: true });
    tubo.rotation.z = Math.PI; tubo.position.y = 0.105; bis.add(tubo);   // bico na origem, corpo para +Y
    // pincel de 14 mm: com as cerdas abertas pela pressão ele cobre a borda de 18 mm sem passar
    // para a porta do gabinete, que fica encostada nela (x > 2,518)
    const trincha = pincel(0.014), rolo = rolete(0.014, 0.012), taco = lixa(0.016, 0.05), trapo = pano('#f2efe4', 0.02);
    bis.name = 'Bisnaga'; trincha.name = 'Pincel'; rolo.name = 'Rolete'; taco.name = 'Lixa'; trapo.name = 'Pano';
    raiz.add(bis, trincha, rolo, taco, trapo);
    // a bisnaga espera deitada em cima da bancada, atrás da planta (as folhas ocupam x de 2,65 a
    // 2,74 e z de -3,50 a -3,42, até y = 4,27)
    const BANCADA = 4.08, NA_BANCADA = { pos: [2.62, BANCADA + 0.013, -3.62], rot: girar([0.87, 0, 0.5], [0, 1, 0]) };
    const BIS_APLICA = girar([0.15, 0.45, 1], [1, 0, 0]);          // bico na borda, corpo para a frente e para cima
    r.objeto('bis', bis, NA_BANCADA);
    // pincel: cerdas na superfície, cabo para trás do movimento (ângulo i) e um pouco para a
    // esquerda (-x): do lado direito da borda fica a porta do gabinete
    const giroPincel = (n, m, i = 0.62) => girar([n[0] * Math.cos(i) - m[0] * Math.sin(i) - 0.15, n[1] * Math.cos(i) - m[1] * Math.sin(i), n[2] * Math.cos(i) - m[2] * Math.sin(i)], m);
    const SOBE = giroPincel([0, 0, 1], [0, 1, 0]), DESCE = giroPincel([0, 0, 1], [0, -1, 0]);
    const ESPERA = [2.3, 4.6, -2.95];
    r.objeto('pincel', trincha, { pos: ESPERA, rot: SOBE, vis: false });
    r.objeto('rolo', rolo, { pos: [XM, 4.6, -3.0], rot: girar([0, 0, 1], [0, -1, 0]), vis: false });
    for (const [k, v] of Object.entries({ abre: 1, largo: 1, bisS: 0, aperta: 0, mA: 0, mB: 0, vA: 0, vB: 0, noVerso: 0, lixa: 0, limpa: 0, ponto: 0, rola: -1, rolando: 0, destaque: 0, ferramenta: 0 })) r.inicio(k, v);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('A fita de borda fecha a borda do MDF do gabinete e protege a madeira da umidade do banheiro.').anima('destaque', 1, 1).espera(4.6);
    r.tomada('lado', 2.2);
    r.legenda('A Cola de Contato Extraforte resiste à umidade e é perfeita para colagens curvas ou maleáveis, como a fita de borda.').destaca(/umidade/, /curvas/).espera(5.2);
    r.legenda('É sem toluol e fica sem cheiro depois de 10 minutos.').destaca(/toluol/, /cheiro/).espera(3.8);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    r.tomada('verso', 1.6).legenda('Lixe o verso da fita de borda e limpe a poeira.');
    r.vai('ferramenta', 1, 0.01).anima('lixa', 1, 2.6, reto).espera(2.6).vai('ferramenta', 2, 0.01).anima('limpa', 1, 1.8, reto).espera(1.8).vai('ferramenta', 0, 0.01);
    r.tomada('cola', 1.4).legenda('Aplique a Extraforte nas duas partes. Faça uma linha no meio da borda do MDF.');
    // a bisnaga sobe, anda para -x até x = XM (longe das folhas), vem para a frente da bancada
    // (z > -3,33) e chega à borda pela frente
    const FRENTE = ZB + 0.16, ACIMA = BANCADA + 0.1;
    r.vai('bis.pos', [NA_BANCADA.pos[0], ACIMA, NA_BANCADA.pos[2]], 0.5).vai('bis.pos', [XM, ACIMA, NA_BANCADA.pos[2]], 0.4);
    r.anima('bis.rot', BIS_APLICA, 1.2).vai('bis.pos', [XM, ACIMA, FRENTE], 0.7);
    r.vai('bis.pos', [XM, yM - MEIA, FRENTE], 0.5).vai('bis.pos', [XM, yM - MEIA, ZB + 0.0035], 0.4);
    r.anima('aperta', 1, 0.4).anima('bisS', 1, 2.4, reto).vai('bis.pos', [XM, yM + MEIA, ZB + 0.0035], 2.4, reto).vai('aperta', 0, 0.3);
    r.vai('bis.pos', [XM, yM + MEIA, FRENTE], 0.4).vai('bis.pos', [XM, ACIMA, FRENTE], 0.5).anima('bis.rot', NA_BANCADA.rot, 1.2);
    r.vai('bis.pos', [XM, ACIMA, NA_BANCADA.pos[2]], 0.7).vai('bis.pos', [NA_BANCADA.pos[0], ACIMA, NA_BANCADA.pos[2]], 0.4).vai('bis.pos', NA_BANCADA.pos, 0.4);
    r.legenda('Com o pincel, espalhe uma demão fina, do meio para as pontas.');
    r.mostra('pincel').vai('pincel.pos', [XM, yM, ZB + 0.06], 1.2).vai('pincel.pos', [XM, yM, ZB + 0.0007], 0.3);
    r.tomada('sobe', 1.8, true).anima('mA', 1, 1.8, reto).vai('pincel.pos', [XM, yE - 0.002, ZB + 0.0007], 1.8, reto);
    // volta ao meio afastado da borda (a bancada fica logo acima: o pincel não sobe)
    r.tomada('cola', 1).vai('pincel.pos', [XM, yE - 0.01, ZB + 0.05], 0.35).anima('pincel.rot', DESCE, 0.6).vai('pincel.pos', [XM, yM, ZB + 0.05], 0.45).vai('pincel.pos', [XM, yM, ZB + 0.0007], 0.3);
    r.tomada('desce', 1.8, true).anima('mB', 1, 1.8, reto).vai('pincel.pos', [XM, yS + 0.002, ZB + 0.0007], 1.8, reto);
    // sai de lado (-x, para fora da largura da fita, rente à borda) e só depois se afasta: a fita
    // aberta fica inclinada por cima do pincel
    r.vai('pincel.pos', [X0 - 0.03, yS + 0.002, ZB + 0.012], 0.4).vai('pincel.pos', [X0 - 0.03, yS + 0.06, ZB + 0.08], 0.5);
    r.tomada('verso', 1.4).legenda('Passe uma demão com o pincel no verso da fita, também do meio para as pontas.');
    r.vai('noVerso', 1, 0.01).anima('vA', 1, 1.8, reto).espera(1.8).anima('vB', 1, 1.8, reto).espera(1.8).vai('noVerso', 0, 0.01);
    r.vai('pincel.pos', [XM - 0.12, 4.05, -3.0], 0.8).vai('pincel.pos', ESPERA, 0.6).mostra('pincel', false);
    r.tomada('lado', 1.4).legenda('Aguarde 10 minutos para secar: o filme perde o brilho de molhado. É o ponto de colagem.');
    r.cura(0).vai('ponto', 2, 5);
    r.tomada('frente').legenda('Junte as partes na posição exata: as duas faces se unem na hora.');
    r.cura(1).anima('largo', 0, 1.6).vai('abre', 0, 1.8);
    r.legenda('Esfregue com uma ferramenta do centro para as pontas, para tirar o ar de dentro.');
    r.mostra('rolo').vai('rola', 0, 0.01).vai('rolo.pos', [XM, yM, ZB + 0.06], 1.1).vai('rolando', 1, 0.3);
    r.vai('rola', 1, 1.6, reto).vai('rola', 0, 1.2, reto).vai('rola', -1, 1.8, reto).vai('rola', 0, 1.2, reto).vai('rola', 1, 1.4, reto);
    r.vai('rolando', 0, 0.01).vai('rolo.pos', [XM, 4.6, -3.0], 1.1).mostra('rolo', false);

    r.etapa('resultado').tomada('geral').cura(2);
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
    // coloca uma ferramenta (convenção: face de trabalho na origem, cabo em +Y) no verso da fita, no
    // trecho k, andando no sentido `dir` (+1 para a ponta, -1 para a parte presa)
    const noVersoDaFita = (obj, k, dir, inclina, sobe = 0.0007) => {
      const p = noVerso(k), sn = Math.sin(p.ang), cs = Math.cos(p.ang);
      const n = [0, sn, -cs], m = [0, cs * dir, sn * dir];          // normal do verso e sentido do movimento
      obj.position.set(XM, p.y + sn * sobe, p.z - cs * sobe);
      eixo.set(n[0] * Math.cos(inclina) - m[0] * Math.sin(inclina), n[1] * Math.cos(inclina) - m[1] * Math.sin(inclina), n[2] * Math.cos(inclina) - m[2] * Math.sin(inclina));
      orientar(obj, eixo, lado.set(...m));
      return m;
    };
    const subindo = new THREE.Vector3(0, 1, 0), descendo = new THREE.Vector3(0, -1, 0), parado = new THREE.Vector3();
    r.liga((v, t) => {
      dobrar(v('abre'), v('largo'));
      destaque.material.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // bisnaga: a linha aparece atrás do bico; o tubo amassa um pouco enquanto é apertado
      const bs = v('bisS');
      tubo.scale.set(1 + 0.04 * v('aperta'), 1, 1 - 0.12 * v('aperta'));
      // pincel na borda do MDF: recolhe a linha por onde passa e deixa o filme
      const a = v('mA'), b = v('mB');
      linhaCima.userData.mostrar(limita(a * (yE - yM) / MEIA), Math.max(0, bs * 2 - 1));
      linhaBaixo.userData.mostrar(0, Math.min(Math.min(1, bs * 2), 1 - limita(b * (yM - yS) / MEIA)));
      filmeMdf.userData.mostrar(sM * (1 - b), sM + (1 - sM) * a);
      const naBorda = (a > 0 && a < 1) || (b > 0 && b < 1);
      // filme no verso da fita: do meio para cada ponta (drawRange em trechos de 6 índices)
      const va = v('vA'), vb = v('vB');
      const iA = Math.round(mistura(kM, kE, va)), iB = Math.round(mistura(kM, kS, vb));
      gFilme.setDrawRange(Math.min(iA, iB, kM) * 6, Math.max(0, Math.max(iA, kM) - Math.min(iB, kM)) * 6);
      filmeFita.visible = va > 0 || vb > 0;
      if (v('noVerso') > 0.5) {
        const subA = vb === 0, k = subA ? mistura(kM, kE, va) : mistura(kM, kS, vb);
        // nas duas passadas o cabo fica inclinado para o lado da ponta da fita (inclinação negativa
        // quando anda para a ponta): do outro lado ficam a dobra da fita e a borda do MDF
        const m = noVersoDaFita(trincha, k, subA ? 1 : -1, subA ? -0.5 : 0.6);
        curvar(dW.set(...m), 1);
      } else curvar(naBorda ? (a > 0 && a < 1 ? subindo : descendo) : parado, naBorda ? 1 : 0);
      trincha.userData.molhar(Math.min(1, (a + b) * 3), '#cfa95e');
      filmeMdfMat.estado(v('ponto')); filmeFitaMat.estado(v('ponto'));
      // lixa e pano no verso da fita: vão e voltam três vezes ao longo do trecho que recebe cola
      const f = v('ferramenta');
      taco.visible = f === 1; trapo.visible = f === 2;
      if (f === 1 || f === 2) {
        const k = f === 1 ? v('lixa') : v('limpa'), vaivem = 0.5 - 0.5 * Math.cos(k * Math.PI * 6);
        noVersoDaFita(f === 1 ? taco : trapo, mistura(kS, kE, vaivem), Math.sin(k * Math.PI * 6) >= 0 ? 1 : -1, 0, 0.0004);
      }
      // rolete: do meio (0) até a ponta de cima (1) e até a de baixo (-1)
      if (v('rolando') > 0.5) {
        const t = v('rola'), y = t >= 0 ? mistura(yM, Y1 - 0.012, t) : mistura(yM, Y0 + PRESO + 0.01, -t);
        rolo.position.set(XM, y, ZB + 0.0006 + ESP); rolo.userData.rolo.rotation.x = y * 80;
      }
    });
  },
};
