// A cena 3D: luz, céu, câmera, voos de câmera e o laço que desenha a casa.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { VISAO_GERAL, CONTORNO_DA_CASA } from './dados.js';
import { $, estado, comodoPorId, reduzMovimento, toque } from './util.js';
import { carregarCasa } from './modelo.js';
import { posicionarPinos } from './pinos.js';

// Devolve os comandos da cena, ou null se o navegador não tiver WebGL.
export function iniciarCena(canvas, { aoProgresso }) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  } catch (e) {
    return null;
  }
  const palco = $('[data-palco]');
  const pequeno = Math.min(innerWidth, innerHeight) < 700;

  // ---- resolução: começa por um orçamento de pixels e depois se ajusta ao aparelho.
  // Dentro de um cômodo todo pixel da tela é parede, louça ou vidro (fora, boa parte é céu): o quadro
  // fica mais caro, e quem decide a fluidez é a resolução. O laço mede o tempo entre quadros seguidos;
  // se o aparelho não acompanha, a resolução baixa, e volta a subir devagar quando sobra folga.
  // ?resolucao=1.5 no endereço fixa a resolução (para testar num tablet da feira).
  const fixa = Number(new URLSearchParams(location.search).get('resolucao')) || 0;
  const res = {
    max: fixa || Math.min(devicePixelRatio, pequeno ? 1.75 : 2),
    min: fixa || Math.min(devicePixelRatio, 1) * 0.8,
    atual: 0, teto: Infinity, amostras: [], folga: 0, antes: null, travado: false, trocas: 0,
  };
  const ORCAMENTO = 2.6e6;   // pixels por quadro no começo: pouco mais que uma tela Full HD
  const resolucaoInicial = () => {
    const w = canvas.clientWidth || innerWidth, h = canvas.clientHeight || innerHeight;
    return Math.max(res.min, Math.min(res.max, Math.sqrt(ORCAMENTO / (w * h))));
  };
  function usarResolucao(pr) {
    pr = Math.round(pr * 20) / 20;
    if (pr === res.atual) return;
    res.atual = pr;
    res.trocas++;
    renderer.setPixelRatio(pr);
    precisaDesenhar = true;
  }
  const mediana = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
  // recebe o tempo (ms) entre dois quadros desenhados um atrás do outro
  function medirQuadro(dt) {
    if (fixa || dt > 250) return;            // tranco (compilação, carga de arquivo): não conta
    res.amostras.push(dt);
    if (res.amostras.length < 30) return;
    const m = mediana(res.amostras);
    res.amostras.length = 0;
    if (res.antes) {
      // acabou de baixar: se não melhorou, quem segura não é a placa de vídeo (modo de economia de
      // bateria, que prende em 30 quadros): volta para onde estava e para de baixar
      const antes = res.antes;
      res.antes = null;
      if (m > antes.m * 0.88) { res.travado = true; res.teto = Infinity; usarResolucao(antes.pr); return; }
    }
    if (m > 25 && !res.travado && res.atual > res.min + 0.01) {
      res.antes = { pr: res.atual, m };
      res.teto = res.atual * 0.9;             // não volta tão cedo para a resolução que pesou
      res.folga = 0;
      usarResolucao(Math.max(res.min, res.atual * 0.8));
    } else if (m < 18) {
      if (++res.folga >= 4 && res.atual < Math.min(res.max, res.teto) - 0.01) {
        res.folga = 0;
        usarResolucao(Math.min(res.max, res.teto, res.atual * 1.15));
      }
    } else res.folga = 0;
  }
  // ao entrar ou sair de um cômodo o peso muda: recomeça a medir (dentro, parte do orçamento)
  function recomecarResolucao(dentro) {
    res.teto = Infinity; res.travado = false; res.amostras.length = 0; res.folga = 0; res.antes = null;
    if (dentro) usarResolucao(Math.min(res.atual, resolucaoInicial()));
  }
  let precisaDesenhar = true;
  usarResolucao(resolucaoInicial());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const HORIZONTE = new THREE.Color('#dbe6ef');
  scene.fog = new THREE.Fog(HORIZONTE, 45, 150);

  // céu: degradê do azul Cascola até o horizonte claro. O shader escreve a cor direto na tela, sem a
  // conversão de linear para sRGB que o three.js faz nos outros materiais: a cor da base já entra
  // convertida, para o céu terminar na mesma cor da névoa do gramado, sem uma linha no horizonte
  const ceu = new THREE.Mesh(
    new THREE.SphereGeometry(400, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false,
      uniforms: { topo: { value: new THREE.Color('#163f72') }, meio: { value: new THREE.Color('#79a6d2') }, base: { value: HORIZONTE.clone().convertLinearToSRGB() } },
      vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 topo; uniform vec3 meio; uniform vec3 base; varying vec3 vP; void main(){ float h = max(vP.y, 0.0); vec3 c = mix(base, meio, smoothstep(0.0, 0.18, h)); c = mix(c, topo, smoothstep(0.18, 0.75, h)); gl_FragColor = vec4(c, 1.0); }',
    }),
  );
  ceu.renderOrder = -1;
  scene.add(ceu);

  // ---- luz
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  scene.add(new THREE.HemisphereLight('#dcebff', '#5f6b3c', 0.55));
  const sol = new THREE.DirectionalLight('#fff0dc', 3.6);
  sol.position.set(-11, 16, 18);
  sol.castShadow = true;
  const sombraGrande = !pequeno && !toque && renderer.capabilities.maxTextureSize >= 8192;
  sol.shadow.mapSize.set(sombraGrande ? 4096 : 2048, sombraGrande ? 4096 : 2048);
  Object.assign(sol.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 70 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.03;
  scene.add(sol, sol.target);

  // ---- câmera
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 900);
  const controles = new OrbitControls(camera, canvas);
  Object.assign(controles, {
    enableDamping: true, dampingFactor: 0.08, enablePan: false, enableZoom: false,
    minDistance: 7, maxDistance: 46, minPolarAngle: 0.2, maxPolarAngle: 1.42, rotateSpeed: 0.7,
  });

  const ultimaMatriz = new THREE.Matrix4();
  const redesenhar = () => { precisaDesenhar = true; };

  // ---- enquadramento: no celular em pé, afasta a câmera para caber a casa
  let ajuste = 1;
  function redimensionar() {
    precisaDesenhar = true;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    const aspecto = w / h;
    // dentro de um cômodo a lente abre mais: o cômodo é pequeno e a parede está logo atrás da câmera
    camera.fov = estado.dentro ? (aspecto < 1 ? 72 : 50) : (aspecto < 1 ? 50 : 38);
    camera.aspect = aspecto;
    camera.updateProjectionMatrix();
    const ref = Math.tan(THREE.MathUtils.degToRad(38) / 2) * 1.6;
    const atual = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * aspecto;
    ajuste = Math.max(1, ref / atual) * (aspecto < 1 ? 0.92 : 1);
    aplicarDeslocamento(true);
  }

  // ---- a casa inteira na área livre da tela (celular e tablet em pé, celular deitado)
  // compacta: telas em que o título, o menu e a barra do navegador disputam espaço com a casa.
  // vistaGeral: a câmera está do lado de fora, mostrando a casa inteira (nenhum cômodo escolhido).
  const compacta = () => canvas.clientWidth < canvas.clientHeight || canvas.clientHeight < 450;
  const vistaGeral = () => !estado.dentro && !estado.comodo && estado.modo !== 'demo';
  const blocoAbertura = document.querySelector('[data-abertura]');
  const botaoVoltar = document.querySelector('[data-acao="voltar"]');
  const gaveta = document.querySelector('[data-gaveta]');
  const alca = document.querySelector('.gaveta__alca');
  // Retângulo do canvas (px) que sobra entre os elementos da página: acima do título na abertura (ao
  // lado dele, com o celular deitado); abaixo do botão Voltar e fora da alça ao explorar; fora do menu
  // quando ele está aberto. O menu e a alça ficam embaixo ou do lado, conforme a tela (css/). Usa as
  // medidas de layout (offset*), que já são as finais enquanto o menu ainda desliza.
  function areaLivre() {
    const w = canvas.clientWidth, h = canvas.clientHeight, emPe = w < h;
    const a = { x0: 0, y0: 0, x1: w, y1: h };
    const alcaEmbaixo = alca && alca.offsetWidth > alca.offsetHeight;
    const abertura = estado.modo === 'abertura', aberto = estado.menuAberto && gaveta;
    if (abertura && emPe) a.y1 = blocoAbertura?.offsetTop ?? h;
    if (abertura && !emPe) a.x0 = Math.min(w * 0.42, (blocoAbertura?.offsetLeft ?? 0) + (blocoAbertura?.querySelector('h1 span')?.offsetWidth ?? 0));
    if (!abertura && !aberto && emPe && botaoVoltar && !botaoVoltar.hidden) a.y0 = botaoVoltar.offsetTop + botaoVoltar.offsetHeight;
    if (aberto && gaveta.offsetWidth < w * 0.8) a.x1 = w - gaveta.offsetWidth;
    else if (aberto) a.y1 = h - gaveta.offsetHeight;
    if (alcaEmbaixo && !abertura) a.y1 -= alca.offsetHeight;
    if (alca && !alcaEmbaixo) a.x1 -= alca.offsetWidth;
    const mx = (a.x1 - a.x0) * 0.05, my = (a.y1 - a.y0) * 0.07;
    return { x0: a.x0 + mx, y0: a.y0 + my, x1: a.x1 - mx, y1: a.y1 - my };
  }
  // Com a câmera na direção `dir` (vetor unitário do alvo para a câmera), a menor distância em que o
  // contorno da casa cabe na área livre (bisseção) e o deslocamento da imagem (fração da tela, como em
  // setViewOffset) que põe o contorno no meio dela.
  const _f = new THREE.Vector3(), _r = new THREE.Vector3(), _u = new THREE.Vector3(), _c = new THREE.Vector3(), CIMA = new THREE.Vector3(0, 1, 0);
  function casaNaArea(dir, alvo) {
    const w = canvas.clientWidth, h = canvas.clientHeight, a = areaLivre();
    const s = h / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2);   // pixels por unidade de tangente
    _f.copy(dir).negate(); _r.crossVectors(_f, CIMA).normalize(); _u.crossVectors(_r, _f);
    const projetar = (dist) => {
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const p of CONTORNO_DA_CASA) {
        _c.set(p[0], p[1], p[2]).sub(alvo).addScaledVector(dir, -dist);
        const z = _c.dot(_f), x = _c.dot(_r) / z * s, y = _c.dot(_u) / z * s;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { x0, x1, y0, y1 };
    };
    let perto = 16, longe = 160;
    for (let i = 0; i < 24; i++) {
      const m = (perto + longe) / 2, c = projetar(m);
      if (c.x1 - c.x0 > a.x1 - a.x0 || c.y1 - c.y0 > a.y1 - a.y0) perto = m; else longe = m;
    }
    const c = projetar(longe);
    return {
      dist: longe,
      x: (w / 2 + (c.x0 + c.x1) / 2 - (a.x0 + a.x1) / 2) / w,
      y: (h / 2 - (c.y0 + c.y1) / 2 - (a.y0 + a.y1) / 2) / h,
    };
  }
  // limites do zoom e da névoa para a distância em que a casa cabe na tela
  function ajustarDistancias(dist) {
    controles.maxDistance = Math.max(46, dist * 1.15);
    scene.fog.near = Math.max(45, dist + 10); scene.fog.far = scene.fog.near + 105;
  }
  // A área livre mudou (o menu abriu ou fechou): a câmera vai para a distância em que a casa cabe,
  // sem mudar o ângulo que a pessoa escolheu.
  const _dir = new THREE.Vector3();
  function acomodar() {
    if (!compacta() || !vistaGeral() || estado.modo === 'abertura' || voo) return;
    _dir.subVectors(camera.position, controles.target);
    const atual = _dir.length(), { dist } = casaNaArea(_dir.normalize(), controles.target);
    if (Math.abs(dist / atual - 1) < 0.02) return;
    ajustarDistancias(dist);
    const alvo = controles.target.toArray();
    voar({ camera: _dir.multiplyScalar(dist).add(controles.target).toArray(), alvo, exato: true }, 0.7);
  }

  // União dos retângulos (na tela) do painel da demonstração e do Zeca, ou null se não estão à mostra.
  const painelDemo = document.querySelector('.demo__painel'), zeca = document.querySelector('[data-zeca]');
  function retanguloDoPainel() {
    const p = painelDemo?.getBoundingClientRect();
    if (!p || !p.width) return null;
    const z = zeca?.getBoundingClientRect();
    if (!z || !z.width) return p;
    return { left: Math.min(p.left, z.left), right: Math.max(p.right, z.right), top: Math.min(p.top, z.top), bottom: Math.max(p.bottom, z.bottom) };
  }

  // ---- deslocamento da imagem: a casa sai de trás do título e do menu aberto
  const desloc = { x: 0, y: 0 };
  function deslocamentoDesejado() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    const largo = w / h > 1.15 && w > 900;
    if (compacta() && vistaGeral()) {
      _dir.subVectors(camera.position, controles.target);
      if (_dir.lengthSq() > 1) return casaNaArea(_dir.normalize(), controles.target);
    }
    if (estado.modo === 'abertura') return largo ? { x: -0.16, y: 0.02 } : { x: 0, y: -0.07 };
    // Na demonstração, a imagem sai de trás do painel e do Zeca. O retângulo ocupado por eles é
    // medido na tela; a cena é centrada na maior área livre: à direita dele (altura toda) ou acima
    // dele (largura toda). x negativo leva a imagem para a direita; y positivo, para cima.
    if (estado.modo === 'demo') {
      const ocupado = retanguloDoPainel(), c = canvas.getBoundingClientRect();
      if (ocupado) {
        const direita = Math.max(0, c.right - ocupado.right) * h, acima = Math.max(0, ocupado.top - c.top) * w;
        // a demonstração pode pedir a coluna à direita (estado.areaDemo = 'direita', para assuntos em
        // pé), quando ela tem pelo menos 35 % da largura da tela
        const pedeDireita = estado.areaDemo === 'direita' && c.right - ocupado.right > w * 0.35;
        if (pedeDireita || direita > acima) return { x: -Math.min(0.3, (ocupado.right - c.left) / w / 2), y: 0.01 };
        return { x: 0, y: Math.min(0.3, (c.bottom - ocupado.top) / h / 2) };
      }
      return largo ? { x: -Math.min(0.24, 250 / w), y: 0.02 } : { x: 0, y: 0.16 };
    }
    // menu aberto: a casa sai de trás dele, pelo tamanho que ele tem nesta tela (cada arquivo de
    // css/ põe o menu num lugar: do lado, ou embaixo no celular em pé)
    if (estado.menuAberto && gaveta) {
      const r = gaveta.getBoundingClientRect();
      if (r.width < w * 0.8) return { x: Math.min(0.3, r.width / w / 2), y: 0 };       // de lado
      if (r.height < h * 0.95) return { x: 0, y: Math.min(0.32, r.height / h / 2) };    // embaixo
    }
    if (largo) return { x: 0, y: 0.02 };
    // dentro de um cômodo a câmera já está perto: a imagem fica no meio
    return { x: 0, y: estado.dentro ? 0 : 0.06 };
  }
  // A aproximação é medida em tempo (constante de 0,2 s), e não em quadros: em aparelho lento a imagem
  // chega ao lugar na mesma hora que em aparelho rápido.
  let ultimoDesloc = 0;
  function aplicarDeslocamento(instantaneo) {
    const alvo = deslocamentoDesejado();
    const agora = performance.now(), dt = Math.min(0.25, (agora - ultimoDesloc) / 1000);
    ultimoDesloc = agora;
    const k = instantaneo || reduzMovimento ? 1 : 1 - Math.exp(-dt / 0.2);
    const nx = desloc.x + (alvo.x - desloc.x) * k, ny = desloc.y + (alvo.y - desloc.y) * k;
    if (!instantaneo && Math.abs(nx - desloc.x) < 1e-5 && Math.abs(ny - desloc.y) < 1e-5) return;
    desloc.x = nx; desloc.y = ny;
    const w = canvas.clientWidth, h = canvas.clientHeight;
    camera.setViewOffset(w, h, desloc.x * w, desloc.y * h, w, h);
    precisaDesenhar = true;
  }

  // `v` é um enquadramento de fonte/dados.js: { camera: [x, y, z], alvo: [x, y, z] }
  // `exato`: enquadramento de dentro de um cômodo; não afasta no celular em pé (a parede está logo atrás)
  function vista(v) {
    const alvo = new THREE.Vector3(...v.alvo);
    if (v.geral) {
      // tela compacta: a distância sai do tamanho da área livre, e não de um fator fixo
      const dir = new THREE.Vector3(...v.camera).sub(alvo);
      const dist = compacta() ? casaNaArea(dir.clone().normalize(), alvo).dist : dir.length() * ajuste;
      ajustarDistancias(dist);
      return { pos: alvo.clone().add(dir.setLength(dist)), alvo };
    }
    const off = new THREE.Vector3(...v.camera).sub(alvo).multiplyScalar(v.exato ? 1 : ajuste);
    return { pos: alvo.clone().add(off), alvo };
  }

  // ---- voo de câmera: interpola em volta do alvo (não atravessa a casa)
  // `reto`: velocidade constante (a câmera acompanha uma ferramenta que anda em linha reta)
  // Se a câmera já está na posição de destino (menos de 3 cm), só o alvo gira em volta dela, como
  // quem vira a cabeça (`cabeca`): a posição anda em linha reta só a diferença que sobrar.
  // Devolve uma promessa: true quando chega, false se alguém mexeu na câmera no caminho.
  let voo = null;
  const esf = new THREE.Spherical(), esfA = new THREE.Spherical(), esfB = new THREE.Spherical();
  function voar(v, dur = 1.6, reto = false) {
    const destino = vista(v);
    esfA.setFromVector3(camera.position.clone().sub(controles.target));
    esfB.setFromVector3(destino.pos.clone().sub(destino.alvo));
    let dT = esfB.theta - esfA.theta;
    if (dT > Math.PI) dT -= Math.PI * 2;
    if (dT < -Math.PI) dT += Math.PI * 2;
    voo?.chegou(false);
    return new Promise((chegou) => {
      voo = {
        reto, chegou, t0: performance.now(), dur: reduzMovimento ? 0.01 : dur * 1000,
        cabeca: camera.position.distanceTo(destino.pos) < 0.03 ? { de: camera.position.clone(), ate: destino.pos } : null,
        alvoA: controles.target.clone(), alvoB: destino.alvo,
        a: { r: esfA.radius, phi: esfA.phi, theta: esfA.theta }, b: { r: esfB.radius, phi: esfB.phi, theta: esfA.theta + dT },
      };
      controles.enabled = false;
    });
  }
  const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  // põe a câmera direto num enquadramento, sem voo
  function enquadrar(v) {
    const d = vista(v);
    voo?.chegou(false);
    voo = null;
    camera.position.copy(d.pos); controles.target.copy(d.alvo); camera.lookAt(d.alvo);
    aoMudarModo();
    precisaDesenhar = true;
  }

  // ---- passeio automático na abertura: balanço lento em volta da casa
  // ultimoToque: instante (ms) do último começo ou fim de toque na câmera; segurando: dedo/botão
  // ainda na tela (entre os eventos 'start' e 'end' dos controles)
  let ultimoToque = 0, segurando = false;
  controles.addEventListener('start', () => { ultimoToque = performance.now(); segurando = true; voo?.chegou(false); voo = null; controles.enabled = true; });
  controles.addEventListener('end', () => { ultimoToque = performance.now(); segurando = false; });
  let base = null;

  // Chamada quando o site troca entre 'abertura', 'explorar' e 'demo'.
  function aoMudarModo() {
    precisaDesenhar = true;
    const explorar = estado.modo !== 'abertura';
    controles.enabled = explorar || !toque;
    controles.enableZoom = explorar;
    base = null;
  }

  // ---- barreira: dentro de um cômodo a câmera não sai do vão livre do cômodo (a caixa).
  // A posição pedida pelos controles é presa na caixa componente a componente (clamp): quando o giro
  // leva a câmera para fora, ela desliza rente à parede e continua olhando para o alvo. O clamp é
  // uma função contínua da posição, então a câmera nunca dá salto nem para no meio do giro.
  // Os móveis não seguram a câmera: os que ficam entre a câmera e o alvo (ou em volta da lente)
  // ficam transparentes enquanto atrapalham (esmaecer). A posição "desejada" volta depois do
  // desenho, para o giro e a pinça continuarem de onde estavam.
  let barreira = null;
  const desejada = new THREE.Vector3(), _d = new THREE.Vector3();
  const raio = new THREE.Raycaster();
  // caixa = [x0, y0, z0, x1, y1, z1] (o vão livre do cômodo, em metros);
  // obstaculos = malhas que podem ficar transparentes; folga = distância mínima até a parede
  function limitar(def) {
    soltarEsmaecidos();
    barreira = def ? {
      caixa: new THREE.Box3(new THREE.Vector3(def.caixa[0], def.caixa[1], def.caixa[2]), new THREE.Vector3(def.caixa[3], def.caixa[4], def.caixa[5])).expandByScalar(-(def.folga ?? 0.1)),
      obstaculos: def.obstaculos || [],
      caixas: new Map(),   // malha -> { caixa no mundo, matriz com que foi calculada }
    } : null;
    precisaDesenhar = true;
  }
  // Diz se a malha `o` pode atrapalhar a vista: só se está visível (visible = true nela e em todos
  // os pais; o Raycaster testa as malhas mesmo invisíveis). Os obstáculos são só malhas do cômodo:
  // as ferramentas das demonstrações nunca ficam transparentes, as peças do cômodo que uma
  // demonstração move (presas num pivô) ficam.
  // peça escondida não bloqueia, e a peça que a demonstração usa (marca __demo, posta pelo palco.js)
  // é o assunto da cena: ela nunca fica transparente
  function bloqueia(o) {
    for (let p = o; p; p = p.parent) if (!p.visible || p.userData.__demo) return false;
    return true;
  }
  function prenderCamera() {
    camera.position.clamp(barreira.caixa.min, barreira.caixa.max);
    camera.lookAt(controles.target);
  }

  // ---- móveis transparentes
  // esmaecidos: malha -> { orig: material original, mats: cópias transparentes, opac: opacidade
  // original de cada cópia, k: fator atual (1 = normal, ESMAECIDO = transparente) }
  const ESMAECIDO = 0.16, VEL_ESMAECER = 5;   // fator mínimo; quanto o fator anda por segundo
  const esmaecidos = new Map();
  const atrapalham = new Set(), _caixa = new THREE.Box3();
  // caixa da malha no mundo, recalculada só quando a matriz dela muda (peça movida pela demonstração)
  function caixaDe(o) {
    let c = barreira.caixas.get(o);
    if (!c) { c = { caixa: new THREE.Box3(), matriz: new THREE.Matrix4() }; barreira.caixas.set(o, c); c.matriz.elements[0] = NaN; }
    // só a geometria da própria malha (sem as filhas: a cola e as sobras presas na fita da borda davam
    // uma caixa de 1 a 2 m, e a câmera caía "dentro" dela)
    if (!c.matriz.equals(o.matrixWorld)) {
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      c.caixa.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld); c.matriz.copy(o.matrixWorld);
    }
    return c.caixa;
  }
  // Junta em `atrapalham` as malhas que cortam o segmento câmera → alvo (até 4 cm antes do alvo,
  // que fica no ar, perto da peça) e as que envolvem a lente (caixa da malha, aumentada 8 cm,
  // contendo a câmera: uma lateral de móvel colada na lente tamparia meia tela).
  function procurarAtrapalhando() {
    atrapalham.clear();
    if (!barreira.obstaculos.length) return;
    _d.subVectors(controles.target, camera.position);
    const dist = _d.length();
    if (dist > 0.05) {
      raio.set(camera.position, _d.divideScalar(dist));
      raio.near = 0; raio.far = dist - 0.04;
      for (const h of raio.intersectObjects(barreira.obstaculos, false)) if (bloqueia(h.object)) atrapalham.add(h.object);
    }
    for (const o of barreira.obstaculos) {
      if (atrapalham.has(o) || !bloqueia(o)) continue;
      if (_caixa.copy(caixaDe(o)).expandByScalar(0.08).containsPoint(camera.position)) atrapalham.add(o);
    }
  }
  // Leva o fator de cada malha para ESMAECIDO (se atrapalha) ou para 1 (se não). Na primeira vez a
  // malha ganha cópias do material com transparent = true e depthWrite = false (o que está atrás
  // aparece através dela); quando o fator volta a 1, o material original volta para a malha.
  function esmaecer(dt) {
    for (const o of atrapalham) {
      if (esmaecidos.has(o)) continue;
      const orig = o.material, lista = Array.isArray(orig) ? orig : [orig];
      const mats = lista.map((m) => { const c = m.clone(); c.transparent = true; c.depthWrite = false; return c; });
      o.material = Array.isArray(orig) ? mats : mats[0];
      esmaecidos.set(o, { orig, mats, opac: mats.map((m) => m.opacity), k: 1 });
    }
    for (const [o, e] of esmaecidos) {
      // se outra parte do site trocou o material da malha nesse meio-tempo, ela deixa de ser cuidada aqui
      if (o.material !== (Array.isArray(e.orig) ? e.mats : e.mats[0])) { e.mats.forEach((m) => m.dispose()); esmaecidos.delete(o); continue; }
      const alvoK = atrapalham.has(o) ? ESMAECIDO : 1;
      if (e.k === alvoK) continue;
      e.k = alvoK < e.k ? Math.max(alvoK, e.k - VEL_ESMAECER * dt) : Math.min(alvoK, e.k + VEL_ESMAECER * dt);
      e.mats.forEach((m, i) => { m.opacity = e.opac[i] * e.k; });
      precisaDesenhar = true;
      if (e.k >= 1) { o.material = e.orig; e.mats.forEach((m) => m.dispose()); esmaecidos.delete(o); }
    }
  }
  // devolve na hora o material original de todas as malhas (ao sair do cômodo)
  function soltarEsmaecidos() {
    for (const [o, e] of esmaecidos) {
      if (o.material === (Array.isArray(e.orig) ? e.mats : e.mats[0])) o.material = e.orig;
      e.mats.forEach((m) => m.dispose());
    }
    esmaecidos.clear();
    precisaDesenhar = true;
  }

  // ---- exposição: a demonstração com peça branca em parede branca pede uma exposição menor (como numa
  // foto): a parede sai do branco puro e o brilho e a sombra do cordão aparecem. A troca leva ~0,5 s.
  const EXPOSICAO = 1;
  let exposicaoAlvo = EXPOSICAO;
  function acertarExposicao(dt) {
    const e = renderer.toneMappingExposure, falta = exposicaoAlvo - e;
    if (!falta) return;
    renderer.toneMappingExposure = Math.abs(falta) < 0.002 ? exposicaoAlvo : e + falta * (1 - Math.exp(-dt / 0.18));
    precisaDesenhar = true;
  }

  // ---- laço de desenho
  const tmp = new THREE.Vector3();
  const visivel = { palco: true, aba: true };
  const ganchos = [];   // funções chamadas a cada quadro (demonstração, pontos do cômodo)
  let rodando = false, anterior = 0, desenhouAntes = false, ultimoDesenho = 0;
  function quadro(agora) {
    if (!(visivel.palco && visivel.aba)) { rodando = false; return; }
    rodando = true;
    requestAnimationFrame(quadro);
    const dt = anterior ? Math.min(0.1, (agora - anterior) / 1000) : 0.016;
    anterior = agora;
    for (const fn of ganchos) fn(agora);   // a demonstração anda aqui

    if (voo) {
      const t = Math.min(1, (agora - voo.t0) / voo.dur);
      const k = voo.reto ? t : suave(t);
      controles.target.lerpVectors(voo.alvoA, voo.alvoB, k);
      if (voo.cabeca) camera.position.lerpVectors(voo.cabeca.de, voo.cabeca.ate, k);
      else {
        esf.set(
          THREE.MathUtils.lerp(voo.a.r, voo.b.r, k),
          THREE.MathUtils.lerp(voo.a.phi, voo.b.phi, k),
          THREE.MathUtils.lerp(voo.a.theta, voo.b.theta, k),
        );
        camera.position.copy(controles.target).add(tmp.setFromSpherical(esf));
      }
      camera.lookAt(controles.target);
      if (t >= 1) { const fim = voo; voo = null; aoMudarModo(); fim.chegou(true); }
    } else {
      // balanço automático na abertura
      if (estado.modo === 'abertura' && !reduzMovimento && agora - ultimoToque > 5000) {
        esf.setFromVector3(tmp.copy(camera.position).sub(controles.target));
        if (!base) base = { theta: esf.theta, t: agora };
        esf.theta = base.theta + Math.sin((agora - base.t) / 1000 * 0.16) * 0.42;
        camera.position.copy(controles.target).add(tmp.setFromSpherical(esf));
      } else if (estado.modo === 'abertura') {
        base = null;
      }
      controles.update();
    }

    aplicarDeslocamento(false);
    acertarExposicao(dt);

    const preso = !!barreira;
    if (preso) { desejada.copy(camera.position); prenderCamera(); procurarAtrapalhando(); esmaecer(dt); }
    // só desenha quando algo mudou (economiza bateria no tablet)
    camera.updateMatrixWorld();
    let desenhou = false;
    if (precisaDesenhar || !camera.matrixWorld.equals(ultimaMatriz)) {
      if (desenhouAntes) medirQuadro(agora - ultimoDesenho);
      desenhou = true;
      ultimoDesenho = agora;
      renderer.render(scene, camera);
      posicionarPinos(camera, canvas);
      for (const fn of aoDesenhar) fn(camera, canvas);
      ultimaMatriz.copy(camera.matrixWorld);
      precisaDesenhar = false;
      if (esperandoDesenho.length) for (const ok of esperandoDesenho.splice(0)) ok();
    }
    if (preso) camera.position.copy(desejada);
    desenhouAntes = desenhou;
  }
  const aoDesenhar = [];   // funções chamadas depois de cada desenho (gotas que acompanham a cena)
  const esperandoDesenho = [];   // promessas que esperam o próximo desenho (a cortina só abre depois dele)
  function iniciarLoop() { if (!rodando) { anterior = 0; desenhouAntes = false; requestAnimationFrame(quadro); } }

  // ---- posição inicial
  redimensionar();
  const v0 = vista(VISAO_GERAL);
  camera.position.copy(v0.pos);
  controles.target.copy(v0.alvo);
  controles.update();
  aoMudarModo();

  let areaAntes = '';
  new ResizeObserver(() => {
    const antes = ajuste, area = canvas.clientWidth + 'x' + canvas.clientHeight;
    redimensionar();
    // dentro de um cômodo quem cuida do enquadramento é a barreira; na tela compacta a distância
    // depende da largura e da altura, e não só da proporção
    const mudou = Math.abs(antes - ajuste) > 0.01 || (compacta() && area !== areaAntes);
    areaAntes = area;
    if (mudou && !voo && estado.modo !== 'demo' && !estado.dentro) {
      const v = vista(estado.comodo ? comodoPorId[estado.comodo] : VISAO_GERAL);
      camera.position.copy(v.pos); controles.target.copy(v.alvo); controles.update();
      aplicarDeslocamento(true);
    }
  }).observe(canvas);
  // para de desenhar quando a casa sai da tela ou a aba fica em segundo plano
  new IntersectionObserver(([en]) => { visivel.palco = en.isIntersecting; iniciarLoop(); }).observe(palco);
  document.addEventListener('visibilitychange', () => { visivel.aba = !document.hidden; iniciarLoop(); });

  if (location.search.includes('depurar')) {
    window.__cena3d = {
      THREE, scene, camera, controles, redesenhar, renderer,
      // posição em que a câmera foi desenhada no último quadro (já presa pela barreira)
      desenhada: () => new THREE.Vector3().setFromMatrixPosition(ultimaMatriz).toArray(),
      limite: () => barreira && { min: barreira.caixa.min.toArray(), max: barreira.caixa.max.toArray() },
      resolucao: () => ({ ...res, amostras: res.amostras.length, pixels: renderer.domElement.width * renderer.domElement.height }),
      medirQuadro,
    };
  }

  return {
    carregar: () => carregarCasa({ scene, renderer, aoProgresso, redesenhar }),
    voar, enquadrar, acomodar, aoMudarModo, iniciarLoop, redesenhar, limitar, redimensionar, recomecarResolucao,
    // usados pelo interior dos cômodos e pelas demonstrações
    tres: { scene, camera, controles, renderer, sol },
    aoQuadro: (fn) => ganchos.push(fn),
    aoDesenhar: (fn) => aoDesenhar.push(fn),
    // exposição da imagem (1 = a do site); sem valor, volta ao normal. `ja`: sem a passagem suave
    exposicao(v = EXPOSICAO, ja = false) { exposicaoAlvo = v; if (ja) renderer.toneMappingExposure = v; precisaDesenhar = true; },
    ultimoToque: () => ultimoToque,
    segurando: () => segurando,
    // Move o alvo e a câmera juntos por `d` ([x, y, z]): o ângulo e a distância que a pessoa
    // escolheu continuam os mesmos (usado para o foco acompanhar a demonstração)
    mover(d) {
      if (voo || !(d[0] || d[1] || d[2])) return;
      _d.set(d[0], d[1], d[2]);
      controles.target.add(_d); camera.position.add(_d);
      precisaDesenhar = true;
    },
    // promessa que se cumpre quando o próximo quadro tiver sido desenhado
    depoisDoDesenho: () => new Promise((ok) => { esperandoDesenho.push(ok); precisaDesenhar = true; iniciarLoop(); }),
    emVoo: () => !!voo,
  };
}
