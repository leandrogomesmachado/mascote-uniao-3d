import * as T from 'three';
function mesh(parent,geo,mat,x=0,y=0,z=0,shadow=true){
  const m=new T.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=shadow;m.receiveShadow=true;parent.add(m);return m;
}
const std=(color,extra={})=>new T.MeshStandardMaterial({color,roughness:.8,...extra});
function canvasTexture(w,h,draw){
  const c=document.createElement('canvas');c.width=w;c.height=h;
  draw(c.getContext('2d'),w,h);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;return t;
}
function rng(seed=1467){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}
function turf(){
  const random=rng();
  const t=canvasTexture(1024,1024,(ctx,w,h)=>{
    ctx.fillStyle='#37692a';ctx.fillRect(0,0,w,h);
    const id=ctx.getImageData(0,0,w,h);
    for(let i=0;i<id.data.length;i+=4){
      const noise=random()*35-16;
      id.data[i]+=noise*.65;id.data[i+1]+=noise;id.data[i+2]+=noise*.6;
    }
    ctx.putImageData(id,0,0);
    for(let i=0;i<92000;i++){
      const x=random()*w,y=random()*h,l=1+random()*6;
      ctx.strokeStyle=['#5f893b','#244d1e','#719c45','#416e2c','#345b23','#89a74d'][Math.floor(random()*6)];
      ctx.lineWidth=.6+random()*.6;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+(random()-.5)*3,y-l);ctx.stroke();
    }
  });
  t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(11,17);
  return t;
}
function sky(scene){
  const geo=new T.SphereGeometry(90,48,32);
  const fragment=[
    'varying vec3 vDir;',
    'float hash(vec2 x){return fract(sin(dot(x,vec2(127.1,311.7)))*43758.5453);}',
    'float noise(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){return .55*noise(p)+.28*noise(p*2.1)+.12*noise(p*4.3)+.05*noise(p*8.5);}',
    'void main(){',
    'vec3 d=normalize(vDir);float y=max(d.y,0.);',
    'vec3 deep=vec3(.025,.09,.24);vec3 mid=vec3(.12,.28,.54);vec3 horizon=vec3(.78,.34,.15);',
    'vec3 col=mix(horizon,mid,smoothstep(0.,.29,y));col=mix(col,deep,smoothstep(.22,.9,y));',
    'vec3 sunDir=normalize(vec3(-.78,.075,-.60));float h=max(dot(d,sunDir),0.);',
    'col+=vec3(1.,.47,.13)*pow(h,17.)*.7;',
    'float c=fbm(d.xz*9./max(.22,d.y+.2)+vec2(7.,2.));float cloud=smoothstep(.53,.72,c)*smoothstep(.045,.15,y)*(1.-smoothstep(.45,.75,y));',
    'col=mix(col,mix(vec3(.23,.30,.51),vec3(1.,.49,.28),pow(h,4.)),cloud*.72);',
    'col=mix(col,vec3(.09,.13,.16),1.-smoothstep(-.16,.01,d.y));',
    'gl_FragColor=vec4(col,1.);',
    '#include <tonemapping_fragment>',
    '#include <colorspace_fragment>',
    '}'
  ].join('\n');
  const mat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,vertexShader:'varying vec3 vDir; void main(){vDir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:fragment});
  const s=new T.Mesh(geo,mat);s.renderOrder=-10;scene.add(s);
}
function lineSegments(parent,positions,color,opacity=.8){
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  const lines=new T.LineSegments(geo,new T.LineBasicMaterial({color,transparent:opacity<1,opacity,depthWrite:false}));parent.add(lines);return lines;
}
function bar(parent,a,b,r,mat,segments=12){
  const p=new T.Vector3(...a),q=new T.Vector3(...b),d=q.clone().sub(p);
  const m=mesh(parent,new T.CylinderGeometry(r,r,d.length(),segments),mat);
  m.position.copy(p.add(q).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return m;
}
function goal(parent,z,dir){
  const g=new T.Group();g.position.z=z;g.rotation.y=dir<0?Math.PI:0;parent.add(g);
  const mat=std(0xf1f5ef,{roughness:.34,metalness:.25}),w=3.1,h=2.15,depth=1.25;
  for(const x of [-w/2,w/2]){
    bar(g,[x,0,0],[x,h,0],.047,mat,20);
    bar(g,[x,h,0],[x,h,depth],.037,mat);
    bar(g,[x,0,0],[x,0,depth],.037,mat);
    bar(g,[x,0,depth],[x,h,depth],.034,mat);
  }
  bar(g,[-w/2,h,0],[w/2,h,0],.048,mat,20);
  bar(g,[-w/2,h,depth],[w/2,h,depth],.034,mat);
  bar(g,[-w/2,.04,depth],[w/2,.04,depth],.034,mat);
  const p=[],add=(a,b)=>p.push(...a,...b),nx=24,ny=17,nz=10;
  for(let i=0;i<=nx;i++){
    const x=-w/2+w*i/nx;
    add([x,0,depth],[x,h,depth]);add([x,h,0],[x,h,depth]);
  }
  for(let j=0;j<=ny;j++){
    const y=h*j/ny;add([-w/2,y,depth],[w/2,y,depth]);
    for(const x of [-w/2,w/2])add([x,y,0],[x,y,depth]);
  }
  for(let k=0;k<=nz;k++){
    const zz=depth*k/nz;add([-w/2,h,zz],[w/2,h,zz]);
    for(const x of [-w/2,w/2])add([x,0,zz],[x,h,zz]);
  }
  lineSegments(g,p,0xe2e8e4,.77);
  return g;
}
function brandTexture(){
  return canvasTexture(1024,256,(ctx,w,h)=>{
    const grad=ctx.createLinearGradient(0,0,w,h);grad.addColorStop(0,'#12346d');grad.addColorStop(1,'#071832');
    ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
    ctx.fillStyle='#e6b22d';ctx.fillRect(0,0,w,10);ctx.fillRect(0,h-10,w,10);
    ctx.save();ctx.translate(145,128);ctx.scale(1.35,1.35);
    ctx.beginPath();ctx.moveTo(0,-72);ctx.lineTo(22,-40);ctx.quadraticCurveTo(45,-38,65,-23);ctx.quadraticCurveTo(60,42,0,67);ctx.quadraticCurveTo(-60,42,-65,-23);ctx.quadraticCurveTo(-45,-38,-22,-40);ctx.closePath();
    ctx.fillStyle='#eeb62b';ctx.fill();ctx.save();ctx.clip();
    ctx.fillStyle='#c72533';ctx.fillRect(-54,-24,54,90);ctx.fillStyle='#1d49b9';ctx.fillRect(0,-24,54,90);
    ctx.fillStyle='#fff';ctx.beginPath();ctx.moveTo(0,-63);ctx.lineTo(15,-24);ctx.lineTo(48,-17);ctx.lineTo(23,9);ctx.lineTo(29,44);ctx.lineTo(0,28);ctx.lineTo(-29,44);ctx.lineTo(-23,9);ctx.lineTo(-48,-17);ctx.lineTo(-15,-24);ctx.closePath();ctx.fill();
    ctx.restore();ctx.restore();
    ctx.textBaseline='middle';ctx.fillStyle='#fff';ctx.font='bold 108px Georgia';ctx.fillText('UNIÃO',260,93);
    ctx.font='bold 46px Arial';ctx.fillText('SOCIETY CLUBE',260,181);
    ctx.fillStyle='#e6b22d';ctx.beginPath();ctx.moveTo(936,0);ctx.lineTo(974,0);ctx.lineTo(895,h);ctx.lineTo(857,h);ctx.closePath();ctx.fill();
  });
}
function fence(parent){
  const metal=std(0x717e84,{metalness:.5,roughness:.6}),board=std(0x15375b),post=new T.CylinderGeometry(.039,.052,3.8,10);
  const brand=std(0xffffff,{map:brandTexture()});
  const segments=[
    {a:[-11.5,-17.7],b:[-11.5,17.7],flip:false},
    {a:[11.5,-17.7],b:[11.5,17.7],flip:true},
    {a:[-11.5,17.7],b:[11.5,17.7],flip:true},
    {a:[-11.5,-17.7],b:[11.5,-17.7],flip:false}
  ];
  for(const {a,b,flip} of segments){
    const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);
    const g=new T.Group();g.position.set(a[0],0,a[1]);g.rotation.y=-Math.atan2(dz,dx);parent.add(g);
    const n=Math.ceil(len/2.8);
    for(let i=0;i<=n;i++)mesh(g,post,metal,len*i/n,1.9,0,false);
    bar(g,[0,3.77,0],[len,3.77,0],.025,metal,8);
    bar(g,[0,.68,0],[len,.68,0],.025,metal,8);
    mesh(g,new T.BoxGeometry(len,.6,.12),board,len/2,.3,0,false);
    const lines=[],bottom=.62,top=3.76,step=.26,hh=top-bottom;
    for(const s of [-1,1])for(let start=-hh;start<=len+hh;start+=step){
      let lo=0,hi=hh;
      if(s===1){lo=Math.max(lo,-start);hi=Math.min(hi,len-start);}
      else{lo=Math.max(lo,start-len);hi=Math.min(hi,start);}
      if(hi<=lo)continue;
      lines.push(start+s*lo,bottom+lo,.012,start+s*hi,bottom+hi,.012);
    }
    lineSegments(g,lines,0xa6b3bd,.34);
    const count=Math.max(2,Math.floor(len/7));
    for(let i=0;i<count;i++){
      const sign=mesh(g,new T.PlaneGeometry(4.5,1.125),brand,len*(i+.5)/count,1.05,flip?-.075:.075,false);
      if(flip)sign.rotation.y=Math.PI;
      sign.receiveShadow=false;
    }
  }
}
function floodlights(parent){
  const pole=std(0x596773,{roughness:.6,metalness:.45});
  const back=std(0x303e4b,{metalness:.3});
  const emissive=new T.MeshStandardMaterial({color:0xffffff,emissive:0xfff3d9,emissiveIntensity:5.5,roughness:.3});
  const glowTex=canvasTexture(128,128,(ctx,w,h)=>{
    const g=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,w/2);
    g.addColorStop(0,'rgba(255,251,226,0.50)');g.addColorStop(.15,'rgba(255,249,222,0.27)');g.addColorStop(.48,'rgba(255,244,200,0.08)');g.addColorStop(1,'rgba(255,244,200,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
  });
  const glow=new T.SpriteMaterial({map:glowTex,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  for(const [x,z] of [[-13,-12],[13,-12],[-13,12],[13,12]]){
    mesh(parent,new T.CylinderGeometry(.074,.13,8.1,16),pole,x,4.05,z);
    const frame=new T.Group();frame.position.set(x,8.05,z);frame.lookAt(0,2,0);parent.add(frame);
    mesh(frame,new T.BoxGeometry(1.30,.88,.14),back,0,0,0);
    for(let row=0;row<2;row++)for(let col=0;col<3;col++){
      mesh(frame,new T.BoxGeometry(.36,.35,.075),emissive,(col-1)*.41,(row-.5)*.4,.12,false);
    }
    const sprite=new T.Sprite(glow);sprite.position.set(0,0,.2);sprite.scale.set(3,3,1);frame.add(sprite);
    const light=new T.SpotLight(0xfff4db,125,44,Math.PI*.24,.75,1.2);
    light.position.set(x,8,z);light.target.position.set(x*.15,0,z*.15);
    parent.add(light,light.target);
  }
}
function bleachers(parent){
  const concrete=std(0x8a939a),blue=std(0x16458f),yellow=std(0xe0b02b),rail=std(0xadb6bd,{metalness:.35});
  const seatGeo=new T.BoxGeometry(.39,.09,.36),backGeo=new T.BoxGeometry(.39,.29,.075);
  for(const side of [-1,1]){
    const g=new T.Group();g.position.set(side*14,0,-4);parent.add(g);g.rotation.y=side*Math.PI/2;
    for(let row=0;row<4;row++){
      const y=.21+row*.37,z=row*.60;
      mesh(g,new T.BoxGeometry(12,.4+row*.37,.66),concrete,0,y/2,z,false);
      const mat=row%2===0?blue:yellow;
      const seats=new T.InstancedMesh(seatGeo,mat,24),backs=new T.InstancedMesh(backGeo,mat,24);
      for(let i=0;i<24;i++){
        const x=(i-11.5)*.46;
        seats.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.10,z));
        backs.setMatrixAt(i,new T.Matrix4().makeTranslation(x,y+.23,z+.15));
      }
      g.add(seats,backs);
    }
    for(const x of [-6,6]){
      bar(g,[x,0,-.3],[x,2.0,2],.035,rail);
      bar(g,[x,1,-.3],[x,2.9,2],.032,rail);
    }
  }
}
function trees(parent){
  const random=rng(9451);
  const positions=[];
  for(let i=0;i<37;i++){
    const side=i%2===0?-1:1;
    positions.push([side*(17+random()*7),-23+random()*46]);
  }
  for(let i=0;i<18;i++)positions.push([-22+random()*44,(i%2?-1:1)*(21+random()*5)]);
  const trunkMat=std(0x4d3931),leaves=std(0xffffff,{roughness:1});
  const trunk=new T.InstancedMesh(new T.CylinderGeometry(.085,.16,1,9),trunkMat,positions.length);
  const crown=new T.InstancedMesh(new T.IcosahedronGeometry(1,2),leaves,positions.length*5);
  const obj=new T.Object3D();const col=new T.Color();let n=0;
  positions.forEach(([x,z],i)=>{
    const h=2.1+random()*2.4;
    obj.position.set(x,h/2,z);obj.scale.set(1,h,1);obj.rotation.set(0,0,0);obj.updateMatrix();trunk.setMatrixAt(i,obj.matrix);
    for(let k=0;k<5;k++){
      const a=k*2.4+random(),r=k===0?0:.8+random()*.65,sz=.85+random()*.7;
      obj.position.set(x+Math.cos(a)*r,h+.3+random()*.8,z+Math.sin(a)*r);
      obj.scale.set(sz,sz*(1.05+random()*.5),sz);obj.rotation.y=random()*6;obj.updateMatrix();
      crown.setMatrixAt(n,obj.matrix);col.setHSL(.25+random()*.045,.31+random()*.19,.15+random()*.10);crown.setColorAt(n++,col);
    }
  });
  trunk.instanceMatrix.needsUpdate=true;crown.instanceMatrix.needsUpdate=true;crown.instanceColor.needsUpdate=true;
  parent.add(trunk,crown);
}
export function createField(scene){
  sky(scene);
  const field=new T.Group();field.name='arena_society';scene.add(field);
  const tex=turf();
  const grass=std(0x8fbc74,{map:tex,roughness:.97});
  const ground=mesh(field,new T.PlaneGeometry(50,60),grass,0,-.016,0,false);ground.rotation.x=-Math.PI/2;
  const dark=new T.MeshBasicMaterial({color:0x102f09,transparent:true,opacity:.105,depthWrite:false});
  for(let z=-14;z<=14;z+=8){
    const stripe=mesh(field,new T.PlaneGeometry(20,4),dark,0,-.009,z,false);stripe.rotation.x=-Math.PI/2;
  }
  const white=std(0xeceee2);
  function fieldLine(w,h,x,z){
    const m=mesh(field,new T.PlaneGeometry(w,h),white,x,-.002,z,false);m.rotation.x=-Math.PI/2;
  }
  fieldLine(.065,32,-10,0);fieldLine(.065,32,10,0);
  fieldLine(20,.065,0,-16);fieldLine(20,.065,0,16);
  fieldLine(20,.065,0,0);
  const circle=mesh(field,new T.RingGeometry(2.36,2.42,128),white,0,.001,0,false);circle.rotation.x=-Math.PI/2;
  for(const s of [-1,1]){
    fieldLine(7.4,.065,0,s*11.4);
    fieldLine(.065,4.6,-3.7,s*13.7);
    fieldLine(.065,4.6,3.7,s*13.7);
    fieldLine(4.6,.065,0,s*14.4);
    fieldLine(.065,1.6,-2.3,s*15.2);
    fieldLine(.065,1.6,2.3,s*15.2);
    const mark=mesh(field,new T.CircleGeometry(.065,32),white,0,.002,s*10.1,false);mark.rotation.x=-Math.PI/2;
  }
  goal(field,16,1);goal(field,-16,-1);
  fence(field);bleachers(field);trees(field);floodlights(field);
  return field;
}
