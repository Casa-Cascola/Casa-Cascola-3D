// Não Mais Pregos: instalação de um módulo do painel ripado acústico da sala, sem pregos e sem furar.
// O painel ripado acústico é vendido em módulos prontos, com as ripas já presas no feltro (por
// exemplo 270 x 32 cm ou 240 x 60 cm), e é instalado colado na parede, módulo a módulo, conferindo
// o prumo com o nível. O módulo daqui tem 32 cm de largura e 2,40 m de altura (4 ripas).
// Roteiro baseado na ficha técnica do Não Mais Pregos (fonte/fichas.js e FichaTecnica/): superfícies
// firmes, limpas e secas; pistola aplicadora com o bico cortado em 45°; cordões na vertical; juntar e
// pressionar com firmeza, com até 10 minutos para ajustar (aqui, conferindo o prumo com o nível do
// Blender, nivel.blend); cura total de 24 a 72 horas; depois de seco, aceita pintura.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). O painel fica na parede da direita da sala
// (face no plano x = 4,85, voltada para -x). O módulo da demonstração é o da ponta, perto da janela
// (Sala_Painel_Modulo, separado do painel no sala.glb): feltro de x = 4,838 a 4,85 e ripas (3 x 4 cm)
// na frente, de x = 4,808 a 4,838; z de 2,52 a 2,84 e y de 0,13 a 2,53.
// O pivô fica no meio do verso do módulo (C). O módulo sai da parede, anda para o lado da janela
// (deixa à vista a faixa da parede em que vai ser colado), gira 180° em volta do eixo vertical (o
// verso fica virado para a sala), recebe os cordões e volta.
// Coordenadas locais do pivô (com o módulo no lugar): o verso é o plano x = 0 (normal +x, para a
// parede), a frente das ripas fica em x = -0,042, a altura é y (±1,20) e a largura é z (±0,16).
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo } from '../cordao.js';
import { pistola, pano, seguirCaminho, nivel, orientar } from '../pecas.js';
import { reto, limita } from '../motor.js';

const XP = 4.85;                          // face da parede
const C = [XP, 1.33, 2.68];               // meio do verso do módulo (o pivô da peça)
const MEIO = 1.20, MEIA_LARG = 0.16;      // meia altura e meia largura do módulo
const AFASTA = 0.30, SOBE = 0.02;         // quanto o módulo sai da parede (e sobe, para não raspar no rodapé)
const LADO = 0.40;                        // e quanto anda para +z (para a janela), deixando a parede à vista
const FOLGA = 0.0015;                     // espessura do adesivo depois de pressionado
const TORTA = 0.010;                      // o módulo volta fora do prumo (rad, em volta de X) e é ajustado
// Dois cordões verticais no verso, a 8 cm do meio (z local, com o módulo no lugar), de cima para
// baixo (y local). O de cima termina a 2,31 m do piso: mais alto, o corpo da pistola encostaria no teto.
const CORDOES = [-0.08, 0.08].map((z) => ({ z, y0: 0.96, y1: -1.06 }));
const LARG = 0.008, ALT = 0.007;          // cordão como sai do bico

