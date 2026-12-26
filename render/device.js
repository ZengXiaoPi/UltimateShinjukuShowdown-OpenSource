(function(R) {
  'use strict';
  // Each instance carries parent and local affine transforms, in Canvas column order.
  const vertex=`
    precision highp float;
    layout(location=0) in vec4 parent;
    layout(location=1) in vec4 origins;
    layout(location=2) in vec4 local;
    layout(location=3) in vec4 rect;
    layout(location=4) in vec4 region;
    layout(location=5) in vec4 color;
    layout(location=6) in vec4 params;
    layout(location=7) in vec4 data;
    layout(location=8) in vec4 motion;
    uniform vec2 resolution;
    out vec2 uv, coord, point;
    flat out vec4 tint, mode, aux, bounds;
    void main() {
      coord=vec2(gl_VertexID & 1,gl_VertexID >> 1);
      point=rect.xy+coord*rect.zw;
      vec2 child=mat2(local.xy,local.zw)*point+origins.zw;
      if(params.x==8.) {
        float weight=max(0.,(coord.y-data.z)/(1.-data.z));
        child=mix(child,child+mat2(local.xy,local.zw)*data.xy,weight);
      }
      child+=motion.xy*motion.z+vec2(0.,motion.w*motion.z*(motion.z-1.)*.5);
      vec2 position=mat2(parent.xy,parent.zw)*child+origins.xy;
      gl_Position=vec4(position/resolution*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);
      uv=region.xy+coord*region.zw;
      tint=color; mode=params; aux=data; bounds=region;
    }`;
  const fragment=`
    precision highp float;
    uniform sampler2D tex;
    uniform float crack[25];
    in vec2 uv, coord, point;
    flat in vec4 tint, mode, aux, bounds;
    out vec4 pixel;
    void main() {
      pixel=tint;
      if(mode.x==1. || mode.x==8.) pixel*=texture(tex,uv);
      if(mode.x==2.) {
        float r=length(coord*2.-1.);
        float aa=max(fwidth(r),.0001);
        pixel*=1.-smoothstep(1.-aa,1.,r);
        if(mode.y>0.) pixel*=smoothstep(mode.y-aa,mode.y,r);
      }
      if(mode.x==3. || mode.x==4.) {
        float t=mode.x==3. ? dot(point-aux.xy,aux.zw) : (length(point-aux.xy)-aux.z)*aux.w;
        pixel*=texture(tex,bounds.xy+bounds.zw*vec2((clamp(t,0.,1.)*255.+.5)/256.,.5));
      }
      if(mode.x==5.) pixel*=texture(tex,uv)*(1.-smoothstep(aux.z*.62,aux.z,length(point-aux.xy)));
      if(mode.x==6.) {
        pixel*=texture(tex,uv);
        pixel.rgb=mix(pixel.rgb,vec3(1.,.204,.204)*pixel.a,.14);
        vec2 stepUV=2./vec2(textureSize(tex,0));
        float halo=0.;
        for(int i=-1;i<=1;i++) for(int j=-1;j<=1;j++) halo+=texture(tex,uv+vec2(i,j)*stepUV).a;
        pixel+=vec4(1.,.25,.25,1.)*(1.-pixel.a)*halo*.075*tint.a;
      }
      if(mode.x==7.) {
        vec2 p=point-aux.xy;
        float a=atan(p.y,p.x),r=length(p);
        float v=sin(a*33.-r*.084+aux.z*4.)+sin(a*57.-r*.11+aux.z*7.);
        float f=(.52+.22*v)*smoothstep(79.,100.,r)*(1.-smoothstep(100.,250.,r));
        pixel*=vec4(vec3(.32,.58,.94)*f,f);
      }
      if(mode.x==9.) {
        float i=clamp(point.y/22.5,0.,23.999);
        float x=mix(crack[int(i)],crack[int(i)+1],fract(i));
        if(point.x<x) discard;
        pixel*=texture(tex,uv);
      }
      if(mode.x==10.) {
        vec2 p=coord*2.-1.;
        float angle=mod(atan(p.y,p.x)-aux.x+6.2831853,6.2831853);
        if(angle>aux.y) discard;
        float dist=(length(p)-1.)*length(normalize(p)*aux.zw);
        pixel*=1.-smoothstep(mode.y-1.,mode.y,abs(dist+mode.y));
      }
      if(mode.x==11.) {
        vec4 v=texture(tex,uv)*.4;
        for(int i=1;i<=2;i++) {
          vec2 o=float(i)*aux.xy;
          v+=(texture(tex,uv+o)+texture(tex,uv-o))*(i==1?.22:.08);
        }
        pixel*=mode.y==0.?max(v-.62,0.):v;
      }
      if(mode.x==12.) {
        float x=point.x, t=aux.x;
        float a=9.*sin(x*.086-t*1.4)+17.*sin(x*.013+t*.9);
        vec2 side=vec2(-1.,1.);
        vec2 edge=side*(41.+14.*sin(x*.029+t*1.1+side)+5.*sin(x*.31+side))+a;
        if(point.y<edge.x || point.y>edge.y) discard;
        pixel*=vec4(mix(vec3(.99,.99,.96),vec3(.86,.90,.95),abs(point.y)/70.),1.);
      }
      if(mode.x==13.) {
        vec2 p=(point-aux.xy)/aux.z;
        float r=length(p),a=atan(p.y,p.x);
        float warp=exp(-abs(r-1.)*3.)*(.65+.25*sin(a*5.+aux.w));
        pixel*=vec4(.89,.32,.46,1.)*warp;
      }
      if(mode.x==14.) {
        float i=floor((point.y-aux.y)/aux.z);
        float x=point.x-sin(aux.x*.02+i)*18.;
        float y=aux.y+8.+i*aux.z+sin(x*.012+aux.x*.03+i)*3.;
        pixel*=1.-smoothstep(.3,1.2,abs(point.y-y));
      }
      if(mode.w>0.) pixel*=1.-smoothstep(.98,1.,length(coord*2.-1.));
      if(mode.z<0.) {
        float l=min(pixel.a,dot(pixel.rgb,vec3(.2126,.7152,.0722))*(mode.z==-3.?2.6:2.));
        pixel.rgb=l*(mode.z==-1.?vec3(.81,.76,1.):mode.z==-2.?vec3(1.,.85,.55):vec3(1.));
      }
      if(mode.z>0. && pixel.a<.5) discard;
    }`;
  const zero=[0,0,0,0],white=[1,1,1,1],identity={a:1,b:0,c:0,d:1,e:0,f:0};
  class Device {
    constructor(gl) {
      this.gl=gl;
      this.limit=gl.getParameter(gl.MAX_TEXTURE_SIZE);
      this.resources=new R.ResourceManager(this);
      this.program=this.resources.program(vertex,fragment);
      gl.useProgram(this.program);
      this.resolution=gl.getUniformLocation(this.program,'resolution');
      this.data=new Float32Array(36*2048);
      this.buffer=gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER,this.buffer);
      gl.bufferData(gl.ARRAY_BUFFER,this.data.byteLength,gl.DYNAMIC_DRAW);
      for (let i=0;i<9;i++) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i,4,gl.FLOAT,false,144,i*16);
        gl.vertexAttribDivisor(i,1);
      }
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
      gl.enable(gl.BLEND);
      this.stack=[];
      this.target={fbo:null};
      this.calls=this.count=this.frame=this.pathId=this.uploads=0;
      this.active=null;
      this.fallback=this.resources.texture("blank",1,1).handle;
    }
    bind(target) {
      this.flush();
      this.target=target;
      const gl=this.gl;
      gl.bindFramebuffer(gl.FRAMEBUFFER,target.fbo);
      gl.viewport(0,0,target.w,target.h);
      if (target.key==='world') gl.uniform2f(this.resolution,this.stack[0].w,this.stack[0].h);
      else gl.uniform2f(this.resolution,target.w,target.h);
      this.stencil(target.depth||0);
    }
    stencil(depth,op) {
      this.flush();
      const gl=this.gl;
      this.target.depth=depth;
      if (depth || op) {
        gl.enable(gl.STENCIL_TEST);
        gl.stencilFunc(gl.EQUAL,depth,255);
        gl.stencilOp(gl.KEEP,gl.KEEP,op||gl.KEEP);
      } else gl.disable(gl.STENCIL_TEST);
      gl.colorMask(!op,!op,!op,!op);
    }
    clear() {
      this.flush();
      this.stencil(0);
      this.gl.clear(this.gl.COLOR_BUFFER_BIT|this.gl.STENCIL_BUFFER_BIT);
    }
    begin(w,h) {
      this.frame++;
      this.uploads=this.calls=0;
      this.bind({w,h,fbo:null});
      this.clear();
    }
    layer(key,w,h,draw) {
      this.flush();
      const target=this.resources.texture(key,w,h,true);
      this.stack.push(this.target);
      this.bind(target);
      this.clear();
      try { draw(target); } finally { this.bind(this.stack.pop()); }
      return target;
    }
    quad(m,rect,color=white,mode=zero,texture=null,uv=zero,aux=zero,blend='source-over',motion=zero,bone=null) {
      const [x,y,w,h]=rect;
      if (!w || !h) return;
      const cx=m.a*(x+w*.5)+m.c*(y+h*.5)+m.e,cy=m.b*(x+w*.5)+m.d*(y+h*.5)+m.f;
      const dx=(Math.abs(m.a*w)+Math.abs(m.c*h))*.5,dy=(Math.abs(m.b*w)+Math.abs(m.d*h))*.5;
      if (this.target.key!=='world' && !motion[2] && (cx+dx<0 || cy+dy<0 || cx-dx>this.target.w || cy-dy>this.target.h)) return;
      if (this.count===2048 || blend!==this.blend || (texture && texture!==this.bound)) this.flush();
      if (texture) this.bound=texture;
      this.blend=blend;
      const a=this.data,i=this.count++*36;
      const p=bone ? bone.parent : m,l=bone ? bone.local : identity;
      a.set([p.a,p.b,p.c,p.d,p.e,p.f,l.e,l.f,l.a,l.b,l.c,l.d],i);
      a.set(rect,i+12); a.set(uv,i+16); a.set(color,i+20);
      a.set(mode,i+24); a.set(aux,i+28); a.set(motion,i+32);
    }
    flush() {
      if (!this.count) return;
      const gl=this.gl;
      switch(this.blend) {
        case 'lighter': gl.blendFunc(gl.ONE,gl.ONE); break;
        case 'screen': gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_COLOR); break;
        case 'destination-out': gl.blendFunc(gl.ZERO,gl.ONE_MINUS_SRC_ALPHA); break;
        case 'destination-in': gl.blendFunc(gl.ZERO,gl.SRC_ALPHA); break;
        case 'source-atop': gl.blendFunc(gl.DST_ALPHA,gl.ONE_MINUS_SRC_ALPHA); break;
        case 'destination-over': gl.blendFunc(gl.ONE_MINUS_DST_ALPHA,gl.ONE); break;
        case 'copy': gl.blendFunc(gl.ONE,gl.ZERO); break;
        default: gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
      }
      gl.bindTexture(gl.TEXTURE_2D,this.bound ? this.bound.handle : this.fallback);
      gl.bufferSubData(gl.ARRAY_BUFFER,0,this.data,0,this.count*36);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,this.count);
      this.count=0;
      this.bound=null;
      this.calls++;
    }
    dispose() {
      this.resources.dispose();
      this.gl.deleteBuffer(this.buffer);
    }
  }
  R.Device=Device;
})(GameRender);
