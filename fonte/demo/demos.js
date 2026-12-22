// Lista das demonstrações. Para criar uma nova, copie um arquivo da pasta demos/ e some aqui.
// A ordem da lista é a ordem dos botões "Ver aplicação" no cartão do produto.
import banheiroVaso from './demos/banheiro-vaso.js';
import banheiroBox from './demos/banheiro-box.js';
import banheiroEspelho from './demos/banheiro-espelho.js';
// Bancada (PL700) fora do site por enquanto: falta a imagem do silicone certo. Para voltar, tire o
// comentário deste import, da entrada na lista abaixo, do ponto em comodos.js e do objeto em dados.js.
// import banheiroBancada from './demos/banheiro-bancada.js';
import banheiroPortaToalha from './demos/banheiro-porta-toalha.js';
import banheiroSaboneteira from './demos/banheiro-saboneteira.js';
import banheiroFitaBorda from './demos/banheiro-fita-borda.js';
import banheiroGabinete from './demos/banheiro-gabinete.js';
import salaQuadro from './demos/sala-quadro.js';
import salaRodape from './demos/sala-rodape.js';
import salaRipado from './demos/sala-ripado.js';
import salaGuarnicao from './demos/sala-guarnicao.js';
import salaRodapeCordao from './demos/sala-rodape-cordao.js';
import salaBatenteAcabamentos from './demos/sala-batente-acabamentos.js';
import salaBatentePortas from './demos/sala-batente-portas.js';
import cozinhaGaveta from './demos/cozinha-gaveta.js';
import cozinhaAparador from './demos/cozinha-aparador.js';

const lista = [banheiroVaso, banheiroBox, banheiroEspelho, /* banheiroBancada, */ banheiroPortaToalha, banheiroSaboneteira, banheiroFitaBorda, banheiroGabinete, salaQuadro, salaRodape, salaRipado, salaGuarnicao, salaRodapeCordao, salaBatenteAcabamentos, salaBatentePortas, cozinhaGaveta, cozinhaAparador];
export const DEMOS = Object.fromEntries(lista.map((d) => [d.id, d]));
