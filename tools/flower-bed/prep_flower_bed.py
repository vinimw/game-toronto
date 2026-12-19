import bpy,bmesh,sys,math
src=sys.argv[-2]  # the user's 85 MB GLB (assets/mini-garden)
out_dir=sys.argv[-1]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
obj=[o for o in bpy.context.scene.objects if o.type=='MESH'][0]
bpy.context.view_layer.objects.active=obj
for o in bpy.context.scene.objects: o.select_set(o==obj)
bpy.ops.object.mode_set(mode='EDIT')
bm=bmesh.from_edit_mesh(obj.data);H=0.33
for co,no in [((H,0,0),(1,0,0)),((-H,0,0),(-1,0,0)),((0,H,0),(0,1,0)),((0,-H,0),(0,-1,0))]:
    bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True)
bmesh.update_edit_mesh(obj.data);bpy.ops.object.mode_set(mode='OBJECT')
# --- top-down albedo with the Workbench engine (texture colour, flat light).
sc=bpy.context.scene;sc.render.engine='BLENDER_WORKBENCH'
sh=sc.display.shading;sh.light='FLAT';sh.color_type='TEXTURE'
sc.display_settings.display_device='sRGB'
cam=bpy.data.cameras.new('c');cam.type='ORTHO';cam.ortho_scale=2*H
co=bpy.data.objects.new('c',cam);sc.collection.objects.link(co);co.location=(0,0,2);co.rotation_euler=(0,0,0);sc.camera=co
sc.render.resolution_x=sc.render.resolution_y=1024;sc.render.film_transparent=False
sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=88
sc.render.filepath=out_dir+'/flower-bed-top.jpg'
bpy.ops.render.render(write_still=True)
bpy.data.objects.remove(co)
# --- the light model.
m=obj.modifiers.new('d','DECIMATE');m.ratio=0.0002
bpy.ops.object.modifier_apply(modifier='d')
print('final tris',len(obj.data.polygons))
for im in bpy.data.images:
    if im.name!='Render Result' and im.size[0]>1024: im.scale(1024,1024)
bpy.ops.export_scene.gltf(filepath=out_dir+'/flower-bed.glb',export_format='GLB',export_image_format='JPEG',export_jpeg_quality=80,use_selection=True)
