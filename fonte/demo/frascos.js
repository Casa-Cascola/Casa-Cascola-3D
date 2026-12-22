// Frascos de cola PVA modelados no Blender pelo usuário (colas_pva_cascola.blend ->
// modelos/ferramentas/colas_pva_cascola.glb, pelo ferramentas/exportar_colas_pva.py).
// Cada frasco é um nó "Frasco_<nome>" (Frasco_Cola_Madeira_250g, Frasco_Cascorez_Extraforte_500g,
// Frasco_Cascorez_Universal_500g, Frasco_Cascorez_Artesanato_250g) com o fundo em y = 0, o bico
// para +Y e o rótulo da frente para +Z, e o filho vazio "<frasco>_Ponta_Bico" na ponta do bico.
//
// frascoPVA(nome) devolve um grupo na convenção das ferramentas das demonstrações (a mesma da
// pistola): a ponta do bico na origem, o corpo para +Y (o frasco de cabeça para baixo) e o rótulo
// da frente para +Z. userData.apertar(k) (k de 0 a 1) amassa um pouco o corpo, como quem aperta o
// frasco para a cola sair.
import * as THREE from 'three';

const ARQUIVO = 'modelos/ferramentas/colas_pva_cascola.glb';
let modelo = null;            // cena do .glb; false se não carregou

// carregar(url) devolve a promessa da cena do .glb (carregarGlb do modelo.js, que também lê do disco)
export async function carregarFrascos(carregar) {
  if (modelo !== null) return;
  try { modelo = await carregar(ARQUIVO); }
  catch (e) { console.warn('Os frascos de cola não carregaram; a demonstração usa a embalagem simples.', e); modelo = false; }
}
export const temFrascos = () => !!modelo;

export function frascoPVA(nome) {
  const original = modelo && modelo.getObjectByName('Frasco_' + nome);
  if (!original) return null;
  const copia = original.clone(true);
  copia.position.set(0, 0, 0);
  copia.updateMatrixWorld(true);
  const ponta = copia.getObjectByName('Frasco_' + nome + '_Ponta_Bico');
  const yPonta = ponta ? ponta.getWorldPosition(new THREE.Vector3()).y : 0.18;
  // de cabeça para baixo (180° em volta de Z: y vira -y e x vira -x, z fica) e com a ponta do
  // bico na origem: o fundo do frasco vai para y = +yPonta
  copia.rotation.z = Math.PI;
  copia.position.y = yPonta;
  copia.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  // frasco de 500 g: a tampa abre na dobradiça (cascola_abrir_rad, dos extras do modelo, dá o sentido) até deitar
  // ao lado do gargalo, a 180°. Meio aberta, ela passaria 35 mm à frente do bico e entraria na peça que recebe a cola
  const abrir = original.userData.cascola_abrir_rad;
  if (abrir) { const tampa = copia.getObjectByName('Frasco_' + nome + '_Tampa'); if (tampa) tampa.rotation.x += Math.sign(abrir) * Math.PI; }
  const g = new THREE.Group();
  g.name = 'Frasco';
  g.add(copia);
  g.userData.altura = yPonta;
  // aperta o frasco inteiro na espessura (eixo Z, da frente para trás): corpo, tampa, bico e rótulos
  // achatam juntos, então nenhuma peça entra na outra e os rótulos continuam colados no corpo. A
  // ponta do bico fica em z = 0, sobre o eixo da escala: ela não sai do lugar.
  g.userData.apertar = (k) => { copia.scale.z = 1 - 0.08 * k; };
  return g;
}
