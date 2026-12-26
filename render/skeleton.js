(function(R) {
  'use strict';
  // The existing model programs express joints as nested save/transform/restore.
  // Slots follow painter order, including weapons, alternate arms and clothing.
  class Bone {
    constructor(parent,world) {
      this.parent=parent;
      this.local=parent.inverse().multiply(world);
    }
  }
  class AnimationPose {
    constructor(key,pose) {
      this.key=key;
      this.values=Object.freeze(Object.assign({},pose));
    }
  }
  class Skeleton {
    constructor(root,pose) {
      this.root=root;
      this.pose=pose;
    }
    bind(c,m) {
      const stack=c.saves;
      const parent=stack.length ? stack[stack.length-1].parent : this.root;
      const prev=this.bone;
      if (prev && prev.parent===parent && this.world.a===m.a && this.world.b===m.b &&
          this.world.c===m.c && this.world.d===m.d && this.world.e===m.e && this.world.f===m.f) return prev;
      this.world=m;
      this.bone=new Bone(parent,m);
      return this.bone;
    }
  }
  class SkeletonRenderer {
    static draw(c,key,rig,pose,draw) {
      if (!c.device || c.skeleton) return draw(c,key,rig,pose);
      const animation=new AnimationPose(key,pose||rig);
      c.skeleton=new Skeleton(c.getTransform(),animation);
      try { return draw(c,key,rig,Object.assign({},animation.values)); }
      finally { c.skeleton=null; }
    }
    // A cuff has a rigid seam and a displaced hem. Interpolate the two joint
    // transforms per vertex, keeping the waist fixed during leg lifts.
    static cuff(c,img,x,y,w,h,shear,drop) {
      const t=c.device.resources.image(img);
      const uv=[x/t.w,y/t.h,w/t.w,h/t.h];
      c.submit([x,y,w,h],null,[8,0,0,0],t,uv,[shear*(h-4),-drop,4/h,0]);
    }
    static opponent(c,id,box,s,key,pose,sx,sy,x,y,tint,draw) {
      const w=Math.ceil(box.w*s),h=Math.ceil(box.h*s);
      const t=c.layer(id,w,h,b=>{
        b.scale(s,s);
        b.translate(box.w/2,box.h*box.foot);
        b.scale(sx,sy);
        draw(b,key,null,pose);
      });
      c.submit([x-box.w/2,y-box.h*box.foot,box.w,box.h],null,[tint?6:1,0,0,0],t,[0,1,1,-1]);
    }
  }
  R.SkeletonRenderer=SkeletonRenderer;
  R.SceneRenderer.prototype.layer=function(key,w,h,draw) {
    const d=this.device;
    const depth=d.stack.length;
    if (!d.layers) d.layers=[];
    const child=d.layers[depth] || (d.layers[depth]=new R.SceneRenderer(d));
    return d.layer(key,w,h,()=>{child.reset();draw(child);});
  };
})(GameRender);
