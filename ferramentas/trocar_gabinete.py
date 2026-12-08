# Troca o gabinete do banheiro do site pelo gabinete suspenso do banheiro.blend novo (4 gavetas com
# cavilhas à esquerda, porta maior à direita) e troca o piso pelo porcelanato bege 60 x 60.
#
# Uso (Blender 5.x, na pasta do site):
#   blender -b banheiro_do_site.blend --python ferramentas/trocar_gabinete.py -- \
#       banheiro_novo.blend pasta_das_texturas_do_piso saida.blend
#   (as texturas do piso saem de ferramentas/gerar_piso_bege.py)
# Depois: ferramentas/assar_banheiro.py na saída (a luz assada muda: o gabinete antigo ia até o chão).
#
# O que o script faz:
# 1. apaga as peças do gabinete antigo (Banheiro_Gabinete_*) e os puxadores dele (Banheiro_Puxador*);
# 2. traz a coleção "Gabinete" do banheiro novo (menos os vazios Alvo_*) e corrige os filhos que
#    estavam com a posição do mundo gravada como posição local (fitas e dobradiças da porta, abas
#    e parafusos das corrediças: no arquivo eles apareciam fora do gabinete);
# 3. coloca o gabinete embaixo da bancada do site: deslocamento (2,35; 1,75; 3,11) em metros. No
#    banheiro novo a parede do fundo fica em y = 2,10 e o tampo do gabinete em z = 0,87; no site, a
#    parede em y = 3,85 e a face de baixo da bancada em z = 3,98; em x, o centro do gabinete (0,70)
#    vai para o centro da bancada (3,05);
# 4. a cuba do site é semiembutida e desce 10 cm abaixo da bancada (até z = 3,88): a gaveta de cima
#    vira frente falsa (sem caixa, cavilhas e corrediças, como nos gabinetes de pia) e o tampo e a
#    divisória ganham um recorte em volta da cuba;
# 5. põe o prefixo "Banheiro_" nos nomes, liga as peças na coleção Interior_Banheiro e deixa o
#    vazio Comodo_Banheiro como pai (como as outras peças do cômodo);
# 6. cria a UV das peças (o arquivo novo usava coordenadas do objeto, que o glTF não leva):
#    projeção em caixa nas coordenadas locais, com a mesma escala do nó Mapping de cada material;
# 7. troca o material do piso (Int_LadrilhoVerdePiso) pelo porcelanato bege;
# 8. move os vazios Alvo_/Cam_ dos dois pontos do gabinete para a porta e para a gaveta 2.
import bpy, bmesh, sys, os, re, mathutils

args = sys.argv[sys.argv.index('--') + 1:]
NOVO, TEXTURAS, SAIDA = args[0], args[1], args[2]
DESLOCA = mathutils.Vector((2.35, 1.75, 3.11))
CORPO_GABINETE = (mathutils.Vector((0.15, 1.55, 0.38)), mathutils.Vector((1.25, 2.15, 0.92)))  # caixa do gabinete no arquivo novo

def caixa_mundo(o):
    pts = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]
    return (mathutils.Vector([min(p[i] for p in pts) for i in range(3)]), mathutils.Vector([max(p[i] for p in pts) for i in range(3)]))

def dentro(p, c):
    return all(c[0][i] <= p[i] <= c[1][i] for i in range(3))

# ---- 1. gabinete antigo (e os puxadores pretos das portas dele: o gabinete novo não tem puxador)
for o in [o for o in bpy.data.objects if o.name.startswith(('Banheiro_Gabinete_', 'Banheiro_Puxador'))]:
    bpy.data.objects.remove(o, do_unlink=True)

# ---- 2. gabinete novo
existentes = set(bpy.data.objects)
with bpy.data.libraries.load(NOVO, link=False) as (de, para):
    para.collections = ['Gabinete']
col_nova = para.collections[0]
novos = [o for o in col_nova.all_objects]
for o in [o for o in novos if o.name.startswith('Alvo_')]:
    novos.remove(o)
    bpy.data.objects.remove(o, do_unlink=True)
bpy.context.scene.collection.children.link(col_nova)
bpy.context.view_layer.update()
# filhos com a posição do mundo gravada como local: o mundo calculado cai fora do gabinete, mas a
# posição local (lida como mundo) cai dentro dele. Nesses, a inversa do pai passa a desfazer a
# matriz do pai, e o filho fica onde a posição local diz.
corrigidos = []
for o in novos:
    if o.parent and o.matrix_parent_inverse == mathutils.Matrix.Identity(4) and o.parent.matrix_world != mathutils.Matrix.Identity(4):
        if not dentro(o.matrix_world.translation, CORPO_GABINETE) and dentro(o.matrix_basis.translation, CORPO_GABINETE):
            o.matrix_parent_inverse = o.parent.matrix_world.inverted()
            corrigidos.append(o.name)
