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
//   ladoVisivel  só o que fica deste lado aparece pela janela (o resto da casa some, para o tablet não pesar):
//             { eixo, de } mantém o que passa de `de` no eixo; { eixo, ate } mantém o que fica antes de `ate`
//   fundoPorta   placa escura atrás da porta fechada (ou uma lista): pelas frestas aparece um corredor apagado, e não o céu
//   pontos    pontos de aplicação com demonstração: viram as gotas dentro do cômodo.
//             `lado: 'esquerda' | 'acima' | 'abaixo'`: lado preferido do nome da gota (padrão: à direita);
//             quando um nome cobriria outro, interior.js (arrumarNomes) troca o lado
//   espelho   { nome, meio }: a peça que reflete o cômodo e o ponto de onde a foto do reflexo é tirada (espelho.js)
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
    espelho: { nome: 'Banheiro_Espelho', meio: [3.05, 4.75, -3.78] },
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
    vista: { camera: [0.70, 1.65, 3.40], alvo: [2.85, 1.00, 0.85], exato: true },
    // do canto da cortina: a porta e o painel da TV cabem juntos na imagem estreita
    vistaRetrato: { camera: [-0.30, 1.60, 3.66], alvo: [2.90, 1.10, 0.92], exato: true },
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
      { demo: 'sala-guarnicao', nome: 'Guarnição da porta', pos: [2.18, 2.17, -0.27], lado: 'abaixo' },
      { demo: 'sala-rodape-cordao', nome: 'Rodapé', pos: [3.72, 0.15, -0.27] },
      { demo: 'sala-batente-acabamentos', nome: 'Batente da porta', pos: [2.65, 2.24, -0.27], lado: 'acima' },
      { demo: 'sala-batente-portas', nome: 'Batente da porta', pos: [3.13, 2.22, -0.28] },      // no alto da junta: mais embaixo, a folha aberta tampa
    ],
  },
  // Cozinha (a Cozinha.blend do usuário, 4,50 x 3,40 m), no canto do fundo à esquerda do térreo. A
  // entrada é pela janela da lateral (Jan_CozinhaLado, voltada para -X). A bancada com a cuba, as
  // gavetas e o cooktop fica na parede do fundo (z = -3,85) e o aparador com a geladeira, na parede
  // da sala de jantar (z = -0,45). As portas (sala de jantar e serviço) ficam fechadas.
  cozinha: {
    arquivo: 'cozinha',
    caixa: [-4.85, 0.03, -3.85, -0.35, 2.73, -0.45],
    // da frente da porta de serviço: a bancada à esquerda e o aparador ao fundo, sem a geladeira na frente
    vista: { camera: [-1.05, 1.72, -2.85], alvo: [-3.60, 0.90, -2.10], exato: true },
    // da parede oposta à janela: a gaveta e o aparador cabem juntos na imagem estreita
    vistaRetrato: { camera: [-0.45, 1.85, -2.65], alvo: [-3.59, 0.75, -2.36], exato: true },
    chegada: { camera: [-4.45, 1.62, -1.55], alvo: [-3.40, 1.30, -1.90], exato: true },
    fora: { camera: [-7.6, 1.75, -1.5], alvo: [-5.0, 1.55, -1.5] },
    encosta: { camera: [-5.45, 1.57, -1.5], alvo: [-4.4, 1.5, -1.5] },
    esconder: ['Casa_Paredes', 'Jan_CozinhaLado', 'Jan_Cozinha'],
    ladoVisivel: { eixo: 'x', ate: -4.85 },
    fundoPorta: [
      { x0: -1.70, x1: -0.74, y0: 0, y1: 2.24, z: -0.25 },    // porta da sala de jantar
      { x0: -1.48, x1: -0.52, y0: 0, y1: 2.24, z: -4.04 },    // porta de serviço
    ],
    orbita: 3.0,
    pontos: [
      { demo: 'cozinha-gaveta', nome: 'Frente da gaveta', pos: [-2.925, 0.80, -3.262] },
      { demo: 'cozinha-aparador', nome: 'Tampo do aparador', pos: [-4.25, 0.93, -0.925] },
    ],
  },
};
