(function(R) {
  'use strict';
  class EffectRenderer {
    static reveal(c,w,cx,cy,r,draw) {
      const h=Math.round(w*9/16);
      const t=c.layer('reveal',w,h,b=>{
        b.scale(w/960,h/540);
        draw(b);
      });
      c.submit([0,0,960,540],null,[5,0,0,0],t,[0,1,1,-1],[cx,cy,r,0]);
    }
    static clash(c,scene) {
      const d=c.device, gl=d.gl;
      d.flush();
      gl.uniform1fv(gl.getUniformLocation(d.program,'crack[0]'),scene.edge.map(p=>p.x));
      c.drawImage(scene.layers[0],0,0,960,540);
      c.submit([0,0,960,540],null,[9,0,0,0],scene.layers[1],[0,1,1,-1]);
      d.flush();
    }
    static particle(c,p) {
      c.fillStyle=p.color;
      const k=p.size*.5;
      c.submit([p.startX-k,p.startY-k,p.size,p.size],c.fillStyle,undefined,null,undefined,
        undefined,c.getTransform(),[p.vx,p.startVy,p.t,.08]);
    }
    static bloom(c,t,scale,amount) {
      const w=Math.max(1,Math.round(t.w*scale)),h=Math.max(1,Math.round(t.h*scale));
      const a=c.layer('bloom',w,h,b=>{
        b.submit([0,0,w,h],null,[11,0,0,0],t,[0,1,1,-1],[1/w,0,0,0]);
      });
      c.save();
      c.globalCompositeOperation='lighter';
      c.globalAlpha*=amount;
      c.submit([0,0,960,540],null,[11,1,0,0],a,[0,1,1,-1],[0,1/h,0,0]);
      c.restore();
    }
  }
  R.EffectRenderer=EffectRenderer;
})(GameRender);
