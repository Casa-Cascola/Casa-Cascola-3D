// Montador de demonstrações de vedação com selante acrílico em cartucho (pistola) num canto reto
// entre duas superfícies (a junta): faixa laranja mostrando a junta; pano limpando; fita crepe
// (opcional) protegendo uma das superfícies; cordão contínuo com a pistola; acabamento com a
// espátula de ponta arredondada (espatula_acabamento.blend); fita retirada antes da película; cura.
// Usado por sala-rodape-cordao.js, sala-batente-acabamentos.js e sala-batente-portas.js.
// Os passos seguem as fichas técnicas do Acabamentos e do Portas & Janelas (as duas têm o mesmo
// modo de aplicação).
//
// Sistema de coordenadas: o da casa (metros, Y para cima).
// A junta é uma reta de `de` até `ate`. `normal` é a normal da superfície A (a do lado "n"); a
// normal da superfície B é b = t × n, com t = direção de `de` para `ate`. Por isso o sentido da junta
// importa: escolha `de` e `ate` para que t × n aponte para fora da superfície B.
// Os cordões e a fita usam o perfil do cordao.js: largura ao longo de b e altura ao longo de n.
//
// Parâmetros (objeto `p`):
//   id, produto, titulo, tomadas, luz     iguais aos de qualquer demonstração. Basta a tomada
//                                        geral: trecho sai da junta (tomadasDaJunta) e pode ser
//                                        trocado passando-o aqui
//   area         (opcional) 'direita': a cena põe a imagem na coluna à direita do painel (junta em pé)
//   vista        (opcional) { trecho }: pesos { n, b, t } da direção da câmera a partir do canto
//                (padrão: a bissetriz), distância `dist` em metros (padrão 1,3), `centro` (ponto da
//                junta no alvo, de 0 a 1, padrão 0,5), `alvo` (deslocamento [x, y, z] do alvo, para
//                centrar a junta e a ferramenta no quadro) e `retrato` (quantas vezes mais longe no
//                celular em pé, padrão 2,1). Junta longa: `cabeca` { dist, de, ate } (ver tomadasDaJunta)
//   junta        { de, ate, normal }
//   fita         (opcional) { superficie: 'n' ou 'b', largura, folga }: uma tira de fita crepe na
//                superfície escolhida, a `folga` metros do canto
//   cordao       [largura, altura] do cordão como sai do bico
//   alisado      [perna em b, perna em n] do filete côncavo deixado pela espátula
//   apoio        [peso de n, peso de b]: plano em que a pistola fica (padrão [1, 1], a bissetriz do
//                canto, como se aplica). Com mais peso numa superfície, ela fica mais de frente para ela
//   inclinaPistola, giraPistola, inclinaEspatula   ângulos (radianos) das ferramentas: quanto se
//                deitam para trás do movimento (pistola: padrão 45°) e quanto a pistola gira no eixo
//   repouso      { pistola, espatula, pano } deslocamentos [x, y, z] de onde as ferramentas entram
//                e saem (no mundo, a partir do começo/fim da junta)
//   textos       { porque: [[legenda, ...padrões]], resultado: [[legenda, ...padrões]] }
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo, perfilCantoAlto, perfilFita, deslocar, faixaDaJunta, sombraDoCordao } from '../cordao.js';
import { pistola, pano, PANO, seguirCaminho, rolinhoFita, pontaPuxada, materialFita, orientar, espatulaAcabamento, sobraDaEspatula, fundoNaDirecao } from '../pecas.js';
import { reto, mistura, limita } from '../motor.js';

