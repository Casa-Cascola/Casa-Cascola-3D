// Selante Acabamentos: cordão na junta entre o topo do rodapé e a parede da sala.
// O roteiro (limpar, fita crepe, cordão contínuo, espátula de ponta arredondada, tirar a fita, cura)
// é montado por selante.js, com os passos da ficha técnica do Acabamentos.
//
// Medidas do sala.glb: rodapé da parede do fundo (Sala_Rodape_Fundo_2, trecho à direita da porta,
// x de 3,11 a 4,85), com o topo em y = 0,13 e a frente em z = -0,285; a parede fica no plano
// z = -0,30. A junta é o canto entre a parede (superfície A, normal +z) e o topo do rodapé
// (superfície B, normal +y); ela vai de x = 4,20 até a guarnição da porta (andando para -x, t × n aponta para +y). Começa
// a 65 cm do canto: a pistola se deita para trás (+x) e a haste dela passaria da parede da direita.
import { demoDeSelante } from './selante.js';

export default demoDeSelante({
  id: 'sala-rodape-cordao', produto: 'acabamentos', titulo: 'Rodapé',
  junta: { de: [4.20, 0.13, -0.30], ate: [3.118, 0.13, -0.30], normal: [0, 0, 1] },
  // fita crepe na parede, 3 mm acima do canto
  fita: { superficie: 'n', largura: 0.019, folga: 0.003 },
  cordao: [0.0075, 0.0055], alisado: [0.0062, 0.0062],
  // Câmera (tomadasDaJunta, selante.js): em 3/4 e um pouco de cima. De longe (95 cm), a junta inteira
  // cabe no quadro ("Por que usar" e cura); nos passos ela fica parada a 68 cm da junta, onde dá para
  // ver o cordão, e só vira a cabeça do começo para o fim da junta junto com a ferramenta
  vista: { trecho: { n: 1, b: 0.8, t: 0.25, dist: 0.95, retrato: 1.7 }, cabeca: { dist: 0.68, de: 0.27, ate: 0.70 } },
  tomadas: {
    geral: { camera: [3.98, 0.50, 0.80], alvo: [3.60, 0.13, -0.25], retrato: { camera: [3.92, 0.62, 1.3], alvo: [3.66, 0.14, -0.22] } },
  },
  // luz de trabalho da direita e de cima, a 45° da parede: o cordão branco ganha brilho e sombra.
  // Exposição um pouco menor (parede clara): a parede sai do branco puro e o cordão aparece contra ela
  luz: { pos: [4.70, 1.05, 0.45], alvo: [3.72, 0.13, -0.29], forca: 4.5, angulo: 0.75, exposicao: 0.86 },
  textos: {
    porque: [
      ['A junta entre o rodapé e a parede recebe um cordão de Acabamentos: fica vedada e com acabamento reto.'],
      ['O Acabamentos é pintável e antimofo, com 10 anos de vedação garantida.', /Pintável/, /mofo/, /10 anos/],
      ['É flexível: acompanha a junta e não deixa a trinca voltar.', /Flexível/],
    ],
    resultado: [
      ['Junta vedada, com acabamento reto entre o rodapé e a parede.'],
      ['Pintável, antimofo e flexível, com 10 anos de vedação garantida.'],
    ],
  },
});
