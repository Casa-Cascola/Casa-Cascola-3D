// Os cômodos por dentro. Medidas em metros, no sistema da casa (Y para cima, rua em +Z).
//
//   arquivo   modelos/comodos/<arquivo>.glb (exportado do <arquivo>.blend)
//   caixa     o vão livre do cômodo, de parede a parede e do piso ao forro: [x0, y0, z0, x1, y1, z1].
//             É a barreira: a câmera não sai daqui de dentro.
//   vista     o enquadramento ao entrar (e ao voltar de uma demonstração); `alvo` é o centro do giro
//   vistaRetrato  o mesmo, para a tela em pé (celular): a imagem é estreita, a câmera mira entre os pontos
//   chegada   de onde a câmera parte, já dentro, para dar a sensação de entrar
//   fora      enquadramento do lado de fora, de frente para a janela do cômodo (entrada e saída)
//   encosta   a câmera quase encostando na janela, quando a tela escurece para entrar
//   esconder  peças da casa que tampam o cômodo por dentro (a caixa maciça das paredes, a janela fechada)
//   ladoVisivel  só o que fica deste lado aparece pela janela (o resto da casa some, para o tablet não pesar)
//   fundoPorta   placa escura atrás da porta fechada: pelas frestas aparece um corredor apagado, e não o céu
//   pontos    pontos de aplicação com demonstração: viram as gotas dentro do cômodo.
//             `lado: 'esquerda' | 'acima' | 'abaixo'` muda o lado do nome da gota (padrão: à direita),
//             para gotas vizinhas não se cobrirem (as três da porta da sala)
//   orbita    distância máxima da câmera até o centro do giro lá dentro (padrão 2,4 m; a sala é maior)
export const COMODOS3D = {
  banheiro: {
    arquivo: 'banheiro',
    caixa: [2.15, 3.15, -3.85, 4.85, 5.85, -1.75],
    vista: { camera: [2.30, 5.12, -2.30], alvo: [3.20, 4.22, -2.72], exato: true },
    vistaRetrato: { camera: [2.28, 5.10, -2.25], alvo: [3.30, 4.20, -2.85], exato: true },
    chegada: { camera: [2.24, 5.12, -2.02], alvo: [3.05, 4.40, -2.50], exato: true },
    fora: { camera: [7.4, 5.25, -2.5], alvo: [5.0, 4.95, -2.5] },
    encosta: { camera: [5.45, 4.97, -2.5], alvo: [4.4, 4.9, -2.5] },
    esconder: ['Casa_Paredes', 'Jan_Banheiro'],
    ladoVisivel: { eixo: 'x', de: 4.85 },
    fundoPorta: { x0: 2.15, x1: 3.05, y0: 3.10, y1: 5.40, z: -1.66 },
    pontos: [
      { demo: 'banheiro-vaso', nome: 'Vaso sanitário', pos: [3.40, 3.30, -2.45] },
      { demo: 'banheiro-box', nome: 'Box', pos: [3.885, 3.85, -3.80] },
      { demo: 'banheiro-espelho', nome: 'Espelho', pos: [3.30, 4.42, -3.79] },
      // { demo: 'banheiro-bancada', nome: 'Bancada', pos: [3.10, 4.12, -3.36] },   // fora por enquanto (ver demos.js)
      { demo: 'banheiro-fita-borda', nome: 'Fita de borda da porta', pos: [3.10, 3.88, -3.33] },
      { demo: 'banheiro-gabinete', nome: 'Frente da gaveta', pos: [2.80, 3.81, -3.33] },
      { demo: 'banheiro-saboneteira', nome: 'Saboneteira', pos: [4.43, 4.22, -3.70] },
      { demo: 'banheiro-porta-toalha', nome: 'Porta-toalha', pos: [3.40, 4.74, -1.80] },
    ],
  },
  // Sala de estar (a sala.blend, com a janela na parede da frente, atrás da Jan_Sala da fachada).
  // A porta da sala e a passagem da escada dão para a circulação (parede do fundo) e a outra
  // passagem, para a sala de jantar; as duas "vistas" (Sala_Vista_Corredor e Sala_Vista_Jantar)
  // vêm no próprio sala.glb.
  sala: {
    arquivo: 'sala',
    caixa: [-0.40, 0.03, -0.30, 4.85, 2.73, 3.85],
    vista: { camera: [0.70, 1.65, 3.40], alvo: [2.85, 0.88, 0.85], exato: true },
    vistaRetrato: { camera: [0.55, 1.75, 3.75], alvo: [3.12, 0.85, 1.0], exato: true },
    chegada: { camera: [1.5, 1.5, 3.5], alvo: [2.2, 1.2, 1.6], exato: true },
    fora: { camera: [1.8, 1.6, 7.4], alvo: [1.8, 1.45, 4.0] },
    encosta: { camera: [1.8, 1.45, 4.45], alvo: [1.8, 1.4, 3.0] },
    esconder: ['Casa_Paredes', 'Jan_Sala', 'Revestimento_Madeira'],
    ladoVisivel: { eixo: 'z', de: 3.95 },
    orbita: 4.3,
    pontos: [
      { demo: 'sala-quadro', nome: 'Quadro de quebra-cabeça', pos: [4.60, 0.56, 1.80] },
      { demo: 'sala-rodape', nome: 'Rodapé', pos: [1.80, 0.10, -0.27] },
      { demo: 'sala-ripado', nome: 'Painel ripado', pos: [4.78, 1.95, 1.70] },
      { demo: 'sala-guarnicao', nome: 'Guarnição da porta', pos: [2.22, 2.17, -0.27], lado: 'abaixo' },
      { demo: 'sala-rodape-cordao', nome: 'Rodapé', pos: [3.72, 0.15, -0.27] },
      { demo: 'sala-batente-acabamentos', nome: 'Batente da porta', pos: [2.66, 2.24, -0.27], lado: 'acima' },
      { demo: 'sala-batente-portas', nome: 'Batente da porta', pos: [3.11, 2.23, -0.28] },
    ],
  },
};
