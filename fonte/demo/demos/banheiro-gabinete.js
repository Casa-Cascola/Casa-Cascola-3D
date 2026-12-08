// Cascola Cascorez Cola Madeira: colagem da frente da gaveta na caixa, com duas cavilhas de madeira.
// Roteiro baseado na ficha técnica da Cola Madeira (fonte/fichas.js e FichaTecnica/), que cita
// "cavilhas e encaixes" entre os materiais: superfícies firmes, limpas e secas; adesivo em uma das
// superfícies, em camada uniforme; juntar as partes em até 5 minutos; manter prensado até a
// secagem completa; 24 horas antes de submeter a peça a esforço.
//
// Peças (banheiro.glb, gabinete suspenso de ferramentas/trocar_gabinete.py): a gaveta 2 (a segunda
// de cima) tem a frente Banheiro_Gaveta_2_Frente e a caixa Banheiro_Gaveta_2_Caixa (contrafrente,
// laterais, traseira, fundo e as cavilhas Banheiro_Gaveta_2_Cavilha_1/2, de 8 x 30 mm). As cavilhas
// entram 15 mm na contrafrente e 15 mm atrás da frente.
//
// Sistema de coordenadas: o da casa (metros, Y para cima, +Z saindo da parede para dentro do
// banheiro). As medidas abaixo são as da gaveta FECHADA; a gaveta sai SAI metros para +Z, e tudo
// que é feito com ela aberta usa aberta(p) = p + (0, 0, SAI).
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo, perfilFita } from '../cordao.js';
import { embalagem, espatula, pano, sargento, seguirCaminho, girar } from '../pecas.js';
import { frascoPVA } from '../frascos.js';
import { reto, limita } from '../motor.js';

// contrafrente (face colada voltada para +Z em z = ZC) e frente da gaveta (gaveta fechada)
const CX0 = 2.6155, CX1 = 2.9905, CY0 = 3.771, CY1 = 3.846, ZC = -3.39, ZCI = -3.405;
const CXM = (CX0 + CX1) / 2, CYM = (CY0 + CY1) / 2;
const FRENTE = [2.7965, 3.8122, -3.381];                // centro da frente
const FURO_Y = 3.8085, FUROS_X = [2.6705, 2.9355];      // centro dos furos das cavilhas
const SAI = 0.26;                                        // quanto a gaveta sai do gabinete
const SEPARA = 0.10, AO_LADO = 0.48;                     // a frente sai 10 cm e vai 48 cm para +X
const APERTO = 0.033;                                    // frente (18 mm) + contrafrente (15 mm)
const aberta = (p) => [p[0], p[1], p[2] + SAI];

