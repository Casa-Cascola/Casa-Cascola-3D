// Não Mais Pregos: colagem da guarnição de cima da porta da sala, sem pregos e sem furar.
// Roteiro baseado na ficha técnica do Não Mais Pregos (fonte/fichas.js e FichaTecnica/): superfícies
// firmes, limpas e secas; pistola aplicadora com o bico cortado em 45°; adesivo em pontos (peça
// leve); juntar e pressionar com firmeza, com até 10 minutos para ajustar (aqui, nivelando com o nível
// do Blender, nivel.blend); peça com risco de cair: apoio de fita adesiva até a colagem firmar; cura
// total de 24 a 72 horas; depois de seco, aceita pintura.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). A guarnição de cima da porta da circulação
// (Sala_Porta_Circulacao_Guarnicao_Topo_Dentro, 96 x 7 x 1,5 cm) fica na parede do fundo, no plano
// z = ZP, voltada para +z (para dentro da sala); vai de x = 2,15 a 3,11 e de y = 2,14 a 2,21. As
// guarnições dos lados terminam embaixo dela (y = 2,14).
// A peça sai da parede, sobe um pouco e gira 180° em volta do próprio comprimento (eixo X): o verso
// fica virado para a sala. Depois da aplicação ela gira de volta e é pressionada na parede.
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo, perfilFita } from '../cordao.js';
import { pistola, pano, seguirCaminho, nivel, materialFita, pontaPuxada, orientar } from '../pecas.js';
import { reto, limita } from '../motor.js';
import { relevo } from '../materia.js';

const ZP = -0.30;                         // face da parede
const C = [2.63, 2.175, ZP];              // meio do verso da guarnição (o pivô da peça)
const MEIO = 0.48, ALTO = 0.035, ESP = 0.015;   // meio comprimento, meia altura e espessura
const AFASTA = 0.20, SOBE = 0.06;         // quanto a peça sai da parede e sobe para girar
const FOLGA = 0.0015;                     // espessura do adesivo depois de pressionado
const TORTA = 0.008;                      // a peça volta torta (rad, em volta de Z) e é nivelada
const ERGUE = 0.0045;                     // e 4,5 mm mais alta: torta, a ponta baixa desce 3,8 mm
// pontos de adesivo no verso, a cada 16 cm (x no verso da peça, origem no meio)
const PONTOS = [-0.40, -0.24, -0.08, 0.08, 0.24, 0.40];
const LARG = 0.009, ALT = 0.007;          // ponto como sai do bico
// tiras de fita crepe (x no mundo): da parede, por cima da guarnição, até a frente dela
const TIRAS = [2.36, 2.90], LARG_FITA = 0.025, FITA_TOPO = 2.32, FITA_BAIXO = 2.165;

