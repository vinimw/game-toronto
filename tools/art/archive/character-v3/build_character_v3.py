"""Authored Character V3 study. Run with Blender, output stays outside runtime until reviewed."""
import bpy, math, sys
from mathutils import Vector
from pathlib import Path
OUT=Path(sys.argv[sys.argv.index('--')+1]).resolve()
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
def material(name,color,roughness):
 m=bpy.data.materials.new(name); m.diffuse_color=(*color,1);m.use_nodes=True
 bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Roughness'].default_value=roughness
 noise=m.node_tree.nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=135
 bump=m.node_tree.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.035 if name=='Ivory cotton' else .012;bump.inputs['Distance'].default_value=.002
 m.node_tree.links.new(noise.outputs['Fac'],bump.inputs['Height']);m.node_tree.links.new(bump.outputs['Normal'],bs.inputs['Normal'])
 return m
skin=material('Warm skin',(.82,.59,.49),.68);hair=material('Black hair',(.012,.009,.017),.46)
cream=material('Ivory cotton',(.84,.79,.68),.79);red=material('Garnet woven skirt',(.36,.018,.045),.74)
shoes=material('Soft black leather',(.025,.017,.023),.46);lip=material('Muted rose lips',(.39,.13,.12),.55)
white=material('Eyes ivory',(.73,.69,.61),.35);iris=material('Dark brown iris',(.043,.018,.009),.28)
def mesh(name,verts,faces,mat):
 g=bpy.data.meshes.new(name);g.from_pydata(verts,[],faces);g.update();o=bpy.data.objects.new(name,g);bpy.context.collection.objects.link(o);o.data.materials.append(mat)
 for p in g.polygons:p.use_smooth=True
 sub=o.modifiers.new('Surface refinement','SUBSURF');sub.levels=2;sub.render_levels=2
 return o
def rings(name,sections,mat,sides=40):
 verts=[]
 for z,w,d,y in sections:
  for j in range(sides):
   a=j*math.tau/sides;verts.append((math.cos(a)*w,y+math.sin(a)*d,z))
 faces=[]
 for i in range(len(sections)-1):
  for j in range(sides):a=i*sides+j;b=i*sides+(j+1)%sides;faces.append((a,b,b+sides,a+sides))
 faces.extend([tuple(reversed(range(sides))),tuple((len(sections)-1)*sides+j for j in range(sides))])
 return mesh(name,verts,faces,mat)
def oval(name,center,scale,mat):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,location=center);o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(mat)
 for p in o.data.polygons:p.use_smooth=True
 return o
def strand(name,points,radius,mat):
 c=bpy.data.curves.new(name,'CURVE');c.dimensions='3D';c.bevel_depth=radius;c.bevel_resolution=3;c.resolution_u=16
 s=c.splines.new('BEZIER');s.bezier_points.add(len(points)-1)
 for p,v in zip(s.bezier_points,points):p.co=v;p.handle_left_type=p.handle_right_type='AUTO'
 o=bpy.data.objects.new(name,c);bpy.context.collection.objects.link(o);o.data.materials.append(mat);return o
rings('Blouse torso',[(.91,.15,.105,0),(.98,.16,.11,0),(1.08,.14,.095,0),(1.22,.17,.12,-.005),(1.35,.215,.105,0),(1.40,.18,.09,0),(1.44,.075,.065,0)],cream)
rings('Skirt',[(.60,.255,.17,0),(.67,.245,.16,0),(.78,.215,.14,0),(.91,.155,.11,0),(.94,.15,.105,0)],red)
rings('Neck',[(1.39,.065,.06,0),(1.52,.06,.055,0)],skin)
# Face cross-sections establish cheeks, narrowing jaw and a distinct chin.
face=rings('Sculpted face',[(1.525,.023,.029,-.018),(1.54,.055,.057,-.018),(1.565,.085,.079,-.008),(1.60,.117,.096,.004),(1.65,.135,.111,.014),(1.70,.132,.116,.020),(1.76,.119,.114,.024),(1.82,.087,.085,.025),(1.855,.022,.025,.025)],skin,64)
# A low bridge blends into a compact nose tip.
rings('Nose',[(1.614,.008,.004,-.097),(1.621,.015,.010,-.105),(1.633,.014,.012,-.105),(1.647,.008,.006,-.099),(1.665,.005,.002,-.093)],skin,24)
pupil=material('Pupil',(.003,.002,.004),.27)
for side in [-1,1]:
 x=side*.054
 # The eye surface is an almond patch with its edge sunk into the face.
 verts=[(x,-.113,1.681)];faces=[]
 for j in range(49):
  angle=j*math.tau/48
  horizontal=math.cos(angle)
  verts.append((x+.040*horizontal,-.093-.012*(1-horizontal*horizontal),1.681+.027*math.sin(angle)+side*.004*horizontal))
 for j in range(48):faces.append((0,j+1,j+2))
 eye=mesh('Eye sclera',verts,faces,white)
 for modifier in list(eye.modifiers):eye.modifiers.remove(modifier)
 oval('Iris',(x,-.114,1.682),(.021,.0025,.023),iris)
 oval('Pupil',(x,-.116,1.683),(.011,.001,.016),pupil)
 oval('Eye highlight',(x-.007,-.117,1.691),(.004,.001,.004),white)
 strand('Lash line',[(x-.039,-.094,1.679),(x-.022,-.106,1.704),(x+.016,-.108,1.707),(x+.039,-.094,1.688)],.0019,hair)
 strand('Lower eyelid',[(x-.038,-.093,1.676),(x,-.107,1.654),(x+.038,-.093,1.683)],.0010,skin)
 strand('Eyebrow',[(x-.030,-.085,1.711),(x-.007,-.094,1.720),(x+.022,-.086,1.715),(x+.031,-.080,1.711)],.0025,hair)
 oval('Ear',(side*.119,.014,1.641),(.014,.018,.027),skin)
