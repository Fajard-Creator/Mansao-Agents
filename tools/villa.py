# Run blender -b -P tools/villa.py from the repository root. Produces villa.txt and refreshes the embedded geometry in index.html.
import bpy,bmesh,math,json,gzip,base64,random
from math import sin,cos,pi
from mathutils import Vector
random.seed(8)
parts={}
def mesh(key,vs,fs,bevel=0):
 m=bpy.data.meshes.new(key);m.from_pydata(vs,[],fs);m.update()
 bm=bmesh.new();bm.from_mesh(m)
 if bevel:bmesh.ops.bevel(bm,geom=list(bm.edges),offset=bevel,segments=3,affect='EDGES',clamp_overlap=True)
 bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bmesh.ops.triangulate(bm,faces=list(bm.faces));bm.to_mesh(m);bm.free()
 v,f=parts.setdefault(key,([],[]));n=len(v)//3
 for p in m.vertices:v.extend(round(x*1000) for x in p.co)
 for p in m.polygons:f.extend(n+i for i in p.vertices)
 bpy.data.meshes.remove(m)
def loft(key,sections,b=0,loop=False):
 n=len(sections);k=len(sections[0]);fs=[]
 for i in range(n if loop else n-1):
  for j in range(k):
   a=i*k;b2=(i+1)%n*k;l=(j+1)%k;fs.append([a+j,a+l,b2+l,b2+j])
 if not loop:fs.extend([list(range(k)),list(range((n-1)*k,n*k))])
 mesh(key,sum(sections,[]),fs,b)
def beam(key,p,q,w,d,b=0):
 a=Vector(p);c=Vector(q);u=(c-a).normalized();v=u.cross(Vector((0,1,0)) if abs(u.y)<.99 else Vector((1,0,0))).normalized()*w/2;t=u.cross(v).normalized()*d/2
 loft(key,[[o+v+t,o-v+t,o-v-t,o+v-t] for o in [a,c]],b)
# curved cantilever, tapered at the edge
for key,offset,thick,r in [('Rivory',0,.39,1),('Rlight',-.042,.04,.987),('Rwood',-.141,.095,.98),('Rblack',.39,.055,.964)]:
 rings=[]
 for y,scale in [(offset,r-.009),(offset+thick*.36,r),(offset+thick,r)]:
  rings.append([(1+scale*(11.55*cos(a)-1.4*sin(a)),6.52+y+.47*cos(a+.22)+.19*cos(2*a),-1.18+scale*(7.45*sin(a)+.54*sin(2*a))) for a in [2*pi*j/112 for j in range(112)]])
 loft(key,rings)
# wrapping balcony balustrade
for key,y,h,d in [('Rglass',3.74,.98,.025),('Rblack',4.72,.04,.07),('Rblack',3.73,.08,.08)]:
 sec=[]
 for i in range(97):
  a=pi*i/96; x=-1+7.8*cos(a)+3.1*max(-1,min(1,cos(a)*4));z=-.45+6.0*sin(a)
  sec.append([(x+q*cos(a),y+l,z+q*sin(a)) for q,l in [(0,0),(d,0),(d,h),(0,h)]])
  if i%6==0 and key=='Rglass':beam('Rblack',(x,y,z),(x,y+h,z),.028,.028)
 loft(key,sec)
# horizontal louvres with bronze frame, glazing behind
for x in [-5.45,-1.05,3.34]:
 for j in range(14,17):
  y=-2.96+j*.141
  beam('Gwood' if j%4 else 'Gbronze',(x-1.92,y,7.99),(x+1.92,y,7.99),.1,.082)
 for q in [-1.89,1.89]:beam('Gblack',(x+q,-3.09,8),(x+q,-.57,8),.065,.12)
 beam('Glight',(x-1.86,-.61,8.1),(x+1.86,-.61,8.1),.048,.036)
# stair and angular steel stringers
for i in range(21):
 y=.175*(i+1);z=4.32-i*.35
 beam('Rwood',(9.08,y,z),(10.92,y,z),.38,.12,.021)
 beam('Rlight',(9.17,y-.047,z+.19),(10.83,y-.047,z+.19),.012,.013)
 if i%3==0:beam('Rblack',(10.89,y,z),(10.89,y+.95,z),.035,.035)
