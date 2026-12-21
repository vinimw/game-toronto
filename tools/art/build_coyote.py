import bpy,math,os
from pathlib import Path
from mathutils import Vector
root=str(Path(__file__).resolve().parents[2])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=root+'/assets/coyote/20261221122216_8e709b36.glb')
mesh=next(o for o in bpy.context.scene.objects if o.type=='MESH')
bpy.context.view_layer.objects.active=mesh;mesh.select_set(True)
bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
mod=mesh.modifiers.new('Game topology','DECIMATE');mod.ratio=.025
bpy.ops.object.modifier_apply(modifier=mod.name)
for image in bpy.data.images:
 if image.size[0]>1024:image.scale(1024,1024)
bpy.ops.object.armature_add();rig=bpy.context.object;rig.name='CoyoteRig'
bpy.ops.object.mode_set(mode='EDIT')
eb=rig.data.edit_bones;eb.remove(eb[0])
def bone(name,a,b,parent=None):
 p=eb.new(name);p.head=a;p.tail=b
 if parent:p.parent=eb[parent]
 return p
bone('root',(0,0,.12),(0,0,.28))
bone('pelvis',(0,.23,.39),(0,.12,.43),'root')
bone('spine',(0,.12,.43),(0,-.13,.46),'pelvis')
bone('chest',(0,-.13,.46),(0,-.26,.48),'spine')
bone('neck',(0,-.26,.48),(0,-.33,.57),'chest')
bone('head',(0,-.33,.57),(0,-.46,.56),'neck')
bone('tail.01',(0,.25,.43),(0,.39,.34),'pelvis')
bone('tail.02',(0,.39,.34),(0,.53,.17),'tail.01')
for side,x in [('L',.087),('R',-.087)]:
 for kind,y,parent in [('front',-.235,'chest'),('hind',.23,'pelvis')]:
  knee=y+(.035 if kind=='front' else -.045)
  ankle=y+(.015 if kind=='front' else .035)
  bone(kind+'.upper.'+side,(x,y,.4),(x,knee,.23),parent)
  bone(kind+'.lower.'+side,(x,knee,.23),(x,ankle,.065),kind+'.upper.'+side)
  bone(kind+'.paw.'+side,(x,ankle,.065),(x,ankle-.075,.035),kind+'.lower.'+side)
bpy.ops.object.mode_set(mode='OBJECT')
# Segment-aware weights keep the large tail and mane attached to their chain.
segments={b.name:(b.head_local.copy(),b.tail_local.copy()) for b in rig.data.bones}
groups={name:mesh.vertex_groups.new(name=name) for name in segments}
def dist(p,a,b):
 d=b-a;t=max(0,min(1,(p-a).dot(d)/d.length_squared));return (p-a-t*d).length
for v in mesh.data.vertices:
 p=v.co
 if p.z<.32 and abs(p.x)>.035 and abs(p.y)>.13:
  kind='front' if p.y<0 else 'hind';side='L' if p.x>0 else 'R'
  names=[kind+'.'+part+'.'+side for part in ['upper','lower','paw']]
  if p.z>.25:names+=['chest' if kind=='front' else 'pelvis']
 elif p.y>.32:names=['tail.01','tail.02','pelvis']
 elif p.y<-.29:names=['head','neck','chest']
 else:names=['pelvis','spine','chest','neck']
 weights=sorted([(1/(dist(p,*segments[n])+.018)**4,n) for n in names],reverse=True)[:3]
 total=sum(w for w,n in weights)
 for w,n in weights:groups[n].add([v.index],w/total,'REPLACE')
mesh.parent=rig
modifier=mesh.modifiers.new('Coyote skin','ARMATURE');modifier.object=rig
rig.animation_data_create()
for title,frames,stride in [('Walk',32,.34),('Run',20,.67)]:
 action=bpy.data.actions.new(title);rig.animation_data.action=action
 for f in range(frames+1):
  t=f/frames*math.tau
  for pb in rig.pose.bones:pb.rotation_mode='XYZ';pb.rotation_euler=(0,0,0);pb.location=(0,0,0)
  for si,side in enumerate(['L','R']):
   for kind,offset in [('front',0),('hind',math.pi if title=='Walk' else .65)]:
    phase=t+offset+(si*math.pi if title=='Walk' else si*.25)
    rig.pose.bones[kind+'.upper.'+side].rotation_euler.x=math.sin(phase)*stride
    rig.pose.bones[kind+'.lower.'+side].rotation_euler.x=-max(0,math.sin(phase+.7))*stride*.9
    rig.pose.bones[kind+'.paw.'+side].rotation_euler.x=math.sin(phase-.5)*stride*.35
  rig.pose.bones['pelvis'].location.y=abs(math.sin(t))*(.008 if title=='Walk' else .025)
  rig.pose.bones['spine'].rotation_euler.x=math.sin(t)*(.025 if title=='Walk' else .09)
  rig.pose.bones['head'].rotation_euler.x=math.sin(t+.8)*.035
  for n in ['tail.01','tail.02']:rig.pose.bones[n].rotation_euler.z=math.sin(t+.7)*.07
  for pb in rig.pose.bones:
   pb.keyframe_insert('rotation_euler',frame=f+1,group=pb.name)
   if pb.name=='pelvis':pb.keyframe_insert('location',frame=f+1,group=pb.name)
 track=rig.animation_data.nla_tracks.new();track.name=title
 track.strips.new(title,1,action)
rig.animation_data.action=None
for p in rig.pose.bones:p.rotation_euler=(0,0,0);p.location=(0,0,0)
out=root+'/public/assets/animals';os.makedirs(out,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=root+'/assets/coyote/coyote-rig.blend')
bpy.ops.export_scene.gltf(filepath=out+'/coyote-rig.glb',export_animations=True,export_animation_mode='NLA_TRACKS',export_skins=True,export_yup=True)
print('COYOTE',len(mesh.data.vertices),'vertices',len(rig.data.bones),'bones')
