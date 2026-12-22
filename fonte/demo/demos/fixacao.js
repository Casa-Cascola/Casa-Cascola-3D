// Montador de demonstrações de fixação na parede com adesivo de montagem em cartucho (pistola):
// a peça sai da parede, gira 180° em volta do eixo vertical e mostra o verso; o pano limpa o
// verso; a pistola aplica cordões verticais ou pontos; a peça volta, é pressionada (o adesivo
// achata); o excesso que sai pela borda é tirado com pano umedecido com álcool; cura.
// Usado por banheiro-porta-toalha.js e banheiro-saboneteira.js.
//
// Sistema de coordenadas: o da casa (metros, Y para cima). A parede é um plano z = constante;
// `normal` (+1 ou -1) é o sinal de z do lado de dentro do cômodo, para onde a peça sai.
//
// Parâmetros (objeto `p`):
//   id, produto, titulo, tomadas, luz            iguais aos de qualquer demonstração
//   pecas        nomes dos objetos do cômodo que saem juntos (a peça e as placas de fixação)
//   centro       [x, y, z] ponto do verso da peça, no plano da parede, em volta do qual ela gira
//   normal       +1 ou -1 (sinal de z do lado de dentro)
//   afasta       metros que a peça sai antes de girar (maior que a metade da largura dela)
//   folga        espessura final do adesivo entre o verso e a parede (metros)
//   parede       z da face da parede (azulejo), quando é diferente do z do verso em `centro`
//   cordoes      [{ x, y0, y1 }] cordões no verso, em coordenadas da peça (x para o lado, y para
//                cima, origem no centro); um cordão curto (y1 - y0 < 1 cm) vira um ponto
//   perfil       [largura, altura] do cordão como sai do bico
//   excesso      trechos da borda de baixo da peça (coordenadas da peça) em que o adesivo sai ao
//                pressionar: { x0, x1, borda } (reta: borda = y da borda de baixo) ou
//                { arco: [cx, cy, raio], a0, a1 } (peça redonda: arco da borda, em graus, a partir
//                de +x no sentido anti-horário; -90 é o ponto mais baixo). O cordão de excesso fica
//                rente à parede, logo fora da borda, e o pano com álcool passa por cima dele.
//   afastar      [{ nome, para }] objetos que saem de cena durante a aplicação (ex.: a toalha):
//                `para` é uma lista de deslocamentos no mundo, feitos um depois do outro; no fim o
//                objeto fica escondido. A posição final não pode ficar entre a câmera e o alvo
//                (a barreira da câmera também enxerga objetos escondidos).
//   versoPorCordao  (opcional) nome da tomada usada enquanto a pistola aplica cada cordão; quando
//                muda de um cordão para o seguinte, a câmera troca de tomada no trecho pelo ar
//   destaque     [{ x0, x1, y0, y1 }] retângulos na parede (coordenadas da peça) acesos na etapa
//                "Por que usar". São também as áreas do verso que o pano limpa antes da aplicação
//                (só onde vai adesivo: nas canoplas, e não na barra do porta-toalha)
//   textos       { porque: [[legenda, ...padrões de destaque]], aplica, pontos, junta, excesso,
//                  cura: [legenda, legenda], resultado: [legenda, legenda] }
import * as THREE from 'three';
import { Caminho, criarCordao, perfilRedondo } from '../cordao.js';
import { pistola, pano, seguirCaminho } from '../pecas.js';
import { reto, limita } from '../motor.js';