bpy.context.view_layer.update()
print('filhos corrigidos:', len(corrigidos))

# ---- 4. gaveta de cima vira frente falsa
FALSA = re.compile(r'^(Gaveta_1_(Caixa|Contrafrente|Lateral_E|Lateral_D|Traseira|Fundo|Cavilha_\d)|Gabinete_Corredica_1[DE]_)')
for o in [o for o in novos if FALSA.match(o.name)]:
    novos.remove(o)
    bpy.data.objects.remove(o, do_unlink=True)

# ---- 3 e 5. posição, nomes, coleção e pai
comodo = bpy.data.objects['Comodo_Banheiro']
interior = bpy.data.collections['Interior_Banheiro']
for o in novos:
    if o.parent is None:
        mw = o.matrix_world.copy()
        mw.translation += DESLOCA
        o.parent = comodo
        o.matrix_world = mw
for o in novos:
    o.name = 'Banheiro_' + o.name
    for c in list(o.users_collection):
        c.objects.unlink(o)
    interior.objects.link(o)
bpy.data.collections.remove(col_nova)
bpy.context.view_layer.update()

# a caixa da gaveta de baixo descia 6 mm para dentro da base do gabinete (no arquivo novo, caixa a
# partir de z = 0,432 e base até 0,438): os vértices de baixo da contrafrente, das laterais e da
# traseira sobem para 1,5 mm acima da base (os furos das cavilhas ficam onde estavam)
topo_base = caixa_mundo(bpy.data.objects['Banheiro_Gabinete_Base'])[1].z
for o in [o for o in novos if re.match(r'Banheiro_Gaveta_4_(Contrafrente|Lateral_[ED]|Traseira)$', o.name)]:
    inv = o.matrix_world.inverted()
    for v in o.data.vertices:
        w = o.matrix_world @ v.co
        if w.z < topo_base + 0.0015:
            w.z = topo_base + 0.0015
            v.co = inv @ w
bpy.context.view_layer.update()

# recorte em volta da cuba (caixa da cuba + 8 mm) no tampo e na divisória
cuba = bpy.data.objects['Banheiro_BanheiroCuba']
cmin, cmax = caixa_mundo(cuba)
bpy.ops.mesh.primitive_cube_add(size=1)
corte = bpy.context.active_object
corte.name = 'Corte_Cuba'
corte.location = (cmin + cmax) / 2
corte.scale = (cmax - cmin) + mathutils.Vector((0.016, 0.016, 0.016))
bpy.context.view_layer.update()
for nome in ('Banheiro_Gabinete_Tampo', 'Banheiro_Gabinete_Divisoria', 'Banheiro_Gabinete_Prateleira'):
    o = bpy.data.objects[nome]
    a, b = caixa_mundo(o)
    if any(b[i] < cmin[i] - 0.008 or a[i] > cmax[i] + 0.008 for i in range(3)):
        continue   # não encosta na cuba
    m = o.modifiers.new('Corte_Cuba', 'BOOLEAN')
    m.operation = 'DIFFERENCE'; m.object = corte; m.solver = 'EXACT'
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.modifier_apply(modifier=m.name)
    # o Boolean traz o espaço de material (vazio) do cubo de corte: as faces do recorte passam a
    # usar o material da peça e o espaço vazio sai
    vazios = [i for i, sl in enumerate(o.material_slots) if sl.material is None]
    for p in o.data.polygons:
        if p.material_index in vazios:
            p.material_index = 0
    for i in reversed(vazios):
        o.active_material_index = i
        bpy.ops.object.material_slot_remove()
    print('recorte da cuba em', nome)
bpy.data.objects.remove(corte, do_unlink=True)

# ---- 6. UV em caixa (coordenadas locais x escala do Mapping) e materiais lendo a UV
def escala_do_mapping(mat):
    if not mat or not mat.node_tree:
        return 1.0
    mp = next((n for n in mat.node_tree.nodes if n.type == 'MAPPING'), None)
    return mp.inputs['Scale'].default_value[0] if mp else 1.0

