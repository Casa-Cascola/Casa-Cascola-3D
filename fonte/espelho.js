// Espelho dos cômodos: o reflexo é uma foto do cômodo (mapa de cubo), tirada uma vez, do meio do espelho,
// quando a pessoa entra. A cada quadro o reflexo é só uma leitura de textura; um espelho que desenhasse o
// cômodo de novo dobraria o peso no celular. Para os objetos aparecerem no lugar certo (e não no infinito), o
// raio refletido é cortado com as paredes do cômodo antes da leitura.
//   def.espelho = { nome: peça do .glb, meio: ponto de onde a foto é tirada }; def.caixa: paredes do cômodo
import * as THREE from 'three';

const LADO_DA_FOTO = 512;                             // px por face do cubo

export function ligarEspelho(grupo, def, renderer, scene) {
  if (!def.espelho || grupo.userData.espelho) return;
  const peca = grupo.getObjectByName(def.espelho.nome);
  if (!peca) return;
  // cores acima de 1 (lâmpadas, janela) pedem meia precisão; sem ela, a foto fica em 8 bits
  const meia = renderer.extensions.has('EXT_color_buffer_half_float') || renderer.extensions.has('EXT_color_buffer_float');
  const foto = new THREE.WebGLCubeRenderTarget(LADO_DA_FOTO, { type: meia ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const camera = new THREE.CubeCamera(0.03, 40, foto);
  camera.position.set(...def.espelho.meio);
  scene.add(camera);
  peca.visible = false;
  camera.update(renderer, scene);
  peca.visible = true;
  scene.remove(camera);
  const c = def.caixa;
  const material = new THREE.ShaderMaterial({
    name: 'Espelho', side: THREE.DoubleSide,
    uniforms: {
      foto: { value: foto.texture }, meio: { value: camera.position.clone() },
      menor: { value: new THREE.Vector3(c[0], c[1], c[2]) }, maior: { value: new THREE.Vector3(c[3], c[4], c[5]) },
      cor: { value: new THREE.Color('#e9eeed') },       // o vidro tira um pouco da luz
    },
    vertexShader: `varying vec3 vPonto; varying vec3 vNormal;
      void main() {
        vec4 p = modelMatrix * vec4(position, 1.0);
        vPonto = p.xyz; vNormal = mat3(modelMatrix) * normal;
        gl_Position = projectionMatrix * viewMatrix * p;
      }`,
    fragmentShader: `uniform samplerCube foto; uniform vec3 meio; uniform vec3 menor; uniform vec3 maior; uniform vec3 cor;
      varying vec3 vPonto; varying vec3 vNormal;
      void main() {
        vec3 olhar = normalize(vPonto - cameraPosition), n = normalize(vNormal);
        vec3 r = reflect(olhar, faceforward(n, olhar, n));
        vec3 a = (maior - vPonto) / r, b = (menor - vPonto) / r, m = max(a, b);
        vec3 alvo = vPonto + r * max(0.0, min(m.x, min(m.y, m.z))) - meio;   // onde o raio encontra a parede
        gl_FragColor = vec4(textureCube(foto, alvo).rgb * cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  peca.traverse((o) => { if (o.isMesh) o.material = material; });
  grupo.userData.espelho = foto;
}
