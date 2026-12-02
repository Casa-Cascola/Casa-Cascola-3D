// Cascola Cascorez Cola Madeira: colagem da lateral de MDF do gabinete na base.
// Roteiro baseado na ficha técnica da Cola Madeira (fonte/fichas.js e FichaTecnica/):
// superfícies firmes, limpas e secas; adesivo em uma das superfícies, em camada uniforme; juntar
// as partes em até 5 minutos; manter prensado até a secagem completa; 24 horas antes de esforço.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). A lateral esquerda (Banheiro_Gabinete_
// Lateral_MDF, x de 2,500 a 2,518, com a fita de borda) se afasta AFASTA metros para -x e abre um vão
// entre ela e a base. A face da base que recebe a cola é o plano x = XB (y de 3,50 a 3,52, z de
// -3,85 a -3,37), voltada para -x.
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo, perfilFita } from '../cordao.js';
import { embalagem, espatula, pano, sargento, seguirCaminho, girar } from '../pecas.js';
import { reto, limita } from '../motor.js';

const XB = 2.5197, Y0 = 3.50, Y1 = 3.52, YM = (Y0 + Y1) / 2;
const ZT = -3.84, ZF = -3.38, ZM = (ZT + ZF) / 2;     // trecho da face que recebe cola: de trás para a frente
const AFASTA = 0.12;                                  // quanto a lateral se afasta da base (metros, para -x)
const SARGENTO = 1.18;                                // abertura máxima do sargento (metros)

