"""Spec 0116: blender --background --python tools/art/build_street_resident.py -- INPUT.glb OUTPUT.glb
Bake the dense scan's tiny UV islands onto a new mobile UV atlas before export.
"""
import bpy,sys
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=sys.argv[-2])
high=next(o for o in bpy.context.scene.objects if o.type=='MESH')
low=high.copy();low.data=high.data.copy();bpy.context.collection.objects.link(low)
low.name='StreetResident'
bpy.ops.object.select_all(action='DESELECT');low.select_set(True);bpy.context.view_layer.objects.active=low
# The scan duplicates vertices at texture seams. Weld geometry before reduction;
# otherwise decimation leaves thousands of disconnected UV slivers.
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=.0001)
bpy.ops.object.mode_set(mode='OBJECT')
# The source atlas is heavily split. Discard its UV boundaries before reducing
# the target, otherwise every surviving triangle becomes a separate tiny island.
while low.data.uv_layers:low.data.uv_layers.remove(low.data.uv_layers[0])
for edge in low.data.edges:
 edge.use_seam=False
 if hasattr(edge,'use_edge_sharp'):edge.use_edge_sharp=False
modifier=low.modifiers.new('Mobile budget','DECIMATE');modifier.ratio=.03
bpy.ops.object.modifier_apply(modifier=modifier.name)
low.data.validate(verbose=True);low.data.update()
bpy.ops.object.shade_smooth()
print('RESIDENT_VERTICES',len(low.data.vertices),flush=True)
triangles=sum(len(p.vertices)-2 for p in low.data.polygons)
print('RESIDENT_TRIANGLES',triangles,flush=True)
assert triangles<=50000, 'Runtime mesh budget exceeded'
low.data.uv_layers.new(name='ResidentUV')
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.uv.smart_project(angle_limit=1.48,island_margin=.002)
bpy.ops.object.mode_set(mode='OBJECT')
# Reserve a continuous high-density frontal chart for the face and hat.
# The source has sculpted eyelids: a tiny triangle atlas would lose their detail.
uv=low.data.uv_layers.active.data
front_count=0
for polygon in low.data.polygons:
 centre=polygon.center
 front=centre.z>.64 and abs(centre.x)<.18 and centre.y<.03 and polygon.normal.y<-.15
 for loop_index in polygon.loop_indices:
  if front:
   v=low.data.vertices[low.data.loops[loop_index].vertex_index].co
   uv[loop_index].uv=(.66+max(0,min(1,(v.x+.20)/.40))*.32,.02+max(0,min(1,(v.z-.62)/.41))*.96)
  else:
   uv[loop_index].uv.x*=.63
   uv[loop_index].uv.y=.01+uv[loop_index].uv.y*.98
 if front:front_count+=1
print('FRONT_FACE_TRIANGLES',front_count,flush=True)
material=bpy.data.materials.new('Resident clothing');material.use_nodes=True
low.data.materials.clear();low.data.materials.append(material)
bsdf=material.node_tree.nodes.get('Principled BSDF');bsdf.inputs['Metallic'].default_value=0
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=1
scene.render.bake.use_selected_to_active=True;scene.render.bake.cage_extrusion=.025
scene.render.bake.max_ray_distance=.06;scene.render.bake.margin=4
scene.render.bake.use_pass_direct=False;scene.render.bake.use_pass_indirect=False;scene.render.bake.use_pass_color=True
high.select_set(True)
for kind,socket in [('DIFFUSE','Base Color'),('ROUGHNESS','Roughness'),('NORMAL',None)]:
 image=bpy.data.images.new('Resident '+kind,width=1024,height=1024)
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
# Metres, centred in the footprint, feet/coat at y=0 after glTF's +Y-up conversion.
from mathutils import Vector
corners=[low.matrix_world@Vector(c) for c in low.bound_box]
lo=Vector([min(p[i] for p in corners) for i in range(3)])
hi=Vector([max(p[i] for p in corners) for i in range(3)])
scale=1.10/(hi.z-lo.z)
centre=Vector(((lo.x+hi.x)/2,(lo.y+hi.y)/2,lo.z))
for vertex in low.data.vertices:vertex.co=(low.matrix_world@vertex.co-centre)*scale
low.matrix_world.identity()
low.data.validate(verbose=True);low.data.update()
print('HEIGHT_METRES',1.10,flush=True)
bpy.ops.export_scene.gltf(filepath=sys.argv[-1],export_format='GLB',export_image_format='JPEG',export_jpeg_quality=90,export_animations=False)
