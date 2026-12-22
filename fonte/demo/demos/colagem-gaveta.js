// Colagem da frente de uma gaveta na caixa com Cola Madeira e duas cavilhas: roteiro usado nas gavetas da
// cozinha (cozinha-gaveta.js) e do gabinete do banheiro (banheiro-gabinete.js), que só informam as medidas.
// Baseado na ficha técnica da Cola Madeira (fonte/fichas.js e FichaTecnica/), que cita "cavilhas e encaixes"
// entre os materiais: superfícies firmes, limpas e secas; adesivo em uma das superfícies, em camada
// uniforme; juntar as partes em até 5 minutos; manter prensado até a secagem completa; 24 horas antes de
// submeter a peça a esforço.
//
// Parâmetros (medidas da casa em metros, com a gaveta FECHADA; +Z sai do móvel para dentro do cômodo):
//   nos        nomes no .glb: caixa, frente e o começo do nome das cavilhas (…1 e …2)
//   face       contrafrente: x0, x1, y0, y1; z da face colada e zDentro da face de dentro
//   frente     centro da frente; furos: { y, x: [esquerda, direita] }
//   sai        quanto a gaveta abre; aoLado: quanto a frente anda para +X antes de girar
//   fileiras   fileiras de cola na altura da face; pincel: escala do pincel; pano: tamanho do pano
//   passadasPano, sargentos { y, x }, espera (onde o frasco e o pincel chegam), doComodo (texto), final (tomada)
// Tudo o que é feito com a gaveta aberta usa aberta(q) = q + (0, 0, sai).
//
// Câmera: na colagem ela fica parada num ponto só, na frente da gaveta; as tomadas abre, contra, lado, junta
// e prensa só mudam o alvo (a cena gira a câmera no lugar, como quem mexe a cabeça). Os alvos ficam na frente
// da peça que está entre eles e a câmera: uma peça do cômodo entre a câmera e o alvo fica transparente
// (cena.js, procurarAtrapalhando).
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo, perfilGota } from '../cordao.js';
import { peliculaDeCola, colaNaFrenteDoPincel } from '../camada-cola.js';
import { embalagem, pincelCascola, pano, sargentoCascola, seguirCaminho, girar } from '../pecas.js';
import { pincelar } from '../pinceladas.js';
import { frascoPVA } from '../frascos.js';
import { reto, limita } from '../motor.js';

const SEPARA = 0.10;                                     // a frente sai 10 cm para a frente
const APERTO = 0.033;                                    // frente (18 mm) + contrafrente (15 mm)

