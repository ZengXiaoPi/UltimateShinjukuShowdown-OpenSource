(function(R) {
  'use strict';
  const paths=new WeakMap(), gradients=new WeakMap(), colors=new Map();
  // Keep the native object usable by both backends. Retain the source for atlas keys.
  R.path=function(d) {
    const path=new Path2D(d);
    if (typeof d==='string') paths.set(path,d);
    return path;
  };
  let svg;
  function bounds(d) {
    if (!svg) {
      const ns='http://www.w3.org/2000/svg';
      const root=document.createElementNS(ns,'svg');
      root.style.cssText='position:absolute;width:0;height:0;pointer-events:none;visibility:hidden';
      root.setAttribute('aria-hidden','true');
      svg=document.createElementNS(ns,'path');
      root.appendChild(svg);
      document.body.appendChild(root);
    }
    svg.setAttribute('d',d);
    const b=svg.getBBox();
    return [b.x,b.y,b.width,b.height];
  }
  function color(css,alpha) {
    if (!colors.has(css)) {
      // Canvas normalizes CSS colors to hex or rgba on assignment.
      let rgba;
      if (css[0]==='#') {
        const n=parseInt(css.slice(1),16);
        rgba=[n>>16,(n>>8)&255,n&255,1];
      } else rgba=css.match(/[\d.]+/g).map(Number);
      if (colors.size>=2048) colors.clear();
      colors.set(css,rgba);
    }
    const [r,g,b,a=1]=colors.get(css),k=alpha*a;
    return [r*k/255,g*k/255,b*k/255,k];
  }
  function gradient(c,kind,args) {
    const g=c[kind](...args), add=g.addColorStop.bind(g);
    const stops=[];
    g.addColorStop=(p,s)=>{ add(p,s); stops.push([p,s]); };
    gradients.set(g,{args,stops});
    return g;
  }
  const tau=Math.PI*2;
  class SceneRenderer {
    constructor(device) {
      this.device=device;
      this.canvas=device.gl.canvas;
      // A 1x1 native context supplies CSS parsing, font metrics and the affine stack.
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=1;
      this.state=canvas.getContext('2d');
      this.boxes=new Map();
      this.metrics=new Map();
      this.clips=[];
      this.saves=[];
      this.beginPath();
    }
    reset() {
      while (this.saves.length) this.restore();
      this.state.canvas.width=1;
      this.clips.length=0;
      this.beginPath();
    }
    save() {
      this.saves.push({depth:this.clips.length,parent:this.getTransform()});
      this.state.save();
    }
    restore() {
      const entry=this.saves.pop();
      if (!entry) return;
      while (this.clips.length>entry.depth) this.mask(this.clips.pop(),false);
      this.state.restore();
    }
    createLinearGradient(...a) { return gradient(this.state,'createLinearGradient',a); }
    createRadialGradient(...a) { return gradient(this.state,'createRadialGradient',a); }
    beginPath() { this.commands=[]; this.path=new Path2D(); this.box=[Infinity,Infinity,-Infinity,-Infinity]; }
    extend(x,y) {
      const b=this.box;
      b[0]=Math.min(b[0],x); b[1]=Math.min(b[1],y);
      b[2]=Math.max(b[2],x); b[3]=Math.max(b[3],y);
    }
    submit(rect,style,mode=[0,0,0,0],tex,uv,aux,m=this.getTransform(),motion,disk) {
      const alpha=this.globalAlpha;
      let tint=[alpha,alpha,alpha,alpha];
      if (typeof style==='string') tint=color(style,alpha);
      else if (style && gradients.has(style)) {
        const {args,stops}=gradients.get(style);
        const tile=this.device.resources.tile('g'+JSON.stringify(stops),256,2,c=>{
          const g=c.createLinearGradient(0,0,256,0);
          for (const stop of stops) g.addColorStop(...stop);
          c.fillStyle=g; c.fillRect(0,0,256,2);
        });
        tex=tile.texture; uv=tile.uv;
        const [x,y,u,v,r,s]=args;
        if (args.length===4) {
          const l=(u-x)**2+(v-y)**2||1;
          aux=[x,y,(u-x)/l,(v-y)/l]; mode=[3,0,0,disk?1:0];
        } else { aux=[v,r,u,1/(s-u||1)]; mode=[4,0,0,disk?1:0]; }
      }
      if (this.filter && this.filter.indexOf('grayscale')!==-1) {
        mode=mode.slice();
        mode[2]=this.filter.includes('218deg')?-1:this.filter.includes('sepia')?-2:-3;
      }
      this.device.quad(m,rect,tint,mode,tex,uv,aux,this.globalCompositeOperation,motion,
        this.skeleton && this.skeleton.bind(this,m));
    }
    fillRect(...rect) { this.submit(rect,this.fillStyle); }
    clearRect(x,y,w,h) {
      const d=this.device;
      if (!this.clips.length && x===0 && y===0 && w>=d.target.w && h>=d.target.h) d.clear();
      else d.quad(this.getTransform(),[x,y,w,h],undefined,undefined,null,undefined,undefined,'destination-out');
    }
    strokeRect(x,y,w,h) {
      const a=this.commands,b=this.box,p=this.path;
      this.beginPath(); this.rect(x,y,w,h); this.stroke();
      this.commands=a; this.box=b; this.path=p;
    }
    drawImage(src,...args) {
      if (!src || src.complete===false || src.naturalWidth===0) return;
      const t=src.handle ? src : this.device.resources.image(src);
      const w=src.naturalWidth||src.width||t.w,h=src.naturalHeight||src.height||t.h;
      t.used=this.device.frame;
      if (args.length===2) args.push(w,h);
      let uv=[0,0,1,1];
      if (args.length===8) {
        const [x,y,a,b]=args.splice(0,4);
        uv=[x/w,y/h,a/w,b/h];
      }
      if (t.fbo || t.flipped) { uv[1]=1-uv[1]; uv[3]*=-1; }
      this.submit(args,null,[1,0,0,0],t,uv);
    }
    stroke(p) { this.shape('stroke',p); }
    fill(p,rule) { this.shape('fill',p,rule); }
    clip(p,rule) {
      const item=this.shape('clip',p,rule);
      if (item) { this.mask(item,true); this.clips.push(item); }
    }
    mask(item,add) {
      const d=this.device,gl=d.gl,n=d.target.depth||0;
      d.stencil(n,add?gl.INCR:gl.DECR);
      d.quad(item.m,item.rect,undefined,[item.solid?0:1,0,1,0],item.texture,item.uv);
      d.stencil(n+(add?1:-1));
    }
    shape(kind,p,rule) {
      const explicit=p instanceof Path2D;
      if (typeof p==='string') rule=p;
      const path=explicit?p:this.path;
      const stroke=kind==='stroke',clip=kind==='clip',m=this.getTransform();
      const style=clip?'#ffffff':stroke?this.strokeStyle:this.fillStyle;
      const [first,second]=this.commands;
      if (!explicit && clip && first && first[0]==='rect' && this.commands.length===1) {
        return {m,rect:first.slice(1),solid:true};
      }
      if (!explicit && !stroke && !clip && first && this.commands.length===1 && gradients.has(style)) {
        const [op,x,y,r,start,end]=first;
        if (op==='arc' && Math.abs(end-start)>=tau-.0001) {
          this.submit([x-r,y-r,2*r,2*r],style,undefined,null,undefined,undefined,m,undefined,true);
          return;
        }
      }
      if (!explicit && !clip && typeof style==='string' && !this.getLineDash().length) {
        if (stroke && first && this.commands.length>2 && this.commands.every(a=>a[0]==='moveTo'||a[0]==='lineTo')) {
          let from;
          for (const cmd of this.commands) {
            if (from && cmd[0]==='lineTo') {
              const dx=cmd[1]-from[1],dy=cmd[2]-from[2];
              const mat=m.translate(from[1],from[2]).rotate(Math.atan2(dy,dx)*180/Math.PI);
              this.submit([0,-this.lineWidth/2,Math.hypot(dx,dy),this.lineWidth],style,undefined,null,undefined,undefined,mat);
            }
            from=cmd;
          }
          return;
        }
        if (first && this.commands.length===1) {
          const [op,x,y,r,s,a,b,e]=first;
          if (stroke && (op==='arc'||op==='ellipse')) {
            const circle=op==='arc',ry=circle?r:s,start=circle?s:b,end=circle?a:e;
            const reverse=circle?b:first[8],k=this.lineWidth/2;
            if (!circle && a) m.translateSelf(x,y).rotateSelf(a*180/Math.PI).translateSelf(-x,-y);
            const span=(end-start)*(reverse?-1:1);
            this.submit([x-r-k,y-ry-k,2*(r+k),2*(ry+k)],style,[10,k,0,0],null,undefined,
              [reverse?end:start,span>=tau-.0001?tau:(span%tau+tau)%tau,r+k,ry+k],m);
            return;
          }
          if ((op==='arc' && Math.abs(a-s)>=tau-.0001) || (op==='ellipse' && Math.abs(e-b)>=tau-.0001)) {
            const ry=op==='arc'?r:s, k=stroke?this.lineWidth/2:0;
            if (op==='ellipse' && a) m.translateSelf(x,y).rotateSelf(a*180/Math.PI).translateSelf(-x,-y);
            this.submit([x-r-k,y-ry-k,2*(r+k),2*(ry+k)],style,[2,Math.max(0,(r-k)/(r+k||1))*(stroke?1:0),0,0],null,undefined,undefined,m);
            return;
          }
        }
        if (stroke && this.commands.length===2 && first[0]==='moveTo' && second[0]==='lineTo') {
          const dx=second[1]-first[1],dy=second[2]-first[2];
          m.translateSelf(first[1],first[2]).rotateSelf(Math.atan2(dy,dx)*180/Math.PI);
          this.submit([0,-this.lineWidth/2,Math.hypot(dx,dy),this.lineWidth],style,undefined,null,undefined,undefined,m);
          return;
        }
      }
      let box,id;
      if (explicit) {
        id=paths.get(path);
        if (id) {
          box=this.boxes.get(id);
          if (!box) {
            if (this.boxes.size>4096) this.boxes.clear();
            box=bounds(id); this.boxes.set(id,box);
          }
        } else {
          // Programmatically constructed Path2D without a string outline.
          const inv=m.inverse(),t=this.device.target;
          const corners=[[0,0],[t.w,0],[0,t.h],[t.w,t.h]].map(([x,y])=>inv.transformPoint({x,y}));
          const xs=corners.map(v=>v.x),ys=corners.map(v=>v.y);
          box=[Math.min(...xs),Math.min(...ys),Math.max(...xs)-Math.min(...xs),Math.max(...ys)-Math.min(...ys)];
          id='dynamic'+(++this.device.pathId);
        }
      } else {
        const [x,y,r,b]=this.box;
        box=[x,y,r-x,b-y]; id=JSON.stringify(this.commands);
      }
      if (!box.every(Number.isFinite)) return;
      const scale=Math.max(.001,Math.hypot(m.a,m.b),Math.hypot(m.c,m.d));
      const q=Math.min(8,2**Math.ceil(Math.log2(scale)),1010/Math.max(1,box[2],box[3],stroke?this.lineWidth*2:0));
      const pad=2/q+(stroke?this.lineWidth:0);
      const x=box[0]-pad,y=box[1]-pad,w=Math.ceil((box[2]+2*pad)*q),h=Math.ceil((box[3]+2*pad)*q);
      const line=stroke?[this.lineWidth,this.lineJoin,this.lineCap,this.lineDashOffset,...this.getLineDash()]:[];
      const g=gradients.get(style);
      const key=JSON.stringify([kind,id,q,rule,line,g]);
      const tile=this.device.resources.tile(key,w,h,c=>{
        c.setTransform(q,0,0,q,-x*q,-y*q);
        c.fillStyle=c.strokeStyle=g?style:'#fff';
        if (stroke) {
          c.lineWidth=this.lineWidth; c.lineCap=this.lineCap; c.lineJoin=this.lineJoin;
          c.setLineDash(this.getLineDash()); c.lineDashOffset=this.lineDashOffset;
          c.stroke(path);
        } else c.fill(path,rule||'nonzero');
      });
      const rect=[x,y,w/q,h/q];
      if (clip) return {rect,m,texture:tile.texture,uv:tile.uv};
      this.submit(rect,g?null:style,[1,0,0,0],tile.texture,tile.uv,undefined,m);
    }
    measureText(text) {
      const key=[this.font,this.textAlign,this.textBaseline,text].join('|');
      if (!this.metrics.has(key)) {
        if (this.metrics.size>=2048) this.metrics.clear();
        this.metrics.set(key,this.state.measureText(text));
      }
      return this.metrics.get(key);
    }
    fillText(...args) { this.text(false,...args); }
    strokeText(...args) { this.text(true,...args); }
    text(stroke,text,x,y,maxWidth) {
      const m=this.measureText(text);
      if (!m.width) return;
      const pad=2+(stroke?this.lineWidth:0);
      const l=Math.ceil(m.actualBoundingBoxLeft+pad),a=Math.ceil(m.actualBoundingBoxAscent+pad);
      const w=Math.ceil(l+m.actualBoundingBoxRight+pad),h=Math.ceil(a+m.actualBoundingBoxDescent+pad);
      const q=Math.min(2,2048/w,2048/h);
      const style=stroke?this.strokeStyle:this.fillStyle,g=gradients.get(style);
      const key=JSON.stringify(['text',text,this.font,this.textAlign,this.textBaseline,stroke&&this.lineWidth,g]);
      const tile=this.device.resources.tile(key,Math.ceil(w*q),Math.ceil(h*q),c=>{
        c.scale(q,q); c.font=this.font; c.textAlign=this.textAlign; c.textBaseline=this.textBaseline;
        c.fillStyle=c.strokeStyle=g?style:'#fff'; c.lineWidth=this.lineWidth; c.lineJoin=this.lineJoin;
        if (stroke) c.strokeText(text,l,a); else c.fillText(text,l,a);
      });
      const k=maxWidth && maxWidth<m.width ? maxWidth/m.width:1;
      this.submit([x-l*k,y-a,w*k,h],g?null:style,[1,0,0,0],tile.texture,tile.uv);
    }
  }
  for (const name of 'globalAlpha globalCompositeOperation fillStyle strokeStyle lineWidth lineCap lineJoin miterLimit lineDashOffset shadowBlur shadowColor shadowOffsetX shadowOffsetY font textAlign textBaseline filter imageSmoothingEnabled direction'.split(' ')) {
    Object.defineProperty(SceneRenderer.prototype,name,{
      get(){return this.state[name];}, set(v){this.state[name]=v;}
    });
  }
  for (const name of 'translate rotate scale transform setTransform resetTransform getTransform setLineDash getLineDash'.split(' ')) {
    SceneRenderer.prototype[name]=function(...args){return this.state[name](...args);};
  }
  for (const name of 'arc arcTo ellipse rect roundRect moveTo lineTo closePath quadraticCurveTo bezierCurveTo'.split(' ')) {
    SceneRenderer.prototype[name]=function(...a){
      this.path[name](...a);
      this.commands.push([name,...a]);
      const [x,y,w,h]=a;
      if (name==='arc' || name==='ellipse') {
        const r=name==='arc'?w:Math.max(w,h);
        this.extend(x-r,y-r); this.extend(x+r,y+r);
      } else if (name==='rect'||name==='roundRect') {
        this.extend(x,y); this.extend(x+w,y+h);
      } else for (let i=0;i+1<a.length;i+=2) this.extend(a[i],a[i+1]);
    };
  }
  R.gradient=gradient;
  R.SceneRenderer=SceneRenderer;
})(GameRender);