export default {
  id: 'banheiro-gabinete', produto: 'cola-madeira', comodo: 'banheiro',
  titulo: 'Frente da gaveta',
  frascos: true,                                         // usa o frasco de Cola Madeira do Blender
  // Câmeras dentro do vão livre do banheiro (x ≥ 2,25, z ≤ -1,85); alvos no ar, na frente das
  // peças (com a gaveta aberta a face da contrafrente fica em z = -3,13).
  tomadas: {
    geral: { camera: [2.42, 4.28, -2.30], alvo: [2.86, 3.80, -3.25] },
    abre: { camera: [2.36, 4.14, -2.42], alvo: [2.95, 3.82, -3.05] },
    contra: { camera: [2.52, 4.02, -2.62], alvo: [2.80, 3.83, -3.09] },
    // furos: pela direita (o frasco fica inclinado para a esquerda e não tampa os furos)
    furos: { camera: [3.02, 3.98, -2.78], alvo: [2.80, 3.82, -3.09] },
    junta: { camera: [2.46, 4.10, -2.66], alvo: [2.84, 3.88, -3.06] },
    prensa: { camera: [2.38, 4.22, -2.52], alvo: [2.84, 3.88, -3.04] },
  },
  luz: { pos: [2.55, 4.75, -2.55], alvo: [2.8, 3.8, -3.1], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    ctx.esconde('Banheiro_ToalhaRosto');                 // pendurada na beira da bancada, na frente das gavetas

    // ---- pivôs: a gaveta inteira (caixa + frente) e, dentro dela, a frente sozinha.
    // A caixa é filha da frente no .glb: primeiro a caixa vai para o pivô da gaveta, depois a
    // frente vai para o pivô dela, que fica dentro do pivô da gaveta.
    const gaveta = ctx.pivo(['Banheiro_Gaveta_2_Caixa'], FRENTE);
    const frente = ctx.pivo(['Banheiro_Gaveta_2_Frente'], FRENTE);
    gaveta.attach(frente);
    r.objeto('gaveta', gaveta, { pos: FRENTE });
    // posição da frente dentro do pivô da gaveta (o pivô não gira: é só a diferença)
    const naGaveta = (p) => [p[0] - FRENTE[0], p[1] - FRENTE[1], p[2] - FRENTE[2]];
    const JUNTA = naGaveta(FRENTE), LONGE = naGaveta([FRENTE[0], FRENTE[1], FRENTE[2] + SEPARA]);
    const AO_LADO_P = naGaveta([FRENTE[0] + AO_LADO, FRENTE[1], FRENTE[2] + SEPARA]);
    r.objeto('frente', frente, { pos: JUNTA, rot: [0, 0, 0] });
    // peças coladas na caixa: ficam dentro do pivô da gaveta (andam com ela)
    const naCaixa = (o, p) => { o.position.set(...naGaveta(p)); gaveta.add(o); return o; };

    // cavilhas: filhas da caixa; começam fora de cena (a gaveta chega sem elas) e entram nos furos
    const cavilhas = [1, 2].map((i) => ctx.pega('Banheiro_Gaveta_2_Cavilha_' + i));
    cavilhas.forEach((c, i) => {
      const base = c.position.toArray();
      // posição local da cavilha em frente ao furo (8 cm para fora) e bem acima dele
      const fora = [base[0], base[1], base[2] + 0.08], alto = [base[0] - 0.04, base[1] + 0.09, base[2] + 0.16];
      c.userData.fases = { base, fora, alto };
      r.objeto('cav' + (i + 1), c, { pos: alto, vis: false });
    });

    // ---- destaque laranja na face da contrafrente e nos furos (etapa "Por que usar")
    const destaque = naCaixa(new THREE.Mesh(new THREE.PlaneGeometry(CX1 - CX0 + 0.004, CY1 - CY0 + 0.004),
      new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })), [CXM, CYM, ZC + 0.0012]);
    destaque.renderOrder = 3; destaque.name = 'Destaque';

    // ---- a cola
    const cola = ctx.materia('cola-madeira');
    // gota de cola na boca de cada furo (aparece quando o frasco aperta) e o anel que a cavilha
    // empurra para fora quando entra
    const gotas = FUROS_X.map((x) => {
      const g = naCaixa(new THREE.Mesh(new THREE.SphereGeometry(0.0039, 16, 10), cola.mat), [x, FURO_Y, ZC + 0.0004]);
      g.scale.set(1, 1, 0.35); g.visible = false; g.name = 'GotaFuro';
      return g;
    });
    const aneis = FUROS_X.map((x) => {
      // raio interno 4,2 mm: a cavilha (raio 4 mm) passa por dentro do anel sem encostar
      const a = naCaixa(new THREE.Mesh(new THREE.TorusGeometry(0.0053, 0.0011, 8, 24), cola.mat), [x, FURO_Y, ZC + 0.0008]);
      a.visible = false; a.name = 'AnelCola';
      return a;
    });
    // linha no meio da face, do frasco, e a camada uniforme espalhada pela espátula do meio para as
    // pontas (as duas metades da linha são recolhidas pela espátula)
    const naFace = (x, sobe = 0.0004) => [x, CYM, ZC + sobe];
    const ladoDaCaixa = (c) => { c.position.sub(new THREE.Vector3(...FRENTE)); gaveta.add(c); return c; };
    const LX0 = CX0 + 0.025, LX1 = CX1 - 0.025;
    const metade = (a, b, semente) => ladoDaCaixa(criarCordao(new Caminho([naFace(a), naFace(b)], { normal: [0, 0, 1] }), perfilRedondo(0.006, 0.0032), cola.mat, { passo: 0.003, pontas: 'cupula', variacao: 0.12, ondula: 0.05, semente }));
    const linhaE = metade(LX0, CXM, 3), linhaD = metade(CXM, LX1, 4);
    const filme = ctx.materia('cola-madeira', { sobre: '#e9e1d2' });
    const camada = ladoDaCaixa(criarCordao(new Caminho([naFace(CX0 + 0.004, 0.0003), naFace(CX1 - 0.004, 0.0003)], { normal: [0, 0, 1] }), perfilFita(CY1 - CY0 - 0.004, 0.0002), filme.mat, { passo: 0.004, ladrilho: 0.04 }));
    const sM = (CXM - CX0 - 0.004) / (CX1 - CX0 - 0.008);   // o meio, na fração do caminho da camada
    // cola que espreme para cima na emenda de cima quando a frente aperta a contrafrente
    const espremida = ladoDaCaixa(criarCordao(new Caminho([[CX0 + 0.004, CY1 + 0.0012, ZC - 0.0012], [CX1 - 0.004, CY1 + 0.0012, ZC - 0.0012]], { normal: [0, 1, 0] }), perfilRedondo(0.0035, 0.0018), cola.mat, { passo: 0.003, pontas: 'cupula', variacao: 0.3, ondula: 0.2, semente: 9 }));

    // ---- ferramentas
    let frasco = frascoPVA('Cola_Madeira_250g');
    if (!frasco) {                                       // sem o .glb: a embalagem simples, de bico para baixo
      frasco = new THREE.Group();
      const e = embalagem('cola-madeira', 0.15); e.rotation.z = Math.PI; e.position.y = 0.15; frasco.add(e);
      frasco.userData.apertar = () => {};
    }
    const pa = espatula(0.064, { corLamina: '#e8e2d2', corCabo: '#0e2b58', comprimento: 0.05 }), trapo = pano('#f2efe4', 0.022);
    const grampos = [sargento(0.07, 0.055), sargento(0.07, 0.055)];
    frasco.name = 'FrascoColaMadeira'; pa.name = 'Espatula'; trapo.name = 'Pano'; grampos.forEach((g, i) => { g.name = 'Sargento' + i; });
    // A espátula fica dentro de um grupo: ela, reta (cabo na normal da face, +Z, e o fio da lâmina na
    // vertical); o grupo só gira em volta do eixo vertical. Assim a troca de sentido é um ângulo só
    // interpolado, e o cabo não dá voltas.
    const paGiro = new THREE.Group();
    paGiro.name = 'EspatulaGiro';
    pa.quaternion.setFromEuler(new THREE.Euler(...girar([0, 0, 1], [1, 0, 0])));
    paGiro.add(pa);
    raiz.add(frasco, paGiro, trapo, ...grampos);

    // pano: limpa a face da contrafrente de uma ponta à outra, encostado nela
    seguirCaminho(r, 'pano', trapo, new Caminho([aberta(naFace(CX0 + 0.03, 0.0005)), aberta(naFace(CX1 - 0.03, 0.0005))], { normal: [0, 0, 1] }), {
      inclina: 0, repouso: { desloca: [-0.08, 0.16, 0.3] }, saida: { desloca: [0.08, 0.16, 0.3] },
    });
    r.inicio('pano.vis', 0);
    // frasco de cabeça para baixo: o corpo sobe, vai para a esquerda e vem para a frente (+Z); o
    // bico (um cone de 15 mm na base) fica a 56° da normal da face e a ponta é o ponto dele mais
    // perto da face. O rótulo (eixo +Z do frasco) fica do lado de quem olha.
    const FRASCO_ROT = girar([-0.35, 0.75, 0.56], [0, 0, 1]);
    const ESPERA_FRASCO = [2.45, 4.12, -2.82];
    r.objeto('frasco', frasco, { pos: ESPERA_FRASCO, rot: FRASCO_ROT, vis: false });
    // espátula: o fio da lâmina na vertical, atravessando a face de 7,5 cm; o cabo na horizontal,
    // para fora da face (+Z) e 31° para trás do movimento (sentido d em x): o grupo gira -0,535·d
    // rad em volta de Y
    const giroPa = (d) => [0, -0.535 * d, 0];
    const ESPERA_PA = [2.48, 4.15, -2.85];
    r.objeto('pa', paGiro, { pos: ESPERA_PA, rot: giroPa(-1), vis: false });
    // sargentos: sapata fixa na face de dentro da contrafrente (z = ZCI com a gaveta aberta), a
    // móvel na frente; a barra passa por cima da emenda. Eixo X do sargento -> +Z da casa.
    const GRAMPO_Y = 3.826, GRAMPO_X = [2.70, 2.91];
    // o sargento desce na vertical: a sapata fixa passa atrás da contrafrente, por dentro da caixa
    const noLugar = (x) => aberta([x, GRAMPO_Y, ZCI]), acima = (x) => aberta([x, GRAMPO_Y + 0.16, ZCI]);
    grampos.forEach((g, i) => r.objeto('grampo' + i, g, { pos: acima(GRAMPO_X[i]), rot: [0, -Math.PI / 2, 0], vis: false }));
    for (const [k, v] of Object.entries({ destaque: 0, gota0: 0, gota1: 0, anel0: 0, anel1: 0, fS: 0, mA: 0, mB: 0, aperta: 0, espreme: 0, aperto: 0.07, cura: 0 })) r.inicio(k, v);

    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('A frente da gaveta é presa na caixa com cavilhas de madeira. A Cola Madeira é indicada para cavilhas e encaixes.').destaca(/cavilhas e encaixes/).espera(5);
    r.tomada('abre', 2.0).vai('gaveta.pos', aberta(FRENTE), 1.6);
    // a frente sai reto (10 cm), vai para o lado da gaveta (48 cm) e só gira lá: girando na frente da
    // caixa, as pontas (22,5 cm do centro) passariam por dentro dela
    r.vai('frente.pos', LONGE, 0.9).vai('frente.pos', AO_LADO_P, 1.4).vai('frente.rot', [0, Math.PI, 0], 1.4).anima('destaque', 1, 0.8);
    r.tomada('contra', 1.6).legenda('Tem pega rápida e menos tempo de prensagem, e é resistente à umidade do banheiro.').destaca(/Pega/, /prensagem/, /umidade/).espera(5);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    r.legenda('As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.');
    chegar('pano'); r.vai('pano.s', 1, 2.2, reto); terminar('pano');
    // cola nos furos: o bico entra na boca de cada furo
    r.tomada('furos', 1.4).legenda('Coloque Cola Madeira nos furos das cavilhas.');
    const bocaDoFuro = (x) => aberta([x, FURO_Y, ZC + 0.0065]), acimaDoFuro = (x) => aberta([x, FURO_Y + 0.05, ZC + 0.05]);
    r.mostra('frasco').vai('frasco.pos', acimaDoFuro(FUROS_X[0]), 1.0).vai('frasco.pos', bocaDoFuro(FUROS_X[0]), 0.5);
    r.anima('aperta', 1, 0.3).vai('gota0', 1, 0.8).vai('aperta', 0, 0.2);
    r.vai('frasco.pos', acimaDoFuro(FUROS_X[0]), 0.4).vai('frasco.pos', acimaDoFuro(FUROS_X[1]), 0.8).vai('frasco.pos', bocaDoFuro(FUROS_X[1]), 0.5);
    r.anima('aperta', 1, 0.3).vai('gota1', 1, 0.8).vai('aperta', 0, 0.2);
    // linha no meio da face, da ponta esquerda para a direita
    r.tomada('contra', 1.2).legenda('Aplique a Cola Madeira em uma das superfícies, em camada uniforme.');
    r.vai('frasco.pos', aberta([LX0, CYM + 0.04, ZC + 0.05]), 0.9).vai('frasco.pos', aberta([LX0, CYM, ZC + 0.0065]), 0.4);
    r.anima('aperta', 1, 0.3).anima('fS', 1, 2.6, reto).vai('frasco.pos', aberta([LX1, CYM, ZC + 0.0065]), 2.6, reto).vai('aperta', 0, 0.2);
    r.vai('frasco.pos', aberta([LX1, CYM + 0.05, ZC + 0.08]), 0.4).vai('frasco.pos', ESPERA_FRASCO, 0.9).mostra('frasco', false);
    // espátula: do meio para a esquerda, depois do meio para a direita
    r.legenda('Espalhe do meio para as pontas, sem deixar falhas.');
    const naFaceAberta = (x, sobe) => aberta(naFace(x, sobe));
    // a espátula já chega virada (a lâmina tem 6,4 cm: girar a 3 cm da face encostaria nela)
    r.mostra('pa').vai('pa.pos', naFaceAberta(CXM + 0.004, 0.03), 0.9).vai('pa.pos', naFaceAberta(CXM + 0.004, 0.0006), 0.3);
    r.anima('mA', 1, 1.6, reto).vai('pa.pos', naFaceAberta(CX0 + 0.006, 0.0006), 1.6, reto);
    // troca de sentido 8 cm afastada da face (a lâmina tem 6,4 cm)
    r.vai('pa.pos', naFaceAberta(CX0 + 0.006, 0.08), 0.35).vai('pa.pos', naFaceAberta(CXM - 0.004, 0.08), 0.5);
    r.vai('pa.rot', giroPa(1), 0.6).vai('pa.pos', naFaceAberta(CXM - 0.004, 0.0006), 0.35);
    r.anima('mB', 1, 1.6, reto).vai('pa.pos', naFaceAberta(CX1 - 0.006, 0.0006), 1.6, reto);
    r.vai('pa.pos', naFaceAberta(CX1 - 0.006, 0.04), 0.3).vai('pa.pos', ESPERA_PA, 0.9).mostra('pa', false);
    // cavilhas: chegam de cima, param na frente do furo e entram até a metade (15 mm)
    r.tomada('furos', 1.2).legenda('Encaixe as cavilhas nos furos da contrafrente.');
    [1, 2].forEach((i, k) => {
      const f = cavilhas[k].userData.fases;
      r.mostra('cav' + i).vai('cav' + i + '.pos', f.fora, 0.9).vai('cav' + i + '.pos', f.base, 0.6).anima('anel' + k, 1, 0.3);
    });
    // a frente volta: gira, vem para a frente da caixa e entra reto nas cavilhas
    r.tomada('junta', 1.6).legenda('Junte as partes logo em seguida: não passe de 5 minutos entre a montagem e a prensagem.');
    // gira de volta ainda ao lado da gaveta, vem para a frente da caixa e entra reto nas cavilhas
    r.vai('frente.rot', [0, 0, 0], 1.4).vai('frente.pos', LONGE, 1.3);
    r.espera(0.2).cura(0).vai('frente.pos', JUNTA, 1.2).anima('espreme', 1, 0.6);
    r.tomada('prensa', 1.4).legenda('Mantenha as peças prensadas até a secagem completa.');
    grampos.forEach((g, i) => r.mostra('grampo' + i).vai('grampo' + i + '.pos', noLugar(GRAMPO_X[i]), 1.1));
    r.vai('aperto', APERTO, 1.0);
    r.cura(1).vai('cura', 1, 3);
    r.legenda('Aguarde 24 horas antes de submeter a peça a esforço.');
    r.cura(2).vai('cura', 2, 2.6);
    r.vai('aperto', 0.07, 0.6);
    grampos.forEach((g, i) => r.vai('grampo' + i + '.pos', acima(GRAMPO_X[i]), 0.8).mostra('grampo' + i, false));

    r.etapa('resultado').tomada('geral', 1.6).vai('gaveta.pos', FRENTE, 1.6);
    r.legenda('Frente firme na caixa da gaveta.').espera(3.4);
    r.legenda('Pega rápida, menos tempo de prensagem e resistente à umidade.').destaca().espera(4.4);

    // ---- a cada quadro
    r.liga((v, t) => {
      destaque.material.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      gotas.forEach((g, i) => { const k = v('gota' + i); g.visible = k > 0.01; g.scale.set(k, k, 0.35 * k); });
      // anel de cola: cresce na espessura (eixo Z, normal da face) conforme a cavilha entra; quando a
      // frente encosta, ele é achatado até a folga entre a frente e a contrafrente (g, em metros) e
      // some quando a folga fica menor que 0,8 mm (a cola fica na emenda)
      const fp = v('frente.pos'), g = Math.abs(fp[0] - JUNTA[0]) < 0.01 ? fp[2] - JUNTA[2] : 1;
      const achata = limita((g - 0.0008) / 0.0011);
      aneis.forEach((a, i) => { const k = v('anel' + i) * achata; a.visible = k > 0.01; a.scale.set(1, 1, k); });
      frasco.userData.apertar(v('aperta'));
      // linha do frasco: da esquerda para a direita; a espátula recolhe cada metade e deixa a camada
      const fS = v('fS'), a = v('mA'), b = v('mB');
      linhaE.userData.mostrar(0, limita(fS * 2));
      linhaD.userData.mostrar(0, limita(fS * 2 - 1));
      if (a > 0) linhaE.userData.mostrar(0, limita(1 - a));
      if (b > 0) linhaD.userData.mostrar(limita(b), 1);
      camada.userData.mostrar(sM * (1 - a), sM + (1 - sM) * b);
      espremida.userData.mostrar(0, v('espreme'));
      for (const g of grampos) g.userData.abrir(v('aperto'));
      cola.estado(v('cura')); filme.estado(v('cura'));
    });
  },
};
