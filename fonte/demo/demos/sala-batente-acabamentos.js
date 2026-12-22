// Selante Acabamentos: cordão na junta entre a guarnição de cima da porta e a parede da sala.
// O roteiro (limpar, fita crepe, cordão contínuo, espátula de ponta arredondada, tirar a fita, cura)
// é montado por selante.js, com os passos da ficha técnica do Acabamentos.
//
// Medidas do sala.glb: guarnição de cima da porta da circulação (Sala_Porta_Circulacao_Guarnicao_
// Topo_Dentro, x de 2,15 a 3,11, de y = 2,14 a 2,21, frente em z = -0,285); a parede fica no plano
// z = -0,30. A junta é o canto entre a parede (superfície A, normal +z) e o topo da guarnição
// (superfície B, normal +y). Ela vai de x = 3,105 a 2,155: andando para -x, t × n aponta para +y.
// A câmera fica acima da junta (de baixo, a frente da guarnição tapa o canto).
import { demoDeSelante } from './selante.js';

export default demoDeSelante({
  id: 'sala-batente-acabamentos', produto: 'acabamentos', titulo: 'Batente da porta',
  junta: { de: [3.105, 2.21, -0.30], ate: [2.155, 2.21, -0.30], normal: [0, 0, 1] },
  visiveis: ['Sala_Porta_Circulacao_Folha', 'Sala_Porta_Circulacao_Macaneta'],
  // fita crepe na parede, 3 mm acima da guarnição
  fita: { superficie: 'n', largura: 0.019, folga: 0.003 },
  cordao: [0.0075, 0.0055], alisado: [0.0062, 0.0062],
  // Câmera (tomadasDaJunta, selante.js): em 3/4 e quase na altura da junta (o teto fica a 52 cm dela).
  // De longe (1 m), a junta inteira cabe no quadro ("Por que usar" e cura); nos passos ela fica parada
  // a 70 cm da junta e só vira a cabeça do começo para o fim, junto com a ferramenta
  vista: { trecho: { n: 1, b: 0.36, t: 0.25, dist: 1.0, retrato: 1.7 }, cabeca: { dist: 0.70, de: 0.27, ate: 0.70 } },
  tomadas: {
    geral: { camera: [2.30, 1.90, 1.35], alvo: [2.62, 1.95, -0.25], retrato: { camera: [2.3, 1.9, 1.9], alvo: [2.62, 1.95, -0.25] } },
  },
  // luz de trabalho da direita e de cima, a 45° da parede: o cordão branco ganha brilho e sombra.
  // Exposição um pouco menor (parede e guarnição claras): o cordão aparece contra elas
  luz: { pos: [3.62, 2.62, 0.42], alvo: [2.62, 2.21, -0.29], forca: 4, angulo: 0.75, exposicao: 0.84 },
  textos: {
    porque: [
      ['A junta entre a guarnição da porta e a parede recebe um cordão de Acabamentos: fecha a fresta e deixa o acabamento perfeito.'],
      ['O Acabamentos é pintável e antimofo, com 10 anos de vedação garantida.', /Pintável/, /mofo/, /10 anos/],
      ['É flexível: acompanha a junta e não deixa a trinca voltar.', /Flexível/],
    ],
    resultado: [
      ['Junta vedada entre a guarnição e a parede, com acabamento reto.'],
      ['Pintável, antimofo e flexível, com 10 anos de vedação garantida.'],
    ],
  },
});
