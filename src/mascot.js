import * as T from 'three';

const PI = Math.PI;
const v = (x, y, z) => new T.Vector3(x, y, z);
const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
function material(color, roughness = .5, metalness = 0, extra = {}) {
  return new T.MeshStandardMaterial({color, roughness, metalness, ...extra});
}
function mesh(parent, geometry, mat, name = '') {
  const m = new T.Mesh(geometry, mat);
  m.name = name;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
function group(parent, name, x = 0, y = 0, z = 0) {
  const g = new T.Group();
  g.name = name;
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}
const sphereGeo = new T.SphereGeometry(1, 48, 32);
const fineSphere = new T.SphereGeometry(1, 12, 8);
function ellipsoid(parent, mat, x, y, z, sx, sy, sz, angle = 0) {
  const m = mesh(parent, sphereGeo, mat);
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  m.rotation.z = angle;
  return m;
}
function tube(parent, points, radius, mat, closed = false, segments = 64) {
  const curve = new T.CatmullRomCurve3(points.map(p => v(...p)), closed);
  return mesh(parent, new T.TubeGeometry(curve, segments, radius, 12, closed), mat);
}
function profileAt(p, y) {
  let i = 0;
  while (i < p.length - 2 && y > p[i + 1][0]) i++;
  const a = p[i], b = p[i+1], prev = p[Math.max(0,i-1)], next = p[Math.min(p.length-1,i+2)];
  const t = T.MathUtils.clamp((y-a[0])/(b[0]-a[0]),0,1);
  const interpolate = k => {
    const A = a[k] || 0, B = b[k] || 0;
    const dA = (B-(prev[k]||0))/(b[0]-prev[0])*(b[0]-a[0]);
    const dB = ((next[k]||0)-A)/(next[0]-a[0])*(b[0]-a[0]);
    return (2*t**3-3*t*t+1)*A+(t**3-2*t*t+t)*dA+(-2*t**3+3*t*t)*B+(t**3-t*t)*dB;
  };
  return [Math.max(.001, interpolate(1)), Math.max(.001, interpolate(2)), interpolate(3)];
}
// Continuous sculpted surfaces with 64 longitudinal and 48 vertical subdivisions.
function rings(profile, cols = 64, rows = 48, options = {}) {
  const pos = [], uv = [], idx = [];
  const {minAngle = -PI, maxAngle = PI, padding = 0, cap = true} = options;
  const y0 = profile[0][0], y1 = profile.at(-1)[0];
  for (let j=0; j<=rows; j++) {
    const y = T.MathUtils.lerp(y0,y1,j/rows);
    const [rx,rz,zc] = profileAt(profile,y);
    for (let i=0; i<=cols; i++) {
      const a = T.MathUtils.lerp(minAngle,maxAngle,i/cols);
      pos.push(Math.sin(a)*(rx+padding),y,zc+Math.cos(a)*(rz+padding));
      uv.push(i/cols,j/rows);
    }
  }
  for (let j=0;j<rows;j++) for(let i=0;i<cols;i++) {
    const a=j*(cols+1)+i, b=a+cols+1;
    idx.push(a,a+1,b,a+1,b+1,b);
  }
  if(cap) {
    for (const top of [false,true]) {
      const j=top?rows:0, y=top?y1:y0, [,,zc]=profileAt(profile,y);
      const c=pos.length/3;
      pos.push(0,y,zc); uv.push(.5,top?1:0);
      for(let i=0;i<cols;i++) {
        const a=j*(cols+1)+i;
        if(top) idx.push(c,a,a+1); else idx.push(c,a+1,a);
      }
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  // The UV seam has duplicate vertices: weld the shading at the back.
  if(cap && maxAngle-minAngle > 6.28) {
    const n=geo.attributes.normal;
    for(let j=0;j<=rows;j++) {
      const a=j*(cols+1),b=a+cols;
      const normal=v(n.getX(a)+n.getX(b),n.getY(a)+n.getY(b),n.getZ(a)+n.getZ(b)).normalize();
      n.setXYZ(a,normal.x,normal.y,normal.z); n.setXYZ(b,normal.x,normal.y,normal.z);
    }
  }
  return geo;
}
function shaped(parent, profile, mat, cols=64,rows=48) {
  return mesh(parent,rings(profile,cols,rows),mat);
}
function extrude(parent, shape, mat, depth, bevel, z=0) {
  const geo = new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelThickness:bevel,bevelSize:bevel,bevelSegments:5,curveSegments:32,steps:1});
  geo.computeVertexNormals();
  const m=mesh(parent,geo,mat);
  m.position.z=z;
  return m;
}
function shieldShape() {
  const s=new T.Shape();
  s.moveTo(0,.99);
  s.quadraticCurveTo(.055,1.01,.11,.92);
  s.lineTo(.36,.53);
  s.quadraticCurveTo(.69,.53,.98,.37);
  s.quadraticCurveTo(1.04,.34,1.02,.23);
  s.quadraticCurveTo(.99,-.22,.74,-.48);
  s.quadraticCurveTo(.44,-.78,0,-.91);
  s.quadraticCurveTo(-.44,-.78,-.74,-.48);
  s.quadraticCurveTo(-.99,-.22,-1.02,.23);
  s.quadraticCurveTo(-1.04,.34,-.98,.37);
  s.quadraticCurveTo(-.69,.53,-.36,.53);
  s.lineTo(-.11,.92);
  s.quadraticCurveTo(-.055,1.01,0,.99);
  return s;
}
function panelShape(sign) {
  const s=new T.Shape(), x=a=>a*sign;
  s.moveTo(0,.71); s.lineTo(x(.29),.41);
  s.quadraticCurveTo(x(.60),.43,x(.87),.27);
  s.quadraticCurveTo(x(.82),-.13,x(.62),-.38);
  s.quadraticCurveTo(x(.35),-.65,0,-.77);
  s.closePath();
  return s;
}
function starShape() {
  const s=new T.Shape();
  s.moveTo(0,.83); s.lineTo(.26,.40); s.lineTo(.78,.29);
  s.lineTo(.46,-.04); s.lineTo(.53,-.52); s.lineTo(0,-.30);
  s.lineTo(-.53,-.52); s.lineTo(-.46,-.04); s.lineTo(-.78,.29);
  s.lineTo(-.26,.40); s.closePath();
  return s;
}
function textureCanvas(w,h,draw,space=T.SRGBColorSpace) {
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  draw(canvas.getContext('2d'),w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=space; tex.anisotropy=8;
  return tex;
}
function fabric() {
  const tex=textureCanvas(128,128,(ctx,w,h)=>{
    ctx.fillStyle='#eeeeee';ctx.fillRect(0,0,w,h);
    for(let y=0;y<h;y+=4) for(let x=0;x<w;x+=4){
      ctx.fillStyle=(x+y)%8===0?'#fff':'#c9c9c9';
      ctx.fillRect(x,y,2,3);
    }
  },T.NoColorSpace);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.repeat.set(5,4);
  return tex;
}
function badge(ctx,x,y,s) {
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  ctx.beginPath();ctx.moveTo(0,-43);ctx.lineTo(14,-23);ctx.quadraticCurveTo(27,-23,41,-14);
  ctx.quadraticCurveTo(39,23,0,39);ctx.quadraticCurveTo(-39,23,-41,-14);
  ctx.quadraticCurveTo(-27,-23,-14,-23);ctx.closePath();
  ctx.fillStyle='#efb52d';ctx.fill();ctx.lineWidth=3;ctx.strokeStyle='#fff2a3';ctx.stroke();
  ctx.save();ctx.clip();
  ctx.fillStyle='#c82530';ctx.fillRect(-34,-18,34,55);
  ctx.fillStyle='#174aad';ctx.fillRect(0,-18,34,55);
  ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-35);ctx.lineTo(10,-12);ctx.lineTo(31,-7);ctx.lineTo(16,8);ctx.lineTo(20,28);ctx.lineTo(0,16);ctx.lineTo(-20,28);ctx.lineTo(-16,8);ctx.lineTo(-31,-7);ctx.lineTo(-10,-12);ctx.closePath();ctx.fill();ctx.restore();
  ctx.restore();
}
function jerseyPrint() {
  return textureCanvas(1024,1024,(ctx,w,h)=>{
    ctx.clearRect(0,0,w,h);
    badge(ctx,w/2,220,2.55);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillStyle='#fffdf6';
    ctx.shadowColor='#072d14';ctx.shadowBlur=7;ctx.shadowOffsetY=4;
    ctx.font='bold 181px Georgia';ctx.fillText('UNIÃO',w/2,530,950);
    ctx.font='bold 77px Arial';ctx.fillText('SOCIETY CLUBE',w/2,680,920);
    ctx.shadowBlur=0;ctx.shadowOffsetY=0;
    ctx.fillStyle='#e8b62f';ctx.fillRect(282,784,160,8);ctx.fillRect(582,784,160,8);
    ctx.beginPath();ctx.arc(512,788,26,0,2*PI);ctx.strokeStyle='#e8b62f';ctx.lineWidth=8;ctx.stroke();
  });
}
function printMat(texture) {
  return new T.MeshStandardMaterial({map:texture,transparent:true,alphaTest:.07,depthWrite:false,roughness:.87,polygonOffset:true,polygonOffsetFactor:-2});
}
// Skin is an actual SkinnedMesh with normalized, blended weights through joints.
function limb(parent,name,x,y,z,lenA,lenB,profile,mat) {
  const anchor=group(parent,name+'_anchor',x,y,z);
  const geometry=rings(profile,64,64);
  const pos=geometry.attributes.position, ids=[],weights=[];
  for(let i=0;i<pos.count;i++) {
    const yy=-pos.getY(i);
    const elbow=smooth(lenA-.15,lenA+.14,yy);
    const end=smooth(lenA+lenB-.10,lenA+lenB+.02,yy);
    ids.push(0,1,2,0);
    weights.push(1-elbow,elbow*(1-end),elbow*end,0);
  }
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
  const skinned=new T.SkinnedMesh(geometry,mat);
  skinned.name=name+'_skin';skinned.castShadow=true;skinned.receiveShadow=true;skinned.frustumCulled=false;
  const upper=new T.Bone();upper.name=name+'_upper';
  const lower=new T.Bone();lower.name=name+'_lower';lower.position.y=-lenA;
  const end=new T.Bone();end.name=name+'_end';end.position.y=-lenB;
  upper.add(lower);lower.add(end);skinned.add(upper);anchor.add(skinned);
  parent.updateWorldMatrix(true,true);
  skinned.bind(new T.Skeleton([upper,lower,end]));
  skinned.normalizeSkinWeights();
  return {anchor,upper,lower,end,mesh:skinned};
}
function faceSurface(head,white) {
  // One smooth cheek/forehead surface: not a flat billboard or separate cheek balls.
  const pos=[],idx=[],N=96,R=40;
  const cx=0,cy=-.075;
  const height=(r,a)=>{
    const x=Math.cos(a)*r*.595, y=Math.sin(a)*r*.585;
    const cheek=.085*Math.exp(-((Math.abs(x)-.36)**2/.022+(y+.13)**2/.043));
    const chin=.03*Math.exp(-(x*x/.08+(y+.40)**2/.025));
    return .255+.24*Math.pow(Math.max(0,1-r*r),.56)+cheek+chin;
  };
  pos.push(cx,cy,height(0,0));
  for(let j=1;j<=R;j++) for(let i=0;i<N;i++) {
    const r=j/R,a=i/N*2*PI;
    const sx=1+.09*Math.max(0,-Math.sin(a));
    pos.push(cx+Math.cos(a)*r*.595*sx,cy+Math.sin(a)*r*.585,height(r,a));
  }
  for(let i=0;i<N;i++)idx.push(0,1+i,1+(i+1)%N);
  for(let j=1;j<R;j++)for(let i=0;i<N;i++){
    const a=1+(j-1)*N+i,b=1+(j-1)*N+(i+1)%N,c=a+N,d=b+N;
    idx.push(a,c,b,b,c,d);
  }
  // Seal the side against the white star.
  const back=pos.length/3;pos.push(0,cy,.19);
  for(let i=0;i<N;i++){const a=1+(R-1)*N+i,b=1+(R-1)*N+(i+1)%N;idx.push(back,b,a);}
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();
  mesh(head,geo,white,'face_sculpt');
}
function smile(head,m) {
  // Curved mouth silhouette, teeth and tongue, all geometry (no face image).
  const mouth=new T.Shape();
  mouth.moveTo(-.405,-.18);
  mouth.bezierCurveTo(-.24,-.30,.24,-.30,.405,-.18);
  mouth.bezierCurveTo(.38,-.39,.23,-.55,0,-.55);
  mouth.bezierCurveTo(-.23,-.55,-.38,-.39,-.405,-.18);
  const patch=(shape,mat,offset)=>{
    const contour=shape.extractPoints(40).shape;
    const triangles=T.ShapeUtils.triangulateShape(contour,[]);
    const positions=[],indices=[],N=5;
    function depth(x,y){
      const dy=y+.075;
      const sx=1+.09*Math.max(0,-dy/.585);
      const rx=x/sx;
      const r2=(rx/.595)**2+(dy/.585)**2;
      const cheek=.085*Math.exp(-((Math.abs(rx)-.36)**2/.022+(dy+.13)**2/.043));
      const chin=.03*Math.exp(-(rx*rx/.08+(dy+.40)**2/.025));
      return .255+.24*Math.pow(Math.max(0,1-r2),.56)+cheek+chin+offset;
    }
    for(const tri of triangles){
      const [a,b,c]=tri.map(i=>contour[i]);const base=positions.length/3;
      for(let i=0;i<=N;i++)for(let j=0;j<=N-i;j++){
        const x=a.x+(b.x-a.x)*i/N+(c.x-a.x)*j/N;
        const y=a.y+(b.y-a.y)*i/N+(c.y-a.y)*j/N;
        positions.push(x,y,depth(x,y));
      }
      const ix=(i,j)=>base+i*(N+1)-i*(i-1)/2+j;
      const winding=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
      const add=(a,b,c)=>winding>0?indices.push(a,b,c):indices.push(a,c,b);
      for(let i=0;i<N;i++)for(let j=0;j<N-i;j++){
        add(ix(i,j),ix(i+1,j),ix(i,j+1));
        if(j<N-i-1)add(ix(i+1,j),ix(i+1,j+1),ix(i,j+1));
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
    geo.computeVertexNormals();return mesh(head,geo,mat);
  };
  patch(mouth,m.mouth,.012);
  const teeth=new T.Shape();
  teeth.moveTo(-.34,-.222);
  teeth.bezierCurveTo(-.19,-.293,.19,-.293,.34,-.222);
  teeth.bezierCurveTo(.29,-.335,.15,-.365,0,-.366);
  teeth.bezierCurveTo(-.15,-.365,-.29,-.335,-.34,-.222);
  patch(teeth,m.teeth,.024);
  const tongue=new T.Shape();
  tongue.moveTo(-.19,-.493);tongue.bezierCurveTo(-.16,-.409,-.06,-.406,0,-.457);
  tongue.bezierCurveTo(.06,-.406,.16,-.409,.19,-.493);
  tongue.bezierCurveTo(.12,-.545,-.12,-.545,-.19,-.493);
  patch(tongue,m.tongue,.025);
  for(const s of [-1,1]) {
    tube(head,[[s*.39,-.185,.518],[s*.423,-.166,.512],[s*.442,-.193,.495]],.015,m.dimple,false,20);
  }
}
function makeEye(head,side,m) {
  const eye=group(head,side<0?'eye_L':'eye_R',side*.245,.18,.42);
  eye.rotation.y=side*.13;
  ellipsoid(eye,m.eyeRim,0,0,0,.205,.279,.080);
  ellipsoid(eye,m.teeth,0,-.007,.026,.185,.254,.099);
  ellipsoid(eye,m.irisDark,-side*.012,-.012,.108,.135,.174,.045);
  ellipsoid(eye,m.iris,-side*.012,-.012,.134,.117,.155,.034);
  // Fine radial amber ridges give the iris depth instead of a single black dot.
  for(let i=0;i<36;i++){
    const a=i/36*2*PI;
    const p=mesh(eye,fineSphere,i%3===0?m.irisDark:m.irisLight);
    p.position.set(-side*.012+.093*Math.cos(a),-.012+.127*Math.sin(a),.151);
    p.scale.set(.007,.024,.004);p.rotation.z=-a+PI/2;
  }
  ellipsoid(eye,m.pupil,-side*.012,.005,.161,.080,.113,.029);
  ellipsoid(eye,m.teeth,-.045,.073,.187,.036,.040,.013);
  ellipsoid(eye,m.teeth,.043,-.062,.182,.014,.016,.008);
  const brow=group(head,side<0?'brow_L':'brow_R',side*.245,.49,.427);
  tube(brow,[[-.19,-.045,0],[-.13,.045,.03],[-.05,.079,.04],[.052,.075,.04],[.13,.029,.028],[.18,-.035,0]],.047,m.pupil,false,40);
  ellipsoid(brow,m.pupil,-.19,-.045,0,.046,.046,.046);
  ellipsoid(brow,m.pupil,.18,-.035,0,.046,.046,.046);
  return {eye,brow};
}
function glove(parent,side,m) {
  // A rounded palm, continuous overlapping fingers, cuff and stitched seams.
  const hand=group(parent,'glove_'+side,0,-.04,.015);
  shaped(hand,[[-.08,.139,.122,0],[-.025,.145,.13,0],[.045,.139,.12,0]],m.glove,56,20);
  shaped(hand,[[-.32,.102,.097,.045],[-.27,.17,.14,.022],[-.16,.179,.147,.015],[-.06,.13,.125,0]],m.glove);
  for(let i=0;i<4;i++){
    const x=(i-1.5)*.073;
    ellipsoid(hand,m.glove,x,-.265+(i===0||i===3?.018:0),.093,.051,.086,.073);
    if(i<3)tube(hand,[[x+.039,-.23,.156],[x+.039,-.272,.147],[x+.03,-.299,.12]],.0045,m.seam,false,12);
  }
  ellipsoid(hand,m.glove,-side*.145,-.151,.091,.076,.13,.077,-side*.55);
  tube(hand,[[-.126,-.044,.061],[0,-.057,.126],[.126,-.044,.061]],.006,m.seam,false,24);
  return hand;
}
function shoe(parent,side,m) {
  const boot=group(parent,'shoe_'+side,0,0,0);
  // Longitudinal sculpt with rounded toe, heel and instep.
  const profile=[[-.185,.143,.282,.105],[-.152,.191,.365,.139],[-.085,.202,.381,.145],[.015,.19,.353,.13],[.112,.14,.24,.025],[.18,.106,.14,-.015]];
  shaped(boot,profile,m.boot,72,52);
  shaped(boot,[[-.235,.15,.31,.145],[-.211,.205,.389,.145],[-.155,.208,.389,.145],[-.131,.19,.366,.145]],m.sole,72,24);
  shaped(boot,[[-.24,.15,.30,.145],[-.22,.198,.38,.145],[-.201,.201,.38,.145]],m.darkSole,64,16);
  ellipsoid(boot,m.darkSole,0,.12,-.025,.128,.045,.157);
  ellipsoid(boot,m.boot,0,.13,-.015,.104,.041,.122);
  // Raised laces and contrasting side panels.
  for(let i=0;i<5;i++){
    const z=.035+i*.063,y=.153-.012*i;
    tube(boot,[[-.09,y,z],[-.05,y+.025,z+.01],[0,y+.029,z+.015],[.05,y+.025,z+.01],[.09,y,z]],.014,m.teeth,false,24);
  }
  for(const s of [-1,1]) for(let i=0;i<2;i++){
    tube(boot,[[s*.18,-.073,-.02+i*.10],[s*.19,-.04,.03+i*.10],[s*.164,.014,.07+i*.10]],.019,m.teeth,false,20);
  }
  for(const x of [-.115,.115])for(const z of [-.09,.18,.40]){
    const stud=mesh(boot,new T.CylinderGeometry(.038,.029,.052,20),m.gold);
    stud.position.set(x,-.257,z);
  }
  return boot;
}
function materials() {
  const f=fabric();
  return {
    gold:material(0xffbd26,.27,.77),goldDark:material(0x975009,.34,.65),
    red:material(0xc91530,.31,.15),blue:material(0x123eb5,.32,.12),
    white:material(0xfff9ef,.42,0),teeth:material(0xfffdf7,.27,0),
    green:material(0x13732c,.8,0,{map:f,bumpMap:f,bumpScale:.013}),
    navy:material(0x123aab,.76,0,{map:f,bumpMap:f,bumpScale:.012}),
    trim:material(0xf6bc2f,.61,0,{map:f,bumpMap:f,bumpScale:.008}),
    skin:material(0xeeb072,.55,0),glove:material(0xfffcf5,.66,0),
    seam:material(0xc3c1bc,.78,0),sock:material(0xfafaf5,.82,0,{map:f,bumpMap:f,bumpScale:.015}),
    boot:material(0xf6ae16,.34,.10),sole:material(0xf8f3e8,.75,0),darkSole:material(0x25282b,.74,0),
    eyeRim:material(0x39302a,.53,0),pupil:material(0x110d0d,.25,0),
    iris:material(0x98501e,.33,0),irisDark:material(0x412214,.36,0),irisLight:material(0xc7812c,.4,0),
    mouth:material(0x200b12,.59,0),tongue:material(0xe73c4f,.42,0),dimple:material(0xd8b6a2,.7,0)
  };
}
export function createMascot(parent) {
  const m=materials();
  const root=group(parent,'mascot_root');
  const hips=group(root,'hips',0,1.52,0);
  const torso=group(hips,'torso',0,-.03,0);
  const torsoProfile=[[0,.43,.26,0],[.07,.50,.31,0],[.28,.50,.33,0],[.55,.55,.34,0],[.76,.63,.325,0],[.88,.59,.29,0],[.98,.34,.23,0],[1.02,.235,.19,0]];
  shaped(torso,torsoProfile,m.green,80,64);
  shaped(torso,[[.005,.44,.27,0],[.035,.506,.318,0],[.092,.51,.32,0]],m.trim,72,16);
  shaped(torso,[[.95,.33,.23,0],[.985,.26,.205,0],[1.035,.247,.202,0]],m.trim,64,20);
  // Golden side stripes follow the shirt curvature.
  for(const s of [-1,1]){
    const pts=[];
    for(let i=0;i<=12;i++){
      const y=.14+i*.052,[rx,rz]=profileAt(torsoProfile,y),a=s*(.96+.18*i/12);
      pts.push([Math.sin(a)*(rx+.008),y,Math.cos(a)*(rz+.008)]);
    }
    tube(torso,pts,.027,m.trim,false,36);
  }
  const decalProfile=torsoProfile.filter(p=>p[0]>.1&&p[0]<.95);
  decalProfile.unshift([.18,...profileAt(torsoProfile,.18)]);
  decalProfile.push([.90,...profileAt(torsoProfile,.90)]);
  const decal=mesh(torso,rings(decalProfile,48,40,{minAngle:-.87,maxAngle:.87,padding:.008,cap:false}),printMat(jerseyPrint()));
  decal.castShadow=false;decal.receiveShadow=false;decal.renderOrder=2;
  shaped(torso,[[1.00,.20,.17,0],[1.10,.23,.19,0],[1.21,.23,.19,0]],m.skin);
  const head=group(torso,'head',0,1.54,0);
  head.scale.setScalar(.93);
  extrude(head,shieldShape(),m.goldDark,.20,.045,-.22);
  extrude(head,shieldShape(),m.gold,.14,.045,-.02);
  const inner=extrude(head,shieldShape(),m.goldDark,.055,.024,.125);inner.scale.set(.91,.91,1);
  extrude(head,panelShape(-1),m.red,.045,.023,.165);
  extrude(head,panelShape(1),m.blue,.045,.023,.165);
  extrude(head,starShape(),m.white,.036,.025,.225);
  faceSurface(head,m.white);
  ellipsoid(head,m.white,0,-.055,.50,.123,.092,.065);
  smile(head,m);
  const eyes=[makeEye(head,-1,m),makeEye(head,1,m)];
  const arms=[],legs=[];
  for(const s of [-1,1]){
    const suffix=s<0?'L':'R';
    const arm=limb(torso,'arm_'+suffix,s*.55,.79,0,.43,.43,[[-.9,.102,.105,0],[-.82,.124,.122,0],[-.64,.149,.143,0],[-.48,.132,.13,0],[-.38,.135,.133,0],[-.21,.171,.161,0],[.02,.169,.16,0],[.09,.105,.10,0]],m.skin);
    shaped(arm.upper,[[-.36,.168,.166,0],[-.30,.202,.192,0],[-.13,.224,.207,0],[.04,.203,.190,0],[.12,.12,.13,0]],m.navy);
    shaped(arm.upper,[[-.364,.17,.169,0],[-.337,.19,.184,0],[-.288,.205,.197,0]],m.trim,64,18);
    glove(arm.end,s,m);
    arms.push(arm);
    const leg=limb(hips,'leg_'+suffix,s*.275,-.03,0,.64,.59,[[-1.25,.109,.118,0],[-1.09,.122,.129,0],[-.90,.15,.152,0],[-.73,.155,.154,0],[-.62,.157,.151,0],[-.46,.176,.174,0],[-.22,.22,.201,0],[.08,.222,.212,0]],m.skin);
    shaped(leg.upper,[[-.42,.20,.209,0],[-.38,.228,.226,0],[-.20,.255,.236,0],[.02,.252,.228,0],[.14,.212,.201,0]],m.navy);
    shaped(leg.upper,[[-.43,.198,.209,0],[-.40,.224,.23,0],[-.365,.23,.23,0]],m.trim,64,18);
    tube(leg.upper,[[s*.226,-.35,0],[s*.255,-.18,0],[s*.25,.025,0]],.024,m.trim,false,32);
    if(s===1){
      const num=textureCanvas(256,256,(ctx,w,h)=>{ctx.fillStyle='#fff';ctx.font='bold 180px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText('10',w/2,h/2);});
      const n=mesh(leg.upper,rings([[-.34,.233,.235,0],[-.25,.254,.241,0],[-.13,.254,.241,0]],32,20,{minAngle:-.63,maxAngle:.63,padding:.006,cap:false}),printMat(num));n.castShadow=false;n.renderOrder=2;
    }
    shaped(leg.lower,[[-.60,.112,.121,0],[-.45,.131,.134,0],[-.26,.155,.155,0],[-.11,.161,.159,0],[-.04,.157,.157,0]],m.sock);
    shaped(leg.lower,[[-.23,.158,.158,0],[-.19,.164,.165,0],[-.135,.165,.163,0]],m.navy,64,18);
    shaped(leg.lower,[[-.115,.163,.161,0],[-.095,.165,.163,0],[-.055,.162,.16,0]],m.navy,64,18);
    shoe(leg.end,s,m);
    legs.push(leg);
  }
  return {root,hips,torso,head,arms,legs,eyes,
    animated:[root,hips,torso,head,...arms.flatMap(a=>[a.upper,a.lower,a.end]),...legs.flatMap(a=>[a.upper,a.lower,a.end]),...eyes.flatMap(e=>[e.eye,e.brow])]};
}

// Build the 12 pentagons and 20 hexagons of a classic football as curved mesh panels.
export function createBall(parent,radius=.23) {
  const ball=group(parent,'football');
  const dark=material(0x161a20,.63,0),light=material(0xfffdf2,.46,0);
  ellipsoid(ball,dark,0,0,0,radius*.995,radius*.995,radius*.995);
  const ico=new T.IcosahedronGeometry(1,0),p=ico.attributes.position;
  const vertices=[],keys=new Map(),faces=[];
  for(let i=0;i<p.count;i+=3){
    const face=[];
    for(let j=0;j<3;j++){
      const q=v(p.getX(i+j),p.getY(i+j),p.getZ(i+j)).normalize();
      const key=q.toArray().map(n=>n.toFixed(5)).join(',');
      if(!keys.has(key)){keys.set(key,vertices.length);vertices.push(q);}
      face.push(keys.get(key));
    }
    faces.push(face);
  }
  ico.dispose();
  const neighbors=vertices.map(()=>new Set());
  for(const [a,b,c] of faces){neighbors[a].add(b).add(c);neighbors[b].add(a).add(c);neighbors[c].add(a).add(b);}
  const cut=(a,b)=>vertices[a].clone().lerp(vertices[b],1/3).normalize();
  const panels=[];
  for(const [a,b,c] of faces)panels.push({mat:light,points:[cut(a,b),cut(b,a),cut(b,c),cut(c,b),cut(c,a),cut(a,c)]});
  vertices.forEach((normal,a)=>{
    const axis=v(0,1,0).cross(normal);
    if(axis.lengthSq()<.01)axis.set(1,0,0);
    axis.normalize();
    const axis2=normal.clone().cross(axis);
    const list=[...neighbors[a]].map(b=>cut(a,b));
    list.sort((p,q)=>Math.atan2(p.dot(axis2),p.dot(axis))-Math.atan2(q.dot(axis2),q.dot(axis)));
    panels.push({mat:dark,points:list});
  });
  for(const {mat,points} of panels){
    const center=points.reduce((sum,p)=>sum.add(p),v(0,0,0)).normalize();
    const polygon=points.map(p=>p.clone().lerp(center,.022).normalize());
    if(polygon[0].clone().sub(center).cross(polygon[1].clone().sub(center)).dot(center)<0)polygon.reverse();
    const positions=[],indices=[],N=7;
    for(let e=0;e<polygon.length;e++){
      const a=polygon[e],b=polygon[(e+1)%polygon.length],base=positions.length/3;
      for(let i=0;i<=N;i++)for(let j=0;j<=N-i;j++){
        const q=center.clone().multiplyScalar(1-(i+j)/N).addScaledVector(a,i/N).addScaledVector(b,j/N).normalize().multiplyScalar(radius*1.007);
        positions.push(...q.toArray());
      }
      const index=(i,j)=>base+i*(N+1)-i*(i-1)/2+j;
      for(let i=0;i<N;i++)for(let j=0;j<N-i;j++){
        indices.push(index(i,j),index(i+1,j),index(i,j+1));
        if(j<N-i-1)indices.push(index(i+1,j),index(i+1,j+1),index(i,j+1));
      }
    }
    const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setIndex(indices);
    const normals=positions.map(n=>n/(radius*1.007));geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    mesh(ball,geo,mat);
  }
  return ball;
}