// Tomadas a partir da junta, pensadas como na gravação de um vídeo de demonstração: a câmera fica
// parada e longe o bastante para a junta inteira caber no quadro; quem se mexe é a ferramenta, que
// atravessa o quadro. Não há aproximação nem plano de detalhe durante os passos (ir e voltar de um
// close a cada passo cansa e esconde o resto da peça).
//   trecho       plano em 3/4 que mostra a junta inteira, como uma linha diagonal no quadro. A câmera
//                vai da geral para ele uma vez só, devagar, na etapa "Por que usar", e fica parada
//                até o fim da cura: todos os passos (pano, fita, cordão, espátula, tirar a fita)
//                acontecem nele
// O alvo fica na junta (1 cm para fora do canto, na bissetriz): a cena põe o alvo no meio da área
// livre da tela. A câmera fica na direção n·pn + b·pb + t·pt (pesos de `vista`).
export function tomadasDaJunta(junta, vista = {}) {
  const V = (a) => new THREE.Vector3(...a);
  const de = V(junta.de), ate = V(junta.ate), n = V(junta.normal).normalize();
  const t = ate.clone().sub(de).normalize(), b = new THREE.Vector3().crossVectors(t, n).normalize();
  const bis = n.clone().add(b).normalize();
  const direcao = (v = {}) => n.clone().multiplyScalar(v.n ?? 1).addScaledVector(b, v.b ?? 1).addScaledVector(t, v.t ?? 0).normalize();
  // `retrato`: no celular em pé a imagem é estreita, então a câmera fica `retrato` vezes mais longe
  // para caber a junta inteira no quadro parado
  const tomada = (ponto, dist, d, retrato = 1) => {
    const alvo = ponto.clone().addScaledVector(bis, 0.01);
    const r = (v) => v.toArray().map((x) => Math.round(x * 1000) / 1000);
    const t = { camera: r(alvo.clone().addScaledVector(d, dist)), alvo: r(alvo) };
    if (retrato !== 1) t.retrato = { camera: r(alvo.clone().addScaledVector(d, dist * retrato)), alvo: r(alvo) };
    return t;
  };
  const meio = de.clone().lerp(ate, vista.trecho?.centro ?? 0.5).add(V(vista.trecho?.alvo ?? [0, 0, 0]));
  const tomadas = { trecho: tomada(meio, vista.trecho?.dist ?? 1.3, direcao(vista.trecho), vista.trecho?.retrato ?? 2.1) };
  // Junta longa (vista.cabeca = { dist, de, ate }): de longe ela cabe inteira, mas a ferramenta fica
  // pequena demais. Os passos ficam numa câmera mais perto (a `dist` metros do meio da junta), parada
  // no mesmo lugar, que olha para o ponto `de` (fração da junta, perto do começo) ou para o ponto
  // `ate` (perto do fim): de um para o outro a câmera só gira, como quem vira a cabeça (cena.voar).
  const k = vista.cabeca;
  if (k) {
    const pos = meio.clone().addScaledVector(bis, 0.01).addScaledVector(direcao(vista.trecho), k.dist);
    const olha = (f) => { const t = tomada(de.clone().lerp(ate, f), 0, direcao(vista.trecho)); t.camera = pos.toArray().map((x) => Math.round(x * 1000) / 1000); return t; };
    tomadas.cabecaDe = olha(k.de);
    tomadas.cabecaAte = olha(k.ate);
  }
  return tomadas;
}

