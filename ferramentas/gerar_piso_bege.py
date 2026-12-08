# Gera as texturas do piso do banheiro: porcelanato bege 60 x 60 cm, acetinado, com rejunte fino
# claro (como a foto de referência do usuário). A imagem cobre 2 x 2 placas (1,20 m), então
# repete sem emenda: o rejunte fica na borda de cada placa (metade de cada lado da imagem).
#
# Uso: python3 ferramentas/gerar_piso_bege.py pasta_de_saida [resolucao]
# Grava: piso_bege_cor.jpg (cor), piso_bege_nor.jpg (normal, convenção OpenGL) e
#        piso_bege_rug.jpg (rugosidade: placa acetinada, rejunte fosco).
import sys, os
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

SAIDA = sys.argv[1] if len(sys.argv) > 1 else '.'
N = int(sys.argv[2]) if len(sys.argv) > 2 else 2048
os.makedirs(SAIDA, exist_ok=True)
rng = np.random.default_rng(7)

PLACAS = 2                      # placas por lado da imagem
LADO = 1.20                     # metros que a imagem cobre
REJUNTE = 0.002                 # largura do rejunte (m)
px_m = N / LADO                 # pixels por metro

def ruido(sigma, semente):
    """Ruído suave e periódico (a imagem repete): gaussiana com borda 'wrap', normalizada para [-1, 1]."""
    r = np.random.default_rng(semente).standard_normal((N, N))
    s = gaussian_filter(r, sigma, mode='wrap')
    return s / (np.abs(s).max() + 1e-9)

# coordenadas de cada pixel dentro da sua placa (0 a 1) e índice da placa
y, x = np.mgrid[0:N, 0:N] / N * PLACAS
ix, iy = np.floor(x).astype(int), np.floor(y).astype(int)
fx, fy = x - ix, y - iy

# distância (m) até a borda da placa: o rejunte é a faixa com distância < REJUNTE / 2
d_borda = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * (LADO / PLACAS)
rejunte = d_borda < REJUNTE / 2
# borda da placa levemente arredondada (retificado com microbisel): 0 no rejunte, 1 a 1 mm dele
bisel = np.clip((d_borda - REJUNTE / 2) / 0.0012, 0, 1)

# --- cor da placa: bege claro com nuvens largas, manchas médias e grão fino (aspecto de pedra)
base = np.array([168, 145, 112], float) / 255           # bege médio, mais escuro que a foto (a luz assada clareia)
nuvem = ruido(N / 10, 1) * 0.04 + ruido(N / 28, 2) * 0.025 + ruido(N / 90, 8) * 0.012
grao = ruido(1.2, 3) * 0.018 + ruido(3, 4) * 0.012
# cada placa com um tom um pouco diferente (lote/variação de fabricação)
tom = np.zeros((N, N))
for a in range(PLACAS):
    for b in range(PLACAS):
        tom[(iy == b) & (ix == a)] = rng.uniform(-0.018, 0.018)
luz = 1 + nuvem + grao + tom
cor = base[None, None, :] * luz[..., None]
# pintas finas um pouco mais escuras (o grão de pedra do porcelanato), raras e pequenas
pinta = np.clip(ruido(0.9, 5) - 0.55, 0, None) * 0.35
cor *= (1 - pinta[..., None] * np.array([0.5, 0.6, 0.75]))
# rejunte areia claro com um pouco de grão
rej = np.array([196, 186, 169], float) / 255 * (1 + grao[..., None] * 0.6)
cor = np.where(rejunte[..., None], rej, cor)
cor = np.clip(cor, 0, 1)
Image.fromarray((cor * 255).astype(np.uint8)).save(os.path.join(SAIDA, 'piso_bege_cor.jpg'), quality=92)

# --- altura: placa em 0, bisel descendo até o rejunte, rejunte 1 mm abaixo; pouquíssimo relevo
altura = np.where(rejunte, -1.0, -1 + bisel) + grao * 0.02
altura = gaussian_filter(altura, 0.8, mode='wrap')
# normal (OpenGL: verde para cima) a partir do gradiente da altura (1 mm de profundidade)
prof_px = 0.001 * px_m
gy, gx = np.gradient(altura * prof_px)
nx, ny, nz = -gx, gy, np.ones_like(gx)
nrm = np.sqrt(nx ** 2 + ny ** 2 + nz ** 2)
normal = np.stack([nx / nrm, ny / nrm, nz / nrm], -1) * 0.5 + 0.5
Image.fromarray((normal * 255).astype(np.uint8)).save(os.path.join(SAIDA, 'piso_bege_nor.jpg'), quality=92)

# --- rugosidade: placa acetinada (~0,32, com leve variação), rejunte fosco (0,9)
rug = 0.32 + ruido(N / 40, 6) * 0.04 + ruido(2, 7) * 0.02
rug = np.where(rejunte, 0.9, rug)
Image.fromarray((np.clip(rug, 0, 1) * 255).astype(np.uint8)).save(os.path.join(SAIDA, 'piso_bege_rug.jpg'), quality=92)
print('ok', SAIDA, N)