beam('Rblack',(10.89,1.12,4.32),(10.89,4.62,-2.68),.055,.055)
for x in [9.3,10.7]:beam('Rblack',(x,.02,4.32),(x,3.52,-2.68),.12,.22)
# curved bronze vertical fins
for i in range(57):
 a=-1.52+i*.052
 if -.92<a<.62:continue
 x=2.4+6.92*sin(a);z=-1.61+4.56*cos(a)
 beam('Rbronze',(x,3.74,z),(x,6.35+.43*sin(a),z),.084,.24,.012)
# planted beds and individual grasses
for x,z,w,y in [(-8.65,4.88,4,0),(8.2,5.5,3.15,0),(-6.8,3.84,4.5,3.7),(5.1,4.03,3.8,3.7)]:
 prefix='R' if y else 'G'
 beam(prefix+'black',(x-w/2,y+.22,z),(x+w/2,y+.22,z),.78,.42,.065)
 for i in range(int(w*14)):
  px=x+random.uniform(-w*.48,w*.48);pz=z+random.uniform(-.28,.28)
  vs=[];fs=[]
  for k in range(6):
   a=k*2.4+i;r=random.uniform(.13,.4);h=random.uniform(.24,.74);j=len(vs)
   vs.extend([(px+cos(a)*r*t-sin(a)*q,y+.39+h*l,pz+sin(a)*r*t+cos(a)*q) for t,l,q in [(0,0,0),(.4,.65,.075),(1,1,0),(.4,.65,-.075)]])
   fs.append([j,j+1,j+2,j+3])
  mesh(prefix+random.choice(['olive','leaf','sage']),vs,fs)
# Supported landing and twin edge girders
beam('Rblack',(9.19,3.58,-2.93),(10.99,3.58,-2.93),1.18,.19,.035)
for z in [-3.42,-2.45]:
 beam('Rbronze',(10.76,.0,z),(10.76,3.58,z),.15,.19)
beam('Rblack',(10.9,4.62,-2.68),(10.9,4.62,-3.43),.055,.055)
beam('Rblack',(10.9,4.62,-3.43),(10.9,3.62,-3.43),.055,.055)
# parapet fascia, reveals and mullions
for x in [-8.42,-4.12,4.12,8.42]:
 beam('Rblack',(x,0,4.06),(x,3.1,4.06),.2,.24,.018)
 beam('Rbronze',(x,0,4.2),(x,3.1,4.2),.052,.038)
for x in [-7.56,-3.32,1.21,5.5]:
 for y in [-2.7,-2.1,-1.5,-.9]:
  beam('Gblack',(x-.27,y,8.1),(x+.27,y,8.1),.02,.017)
# Balcony soffit accent ribs
for i in range(52):
 x=-7.86+.31*i
 beam('Rwood',(x,3.07,4.18),(x,3.07,5.55),.105,.058)

# Upholstery in local coordinates. Curved cushions with piping and a recessed plinth.
def pad(key,x,y,z,w,h,d,r,lean=0):
 rows=[]
 for angle in [-90,-60,-30,0,1,30,60,90]:
  a=angle*pi/180
  yy=(1 if angle>0 else -1)*(h/2-r)+r*sin(a)
  edge=r*max(.05,cos(a));ring=[]
  for corner in range(4):
   for q in range(5):
    t=pi/2*(corner+q/4)
    xx=(w/2-r)*(1 if corner in [0,3] else -1)+edge*cos(t)
    zz=(d/2-r)*(1 if corner<2 else -1)+edge*sin(t)
    ring.append((x+xx,y+yy*cos(lean)-zz*sin(lean),z+zz*cos(lean)+yy*sin(lean)))
  rows.append(ring)
 loft(key,rows)
for side in [-1,1]:
 for end in [-1,1]:
  beam('Sbronze',(side*1.17,0,end*.38),(side*1.14,.21,end*.37),.045,.045)
 pad('Slinen',side*1.28,.46,0,.22,.59,1.02,.09)
pad('Swood',0,.18,0,2.71,.12,1.01,.05)
for i in range(3):
 x=(i-1)*.78
 pad('Ssand',x,.355,.075,.775,.23,.84,.105)
 pad('Slinen',x,.68,-.346,.776,.77,.245,.117,-.18)
 if i!=1:pad('Swine' if i==0 else 'Snavy',x,.683,-.066,.48,.48,.213,.098,-.27)