export default {
  id: 'sala-guarnicao', produto: 'nao-mais-pregos', comodo: 'sala',
  titulo: 'Guarnição da porta',
  // Os alvos ficam no ar, na frente da parede e da peça (z > -0,10 com a peça fora)
  tomadas: {
    geral: { camera: [2.25, 1.60, 1.90], alvo: [2.63, 1.85, -0.25], retrato: { camera: [2.2, 1.7, 2.05], alvo: [2.63, 2.0, -0.2] } },
    // Câmera como na gravação de um vídeo de demonstração: parada, sem acompanhar a ferramenta e sem
    // ir e voltar de closes. `longe`: de baixo e da frente, a ~1,45 m, mostra a peça inteira (0,96 m)
    // fora da parede, a faixa da parede atrás dela (por baixo da peça) e o verso virado para a sala:
    // da etapa "Por que usar" até a peça voltar para a parede a câmera não se mexe. No celular em pé
    // (retrato) ela fica mais longe, para a peça inteira caber no quadro.
    longe: { camera: [2.45, 1.75, 1.25], alvo: [2.62, 2.15, -0.12], retrato: { camera: [2.365, 1.55, 1.935], alvo: [2.62, 2.15, -0.12] } },
    nivel: { camera: [2.48, 2.38, 0.55], alvo: [2.66, 2.22, -0.22] },
    // as duas fitas (x = 2,36 e 2,90), de cima e da frente, com a peça inteira: no celular em pé a câmera
    // fica mais longe
    fita: { camera: [2.50, 2.30, 1.20], alvo: [2.63, 2.15, -0.20], retrato: { camera: [2.448, 2.36, 1.76], alvo: [2.63, 2.15, -0.20] } },
  },
  // a imagem vai para a coluna à direita do painel do Zeca: ela tem a altura toda da tela, e a pistola,
  // que chega de cima, cabe inteira no quadro junto com a peça
  area: 'direita',
  luz: { pos: [2.30, 2.60, 0.60], alvo: [2.63, 2.18, -0.29], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    const [CX, CY, CZ] = C;
    const VERSO = -0.0004;                                  // um fio para fora do verso (lado da parede)

    // ---- a peça num pivô no meio do verso. Posições: na parede, fora (afastada e mais alta, girada
    // 180° em volta de X, com o verso para a sala) e, no fim, colada (afastada FOLGA pelo adesivo)
    ctx.semAssar('Sala_Porta_Circulacao_Guarnicao_Topo_Dentro');
    const pivo = ctx.pivo(['Sala_Porta_Circulacao_Guarnicao_Topo_Dentro'], C);
    const fora = [CX, CY + SOBE, CZ + AFASTA], colada = [CX, CY, CZ + FOLGA];
    r.objeto('peca', pivo, { pos: C, rot: [0, 0, 0] });
    // ponto do verso (x, y da peça; `sobe` metros para fora do verso) no mundo, com a peça fora:
    // o giro de 180° em X troca o sinal de y e de z em volta do pivô
    const noVersoFora = (x, y, sobe = 0) => [CX + x, CY + SOBE - y, CZ + AFASTA + 0.0004 + sobe];
    const naParedeEm = (x, y, sobe = 0) => [CX + x, CY + y, ZP + sobe];

    // ---- verso: MDF cru (só a frente e as bordas têm a laca). Filho do pivô, colado no verso
    const gVerso = new THREE.PlaneGeometry(MEIO * 2 - 0.002, ALTO * 2 - 0.002), uvV = gVerso.attributes.uv;
    for (let i = 0; i < uvV.count; i++) uvV.setXY(i, uvV.getX(i) * MEIO * 2 / 0.05, uvV.getY(i) * ALTO * 2 / 0.05);
    const grao = relevo('grao').clone(); grao.needsUpdate = true;
    const verso = new THREE.Mesh(gVerso, new THREE.MeshStandardMaterial({ color: '#a8835a', roughness: 0.95, normalMap: grao, normalScale: new THREE.Vector2(0.5, 0.5) }));
    verso.rotation.y = Math.PI; verso.position.set(0, 0, -0.0002); verso.receiveShadow = true;
    verso.name = 'VersoMDF';                               // película da textura, colada no verso da peça
    pivo.add(verso);

    // ---- destaque laranja na frente da guarnição (etapa "Por que usar")
    const matDestaque = new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(MEIO * 2 + 0.01, ALTO * 2 + 0.004), matDestaque);
    destaque.position.set(CX, CY, ZP + ESP + 0.0012);
    destaque.renderOrder = 3; destaque.name = 'Destaque';
    raiz.add(destaque);

    // ---- o adesivo: pontos no verso, filhos do pivô. Cada ponto é um cordão bem curto (8 mm), que
    // aparece quando o bico passa. A escala achata o ponto quando a peça é pressionada (z = altura;
    // x e y = largura, que cresce para os lados)
    const cola = ctx.materia('nao-mais-pregos');
    const pontos = PONTOS.map((x, i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, VERSO);
      const m = criarCordao(new Caminho([[0, 0.004, 0], [0, -0.004, 0]], { normal: [0, 0, -1] }), perfilRedondo(LARG, ALT), cola.mat, { passo: 0.001, pontas: 'cupula', variacao: 0.1, semente: 51 + i });
      g.add(m);
      pivo.add(g);
      return { g, m };
    });

    // ---- caminho da ponta do bico (no mundo, com a peça fora e girada): para cada ponto, encosta,
    // desce 8 mm, afasta 4 cm e vai pelo ar até o próximo
    const caminhoPts = [], inicios = [];
    PONTOS.forEach((x, i) => {
      const alto = noVersoFora(x, 0.004, ALT), baixo = noVersoFora(x, -0.004, ALT);
      if (i > 0) {
        const ant = caminhoPts[caminhoPts.length - 1];
        caminhoPts.push([ant[0], ant[1], ant[2] + 0.04], [alto[0], alto[1], alto[2] + 0.04]);
      }
      inicios.push(caminhoPts.length);
      caminhoPts.push(alto, baixo);
    });
    const caminho = new Caminho(caminhoPts, { normal: [0, 0, 1] });
    const sPonto = inicios.map((k) => [k, k + 1].map((j) => caminho.acum[j] / caminho.comprimento));
    const fracao = (s, [s0, s1]) => limita((s - s0) / (s1 - s0));

    // ---- ferramentas
    const arma = pistola('nao-mais-pregos'), trapo = pano('#e8b630', 0.028), trapoParede = pano('#e8b630', 0.028);   // flanela amarela: aparece contra a parede branca
    arma.name = 'Pistola'; trapo.name = 'Pano'; trapoParede.name = 'PanoParede';
    raiz.add(arma, trapo, trapoParede);
    // Pistola com pose fixa: eixo a 30° da normal do verso (+z), inclinado para cima; o cabo fica para
    // baixo, na direção do chão. (A 45°, a haste da pistola chegava ao teto, que fica a 50 cm da peça.)
    seguirCaminho(r, 'pistola', arma, caminho, {
      fixo: { eixo: [0, 0.5, 0.866], lado: [0, -1, 0] },
      repouso: { desloca: [-0.12, 0.12, 0.3] }, saida: { desloca: [0.12, 0.12, 0.3] },
    });
    // pano seco: na faixa da parede em que a guarnição encosta (de uma ponta à outra) e no verso. Na
    // parede ele passa 4 mm acima do meio da faixa: o pano dobrado (7 cm) cobre a faixa sem encostar
    // no alto das guarnições de pé, nos dois lados
    seguirCaminho(r, 'parede', trapoParede, new Caminho([naParedeEm(-MEIO + 0.04, 0.004, 0.0005), naParedeEm(MEIO - 0.04, 0.004, 0.0005)], { normal: [0, 0, 1] }), {
      inclina: 0, repouso: { desloca: [-0.1, -0.15, 0.3] }, saida: { desloca: [0.1, -0.15, 0.3] },
    });
    seguirCaminho(r, 'pano', trapo, new Caminho([noVersoFora(MEIO - 0.04, 0), noVersoFora(-MEIO + 0.04, 0)], { normal: [0, 0, 1] }), {
      // sai seguindo a passada (para -x), e não para a sala, onde fica a câmera
      inclina: 0, repouso: { desloca: [0.1, -0.12, 0.3] }, saida: { desloca: [-0.25, -0.04, 0.06] },
    });
    // ---- nível do Blender: deitado em cima da guarnição (face de medida para baixo), com o fundo a
    // 0,3 mm da parede. Filho do pivô: inclina junto com a peça.
    const regua = nivel();
    regua.name = 'Nivel';
    const apoio = new THREE.Group();
    apoio.add(regua);
    pivo.add(apoio);
    const NIVEL_EM = new THREE.Vector3(0, ALTO + 0.0003, 0.0003 + 0.011);   // 0,011 = meia espessura do nível
    r.inicio('nivel', 0);

    // ---- fita crepe: cada tira tem três pedaços (parede, topo da guarnição e frente), na ordem em
    // que ela é colada; o pedaço de cima fica 0,4 mm fora da superfície
    const matFita = materialFita();
    const tiras = TIRAS.map((x) => {
      const zPar = ZP + 0.0004, zFrente = ZP + ESP + 0.0004, yTopo = CY + ALTO + 0.0004;
      const pedacos = [
        new Caminho([[x, FITA_TOPO, zPar], [x, yTopo, zPar]], { normal: [0, 0, 1] }),
        new Caminho([[x, yTopo, zPar], [x, yTopo, zFrente]], { normal: [0, 1, 0] }),
        new Caminho([[x, yTopo, zFrente], [x, FITA_BAIXO, zFrente]], { normal: [0, 0, 1] }),
      ];
      const total = pedacos.reduce((a, c) => a + c.comprimento, 0);
      const malhas = pedacos.map((c) => { const m = criarCordao(c, perfilFita(LARG_FITA, 0.0002), matFita, { ladrilho: 0.05, passo: 0.002 }); m.castShadow = false; m.name = 'Fita'; raiz.add(m); return m; });
      return { pedacos, malhas, total };
    });
    // mostra a tira até a fração k e devolve o ponto, a normal e a tangente da ponta
    const q = {};
    const mostrarTira = (tira, k) => {
      let resto = k * tira.total, fim = null;
      tira.pedacos.forEach((c, i) => {
        const f = limita(resto / c.comprimento);
        tira.malhas[i].userData.mostrar(0, f);
        // a ponta puxada (um arco de 9 mm de raio) só aparece longe das quinas da guarnição: perto
        // delas o arco passaria para dentro da parede ou da peça
        if (f > 0 && (f < 1 || i === tira.pedacos.length - 1) && !fim) {
          c.em(f, q);
          const longe = i !== 1 && f * c.comprimento > 0.012 && (1 - f) * c.comprimento > 0.012;
          fim = longe ? { p: q.p.clone(), n: q.n.clone(), t: q.t.clone() } : { escondida: true };
        }
        resto -= c.comprimento;
      });
      return fim;
    };
    const ponta = pontaPuxada(LARG_FITA);
    ponta.name = 'PontaFita';
    raiz.add(ponta);

    for (const n of ['pistola', 'parede', 'pano']) r.inicio(n + '.vis', 0);
    for (const [k, v] of Object.entries({ cura: 0, destaque: 0, fitaA: 0, fitaB: 0, tiraA: 0, tiraB: 0 })) r.inicio(k, v);
    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01).anima('destaque', 1, 1);
    r.legenda('A guarnição é colada direto na parede: sem prego, sem parafuso e sem furar.').destaca(/pregos/).espera(4.6);
    r.tomada('longe', 2.4);
    r.legenda('O Não Mais Pregos tem agarre imediato: a guarnição fica no lugar assim que é pressionada.').destaca(/Agarre/).espera(4.8);
    r.legenda('A instalação é rápida e sem esforço, e ele suporta até 700 kg em 10 cm².').destaca(/Instalação/, /700/).espera(4.8);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    // a câmera fica parada no plano `longe` até a peça voltar para a parede
    r.legenda('As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.');
    r.vai('peca.pos', [CX, CY + 0.005, CZ + AFASTA * 0.6], 0.9).vai('peca.pos', fora, 0.7);
    chegar('parede'); r.vai('parede.s', 1, 1.8, reto); terminar('parede');
    r.vai('peca.rot', [Math.PI, 0, 0], 1.3);
    chegar('pano'); r.vai('pano.s', 1, 1.8, reto); terminar('pano');
    r.legenda('Corte o bico em 45°. Em peças leves, aplique o Não Mais Pregos em pontos.');
    chegar('pistola');
    const DUR_PONTO = 0.5, PULO = 0.35;
    sPonto.forEach(([, s1], i) => {
      r.vai('pistola.s', s1, DUR_PONTO, reto);
      if (i < sPonto.length - 1) r.vai('pistola.s', sPonto[i + 1][0], PULO);
    });
    terminar('pistola');
    r.espera(0.8).legenda('Junte as partes e pressione com firmeza.');
    r.cura(0);
    // a peça volta torta e um pouco alta (ERGUE): a ponta mais baixa fica acima das guarnições dos lados
    r.vai('peca.rot', [0, 0, TORTA], 1.3).vai('peca.pos', [CX, CY + ERGUE, CZ + 0.06], 0.8);
    r.vai('peca.pos', [CX, CY + ERGUE, CZ + FOLGA + ALT * 0.6], 0.5).vai('peca.pos', [CX, CY + ERGUE, CZ + FOLGA], 0.4).espera(0.5);
    // nível: a câmera sobe para ver a bolha; o nível chega, a bolha mostra a peça torta, a peça é
    // nivelada e o nível sai
    r.tomada('nivel', 2.0).legenda('Dá para ajustar a posição em até 10 minutos: confira com o nível.');
    // nivelar: a peça gira até ficar reta e desce até apoiar nas guarnições dos lados
    r.espera(0.5).vai('nivel', 1, 0.9).espera(0.7).anima('peca.pos', colada, 1.5).vai('peca.rot', [0, 0, 0], 1.5).espera(0.9).vai('nivel', 0, 0.8);
    // fitas: a câmera vai para cima da peça e fica lá até as fitas saírem
    r.tomada('fita', 1.8).legenda('Se a peça pode cair, use um apoio, como fita adesiva, até a colagem firmar.');
    r.espera(0.4).vai('fitaA', 1, 1.2, reto).espera(0.2).vai('fitaB', 1, 1.2, reto).espera(0.4);
    r.legenda('Depois de 10 minutos ele começa a endurecer. Em 24 horas, a colagem resiste de 50 a 70 kgf/cm².').cura(1).vai('cura', 1, 3.6);
    r.legenda('Com a colagem firme, retire as fitas. A cura total leva de 24 a 72 horas.');
    r.cura(2).anima('cura', 2, 2.8).vai('tiraA', 1, 1.1, reto).espera(0.2).vai('tiraB', 1, 1.1, reto).espera(0.4);

    r.etapa('resultado').tomada('geral', 2.2);
    r.legenda('Guarnição firme e nivelada, sem pregos e sem furos.').espera(4);
    r.legenda('Agarre imediato, instalação rápida e sem pregos nem parafusos.').destaca().espera(4.4);

    // ---- a cada quadro
    const desliga = new THREE.Vector3(0, 0.12, 0.18);       // de onde o nível chega (no pivô)
    r.liga((v, t) => {
      matDestaque.opacity = 0.38 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // pontos: cada um aparece quando a ponta do bico passa por ele
      const s = v('pistola.s');
      let feito = 0;
      pontos.forEach(({ m }, i) => { const f = fracao(s, sPonto[i]); m.userData.mostrar(0, f); feito += f / pontos.length; });
      arma.userData.apertar(feito);
      // achatamento: com a peça de frente para a parede, o vão entre o verso e a parede é z do pivô − ZP
      const giro = Math.abs(v('peca.rot')[0]);
      const vao = giro < 0.05 ? pivo.position.z - ZP : ALT;
      const k = Math.max(0.05, Math.min(1, vao / ALT)), lado = 1 / Math.sqrt(k);
      for (const { g } of pontos) g.scale.set(lado, lado, k);
      // nível: deitado em cima da peça; a bolha anda com a inclinação dela
      const en = v('nivel');
      regua.visible = en > 0.001;
      apoio.position.copy(NIVEL_EM).addScaledVector(desliga, 1 - en);
      regua.userData.bolhas(v('peca.rot')[2] * 1.4, 0);
      // fitas: aparecem a partir da parede, atrás da ponta; saem no sentido contrário, puxadas
      const ka = v('fitaA') * (1 - v('tiraA')), kb = v('fitaB') * (1 - v('tiraB'));
      const fimA = mostrarTira(tiras[0], ka), fimB = mostrarTira(tiras[1], kb);
      const puxando = (v('fitaA') > 0 && v('fitaA') < 1) ? fimA : (v('fitaB') > 0 && v('fitaB') < 1) ? fimB
        : (v('tiraA') > 0 && v('tiraA') < 1) ? fimA : (v('tiraB') > 0 && v('tiraB') < 1) ? fimB : null;
      ponta.visible = !!puxando && !puxando.escondida;
      if (ponta.visible) { ponta.position.copy(puxando.p); orientar(ponta, puxando.n, puxando.t); }
      cola.estado(v('cura'));
    });
  },
};
