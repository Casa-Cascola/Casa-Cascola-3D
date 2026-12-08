# Ajustes no banheiro já assado (banheiro_assado.blend) e nova exportação do banheiro.glb, sem
# assar a luz de novo. Vale para mudanças que não alteram a luz das peças assadas:
#   - troca das texturas do piso (o lightmap guarda só a luz que chega em cada ponto; a cor da
#     superfície é multiplicada por ela no site, então trocar a cor não exige novo bake);
#   - cor da louça da cuba (material próprio; o vaso sanitário não muda) e do mármore da bancada
#     (mesmo motivo); a cuba passa a ter luz em tempo real;
#   - travessas de madeira atrás dos vãos entre as frentes das gavetas. São peças novas, sem a UV
#     "Luz": no site, peças sem a segunda UV recebem luz calculada em tempo real (interior.js),
#     igual às frentes e às caixas das gavetas;
#   - saboneteira 12 mm para fora (estava com a placa dentro do revestimento do box).
#
# Uso (Blender 5.x):
#   blender -b banheiro_assado.blend --python ferramentas/ajustar_banheiro_assado.py -- pasta_de_saida pasta_do_piso [fator_do_marmore]
# Grava pasta_de_saida/banheiro.glb e pasta_de_saida/banheiro_assado.blend.
# Depois: node ferramentas/otimizar-comodos.mjs pasta_de_saida  e  npm run build.
import bpy, bmesh, sys, os
from mathutils import Vector

args = sys.argv[sys.argv.index('--') + 1:]
SAIDA, PISO = os.path.abspath(args[0]), os.path.abspath(args[1])
os.makedirs(SAIDA, exist_ok=True)
COLECAO = 'Interior_Banheiro'

# ---- 1) piso: recarrega as três imagens do material a partir dos arquivos novos e embute no .blend
piso = bpy.data.materials['Int_PorcelanatoBegePiso']
for no in piso.node_tree.nodes:
    if no.type == 'TEX_IMAGE' and no.image and no.image.name.startswith('piso_bege_'):
        img = no.image
        if img.packed_file:
            img.unpack(method='REMOVE')
        img.filepath = os.path.join(PISO, img.name)
        img.reload()
        img.pack()

