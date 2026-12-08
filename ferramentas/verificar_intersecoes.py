# Lista os pares de malhas que se cruzam (triângulos que se atravessam) entre um grupo de objetos e
# o resto do cômodo. Uso: blender -b arquivo.blend --python ferramentas/verificar_intersecoes.py -- prefixo
# (prefixo: começo do nome dos objetos a conferir, por exemplo Banheiro_Gab). Pares que só se
# encostam pela face não contam como cruzamento quando a sobreposição é menor que 0,5 mm
# (o teste usa as malhas encolhidas 0,5 mm na direção das normais).
import bpy, bmesh, sys, mathutils
from mathutils.bvhtree import BVHTree

prefixos = tuple(sys.argv[sys.argv.index('--') + 1:])
dg = bpy.context.evaluated_depsgraph_get()
ENCOLHE = 0.0005

def arvore(o):
    e = o.evaluated_get(dg)
    m = e.to_mesh()
    bm = bmesh.new(); bm.from_mesh(m); e.to_mesh_clear()
    bm.transform(o.matrix_world)
    bm.normal_update()
    for v in bm.verts:
        v.co -= v.normal * ENCOLHE
    t = BVHTree.FromBMesh(bm)
    bm.free()
    return t

grupo = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(prefixos) and o.visible_get()]
resto = [o for o in bpy.data.objects if o.type == 'MESH' and o.visible_get() and o not in grupo and o.data.polygons]
arv = {o: arvore(o) for o in grupo + resto}
pares = 0
for i, a in enumerate(grupo):
    for b in grupo[i + 1:] + resto:
        n = len(arv[a].overlap(arv[b]))
        if n:
            pares += 1
            print(f'CRUZA {a.name} x {b.name}: {n} pares de triângulos')
print('pares que se cruzam:', pares, 'de', len(grupo), 'objetos conferidos')