export default {
  id: 'sala-ripado', produto: 'nao-mais-pregos', comodo: 'sala',
  titulo: 'Painel ripado',
  // As câmeras ficam do lado da sala (x < 4,3), olhando para o painel; os alvos ficam no ar, na
  // frente das ripas (x < 4,80): a barreira da câmera deixa transparente o que fica entre a câmera e o alvo
  tomadas: {
    geral: { camera: [3.05, 1.55, 3.30], alvo: [4.75, 1.25, 2.45], retrato: { camera: [2.9, 1.6, 3.45], alvo: [4.75, 1.3, 2.5] } },
    // Câmera como na gravação de um vídeo de demonstração: parada, sem acompanhar a ferramenta. O
    // módulo tem 2,40 m de altura; a câmera fica longe (a ~3,1 m, no fundo da sala) para ele caber
    // inteiro na coluna à direita do painel do Zeca (area: 'direita'), da parede ao piso. As tomadas
    // "longe" têm a mesma câmera: de uma para a outra ela só vira, como quem vira a cabeça
    // (cena.voar), para a parede, para o módulo ou para o verso dele.
    longeModulo: { camera: [1.65, 1.40, 1.95], alvo: [4.68, 1.28, 2.82] },
    // a faixa da parede em que o módulo vai ser colado (o módulo, fora, fica à direita dela)
    longeParede: { camera: [1.65, 1.40, 1.95], alvo: [4.84, 1.28, 2.68] },
    // o verso do módulo, virado para a sala (x = 4,55; cordões em z = 3,00 e 3,16)
    longeVerso: { camera: [1.65, 1.40, 1.95], alvo: [4.53, 1.28, 3.08] },
    // do lado da janela, de frente para a lateral da última ripa, onde fica o nível
    nivel: { camera: [4.45, 1.52, 3.22], alvo: [4.80, 1.48, 2.86] },
  },
  area: 'direita',
  luz: { pos: [3.95, 2.30, 3.40], alvo: [4.75, 1.30, 2.70], forca: 4, angulo: 1.05, exposicao: 0.92 },

  montar(ctx) {
    const { r, raiz } = ctx;
    const [CX, CY, CZ] = C;
    // ---- o módulo num pivô no meio do verso. Posições: na parede, fora (afastado, do lado da janela e
    // girado 180° em volta de Y, com o verso para a sala) e, no fim, colado (afastado FOLGA pelo adesivo)
    ctx.semAssar('Sala_Painel_Modulo');
    // O rack suspenso fica na frente da parte de baixo do módulo (z de 0,90 a 2,70, até 40 cm do piso):
    // o painel é instalado antes do rack, e na demonstração o rack (com o quebra-cabeça que fica em
    // cima dele) fica fora de cena
    ctx.esconde('Sala_Rack', 'Sala_Quadro_Papelao', 'Sala_Quadro_QuebraCabeca', 'Sala_Quadro_QuebraCabeca_Peca');
    const pivo = ctx.pivo(['Sala_Painel_Modulo'], C);
    const fora = [CX - AFASTA, CY + SOBE, CZ + LADO], colado = [CX - FOLGA, CY, CZ];
    r.objeto('modulo', pivo, { pos: C, rot: [0, 0, 0] });
    // ponto do verso (y e z locais; `sobe` metros para fora do verso) no mundo, com o módulo fora: o
    // giro de 180° em Y troca o sinal de x e de z em volta do pivô
    const noVersoFora = (y, z, sobe = 0) => [CX - AFASTA - 0.0004 - sobe, CY + SOBE + y, CZ + LADO - z];
    const naParede = (y, z) => [XP - 0.0005, CY + y, CZ + z];

    // ---- destaque laranja na frente do módulo (etapa "Por que usar")
    const matDestaque = new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(MEIA_LARG * 2, MEIO * 2), matDestaque);
    destaque.rotation.y = -Math.PI / 2; destaque.position.set(4.8065, CY, CZ);
    destaque.renderOrder = 3; destaque.name = 'Destaque';
    raiz.add(destaque);

    // ---- o adesivo: cordões verticais no verso (no feltro), filhos do pivô. A malha de cada um vai de
    // y0 (em cima) para y1 (embaixo) e aparece atrás do bico. A escala achata o cordão quando o módulo
    // é pressionado (x local = altura do cordão, z local = largura).
    const cola = ctx.materia('nao-mais-pregos');
    const cordoes = CORDOES.map(({ z, y0, y1 }, i) => {
      const g = new THREE.Group();
      g.position.set(0.0004, 0, z);
      const m = criarCordao(new Caminho([[0, y0, 0], [0, y1, 0]], { normal: [1, 0, 0] }), perfilRedondo(LARG, ALT), cola.mat, { passo: 0.004, pontas: 'cupula', variacao: 0.07, ondula: 0.05, semente: 31 + i });
      g.add(m);
      pivo.add(g);
      return { g, m, desce: i % 2 === 0 };
    });

    // ---- caminho da ponta do bico (no mundo, com o módulo fora e girado): desce o primeiro cordão a ALT
    // do verso, afasta 5 cm, vai pelo ar até o pé do segundo e sobe por ele
    const pontos = [], inicios = [];
    CORDOES.forEach(({ z, y0, y1 }, i) => {
      const [a, b] = i % 2 === 0 ? [y0, y1] : [y1, y0];
      const ini = noVersoFora(a, z, ALT), fim = noVersoFora(b, z, ALT);
      if (i > 0) {
        const ant = pontos[pontos.length - 1];
        pontos.push([ant[0] - 0.05, ant[1], ant[2]], [ini[0] - 0.05, ini[1], ini[2]]);
      }
      inicios.push(pontos.length);
      pontos.push(ini, fim);
    });
    const caminho = new Caminho(pontos, { normal: [-1, 0, 0] });
    const sCordao = inicios.map((k) => [k, k + 1].map((j) => caminho.acum[j] / caminho.comprimento));
    const fracao = (s, [s0, s1]) => limita((s - s0) / (s1 - s0));

    // ---- ferramentas
    // panos: flanela amarela (aparece contra a parede branca e o feltro escuro)
    const arma = pistola('nao-mais-pregos'), trapoParede = pano('#d9a021', 0.045), trapo = pano('#d9a021', 0.045);
    arma.name = 'Pistola'; trapoParede.name = 'PanoParede'; trapo.name = 'Pano';
    raiz.add(arma, trapoParede, trapo);
    // Pistola com pose fixa: eixo (do bico para o cabo) a 32° da normal do verso (-x), inclinado para
    // cima; o corpo vem atrás da ponta. O cabo fica para baixo, na direção do chão.
    // (A 45°, no alto do cordão, o corpo e a haste chegavam ao teto.)
    seguirCaminho(r, 'pistola', arma, caminho, {
      fixo: { eixo: [-0.85, 0.53, 0], lado: [0, -1, 0] },
      repouso: { desloca: [-0.30, 0.0, 0.25] }, saida: { desloca: [-0.30, 0.05, 0.3] },
    });
    // pano seco: primeiro na faixa da parede em que o módulo vai ser colado (duas passadas, descendo e
    // subindo); depois no verso do módulo, do mesmo jeito
    const passadas = (ponto) => new Caminho([ponto(MEIO - 0.08, -0.08), ponto(-MEIO + 0.08, -0.08), ponto(-MEIO + 0.08, 0.08), ponto(MEIO - 0.08, 0.08)], { normal: [-1, 0, 0] });
    seguirCaminho(r, 'parede', trapoParede, passadas(naParede), {
      inclina: 0, repouso: { desloca: [-0.2, 0.15, -0.2] }, saida: { desloca: [-0.2, 0.1, -0.25] },
    });
    seguirCaminho(r, 'pano', trapo, passadas((y, z) => noVersoFora(y, z)), {
      inclina: 0, repouso: { desloca: [-0.2, 0.15, -0.2] }, saida: { desloca: [-0.2, 0.1, -0.25] },
    });
    // ---- nível do Blender: encostado na lateral de fora da última ripa (z = +0,14 do pivô; o feltro
    // passa 2 cm dela, mas fica atrás do nível), de pé, com o visor vertical (o de prumo) virado para a
    // sala. Filho do pivô: inclina junto com o módulo.
    const regua = nivel();
    regua.name = 'Nivel';
    const apoio = new THREE.Group();
    apoio.add(regua);
    pivo.add(apoio);
    orientar(regua, new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0));   // altura para +z, comprimento em y, espessura em x
    const NIVEL_EM = new THREE.Vector3(-0.027, 0.18, 0.14 + 0.0003);
    r.inicio('nivel', 0);

    for (const n of ['pistola', 'parede', 'pano']) r.inicio(n + '.vis', 0);
    for (const [k, v] of Object.entries({ cura: 0, destaque: 0 })) r.inicio(k, v);
    const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
    const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);
    // Pano: desce numa passada, atravessa 16 cm e sobe na outra (s de 0 a 1, velocidade constante)
    const DUR_PASSADA = 3.2;
    const passar = (nome) => r.vai(nome + '.s', 1, DUR_PASSADA, reto);

    // ---- roteiro
    r.etapa('porque').tomada('geral', 0.01).anima('destaque', 1, 1);
    r.legenda('O painel ripado acústico vem em módulos prontos, com as ripas já presas no feltro.').espera(4.4);
    r.legenda('Cada módulo é colado direto na parede: sem prego, sem parafuso e sem furar.').destaca(/prego/).espera(4.4);
    r.tomada('longeModulo', 2.4);
    r.legenda('O Não Mais Pregos tem agarre imediato: o módulo fica no lugar assim que é pressionado.').destaca(/Agarre/).espera(4.8);
    r.legenda('A instalação é rápida e sem esforço, e ele suporta até 700 kg em 10 cm².').destaca(/Instalação/, /700/).espera(4.8);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    // a câmera já está no fundo da sala (desde "Por que usar") e, até o módulo voltar para a parede, só vira
    r.legenda('As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.');
    r.vai('modulo.pos', [CX - AFASTA * 0.6, CY + SOBE * 0.5, CZ], 0.9).vai('modulo.pos', [CX - AFASTA, CY + SOBE, CZ], 0.5).vai('modulo.pos', fora, 0.9);
    r.tomada('longeParede', 1.4);
    chegar('parede'); passar('parede'); terminar('parede');
    r.vai('modulo.rot', [0, Math.PI, 0], 1.4).tomada('longeVerso', 1.6);
    chegar('pano'); passar('pano'); terminar('pano');
    r.legenda('Corte o bico em 45° e aplique o Não Mais Pregos com a pistola, em cordões na vertical.');
    chegar('pistola');
    // cordão 1 desce, cordão 2 sobe, com a câmera parada mostrando o módulo inteiro
    const DUR_CORDAO = 3.2, PULO = 0.6;
    r.vai('pistola.s', sCordao[0][1], DUR_CORDAO, reto).vai('pistola.s', sCordao[1][0], PULO);
    r.vai('pistola.s', sCordao[1][1], DUR_CORDAO, reto);
    terminar('pistola');
    r.espera(0.6).tomada('longeModulo', 1.6).legenda('Junte as partes e pressione com firmeza.');
    r.cura(0);
    r.vai('modulo.rot', [TORTA, 0, 0], 1.4).vai('modulo.pos', [CX - AFASTA, CY, CZ], 0.9).vai('modulo.pos', [CX - 0.06, CY, CZ], 0.7);
    r.vai('modulo.pos', [CX - FOLGA - ALT * 0.6, CY, CZ], 0.5).vai('modulo.pos', colado, 0.4).espera(0.6);
    // prumo: a câmera vai para o lado da janela, onde se vê a bolha; o nível chega, a bolha mostra o
    // módulo torto, o módulo é endireitado e o nível sai
    r.tomada('nivel', 2.0).legenda('Dá para ajustar a posição em até 10 minutos: confira o prumo com o nível.');
    r.espera(0.6).vai('nivel', 1, 1.0).espera(0.8).vai('modulo.rot', [0, 0, 0], 1.6).espera(1.0).vai('nivel', 0, 0.9);
    // depois do prumo a câmera se afasta uma vez, para a vista geral, e fica nela até o fim
    r.tomada('geral', 2.2);
    r.legenda('Depois de 10 minutos ele começa a endurecer. Em 24 horas, a colagem resiste de 50 a 70 kgf/cm².').cura(1).vai('cura', 1, 3.6);
    r.legenda('A cura total leva de 24 a 72 horas. Depois de seco, aceita pintura.').cura(2).vai('cura', 2, 3.6);

    r.etapa('resultado');
    r.legenda('Módulo firme e no prumo, sem pregos e sem furos na parede.').espera(4);
    r.legenda('Agarre imediato, instalação rápida e sem pregos nem parafusos.').destaca().espera(4.4);

    // ---- a cada quadro
    const desliga = new THREE.Vector3(-0.08, 0.06, 0.22);       // de onde o nível chega (no pivô)
    r.liga((v, t) => {
      matDestaque.opacity = 0.38 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // fora do prumo, o módulo gira em volta do canto de baixo do lado do painel (z = -0,16), que
      // fica encostado no módulo vizinho: sem isso, o canto de baixo entraria no vizinho
      const inclina = v('modulo.rot')[0];
      // e sobe o suficiente para o canto de baixo do outro lado não entrar no rodapé
      if (inclina > 0) {
        pivo.position.z += MEIO * Math.sin(inclina) - MEIA_LARG * (1 - Math.cos(inclina));
        pivo.position.y += MEIA_LARG * Math.sin(inclina) + MEIO * (1 - Math.cos(inclina)) + 0.0003;
      }
      // cordões: cada um aparece conforme a ponta do bico passa (o primeiro de cima para baixo, o
      // segundo de baixo para cima)
      const s = v('pistola.s');
      let feito = 0;
      cordoes.forEach(({ m, desce }, i) => {
        const f = fracao(s, sCordao[i]);
        if (desce) m.userData.mostrar(0, f); else m.userData.mostrar(1 - f, 1);
        feito += f / cordoes.length;
      });
      arma.userData.apertar(feito);
      // achatamento: com o módulo de frente para a parede (giro em Y perto de 0), o vão entre o verso e
      // a parede é XP − x do pivô; abaixo da altura do cordão, a altura vira o vão e a largura cresce
      const giro = Math.abs(v('modulo.rot')[1]);
      const vao = giro < 0.05 ? XP - pivo.position.x : ALT;
      const k = Math.max(0.05, Math.min(1, vao / ALT));
      for (const { g } of cordoes) g.scale.set(k, 1, 1 / k);
      // nível: encosta na lateral da ripa (e sai) e a bolha do prumo anda com a inclinação do módulo
      const en = v('nivel');
      regua.visible = en > 0.001;
      apoio.position.copy(NIVEL_EM).addScaledVector(desliga, 1 - en);
      regua.userData.bolhas(0, -inclina * 0.55);
      cola.estado(v('cura'));
    });
  },
};
