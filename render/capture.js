(function(R){
  'use strict';
  class CaptureRenderer {
    // Snapshot the current framebuffer, including any unflushed instances.
    static snapshot(c,key) {
      const d=c.device,gl=d.gl,{w,h}=d.target;
      d.flush();
      const t=d.resources.texture(key,w,h);
      gl.bindTexture(gl.TEXTURE_2D,t.handle);
      gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
      t.flipped=true;
      t.width=gl.canvas.width;
      t.height=gl.canvas.height;
      return t;
    }
  }
  R.CaptureRenderer=CaptureRenderer;
})(GameRender);
