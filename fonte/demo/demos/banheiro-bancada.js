// Adesivo Multifuncional PL700: colagem da bancada de mármore no gabinete e vedação da junta da
// bancada com a parede. Roteiro baseado na ficha técnica do PL700 (fonte/fichas.js e FichaTecnica/):
//   7.3 (adesivo): cordões; juntar e pressionar até o espalhamento homogêneo; até 10 minutos para
//       ajustar; cura de 24 a 72 horas;
//   7.4 (selante): cordão contínuo; alinhar com espátula; água com detergente neutro facilita o
//       alisamento.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). A bancada (Banheiro_Bancada_Marmore,
// x de 2,50 a 3,60, y de 3,98 a 4,08, z de -3,85 a -3,33) se apoia nas bordas de cima das duas
// laterais do gabinete suspenso (y = 3,98; x de 2,570 a 2,588 e de 3,512 a 3,530; z de -3,85 a
// -3,39). A parede do fundo é o plano z = -3,85. A torneira fica presa na bancada, em x = 3,05.
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo, perfilCantoAlto, deslocar, faixaDaJunta } from '../cordao.js';
import { pistola, pano, espatula, seguirCaminho, seguirCanto } from '../pecas.js';
import { reto, limita } from '../motor.js';

const TOPO_LAT = 3.98, TOPO = 4.08, PAREDE = -3.85;
const SOBE = 0.10, FOLGA = 0.002;                    // quanto a bancada sobe e a espessura final do adesivo
const ZF = -3.41, ZT = -3.83;                        // trecho das bordas das laterais que recebe cordão
const LATERAIS = [2.579, 3.521];                     // x do meio de cada lateral
const ALT = 0.008, LARG = 0.008;                     // cordão como sai do bico
// juntas da bancada com a parede, dos dois lados da torneira; cada uma anda para +x, para o lado
// do perfil (tangente × normal = +z) apontar para fora da parede, como pede o perfil de canto
const JUNTAS = [[2.52, 3.0], [3.10, 3.58]];
// peças que sobem com a bancada: a cuba, o ralo, a torneira e o vaso com a planta
const JUNTO = ['Banheiro_Bancada_Marmore', 'Banheiro_BanheiroCuba', 'Banheiro_BanheiroCubaRalo', 'Banheiro_TorneiraBh',
  'Banheiro_Vaso002', 'Banheiro_Terra001', 'Banheiro_Espada', ...Array.from({ length: 10 }, (_, i) => 'Banheiro_Espada' + String(i + 1).padStart(3, '0'))];

