// Pinceladas de vai e vem para o pincel das demonstrações.
//
// pincelar(r, op) escreve no roteiro as trilhas `nome.pos`, `nome.rot` e `nome.pressao` de uma
// sequência de meias pinceladas sobre uma faixa reta da superfície, de `de` (u = 0) até `para` (u = 1).
// `trajeto` é a lista de valores de u visitados em ordem (ex.: [0, .3, .15, .5, .35, ...]); cada
// trecho entre dois valores é uma meia pincelada, com a curva `suave` (acelera no começo e freia no
// fim, onde o sentido inverte). O objeto do pincel deve ser ligado com r.objeto(..., { quaternio: true }),
// para a rotação entre poses seguir o caminho mais curto.
//
// Pose: o eixo do cabo é normal·cos(i) − direção·sentido·sin(i) + extra, isto é, o cabo fica para
// trás do movimento, inclinado de i em relação à normal; nas meias pinceladas que avançam (sentido +)
// i = inclinaIda e nas que voltam i = inclinaVolta (menor), então o cabo balança sem girar o pincel
// em volta do próprio eixo (o "lado" da ferramenta é fixo). Cada meia pincelada tem pequenas variações
// pseudoaleatórias (gerador congruencial com semente fixa, sempre iguais): tamanho, duração,
// inclinação, torção do cabo e deslocamento lateral.
//
// A cada quadro (uma ligação por pincel, registrada na primeira chamada):
//  1. cerdas: a velocidade do pincel vem da diferença de posição na trilha em `atraso` segundos; as
//     pontas das cerdas são deslocadas para trás do movimento (proporcional à velocidade e à pressão,
//     trilha `nome.pressao`), comprimidas ao longo do eixo e abertas;
//  2. altura: durante o contato, a mesma deformação do shader das cerdas (pecas.js, pincelCascola) é
//     refeita nos vértices, e o pincel é levado na direção da normal até o ponto mais baixo ficar a
//     FOLGA da superfície. A correção é ponderada pela pressão, que sobe e desce em PRESSAO_DUR
//     segundos na chegada e na saída, para não haver salto.
import * as THREE from 'three';
import { limita, suave } from './motor.js';
import { fundoNaDirecao, girar } from './pecas.js';

const FOLGA = 0.0003;                              // ponto mais baixo das cerdas até a superfície (m)
const PRESSAO_DUR = 0.08;
const quat = new THREE.Quaternion(), euler = new THREE.Euler();

// soma ou subtrai 2π em cada ângulo para ficar perto do ângulo anterior (o slerp não precisa, mas as
// trilhas ficam legíveis e o valor final continua perto do anterior para os trechos seguintes)
function perto(e, ref) {
  return e.map((a, i) => { let b = a; while (b - ref[i] > Math.PI) b -= 2 * Math.PI; while (b - ref[i] < -Math.PI) b += 2 * Math.PI; return b; });
}
// gerador congruencial (Park-Miller): número em [-1, 1]
function sorteio(semente) {
  let s = Math.max(1, Math.floor(semente * 7919) % 2147483646);
  return () => { s = (s * 16807) % 2147483647; return (s / 2147483647) * 2 - 1; };
}

// Lista de u de um vai e vem que avança de `de` até `ate` (frações da faixa): cada ida avança
// `ida` e cada volta recua `volta` (volta < ida); termina com uma ida até `ate`.
export function vaiEVem(de, ate, ida, volta) {
  const s = Math.sign(ate - de), u = [de];
  let x = de;
  for (let n = 0; n < 200; n++) {
    const frente = x + s * ida;
    if ((frente - ate) * s >= -ida * 0.25) break;  // a próxima ida já chega (ou quase) na ponta
    u.push(frente);
    x = frente - s * volta;
    u.push(x);
  }
  u.push(ate);
  return u;
}

