// Cascola Cascorez Cola Madeira no banheiro: colagem da frente da gaveta do gabinete suspenso. O roteiro é o
// de colagem-gaveta.js; aqui ficam as medidas e as câmeras.
//
// Peças (banheiro.glb): a gaveta 2 (a segunda de cima) tem a frente Banheiro_Gaveta_2_Frente e a caixa
// Banheiro_Gaveta_2_Caixa (contrafrente, laterais, traseira, fundo e as cavilhas Banheiro_Gaveta_2_Cavilha_1/2,
// de 8 x 30 mm, que entram 15 mm na contrafrente e 15 mm atrás da frente).
//
// Câmeras dentro do vão livre do banheiro (x >= 2,25, z <= -1,85).
import { demoGaveta } from './colagem-gaveta.js';

const OLHO = [3.06, 4.16, -2.52];                        // a 75 cm da gaveta aberta

export default demoGaveta({
  id: 'banheiro-gabinete', produto: 'cola-madeira', comodo: 'banheiro', doComodo: 'do banheiro',
  titulo: 'Frente da gaveta',
  nos: { caixa: 'Banheiro_Gaveta_2_Caixa', frente: 'Banheiro_Gaveta_2_Frente', cavilha: 'Banheiro_Gaveta_2_Cavilha_' },
  tomadas: {
    geral: { camera: [2.46, 4.34, -2.02], alvo: [2.86, 3.80, -3.25] },
    abre: { camera: OLHO, alvo: [2.80, 3.84, -3.00] },
    contra: { camera: OLHO, alvo: [2.80, 3.82, -3.12] },
    lado: { camera: OLHO, alvo: [3.06, 3.82, -3.00] },
    junta: { camera: OLHO, alvo: [2.80, 3.83, -2.94] },
    prensa: { camera: OLHO, alvo: [2.80, 3.85, -3.06] },
  },
  luz: { pos: [3.05, 4.72, -2.42], alvo: [2.8, 3.8, -3.1], forca: 2.6, angulo: 0.8, exposicao: 0.86 },
  face: { x0: 2.6155, x1: 2.9905, y0: 3.771, y1: 3.846, z: -3.39, zDentro: -3.405 },
  frente: [2.7965, 3.8122, -3.381],
  furos: { y: 3.8085, x: [2.6705, 2.9355] },
  sai: 0.26, aoLado: 0.48,
  fileiras: 2, pincel: 1, pano: 0.022,                   // a face tem 7,5 cm de altura: pincel de 1"
  passadasPano: [3.8085],
  sargentos: { y: 3.826, x: [2.70, 2.91] },
  espera: [2.45, 4.12, -2.82],
  final: 'geral',
});