export function demoDeSelante(p) {
  return {
    id: p.id, produto: p.produto, comodo: p.comodo || 'sala', titulo: p.titulo, area: p.area,
    tomadas: { ...tomadasDaJunta(p.junta, p.vista), ...p.tomadas }, luz: p.luz,
    montar(ctx) {
      const { r, raiz } = ctx;
      const V = (a) => new THREE.Vector3(...a);
      // peças do cômodo que aparecem no quadro na frente do alvo (a folha da porta aberta): marcadas, a
      // câmera não as deixa transparentes
      for (const nome of p.visiveis || []) ctx.pega(nome);
      const de = V(p.junta.de), ate = V(p.junta.ate), n = V(p.junta.normal).normalize();
      const t = ate.clone().sub(de).normalize(), b = new THREE.Vector3().crossVectors(t, n).normalize();
      const bis = n.clone().add(b).normalize();                 // para fora do canto, entre as duas superfícies
      const fio = b.clone().sub(n).normalize();                 // atravessado no canto, de uma superfície à outra
      const junta = new Caminho([p.junta.de, p.junta.ate], { normal: p.junta.normal });
      const L = junta.comprimento;

      // ---- faixa laranja na junta (só na etapa "Por que usar")
      const faixa = faixaDaJunta(junta, { lado: 0.03, alto: 0.03 });
      raiz.add(faixa);

      // ---- fita crepe: uma tira na superfície pedida, a `folga` do canto. Na superfície A (normal n)
      // ela se afasta do canto ao longo de b; na B (normal b), ao longo de n.
      let fita = null;
      if (p.fita) {
        const naA = p.fita.superficie !== 'b', normalFita = naA ? n : b, afasta = naA ? b : n;
        const meio = p.fita.folga + p.fita.largura / 2;
        const a0 = de.clone().addScaledVector(afasta, meio).addScaledVector(normalFita, 0.0004);
        const a1 = ate.clone().addScaledVector(afasta, meio).addScaledVector(normalFita, 0.0004);
        const cam = new Caminho([a0.toArray(), a1.toArray()], { normal: normalFita.toArray() });
        const malha = criarCordao(cam, perfilFita(p.fita.largura, 0.0002), materialFita(), { ladrilho: 0.05 });
        malha.castShadow = false; malha.name = 'Fita';
        const rolo = rolinhoFita(p.fita.largura), ponta = pontaPuxada(p.fita.largura);
        rolo.name = 'RoloFita'; ponta.name = 'PontaFita';
        raiz.add(malha, rolo, ponta);
        fita = { cam, malha, rolo, ponta, normal: normalFita };
      }

      // ---- o selante: como sai do bico (encostado na superfície B) e depois do acabamento (filete côncavo)
      const sel = ctx.materia(p.produto);
      const [LARG, ALT] = p.cordao || [0.0075, 0.0055];
      const fresco = criarCordao(junta, deslocar(perfilRedondo(LARG, ALT, 12), LARG * 0.42), sel.mat, { passo: 0.0015, pontas: 'cupula', variacao: 0.06, ondula: 0.018, semente: p.semente || 7 });
      const [PB, PN] = p.alisado || [0.0062, 0.0062];
      const alisado = criarCordao(junta, perfilCantoAlto(PB, PN), sel.mat, { pontas: 'corte' });
      fresco.name = 'CordaoFresco'; alisado.name = 'CordaoAlisado';
      // sombra de contato nas duas superfícies: mais larga no cordão fresco, estreita no filete alisado
      const sombraFresco = sombraDoCordao(junta, { lado: LARG + 0.007, alto: ALT + 0.007 });
      const sombraAlisado = sombraDoCordao(junta, { lado: PB + 0.005, alto: PN + 0.005, miolo: PB / (PB + 0.005) });
      raiz.add(fresco, alisado, sombraFresco, sombraAlisado);

      // ---- ferramentas
      // pano: flanela amarela (aparece contra a parede e os acabamentos brancos)
      const TAM_PANO = 0.028, trapo = pano('#d9a021', TAM_PANO, { quina: true }), arma = pistola(p.produto), alisa = espatulaAcabamento();
      trapo.name = 'Pano'; arma.name = 'Pistola'; alisa.name = 'Espatula';
      raiz.add(trapo, arma, alisa);
      const rep = p.repouso || {};
      // caminho paralelo à junta, deslocado `dn` metros ao longo de n e `db` ao longo de b
      const paralelo = (dn, db, enc = 0) => new Caminho([
        de.clone().addScaledVector(n, dn).addScaledVector(b, db).addScaledVector(t, enc).toArray(),
        ate.clone().addScaledVector(n, dn).addScaledVector(b, db).addScaledVector(t, -enc).toArray(),
      ], { normal: p.junta.normal });
      // Pistola como se aplica de verdade (Home Depot, Angi, True Value: pistola a 45° com a junta,
      // bico no meio da junta; JLC e West Fraser: empurrar o cordão, que força o selante para dentro
      // da junta e tira as bolhas): o eixo (do bico para o cabo) fica no plano da bissetriz do canto
      // (`apoio` = [peso de n, peso de b], padrão [1, 1]: a meio caminho entre as duas superfícies) e
      // a 45° da junta, com o corpo atrás do bico (a pistola empurra o cordão; o cabo sai para fora do
      // canto). O cabo fica sempre para baixo, na direção do chão, como se segura a pistola (`ladoP`: o
      // "para baixo" do mundo sem a parte ao longo do eixo). O bico corre com a ponta 3,2 mm afastada de
      // cada superfície (raio da ponta: 2,2 mm).
      const [wn, wb] = p.apoio || [1, 1];
      const base = n.clone().multiplyScalar(wn).addScaledVector(b, wb).normalize();
      const ip = p.inclinaPistola ?? Math.PI / 4;
      const eixoP = base.clone().multiplyScalar(Math.cos(ip)).addScaledVector(t, -Math.sin(ip)).normalize();
      const ladoP = new THREE.Vector3(0, -1, 0).addScaledVector(eixoP, eixoP.y).normalize();
      if (p.giraPistola) ladoP.applyAxisAngle(eixoP, p.giraPistola);
      seguirCaminho(r, 'pistola', arma, paralelo(0.0032, 0.0032), {
        fixo: { eixo: eixoP.toArray(), lado: ladoP.toArray() },
        repouso: rep.pistola ? { desloca: rep.pistola } : { recua: 0.25 }, saida: rep.pistolaSaida ? { desloca: rep.pistolaSaida } : { recua: 0.3 },
      });
      // espátula (alisador de juntas, espatula_acabamento.blend): o canto de raio 6 mm entra no canto da
      // junta e as duas arestas desse canto (a 90° uma da outra) ficam deitadas cada uma numa superfície,
      // como se usa o alisador de verdade. A placa se inclina para trás do movimento girando em volta
      // da aresta que fica na superfície B: a aresta da superfície A (normal n) vai para fora do canto
      // ao longo de b e se deita para trás (-t) pelo ângulo `inclinaEspatula`; a da superfície B vai
      // para fora ao longo de n. Assim as duas arestas continuam encostadas (com a placa reta, em ângulo
      // com o canto, só o canto encostava e o resto da placa entrava na parede).
      // No modelo, a aresta do canto de trabalho que vai para o canto da direita (chanfro) é
      // (+X, +Y)/√2 e a que vai para o canto da esquerda é (-X, +Y)/√2; eixo = +Y, lado = +Z (a
      // normal da placa).
      const ie = p.inclinaEspatula ?? 0.5;
      const arestaA = b.clone().multiplyScalar(Math.cos(ie)).addScaledVector(t, -Math.sin(ie)).normalize();   // na superfície A
      const arestaB = n.clone();                                                                            // na superfície B
      const eixoE = arestaA.clone().add(arestaB).normalize();
      const xE = arestaA.clone().sub(arestaB).normalize();
      const ladoE = new THREE.Vector3().crossVectors(xE, eixoE).normalize();
      orientar(alisa, eixoE, ladoE);
      const quatE = alisa.quaternion.clone();
      const dnE = fundoNaDirecao(alisa, quatE, n.toArray()) + 0.0003, dbE = fundoNaDirecao(alisa, quatE, b.toArray()) + 0.0003;
      // (fundoNaDirecao acha o ponto da placa mais fundo em cada direção: são as duas arestas deitadas,
      // que ficam a 0,3 mm das superfícies; o canto arredondado fica no canto da junta)
      seguirCaminho(r, 'espatula', alisa, paralelo(dnE, dbE), {
        fixo: { eixo: eixoE.toArray(), lado: ladoE.toArray() },
        repouso: rep.espatula ? { desloca: rep.espatula } : { recua: 0.2 }, saida: rep.espatulaSaida ? { desloca: rep.espatulaSaida } : { recua: 0.25 },
      });
      sobraDaEspatula(alisa, sel.mat);
      // pano de pé sobre a dobra, encostado no canto pela bissetriz, de uma ponta à outra da junta: a
      // dobra fica a 0,3 mm das duas superfícies (afastamentos achados pela malha do pano). O caminho
      // começa e termina meio pano (mais 2 mm) para dentro das pontas da junta: o pano não passa delas
      const quatPano = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(bis.clone().cross(t).normalize(), bis, t));
      const dnP = fundoNaDirecao(trapo, quatPano, n.toArray()) + 0.0003, dbP = fundoNaDirecao(trapo, quatPano, b.toArray()) + 0.0003;
      seguirCaminho(r, 'pano', trapo, paralelo(dnP, dbP, PANO.meio * TAM_PANO / 0.03 + 0.002), {
        fixo: { eixo: bis.toArray(), lado: t.toArray() },
        // chega e sai pela linha da junta (antes do começo e depois do fim, um pouco para fora do canto),
        // e não pela frente, na direção da câmera
        repouso: rep.pano ? { desloca: rep.pano } : { desloca: t.clone().multiplyScalar(-0.22).addScaledVector(bis, 0.06).toArray() },
        saida: rep.panoSaida ? { desloca: rep.panoSaida } : { desloca: t.clone().multiplyScalar(0.22).addScaledVector(bis, 0.06).toArray() },
      });
      for (const nome of ['pano', 'pistola', 'espatula']) r.inicio(nome + '.vis', 0);
      for (const [k, v] of Object.entries({ cura: 0, fita: 0, tira: 0, rolo: 0, faixa: 0, 'faixa.frente': 0 })) r.inicio(k, v);

      const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
      const terminar = (nome) => r.vai(nome + '.recuo', nome === 'pistola' ? 0.03 : 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);
      // cada passo acontece no plano `trecho`, com a câmera parada: a ferramenta chega, atravessa o
      // quadro e sai
      // Junta longa (vista.cabeca): a ferramenta chega com a câmera olhando para o começo da junta;
      // quando ela passa de 35% do caminho, a câmera vira devagar para o fim (sem sair do lugar).
      // A tira de fita anda ao contrário (do fim para o começo) e a câmera vira de volta com ela.
      const cabeca = !!p.vista?.cabeca;
      const VIRA = 0.35;
      const percorrer = (nome, dur) => {
        if (cabeca) r.tomada('cabecaDe', 1.6);
        chegar(nome);
        r.espera(0.15);
        if (cabeca) r.vai(nome + '.s', VIRA, dur * VIRA, reto).tomada('cabecaAte', Math.max(2.0, dur * 0.5)).vai(nome + '.s', 1, dur * (1 - VIRA), reto);
        else r.vai(nome + '.s', 1, dur, reto);
        terminar(nome);
      };
      const durCordao = Math.max(3.2, L * 3.6), durAlisa = Math.max(2.6, L * 2.6);

      // ---- roteiro
      r.etapa('porque').tomada('geral', 0.01);
      const tx = p.textos;
      tx.porque.forEach(([texto, ...padroes], i) => {
        r.legenda(texto);
        if (padroes.length) r.destaca(...padroes);
        if (i === 0) { r.anima('faixa', 1, 0.5).anima('faixa.frente', 1, 2.4).espera(3.4); r.tomada('trecho', 2.2); }
        r.espera(i === 0 ? 1.4 : 4.6);
      });

      r.etapa('aplicacao').anima('faixa', 0, 0.6);
      r.legenda('Limpe a junta com álcool isopropílico ou acetona: ela precisa estar firme, limpa e seca, sem poeira, óleo ou graxa.');
      percorrer('pano', Math.max(2.2, L * 1.6));
      if (fita) {
        r.legenda('Para um acabamento reto, proteja o contorno com fita crepe.');
        // rolo: 0 -> 1 chega na ponta da tira; 1 -> 2 cola a tira; 2 -> 3 sai
        const durFita = Math.max(1.6, L * 1.4);
        if (cabeca) r.tomada('cabecaDe', 1.6);
        r.vai('rolo', 1, 0.6).anima('fita', 1, durFita, reto);
        if (cabeca) r.vai('rolo', 1 + VIRA, durFita * VIRA, reto).tomada('cabecaAte', Math.max(2.0, durFita * 0.5)).vai('rolo', 2, durFita * (1 - VIRA), reto);
        else r.vai('rolo', 2, durFita, reto);
        r.vai('rolo', 3, 0.5);
      }
      r.legenda('Corte o bico na diagonal (45°) e aplique o selante em um cordão contínuo. A junta pode ter até 5 mm.');
      percorrer('pistola', durCordao);
      r.legenda('Faça o acabamento com uma espátula de ponta arredondada, em até 12 minutos.');
      percorrer('espatula', durAlisa);
      if (fita) {
        // a tira sai do fim para o começo
        const durTira = Math.max(1.4, L * 1.2);
        r.legenda('Retire a fita crepe antes de formar a película. O excesso sai na hora, com água e sabão ou álcool etílico.');
        r.espera(0.3);
        if (cabeca) r.vai('tira', VIRA, durTira * VIRA, reto).tomada('cabecaDe', Math.max(2.0, durTira * 0.5)).vai('tira', 1, durTira * (1 - VIRA), reto);
        else r.vai('tira', 1, durTira, reto);
        r.espera(0.3);
      } else {
        r.legenda('O excesso sai na hora, com água e sabão ou álcool etílico. Depois de curado, só sai raspando.').espera(3.6);
      }
      // na junta longa, a cura é vista de longe, com a junta inteira no quadro (a câmera se afasta uma vez)
      if (cabeca) r.tomada('trecho', 2.2);
      r.legenda('Em 20 a 25 minutos o selante forma uma película.');
      r.cura(0).vai('cura', 1, 3.2);
      r.legenda('Em superfícies porosas, ele cura 2,5 mm a cada 24 horas. A cura total leva de 24 a 72 horas.');
      r.cura(1).vai('cura', 1.6, 3.2);
      r.legenda('Depois de curado, aceita pintura. Não pinte com o selante ainda úmido.');
      r.cura(2).vai('cura', 2, 3.2);

      r.etapa('resultado').tomada('geral', 2.2);
      tx.resultado.forEach(([texto, ...padroes], i) => {
        r.legenda(texto);
        if (i === tx.resultado.length - 1) r.destaca(); else if (padroes.length) r.destaca(...padroes);
        r.espera(4.4);
      });

      // ---- a cada quadro
      const q = {}, nn = new THREE.Vector3(), tt = new THREE.Vector3();
      // rolo (ou ponta puxada) no ponto s da tira, `sobe` metros acima dela
      const naFita = (obj, s, sobe = 0) => {
        fita.cam.em(s, q);
        obj.position.copy(q.p).addScaledVector(q.n, sobe);
        orientar(obj, nn.copy(q.n), tt.copy(q.t));
      };
      r.liga((v, tempo) => {
        faixa.userData.ajustar(v('faixa'), v('faixa.frente'), tempo);
        if (fita) {
          const k = v('fita'), tira = v('tira'), fr = v('rolo');
          // a tira aparece atrás do rolo; sai do fim para o começo quando é puxada
          fita.malha.userData.mostrar(0, k * (1 - tira));
          fita.rolo.visible = fr > 0.01 && fr < 2.99;
          if (fita.rolo.visible) {
            const beira = Math.max(0.02, 0.04 / L), lim = (x) => mistura(beira, 1 - beira, x);   // o rolo (4,6 cm de raio) não passa das pontas da junta
            if (fr <= 1) naFita(fita.rolo, lim(0), 0.06 * (1 - fr));
            else if (fr <= 2) naFita(fita.rolo, lim(k), 0);
            else naFita(fita.rolo, lim(1), 0.06 * (fr - 2) * 2);
            fita.rolo.userData.girar(-k * L * 30);
          }
          fita.ponta.visible = tira > 0 && tira < 1;
          if (fita.ponta.visible) naFita(fita.ponta, 1 - tira);
        }
        // cordão novo atrás do bico; filete alisado atrás da espátula (o fresco some onde ela passou)
        const s = v('pistola.s'), a = v('espatula.s');
        fresco.userData.mostrar(a, s); sombraFresco.userData.mostrar(a, s);
        alisado.userData.mostrar(0, a); sombraAlisado.userData.mostrar(0, a, 0.24);
        alisa.userData.sobra(limita(a * L / 0.5));                // meio metro de junta enche o rolinho
        sel.estado(v('cura'));
        arma.userData.apertar(s);
      });
    },
  };
}