export function pincelar(r, op) {
  const {
    nome = 'pincel', obj, de, para, normal, extra = [0, 0, 0], lado = null,
    inclinaIda = 0.45, inclinaVolta = 0.08, trajeto, velocidade = 0.5, tempoMinimo = 0.17,
    variacao = 1, lateral = 0, semente = 1, cobertura = null, entrada = null, saida = null,
    cerdas = {},
  } = op;
  const A = new THREE.Vector3(...de), B = new THREE.Vector3(...para), n = new THREE.Vector3(...normal).normalize();
  const dir = B.clone().sub(A), L = dir.length(); dir.normalize();
  const transv = new THREE.Vector3().crossVectors(n, dir).normalize();   // direção lateral na superfície
  const ladoV = lado ? new THREE.Vector3(...lado) : dir;
  const rnd = sorteio(semente);
  const nomeRot = nome + '.rot', nomePos = nome + '.pos', nomePressao = nome + '.pressao';
  if (!obj.userData.contato) {
    r.inicio(nomePressao, 0);
    obj.userData.contato = { planos: [] };
    r.liga(ligacaoDoPincel(r, nome, obj, cerdas));
  }

  // pose para o sentido s (+1 avançando para `para`, -1 voltando), com inclinação i e torção tor
  const ePara = (s, i, tor) => {
    const eixo = n.clone().multiplyScalar(Math.cos(i)).addScaledVector(dir, -s * Math.sin(i)).add(new THREE.Vector3(...extra)).addScaledVector(transv, tor);
    return girar(eixo.toArray(), ladoV.toArray());
  };
  // altura nominal da origem (sem a deformação das cerdas): a ligação acerta a altura no contato
  const altura = (e) => FOLGA + fundoNaDirecao(obj, quat.setFromEuler(euler.set(e[0], e[1], e[2])), n.toArray());
  const ponto = (u, off, h) => A.clone().addScaledVector(dir, u * L).addScaledVector(transv, off).addScaledVector(n, h).toArray();

  // ---- entrada: sobe do ponto atual, vai por cima do início e desce até encostar
  const tEntrada = r.t;
  const u0 = trajeto[0], s0 = Math.sign((trajeto[1] ?? u0 + 1) - u0) || 1;
  let poseAnt = perto(ePara(s0, inclinaIda, 0), r.fimDe(nomeRot));
  let hAnt = altura(poseAnt);
  if (entrada) {
    const { altura: sobe = 0.03, dur = 0.5 } = entrada;
    const atual = new THREE.Vector3(...r.fimDe(nomePos));
    const acima = new THREE.Vector3(...ponto(u0, 0, hAnt + sobe));
    const meio = atual.clone().lerp(acima, 0.5).addScaledVector(n, sobe * 0.5);
    r.anima(nomeRot, poseAnt, dur * 0.8);
    r.vai(nomePos, meio.toArray(), dur * 0.45).vai(nomePos, acima.toArray(), dur * 0.3).vai(nomePos, ponto(u0, 0, hAnt), dur * 0.25);
  }
  const t0 = r.t;
  r.anima(nomePressao, 1, PRESSAO_DUR);

  // ---- meias pinceladas
  let uAnt = u0, maior = limita(u0);
  const minU = Math.min(...trajeto), maxU = Math.max(...trajeto);
  for (let k = 1; k < trajeto.length; k++) {
    const ultimo = k === trajeto.length - 1;
    let u = trajeto[k];
    const s = Math.sign(u - uAnt) || 1;
    // tamanho: ±12 % na ponta da meia pincelada (a última chega exatamente ao fim)
    if (!ultimo) u = limita(u + (u - uAnt) * 0.12 * variacao * rnd(), minU, maxU);
    const i = (s > 0 ? inclinaIda : inclinaVolta) + 0.06 * variacao * rnd();
    const tor = 0.05 * variacao * rnd();
    const pose = perto(ePara(s, i, tor), poseAnt);
    const h = altura(pose);
    const off = lateral * variacao * rnd();
    const dist = Math.abs(u - uAnt) * L;
    const dur = Math.max(tempoMinimo, dist / velocidade) * (1 + 0.1 * variacao * rnd());
    r.anima(nomeRot, pose, dur * 0.4);
    if (cobertura && u > maior) {
      // a cobertura acompanha o pincel: c(k) = máx(c0, u(k)), com u(k) na mesma curva suave da
      // posição (uma pincelada que começa antes do início da faixa só cobre depois de passar por u = 0)
      const ua = uAnt, ub = u, c0 = maior, c1 = limita(u);
      r.anima(cobertura, c1, dur, (k) => (Math.max(c0, limita(ua + (ub - ua) * suave(k))) - c0) / (c1 - c0 || 1));
      maior = c1;
    }
    r.vai(nomePos, ponto(u, off, h), dur, suave);
    poseAnt = pose; hAnt = h; uAnt = u;
  }
  const t1 = r.t;
  obj.userData.contato.planos.push({ t0, t1: t1 + PRESSAO_DUR, ponto: de, normal: n.toArray() });

  // ---- saída: levanta pela normal
  if (saida) {
    const { altura: sobe = 0.03, dur = 0.3 } = saida;
    r.anima(nomePressao, 0, PRESSAO_DUR).vai(nomePos, ponto(uAnt, 0, hAnt + sobe), dur);
  }
  // trecho em ritmo natural (palco.js não acelera): o contato e os saltos curtos (até 3 cm) entre uma
  // pincelada e outra; a chegada de longe e a ida embora continuam no ritmo da demonstração
  (r.naturais ||= []).push([entrada && entrada.altura < 0.03 ? tEntrada : t0, saida && saida.altura < 0.03 ? r.t : t1]);
  return { u: uAnt, t0, t1 };                       // t0 e t1: começo e fim do contato
}