# Touring coupe. Cross sections from rear diffuser to front splitter.
for key,sections in [
 ('Cpaint',[(-1.85,.83,.18,.72),(-1.63,1,.16,.79),(-1.15,1.025,.13,.86),(-.55,.975,.13,.75),(.34,.955,.13,.71),(1.04,1,.14,.79),(1.58,.97,.16,.68),(1.87,.89,.18,.54),(1.94,.76,.22,.44)]),
 ('Ctint',[(-1.42,.86,.68,.78),(-.82,.86,.68,1.12),(-.46,.846,.68,1.205),(.05,.825,.68,1.195),(.35,.83,.68,1.08),(.94,.8,.68,.72)])]:
 rows=[]
 for z,w,lo,hi in sections:
  rows.append([(x*w,lo+(hi-lo)*v,z) for x,v in [(-.88,0),(-1,.22),(-1,.69),(-.94,.91),(-.7,1),(0,.96),(.7,1),(.94,.91),(1,.69),(1,.22),(.88,0)]])
 loft(key,rows,.016)
pad('Cpaint',0,1.191,-.21,1.23,.046,.66,.02)
pad('Cblack',0,.157,1.73,1.87,.072,.51,.028)
pad('Cblack',0,.32,1.943,1.02,.237,.045,.021)
for sign in [-1,1]:
 beam('Cpaint',(sign*.62,1.18,.03),(sign*.815,.69,.95),.054,.048)
 beam('Cpaint',(sign*.68,1.14,-.59),(sign*.915,.72,-1.31),.089,.09)
 beam('Cblack',(sign*.8,.83,.51),(sign*1.14,.86,.47),.042,.041)
 pad('Cpaint',sign*1.105,.89,.46,.225,.105,.18,.049)
 pad('Cblack',sign*.698,.331,1.898,.29,.18,.086,.036)
 beam('Cwhite',(sign*.46,.486,1.906),(sign*.851,.563,1.801),.049,.034)
 beam('Cwhite',(sign*.846,.562,1.801),(sign*.938,.616,1.622),.037,.034)
 for z in [-1.14,1.17]:
  for key,r,offset,w in [('Crubber',.336,.912,.216),('Calloy',.25,1.023,.018),('Cblack',.207,1.035,.012)]:
   loft(key,[[(sign*(offset+j*w),.34+r*cos(i*pi/12),z+r*sin(i*pi/12)) for i in range(24)] for j in [-.5,.5]])
  for j in range(10):
   a=pi*j/5
   beam('Calloy',(sign*1.044,.34,z),(sign*1.044,.34+.22*sin(a),z+.22*cos(a)),.026,.024)
# Splitter, radiator, lower intake fins and registration surround
for j in range(-8,9):
 beam('Cgraphite',(j*.055,.234,1.971),(j*.055,.399,1.971),.013,.016)
for side in (-1,1):
 for j in range(3):
  y=.264+j*.056
  beam('Cgraphite',(side*.576,y,1.947),(side*.795,y,1.947),.018,.015)
 beam('Cpaint',(side*.51,.211,1.96),(side*.56,.462,1.926),.036,.035)
 # door sill
 beam('Cgraphite',(side*.983,.142,-.79),(side*.983,.142,.8),.046,.053)
# Feather palms with bowed leaflets
for i in range(16):
 a=i*2.39996;rad=1.48+random.random()*.6;slope=.44+i*.076
 def point(u,l=0):
  return Vector((cos(a)*rad*u-sin(a)*l,slope*u*2-2.11*u*u-abs(l)*.59,sin(a)*rad*u+cos(a)*l))
 for j in range(5):beam('Polive',point(j/5),point((j+1)/5),.022,.018)
 for j in range(16):
  u=.14+j*.048
  for sign in [-1,1]:
   l=sign*(.095+.253*sin(pi*u))*random.uniform(.8,1.2)
   mesh(random.choice(['Pleaf','Polive','Psage']),[point(u),point(u+.08,l*.65),point(u+.18,l)+Vector((0,-.22,0)),point(u+.035,l*.59)],[(0,1,2,3)])

print([(k,len(v)//3) for k,(v,f) in parts.items()])
open('villa.txt','w').write(base64.b64encode(gzip.compress(json.dumps(parts,separators=(',',':')).encode(),9)).decode())
from pathlib import Path
page=Path('index.html')
if page.exists():
 html=page.read_text()
 start=html.index("const embedded='")+len("const embedded='")
 end=html.index("';",start)
 page.write_text(html[:start]+Path('villa.txt').read_text()+html[end:])
