// Cascola Cascorez Cola Madeira na cozinha: colagem da frente da gaveta de cima do módulo entre a cuba e o
// forno. O roteiro é o de colagem-gaveta.js; aqui ficam as medidas e as câmeras.
//
// Peças (cozinha.glb, do Cozinha.blend): Cozinha_Gaveta_Frente (54,7 x 24,5 cm e 18 mm, com o puxador) é a mãe
// de Cozinha_Gaveta_Caixa (contrafrente, laterais e traseira de pinus, fundo branco, corrediças e as cavilhas
// Cozinha_Gaveta_Cavilha_1/2, de 8 x 30 mm, que entram 15 mm na contrafrente e 15 mm na frente).
import { demoGaveta } from './colagem-gaveta.js';

const OLHO = [-2.60, 1.24, -2.27];                       // a 90 cm da gaveta aberta: dá para ver o relevo da cola

export default demoGaveta({
  id: 'cozinha-gaveta', produto: 'cola-madeira', comodo: 'cozinha', doComodo: 'da cozinha',
  titulo: 'Frente da gaveta',
  nos: { caixa: 'Cozinha_Gaveta_Caixa', frente: 'Cozinha_Gaveta_Frente', cavilha: 'Cozinha_Gaveta_Cavilha_' },
  tomadas: {
    geral: { camera: [-1.85, 1.62, -1.75], alvo: [-2.90, 0.80, -3.20], retrato: { camera: [-1.95, 1.62, -1.35], alvo: [-2.92, 0.80, -3.20] } },
    abre: { camera: OLHO, alvo: [-2.92, 0.80, -2.85] },
    contra: { camera: OLHO, alvo: [-2.925, 0.77, -2.985] },
    lado: { camera: OLHO, alvo: [-2.62, 0.77, -2.86] },
    junta: { camera: OLHO, alvo: [-2.925, 0.79, -2.80] },
    prensa: { camera: OLHO, alvo: [-2.925, 0.81, -2.93] },
  },
  luz: { pos: [-2.15, 1.90, -2.25], alvo: [-2.92, 0.76, -3.0], forca: 3.4, angulo: 0.7, exposicao: 0.94 },
  face: { x0: -3.157, x1: -2.694, y0: 0.658, y1: 0.848, z: -3.290, zDentro: -3.305 },
  frente: [-2.925, 0.758, -3.281],
  furos: { y: 0.753, x: [-3.115, -2.735] },
  sai: 0.30, aoLado: 0.62,
  fileiras: 3, pincel: 2, pano: 0.03,                    // a face tem 19 cm de altura: trincha de 2"
  passadasPano: [0.808, 0.753, 0.698],
  sargentos: { y: 0.836, x: [-3.125, -2.725] },          // fora do puxador (x de -3,075 a -2,775)
  espera: [-3.42, 1.10, -2.72],
});