// Tomada `nome` em linha reta (reto = true) durante o contato de uma pincelada já escrita
// (resultado de pincelar): a câmera acompanha o pincel do começo ao fim do contato.
export function tomadaDoContato(r, nome, { t0, t1 }) {
  const agora = r.t;
  r.t = t0; r.tomada(nome, t1 - t0, true);
  r.t = agora;
}

// Vértices das cerdas no espaço do pincel, para refazer a deformação do shader no processador:
// por malha, a matriz malha -> pincel e, por vértice, x, y, z (espaço da malha) e a curva (1 - y/L)².
function vertices(obj) {
  const u = obj.userData.cerdas;
  if (!u) return null;                             // pincel feito em código: sem a deformação do shader
  obj.updateMatrixWorld(true);
  const inv = obj.matrixWorld.clone().invert(), malhas = [];
  obj.traverse((o) => {
    if (!o.isMesh || !/Cerdas/.test(o.name)) return;
    const M = inv.clone().multiply(o.matrixWorld), a = o.geometry.attributes.position;
    const pts = new Float32Array(a.count * 4);
    for (let i = 0; i < a.count; i++) {
      const y = a.getY(i), c = Math.min(1, Math.max(0, 1 - y / u.L.value));
      pts.set([a.getX(i), y, a.getZ(i), c * c], i * 4);
    }
    malhas.push({ M, pts });
  });
  return malhas;
}

function ligacaoDoPincel(r, nome, obj, { quanto = 0.004, aperta = 0.0011, abre = 0.16, atraso = 0.06, rapido = 0.2 }) {
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), d = new THREE.Vector3(), qi = new THREE.Quaternion();
  const n = new THREE.Vector3(), nObj = new THREE.Vector3(), m = new THREE.Vector3(), P = new THREE.Vector3(), mt = new THREE.Matrix3(), inv = new THREE.Matrix4();
  let malhas;
  return (v, t) => {
    const pr = limita(v(nome + '.pressao') ?? 0);
    // 1. cerdas
    p1.fromArray(r.valor(nome + '.pos', t)); p0.fromArray(r.valor(nome + '.pos', Math.max(0, t - atraso)));
    d.subVectors(p1, p0);
    const vel = d.length() / atraso;
    if (vel > 1e-5 && pr > 0) d.multiplyScalar(-quanto * pr * limita(vel / rapido) / d.length()); else d.set(0, 0, 0);
    qi.copy(obj.quaternion).invert(); d.applyQuaternion(qi);
    obj.userData.dobrar(d.x, d.z, d.y * pr + pr * aperta);
    obj.userData.abrir(pr * abre);
    // 2. altura no contato
    if (pr <= 0) return;
    const plano = obj.userData.contato.planos.find((p) => t >= p.t0 - 0.01 && t <= p.t1 + 0.01);
    if (!plano) return;
    malhas ||= vertices(obj);
    if (!malhas) return;
    const u = obj.userData.cerdas, dob = u.dobra.value, k = u.abre.value * 0.9;
    n.fromArray(plano.normal); P.fromArray(plano.ponto);
    obj.updateMatrixWorld(true);
    nObj.copy(n).transformDirection(inv.copy(obj.matrixWorld).invert());   // normal no espaço do pincel
    let menor = Infinity;
    for (const { M, pts } of malhas) {
      // n·(M p) = (Mᵀ n)·p + n·t: m é a normal levada para o espaço da malha
      m.copy(nObj).applyMatrix3(mt.setFromMatrix4(M).transpose());
      const tM = nObj.x * M.elements[12] + nObj.y * M.elements[13] + nObj.z * M.elements[14];
      const D = m.x * dob.x + m.y * dob.y + m.z * dob.z, kx = k * m.x;
      for (let i = 0; i < pts.length; i += 4) {
        const x = pts[i], c = pts[i + 3];
        const val = x * m.x + pts[i + 1] * m.y + pts[i + 2] * m.z + c * (D + x * kx) + tM;
        if (val < menor) menor = val;
      }
    }
    // distância do ponto mais baixo até a superfície e correção pela normal, ponderada pela pressão
    const dist = obj.position.clone().sub(P).dot(n) + menor;
    obj.position.addScaledVector(n, (FOLGA - dist) * pr);
  };
}
