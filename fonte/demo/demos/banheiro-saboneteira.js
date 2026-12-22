// Adesivo de Montagem PL600: fixação da saboneteira na parede do box, sem furar o revestimento.
// Roteiro baseado na ficha técnica do PL600 (fonte/fichas.js e FichaTecnica/): superfícies
// limpas; bico cortado em 45°; adesivo em cordões verticais; juntar e pressionar com firmeza, com
// até 5 minutos para ajustar; excesso retirado com pano umedecido com álcool doméstico antes de
// secar; cura total de 24 a 72 horas.
// O movimento (sair, girar, aplicar, voltar) é montado por fixacao.js.
//
// Medidas do banheiro.glb: a placa da saboneteira (Banheiro_Saboneteira_Placa, 14 x 6 cm) fica na
// parede do fundo do box (o cômodo do lado de z maior), centrada em x = 4,43, y = 4,11; o verso
// dela fica em z = -3,838: a face do azulejo (z = -3,84) mais 2 mm da camada de adesivo, que é
// também onde a peça termina a demonstração (sem salto entre o começo e o fim).
import { demoDeFixacao } from './fixacao.js';

export default demoDeFixacao({
  id: 'banheiro-saboneteira', produto: 'pl600', titulo: 'Saboneteira',
  pecas: ['Banheiro_Saboneteira', 'Banheiro_Saboneteira_Placa'],
  centro: [4.43, 4.11, -3.838], parede: -3.84, normal: 1, afasta: 0.2, folga: 0.002,
  // três cordões verticais de 4 cm no verso da placa
  cordoes: [-0.045, 0, 0.045].map((x) => ({ x, y0: -0.02, y1: 0.02 })),
  perfil: [0.006, 0.006],
  // excesso embaixo da placa (borda de baixo em y = -0,03 da peça)
  excesso: [{ x0: -0.06, x1: 0.06, borda: -0.03 }],
  destaque: [{ x0: -0.07, x1: 0.07, y0: -0.03, y1: 0.03 }],
  // os alvos ficam no ar, na frente da saboneteira (dentro do box)
  tomadas: {
    geral: { camera: [4.08, 4.32, -3.25], alvo: [4.42, 4.14, -3.66] },
    perto: { camera: [4.18, 4.24, -3.32], alvo: [4.43, 4.13, -3.68] },
    fora: { camera: [4.17, 4.30, -3.10], alvo: [4.43, 4.14, -3.52] },
    // verso: a 55 cm do verso, com a peça na metade de baixo do quadro: a pistola chega por cima
    verso: { camera: [4.20, 4.24, -3.14], alvo: [4.43, 4.18, -3.62] },
  },
  area: 'direita',                                       // a peça usa a altura toda da tela, ao lado do painel
  luz: { pos: [4.10, 4.95, -3.10], alvo: [4.43, 4.11, -3.70], forca: 3.2, exposicao: 0.94 },
  textos: {
    porque: [
      ['A saboneteira é fixada direto no azulejo do box, sem furar o revestimento.'],
      ['O PL600 tem agarre imediato e é resistente à chuva e à umidade: aguenta a água do banho.', /Agarre/, /umidade/],
      ['Cola em metal, cerâmica e alvenaria.', /metal/],
    ],
    limpa: 'As superfícies precisam estar firmes, limpas e secas, sem poeira, óleo ou graxa.',
    aplica: 'Corte o bico em 45° e aplique o PL600 em cordões verticais no verso da peça.',
    junta: 'Junte as partes e pressione com firmeza. Dá para ajustar a posição em até 5 minutos.',
    excesso: 'Retire o excesso com um pano umedecido com álcool doméstico, antes de secar.',
    cura: ['Depois de 5 minutos o PL600 começa a endurecer.', 'A cura total leva de 24 a 72 horas.'],
    resultado: ['Saboneteira firme no box, sem furos no azulejo.', 'Agarre imediato, resistente à chuva e à umidade.'],
  },
});
