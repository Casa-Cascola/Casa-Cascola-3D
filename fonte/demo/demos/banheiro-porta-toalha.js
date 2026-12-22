// Adesivo de Montagem PL600: fixação do porta-toalha na parede do banheiro, sem furar o
// revestimento. Roteiro baseado na ficha técnica do PL600 (fonte/fichas.js e FichaTecnica/):
// superfícies limpas; bico cortado em 45°; adesivo em pontos (aplicação leve); juntar e pressionar
// com firmeza, com até 5 minutos para ajustar; excesso retirado com pano umedecido com álcool
// doméstico antes de secar; cura total de 24 a 72 horas.
// O movimento (sair, girar, aplicar, voltar) é montado por fixacao.js.
//
// Medidas do banheiro.glb: o porta-toalha fica na parede da frente (plano z = -1,75, o cômodo do
// lado de z menor), com as duas canoplas (Banheiro_PtFlange e Banheiro_PtFlange001, raio 2,2 cm)
// em x = 3,15 e x = 3,65, y = 4,65.
import { demoDeFixacao } from './fixacao.js';

export default demoDeFixacao({
  id: 'banheiro-porta-toalha', produto: 'pl600', titulo: 'Porta-toalha',
  pecas: ['Banheiro_PortaToalha', 'Banheiro_PtFlange', 'Banheiro_PtFlange001'],
  centro: [3.40, 4.65, -1.75], normal: -1, afasta: 0.34, folga: 0.002,
  // dois pontos de adesivo em cada canopla (acima e abaixo do centro)
  cordoes: [-0.25, 0.25].flatMap((x) => [{ x, y0: 0.006, y1: 0.010 }, { x, y0: -0.010, y1: -0.006 }]),
  perfil: [0.008, 0.007],
  // Tomada de cada ponto: a câmera fica do lado oposto ao da canopla em que a pistola está (perto
  // da câmera a pistola tamparia a peça). Os dois primeiros pontos são da canopla de x = 3,65
  // (câmera em x menor, versoE); os dois últimos, da de x = 3,15 (câmera em x maior, verso).
  versoPorCordao: ['versoE', 'versoE', 'verso', 'verso'],
  // excesso embaixo de cada canopla (redonda, raio de 22 mm, centro em x = ±0,25 da peça)
  excesso: [{ arco: [-0.25, 0, 0.022], a0: -140, a1: -40 }, { arco: [0.25, 0, 0.022], a0: -140, a1: -40 }],
  destaque: [{ x0: -0.272, x1: -0.228, y0: -0.022, y1: 0.022 }, { x0: 0.228, x1: 0.272, y0: -0.022, y1: 0.022 }],
  afastar: [{ nome: 'Banheiro_Toalha', para: [[0, 0.04, -0.25], [0, 0.95, 0]] }],
  // os alvos ficam no ar, na frente da toalha e da peça (a barreira da câmera usa a linha alvo-câmera)
  tomadas: {
    geral: { camera: [2.95, 4.68, -3.05], alvo: [3.40, 4.60, -2.00] },
    perto: { camera: [3.12, 4.62, -2.75], alvo: [3.40, 4.66, -1.98] },
    // `retrato`: tela em pé (celular); a câmera fica mais longe para a peça de 52 cm caber na largura
    fora: { camera: [3.32, 4.78, -3.45], alvo: [3.40, 4.66, -2.10], retrato: { camera: [3.36, 4.80, -3.60], alvo: [3.40, 4.66, -2.10] } },
    // verso e versoE: de lado (x maior e x menor), para a pistola (cabo para baixo) aparecer de perfil
    verso: { camera: [3.76, 4.84, -2.60], alvo: [3.36, 4.76, -2.16], retrato: { camera: [3.42, 4.66, -3.30], alvo: [3.42, 4.70, -2.14] } },
    versoE: { camera: [2.96, 4.84, -2.58], alvo: [3.44, 4.76, -2.16], retrato: { camera: [3.38, 4.66, -3.30], alvo: [3.38, 4.70, -2.14] } },
  },
  luz: { pos: [3.05, 5.45, -2.65], alvo: [3.40, 4.65, -1.95], forca: 3, exposicao: 0.84 },
  textos: {
    porque: [
      ['O porta-toalha é fixado direto no revestimento, sem furar, parafusar ou pregar.'],
      ['O PL600 tem agarre imediato e é resistente à chuva e à umidade.', /Agarre/, /umidade/],
      ['Cola em metal, cerâmica e alvenaria.', /metal/],
    ],
    limpa: 'As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.',
    aplica: 'Corte o bico em 45°. Em peças leves, aplique o PL600 em pontos.',
    junta: 'Junte as partes e pressione com firmeza. Dá para ajustar a posição em até 5 minutos.',
    excesso: 'Retire o excesso com um pano umedecido com álcool doméstico, antes de secar.',
    cura: ['Depois de 5 minutos o PL600 começa a endurecer.', 'A cura total leva de 24 a 72 horas.'],
    resultado: ['Porta-toalha firme, sem furos no revestimento.', 'Agarre imediato, resistente à umidade: cola em metal, cerâmica e alvenaria.'],
  },
});
