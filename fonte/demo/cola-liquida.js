// Cola de contato enquanto ainda é líquido: dentro do galão, no fio que cai dele, na linha despejada
// na superfície e no cordão que a espátula empurra.
//
// Aparência (ficha Cascola Tradicional Sem Toluol e fichas técnicas de adesivos de contato de
// policloropreno): líquido viscoso amarelado, cor de mel. Onde a cola é grossa (no galão, no fio, no
// meio da linha despejada) ela fica opaca e brilhante; onde é fina (a borda da poça) fica translúcida
// e só escurece e dá brilho ao que está embaixo. Despejada, ela escorre e se nivela em poucos
// segundos numa faixa larga e chata, com as marcas do fio dobrando sobre si mesmo, que somem ao
// nivelar (não é um cordão redondo como o de um silicone saindo do bico).
//
//   liquidoNoGalao(galao, raiz)    a superfície da cola dentro do galão, sempre na horizontal
//   criarFilete()                  o fio que cai da borda do galão
//   faixaDeCola({ … })             a linha despejada: malha de alturas que escorre e some onde a espátula passa
//   cordaoDaEspatula(largura)      a cola acumulada na frente da espátula
import * as THREE from 'three';

// cores (espaço linear, como o three.js guarda): grossa = mel claro; fina = âmbar escuro e translúcido
export const COR_GROSSA = new THREE.Color('#a8722a');
const COR_FINA = new THREE.Color('#6e4212');
// Reflexo: o líquido usa o ambiente da cena com força própria (a cena usa 0,3 para tudo; com isso a
// cola ficava opaca como massa). Os materiais criados aqui entram nesta lista e recebem o ambiente
// em reflexoDaCena, chamada a cada quadro pela demonstração.
const MATERIAIS = [];
const REFLEXO = 0.85;
export function reflexoDaCena(obj) {
  let cena = obj; while (cena.parent) cena = cena.parent;
  const amb = cena.environment;
  if (!amb) return;
  for (const m of MATERIAIS) if (m.envMap !== amb) { m.envMap = amb; m.envMapIntensity = REFLEXO; m.needsUpdate = true; }
}
const liso = (a, b, v) => { const k = Math.min(1, Math.max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };

// ---------------------------------------------------------------- material
// Brilho de líquido: rugosidade baixa e verniz (clearcoat) cheio. Na borda (superfície de lado para
// quem olha) a cor clareia um pouco, como a luz atravessando o mel. Com `corte`, descarta o que fica
// fora do volume do galão ('tampo': a superfície horizontal recortada no cilindro de dentro) ou acima
// do nível ('boca': o disco da boca, molhado só onde a cola chega).
export function materialColaLiquida({ corte = null, vertices = false } = {}) {
  const mat = new THREE.MeshPhysicalMaterial({
    name: 'ColaContatoLiquida', color: vertices ? 0xffffff : COR_GROSSA, vertexColors: vertices,
    roughness: 0.08, clearcoat: 0.7, clearcoatRoughness: 0.04, specularIntensity: 0.6, transparent: vertices, side: THREE.DoubleSide,
  });
  const u = corte ? {
    uParaLocal: { value: new THREE.Matrix4() }, uRaio: { value: 0.0768 }, uY0: { value: 0 }, uY1: { value: 0.2 }, uNivel: { value: 9 },
  } : null;
  mat.userData.corte = u;
  MATERIAIS.push(mat);
  mat.onBeforeCompile = (sh) => {
    let frag = sh.fragmentShader.replace('#include <opaque_fragment>', `
      float fresnelMel = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 3.0);
      outgoingLight += diffuseColor.rgb * fresnelMel * 0.16;
      #include <opaque_fragment>`);
    if (u) {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vMundoCola;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n  vMundoCola = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      frag = `varying vec3 vMundoCola; uniform mat4 uParaLocal; uniform float uRaio, uY0, uY1, uNivel;\n` + frag.replace('void main() {', `void main() {
        vec3 noGalao = (uParaLocal * vec4(vMundoCola, 1.0)).xyz;
        ${corte === 'tampo'
          ? 'if (length(noGalao.xz) > uRaio || noGalao.y < uY0 || noGalao.y > uY1) discard;'
          : 'if (vMundoCola.y > uNivel) discard;'}`);
    }
    sh.fragmentShader = frag;
  };
  mat.customProgramCacheKey = () => 'cola-liquida-' + (corte || '') + (vertices ? '-v' : '');
  return mat;
}

// ---------------------------------------------------------------- dentro do galão
// Medidas do galão de 2,8 kg (galao_tradicional.glb; centro do fundo na origem, eixo +Y):
// cilindro de dentro com 76,8 mm de raio, do fundo (6,5 mm) até a altura da tampa (183,5 mm); boca
// com 72 mm de raio; a borda (friso) com 79,5 mm de raio a 185 mm de altura.
export const GALAO_DENTRO = { raio: 0.0768, y0: 0.0065, y1: 0.1835, boca: 0.072, borda: 0.0795, topo: 0.185 };
// Fração do volume de dentro ocupada pela cola com o galão cheio (nível a 155 mm, como no modelo).
export const GALAO_CHEIO = (0.155 - GALAO_DENTRO.y0) / (GALAO_DENTRO.y1 - GALAO_DENTRO.y0);

// O nível da cola é calculado por amostras fixas do volume de dentro: com o galão em qualquer
// inclinação, o nível é a altura abaixo da qual fica a fração `cheio` das amostras. A superfície é um
// plano horizontal recortado no cilindro (por isso ela continua na horizontal quando o galão inclina)
// e o disco da boca fica molhado onde está abaixo do nível (a cola chegando na borda para sair).
export function liquidoNoGalao(galao, raiz) {
  const D = GALAO_DENTRO;
  const N = 2400, amostras = new Float32Array(N * 3), alturas = new Float32Array(N);
  let s = 977;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    const r = D.raio * Math.sqrt((i + rnd()) / N), a = 2 * Math.PI * rnd();
    amostras[i * 3] = r * Math.cos(a); amostras[i * 3 + 1] = D.y0 + (D.y1 - D.y0) * rnd(); amostras[i * 3 + 2] = r * Math.sin(a);
  }
  // altura do nível ao longo de `cima` (a vertical do mundo escrita nas medidas do galão)
  const nivelLocal = (cima, cheio) => {
    for (let i = 0; i < N; i++) alturas[i] = amostras[i * 3] * cima.x + amostras[i * 3 + 1] * cima.y + amostras[i * 3 + 2] * cima.z;
    alturas.sort();
    return alturas[Math.min(N - 1, Math.max(0, Math.round(cheio * (N - 1))))];
  };

  // a cola parada do modelo dá lugar à superfície calculada (a parede e o fundo de dentro são Galao_Dentro)
  const antigo = galao.getObjectByName('Galao_Cola');
  if (antigo) antigo.visible = false;

  // superfície (no mundo, horizontal) e boca molhada (no galão)
  const matTampo = materialColaLiquida({ corte: 'tampo' }), matBoca = materialColaLiquida({ corte: 'boca' });
  const ut = matTampo.userData.corte, ub = matBoca.userData.corte;
  ut.uRaio.value = D.raio; ut.uY0.value = D.y0; ut.uY1.value = D.y1;
  const tampo = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34).rotateX(-Math.PI / 2), matTampo);
  tampo.name = 'Galao_Cola_Superficie'; tampo.renderOrder = 1;
  raiz.add(tampo);
  const boca = new THREE.Mesh(new THREE.CircleGeometry(D.boca, 48).rotateX(-Math.PI / 2), matBoca);
  boca.position.y = D.y1; boca.name = 'Galao_Cola_Boca';
  galao.add(boca);

  const qInv = new THREE.Quaternion(), cima = new THREE.Vector3(), origem = new THREE.Vector3(), eixo = new THREE.Vector3(), p = new THREE.Vector3();
  let chave = '';
  return {
    nivelLocal,
    // chamar a cada quadro, depois de posicionar o galão; `cheio` de 0 a 1
    atualiza(cheio) {
      galao.updateMatrixWorld(true);
      const vis = galao.visible && cheio > 0.001;
      tampo.visible = boca.visible = vis;
      if (!vis) return;
      galao.getWorldQuaternion(qInv).invert();
      const k = galao.matrixWorld.elements.map((v) => v.toFixed(5)).join() + cheio.toFixed(4);
      if (k === chave) return;
      chave = k;
      cima.set(0, 1, 0).applyQuaternion(qInv);
      const h = nivelLocal(cima, cheio);
      galao.getWorldPosition(origem);
      const nivel = origem.y + h;
      ut.uParaLocal.value.copy(galao.matrixWorld).invert();
      ub.uNivel.value = nivel; ut.uNivel.value = nivel;
      // o plano passa pelo eixo do galão na altura do nível
      eixo.set(0, 1, 0).transformDirection(galao.matrixWorld);
      const t = eixo.y > 0.05 ? (nivel - origem.y) / eixo.y : 0.1;
      p.copy(origem).addScaledVector(eixo, t); p.y = nivel + 0.0001;
      tampo.parent.updateMatrixWorld(true);
      tampo.position.copy(tampo.parent.worldToLocal(p));
    },
    // inclinação (radianos) em que a cola chega à borda mais baixa, com o galão girando por `qDe(ang)`
    // e a borda de despejo em `bico` (medidas do galão)
    inclinacaoDeDespejo(cheio, qDe, bico) {
      let a = 0.05, b = 1.5;
      const dif = (ang) => { cima.set(0, 1, 0).applyQuaternion(qInv.copy(qDe(ang)).invert()); return nivelLocal(cima, cheio) - bico.dot(cima); };
      for (let i = 0; i < 30; i++) { const m = (a + b) / 2; if (dif(m) < 0) a = m; else b = m; }
      return (a + b) / 2;
    },
  };
}

