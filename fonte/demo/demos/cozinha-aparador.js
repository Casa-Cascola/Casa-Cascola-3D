// Cola de Contato Tradicional: lâmina decorativa de freijó colada no tampo de MDF do aparador.
// Roteiro baseado na ficha "Cascola Tradicional Sem Toluol" (fonte/fichas.js e FichaTecnica/):
//   - campo de aplicação: madeiras, compensados e lâminas decorativas;
//   - superfícies firmes, niveladas, limpas e sem poeira, óleo ou umidade;
//   - homogeneizar o produto com uma espátula, do fundo até em cima;
//   - aplicar nas duas partes (rendimento com espátula: 200 a 250 g/m², superfície dupla);
//   - material poroso (o MDF): segunda aplicação 20 a 30 minutos depois da primeira;
//   - aguardar a secagem de 5 a 10 minutos antes de unir (tempo em aberto: 90 minutos);
//   - alinhar e unir na posição exata, com pressão do centro para as bordas (sem bolhas).
// A cola sai do galão numa linha no meio e é espalhada do meio para as bordas (espátula dentada).
// A cola líquida (no galão, no fio, na linha despejada e na frente da espátula) vem de cola-liquida.js:
// o galão inclina só o necessário para a cola chegar à borda (o nível fica na horizontal e desce
// conforme sai) e a linha escorre e se nivela numa faixa larga e chata, como cola de contato.
// Para posicionar a lâmina sem ela grudar antes da hora, ela desce sobre sarrafos de pinus; os
// sarrafos saem do meio para as pontas e o rolete pressiona do centro para as bordas. A sobra de
// 1 cm da lâmina é cortada rente ao tampo com o estilete.
//
// Peças (cozinha.glb, do Cozinha.blend): Cozinha_Aparador_Tampo (MDF de 30 mm, face de cima crua) e
// Cozinha_Aparador_Tampo_Lamina (a lâmina pronta, 0,8 mm). A demonstração esconde a lâmina pronta e
// usa uma lâmina própria (mesmo material e mesmas coordenadas de textura) que dobra sobre os sarrafos.
//
// Câmera: parada no meio da cozinha (OLHO), a 1,9 m do tampo; as tomadas só mudam o alvo (a cena gira
// a câmera no lugar, como quem mexe a cabeça para o tampo e para o chão). Só `galao` chega mais perto do
// galão, que fica no chão, para mostrar a cola dentro dele.
import * as THREE from 'three';
import { Caminho, criarCamada } from '../cordao.js';
import { mapasDaEspatula } from '../camada-cola.js';
import { liquidoNoGalao, criarFilete, faixaDeCola, cordaoDaEspatula, reflexoDaCena, GALAO_DENTRO, GALAO_CHEIO } from '../cola-liquida.js';
import { espatulaDentada, ESPATULA_DENTADA, galaoTradicional, GALAO, sarrafoPinus, SARRAFO, rolete, RAIO_ROLETE, estilete, pano, seguirCaminho, orientar, pecaDasDemos, malhasDe } from '../pecas.js';
import { reto, limita, mistura, degrau } from '../motor.js';

// ---- tampo de MDF (face de cima) e lâmina (medidas da casa, em metros)
const TX0 = -4.47, TX1 = -2.45, TZF = -0.92, TZB = -0.45, TY = 0.9232;   // frente (TZF) e parede (TZB)
const XM = (TX0 + TX1) / 2, ZM = (TZF + TZB) / 2;
const LAM = { larg: TX1 - TX0, prof: TZB - TZF, esp: 0.0008, sobra: 0.01 };
// lâmina deitada no chão, de face para baixo (o verso para cima), na frente do aparador
const PISO = 0.03, XL = XM - 0.02, ZL = -1.36;
// galão no chão, embaixo da janela, a 4 cm da ponta da lâmina; a tampa fica ao lado dele
const GALAO_EM = [-4.62, PISO, -1.66];
const TAMPA_EM = [-4.62, PISO, -1.92];
// sarrafos atravessados no tampo (comprimento em Z), do fundo até 13 cm para fora da frente
const XS = [-4.27, -3.86, -3.46, -3.06, -2.66];
const ZS = TZB - 0.005 - SARRAFO.comprimento / 2;
const ORDEM_SAI = [2, 1, 3, 0, 4];                 // saem do meio para as pontas
const OLHO = [-3.15, 1.60, -2.42];
// tela em pé (celular): a imagem é estreita, e os 2 m do tampo só cabem inteiros vistos do canto da janela
const DO_CANTO = { camera: [-4.72, 1.95, -3.10], alvo: [-3.36, 0.93, -0.75] };

