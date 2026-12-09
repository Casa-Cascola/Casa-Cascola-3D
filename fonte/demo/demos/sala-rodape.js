// Não Mais Pregos: colagem do rodapé na parede da sala, sem pregos e sem furar.
// Roteiro baseado na ficha técnica do Não Mais Pregos (fonte/fichas.js e FichaTecnica/): superfícies
// firmes, limpas e secas; pistola aplicadora com o bico cortado em 45°; cordões na vertical (ou
// pontos, em peças leves); juntar e pressionar com firmeza, com até 10 minutos para ajustar; excesso
// retirado com pano umedecido com água ou álcool doméstico antes de secar; cura total de 24 a 72 horas;
// depois de seco, aceita pintura.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). O rodapé solto (Sala_Rodape_Fundo_Solto,
// 1,20 m x 10 cm x 1,5 cm) fica na parede do fundo, entre a passagem da escada e a porta, no plano
// z = ZP, voltado para +z (para dentro da sala); vai de x = 0,80 a 2,00 e de y = 0,03 (piso) a 0,13.
// A peça sai da parede, sobe e gira 180° em volta do próprio comprimento (eixo X): o verso fica
// virado para a sala. Depois da aplicação ela gira de volta e é pressionada na parede.
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo } from '../cordao.js';
import { pistola, pano, seguirCaminho } from '../pecas.js';
import { reto, limita } from '../motor.js';
import { relevo } from '../materia.js';

const ZP = -0.30;                         // face da parede
const C = [1.40, 0.08, ZP];               // meio do verso do rodapé (o pivô da peça)
const MEIO = 0.60, ALTO = 0.05;           // meia largura e meia altura do rodapé
const AFASTA = 0.24, SOBE = 0.15;         // quanto a peça sai da parede e sobe para girar
const FOLGA = 0.0015;                     // espessura do adesivo depois de pressionado
// cordões verticais de 6 cm no verso, a cada 24 cm (x e y no verso da peça, origem no meio)
const CORDOES = [-0.48, -0.24, 0, 0.24, 0.48].map((x) => ({ x, y0: -0.03, y1: 0.03 }));
const LARG = 0.007, ALT = 0.006;          // cordão como sai do bico

