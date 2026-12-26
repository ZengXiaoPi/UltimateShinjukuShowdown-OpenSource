// Classic scripts, including file://. Resources belong to one WebGL context.
window.GameRender = {};
(function (R) {
  'use strict';
  class ResourceManager {
    constructor(device) {
      this.device = device;
      this.gl = device.gl;
      this.budget = this.capacity = (navigator.maxTouchPoints ? 96 : 256) * 1048576;
      this.bytes = 0;
      this.items = new Map();
      this.programs = new Map();
    }
    program(vertex, fragment) {
      const gl = this.gl, key = vertex + fragment;
      if (this.programs.has(key)) return this.programs.get(key);
      const program = gl.createProgram();
      for (const [type, source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, '#version 300 es\n' + source);
        gl.compileShader(shader);
        gl.attachShader(program,shader);
        gl.deleteShader(shader);
        if (!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
      this.programs.set(key,program);
      return program;
    }
    free(t) {
      const gl = this.gl;
      gl.deleteTexture(t.handle);
      if (t.fbo) {
        gl.deleteFramebuffer(t.fbo);
        gl.deleteRenderbuffer(t.stencil);
      }
      this.bytes -= t.bytes;
      this.items.delete(t.key);
      t.dead = true;
    }
    texture(key,w,h,target=false) {
      const d = this.device, gl = this.gl;
      let t = this.items.get(key);
      if (t && t.w===w && t.h===h) {
        this.items.delete(key);
        this.items.set(key,t);
        t.used = d.frame;
        return t;
      }
      if (!w || !h || w>d.limit || h>d.limit) throw Error('Texture exceeds device limits');
      if (t) { d.flush(); this.free(t); }
      const bytes = w*h*(target ? 8 : 4);
      if (this.bytes + bytes > this.budget) {
        d.flush();
        for (const item of this.items.values()) {
          if (item.key==='blank' || item.used===d.frame || item===d.target || d.stack.includes(item)) continue;
          this.free(item);
          if (this.bytes + bytes <= this.budget) break;
        }
        if (this.bytes + bytes > this.budget) throw Error('Texture budget exceeded');
      }
      t = {key,w,h,bytes,handle:gl.createTexture(),used:d.frame};
      this.items.set(key,t);
      this.bytes+=bytes;
      gl.bindTexture(gl.TEXTURE_2D,t.handle);
      gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,w,h);
      for (const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D,k,gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
      if (target) {
        t.fbo=gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER,t.fbo);
        gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t.handle,0);
        t.stencil=gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER,t.stencil);
        gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH24_STENCIL8,w,h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.RENDERBUFFER,t.stencil);
        if (gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE) throw Error('Incomplete framebuffer');
        gl.bindFramebuffer(gl.FRAMEBUFFER,d.target.fbo);
      }
      return t;
    }
    upload(t,source,x=0,y=0) {
      const gl=this.gl;
      gl.bindTexture(gl.TEXTURE_2D,t.handle);
      gl.texSubImage2D(gl.TEXTURE_2D,0,x,y,gl.RGBA,gl.UNSIGNED_BYTE,source);
      this.device.uploads++;
    }
    image(src) {
      const d=this.device;
      const t=this.texture(src,src.naturalWidth||src.width,src.naturalHeight||src.height);
      const version=src.currentSrc || src.src || (src.renderVersion==null ? d.frame : src.renderVersion);
      if (t.version!==version) {
        if (t.version!==undefined && t===d.bound) d.flush();
        this.upload(t,src);
        t.version=version;
      }
      return t;
    }
    // Bounded shelf atlas. Retire a generation only after its pending instances draw.
    tile(key,w,h,paint) {
      const size=Math.min(2048,this.device.limit);
      const large=w*h>65536;
      const t=this.texture(large?'largeAtlas':'atlas',size,size);
      if (!t.tiles) { t.tiles=new Map(); t.x=t.y=t.row=0; }
      if (t.tiles.has(key)) return t.tiles.get(key);
      if (w>size || h>size) throw Error('Atlas tile too large');
      if (t.x+w>size) { t.x=0; t.y+=t.row; t.row=0; }
      if (t.y+h>size) {
        this.device.flush();
        t.tiles.clear();
        t.x=t.y=t.row=0;
      }
      const canvas=this.scratch || (this.scratch=document.createElement('canvas'));
      canvas.width=w; canvas.height=h;
      paint(canvas.getContext('2d'));
      this.upload(t,canvas,t.x,t.y);
      const tile={texture:t,uv:[t.x/size,t.y/size,w/size,h/size]};
      t.x+=w;
      t.row=Math.max(t.row,h);
      t.tiles.set(key,tile);
      return tile;
    }
    dispose() {
      for (const item of this.items.values()) this.free(item);
      for (const program of this.programs.values()) this.gl.deleteProgram(program);
      this.programs.clear();
    }
  }
  R.ResourceManager=ResourceManager;
})(GameRender);
