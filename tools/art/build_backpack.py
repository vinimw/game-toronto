"""Spec 0103: blender --background --python tools/art/build_backpack.py -- INPUT.glb OUTPUT.glb
Bake the dense scan's tiny UV islands onto a new mobile UV atlas before export.
"""
import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-2])
high=next(o for o in bpy.context.scene.objects if o.type=='MESH')
low=high.copy();low.data=high.data.copy();bpy.context.collection.objects.link(low)
low.name='Backpack1'
bpy.ops.object.select_all(action='DESELECT');low.select_set(True);bpy.context.view_layer.objects.active=low
# The scan duplicates vertices at texture seams. Weld geometry before reduction;
# otherwise decimation leaves thousands of disconnected UV slivers.
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=.0001)
bpy.ops.object.mode_set(mode='OBJECT')
modifier=low.modifiers.new('Mobile budget','DECIMATE');modifier.ratio=.008
bpy.ops.object.modifier_apply(modifier=modifier.name)
print('BACKPACK_TRIANGLES',sum(len(p.vertices)-2 for p in low.data.polygons),flush=True)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.15,island_margin=.008)
bpy.ops.object.mode_set(mode='OBJECT')
material=bpy.data.materials.new('Backpack canvas');material.use_nodes=True
low.data.materials.clear();low.data.materials.append(material)
bsdf=material.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Metallic'].default_value=0
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=1
scene.render.bake.use_selected_to_active=True;scene.render.bake.cage_extrusion=.025
scene.render.bake.max_ray_distance=.06;scene.render.bake.margin=4
scene.render.bake.use_pass_direct=False;scene.render.bake.use_pass_indirect=False;scene.render.bake.use_pass_color=True
high.select_set(True)
for kind,socket in [('DIFFUSE','Base Color'),('ROUGHNESS','Roughness'),('NORMAL',None)]:
 image=bpy.data.images.new('Backpack '+kind,width=1024,height=1024)
 if kind!='DIFFUSE':image.colorspace_settings.name='Non-Color'
 node=material.node_tree.nodes.new('ShaderNodeTexImage');node.image=image;material.node_tree.nodes.active=node
 bpy.ops.object.bake(type=kind)
 if socket:material.node_tree.links.new(node.outputs['Color'],bsdf.inputs[socket])
 else:
  normal=material.node_tree.nodes.new('ShaderNodeNormalMap')
  material.node_tree.links.new(node.outputs['Color'],normal.inputs['Color'])
  material.node_tree.links.new(normal.outputs['Normal'],bsdf.inputs['Normal'])
 image.pack()
 print('BAKED',kind,flush=True)
bpy.data.objects.remove(high,do_unlink=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_image_format='JPEG',export_jpeg_quality=90,export_animations=False)