// ---------------------------------------------------------------- o fio que cai
// Sai da borda como uma lâmina larga e fina, fecha num fio redondo em 2 cm e afina enquanto cai (a
// velocidade aumenta e a vazão é a mesma: raio ∝ 1/√v). No fim, abre um pouco onde bate na superfície.
export function criarFilete() {
  const NR = 22, NS = 14, pos = new Float32Array(NR * NS * 3), idx = [];
  for (let i = 0; i < NR - 1; i++) for (let j = 0; j < NS; j++) {
    const a = i * NS + j, b = i * NS + ((j + 1) % NS), c = a + NS, d = b + NS;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  const malha = new THREE.Mesh(g, materialColaLiquida());
  malha.name = 'ColaFilete'; malha.castShadow = true; malha.frustumCulled = false; malha.visible = false;
  const VAZAO = 7.5e-5, V0 = 0.3;   // m³/s (a linha de 120 mL/m a 0,6 m/s) e velocidade na borda
  // topo: ponto na borda (mundo); fora: direção horizontal para fora da boca; fundoY: a superfície
  malha.userData.atualiza = (topo, fora, fundoY, fluxo) => {
    malha.visible = fluxo > 0.02 && topo.y > fundoY + 0.005;
    if (!malha.visible) return;
    const L = topo.y - fundoY, q = VAZAO * fluxo;
    const lado = new THREE.Vector3(-fora.z, 0, fora.x);   // tangente da borda
    for (let i = 0; i < NR; i++) {
      const sv = i / (NR - 1), d = L * Math.pow(sv, 1.5);
      const v = Math.sqrt(V0 * V0 + 2 * 9.81 * d), r = Math.sqrt(q / (Math.PI * v));
      const abre = Math.exp(-d / 0.012);
      const a = r + (Math.max(r, 0.012 * Math.sqrt(fluxo)) - r) * abre;   // largura (ao longo da borda)
      const b = r + (Math.min(r, 0.003) - r) * abre;                       // espessura
      const pe = 1 + 0.45 * liso(L - 0.004, L, d);                         // abre onde bate
      const sai = 0.003 * (1 - Math.exp(-d / 0.008));
      for (let j = 0; j < NS; j++) {
        const t = (j / NS) * Math.PI * 2, k = (i * NS + j) * 3;
        pos[k] = topo.x + fora.x * (sai + b * pe * Math.cos(t)) + lado.x * a * pe * Math.sin(t);
        pos[k + 1] = topo.y - d;
        pos[k + 2] = topo.z + fora.z * (sai + b * pe * Math.cos(t)) + lado.z * a * pe * Math.sin(t);
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  return malha;
}

// ---------------------------------------------------------------- a linha despejada
// Malha de alturas sobre a superfície (grade de 4 mm ao longo da linha e 2 mm atravessado). A linha é
// depositada de xIni até xFim durante `dur` segundos; cada ponto escorre a partir do instante em que o
// fio passou: a largura cresce de 9 mm para cerca de 48 mm em ~1,5 s e a altura cai na mesma
// proporção (a seção, 120 mm², não muda). O perfil é de poça (topo quase chato e borda que afina,
// translúcida, onde a cola molha a superfície) e as ondas atravessadas do fio dobrando quase somem
// enquanto nivela (fica um ondulado raso que quebra o reflexo). As pontas são arredondadas.
//   area: seção da linha (m²); onda(k): desvio do meio em z no ponto k (0 a 1) do despejo
//   atualiza(tDesde, limpo): tDesde = segundos desde o começo do despejo; limpo(x, z) = a espátula já passou
export function faixaDeCola({ xIni, xFim, z, y, dur, area = 1.2e-4, onda = () => 0, semente = 1 }) {
  const passoX = 0.004, passoZ = 0.002, MEIA = 0.038;
  const xa = Math.min(xIni, xFim) - 0.03, xb = Math.max(xIni, xFim) + 0.03;
  const NX = Math.ceil((xb - xa) / passoX) + 1, NZ = Math.ceil((2 * MEIA) / passoZ) + 1, NV = NX * NZ;
  const pos = new Float32Array(NV * 3), nor = new Float32Array(NV * 3), cor = new Float32Array(NV * 4), h = new Float32Array(NV);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const v = j * NX + i;
    pos[v * 3] = xa + i * passoX; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z - MEIA + j * passoZ; nor[v * 3 + 1] = 1;
  }
  const idx = new Uint32Array((NX - 1) * (NZ - 1) * 6);
  let n = 0;
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const a = j * NX + i, b = a + 1, c = a + NX, d = c + 1;
    idx[n++] = a; idx[n++] = c; idx[n++] = b; idx[n++] = b; idx[n++] = c; idx[n++] = d;
  }
  const g = new THREE.BufferGeometry();
  const aPos = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage);
  const aNor = new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage);
  const aCor = new THREE.BufferAttribute(cor, 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('position', aPos); g.setAttribute('normal', aNor); g.setAttribute('color', aCor);
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3((xa + xb) / 2, y, z), (xb - xa) / 2 + 0.05);
  const malha = new THREE.Mesh(g, materialColaLiquida({ vertices: true }));
  malha.name = 'ColaFaixa'; malha.receiveShadow = true; malha.renderOrder = 3; malha.visible = false;

  // variação fixa ao longo da linha (borda irregular, fio mais grosso ou mais fino)
  let sm = 7919 * semente;
  const rnd = () => ((sm = (sm * 16807) % 2147483647) / 2147483647);
  const ruido = (escala) => {   // ruído suave, um valor por coluna, de -1 a 1
    const nos = Array.from({ length: Math.ceil(NX * passoX / escala) + 2 }, () => rnd() * 2 - 1);
    return Float32Array.from({ length: NX }, (_, i) => {
      const f = (i * passoX) / escala, k = Math.floor(f), t = f - k, u = t * t * (3 - 2 * t);
      return nos[k] * (1 - u) + nos[k + 1] * u;
    });
  };
  const nLarg = ruido(0.05), nLarg2 = ruido(0.013), nArea = ruido(0.09), fase = rnd() * 6.28;
  const HW = 0.024, PERFIL = 1.513;   // ∫ (1 - u²)^0,6 du de -1 a 1

  let chave = '', temCola = false;
  malha.userData.atualiza = (tDesde, limpo, chaveLimpo = '') => {
    if (tDesde < 0) { malha.visible = false; return; }
    const k = (tDesde < dur + 5 ? tDesde.toFixed(3) : 'nivelada') + '|' + chaveLimpo;
    if (k === chave) { malha.visible = temCola; return; }   // nada mudou: fica como estava
    chave = k;
    const kCabeca = Math.min(1, tDesde / dur), dx = xFim - xIni;
    let algum = false;
    for (let i = 0; i < NX; i++) {
      const x = xa + i * passoX;
      const kx = Math.min(kCabeca, Math.max(0, (x - xIni) / dx));
      const xs = xIni + dx * kx, fora = x - xs;             // além das pontas: distância até a ponta
      const idade = Math.max(0, tDesde - kx * dur);
      const meia = HW * (1 + 0.12 * nLarg[i] + 0.04 * nLarg2[i]) * (1 - 0.62 * Math.exp(-idade / 0.6));
      // seção: um pouco mais de cola onde o fio começou; afinando quando ele para
      const A = area * (1 + 0.08 * nArea[i]) * (1 + 0.3 * Math.exp(-kx / 0.02)) * (1 - 0.55 * liso(0.93, 1, kx));
      const alto = A / (meia * PERFIL);
      const ondas = (0.16 * Math.exp(-idade / 0.7) + 0.035) * Math.sin((x / 0.0045) * 6.283 + fase + 0.6 * nLarg2[i]);
      const zc = z + onda(kx);
      for (let j = 0; j < NZ; j++) {
        const v = j * NX + i, zz = z - MEIA + j * passoZ;
        const u = Math.hypot(zz - zc, fora) / meia;
        let hv = u < 1 ? alto * Math.pow(1 - u * u, 0.6) * (1 + ondas * (1 - u * u)) : 0;
        if (hv > 0 && limpo(x, zz)) hv = 0;
        h[v] = hv;
        if (hv > 0) algum = true;
      }
    }
    temCola = malha.visible = algum;
    if (!algum) return;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const v = j * NX + i, hv = h[v];
      pos[v * 3 + 1] = y + hv;
      const hl = h[j * NX + Math.max(0, i - 1)], hr = h[j * NX + Math.min(NX - 1, i + 1)];
      const hd = h[Math.max(0, j - 1) * NX + i], hu = h[Math.min(NZ - 1, j + 1) * NX + i];
      const nx = -(hr - hl) / (2 * passoX), nz = -(hu - hd) / (2 * passoZ), l = Math.hypot(nx, 1, nz);
      nor[v * 3] = nx / l; nor[v * 3 + 1] = 1 / l; nor[v * 3 + 2] = nz / l;
      const grossa = liso(0.00025, 0.0016, hv);
      cor[v * 4] = COR_FINA.r + (COR_GROSSA.r - COR_FINA.r) * grossa;
      cor[v * 4 + 1] = COR_FINA.g + (COR_GROSSA.g - COR_FINA.g) * grossa;
      cor[v * 4 + 2] = COR_FINA.b + (COR_GROSSA.b - COR_FINA.b) * grossa;
      cor[v * 4 + 3] = hv < 0.00003 ? 0 : 0.32 + 0.63 * grossa;
    }
    aPos.needsUpdate = aNor.needsUpdate = aCor.needsUpdate = true;
  };
  return malha;
}