export default {
  id: 'sala-rodape', produto: 'nao-mais-pregos', comodo: 'sala',
  titulo: 'Rodapé',
  // Os alvos ficam no ar, na frente da parede (z > -0,30)
  tomadas: {
    geral: { camera: [1.82, 0.32, 0.80], alvo: [1.40, 0.20, -0.22], retrato: { camera: [1.85, 0.4, 1.25], alvo: [1.40, 0.2, -0.2] } },
    perto: { camera: [1.94, 0.25, 0.32], alvo: [1.40, 0.16, -0.24] },
    fora: { camera: [1.75, 0.42, 0.74], alvo: [1.40, 0.30, 0.0], retrato: { camera: [1.80, 0.5, 1.15], alvo: [1.40, 0.3, 0.0] } },
    verso: { camera: [1.50, 0.40, 0.56], alvo: [1.40, 0.30, 0.0] },
    versoE: { camera: [0.90, 0.30, 0.44], alvo: [1.06, 0.33, 0.0], retrato: { camera: [0.86, 0.34, 0.72], alvo: [1.06, 0.3, 0.0] } },
    versoD: { camera: [1.57, 0.30, 0.44], alvo: [1.73, 0.33, 0.0], retrato: { camera: [1.53, 0.34, 0.72], alvo: [1.73, 0.3, 0.0] } },
    excessoE: { camera: [1.12, 0.31, 0.14], alvo: [1.00, 0.18, -0.26] },
    excessoD: { camera: [1.90, 0.31, 0.14], alvo: [1.78, 0.18, -0.26] },
  },
  luz: { pos: [1.95, 1.35, 0.9], alvo: [1.4, 0.15, -0.25], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    const [CX, CY, CZ] = C;
    const VERSO = -0.0004;                                  // um fio para fora do verso (lado da parede)

    // ---- a peça num pivô no meio do verso. Posições: na parede, fora (afastada e mais alta, girada
    // 180° em volta de X, com o verso para a sala) e, no fim, colada (afastada FOLGA pelo adesivo).
    ctx.semAssar('Sala_Rodape_Fundo_Solto');
    const pivo = ctx.pivo(['Sala_Rodape_Fundo_Solto'], C);
    const naParede = [CX, CY, CZ], fora = [CX, CY + SOBE, CZ + AFASTA], colada = [CX, CY, CZ + FOLGA];
    r.objeto('peca', pivo, { pos: naParede, rot: [0, 0, 0] });
    // ponto do verso (x, y da peça; `sobe` metros para fora do verso) no mundo, com a peça fora da
    // parede e girada: o giro de 180° em X troca o sinal de y e de z em volta do pivô
    const noVersoFora = (x, y, sobe = 0) => [CX + x, CY + SOBE - y, CZ + AFASTA + 0.0004 + sobe];
    const naParedeEm = (x, y, sobe = 0) => [CX + x, CY + y, ZP + sobe];

    // ---- verso do rodapé: MDF cru (só a frente e o topo têm a laca). É o lado poroso que recebe o
    // adesivo. Filho do pivô, colado no verso (z = 0 do pivô, virado para a parede, -z).
    const gVerso = new THREE.PlaneGeometry(MEIO * 2 - 0.002, ALTO * 2 - 0.002), uvV = gVerso.attributes.uv;
    for (let i = 0; i < uvV.count; i++) uvV.setXY(i, uvV.getX(i) * MEIO * 2 / 0.05, uvV.getY(i) * ALTO * 2 / 0.05);   // grão a cada 5 cm
    const grao = relevo('grao').clone(); grao.needsUpdate = true;
    const verso = new THREE.Mesh(gVerso, new THREE.MeshStandardMaterial({ color: '#a8835a', roughness: 0.95, normalMap: grao, normalScale: new THREE.Vector2(0.5, 0.5) }));
    verso.rotation.y = Math.PI; verso.position.set(0, 0, -0.0002); verso.receiveShadow = true;
    verso.name = 'VersoMDF';                               // película da textura, colada no verso da peça
    pivo.add(verso);

    // ---- destaque laranja: na frente do rodapé (etapa "Por que usar")
    const matDestaque = new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(MEIO * 2 + 0.01, ALTO * 2), matDestaque);
    destaque.position.set(CX, CY, ZP + 0.0165);
    destaque.renderOrder = 3; destaque.name = 'Destaque';
    raiz.add(destaque);

    // ---- o adesivo: cordões verticais no verso, filhos do pivô. A malha vai de y0 para y1 nas
    // coordenadas da peça: com a peça girada, y0 fica em cima, e o cordão aparece de cima para baixo,
    // atrás do bico. A escala achata o cordão quando a peça é pressionada (z = altura, x = largura).
    const cola = ctx.materia('nao-mais-pregos');
    const cordoes = CORDOES.map(({ x, y0, y1 }, i) => {
      const g = new THREE.Group();
      g.position.set(x, 0, VERSO);
      const c = new Caminho([[0, y0, 0], [0, y1, 0]], { normal: [0, 0, -1] });
      const m = criarCordao(c, perfilRedondo(LARG, ALT), cola.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.07, ondula: 0.05, semente: 61 + i });
      g.add(m);
      pivo.add(g);
      return m;
    });
    // excesso: um pouco de adesivo que sai pela borda de cima, na altura de cada cordão (fica no mundo,
    // no canto entre o topo do rodapé e a parede)
    const excessos = CORDOES.map(({ x }, i) => {
      const c = new Caminho([[CX + x - 0.026, CY + ALTO + 0.0012, ZP + 0.0022], [CX + x + 0.026, CY + ALTO + 0.0012, ZP + 0.0022]], { normal: [0, 1, 0] });
      const m = criarCordao(c, perfilRedondo(0.0042, 0.0022), cola.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.18, semente: 81 + i });
      raiz.add(m);
      return m;
    });

    // ---- caminho da ponta do bico (no mundo, com a peça fora e girada): desce cada cordão a ALT do
    // verso, afasta 5 cm, vai pelo ar até o alto do próximo e encosta de novo
    const pontos = [], inicios = [];
    CORDOES.forEach(({ x, y0, y1 }, i) => {
      const alto = noVersoFora(x, y0, ALT), baixo = noVersoFora(x, y1, ALT);
      if (i > 0) {
        const ant = pontos[pontos.length - 1];
        pontos.push([ant[0], ant[1], ant[2] + 0.05], [alto[0], alto[1], alto[2] + 0.05]);
      }
      inicios.push(pontos.length);
      pontos.push(alto, baixo);
    });
    const caminho = new Caminho(pontos, { normal: [0, 0, 1] });
    const sCordao = inicios.map((k) => [k, k + 1].map((j) => caminho.acum[j] / caminho.comprimento));
    const fracao = (s, [s0, s1]) => limita((s - s0) / (s1 - s0));

    // ---- ferramentas
    const arma = pistola('nao-mais-pregos'), trapo = pano('#f2efe4', 0.022), trapoParede = pano('#f2efe4', 0.022), umido = pano('#e6eef2', 0.016);
    arma.name = 'Pistola'; trapo.name = 'Pano'; trapoParede.name = 'PanoParede'; umido.name = 'PanoUmido';
    raiz.add(arma, trapo, trapoParede, umido);
    // Pistola com pose fixa: eixo (do bico para o cabo) a 45° da normal do verso, inclinado para cima;
    // a ponta desce e o corpo vem atrás (puxada). O cabo fica para +x; a abertura do berço, para -x.
    seguirCaminho(r, 'pistola', arma, caminho, {
      fixo: { eixo: [0, Math.SQRT1_2, Math.SQRT1_2], lado: [1, 0, 0] },
      repouso: { desloca: [0.1, 0.25, 0.3] }, saida: { desloca: [0.12, 0.2, 0.32] },
    });
    // pano seco: primeiro na faixa da parede que recebe o rodapé, depois no verso da peça (zigue-zague)
    const faixa = [-MEIO + 0.04, MEIO - 0.04].map((x) => naParedeEm(x, 0, 0.0005));
    seguirCaminho(r, 'parede', trapoParede, new Caminho([faixa[0], faixa[1]], { normal: [0, 0, 1] }), {
      inclina: 0, repouso: { desloca: [-0.08, 0.2, 0.25] }, saida: { desloca: [0.08, 0.2, 0.25] },
    });
    const zigue = [0.025, 0, -0.025].flatMap((y, i) => (i % 2 ? [[-MEIO + 0.04, y], [MEIO - 0.04, y]] : [[MEIO - 0.04, y], [-MEIO + 0.04, y]]));
    seguirCaminho(r, 'pano', trapo, new Caminho(zigue.map(([x, y]) => noVersoFora(x, y)), { normal: [0, 0, 1] }), {
      inclina: 0, repouso: { desloca: [0.08, 0.2, 0.25] }, saida: { desloca: [-0.08, 0.2, 0.25] },
    });
    // pano úmido: deitado no topo do rodapé, encostado na parede, de um lado para o outro
    const lim = new Caminho([naParedeEm(-MEIO + 0.03, ALTO + 0.0005, 0.011), naParedeEm(MEIO - 0.03, ALTO + 0.0005, 0.011)], { normal: [0, 1, 0] });
    seguirCaminho(r, 'umido', umido, lim, { inclina: 0, repouso: { desloca: [-0.1, 0.14, 0.2] }, saida: { desloca: [0.1, 0.14, 0.2] } });
    for (const n of ['pistola', 'parede', 'pano', 'umido']) r.inicio(n + '.vis', 0);
    for (const [k, v] of Object.entries({ cura: 0, destaque: 0, excesso: 0 })) r.inicio(k, v);
    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01).anima('destaque', 1, 1);
    r.legenda('O rodapé é colado direto na parede: sem prego, sem parafuso e sem furar.').destaca(/pregos/).espera(4.6);
    r.tomada('perto', 2.2);
    r.legenda('O Não Mais Pregos tem agarre imediato: a peça fica no lugar assim que é pressionada.').destaca(/Agarre/).espera(4.8);
    r.legenda('A instalação é rápida e sem esforço, e ele suporta até 700 kg em 10 cm².').destaca(/Instalação/, /700/).espera(4.8);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    r.legenda('As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.').tomada('fora', 1.6);
    r.vai('peca.pos', [CX, CY + 0.01, CZ + AFASTA * 0.6], 0.9).vai('peca.pos', fora, 0.8).vai('peca.rot', [Math.PI, 0, 0], 1.4);
    chegar('parede'); r.vai('parede.s', 1, 1.6, reto); terminar('parede');
    r.tomada('verso', 1.2);
    chegar('pano'); r.vai('pano.s', 1, 2.4, reto); terminar('pano');
    r.legenda('Corte o bico em 45° e aplique o Não Mais Pregos com a pistola, em cordões na vertical.');
    r.tomada('versoE', 1.2);
    chegar('pistola');
    // a câmera acompanha a pistola, do primeiro cordão (à esquerda) ao último
    const durCordao = sCordao.map(([s0, s1]) => Math.max(0.8, (s1 - s0) * 14)), PULO = 0.6;
    r.tomada('versoD', durCordao.reduce((a, b) => a + b, 0) + PULO * (sCordao.length - 1), true);
    sCordao.forEach(([, s1], i) => {
      r.vai('pistola.s', s1, durCordao[i], reto);
      if (i < sCordao.length - 1) r.vai('pistola.s', sCordao[i + 1][0], PULO);
    });
    terminar('pistola');
    r.tomada('fora', 1.3).legenda('Junte as partes e pressione com firmeza. Dá para ajustar a posição em até 10 minutos.');
    r.cura(0);
    r.vai('peca.rot', [0, 0, 0], 1.4).vai('peca.pos', [CX, CY, CZ + 0.08], 0.9).tomada('perto', 1.2);
    r.vai('peca.pos', [CX, CY, CZ + FOLGA + ALT * 1.6], 0.6).anima('excesso', 1, 0.5).vai('peca.pos', colada, 0.5).espera(1.2);
    r.tomada('excessoE', 1.2).legenda('Retire o excesso com um pano umedecido com água ou álcool doméstico, antes de secar.');
    chegar('umido'); r.tomada('excessoD', 2.8, true).vai('umido.s', 1, 2.8, reto); terminar('umido');
    r.tomada('perto', 1.2);
    r.legenda('Depois de 10 minutos ele começa a endurecer. Em 24 horas, a colagem resiste de 50 a 70 kgf/cm².').cura(1).vai('cura', 1, 3.6);
    r.legenda('A cura total leva de 24 a 72 horas. Depois de seco, o rodapé aceita pintura.').cura(2).vai('cura', 2, 3.6);

    r.etapa('resultado').tomada('geral', 1.6);
    r.legenda('Rodapé firme na parede, sem pregos e sem furos.').espera(4);
    r.legenda('Agarre imediato, instalação rápida e sem pregos nem parafusos.').destaca().espera(4.4);

    // ---- a cada quadro
    r.liga((v, t) => {
      matDestaque.opacity = 0.38 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // cordões: cada um aparece de cima para baixo conforme a ponta do bico passa por ele
      const s = v('pistola.s');
      let feito = 0;
      cordoes.forEach((m, i) => { const f = fracao(s, sCordao[i]); m.userData.mostrar(0, f); feito += f / cordoes.length; });
      arma.userData.apertar(feito);
      // Achatamento: com a peça de frente para a parede, o vão entre o verso e a parede é z do pivô − ZP.
      // Abaixo da altura do cordão, a altura passa a ser o vão e a largura cresce na mesma proporção.
      const giro = Math.abs(v('peca.rot')[0]);
      const vao = giro < 0.05 ? pivo.position.z - ZP : ALT;
      const k = Math.max(0.05, Math.min(1, vao / ALT));
      for (const m of cordoes) m.scale.set(1 / k, 1, k);
      // excesso: aparece ao pressionar e some atrás do pano úmido (que anda de x menor para x maior)
      const su = v('umido.s');
      excessos.forEach((m, i) => {
        const xi = (CORDOES[i].x + MEIO - 0.03) / (2 * MEIO - 0.06);         // posição do cordão no caminho do pano
        m.userData.mostrar(0, su > xi + 0.02 ? 0 : v('excesso'));
      });
      cola.estado(v('cura'));
    });
  },
};