strand('Upper lip',[(-.025,-.088,1.589),(-.009,-.098,1.587),(0,-.100,1.586),(.009,-.098,1.587),(.025,-.088,1.589)],.0027,lip)
strand('Lower lip',[(-.023,-.088,1.587),(0,-.099,1.578),(.023,-.088,1.587)],.003,lip)
# Swept cap as an open shell, with varying hairline at the forehead.
verts=[];faces=[];N=64;R=18
for i in range(R):
 for j in range(N):
  a=j*math.tau/N;front=max(0,-math.sin(a));theta=(i/(R-1))*(1.85-.48*front)
  verts.append((.138*math.sin(theta)*math.cos(a),.025+.126*math.sin(theta)*math.sin(a),1.710+.158*math.cos(theta)))
for i in range(R-1):
 for j in range(N):a=i*N+j;b=i*N+(j+1)%N;faces.append((a,b,b+N,a+N))
mesh('Swept hair cap',verts,faces,hair)
# Tapered overlapping ribbons sweep from the part toward the temples.
def hair_lock(name,centers,widths):
 verts=[];faces=[]
 for index,(center,width) in enumerate(zip(centers,widths)):
  center=Vector(center)
  for j in range(9):
   t=j/8*2-1
   verts.append(tuple(center+Vector((t*width,-.006*(1-t*t),.003*(1-t*t)))))
 for i in range(len(centers)-1):
  for j in range(8):
   n=i*9+j;faces.append((n,n+1,n+10,n+9))
 return mesh(name,verts,faces,hair)
for side in [-1,1]:
 for k in range(2):
  hair_lock('Swept lock',[(side*.010,-.029,1.864-k*.008),(side*.048,-.093,1.838-k*.018),(side*.099,-.111,1.791-k*.018),(side*.132,-.084,1.735-k*.018),(side*.133,-.035,1.692-k*.012)],[.001,.025,.032,.022,.0001])
for k in range(7):
 a=k*math.tau/7
 strand('Tied hair lock',[(math.cos(a)*.035,.11,1.695),(math.cos(a)*.052,.174,1.686),(math.cos(a)*.042,.205,1.622),(math.cos(a)*.025,.18,1.565)],.017,hair)
for side in [-1,1]:
 arm=rings('Blouse sleeve',[(1.02,.036,.034,0),(1.10,.043,.039,0),(1.21,.05,.044,0),(1.32,.064,.052,0),(1.37,.05,.042,0)],cream,32);arm.location.x=side*.233
 oval('Hand',(side*.237,-.009,.981),(.031,.025,.059),skin)
 leg=rings('Leg',[(.10,.035,.035,0),(.18,.036,.039,0),(.32,.052,.047,.004),(.43,.042,.045,-.003),(.52,.053,.051,0),(.66,.066,.062,0),(.79,.063,.063,0)],skin,32);leg.location.x=side*.087
 oval('Shoe',(side*.087,-.041,.065),(.047,.098,.045),shoes)
# Neutral studio lighting and repeatable views.
world=bpy.context.scene.world;world.color=(.2,.2,.2)
for location,energy,size in [((3,-4,5),450,4),((-3,-1,3),250,3),((0,3,4),500,3)]:
 bpy.ops.object.light_add(type='AREA',location=location);o=bpy.context.object;o.data.energy=energy;o.data.shape='DISK';o.data.size=size;o.rotation_euler=(Vector((0,0,1))-o.location).to_track_quat('-Z','Y').to_euler()
bpy.ops.object.camera_add(location=(2.8,-4.8,2.05));camera=bpy.context.object;camera.data.type='ORTHO';camera.data.ortho_scale=2.15;camera.rotation_euler=(Vector((0,0,.98))-camera.location).to_track_quat('-Z','Y').to_euler();bpy.context.scene.camera=camera
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=32;scene.render.resolution_x=900;scene.render.resolution_y=1100;scene.render.resolution_percentage=100
scene.render.image_settings.file_format='PNG';scene.render.filepath=str(OUT/'character-study.png');scene.view_settings.view_transform='AgX'
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'character-v3-study.blend'))
bpy.ops.render.render(write_still=True)
# Preserve the editable authored surface and generate a weighted glTF asset.
objects=[o for o in bpy.context.scene.objects if o.type in {'MESH','CURVE'}]
for obj in objects:
 bpy.ops.object.select_all(action='DESELECT');obj.select_set(True);bpy.context.view_layer.objects.active=obj
 bpy.ops.object.convert(target='MESH')
 for modifier in list(obj.modifiers):bpy.ops.object.modifier_apply(modifier=modifier.name)
 bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