export function demoDeFixacao(p) {
  return {
    id: p.id, produto: p.produto, comodo: 'banheiro', titulo: p.titulo,
    tomadas: p.tomadas, luz: p.luz, area: p.area,

    montar(ctx) {
      const { r, raiz } = ctx;
      const [CX, CY, CZ] = p.centro, N = p.normal, A = p.afasta, VERSO = -N * 0.0004;
      const [LARG, ALT] = p.perfil, ZP = p.parede ?? CZ;

      // ---- a peça: os objetos passam a ser filhos de um pivô no centro do verso (ctx.pivo).
      // Posições do pivô: na parede, fora dela (girada 180° em volta de Y, com o verso para dentro
      // do cômodo) e, no fim, de volta, com o verso afastado `folga` da face da parede (ZP) pela
      // camada de adesivo. Quando o verso do modelo fica atrás da face do azulejo (CZ ≠ ZP), a peça
      // colada termina um pouco mais para fora que no modelo, e o adesivo não entra no azulejo.
      const pivo = ctx.pivo(p.pecas, p.centro);
      const naParede = [CX, CY, CZ], fora = [CX, CY, CZ + N * A], colada = [CX, CY, ZP + N * p.folga];
      r.objeto('peca', pivo, { pos: naParede, rot: [0, 0, 0] });

      // Ponto do verso (x, y da peça; `sobe` metros para fora do verso) no mundo, com a peça fora da
      // parede e girada: o giro de 180° troca o sinal de x e de z em volta do pivô.
      const noVersoFora = (x, y, sobe = 0) => [CX - x, CY + y, CZ + N * (A + 0.0004 + sobe)];
      // Ponto da face da parede (x, y da peça, na posição original) no mundo
      const naParedeEm = (x, y, sobe = 0) => [CX + x, CY + y, ZP + N * sobe];

      // ---- destaque laranja na parede, onde a peça encosta (etapa "Por que usar")
      const matDestaque = new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
      const destaques = (p.destaque || []).map(({ x0, x1, y0, y1 }) => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0 + 0.012, y1 - y0 + 0.012), matDestaque);
        m.position.set(...naParedeEm((x0 + x1) / 2, (y0 + y1) / 2, 0.0015));
        m.renderOrder = 3; m.name = 'Destaque';
        raiz.add(m);
        return m;
      });

      // ---- o adesivo: cada cordão num grupo no verso, filho do pivô. A malha é varrida de cima
      // para baixo ao longo do y do grupo, com a normal apontando para a parede (-N em z). A escala
      // da malha achata o cordão quando a peça é pressionada: z = altura, x = largura.
      const mat = ctx.materia(p.produto);
      const cordoes = p.cordoes.map(({ x, y0, y1 }, i) => {
        const g = new THREE.Group();
        g.position.set(x, 0, VERSO);
        const c = new Caminho([[0, y1, 0], [0, y0, 0]], { normal: [0, 0, -N] });
        const m = criarCordao(c, perfilRedondo(LARG, ALT, 12), mat.mat, { passo: 0.001, pontas: 'cupula', variacao: 0.09, ondula: 0.03, semente: 21 + i });
        g.add(m);
        pivo.add(g);
        return m;
      });
      // excesso: cordão fino rente à parede, logo fora da borda de baixo da peça (fica no mundo).
      // fora = distância do centro do cordão até a borda (o cordão tem 4 mm de largura: ele começa
      // 1,5 mm fora da borda). pontosDaBorda(e, d) dá os pontos (x, y da peça) do trecho e, d metros
      // para fora da borda, na ordem em que o pano passa (da esquerda para a direita).
      const FORA_EXC = 0.0035;
      const pontosDaBorda = (e, d) => {
        if (!e.arco) return [[e.x0, e.borda - d], [e.x1, e.borda - d]];
        const [cx, cy, raio] = e.arco, n = 12, pts = [];
        // de a0 até a1 no sentido horário, para o pano andar da esquerda para a direita embaixo da peça
        for (let i = 0; i <= n; i++) { const a = (e.a0 + (e.a1 - e.a0) * i / n) * Math.PI / 180; pts.push([cx + (raio + d) * Math.cos(a), cy + (raio + d) * Math.sin(a)]); }
        return pts;
      };
      const excessos = (p.excesso || []).map((e, i) => {
        const c = new Caminho(pontosDaBorda(e, FORA_EXC).map(([x, y]) => naParedeEm(x, y, 0.0006)), { normal: [0, 0, N] });
        const m = criarCordao(c, perfilRedondo(0.004, 0.0022), mat.mat, { passo: 0.002, pontas: 'cupula', variacao: 0.15, semente: 41 + i });
        raiz.add(m);
        return m;
      });

      // ---- caminho da ponta do bico (no mundo, com a peça fora da parede): desce cada cordão a
      // ALT do verso, afasta 5 cm, vai pelo ar até o alto do próximo e encosta de novo.
      const pontos = [], inicios = [];
      p.cordoes.forEach(({ x, y0, y1 }, i) => {
        const alto = noVersoFora(x, y1, ALT), baixo = noVersoFora(x, y0, ALT);
        if (i > 0) {
          const ant = pontos[pontos.length - 1];
          pontos.push([ant[0], ant[1], ant[2] + N * 0.05], [alto[0], alto[1], alto[2] + N * 0.05]);
        }
        inicios.push(pontos.length);
        pontos.push(alto, baixo);
      });
      const caminho = new Caminho(pontos, { normal: [0, 0, N] });
      // intervalo [s0, s1] (fração do comprimento) de cada cordão no caminho
      const sCordao = inicios.map((k) => [k, k + 1].map((j) => caminho.acum[j] / caminho.comprimento));
      const fracao = (s, [s0, s1]) => limita((s - s0) / (s1 - s0));

      // ---- ferramentas
      const arma = pistola(p.produto), trapo = pano('#d9a021', 0.022), trapo2 = pano('#2f6fb3', 0.012);   // flanela amarela (limpeza) e pano azul (álcool)
      arma.name = 'Pistola'; trapo.name = 'Pano'; trapo2.name = 'PanoAlcool';
      raiz.add(arma, trapo, trapo2);
      // Pistola com pose fixa: eixo (do bico para o cabo) a 45° da normal do verso, inclinado para
      // cima; como a ponta desce, o bico vai na frente. `lado` é a direção do cabo: [0, -1, 0] tirado
      // da componente ao longo do eixo (quaternioDaBase) dá (0, -1, N)/√2, ou seja, o cabo fica no
      // plano vertical da pistola, apontando para baixo e para fora da parede.
      seguirCaminho(r, 'pistola', arma, caminho, {
        fixo: { eixo: [0, Math.SQRT1_2, N * Math.SQRT1_2], lado: [0, -1, 0] },
        repouso: { desloca: [-0.08, 0.2, N * 0.22] }, saida: { desloca: [-0.1, -0.02, N * 0.26] },
      });
      // Pano no verso: só nas áreas que recebem adesivo (os retângulos de p.destaque). Em cada uma,
      // um zigue-zague de três passadas, 1,2 cm para dentro da borda da área (o pano tem uns
      // 1,2 cm de raio); de uma área para a outra ele vai pelo ar, 3 cm afastado do verso.
      const MARGEM = 0.012, zigue = [];
      (p.destaque || []).forEach(({ x0, x1, y0, y1 }, i) => {
        const xa = Math.min(x0 + MARGEM, (x0 + x1) / 2), xb = Math.max(x1 - MARGEM, (x0 + x1) / 2);
        const ya = Math.max(y0 + MARGEM, (y0 + y1) / 2 - 0.02), yb = Math.min(y1 - MARGEM, (y0 + y1) / 2 + 0.02);
        const passadas = [[xb, yb], [xa, yb], [xa, (ya + yb) / 2], [xb, (ya + yb) / 2], [xb, ya], [xa, ya]].map(([x, y]) => noVersoFora(x, y));
        if (i > 0) {
          const ant = zigue[zigue.length - 1], prox = passadas[0];
          zigue.push([ant[0], ant[1], ant[2] + N * 0.03], [prox[0], prox[1], prox[2] + N * 0.03]);
        }
        zigue.push(...passadas);
      });
      // O pano da limpeza fica sempre na mesma posição (fixo): deitado (eixo = normal), com as
      // dobras para o lado. Se acompanhasse o caminho, giraria nas curvas e na subida
      // entre as áreas, e a borda dele raspava na peça ou na parede.
      const DEITADO = { eixo: [0, 0, N], lado: [1, 0, 0] };
      seguirCaminho(r, 'pano', trapo, new Caminho(zigue, { normal: [0, 0, N] }), {
        fixo: DEITADO, repouso: { desloca: [-0.1, 0.18, N * 0.2] }, saida: { desloca: [-0.1, 0.18, N * 0.2] },
      });
      // Pano com álcool: deitado na parede, anda ao longo de cada trecho de excesso, com a borda de
      // cima dele a 0,5 mm da borda da peça: o centro fica RAIO_PANO + 0,5 mm para fora da borda e
      // o pano cobre o cordão de excesso (de 1,5 a 5,5 mm da borda) enquanto passa. De um trecho
      // para o outro ele vai pelo ar, 3 cm afastado da parede. sExcesso: intervalo [s0, s1] (fração
      // do caminho) em que o pano passa por cada trecho.
      const RAIO_PANO = 0.015, ptsLimpa = [], iniLimpa = [];   // meia largura do pano dobrado de 12 cm (3 cm)
      (p.excesso || []).forEach((e, i) => {
        const pts = pontosDaBorda({ ...e, ...(e.arco ? {} : { x0: e.x0 - 0.008, x1: e.x1 + 0.008 }) }, RAIO_PANO + 0.0005).map(([x, y]) => naParedeEm(x, y, 0.0004));
        if (i > 0) {
          const ant = ptsLimpa[ptsLimpa.length - 1];
          ptsLimpa.push([ant[0], ant[1], ant[2] + N * 0.03], [pts[0][0], pts[0][1], pts[0][2] + N * 0.03]);
        }
        iniLimpa.push([ptsLimpa.length, ptsLimpa.length + pts.length - 1]);
        ptsLimpa.push(...pts);
      });
      const lim = new Caminho(ptsLimpa, { normal: [0, 0, N] });
      const sExcesso = iniLimpa.map((par) => par.map((j) => lim.acum[j] / lim.comprimento));
      // Numa borda redonda o pano quadrado gira junto com a borda: a aresta dele fica sempre paralela
      // à borda (de lado, o canto do pano entraria na canopla). Ângulo do lado do pano (0 = DEITADO):
      // na borda reta 0; no arco, a direção da tangente (ângulo do ponto + 90°); no ar, de um trecho
      // para o outro, vai girando até o ângulo do próximo trecho (o pano é quadrado: gira o que falta
      // até o múltiplo de 90° mais próximo).
      const angulos = (p.excesso || []).map((e) => (e.arco ? [e.a0 + 90, e.a1 + 90] : [0, 0]));
      const perto90 = (de, para) => para - 90 * Math.round((para - de) / 90);
      const anguloPano = (s) => {
        const i = sExcesso.findIndex(([s0, s1]) => s <= s1);
        if (i < 0) return angulos[angulos.length - 1][1];
        const [s0, s1] = sExcesso[i], [g0, g1] = angulos[i];
        if (s >= s0) return g0 + (g1 - g0) * (s - s0) / Math.max(1e-6, s1 - s0);
        if (i === 0) return g0;
        const fimAnt = angulos[i - 1][1], ini = perto90(fimAnt, g0), s1a = sExcesso[i - 1][1];
        return fimAnt + (ini - fimAnt) * (s - s1a) / Math.max(1e-6, s0 - s1a);
      };
      const panoNaBorda = (s) => { const a = anguloPano(s) * Math.PI / 180; return { eixo: [0, 0, N], lado: [Math.cos(a), Math.sin(a), 0] }; };
      seguirCaminho(r, 'alcool', trapo2, lim, { fixo: panoNaBorda, repouso: { desloca: [-0.12, -0.08, N * 0.18] }, saida: { desloca: [0.12, -0.08, N * 0.18] } });

      // objetos que saem de cena durante a aplicação
      const afastados = (p.afastar || []).map(({ nome, para }) => {
        const o = ctx.pega(nome), base = o.position.toArray();
        // os deslocamentos estão no mundo; o pai do objeto pode ter escala ou giro: cada posição
        // acumulada é convertida para as coordenadas do pai
        const w = o.getWorldPosition(new THREE.Vector3()), passos = [];
        for (const d of para) passos.push(o.parent.worldToLocal(w.add(new THREE.Vector3(...d)).clone()).toArray());
        r.objeto('afasta.' + nome, o, { pos: base });
        return { chave: 'afasta.' + nome, base, passos };
      });

      for (const n of ['pistola', 'pano', 'alcool']) r.inicio(n + '.vis', 0);
      for (const [k, v] of Object.entries({ cura: 0, destaque: 0, excesso: 0 })) r.inicio(k, v);
      const chegar = (nome) => r.mostra(nome).vai(nome + '.livre', 0, 1.0);
      const terminar = (nome) => r.vai(nome + '.recuo', 0.06, 0.3).vai(nome + '.livre', 1, 0.8).mostra(nome, false).vai(nome + '.recuo', 0, 0.01);
      const T = p.textos;

      // ---- roteiro
      r.etapa('porque').tomada('geral', 0.01).anima('destaque', 1, 1);
      T.porque.forEach(([texto, ...padroes], i) => {
        if (i === 1) r.tomada('perto', 2.2);
        r.legenda(texto);
        if (padroes.length) r.destaca(...padroes);
        r.espera(Math.max(3.4, texto.length * 0.055));
      });

      r.etapa('aplicacao').anima('destaque', 0, 0.6);
      r.legenda(T.limpa).tomada('fora', 1.6);
      // os objetos afastados andam passo a passo, ao mesmo tempo que a câmera vai para `fora`
      const t0 = r.t;
      for (const a of afastados) { a.passos.forEach((pos) => r.vai(a.chave + '.pos', pos, 0.7)); r.t = t0; }
      r.espera(1.4).vai('peca.pos', fora, 1.4).vai('peca.rot', [0, Math.PI, 0], 1.6);
      for (const a of afastados) r.mostra(a.chave, false);
      r.tomada('verso', 1.4);
      chegar('pano'); r.vai('pano.s', 1, 2.6, reto); terminar('pano');
      r.legenda(T.aplica);
      const tomadaDoCordao = (i) => p.versoPorCordao?.[i];
      if (tomadaDoCordao(0) && tomadaDoCordao(0) !== 'verso') r.tomada(tomadaDoCordao(0), 1.0);
      chegar('pistola');
      sCordao.forEach(([, s1], i) => {
        r.vai('pistola.s', s1, Math.max(0.9, (s1 - sCordao[i][0]) * 12), reto);
        if (i < sCordao.length - 1) {
          if (tomadaDoCordao(i + 1) && tomadaDoCordao(i + 1) !== tomadaDoCordao(i)) r.tomada(tomadaDoCordao(i + 1), 1.2);
          r.vai('pistola.s', sCordao[i + 1][0], 0.7);
        }
      });
      terminar('pistola');
      r.tomada('fora', 1.3).legenda(T.junta);
      r.cura(0);
      r.vai('peca.rot', [0, 0, 0], 1.6).tomada('perto', 1.4);
      r.vai('peca.pos', [CX, CY, ZP + N * (p.folga + 0.012)], 1.0).anima('excesso', 1, 0.5).vai('peca.pos', colada, 0.5).espera(1.2);
      r.legenda(T.excesso);
      // o pano anda devagar em cada trecho de excesso (1,4 s) e rápido no salto pelo ar entre eles
      chegar('alcool');
      sExcesso.forEach(([s0, s1], i) => { if (i > 0) r.vai('alcool.s', s0, 0.9); r.vai('alcool.s', s1, 1.4, reto); });
      r.vai('alcool.s', 1, 0.05); terminar('alcool');
      r.legenda(T.cura[0]).cura(1).vai('cura', 1, 3);
      r.legenda(T.cura[1]).cura(2).vai('cura', 2, 3);

      r.etapa('resultado').tomada('geral', 1.6);
      for (const a of afastados) {
        const t1 = r.t;
        r.mostra(a.chave);
        [...a.passos.slice(0, -1).reverse(), a.base].forEach((pos) => r.vai(a.chave + '.pos', pos, 0.7));
        r.t = t1;
      }
      r.legenda(T.resultado[0]).espera(4);
      r.legenda(T.resultado[1]).destaca().espera(4.4);

      // ---- a cada quadro
      r.liga((v, t) => {
        matDestaque.opacity = 0.38 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
        for (const d of destaques) d.visible = v('destaque') > 0.01;
        // cordões: cada um aparece de cima para baixo conforme a ponta do bico passa por ele
        const s = v('pistola.s');
        let feito = 0;
        cordoes.forEach((m, i) => { const f = fracao(s, sCordao[i]); m.userData.mostrar(0, f); feito += f / cordoes.length; });
        arma.userData.apertar(feito);
        // Achatamento: com a peça de frente para a parede, o vão entre o verso e a face da parede é
        // N·(z do pivô − ZP). Abaixo da altura do cordão, a altura passa a ser o vão e a largura
        // cresce na mesma proporção (a seção mantém a área).
        const vao = N * (pivo.position.z - ZP);
        const k = Math.max(0.05, Math.min(1, vao / ALT));
        for (const m of cordoes) m.scale.set(1 / k, 1, k);
        // excesso: aparece ao pressionar e some atrás do pano com álcool, trecho por trecho, na
        // mesma ordem e no mesmo sentido em que o pano anda
        const sa = v('alcool.s');
        excessos.forEach((m, i) => m.userData.mostrar(fracao(sa, sExcesso[i]), v('excesso')));
        mat.estado(v('cura'));
      });
    },
  };
}