# ---- 2) cuba: material próprio (cópia da louça) um pouco mais escuro. A louça original
#         (Int_LoucaBranca) também é a do vaso sanitário, que fica como estava.
CUBA_COR = (0.64, 0.63, 0.61, 1.0)        # cor base linear da louça da cuba (a original é 0,913)
louca = bpy.data.materials['Int_LoucaBranca']
mat_cuba = bpy.data.materials.get('Int_LoucaCuba') or louca.copy()
mat_cuba.name = 'Int_LoucaCuba'
bsdf = next(n for n in mat_cuba.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
bsdf.inputs['Base Color'].default_value = CUBA_COR
cuba = bpy.data.objects['Banheiro_BanheiroCuba']
for slot in cuba.material_slots:
    if slot.material == louca:
        slot.material = mat_cuba
# a cuba sai sem a UV "Luz": no site passa a receber luz em tempo real (as emendas do lightmap
# deixavam manchas escuras onde a bacia oval encontra o corpo retangular)
if 'Luz' in cuba.data.uv_layers:
    cuba.data.uv_layers.remove(cuba.data.uv_layers['Luz'])

# ---- 3) mármore: a imagem de cor multiplicada por MARMORE (o branco fica menos estourado e os veios
#         continuam com o mesmo contraste relativo). foreach_get/foreach_set copiam os pixels em
#         bloco para um vetor de floats (RGBA por pixel).
MARMORE = float(args[2]) if len(args) > 2 else 0.6   # fator de escurecimento da imagem
marmore = next(n.image for n in bpy.data.materials['Int_MarmoreBranco'].node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and 'cor' in n.image.name)
px = [0.0] * (marmore.size[0] * marmore.size[1] * 4)
marmore.pixels.foreach_get(px)
for i in range(0, len(px), 4):
    px[i] *= MARMORE; px[i + 1] *= MARMORE; px[i + 2] *= MARMORE
marmore.pixels.foreach_set(px)
marmore.pack()

# ---- 4) travessas atrás dos vãos das frentes das gavetas
# Coordenadas do site = (x, z, -y) do Blender. Cada travessa vai da lateral esquerda (x 2,588) até a
# divisória (x 3,018), fica logo atrás das frentes (face da frente em z -3,3905 do site) e cobre o
# vão de 12 mm entre duas frentes, sem encostar na caixa da gaveta de baixo nem na de cima.
FAIXAS_Y = [(3.622, 3.652), (3.7365, 3.766), (3.853, 3.886)]   # altura (y do site) de cada travessa
X0, X1 = 2.588, 3.018
Z0, Z1 = -3.4075, -3.3905                                       # profundidade (z do site)
modelo = bpy.data.objects['Banheiro_Gaveta_1_Frente']           # frente: mesmo material e mesma UV
colecao = bpy.data.collections[COLECAO]
for i, (y0, y1) in enumerate(FAIXAS_Y, 1):
    nome = f'Banheiro_Gabinete_Travessa_{i}'
    if nome in bpy.data.objects:
        bpy.data.objects.remove(bpy.data.objects[nome])
    ob = bpy.data.objects.new(nome, modelo.data.copy())
    ob.data.name = nome
    colecao.objects.link(ob)
    ob.parent = modelo.parent
    ob.matrix_world = modelo.matrix_world.copy()
    # caixa da frente em coordenadas do mundo do Blender
    mw = modelo.matrix_world
    cantos = [mw @ v.co for v in modelo.data.vertices]
    mn = Vector([min(c[k] for c in cantos) for k in range(3)])
    mx = Vector([max(c[k] for c in cantos) for k in range(3)])
    # caixa de destino no mundo do Blender: x = x, y = -z do site, z = y do site
    dmn, dmx = Vector((X0, -Z1, y0)), Vector((X1, -Z0, y1))
    inv = mw.inverted()
    # cada vértice: mundo -> posição relativa (0 a 1) na caixa da frente -> mesma posição relativa
    # na caixa de destino -> de volta ao espaço local do objeto
    for v in ob.data.vertices:
        w = mw @ v.co
        r = Vector([(w[k] - mn[k]) / (mx[k] - mn[k]) for k in range(3)])
        nw = Vector([dmn[k] + r[k] * (dmx[k] - dmn[k]) for k in range(3)])
        v.co = inv @ nw
    ob.data.update()
    # sem a UV do lightmap: a peça recebe luz em tempo real no site
    if 'Luz' in ob.data.uv_layers:
        ob.data.uv_layers.remove(ob.data.uv_layers['Luz'])

# ---- 5) saboneteira: a placa estava com o verso no plano da parede (y = 3,85 do Blender), 10 mm
#         dentro do revestimento do box (face do azulejo em 3,84). Placa e cesto vão 12 mm para fora
#         (-Y do Blender, +Z do site): o verso fica na face do azulejo mais 2 mm da camada de adesivo,
#         a mesma posição em que a demonstração do PL600 termina. São peças de inox, sem lightmap.
for nome in ('Banheiro_Saboneteira', 'Banheiro_Saboneteira_Placa'):
    ob = bpy.data.objects[nome]
    if not ob.get('saboneteira_afastada'):
        m = ob.matrix_world.copy(); m.translation.y -= 0.012; ob.matrix_world = m
        ob['saboneteira_afastada'] = True

# ---- 6) exportação igual à do assar_banheiro.py (passo 6)
bpy.ops.object.select_all(action='DESELECT')
for c in (COLECAO, 'Pontos_Aplicacao'):
    for o in bpy.data.collections[c].all_objects:
        if o.type in ('LIGHT', 'CAMERA'):
            continue
        o.hide_set(False); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(SAIDA, 'banheiro.glb'), export_format='GLB', use_selection=True,
    export_apply=True, export_extras=True, export_lights=False, export_cameras=False, export_yup=True,
    export_image_format='AUTO', export_animations=False, export_texcoords=True, export_normals=True)
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(SAIDA, 'banheiro_assado.blend'), copy=True)
print('pronto ->', SAIDA)
