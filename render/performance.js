(function(R){
  'use strict';
  class PerformanceMonitor {
    constructor() {
      this.level=0;
      this.reset();
      this.queries=[];
      this.gpuMs=null;
      this.cpuMs=0;
      this.samples=[];
    }
    reset() {
      this.start=this.last=this.count=this.bad=this.good=0;
      this.samples=[];
    }
    tick(now,target,adaptive) {
      if (!this.last || now-this.last>1000 || now<this.last) {
        this.reset();
        this.start=this.last=now;
        return false;
      }
      this.samples.push(now-this.last);
      this.last=now;
      this.count++;
      if (now-this.start<999) return false;
      this.fps=this.count*1000/(now-this.start);
      this.p95=this.samples.sort((a,b)=>a-b)[Math.ceil(this.count*.95)-1];
      this.samples=[];
      this.start=now;
      this.count=0;
      const before=this.level;
      this.bad=this.fps<target*.93 ? this.bad+1 : 0;
      this.good=this.fps>=target*.97 ? this.good+1 : 0;
      if (!adaptive) this.level=0;
      else if (this.bad>=2) { this.bad=0; this.level=Math.min(5,this.level+1); }
      else if (this.good>=10) { this.good=0; this.level=Math.max(0,this.level-1); }
      return this.level!==before;
    }
    begin(gl) {
      if (gl!==this.gl) {
        this.dispose();
        this.gl=gl;
        this.ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');
      }
      const ext=this.ext;
      if (!ext || this.current) return;
      const invalid=gl.getParameter(ext.GPU_DISJOINT_EXT);
      while (this.queries.length && (invalid || gl.getQueryParameter(this.queries[0],gl.QUERY_RESULT_AVAILABLE))) {
        const q=this.queries.shift();
        this.gpuMs=invalid?null:gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;
        gl.deleteQuery(q);
      }
      if (this.queries.length>=6) return;
      this.current=gl.createQuery();
      gl.beginQuery(ext.TIME_ELAPSED_EXT,this.current);
    }
    end() {
      if (!this.current) return;
      this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
      this.queries.push(this.current);
      this.current=null;
    }
    dispose() {
      if (this.gl && !this.gl.isContextLost()) {
        this.end();
        for (const q of this.queries) this.gl.deleteQuery(q);
      }
      this.current=this.gl=this.ext=this.gpuMs=null;
      this.queries=[];
    }
    stats(owner) {
      const d=owner.device;
      const caches=[d,owner.ui.device].filter(Boolean).map(device=>device.resources);
      const items=caches.reduce((out,cache)=>out.concat(Array.from(cache.items.values())),[]);
      return {backend:d?'WebGL 2':'Canvas 2D',fps:this.fps||0,p95:this.p95||0,
        gpuMs:this.gpuMs,cpuMs:this.cpuMs,calls:d?d.calls:null,uploads:d?d.uploads:null,
        textures:items.length,fbos:items.filter(i=>i.fbo).length,
        bytes:caches.reduce((sum,c)=>sum+c.bytes,0),level:this.level};
    }
    display(owner,now,mode) {
      if (mode==='off' || now-(this.displayTime||0)<400) return;
      this.displayTime=now;
      const o=this.stats(owner);
      const panel=document.getElementById('renderMetrics');
      panel.hidden=false;
      panel.textContent=o.backend+'  '+o.fps.toFixed(1)+' FPS · P95 '+o.p95.toFixed(1)+' ms';
      if (mode==='detail') {
        panel.textContent+='\nCPU '+o.cpuMs.toFixed(2)+' ms · GPU '+(o.gpuMs==null?'—':o.gpuMs.toFixed(2)+' ms')+
          '\n绘制 '+(o.calls==null?'—':o.calls)+' · 纹理 '+o.textures+' · FBO '+o.fbos+
          '\n缓存 '+(o.bytes/1048576).toFixed(1)+' MiB · 降档 '+o.level;
      }
    }
  }
  R.PerformanceMonitor=PerformanceMonitor;
})(GameRender);
