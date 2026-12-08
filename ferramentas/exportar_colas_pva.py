# Exporta os frascos de cola PVA modelados pelo usuário (colas_pva_cascola.blend) para o site.
# Cada frasco é um vazio "Frasco_<nome>" com o corpo, a tampa, o bico, os rótulos e o vazio
# "<frasco>_Ponta_Bico" (a ponta do bico, de onde sai a cola). No arquivo os frascos ficam lado a
# lado na vitrine; aqui cada vazio vai para a origem (x = y = 0), com o fundo do frasco em z = 0.
# Só os frascos vão para o .glb (sem câmera, luzes e chão do estúdio).
#
# Uso: blender -b colas_pva_cascola.blend --python ferramentas/exportar_colas_pva.py -- saida.glb
# Depois: node ferramentas/otimizar-ferramentas.mjs (texturas em WebP) e npm run build.
import bpy, sys

saida = sys.argv[sys.argv.index('--') + 1]
frascos = [o for o in bpy.data.objects if o.type == 'EMPTY' and o.parent is None and o.name.startswith('Frasco_')]
for f in frascos:
    f.location.x = 0.0
    f.location.y = 0.0
bpy.context.view_layer.update()

# seleção: os vazios dos frascos e tudo que está embaixo deles
bpy.ops.object.select_all(action='DESELECT')
for f in frascos:
    for o in [f, *f.children_recursive]:
        o.hide_set(False)
        o.select_set(True)
bpy.ops.export_scene.gltf(filepath=saida, export_format='GLB', use_selection=True, export_apply=True,
                          export_extras=True, export_cameras=False, export_lights=False, export_yup=True)
print('exportados:', [f.name for f in frascos])
