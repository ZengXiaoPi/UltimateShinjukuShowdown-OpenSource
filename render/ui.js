(function(R) {
  'use strict';
  // Share a single auxiliary WebGL context across DOM canvases. A card or preview
  // can be larger than the game framebuffer and must not overwrite a paused game.
  class UIRenderer {
    constructor(owner) {
      this.owner=owner;
      this.surface=document.createElement('canvas');
      this.surface.addEventListener('webglcontextlost',e=>{e.preventDefault();this.device=null;});
      this.images=new WeakMap();
    }
    paint(canvas,draw) {
      const owner=this.owner,w=canvas.width,h=canvas.height;
      const dst=canvas.getContext('2d');
      if (!owner.device || !w || !h) return draw(dst);
      try {
        if (!this.device) {
          const gl=this.surface.getContext('webgl2',{stencil:true,antialias:false,alpha:true});
          if (!gl || gl.isContextLost()) return draw(dst);
          this.device=new R.Device(gl);
          this.scene=new R.SceneRenderer(this.device);
          const total=owner.device.resources.capacity;
          this.device.resources.budget=total*.45;
          owner.device.resources.budget=total*.55;
        }
        const d=this.device;
        if (this.surface.width!==w || this.surface.height!==h) {
          this.surface.width=w;
          this.surface.height=h;
        }
        d.begin(w,h);
        const t=this.scene.layer('ui',w,h,draw);
        this.scene.drawImage(t,0,0,w,h);
        d.flush();
        dst.save();
        dst.setTransform(1,0,0,1,0,0);
        dst.globalCompositeOperation='copy';
        dst.drawImage(this.surface,0,0);
        dst.restore();
      } catch(e) {
        console.warn('Canvas UI fallback',e);
        draw(dst);
      }
    }
    // Replace decorative images only after a successful decode. Layout,
    // accessible text and focus stay with the original DOM controls.
    picture(host,src) {
      if (!this.owner.device || !host || !src) return;
      let entry=this.images.get(host);
      if (!entry) {
        const surface=document.createElement('canvas');
        surface.className='gpu-picture';
        surface.setAttribute('aria-hidden','true');
        host.insertBefore(surface,host.firstChild);
        entry={surface};
        this.images.set(host,entry);
      }
      if (entry.src===src) return;
      entry.src=src;
      const img=new Image();
      const canvas=entry.surface;
      canvas.hidden=true;
      img.onload=()=>{
        if (entry.src!==src || !this.owner.device) return;
        const scale=Math.min(1,1920/img.naturalWidth,1080/img.naturalHeight);
        canvas.width=Math.round(img.naturalWidth*scale);
        canvas.height=Math.round(img.naturalHeight*scale);
        this.paint(canvas,c=>c.drawImage(img,0,0,canvas.width,canvas.height));
        canvas.hidden=false;
      };
      img.src=src;
    }
    dispose() {
      if (this.device) this.device.dispose();
      this.device=null;
      this.scene=null;
      this.images=new WeakMap();
      document.querySelectorAll('canvas.gpu-picture').forEach(c=>c.remove());
    }
  }
  R.UIRenderer=UIRenderer;
})(GameRender);