// ---------------------------------------------------------------- na frente da espátula
// O que a lâmina recolhe da linha vai na frente dela, como um cordão deitado de seção em lente (meia
// largura a, altura 0,55 a), afinando nas pontas da lâmina.
//   atualiza(centro, sentido, area): centro = ponto de contato dos dentes (mundo); sentido = +1 ou -1
//   (para onde a espátula anda, em z); area = seção do cordão (m²)
export function cordaoDaEspatula(largura) {
  const NX = 33, NA = 11, pos = new Float32Array(NX * NA * 3), idx = [];
  for (let i = 0; i < NX - 1; i++) for (let j = 0; j < NA - 1; j++) {
    const a = i * NA + j, b = a + 1, c = a + NA, d = c + 1;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setIndex(idx);
  const malha = new THREE.Mesh(g, materialColaLiquida());
  malha.name = 'ColaCordaoEspatula'; malha.castShadow = true; malha.receiveShadow = true; malha.frustumCulled = false; malha.visible = false;
  malha.userData.atualiza = (centro, sentido, area) => {
    malha.visible = area > 2e-6;
    if (!malha.visible) return;
    const a = Math.sqrt(area / 0.733);
    for (let i = 0; i < NX; i++) {
      const x = (i / (NX - 1) - 0.5) * largura, fim = Math.sqrt(Math.max(0, 1 - Math.pow((2 * x) / largura, 8)));
      const ai = a * (0.35 + 0.65 * fim) * (1 + 0.06 * Math.sin(x * 210 + 0.7)), H = 0.55 * ai * fim;
      for (let j = 0; j < NA; j++) {
        const s = (j / (NA - 1)) * 2 - 1, k = (i * NA + j) * 3;
        pos[k] = centro.x + x;
        pos[k + 1] = centro.y + H * (1 - s * s) + 0.0001;
        pos[k + 2] = centro.z + sentido * (ai + 0.0015 + s * ai);
      }
    }
    g.attributes.position.needsUpdate = true;
    g.computeVertexNormals();
  };
  return malha;
}