export default {
  id: 'banheiro-gabinete', produto: 'cola-madeira', comodo: 'banheiro',
  titulo: 'Lateral do gabinete',
  // Os alvos ficam no ar: à esquerda do gabinete (x < 2,5) ou embaixo dele (y < 3,5), na frente.
  tomadas: {
    geral: { camera: [2.05, 3.95, -2.75], alvo: [2.50, 3.62, -3.32] },
    vao: { camera: [2.08, 3.72, -2.95], alvo: [2.45, 3.53, -3.45] },
    cola: { camera: [2.20, 3.66, -3.05], alvo: [2.46, 3.52, -3.52] },
    prensa: { camera: [2.15, 3.70, -2.70], alvo: [2.80, 3.46, -3.30] },
  },
  luz: { pos: [2.35, 4.6, -2.75], alvo: [2.5, 3.5, -3.5], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    ctx.esconde('Banheiro_ToalhaRosto');
    // lateral e fita de borda num pivô, para se moverem juntas
    const LUGAR = [2.5, 3.5, -3.85], LONGE = [2.5 - AFASTA, 3.5, -3.85];
    const lateral = ctx.pivo(['Banheiro_Gabinete_Lateral_MDF', 'Banheiro_Gabinete_FitaBorda_Frente'], LUGAR);
    r.objeto('lateral', lateral, { pos: LUGAR });

    // ---- destaque laranja na face da base (etapa "Por que usar")
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(ZF - ZT + 0.01, Y1 - Y0 + 0.006),
      new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide }));
    destaque.rotation.y = -Math.PI / 2;                 // plano XY girado para ficar de frente para -x
    destaque.position.set(XB - 0.0012, YM, ZM);
    destaque.renderOrder = 3;
    raiz.add(destaque);

    // ---- a cola: uma linha no meio da face (do frasco) e a camada uniforme espalhada pela espátula
    // do meio para cada ponta. A linha é dividida em duas metades, recolhidas pela espátula.
    const cola = ctx.materia('cola-madeira');
    const naFace = (z, sobe = 0.0004) => [XB - sobe, YM, z];
    const metade = (a, b, semente) => criarCordao(new Caminho([naFace(a), naFace(b)], { normal: [-1, 0, 0] }), perfilRedondo(0.006, 0.0035), cola.mat, { passo: 0.003, pontas: 'cupula', variacao: 0.12, ondula: 0.05, semente });
    const linhaTras = metade(ZT + 0.03, ZM, 3), linhaFrente = metade(ZM, ZF - 0.03, 4);
    const filme = ctx.materia('cola-madeira', { sobre: '#b08a5e' });
    const camada = criarCordao(new Caminho([naFace(ZT, 0.0003), naFace(ZF, 0.0003)], { normal: [-1, 0, 0] }), perfilFita(Y1 - Y0 - 0.002, 0.0002), filme.mat, { passo: 0.004, ladrilho: 0.04 });
    // cola que espreme para fora na emenda da frente quando a lateral fecha
    const espremida = criarCordao(new Caminho([[2.5185, Y0 + 0.001, ZF + 0.012], [2.5185, Y1 - 0.001, ZF + 0.012]], { normal: [0, 0, 1] }), perfilRedondo(0.004, 0.002), cola.mat, { passo: 0.002, pontas: 'cupula', semente: 9 });
    raiz.add(linhaTras, linhaFrente, camada, espremida);
    const sM = (ZM - ZT) / (ZF - ZT);                   // o meio, na fração do caminho da camada

    // ---- ferramentas
    const frasco = new THREE.Group(), garrafa = embalagem('cola-madeira', 0.15);
    garrafa.rotation.z = Math.PI; garrafa.position.y = 0.15; frasco.add(garrafa);   // de bico para baixo
    const pa = espatula(0.016, { corLamina: '#e8e2d2', corCabo: '#0e2b58', comprimento: 0.05 }), trapo = pano('#f2efe4', 0.02);
    const grampo = sargento(SARGENTO, 0.06);
    frasco.name = 'Frasco'; pa.name = 'Espatula'; trapo.name = 'Pano'; grampo.name = 'Sargento';
    raiz.add(frasco, pa, trapo, grampo);
    const ESPERA = { pos: [2.30, 3.75, -3.05], eixo: [0, 1, 0], lado: [1, 0, 0] };
    // frasco: o bico encosta no meio da face, o corpo inclinado para fora (-x) e para cima
    seguirCaminho(r, 'frasco', frasco, new Caminho([naFace(ZT + 0.03, 0.004), naFace(ZF - 0.03, 0.004)]), {
      fixo: { eixo: [-0.25, 0.92, 0.3], lado: [0, 0, 1] }, repouso: { desloca: [-0.04, 0.25, 0.35] }, saida: { desloca: [-0.04, 0.25, 0.3] },
    });
    // pano: limpa a face de trás para a frente, encostado nela (inclina 0 = base na face)
    seguirCaminho(r, 'pano', trapo, new Caminho([naFace(ZT + 0.03, 0.0005), naFace(ZF - 0.02, 0.0005)], { normal: [-1, 0, 0] }), {
      inclina: 0, repouso: { desloca: [-0.05, 0.2, 0.35] }, saida: { desloca: [-0.05, 0.2, 0.3] },
    });
    for (const n of ['frasco', 'pano']) r.inicio(n + '.vis', 0);
    // espátula: eixo (fio -> cabo) para fora da face (-x), para cima e para trás do movimento
    // (sentido d em z); `lado` horizontal e perpendicular ao eixo, para o fio da lâmina (eixo X da
    // espátula) ficar quase na vertical, atravessando a face de 2 cm. O cabo sai no máximo 5 cm
    // para -x: não chega à lateral afastada.
    const giroPa = (d) => girar([-0.3, 0.55, -d * 0.78], [0.78 * d, 0, -0.3]);
    r.objeto('pa', pa, { pos: ESPERA.pos, rot: girar([0, 1, 0], [1, 0, 0]), vis: false });
    // sargento: barra embaixo do gabinete, garras para cima; sapata fixa na face de fora da lateral
    // esquerda (x = 2,5) e a móvel na face de fora da lateral direita (x = 3,6)
    const NO_LUGAR = [2.5, Y0 + 0.012, -3.40], ACIMA = [2.5, 3.30, -3.0];
    r.objeto('sargento', grampo, { pos: ACIMA, rot: [Math.PI, 0, 0], vis: false });
    for (const [k, v] of Object.entries({ destaque: 0, fS: 0, mA: 0, mB: 0, aperto: SARGENTO, espreme: 0, cura: 0 })) r.inicio(k, v);

    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('A lateral de MDF do gabinete é colada na base. A Cola Madeira é feita para reparos e montagem de móveis.').destaca(/móveis/).espera(5);
    r.tomada('vao', 2.2).vai('lateral.pos', LONGE, 1.6).anima('destaque', 1, 0.8).espera(0.6);
    r.legenda('Tem pega rápida e menos tempo de prensagem, e é resistente à umidade do banheiro.').destaca(/Pega/, /prensagem/, /umidade/).espera(5);

    r.etapa('aplicacao').anima('destaque', 0, 0.6).tomada('cola', 1.6);
    r.legenda('As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.');
    chegar('pano'); r.vai('pano.s', 1, 2.4, reto); terminar('pano');
    r.legenda('Aplique a Cola Madeira em uma das superfícies.');
    chegar('frasco'); r.anima('fS', 1, 3.2, reto).vai('frasco.s', 1, 3.2, reto); terminar('frasco');
    r.legenda('Espalhe em camada uniforme, do meio para as pontas.');
    r.mostra('pa').viaja('pa', naFace(ZM - 0.004, 0.0006), giroPa(-1), { dur: 1.4, sobe: 0.02 });
    r.anima('mA', 1, 1.8, reto).vai('pa.pos', naFace(ZT + 0.004, 0.0006), 1.8, reto);
    r.viaja('pa', naFace(ZM + 0.004, 0.0006), giroPa(1), { dur: 1.0, sobe: 0.03 });
    r.anima('mB', 1, 1.8, reto).vai('pa.pos', naFace(ZF - 0.004, 0.0006), 1.8, reto);
    r.viaja('pa', ESPERA.pos, girar([0, 1, 0], [1, 0, 0]), { dur: 1.2, sobe: 0.03 }).mostra('pa', false);
    r.tomada('vao', 1.4).legenda('Junte as partes logo em seguida: não passe de 5 minutos entre a montagem e a prensagem.');
    r.cura(0).vai('lateral.pos', LUGAR, 1.8);
    r.tomada('prensa', 1.6).legenda('Mantenha as peças prensadas até a secagem completa.');
    r.mostra('sargento').vai('sargento.pos', NO_LUGAR, 1.4);
    r.anima('espreme', 1, 1.2).vai('aperto', 1.1, 1.2);
    r.cura(1).vai('cura', 1, 3);
    r.legenda('Aguarde 24 horas antes de submeter a peça a esforço.');
    r.cura(2).vai('cura', 2, 2.6);
    r.vai('aperto', SARGENTO, 0.8).vai('sargento.pos', ACIMA, 1.2).mostra('sargento', false);

    r.etapa('resultado').tomada('geral', 1.6);
    r.legenda('Lateral firme na base do gabinete.').espera(3.6);
    r.legenda('Resistente à umidade, pega rápida e menos tempo de prensagem.').destaca().espera(4.4);

    // ---- a cada quadro
    r.liga((v, t) => {
      destaque.material.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // linha do frasco: de trás para a frente; a espátula recolhe cada metade e deixa a camada
      const fS = v('fS'), a = v('mA'), b = v('mB');
      linhaTras.userData.mostrar(0, limita(fS * 2));
      linhaFrente.userData.mostrar(0, limita(fS * 2 - 1));
      if (a > 0) linhaTras.userData.mostrar(0, limita(1 - a));
      if (b > 0) linhaFrente.userData.mostrar(limita(b), 1);
      camada.userData.mostrar(sM * (1 - a), sM + (1 - sM) * b);
      espremida.userData.mostrar(0, v('espreme'));
      grampo.userData.abrir(v('aperto'));
      cola.estado(v('cura')); filme.estado(v('cura'));
    });
  },
};