export default {
  id: 'banheiro-bancada', produto: 'pl700', comodo: 'banheiro',
  titulo: 'Bancada de mármore',
  // Alvos no ar (fora do gabinete, da bancada e da torneira) e câmeras do lado de fora do vidro do
  // box (x < 3,88): a barreira da câmera usa a linha entre o alvo e a câmera.
  tomadas: {
    geral: { camera: [3.75, 4.62, -2.40], alvo: [3.10, 4.20, -3.40] },
    lado_e: { camera: [2.28, 4.32, -2.96], alvo: [2.46, 4.03, -3.56] },
    lado_d: { camera: [3.80, 4.30, -2.90], alvo: [3.65, 4.03, -3.56] },
    frente: { camera: [3.05, 4.40, -2.60], alvo: [3.05, 4.05, -3.28] },
    junta_e: { camera: [2.86, 4.44, -3.18], alvo: [2.76, 4.11, -3.79] },
    junta_d: { camera: [3.24, 4.44, -3.18], alvo: [3.34, 4.11, -3.79] },
  },
  luz: { pos: [3.30, 5.30, -2.80], alvo: [3.05, 4.05, -3.60], forca: 6 },

  montar(ctx) {
    const { r, raiz } = ctx;
    ctx.esconde('Banheiro_ToalhaRosto');
    // bancada e tudo o que está preso nela, num pivô no meio da face de baixo
    const BASE = [3.05, TOPO_LAT, -3.59];
    const bancada = ctx.pivo(JUNTO, BASE);
    r.objeto('bancada', bancada, { pos: BASE });

    // ---- destaque laranja nas bordas de cima das laterais (etapa "Por que usar")
    const matDestaque = new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const destaques = LATERAIS.map((x) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.022, ZF - ZT + 0.02), matDestaque);
      m.rotation.x = -Math.PI / 2;                  // plano XY deitado, de frente para +y
      m.position.set(x, TOPO_LAT + 0.0015, (ZF + ZT) / 2);
      m.renderOrder = 3;
      raiz.add(m);
      return m;
    });

    // ---- cordões nas bordas das laterais: cada um num grupo na altura da borda, para a escala
    // em y (altura) achatar o cordão a partir da borda quando a bancada desce
    const pl = ctx.materia('pl700');
    const cordoes = LATERAIS.map((x, i) => {
      const g = new THREE.Group();
      g.position.set(x, TOPO_LAT, 0);
      const c = new Caminho([[0, 0.0003, ZF], [0, 0.0003, ZT]], { normal: [0, 1, 0] });
      const m = criarCordao(c, perfilRedondo(LARG, ALT), pl.mat, { passo: 0.003, pontas: 'cupula', variacao: 0.05, ondula: 0.05, semente: 31 + i });
      g.add(m);
      raiz.add(g);
      return m;
    });
    // caminho da ponta do bico: as duas bordas (de frente para trás), com um trecho pelo ar entre
    // elas, por baixo da bancada levantada e passando na frente do gabinete
    const ponta = (x, z) => [x, TOPO_LAT + ALT, z];
    const caminhoPistola = new Caminho([
      ponta(LATERAIS[0], ZF), ponta(LATERAIS[0], ZT),
      [LATERAIS[0], TOPO_LAT + 0.04, ZT], [LATERAIS[0] - 0.02, TOPO_LAT + 0.04, ZF + 0.12], [LATERAIS[1] + 0.02, TOPO_LAT + 0.04, ZF + 0.12],
      [LATERAIS[1], TOPO_LAT + 0.04, ZF], ponta(LATERAIS[1], ZF), ponta(LATERAIS[1], ZT),
    ], { normal: [0, 1, 0] });
    const sDe = (k) => caminhoPistola.acum[k] / caminhoPistola.comprimento;
    const sCordao = [[sDe(0), sDe(1)], [sDe(6), sDe(7)]];
    const fracao = (s, [s0, s1]) => limita((s - s0) / (s1 - s0));

    // ---- selante: cordão contínuo na junta com a parede e o filete depois da espátula
    const juntas = JUNTAS.map(([x0, x1], i) => {
      // a bancada termina FOLGA acima da posição do modelo (a camada de adesivo nas laterais)
      const c = new Caminho([[x0, TOPO + FOLGA + 0.0002, PAREDE + 0.0004], [x1, TOPO + FOLGA + 0.0002, PAREDE + 0.0004]], { normal: [0, 1, 0] });
      const fresco = criarCordao(c, deslocar(perfilRedondo(0.0088, 0.0062), 0.0034), pl.mat, { pontas: 'cupula', variacao: 0.05, ondula: 0.05, semente: 51 + i });
      const alisado = criarCordao(c, perfilCantoAlto(0.0072, 0.0068), pl.mat, { pontas: 'cupula' });
      const faixa = faixaDaJunta(c, { lado: 0.026, alto: 0.02 });
      raiz.add(fresco, alisado, faixa);
      return { c, fresco, alisado, faixa };
    });

    // ---- ferramentas
    const arma = pistola('pl700'), trapo = pano('#f2efe4', 0.02);
    const alisa = espatula(0.014, { corLamina: '#f1f1ee', corCabo: '#e6691d', comprimento: 0.05 });
    arma.name = 'Pistola'; trapo.name = 'Pano'; alisa.name = 'Alisa';
    raiz.add(arma, trapo, alisa);
    // Pistola nas bordas: pose que muda ao longo do caminho (fixo como função de s). Na lateral
    // esquerda o corpo sai para -x (a ponta da haste, a 50 cm do bico, chega a x = 2,28, antes da
    // parede); na direita, para +x (chega a x = 3,75, antes do vidro do box); nos dois casos fica
    // para a frente (+z) e sobe só 12 % do comprimento: a bancada levantada passa 7 a 8 cm além de
    // cada lateral (face de baixo em y = 4,08), e o berço da pistola tem de sair de baixo dela
    // antes de subir. No trecho pelo ar na frente do gabinete (pontos 3 a 4 do caminho) o x do
    // eixo passa de um lado para o outro. `lado` (direção do cabo) aponta para baixo.
    const pose = (s) => {
      const k = limita((s - sDe(3)) / (sDe(4) - sDe(3)));
      return { eixo: [-0.6 + 1.0 * k, 0.12, 0.79], lado: [0, -1, 0] };
    };
    seguirCaminho(r, 'pistola', arma, caminhoPistola, {
      fixo: pose, repouso: { desloca: [0.1, 0.05, 0.4] }, saida: { desloca: [0, 0.03, 0.5] },
    });
    // segunda pistola (mesmo cartucho) para a junta com a parede: deitada para trás e tombada para
    // fora do canto, com o cabo para baixo, como no vaso sanitário
    const arma2 = pistola('pl700');
    arma2.name = 'Pistola2';
    raiz.add(arma2);
    const caminhoJunta = (i) => juntas[i].c;
    // pano: limpa as bordas de cima das laterais, de frente para trás
    seguirCaminho(r, 'pano', trapo, new Caminho([[LATERAIS[0], TOPO_LAT + 0.0005, ZF], [LATERAIS[0], TOPO_LAT + 0.0005, ZT]], { normal: [0, 1, 0] }), {
      inclina: 0, repouso: { desloca: [-0.15, 0.02, 0.3] }, saida: { desloca: [-0.15, 0.02, 0.3] },
    });
    // as duas juntas: uma pistola e uma espátula para cada lado da torneira (trilhas j0 e j1)
    const vemVai = { repouso: { desloca: [0.06, 0.16, 0.2] }, saida: { desloca: [-0.06, 0.16, 0.2] } };
    seguirCaminho(r, 'junta0', arma2, caminhoJunta(0), { inclina: 0.35, tomba: 0.5, afasta: 0.004, cabo: 'baixo', ...vemVai });
    const arma3 = pistola('pl700'); arma3.name = 'Pistola3'; raiz.add(arma3);
    // a junta da direita começa ao lado da torneira (x = 3,10): com inclinação negativa o corpo da
    // pistola vai na frente do bico (para +x), longe da torneira
    seguirCaminho(r, 'junta1', arma3, caminhoJunta(1), { inclina: -0.35, tomba: 0.72, afasta: 0.004, cabo: 'baixo', ...vemVai });
    const alisa2 = espatula(0.014, { corLamina: '#f1f1ee', corCabo: '#e6691d', comprimento: 0.05 }); alisa2.name = 'Alisa2'; raiz.add(alisa2);
    seguirCanto(r, 'alisa0', alisa, caminhoJunta(0), { largura: 0.014, inclina: 0.7, ...vemVai });
    // a da direita começa ao lado da torneira: deitada para a frente (inclinação negativa), com o
    // cabo para +x, longe dela
    seguirCanto(r, 'alisa1', alisa2, caminhoJunta(1), { largura: 0.014, inclina: -0.7, ...vemVai });
    for (const n of ['pistola', 'pano', 'junta0', 'junta1', 'alisa0', 'alisa1']) r.inicio(n + '.vis', 0);
    for (const [k, v] of Object.entries({ destaque: 0, faixa: 0, 'faixa.frente': 0, cura: 0 })) r.inicio(k, v);

    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('A bancada se apoia nas laterais do gabinete. O PL700 cola e também veda: serve para as duas coisas.').destaca(/Veda/).espera(5);
    r.legenda('Tem agarre imediato e é transparente.').destaca(/Agarre/).espera(3.6);

    r.etapa('aplicacao');
    r.tomada('frente', 1.6).legenda('Para colar, o PL700 vai nas bordas de cima das laterais.');
    r.vai('bancada.pos', [BASE[0], BASE[1] + SOBE, BASE[2]], 1.6).anima('destaque', 1, 0.8).espera(1.8).anima('destaque', 0, 0.6);
    r.tomada('lado_e', 1.4).legenda('As superfícies precisam estar firmes, limpas e livres de poeira, óleos e graxa.');
    chegar('pano'); r.vai('pano.s', 1, 2.2, reto); terminar('pano');
    r.legenda('Corte o bico em 45° e aplique um cordão em cada borda.');
    chegar('pistola');
    r.vai('pistola.s', sCordao[0][1], 2.6, reto);
    r.tomada('lado_d', 2.2).vai('pistola.s', sCordao[1][0], 2.2);
    r.vai('pistola.s', 1, 2.6, reto);
    terminar('pistola');
    r.tomada('frente', 1.4).legenda('Junte as partes e pressione até observar um espalhamento homogêneo. Dá para ajustar por até 10 minutos.');
    r.cura(0);
    r.vai('bancada.pos', [BASE[0], BASE[1] + FOLGA + 0.01, BASE[2]], 1.4).vai('bancada.pos', [BASE[0], BASE[1] + FOLGA, BASE[2]], 0.6).espera(0.8);
    r.tomada('junta_e', 1.6).legenda('Como selante, aplique um cordão contínuo na junta da bancada com a parede.');
    r.anima('faixa', 1, 0.5).anima('faixa.frente', 1, 1.6).espera(1.6).anima('faixa', 0, 0.5);
    chegar('junta0'); r.vai('junta0.s', 1, 3.2, reto); terminar('junta0');
    r.tomada('junta_d', 1.4);
    chegar('junta1'); r.vai('junta1.s', 1, 3.2, reto); terminar('junta1');
    r.legenda('Alinhe com uma espátula. Uma solução de água e detergente neutro facilita o alisamento.');
    chegar('alisa1'); r.vai('alisa1.s', 1, 2.6, reto); terminar('alisa1');
    r.tomada('junta_e', 1.4);
    chegar('alisa0'); r.vai('alisa0.s', 1, 2.6, reto); terminar('alisa0');
    r.legenda('Em 10 a 20 minutos o PL700 forma uma película.').cura(1).vai('cura', 1, 3);
    r.legenda('A cura total leva de 24 a 72 horas.').cura(2).vai('cura', 2, 3);

    r.etapa('resultado').tomada('geral', 1.6);
    r.legenda('Bancada colada no gabinete e junta vedada, com acabamento transparente.').espera(4);
    r.legenda('Agarre imediato; veda e cola, transparente.').destaca().espera(4.2);

    // ---- a cada quadro
    r.liga((v, t) => {
      matDestaque.opacity = 0.42 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      for (const d of destaques) d.visible = v('destaque') > 0.01;
      const s = v('pistola.s');
      let feito = 0;
      cordoes.forEach((m, i) => { const f = fracao(s, sCordao[i]); m.userData.mostrar(0, f); feito += f / 2; });
      arma.userData.apertar(feito);
      // achatamento: o vão entre a borda da lateral e a bancada é a subida do pivô em relação à
      // base; abaixo da altura do cordão, a altura passa a ser o vão e a largura cresce
      const vao = bancada.position.y - BASE[1];
      const k = Math.max(0.05, Math.min(1, vao / ALT));
      for (const m of cordoes) m.parent.scale.set(1 / k, k, 1);
      // juntas: cordão novo atrás do bico e filete alisado atrás da espátula
      juntas.forEach((j, i) => {
        const sj = v('junta' + i + '.s'), sa = v('alisa' + i + '.s');
        j.fresco.userData.mostrar(sa, sj);
        j.alisado.userData.mostrar(0, sa);
        j.faixa.userData.ajustar(v('faixa'), v('faixa.frente'), t);
      });
      arma2.userData.apertar(v('junta0.s'));
      arma3.userData.apertar(v('junta1.s'));
      pl.estado(v('cura'));
    });
  },
};