export default {
  id: 'cozinha-aparador', produto: 'contato-tradicional', comodo: 'cozinha',
  titulo: 'Tampo do aparador',
  // os alvos ficam acima do tampo (ou na frente dele): a cena deixa transparente o que fica entre a
  // câmera e o alvo, e um alvo dentro do aparador apagaria o tampo
  tomadas: {
    geral: { camera: [-3.30, 1.95, -3.05], alvo: [XM, 0.95, -0.98], retrato: DO_CANTO },
    tampo: { camera: OLHO, alvo: [XM, 0.95, ZM], retrato: DO_CANTO },
    esq: { camera: OLHO, alvo: [-3.95, 0.95, ZM], retrato: DO_CANTO },
    dir: { camera: OLHO, alvo: [-2.95, 0.95, ZM], retrato: DO_CANTO },
    chao: { camera: OLHO, alvo: [XL, 0.20, ZL + 0.10], retrato: { camera: [-1.30, 1.95, -3.00], alvo: [-3.30, 0.12, -1.40] } },
    galao: { camera: [-4.02, 1.10, -2.34], alvo: [-4.48, 0.30, -1.64] },
  },
  luz: { pos: [-3.05, 2.35, -1.75], alvo: [-3.46, 0.55, -0.95], forca: 3.2, angulo: 1.0 },

  montar(ctx) {
    const { r, raiz } = ctx;
    // as peças que se mexem ou ficam descobertas usam a luz calculada na hora, e não a assada
    ctx.semAssar('Cozinha_Aparador_Tampo', 'Cozinha_Aparador_Tampo_Lamina');
    const matLamina = ctx.pega('Cozinha_Aparador_Tampo_Lamina').material;
    ctx.esconde('Cozinha_Aparador_Tampo_Lamina');

    // ================================================================ a lâmina que dobra
    // Grupo com a origem no meio da lâmina pronta, na face de baixo. Medidas locais: X ao longo do
    // comprimento, Y para cima (a face decorativa), Z para a parede. As sobras (1 cm na frente e nos
    // dois lados) são malhas filhas. A dobra é feita nos vértices: a altura de cada ponto vem dos
    // sarrafos que ainda estão embaixo (alturaDaDobra).
    const lam = new THREE.Group(); lam.name = 'Lamina';
    raiz.add(lam);
    // As três folhas vêm do Blender (Lamina_*, em pecas_demos.glb): a lâmina na medida do tampo e as
    // sobras de 1 cm da frente e da ponta esquerda (a ponta direita fica a 2 cm da geladeira e já vem no
    // esquadro). O lado de cima usa o material da lâmina pronta do cômodo, com o mesmo veio.
    const L2 = LAM.larg / 2, P2 = LAM.prof / 2, S = LAM.sobra;
    const folhas = [];
    const daLamina = (nome) => {
      const g = pecaDasDemos('Lamina_' + nome);
      for (const m of malhasDe(g)) {
        m.geometry = m.geometry.clone();                       // a dobra mexe nos vértices: cópia própria
        if (/Face/.test(m.material.name)) m.material = matLamina;
      }
      return g;
    };
    const folha = (nome) => {
      const g = daLamina(nome);
      for (const m of malhasDe(g)) {
        const p = m.geometry.attributes.position;
        m.userData.base = Float32Array.from({ length: p.count * 2 }, (_, i) => (i % 2 ? p.getY(i >> 1) : p.getX(i >> 1)));   // x e y de cada vértice
        folhas.push(m);
      }
      lam.add(g);
      return g;
    };
    folha('Folha');
    const sobras = { frente: folha('Sobra_Frente'), esq: folha('Sobra_Esq') };
    Object.values(sobras).forEach((g) => { g.userData.cortavel = true; malhasDe(g).forEach((m) => { m.userData.cortavel = true; }); });
    // altura da lâmina em cada x local: em cima dos sarrafos que ainda estão no lugar (apoio 1) e
    // descendo até a cola onde o sarrafo já saiu (apoio 0); entre dois sarrafos, reta
    const apoio = XS.map(() => 0);
    const ALTO = SARRAFO.altura + 0.0003;
    const alturaDaDobra = (x) => {
      const xs = XS.map((v) => v - XM);
      if (x <= xs[0]) return apoio[0] * ALTO;
      if (x >= xs[xs.length - 1]) return apoio[xs.length - 1] * ALTO;
      let i = 0; while (x > xs[i + 1]) i++;
      const k = (x - xs[i]) / (xs[i + 1] - xs[i]);
      return mistura(apoio[i], apoio[i + 1], k * k * (3 - 2 * k)) * ALTO;
    };
    let dobraAnterior = '';
    const dobrar = () => {
      const chave = apoio.map((a) => a.toFixed(3)).join();
      if (chave === dobraAnterior) return;
      dobraAnterior = chave;
      for (const m of folhas) {
        const p = m.geometry.attributes.position, b = m.userData.base;
        for (let i = 0; i < p.count; i++) p.setY(i, b[i * 2 + 1] + alturaDaDobra(b[i * 2]));
        p.needsUpdate = true;
        m.geometry.computeVertexNormals();
        m.geometry.computeBoundingSphere();
      }
    };
    // poses da lâmina: no chão (de face para baixo), no ar (de pé, girando) e em cima do tampo
    const NO_CHAO = [XL, PISO + LAM.esp, ZL], NO_TAMPO = [XM, TY, ZM];
    r.objeto('lam', lam, { pos: NO_CHAO, rot: [Math.PI, 0, 0], vis: false });

    // sobras soltas: cópias que aparecem quando o estilete termina cada corte e caem no chão
    const soltas = {};
    const CAI = { frente: [XM - S / 2, PISO + LAM.esp / 2, TZF - 0.12], esq: [TX0 - 0.10, PISO + LAM.esp / 2, ZM - 0.04] };
    const MEIO_DA_SOBRA = { frente: [-S / 2, LAM.esp / 2, -P2 - S / 2], esq: [-L2 - S / 2, LAM.esp / 2, 0] };
    for (const [nome, no] of [['frente', 'Sobra_Frente'], ['esq', 'Sobra_Esq']]) {
      const c = MEIO_DA_SOBRA[nome], solta = new THREE.Group(), g = daLamina(no);
      g.position.set(-c[0], -c[1], -c[2]);
      solta.add(g); solta.name = 'SobraSolta_' + nome;
      raiz.add(solta);
      const onde = [XM + c[0], TY + c[1], ZM + c[2]];
      soltas[nome] = { obj: solta, onde };
      r.objeto('solta_' + nome, solta, { pos: onde, rot: [0, 0, 0], vis: false });
    }

    // ================================================================ a cola
    const filmeMdf = ctx.materia('contato-tradicional', { sobre: '#8a6a48' });
    const filmeLam = ctx.materia('contato-tradicional', { sobre: '#cdb38c' });
    // faixas de espalhar: uma por largura da espátula, do meio para a frente e do meio para o fundo
    const NF = Math.ceil(LAM.larg / (ESPATULA_DENTADA.largura - 0.002));
    const PASSO = LAM.larg / NF;
    const centrosX = Array.from({ length: NF }, (_, i) => -L2 + PASSO * (i + 0.5));   // locais (em volta do meio)
    // a camada espalhada leva os sulcos da espátula dentada (ao longo de Z), as faixas com mais e menos cola e
    // o acúmulo na emenda de cada passada
    const sulcos = (filme, larg, prof, desloca, semente) => {
      const m = mapasDaEspatula({ passada: PASSO, larg, prof, desloca, semente });
      Object.assign(filme.mat, { normalMap: m.normal, clearcoatNormalMap: m.normal, alphaMap: m.alpha, roughnessMap: null });
    };
    sulcos(filmeMdf, LAM.larg + 0.004, LAM.prof, 0.002, 7); sulcos(filmeLam, LAM.larg + 2 * S, LAM.prof + S, S, 12);
    // camada sobre o MDF (plano XY local deitado: X = x, Y = -z do mundo)
    const faixasDe = (z0, z1, zm) => centrosX.flatMap((c) => [
      { x0: c - PASSO / 2 - 0.0005, x1: c + PASSO / 2 + 0.0005, y0: -zm, y1: -z0 },
      { x0: c - PASSO / 2 - 0.0005, x1: c + PASSO / 2 + 0.0005, y0: -zm, y1: -z1 },
    ]);
    const camMdf = criarCamada(-L2 - 0.002, L2 + 0.002, -(TZB - ZM) - 0.001, -(TZF - ZM) + 0.001, filmeMdf.mat, faixasDe(TZF - ZM, TZB - ZM, 0));
    const grupoMdf = new THREE.Group(); grupoMdf.position.set(XM, TY + 0.0002, ZM); grupoMdf.rotation.x = -Math.PI / 2;
    grupoMdf.add(camMdf); raiz.add(grupoMdf);
    // camada no verso da lâmina (presa nela, na face de baixo, Y local = Z da lâmina)
    const camLam = criarCamada(-L2 - S, L2 + S, -P2 - S, P2, filmeLam.mat, centrosX.flatMap((c) => [
      { x0: c - PASSO / 2 - 0.0005, x1: c + PASSO / 2 + 0.0005, y0: 0, y1: -P2 - S },
      { x0: c - PASSO / 2 - 0.0005, x1: c + PASSO / 2 + 0.0005, y0: 0, y1: P2 },
    ]));
    const grupoLam = new THREE.Group(); grupoLam.position.y = -0.0002; grupoLam.rotation.x = Math.PI / 2;
    grupoLam.add(camLam); lam.add(grupoLam);
    // a linha despejada no meio do tampo e no meio do verso da lâmina (no chão, de face para baixo:
    // o meio do verso fica em z = ZL). Seção de 120 mm²: 2 m de linha = ~240 mL, o consumo da ficha
    // (200 a 250 g/m² em cada face) para os 0,95 m² do tampo.
    const DUR_DESPEJO = 3.2;
    const onda = (k) => 0.005 * Math.sin(k * Math.PI * 6);   // a mão desenha a linha com um leve zigue-zague
    const LINHAS = {
      linhaT: { xIni: TX1 - 0.04, xFim: TX0 + 0.04, y: TY + 0.0003, z: ZM, pref: 'm', cx: XM, zf: TZF + 0.004, zb: TZB - 0.006 },
      linhaC: { xIni: XL + L2 - 0.04, xFim: XL - L2 + 0.04, y: PISO + LAM.esp + 0.0003, z: ZL, pref: 'l', cx: XL, zf: ZL + P2 + S - 0.004, zb: ZL - P2 + 0.004 },
    };
    Object.values(LINHAS).forEach((L, i) => {
      L.faixa = faixaDeCola({ xIni: L.xIni, xFim: L.xFim, z: L.z, y: L.y, dur: DUR_DESPEJO, onda, semente: i + 3 });
      raiz.add(L.faixa);
    });
    const AREA_LINHA = 1.2e-4;
    const filete = criarFilete();
    const cordaoEsp = cordaoDaEspatula(PASSO);
    raiz.add(filete, cordaoEsp);

    // destaque laranja no tampo (etapa "Por que usar")
    const destaque = new THREE.Mesh(new THREE.PlaneGeometry(LAM.larg, LAM.prof),
      new THREE.MeshBasicMaterial({ color: '#f47216', transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
    destaque.rotation.x = -Math.PI / 2; destaque.position.set(XM, TY + 0.0015, ZM); destaque.renderOrder = 3; destaque.name = 'Destaque';
    raiz.add(destaque);

    // ================================================================ ferramentas
    const galao = galaoTradicional(), esp = espatulaDentada(), trapo = pano('#2f6fb3', 0.03);
    const rolo = rolete(), faca = estilete();
    const sarrafos = XS.map(() => sarrafoPinus());
    galao.name = 'Galao'; esp.name = 'EspatulaDentada'; trapo.name = 'Pano'; rolo.name = 'Rolete'; faca.name = 'Estilete';
    sarrafos.forEach((s, i) => { s.name = 'Sarrafo' + i; });
    raiz.add(galao, esp, trapo, rolo, faca, ...sarrafos);
    const eulerDe = (q) => { const e = new THREE.Euler().setFromQuaternion(q, 'XYZ'); return [e.x, e.y, e.z]; };
    const tampa = galao.userData.tampa;
    const liquido = liquidoNoGalao(galao, raiz);
    // galão parado no chão; a tampa sai dele e deita ao lado
    // poses do galão: parado com o rótulo para a sala (-Z); despejando, inclinado em volta de Z (a boca para -X)
    const qGalao = (incl) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), incl).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI));
    const G_PARADO = eulerDe(qGalao(0));
    r.objeto('galao', galao, { pos: GALAO_EM, rot: G_PARADO, quaternio: true });
    galao.position.set(...GALAO_EM); galao.rotation.set(...G_PARADO); galao.updateMatrixWorld(true);
    raiz.attach(tampa);
    const TAMPA_NO_GALAO = tampa.position.toArray(), TAMPA_ROT = [tampa.rotation.x, tampa.rotation.y, tampa.rotation.z];
    r.objeto('tampa', tampa, { pos: TAMPA_NO_GALAO, rot: TAMPA_ROT });

    // ---- poses da espátula dentada: dentes no eixo X, cabo para +Y. Espalhando, a lâmina fica a
    // 60° da superfície, com o cabo inclinado para trás do movimento (dz é o sentido em Z).
    function poseQ(eixo, lado, q) { const tmp = new THREE.Object3D(); orientar(tmp, eixo, lado); return q.copy(tmp.quaternion); }
    const A60 = Math.PI / 3;
    const quatEsp = (dz) => poseQ(new THREE.Vector3(0, Math.sin(A60), -dz * Math.cos(A60)), new THREE.Vector3(0, Math.cos(A60), dz * Math.sin(A60)), new THREE.Quaternion());
    // andando para -Z e para +Z. Entre as duas, a espátula dá meia-volta em Y; os 0,2° a menos fazem o cabo
    // girar sempre pelo lado da janela (-X): pelo outro ele entrava na geladeira na última faixa
    const ROT_MAIS_Z = eulerDe(quatEsp(1));
    const ROT_MENOS_Z = eulerDe(quatEsp(-1).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), THREE.MathUtils.degToRad(-0.2))));
    const ROT_EM_PE = eulerDe(poseQ(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Quaternion()));
    const ESPERA_ESP = [-4.35, 1.12, -1.25];
    r.objeto('esp', esp, { pos: ESPERA_ESP, rot: ROT_EM_PE, vis: false, quaternio: true });

    // ---- pano: deitado no tampo, em três passadas ao longo do comprimento
    const PZ = [TZB - 0.06, ZM, TZF + 0.045];
    const caminhoPano = new Caminho([
      [TX0 + 0.045, TY + 0.0003, PZ[0]], [TX1 - 0.045, TY + 0.0003, PZ[0]], [TX1 - 0.045, TY + 0.0003, PZ[1]],
      [TX0 + 0.045, TY + 0.0003, PZ[1]], [TX0 + 0.045, TY + 0.0003, PZ[2]], [TX1 - 0.045, TY + 0.0003, PZ[2]],
    ], { normal: [0, 1, 0] });
    seguirCaminho(r, 'pano', trapo, caminhoPano, { fixo: { eixo: [0, 1, 0], lado: [0, 0, 1] }, repouso: { desloca: [-0.10, 0.20, -0.30] }, saida: { desloca: [-0.05, 0.25, -0.35] } });
    r.inicio('pano.vis', 0);

    // ---- sarrafos: esperam empilhados no ar, à direita; deitam atravessados no tampo
    const SARRAFO_ROT = [0, Math.PI / 2, 0];
    sarrafos.forEach((s, i) => r.objeto('sar' + i, s, { pos: [XS[i], TY + 0.30, ZS - 0.45], rot: SARRAFO_ROT, vis: false }));

    // ---- rolete (contato na origem, eixo do rolo em X, cabo para +Y): na lâmina, o eixo fica em Z
    const ESPERA_ROLO = [-2.95, 1.20, -1.30];
    r.objeto('rolo', rolo, { pos: ESPERA_ROLO, rot: [0, Math.PI / 2, 0], vis: false });
    // ---- estilete (ponta na origem, corpo +Y, fio +Z, espessura em X)
    const ESPERA_FACA = [-2.95, 1.15, -1.35];
    r.objeto('faca', faca, { pos: ESPERA_FACA, rot: [0, 0, 0], vis: false, quaternio: true });

    const iniciais = { destaque: 0, linhaT: 0, linhaC: 0, filete: 0, girar: 0, cura: 0, curaL: 0, lamCam: 1, rolou: 0 };
    centrosX.forEach((_, i) => { iniciais['mf' + i] = 0; iniciais['mb' + i] = 0; iniciais['lf' + i] = 0; iniciais['lb' + i] = 0; });
    XS.forEach((_, i) => { iniciais['apoio' + i] = 0; });
    for (const [k, v] of Object.entries(iniciais)) r.inicio(k, v);

    // ================================================================ movimentos
    // despeja uma linha de cola de xIni a xFim: o galão inclina em volta de Z com a boca para +X (o
    // corpo fica do lado de -X, longe da geladeira) só até a cola chegar à borda, mais 3° para ela
    // correr; como o nível desce durante o despejo, ele inclina um pouco mais até o fim. A borda de
    // despejo (BICO, medidas do galão) é o lado da orelha que fica para +X, a 79,5 mm do eixo.
    const BICO = new THREE.Vector3(-GALAO_DENTRO.borda, GALAO_DENTRO.topo, 0);
    const qDe = (ang) => qGalao(-ang);
    const MAIS = THREE.MathUtils.degToRad(3);
    // pontos de fora do galão (borda do fundo, borda de cima e a alça), para ele não encostar embaixo
    const CASCO = [];
    for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; CASCO.push(new THREE.Vector3(0.0791 * Math.cos(a), 0, 0.0791 * Math.sin(a)), new THREE.Vector3(0.0791 * Math.cos(a), 0.185, 0.0791 * Math.sin(a))); }
    for (const x of [-0.0852, 0.0852]) for (const y of [0.1435, 0.1809]) for (const z of [-0.0956, 0]) CASCO.push(new THREE.Vector3(x, y, z));
    const _v = new THREE.Vector3();
    // origem e rotação do galão com a borda de despejo no ponto `bico` (mundo)
    const poseGalao = (ang, bico) => {
      const q = qDe(ang), b = _v.copy(BICO).applyQuaternion(q);
      return { pos: [bico[0] - b.x, bico[1] - b.y, bico[2] - b.z], q, rot: eulerDe(q) };
    };
    // o fio sai 3 mm para fora da borda: a borda fica 3 mm antes do ponto da linha
    const bicoEm = (L, k) => [L.xIni + (L.xFim - L.xIni) * k - 0.003, L.y + L.altura, L.z + onda(k)];
    const FRENTE_ALTO = (x, y) => [x, Math.max(y, 1.02), -1.12];      // corredor no ar, na frente do aparador
    const DESPEJOS = {};
    let cheio = GALAO_CHEIO;
    r.inicio('nivel', GALAO_CHEIO);
    const despejar = (chave) => {
      const L = LINHAS[chave], dur = DUR_DESPEJO;
      // a linha gasta cerca de 7,5% do galão (240 mL de 3,3 L)
      const c0 = cheio, c1 = cheio - 0.075; cheio = c1;
      L.ang0 = liquido.inclinacaoDeDespejo(c0, qDe, BICO) + MAIS;
      L.ang1 = liquido.inclinacaoDeDespejo(c1, qDe, BICO) + MAIS;
      // altura da borda: o ponto mais baixo do galão inclinado fica 2,5 cm acima da superfície
      L.altura = 0.025 - Math.min(...[L.ang0, L.ang1].map((ang) => {
        const q = qDe(ang), b = BICO.clone().applyQuaternion(q).y;
        return Math.min(...CASCO.map((p) => p.clone().applyQuaternion(q).y)) - b;
      }));
      const y = L.y;
      const ini = poseGalao(L.ang0, bicoEm(L, 0)), fim = poseGalao(L.ang1, bicoEm(L, 1));
      const ar = (pose, sobe) => [pose.pos[0], pose.pos[1] + sobe, pose.pos[2]];
      const ERGUIDO = [GALAO_EM[0], GALAO_EM[1] + 0.30, GALAO_EM[2]];
      r.vai('galao.pos', ERGUIDO, 0.6);
      if (y > 0.5) r.vai('galao.pos', FRENTE_ALTO(GALAO_EM[0] + 0.15, y + 0.22), 0.6).vai('galao.pos', FRENTE_ALTO(ini.pos[0], y + 0.22), 0.7);
      const ate = y > 0.5 ? 0.9 : 1.2;                                 // a linha da lâmina começa na outra ponta, a 2 m do galão
      r.anima('galao.rot', eulerDe(qDe(L.ang0 * 0.5)), ate).vai('galao.pos', ar(ini, 0.08), ate);
      r.anima('galao.rot', ini.rot, 0.5).vai('galao.pos', ini.pos, 0.5);
      DESPEJOS[chave] = { t0: r.t };
      r.anima('nivel', c1, dur, reto).anima('galao.rot', fim.rot, dur, reto);
      r.anima('filete', 1, 0.15).anima(chave, 1, dur, reto).vai('galao.pos', fim.pos, dur, reto);
      r.anima('filete', 0, 0.15).anima('galao.rot', eulerDe(qDe(L.ang1 * 0.3)), 0.5).vai('galao.pos', ar(fim, 0.08), 0.5);
      if (y > 0.5) r.anima('galao.rot', G_PARADO, 0.8).vai('galao.pos', FRENTE_ALTO(fim.pos[0], y + 0.22), 0.8).vai('galao.pos', FRENTE_ALTO(GALAO_EM[0] + 0.15, y + 0.22), 1.0);
      else r.anima('galao.rot', G_PARADO, 0.8);
      r.vai('galao.pos', ERGUIDO, 0.8);
      r.vai('galao.pos', GALAO_EM, 0.4);
    };
    // espalha com a espátula dentada, do meio (zm) para as duas bordas, faixa por faixa, da esquerda
    // para a direita; prefixo das trilhas de cobertura ('m' no tampo, 'l' na lâmina)
    const espalhar = ({ pref, cx, y, zm, zf, zb, vel = 1.2 }) => {
      const de = (i) => [cx + centrosX[i], y, zm];
      const rotF = zf > zm ? ROT_MAIS_Z : ROT_MENOS_Z, rotB = zb > zm ? ROT_MAIS_Z : ROT_MENOS_Z;
      r.mostra('esp').anima('esp.rot', rotF, 0.6).vai('esp.pos', [cx + centrosX[0], y + 0.08, zm], 0.8).vai('esp.pos', de(0), 0.25);
      centrosX.forEach((c, i) => {
        const x = cx + c, tf = Math.abs(zf - zm) / vel, tb = Math.abs(zb - zm) / vel;
        // para uma borda (zf), volta pelo ar ao meio e vai para a outra (zb)
        r.anima(pref + 'f' + i, 1, tf, reto).vai('esp.pos', [x, y, zf], tf, reto);
        r.anima('esp.rot', rotB, 0.14).vai('esp.pos', [x, y + 0.03, zm], 0.14).vai('esp.pos', [x, y, zm], 0.04);
        r.anima(pref + 'b' + i, 1, tb, reto).vai('esp.pos', [x, y, zb], tb, reto);
        if (i < NF - 1) r.anima('esp.rot', rotF, 0.14).vai('esp.pos', [x + PASSO, y + 0.03, zm], 0.14).vai('esp.pos', [x + PASSO, y, zm], 0.04);
      });
      r.vai('esp.pos', [cx + centrosX[NF - 1], y + 0.10, zb], 0.4);
    };

    // ================================================================ roteiro
    r.etapa('porque').tomada('geral', 0.01);
    r.legenda('O tampo do aparador é de MDF revestido com uma lâmina decorativa de freijó. A Cola de Contato Tradicional é indicada para lâminas decorativas, madeira e compensado.').espera(1.2);
    r.anima('destaque', 1, 0.8).espera(4.2);
    r.tomada('tampo', 2.0).legenda('Rende 2x mais e não tem toluol. Depois de 10 minutos, fica sem cheiro.').destaca(/Rende/, /toluol/, /cheiro/).espera(4.4);
    r.legenda('Sem grumos e fácil de espalhar: a camada sai uniforme.').destaca(/grumos/, /Fácil/).espera(3.6);

    r.etapa('aplicacao').anima('destaque', 0, 0.6);
    r.legenda('O tampo precisa estar firme, nivelado e limpo, sem poeira, óleo ou umidade.');
    r.mostra('pano').vai('pano.livre', 0, 1.0).vai('pano.s', 1, 3.4, reto).vai('pano.livre', 1, 0.9).mostra('pano', false);
    // abre o galão e mistura com a espátula, do fundo até em cima
    r.tomada('galao', 1.4).legenda('Abra o galão e misture a cola com a espátula até ficar homogênea, do fundo até em cima.');
    r.vai('tampa.pos', [TAMPA_NO_GALAO[0], TAMPA_NO_GALAO[1] + 0.03, TAMPA_NO_GALAO[2]], 0.3);   // sai reta da borda e só então vira
    r.anima('tampa.rot', [Math.PI / 2, 0, 0], 0.7).vai('tampa.pos', [TAMPA_NO_GALAO[0], TAMPA_NO_GALAO[1] + 0.13, TAMPA_NO_GALAO[2]], 0.6);
    r.vai('tampa.pos', [TAMPA_EM[0], PISO + 0.16, TAMPA_EM[2]], 0.6).vai('tampa.rot', [Math.PI, 0, 0], 0.4).vai('tampa.pos', [TAMPA_EM[0], PISO + 0.0046, TAMPA_EM[2]], 0.4);   // vira no ar e só então desce
    const DENTRO = [GALAO_EM[0], PISO + 0.07, GALAO_EM[2]], NA_BOCA = [DENTRO[0], PISO + GALAO.altura + 0.10, DENTRO[2]];
    r.mostra('esp').vai('esp.pos', NA_BOCA, 0.8).vai('esp.pos', DENTRO, 0.6);
    r.vai('girar', 1, 2.4);
    r.vai('esp.pos', NA_BOCA, 0.5).vai('esp.pos', ESPERA_ESP, 0.6).mostra('esp', false);
    // primeira demão no MDF: linha no meio e espalhar do meio para as bordas
    r.tomada('tampo', 1.4).legenda('Despeje uma linha de cola no meio do tampo.');
    despejar('linhaT');
    r.legenda('Com a espátula dentada, espalhe do meio para as bordas, em camada uniforme.');
    r.tomada('esq', 0.8);
    espalhar({ pref: 'm', cx: XM, y: TY + 0.0003, zm: ZM, zf: TZF + 0.004, zb: TZB - 0.006 });
    r.tomada('tampo', 0.8);
    r.vai('esp.pos', ESPERA_ESP, 0.7).mostra('esp', false);
    r.cura(0).legenda('Em material poroso, como o MDF, a ficha recomenda uma segunda demão, de 20 a 30 minutos depois da primeira.').vai('cura', 1, 3.2);
    // a lâmina: deitada no chão, de face para baixo; linha no meio do verso e espalhar
    r.tomada('chao', 1.6).legenda('Aplique a cola também no verso da lâmina: o contato precisa de cola nas duas partes.');
    r.mostra('lam').espera(0.6);
    despejar('linhaC');
    espalhar({ pref: 'l', cx: XL, y: PISO + LAM.esp + 0.0003, zm: ZL, zf: ZL + P2 + S - 0.004, zb: ZL - P2 + 0.004 });
    r.vai('esp.pos', ESPERA_ESP, 0.8).mostra('esp', false);
    // fecha o galão: a tampa sobe acima da borda, vira indo para cima dele e desce reta
    r.vai('tampa.pos', [TAMPA_EM[0], PISO + 0.36, TAMPA_EM[2]], 0.4);
    r.anima('tampa.rot', TAMPA_ROT, 0.5).vai('tampa.pos', [TAMPA_NO_GALAO[0], PISO + 0.36, TAMPA_NO_GALAO[2]], 0.6).vai('tampa.pos', TAMPA_NO_GALAO, 0.4);
    // espera a secagem
    r.tomada('tampo', 1.4).cura(1).legenda('Espere de 5 a 10 minutos: a cola fica seca ao toque e pronta para unir.');
    r.anima('curaL', 2, 3.2).vai('cura', 2, 3.2);
    // sarrafos e a lâmina por cima
    r.cura(2).legenda('Depois de seca, a cola aceita a união por até 90 minutos. Ponha sarrafos no tampo e a lâmina por cima, para alinhar sem grudar.');
    sarrafos.forEach((s, i) => {
      r.mostra('sar' + i).vai('sar' + i + '.pos', [XS[i], TY + 0.10, ZS], 0.45).vai('sar' + i + '.pos', [XS[i], TY + 0.0003, ZS], 0.25);
    });
    // a lâmina sobe do chão, fica de pé girando e deita em cima dos sarrafos, de face para cima
    r.vai('lam.pos', [XL, 0.45, ZL], 0.9);
    XS.forEach((_, i) => r.anima('apoio' + i, 1, 0.01));   // daqui em diante a lâmina se apoia nos sarrafos
    r.anima('lam.rot', [Math.PI / 2, 0, 0], 1.0).vai('lam.pos', [XM, 1.22, -1.25], 1.0);
    r.anima('lam.rot', [0, 0, 0], 1.0).vai('lam.pos', [XM, TY + 0.23, ZM], 1.0).anima('lamCam', 0, 0.01).vai('lam.pos', NO_TAMPO, 0.8);
    // os sarrafos saem do meio para as pontas; a lâmina vai encostando na cola atrás deles
    r.tomada('tampo', 1.0).legenda('Alinhe a lâmina e tire os sarrafos do meio para as pontas: ela encosta na cola do centro para as bordas.');
    ORDEM_SAI.forEach((i) => {
      // o sarrafo sai inteiro por baixo da lâmina (55 cm para a frente) e só depois a lâmina desce ali
      r.vai('sar' + i + '.pos', [XS[i], TY + 0.0003, ZS - 0.55], 0.6, reto);
      r.anima('apoio' + i, 0, 0.45).vai('sar' + i + '.pos', [XS[i], TY + 0.22, ZS - 0.70], 0.45).mostra('sar' + i, false);
    });
    // rolete do centro para as bordas, em três fileiras
    r.legenda('Pressione com o rolete, do centro para as bordas, para tirar o ar e não formar bolhas.');
    const ZR = [ZM - 0.10, ZM + 0.10];
    const yR = TY + LAM.esp;
    const xEsq = TX0 + 0.03, xDir = TX1 - 0.03;
    r.mostra('rolo').vai('rolo.pos', [XM, yR + 0.10, ZR[0]], 0.8).vai('rolo.pos', [XM, yR, ZR[0]], 0.25);
    let andado = 0;
    ZR.forEach((z, k) => {
      for (const [x, lado] of [[xEsq, -1], [xDir, 1]]) {
        const d = Math.abs(x - XM), dur = d / 1.3;
        // eixo do rolo em Z; o cabo (inclinado para +Z no modelo) fica para trás do movimento
        r.anima('rolo.rot', [0, lado < 0 ? Math.PI / 2 : -Math.PI / 2, 0], 0.01);
        andado += d;
        r.anima('rolou', andado, dur, reto).vai('rolo.pos', [x, yR, z], dur, reto);
        const prox = lado > 0 && k < ZR.length - 1 ? ZR[k + 1] : z;
        r.vai('rolo.pos', [x, yR + 0.04, z], 0.15).vai('rolo.pos', [XM, yR + 0.04, prox], 0.4).vai('rolo.pos', [XM, yR, prox], 0.12);
      }
    });
    r.vai('rolo.pos', [XM, yR + 0.12, ZR[ZR.length - 1]], 0.4).vai('rolo.pos', ESPERA_ROLO, 0.6).mostra('rolo', false);
    // corte da sobra com o estilete, rente ao tampo: frente (da esquerda para a direita) e as pontas
    r.legenda('Corte a sobra com o estilete, rente ao tampo.');
    const yFaca = TY + LAM.esp * 0.5;
    const poseFaca = (mov, normal) => {
      // corpo para trás do movimento, 35° para baixo e 20° para fora da face; fio para cima
      const m = new THREE.Vector3(...mov), n = new THREE.Vector3(...normal), up = new THREE.Vector3(0, 1, 0);
      const eixo = m.clone().multiplyScalar(-Math.cos(0.61) * Math.cos(0.35)).addScaledVector(up, -Math.sin(0.61)).addScaledVector(n, Math.sin(0.35)).normalize();
      const lado = up.clone().addScaledVector(eixo, -up.dot(eixo)).normalize();
      return eulerDe(poseQ(eixo, lado, new THREE.Quaternion()));
    };
    const cortar = (de, para, mov, normal, nome) => {
      const rot = poseFaca(mov, normal);
      r.anima('faca.rot', rot, 0.5).vai('faca.pos', [de[0] - mov[0] * 0.05 + normal[0] * 0.05, de[1] - 0.04, de[2] - mov[2] * 0.05 + normal[2] * 0.05], 0.6);
      r.vai('faca.pos', de, 0.3);
      const dur = Math.hypot(para[0] - de[0], para[2] - de[2]) / 1.1;
      r.vai('faca.pos', para, dur, reto).mostra('solta_' + nome).anima('corte_' + nome, 1, 0.01);
      r.vai('faca.pos', [para[0] + normal[0] * 0.05, para[1] - 0.03, para[2] + normal[2] * 0.05], 0.3);
      // a sobra cortada cai no chão, deitada
      r.vai('solta_' + nome + '.pos', CAI[nome], 0.7);
    };
    ['frente', 'esq'].forEach((n) => r.inicio('corte_' + n, 0));
    r.mostra('faca');
    cortar([TX0 - S - 0.005, yFaca, TZF - 0.0006], [TX1 + 0.004, yFaca, TZF - 0.0006], [1, 0, 0], [0, 0, -1], 'frente');
    cortar([TX0 - 0.0006, yFaca, TZF - S - 0.005], [TX0 - 0.0006, yFaca, TZB - 0.012], [0, 0, 1], [-1, 0, 0], 'esq');
    r.vai('faca.pos', [TX0 - 0.08, TY + 0.06, TZF - 0.15], 0.5).vai('faca.pos', ESPERA_FACA, 0.8).mostra('faca', false);   // sai pela frente

    r.etapa('resultado').tomada('geral', 1.8);
    r.legenda('Lâmina colada sem bolhas, rente ao tampo do aparador.').espera(3.6);
    r.legenda('Rende 2x mais, sem toluol, sem cheiro após 10 minutos e fácil de espalhar.').destaca().espera(4.6);

    // ================================================================ a cada quadro
    const tmpQ = new THREE.Quaternion(), giroY = new THREE.Quaternion(), eixoY = new THREE.Vector3(0, 1, 0);
    const qPe = new THREE.Quaternion().setFromEuler(new THREE.Euler(...ROT_EM_PE));
    const boca = new THREE.Vector3(), FORA = new THREE.Vector3(1, 0, 0);
    const liso01 = (k) => { k = limita(k); return k * k * (3 - 2 * k); };
    r.liga((v, t) => {
      destaque.material.opacity = 0.38 * v('destaque') * (0.8 + 0.2 * Math.sin(t * 3.2));
      destaque.visible = v('destaque') > 0.01;
      // espátula girando dentro do galão (só enquanto está lá dentro)
      const gi = v('girar');
      if (gi > 0 && gi < 1) { giroY.setFromAxisAngle(eixoY, gi * Math.PI * 4); esp.quaternion.copy(qPe).premultiply(giroY); esp.position.y += 0.025 * Math.sin(gi * Math.PI * 6); }
      // galão despejando: a borda de despejo segue exatamente a linha e a inclinação acompanha o nível
      for (const [chave, L] of Object.entries(LINHAS)) {
        const k = v(chave);
        if (k > 0 && k < 1) {
          const p = poseGalao(L.ang0 + (L.ang1 - L.ang0) * k, bicoEm(L, k));
          galao.position.fromArray(p.pos); galao.quaternion.copy(p.q);
        }
      }
      reflexoDaCena(raiz);
      liquido.atualiza(v('nivel'));
      // fio: da borda de despejo (3 mm para fora, para +X) até a superfície embaixo
      const f = v('filete');
      if (f > 0.02) {
        boca.copy(BICO).applyMatrix4(galao.matrixWorld);
        const chao = boca.y > 0.5 ? LINHAS.linhaT.y : LINHAS.linhaC.y;
        filete.userData.atualiza(boca, FORA, chao, f);
      } else filete.visible = false;
      // linhas despejadas: escorrem a partir de onde o fio passou e somem onde a espátula já passou
      let cordao = null;
      for (const [chave, L] of Object.entries(LINHAS)) {
        const prog = centrosX.map((_, i) => [v(L.pref + 'f' + i), v(L.pref + 'b' + i)]);
        const zm = L.z, sf = Math.sign(L.zf - zm), sb = Math.sign(L.zb - zm);
        const limpo = (x, z) => {
          const i = Math.min(NF - 1, Math.max(0, Math.floor((x - (L.cx - L2)) / PASSO)));
          const d = z - zm, [pf, pb] = prog[i];
          return (pf > 0 && d * sf >= -0.0005 && d * sf <= Math.abs(L.zf - zm) * pf) || (pb > 0 && d * sb >= -0.0005 && d * sb <= Math.abs(L.zb - zm) * pb);
        };
        const tDesde = DESPEJOS[chave] ? t - DESPEJOS[chave].t0 : -1;
        L.faixa.userData.atualiza(tDesde, limpo, prog.map((p) => p[0].toFixed(3) + p[1].toFixed(3)).join());
        // passada em andamento: a cola recolhida vai na frente da espátula, diminuindo até a borda
        prog.forEach(([pf, pb], i) => {
          for (const [pp, alvo, sentido] of [[pf, L.zf, sf], [pb, L.zb, sb]]) {
            if (pp <= 0 || pp >= 1) continue;
            const curso = Math.abs(alvo - zm);
            cordao = { y: L.y, sentido, area: 0.5 * AREA_LINHA * liso01((pp * curso) / 0.03) * (1 - 0.9 * pp) };
          }
        });
      }
      if (cordao) { const e = v('esp.pos'); boca.set(e[0], cordao.y, e[2]); cordaoEsp.userData.atualiza(boca, cordao.sentido, cordao.area); }
      else cordaoEsp.visible = false;
      // camadas: cada faixa cresce do meio para a borda atrás da espátula
      centrosX.forEach((_, i) => {
        camMdf.userData.progresso(2 * i, v('mf' + i)); camMdf.userData.progresso(2 * i + 1, v('mb' + i));
        camLam.userData.progresso(2 * i, v('lf' + i)); camLam.userData.progresso(2 * i + 1, v('lb' + i));
      });
      // a segunda demão volta a deixar a camada molhada (cura 0) e ela seca de novo
      filmeMdf.estado(v('cura')); filmeLam.estado(v('curaL'));
      // os sulcos da espátula se nivelam um pouco enquanto a cola seca
      filmeMdf.mat.normalScale.setScalar(1.0 - 0.22 * limita(v('cura') / 2)); filmeLam.mat.normalScale.setScalar(1.0 - 0.22 * limita(v('curaL') / 2));
      grupoLam.visible = v('lamCam') > 0.5;
      // lâmina: dobra sobre os sarrafos
      XS.forEach((_, i) => { apoio[i] = v('apoio' + i); });
      dobrar();
      // sobras: somem da lâmina quando o corte termina (a cópia solta cai)
      for (const n of Object.keys(sobras)) sobras[n].visible = v('corte_' + n) < 0.5;
      // rolete: o rolo gira com o que andou
      rolo.userData.rolo.rotation.x = -v('rolou') / RAIO_ROLETE;
      faca.userData.lamina(1);
    });
  },
};