export function demoGaveta(p) {
  const { x0: CX0, x1: CX1, y0: CY0, y1: CY1, z: ZC, zDentro: ZCI } = p.face;
  const CXM = (CX0 + CX1) / 2, CYM = (CY0 + CY1) / 2;
  const FRENTE = p.frente, FURO_Y = p.furos.y, FUROS_X = p.furos.x, AO_LADO = p.aoLado;
  const aberta = (q) => [q[0], q[1], q[2] + p.sai];
  return {
    id: p.id, produto: p.produto, comodo: p.comodo, titulo: p.titulo,
    frascos: true,                                       // usa o frasco de Cola Madeira do Blender
    area: 'direita',                                      // a gaveta fica na coluna ao lado do painel
    tomadas: p.tomadas, luz: p.luz,

    montar(ctx) {
      const { r, raiz } = ctx;

      // a gaveta sai do lugar: usa a luz calculada na hora, e não a assada
      ctx.semAssar(p.nos.frente);
      // ---- pivôs: a gaveta inteira (caixa + frente) e, dentro dela, a frente sozinha.
      // A caixa é filha da frente no .glb: primeiro a caixa vai para o pivô da gaveta, depois a
      // frente vai para o pivô dela, que fica dentro do pivô da gaveta.
      const gaveta = ctx.pivo([p.nos.caixa], FRENTE);
      const frente = ctx.pivo([p.nos.frente], FRENTE);
      gaveta.attach(frente);
      r.objeto('gaveta', gaveta, { pos: FRENTE });
      const naGaveta = (q) => [q[0] - FRENTE[0], q[1] - FRENTE[1], q[2] - FRENTE[2]];
      const JUNTA = naGaveta(FRENTE), LONGE = naGaveta([FRENTE[0], FRENTE[1], FRENTE[2] + SEPARA]);
      const AO_LADO_P = naGaveta([FRENTE[0] + AO_LADO, FRENTE[1], FRENTE[2] + SEPARA]);
      r.objeto('frente', frente, { pos: JUNTA, rot: [0, 0, 0] });
      const naCaixa = (o, q) => { o.position.set(...naGaveta(q)); gaveta.add(o); return o; };

      // cavilhas: filhas da caixa; começam fora de cena e entram nos furos
      const cavilhas = [1, 2].map((i) => ctx.pega(p.nos.cavilha + i));
      cavilhas.forEach((c, i) => {
        const base = c.position.toArray();
        const fora = [base[0], base[1], base[2] + 0.08], alto = [base[0] - 0.04, base[1] + 0.09, base[2] + 0.16];
        c.userData.fases = { base, fora, alto };
        r.objeto('cav' + (i + 1), c, { pos: alto, vis: false });
      });

      // ---- destaque laranja na face da contrafrente (etapa "Por que usar")
      const destaque = naCaixa(new THREE.Mesh(new THREE.PlaneGeometry(CX1 - CX0 + 0.004, CY1 - CY0 + 0.004),
        new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false })), [CXM, CYM, ZC + 0.0012]);
      destaque.renderOrder = 3; destaque.name = 'Destaque';

      // ---- a cola
      const cola = ctx.materia(p.produto);
      // gota de cola na boca de cada furo e o anel que a cavilha empurra para fora quando entra
      const gotas = FUROS_X.map((x) => {
        const g = naCaixa(new THREE.Mesh(new THREE.SphereGeometry(0.0039, 16, 10), cola.mat), [x, FURO_Y, ZC + 0.0004]);
        g.scale.set(1, 1, 0.35); g.visible = false; g.name = 'GotaFuro';
        return g;
      });
      const aneis = FUROS_X.map((x) => {
        const a = naCaixa(new THREE.Mesh(new THREE.TorusGeometry(0.0053, 0.0011, 8, 24), cola.mat), [x, FURO_Y, ZC + 0.0008]);
        a.visible = false; a.name = 'AnelCola';
        return a;
      });
      // A face é pintada em fileiras da altura do pincel (p.fileiras). Em cada fileira, um fio do frasco de uma
      // ponta à outra; o pincel recolhe o fio e deixa a película, do meio para as pontas, com o rastro das
      // cerdas (camada-cola.js).
      const NF = p.fileiras, ALT_FAIXA = (CY1 - CY0 - 0.004) / NF;
      const FAIXAS_Y = Array.from({ length: NF }, (_, n) => CYM + ALT_FAIXA * ((NF - 1) / 2 - n));   // de cima para baixo
      const ladoDaCaixa = (c) => { c.position.sub(new THREE.Vector3(...FRENTE)); gaveta.add(c); return c; };
      const naFace = (x, y, sobe = 0.0004) => [x, y, ZC + sobe];
      const LX0 = CX0 + 0.026, LX1 = CX1 - 0.026;
      const metade = (y, a, b, semente) => ladoDaCaixa(criarCordao(new Caminho([naFace(a, y), naFace(b, y)], { normal: [0, 0, 1] }), perfilGota(0.0088, 0.0040), cola.mat, { passo: 0.0015, pontas: 'cupula', variacao: 0.2, ondula: 0.06, treme: 0.0014, semente }));
      const linhas = FAIXAS_Y.map((y, n) => [metade(y, LX0, CXM, 3 + n), metade(y, CXM - 0.005, LX1, 13 + n)]);   // cruzam no meio, sem marca na emenda
      // a película num plano próprio, girado para o y dele correr ao longo do x da gaveta (o sentido das
      // pinceladas) e o x dele, para baixo; a origem fica na face, no meio dela. Duas faixas por fileira:
      // do meio para a esquerda (y negativo) e do meio para a direita
      const camadas = new THREE.Group();
      camadas.name = 'Camada';
      camadas.position.set(CXM, CYM, ZC); camadas.rotation.z = -Math.PI / 2;
      const MEIA_X = (CX1 - CX0) / 2 - 0.0015, MEIA_Y = (CY1 - CY0) / 2 - 0.0015;
      const pelicula = peliculaDeCola(-MEIA_Y, MEIA_Y, -MEIA_X, MEIA_X, FAIXAS_Y.flatMap((y) => {
        const x0 = CYM - y - ALT_FAIXA / 2 - 0.0008, x1 = CYM - y + ALT_FAIXA / 2 + 0.0008;
        return [{ x0, x1, y0: 0, y1: -MEIA_X }, { x0, x1, y0: 0, y1: MEIA_X }];
      }), { cobre: 0.2, produto: p.produto, ao: 'y', z: 0.0003, passadas: NF, fio: 'comprido', semente: 17 });
      camadas.add(pelicula);
      ladoDaCaixa(camadas);
      const TOPO_CAMADA = 0.0005;
      // a cola que o pincel empurra na frente das cerdas
      const empurrada = colaNaFrenteDoPincel(cola.mat, 0.029 * p.pincel);
      raiz.add(empurrada);
      // cola que espreme para cima na emenda de cima quando a frente aperta a contrafrente
      const espremida = ladoDaCaixa(criarCordao(new Caminho([[CX0 + 0.004, CY1 + 0.0012, ZC - 0.0012], [CX1 - 0.004, CY1 + 0.0012, ZC - 0.0012]], { normal: [0, 1, 0] }), perfilRedondo(0.0042, 0.0022), cola.mat, { passo: 0.0015, pontas: 'cupula', variacao: 0.42, ondula: 0.08, semente: 9 }));

      // ---- ferramentas
      let frasco = frascoPVA('Cola_Madeira_250g');
      if (!frasco) {                                       // sem o .glb: a embalagem simples, de bico para baixo
        frasco = new THREE.Group();
        const e = embalagem('cola-madeira', 0.15); e.rotation.z = Math.PI; e.position.y = 0.15; frasco.add(e);
        frasco.userData.apertar = () => {};
      }
      // p.pincel: escala do pincel do Blender (1 = pincel de 1", com cerdas de 3,4 cm; 2 = trincha de 2")
      const trincha = pincelCascola(p.pincel), trapo = pano('#2f6fb3', p.pano), trapo2 = pano('#2f6fb3', 0.02, { quina: true });
      // sargentos do Blender (sargento.blend), com a garganta de 5,5 cm
      const grampos = [sargentoCascola(0.07, 0.055), sargentoCascola(0.07, 0.055)];
      frasco.name = 'FrascoColaMadeira'; trincha.name = 'Pincel'; trapo.name = 'Pano'; trapo2.name = 'PanoUmido'; grampos.forEach((g, i) => { g.name = 'Sargento' + i; });
      raiz.add(frasco, trincha, trapo, trapo2, ...grampos);

      // pano deitado na face da contrafrente, uma passada em cada altura de p.passadasPano (de cima para baixo),
      // sempre virado para o mesmo lado: o pano dobrado fica inteiro dentro da face
      const meioPano = 0.0375 * p.pano / 0.03 + 0.0025, PX = [CX0 + meioPano, CX1 - meioPano];
      const caminhoPano = new Caminho(p.passadasPano.flatMap((y, n) => (n % 2 ? [PX[1], PX[0]] : PX).map((x) => aberta(naFace(x, y, 0.0005)))), { normal: [0, 0, 1] });
      seguirCaminho(r, 'pano', trapo, caminhoPano, {
        fixo: { eixo: [0, 0, 1], lado: [0, 1, 0] }, repouso: { desloca: [-0.10, 0.14, 0.30] }, saida: { desloca: [0.10, 0.14, 0.30] },
      });
      r.inicio('pano.vis', 0);
      // pano úmido, de pé sobre a dobra, no canto entre o alto da contrafrente e o verso da frente: recolhe a
      // cola que espremeu para cima. O caminho vai de uma ponta à outra (menos meio pano de cada lado)
      const BIS_C = [0, Math.SQRT1_2, -Math.SQRT1_2];
      const caminhoUmido = new Caminho([aberta([CX0 + 0.027, CY1 + 0.0062, ZC - 0.0062]), aberta([CX1 - 0.027, CY1 + 0.0062, ZC - 0.0062])], { normal: BIS_C });
      seguirCaminho(r, 'umido', trapo2, caminhoUmido, { fixo: { eixo: BIS_C, lado: [1, 0, 0] }, repouso: { desloca: [-0.10, 0.18, -0.05] }, saida: { desloca: [0.10, 0.18, -0.05] } });   // chega por cima da caixa: a frente é mais alta que ela
      r.inicio('umido.vis', 0);
      // frasco de cabeça para baixo: o corpo sobe, vai para a esquerda e vem para a frente (+Z); o
      // rótulo (eixo +Z do frasco) fica do lado de quem olha
      const FRASCO_ROT = girar([-0.35, 0.75, 0.56], [0, 0, 1]);
      const ESPERA_FRASCO = p.espera;
      r.objeto('frasco', frasco, { pos: ESPERA_FRASCO, rot: FRASCO_ROT, vis: false });
      const ESPERA_PINCEL = [p.espera[0] + 0.02, p.espera[1] + 0.04, p.espera[2] + 0.02];
      r.objeto('pincel', trincha, { pos: ESPERA_PINCEL, rot: girar([Math.sin(0.62), 0.55, Math.cos(0.62)], [1, 0, 0]), vis: false, quaternio: true });
      // sargentos: sapata fixa na face de dentro da contrafrente, a móvel na frente; a barra passa por cima da
      // emenda. Eixo X do sargento -> +Z. Eles descem na vertical: a sapata fixa passa por dentro da caixa
      const { y: GRAMPO_Y, x: GRAMPO_X } = p.sargentos;
      const noLugar = (x) => aberta([x, GRAMPO_Y, ZCI]), acima = (x) => aberta([x, GRAMPO_Y + 0.16, ZCI]);
      grampos.forEach((g, i) => r.objeto('grampo' + i, g, { pos: acima(GRAMPO_X[i]), rot: [0, -Math.PI / 2, 0], vis: false }));
      const iniciais = { destaque: 0, gota0: 0, gota1: 0, anel0: 0, anel1: 0, aperta: 0, espreme: 0, aperto: 0.07, cura: 0 };
      FAIXAS_Y.forEach((_, n) => { iniciais['f' + n] = 0; iniciais['a' + n] = 0; iniciais['b' + n] = 0; });
      for (const [k, v] of Object.entries(iniciais)) r.inicio(k, v);

      const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
      const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

      // ---- roteiro
      r.etapa('porque').tomada('geral', 0.01);
      r.legenda('A frente da gaveta é presa na caixa com cavilhas de madeira. A Cola Madeira é indicada para cavilhas e encaixes.').destaca(/cavilhas e encaixes/).espera(4.6);
      r.tomada('abre', 2.0).vai('gaveta.pos', aberta(FRENTE), 1.6);
      // a frente sai reto (10 cm), vai para o lado da gaveta e só gira lá: girando na frente da caixa, as
      // pontas dela passariam por dentro da gaveta
      r.tomada('lado', 1.6);
      r.vai('frente.pos', LONGE, 0.8).vai('frente.pos', AO_LADO_P, 1.3).vai('frente.rot', [0, Math.PI, 0], 1.3);
      r.tomada('contra', 1.4).anima('destaque', 1, 0.8);
      r.legenda(`Tem pega rápida e menos tempo de prensagem, e resiste à umidade ${p.doComodo}.`).destaca(/Pega/, /prensagem/, /umidade/).espera(4.6);

      r.etapa('aplicacao').anima('destaque', 0, 0.6);
      r.legenda('As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.');
      chegar('pano'); r.vai('pano.s', 1, 1.2 + 0.7 * p.passadasPano.length, reto); terminar('pano');
      // cola nos furos: o bico entra na boca de cada furo
      r.legenda('Coloque Cola Madeira nos furos das cavilhas.');
      const bocaDoFuro = (x) => aberta([x, FURO_Y, ZC + 0.0065]), acimaDoFuro = (x) => aberta([x, FURO_Y + 0.05, ZC + 0.05]);
      r.mostra('frasco').vai('frasco.pos', acimaDoFuro(FUROS_X[0]), 1.0).vai('frasco.pos', bocaDoFuro(FUROS_X[0]), 0.5);
      r.anima('aperta', 1, 0.3).vai('gota0', 1, 0.7).vai('aperta', 0, 0.2);
      r.vai('frasco.pos', acimaDoFuro(FUROS_X[0]), 0.4).vai('frasco.pos', acimaDoFuro(FUROS_X[1]), 0.8).vai('frasco.pos', bocaDoFuro(FUROS_X[1]), 0.5);
      r.anima('aperta', 1, 0.3).vai('gota1', 1, 0.7).vai('aperta', 0, 0.2);
      // um cordão em cada fileira, da ponta esquerda para a direita (de cima para baixo)
      r.legenda('Aplique a Cola Madeira em uma das superfícies, em camada uniforme.');
      FAIXAS_Y.forEach((y, n) => {
        r.vai('frasco.pos', aberta([LX0, y + 0.04, ZC + 0.05]), n ? 0.5 : 0.9).vai('frasco.pos', aberta([LX0, y, ZC + 0.0065]), 0.35);
        r.anima('aperta', 1, 0.25).anima('f' + n, 1, 1.7, reto).vai('frasco.pos', aberta([LX1, y, ZC + 0.0065]), 1.7, reto).vai('aperta', 0, 0.2);
        r.vai('frasco.pos', aberta([LX1, y + 0.03, ZC + 0.05]), 0.3);
      });
      r.vai('frasco.pos', ESPERA_FRASCO, 0.9).mostra('frasco', false);
      // em cada fileira, uma pincelada do meio até a ponta esquerda e, sem levantar, outra de volta, passando
      // pelo meio, até a ponta direita. Com três fileiras, a do meio vai primeiro
      r.legenda('Com o pincel, espalhe do meio para as pontas, sem deixar falhas.');
      const naFaceAberta = (x, y) => aberta([x, y, ZC]);
      const X_FIM_E = CX0 + 0.010 * p.pincel, X_FIM_D = CX1 - 0.010 * p.pincel;
      const base = { obj: trincha, normal: [0, 0, 1], extra: [0, 0.55, 0], lado: [1, 0, 0], velocidade: 0.7, inclinaIda: 0.5, lateral: 0.001 };
      r.mostra('pincel');
      (NF === 3 ? [1, 0, 2] : [0, 1]).forEach((n, k) => {
        const y = FAIXAS_Y[n];
        pincelar(r, { ...base, de: naFaceAberta(CXM, y), para: naFaceAberta(X_FIM_E, y), trajeto: [0, 1], cobertura: 'a' + n, semente: 1 + n,
          entrada: k === 0 ? { altura: 0.05, dur: 1.1 } : { altura: 0.03, dur: 0.45 } });
        pincelar(r, { ...base, de: naFaceAberta(CXM, y), para: naFaceAberta(X_FIM_D, y), trajeto: [-1, 1], cobertura: 'b' + n, semente: 11 + n,
          saida: { altura: 0.03, dur: 0.2 } });
      });
      r.vai('pincel.pos', ESPERA_PINCEL, 0.9).mostra('pincel', false);
      // cavilhas: chegam de cima, param na frente do furo e entram até a metade (15 mm)
      r.legenda('Encaixe as cavilhas nos furos da contrafrente.');
      [1, 2].forEach((i, k) => {
        const f = cavilhas[k].userData.fases;
        r.mostra('cav' + i).vai('cav' + i + '.pos', f.fora, 0.8).vai('cav' + i + '.pos', f.base, 0.5).anima('anel' + k, 1, 0.3);
      });
      // a frente volta: gira ainda ao lado da gaveta, vem para a frente da caixa e entra reto nas cavilhas
      r.tomada('lado', 1.2).legenda('Junte as partes logo em seguida: não passe de 5 minutos entre a montagem e a prensagem.');
      r.vai('frente.rot', [0, 0, 0], 1.3);
      r.tomada('junta', 1.3).vai('frente.pos', LONGE, 1.3);
      r.espera(0.2).cura(0).vai('frente.pos', JUNTA, 1.1).anima('espreme', 1, 0.7);
      r.tomada('prensa', 1.2).espera(1.2);
      r.mostra('umido').vai('umido.livre', 0, 0.8).vai('umido.s', 1, 1.8, reto).vai('umido.livre', 1, 0.7).mostra('umido', false);
      r.legenda('Mantenha as peças prensadas até a secagem completa.');
      grampos.forEach((g, i) => r.mostra('grampo' + i).vai('grampo' + i + '.pos', noLugar(GRAMPO_X[i]), 1.0));
      r.vai('aperto', APERTO, 1.0);
      r.cura(1).vai('cura', 1, 3);
      r.legenda('Aguarde 24 horas antes de submeter a peça a esforço.');
      r.cura(2).vai('cura', 2, 2.6);
      r.vai('aperto', 0.07, 0.6);
      grampos.forEach((g, i) => r.vai('grampo' + i + '.pos', acima(GRAMPO_X[i]), 0.7).mostra('grampo' + i, false));

      r.etapa('resultado').tomada(p.final || 'abre', 1.4).vai('gaveta.pos', FRENTE, 1.6);
      r.legenda('Frente firme na caixa da gaveta.').espera(3.4);
      r.legenda('Pega rápida, menos tempo de prensagem e resistente à umidade.').destaca().espera(4.4);

      // ---- a cada quadro
      r.liga((v, t) => {
        destaque.material.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
        destaque.visible = v('destaque') > 0.01;
        gotas.forEach((g, i) => { const k = v('gota' + i); g.visible = k > 0.01; g.scale.set(k, k, 0.35 * k); });
        // anel de cola: cresce conforme a cavilha entra; achatado quando a frente encosta
        const fp = v('frente.pos'), g = Math.abs(fp[0] - JUNTA[0]) < 0.01 ? fp[2] - JUNTA[2] : 1;
        const achata = limita((g - 0.0008) / 0.0011);
        aneis.forEach((a, i) => { const k = v('anel' + i) * achata; a.visible = k > 0.01; a.scale.set(1, 1, k); });
        frasco.userData.apertar(v('aperta'));
        // cordão de cada fileira: sai do frasco da esquerda para a direita; a trincha recolhe cada metade
        let molhado = 0;
        FAIXAS_Y.forEach((_, n) => {
          const f = v('f' + n), a = v('a' + n), b = v('b' + n);
          const [le, ld] = linhas[n];
          le.userData.mostrar(0, limita(f * 2)); ld.userData.mostrar(0, limita(f * 2 - 1));
          if (a > 0) le.userData.mostrar(0, limita(1 - a));
          if (b > 0) ld.userData.mostrar(limita(b), 1);
          pelicula.userData.progresso(2 * n, a); pelicula.userData.progresso(2 * n + 1, b);
          molhado += a + b;
        });
        camadas.scale.z = Math.max(0.05, Math.min(1, g / TOPO_CAMADA));                   // achata quando a frente encosta
        trincha.userData.molhar(Math.min(1, molhado * 3), '#f0d98f');
        empurrada.userData.atualiza(r, t, { normal: [0, 0, 1], plano: aberta([CXM, CYM, ZC]), gasto: Math.abs(trincha.position.x - CXM) / MEIA_X });
        // a cola espremida some onde o pano úmido já passou (o pano começa e termina a 27 mm das pontas)
        const um = v('umido.s');
        espremida.userData.mostrar(um > 0 ? limita(0.05 + 0.95 * um) : 0, um >= 1 ? 0 : v('espreme'));
        for (const gr of grampos) { gr.userData.abrir(v('aperto')); gr.userData.girar((0.07 - v('aperto')) * 100 * 3 * 2 * Math.PI); }
        cola.estado(v('cura')); pelicula.userData.estado(v('cura'));
      });
    },
  };
}