for o in novos:
    if o.type != 'MESH' or not o.data.polygons:
        continue
    if o.data.users > 1:
        o.data = o.data.copy()
    bm = bmesh.new(); bm.from_mesh(o.data)
    uv = bm.loops.layers.uv.verify()
    for f in bm.faces:
        mat = o.data.materials[f.material_index] if o.data.materials else None
        k = escala_do_mapping(mat)
        n = f.normal
        eixo = max(range(3), key=lambda i: abs(n[i]))
        for l in f.loops:
            p = l.vert.co
            # face de frente/trás (y): u = x, v = z; de lado (x): u = y, v = z; em cima/embaixo (z): u = x, v = y
            u, v = {0: (p.y, p.z), 1: (p.x, p.z), 2: (p.x, p.y)}[eixo]
            l[uv].uv = (u * k, v * k)
    bm.to_mesh(o.data); bm.free()

for mat in {m for o in novos if o.type == 'MESH' for m in o.data.materials if m}:
    nt = mat.node_tree
    if not nt:
        continue
    for tc in [n for n in nt.nodes if n.type == 'TEX_COORD']:
        # ligar a saída UV na mesma entrada substitui a ligação antiga (uma entrada só tem uma)
        for destino in [l.to_socket for l in tc.outputs['Object'].links]:
            nt.links.new(tc.outputs['UV'], destino)
    for n in nt.nodes:
        if n.type == 'TEX_IMAGE':
            n.projection = 'FLAT'
    # materiais com cor procedural (ruído + rampa): o glTF não leva o nó de ruído, então a cor
    # vira a cor do meio da rampa
    b = next((n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'), None)
    rampa = next((n for n in nt.nodes if n.type == 'VALTORGB'), None)
    if b and rampa and b.inputs['Base Color'].is_linked and b.inputs['Base Color'].links[0].from_node == rampa:
        nt.links.remove(b.inputs['Base Color'].links[0])
        b.inputs['Base Color'].default_value = rampa.color_ramp.evaluate(0.5)
        for l in list(b.inputs['Normal'].links):
            nt.links.remove(l)
        print('cor procedural trocada por cor lisa em', mat.name)

# ---- 7. piso
piso = bpy.data.objects['Banheiro_Piso']
mat = bpy.data.materials['Int_LadrilhoVerdePiso']
mat.name = 'Int_PorcelanatoBegePiso'
imgs = {n.name: n for n in mat.node_tree.nodes if n.type == 'TEX_IMAGE'}
for no, arq, cor in ((imgs['Image Texture'], 'piso_bege_cor.jpg', 'sRGB'), (imgs['Image Texture.001'], 'piso_bege_nor.jpg', 'Non-Color'), (imgs['Image Texture.002'], 'piso_bege_rug.jpg', 'Non-Color')):
    img = bpy.data.images.load(os.path.join(TEXTURAS, arq))
    img.colorspace_settings.name = cor
    img.pack()
    no.image = img
# a UV do piso está em metros (de -1,42 a 1,42); a imagem cobre 1,20 m (2 x 2 placas de 60 cm)
mp = next(n for n in mat.node_tree.nodes if n.type == 'MAPPING')
mp.inputs['Scale'].default_value = (1 / 1.2, 1 / 1.2, 1)
mp.inputs['Location'].default_value = (0.0, 0.0, 0)

# ---- 8. vazios dos pontos de aplicação
def mover_alvo(nome, pos, cam):
    a = bpy.data.objects[nome]
    mw = a.matrix_world.copy(); mw.translation = mathutils.Vector(pos)
    a.matrix_world = mw
    bpy.context.view_layer.update()
    c = next(o for o in a.children if o.name.startswith('Cam_'))
    mc = c.matrix_world.copy(); mc.translation = mathutils.Vector(cam)
    c.matrix_world = mc
porta = bpy.data.objects['Banheiro_Gabinete_Porta']
pa, pb = caixa_mundo(porta)
mover_alvo('Alvo_Banheiro_Gabinete_FitaBorda', (pa.x + 0.01, pa.y - 0.04, (pa.z + pb.z) / 2), (pa.x - 0.35, pa.y - 0.85, pb.z + 0.35))
g2 = bpy.data.objects['Banheiro_Gaveta_2_Frente']
ga, gb = caixa_mundo(g2)
mover_alvo('Alvo_Banheiro_Gabinete_MDF', ((ga.x + gb.x) / 2, ga.y - 0.04, (ga.z + gb.z) / 2), ((ga.x + gb.x) / 2 - 0.3, ga.y - 0.9, gb.z + 0.4))

bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=SAIDA)
print('salvo', SAIDA, 'peças do gabinete:', len(novos))
