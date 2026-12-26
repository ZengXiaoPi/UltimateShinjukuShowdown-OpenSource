(function(R) {
  'use strict';
  class Renderer {
    constructor(canvas) {
      this.canvas=canvas;
      this.fallback=canvas.getContext('2d');
      this.mode='canvas';
      this.ui=new R.UIRenderer(this);
      this.monitor=new R.PerformanceMonitor();
      this.output=document.createElement('canvas');
      this.output.id='gpuCanvas';
      this.output.hidden=true;
      this.output.setAttribute('aria-hidden','true');
      canvas.parentNode.insertBefore(this.output,canvas.nextSibling);
      this.output.addEventListener('webglcontextlost',e=>{
        e.preventDefault();
        this.fallBack('WebGL context lost');
        this.redraw();
      });
      this.output.addEventListener('webglcontextrestored',()=>{
        this.init(this.mode);
        this.redraw();
      });
      this.redraw=()=>{};
      this.onStatus=()=>{};
    }
    init(mode) {
      this.monitor.dispose();
      this.ui.dispose();
      this.mode=mode;
      this.error=null;
      if (this.device) this.device.dispose();
      this.device=this.scene=null;
      this.output.hidden=true;
      this.software=false;
      this.hardware=null;
      if (mode==='canvas') { this.onStatus(); return; }
      try {
        const gl=this.output.getContext('webgl2',{alpha:true,stencil:true,antialias:false,preserveDrawingBuffer:true});
        if (!gl || gl.isContextLost() || !gl.getContextAttributes().stencil) throw Error('WebGL 2 unavailable');
        const debug=gl.getExtension('WEBGL_debug_renderer_info');
        this.hardware=gl.getParameter(debug ? debug.UNMASKED_RENDERER_WEBGL : gl.RENDERER);
        this.software=/software|swiftshader|llvmpipe|softpipe|basic render|lavapipe|swrast/i.test(this.hardware);
        if (mode==='auto' && this.software) {
          throw Error('Software WebGL');
        }
        this.device=new R.Device(gl);
        this.scene=new R.SceneRenderer(this.device);
        this.resize();
        this.onStatus();
        for (const id of ['titleScreen','chapterSel']) this.ui.picture(document.getElementById(id),'bg/title.jpg');
      } catch(error) { this.fallBack(error.message); }
    }
    fallBack(reason) {
      this.monitor.dispose();
      this.ui.dispose();
      this.error=reason;
      this.output.hidden=true;
      if (this.device && !this.device.gl.isContextLost()) this.device.dispose();
      this.scene=this.device=null;
      this.onStatus();
      if (reason!=='Software WebGL') console.warn('Canvas 2D',reason);
    }
    resize() {
      if (!this.device) return;
      const c=this.canvas,o=this.output;
      o.style.width=c.style.width;
      o.style.height=c.style.height;
      if (o.width!==c.width || o.height!==c.height) {o.width=c.width; o.height=c.height;}
    }
    beginFrame() {
      if (this.device) {
        this.resize();
        if (this.timing) this.monitor.begin(this.device.gl);
        this.device.begin(this.output.width,this.output.height);
        this.scene.reset();
      }
      return this.scene || this.fallback;
    }
    submit(snapshot,paint) {
      try {
        paint(this.beginFrame(),snapshot);
        this.endFrame();
      } catch(e) {
        if (!this.device) throw e;
        this.fallBack(e.stack || String(e));
        paint(this.fallback,snapshot);
      }
    }
    endFrame() {
      if (!this.device) return;
      this.device.flush();
      this.monitor.end();
      this.output.hidden=false;
    }
    capture() {
      if (this.device) this.device.flush();
      return this.device ? this.output : this.canvas;
    }
    dispose() {
      this.init('canvas');
      this.output.remove();
    }
  }
  R.Renderer=Renderer;
})(GameRender);