bpy.ops.object.armature_add(enter_editmode=True)
rig=bpy.context.object;rig.name='TorontoLiveCharacterRig';arm=rig.data
arm.edit_bones.remove(arm.edit_bones[0])
def bone(name,head,tail,parent=None):
 b=arm.edit_bones.new(name);b.head=head;b.tail=tail
 if parent:b.parent=arm.edit_bones[parent]
 return b
bone('Hips',(0,0,.89),(0,0,1.02));bone('Spine',(0,0,1.02),(0,0,1.39),'Hips');bone('Head',(0,0,1.39),(0,0,1.79),'Spine')
for side,x in [('L',-.087),('R',.087)]:
 bone('Thigh'+side,(x,0,.89),(x,0,.44),'Hips');bone('Shin'+side,(x,0,.44),(x,0,.11),'Thigh'+side);bone('Foot'+side,(x,0,.11),(x,-.12,.06),'Shin'+side)
 sx=-.233 if side=='L' else .233
 bone('Arm'+side,(sx,0,1.37),(sx,0,1.18),'Spine');bone('Forearm'+side,(sx,0,1.18),(sx,0,.98),'Arm'+side)
bpy.ops.object.mode_set(mode='OBJECT')
for obj in objects:
 groups={name:obj.vertex_groups.new(name=name) for name in arm.bones.keys()}
 for v in obj.data.vertices:
  x,y,z=obj.matrix_world@v.co;side='L' if x<0 else 'R'
  if obj.name.startswith(('Blouse sleeve','Hand')):
   blend=max(0,min(1,(z-1.13)/.10));weights={'Arm'+side:blend,'Forearm'+side:1-blend}
  elif obj.name.startswith(('Leg','Shoe')):
   if z<.16:blend=max(0,min(1,(z-.08)/.10));weights={'Shin'+side:blend,'Foot'+side:1-blend}
   else:blend=max(0,min(1,(z-.37)/.15));weights={'Thigh'+side:blend,'Shin'+side:1-blend}
  elif obj.name.startswith('Skirt'):weights={'Hips':1}
  elif obj.name.startswith('Blouse torso'):weights={'Spine':1}
  else:weights={'Head':1}
  for name,weight in weights.items():
   if weight>0:groups[name].add([v.index],weight,'REPLACE')
 mod=obj.modifiers.new('Weighted character deformation','ARMATURE');mod.object=rig;obj.parent=rig
for name,amplitude in [('Idle',.015),('Walk',.48),('Run',.78)]:
 rig.animation_data_create();rig.animation_data.action=bpy.data.actions.new(name)
 for frame in range(1,26):
  t=(frame-1)/24*math.tau
  for side,phase in [('L',0),('R',math.pi)]:
   for part,value in [('Thigh',math.sin(t+phase)*amplitude),('Shin',max(0,-math.sin(t+phase))*amplitude*1.45),('Foot',-max(0,-math.sin(t+phase))*amplitude*.7),('Arm',-math.sin(t+phase)*amplitude*.6),('Forearm',-.12-abs(math.sin(t+phase))*amplitude*.3)]:
    p=rig.pose.bones[part+side];p.rotation_mode='XYZ';p.rotation_euler.x=value;p.keyframe_insert(data_path='rotation_euler',frame=frame)
 track=rig.animation_data.nla_tracks.new();track.name=name;track.strips.new(name,1,rig.animation_data.action);rig.animation_data.action=None
for p in rig.pose.bones:p.rotation_euler=(0,0,0)
bpy.context.scene.frame_set(1)
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'character-v3-rigged.blend'))
bpy.ops.object.select_all(action='DESELECT');rig.select_set(True)
for obj in objects:obj.select_set(True)
bpy.context.view_layer.objects.active=rig
bpy.ops.export_scene.gltf(filepath=str(OUT/'character-v3.glb'),use_selection=True,export_format='GLB',export_animations=True,export_animation_mode='NLA_TRACKS')
for name,location in [('front',(0,-5,1.7)),('profile',(5,0,1.7)),('back',(0,5,1.7)),('three-quarter',(3,-5,2)),('face',(.7,-5,1.8)),('bust',(1.5,-5,1.9))]:
 camera.location=location;target=Vector((0,0,1.69 if name=='face' else 1.53 if name=='bust' else .98));camera.rotation_euler=(target-camera.location).to_track_quat('-Z','Y').to_euler();camera.data.ortho_scale=.52 if name=='face' else .90 if name=='bust' else 2.15
 scene.render.filepath=str(OUT/(name+'.png'));bpy.ops.render.render(write_still=True)
