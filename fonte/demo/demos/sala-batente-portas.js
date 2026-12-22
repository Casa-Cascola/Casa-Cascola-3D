// Selante Portas & Janelas: vedação da fresta entre a guarnição da porta e a parede da sala.
// O roteiro (limpar, fita crepe, cordão contínuo, espátula de ponta arredondada, tirar a fita, cura)
// é montado por selante.js, com os passos da ficha técnica do Portas & Janelas.
//
// Medidas do sala.glb: guarnição da direita da porta da circulação (Sala_Porta_Circulacao_
// Guarnicao_D_Dentro, x de 3,04 a 3,11, frente em z = -0,285) e, em cima dela, a guarnição de cima
// (até y = 2,21). A junta é o canto entre a lateral de fora da guarnição (superfície A, plano
// x = 3,11, normal +x) e a parede (superfície B, plano z = -0,30, normal +z). Ela desce de y = 2,205
// até o topo do rodapé (y = 0,135): andando para -y, t × n aponta para +z.
// A porta aberta fica do lado esquerdo do vão; por isso a junta escolhida é a da direita, que a
// câmera vê de frente sem a folha no caminho.
import { demoDeSelante } from './selante.js';

export default demoDeSelante({
  id: 'sala-batente-portas', produto: 'portas-janelas', titulo: 'Batente da porta',
  junta: { de: [3.11, 2.205, -0.30], ate: [3.11, 0.135, -0.30], normal: [1, 0, 0] },
  // a pistola chega pela bissetriz do canto, sem subir: no topo da junta (2,21 m) o corpo dela já fica
  // a 12 cm do teto, e chegando pelo próprio eixo (de cima) ela entrava no teto
  // o pano termina no pé da junta: sai para a sala (seguindo a junta, ele entrava no piso)
  repouso: { pistola: [0.2, -0.05, 0.2], panoSaida: [0.16, 0.08, 0.18] },
  // fita crepe na parede (superfície B), 3 mm à direita da guarnição
  fita: { superficie: 'b', largura: 0.019, folga: 0.003 },
  cordao: [0.0075, 0.0055], alisado: [0.0062, 0.0062],
  // As câmeras ficam à direita da folha da porta (x > 3,11): a folha aberta não entra entre a câmera
  // e a junta.
  // Câmera (tomadasDaJunta, selante.js): a junta é em pé (2,07 m), então a imagem vai para a coluna à
  // direita do painel (area). De frente e da direita, sem a folha da porta no caminho: a 2,5 m a
  // junta inteira cabe no quadro (etapa "Por que usar" e cura); nos passos a câmera fica a 1,25 m,
  // onde dá para ver o cordão, e vira, sem sair do lugar, da parte de cima para a de baixo junto com a
  // ferramenta
  vista: { trecho: { n: 0.6, b: 1.4, t: 0, dist: 2.5, retrato: 1 }, cabeca: { dist: 1.25, de: 0.30, ate: 0.70 } },
  area: 'direita',
  tomadas: {
    geral: { camera: [3.60, 1.35, 1.60], alvo: [3.02, 1.10, -0.25], retrato: { camera: [3.65, 1.35, 2.15], alvo: [3.05, 1.1, -0.25] } },
  },
  // luz de trabalho da direita e de cima, a 45° da parede; exposição um pouco menor (tudo claro): o
  // cordão branco ganha brilho e sombra e aparece contra a guarnição e a parede
  luz: { pos: [3.95, 2.45, 0.55], alvo: [3.11, 1.10, -0.29], forca: 6, angulo: 0.8, exposicao: 0.84 },
  textos: {
    porque: [
      ['Entre a guarnição da porta e a parede fica uma fresta. O Portas & Janelas veda essa fresta e dá o acabamento.'],
      ['É pintável e antimofo, com 10 anos de vedação garantida.', /Pintável/, /mofo/, /10 anos/],
      ['É flexível: acompanha a junta e não deixa a trinca voltar.', /Flexível/],
    ],
    resultado: [
      ['Fresta vedada entre a guarnição e a parede, com acabamento reto.'],
      ['Pintável, antimofo e flexível, com 10 anos de vedação garantida.'],
    ],
  },
});
