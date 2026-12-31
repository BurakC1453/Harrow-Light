// The night itself: a shader that decides, for every pixel, how much of the chart the lamp shows.
'use strict';
const Light = (() => {
  const VS = 'attribute vec2 p;varying vec2 uv;void main(){uv=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}';
  const FS = `precision highp float;varying vec2 uv;uniform sampler2D chart;uniform vec2 W,L;uniform float aim,focus,power,flash,dawn,time,rain;uniform vec3 rock[8];uniform vec4 fog[5];
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return noise(p)*.5+noise(p*2.1+7.)*.3+noise(p*4.3+3.)*.2;}
void main(){
 vec2 w=uv*W,d=w-L;float r=length(d),a=atan(d.y,d.x)-aim;a=abs(mod(a+3.14159265,6.2831853)-3.14159265);
 float half_=.23-.155*focus,reach=640.+560.*focus;
 float I=smoothstep(half_,half_*.55,a)*smoothstep(reach,reach*.55,r)*power;
 // Phthalo green edge. t runs 0 to 1 across it, from the lit side to the dark, for the beam and for the pool round the tower.
 float beamT=length(max(vec2((a/half_-.48)/.80,(r/reach-.52)/.52),0.))+2.*(1.-smoothstep(0.,.3,power)),poolT=max(0.,(r-70.)/76.),rim=power;
 for(int i=0;i<8;i++){vec3 k=rock[i];if(k.z<1.)continue;float p=clamp(dot(k.xy-L,d)/(r*r+.01),0.,1.);if(p<1.){float s=smoothstep(k.z*.55,k.z*.95,length(L+d*p-k.xy));I*=s;rim*=s;}}
 float thr=0.,mist=0.;
 for(int i=0;i<5;i++){vec4 c=fog[i];if(c.z<1.)continue;vec2 ec=c.xy-L;float al=dot(ec,d)/max(r,.01),q2=c.z*c.z-(dot(ec,ec)-al*al);if(q2>0.){float h=sqrt(q2);thr+=max(0.,min(r,al+h)-max(0.,al-h))/c.z;}
  vec2 e=(w-c.xy)/c.z;float n=fbm(e*2.3+c.w+time*.05);mist=max(mist,smoothstep(1.15,.25,length(e)+(n-.5)*.9));}
 float thin=exp(-thr*(1.-.72*focus));I*=thin;rim*=thin;
 float glow=smoothstep(130.,70.,r);float lit=max(max(I,glow*(.25+.75*power)),flash*.8);
 float sea0=1.;vec2 wob=vec2(noise(w*.045+time*.5),noise(w*.045+9.-time*.45))-.5;
 vec3 day=texture2D(chart,uv).rgb;float land=smoothstep(.14,.26,day.r-day.b);
 day=mix(texture2D(chart,uv+wob*1.8/W*(1.-dawn)).rgb,day,land);
 float lum=dot(day,vec3(.3,.59,.11));
 vec3 night=mix(vec3(.024,.092,.110),vec3(.19,.40,.41),pow(clamp(1.-lum,0.,1.),.85))+land*vec3(.075,.08,.055);
 float swell=noise(w*vec2(.02,.05)+vec2(time*.22,time*.3));night*=.86+.28*swell*(1.-land);
 vec2 q=w*.06;for(int i=0;i<3;i++){q+=vec2(sin(q.y*1.3+time*.7+float(i)),cos(q.x*1.1-time*.6+float(i)*2.))*.75;}
 float glint=pow(1.-abs(sin(q.x)*cos(q.y*1.2)),9.)*(1.-land);
 vec3 lamp=mix(vec3(1.,.965,.84),vec3(.86,.93,1.),flash*step(I,flash*.8));
 vec3 c=mix(night,day*lamp*(.80+.22*lit)+glint*lit*.13,lit);
 // One long fade: a light tone melts into the green itself, then a darker one, then the night.
 float t=min(beamT,poolT);rim=beamT<poolT?rim:.25+.75*power;
 vec3 tone=mix(vec3(.46,.74,.60),vec3(.0,.36,.255),smoothstep(.05,.55,t));tone=mix(tone,vec3(.0,.165,.125),smoothstep(.45,.95,t));
 c=mix(c,tone*(.34+.80*lum)+vec3(.006,.026,.022),rim*smoothstep(0.,.5,t)*smoothstep(1.,.5,t)*.92);
 c+=vec3(1.,.93,.74)*exp(-r/30.)*.3*power+vec3(1.,.95,.8)*smoothstep(half_*1.9,0.,a)*exp(-r/190.)*.22*power;
 vec3 veil=mix(vec3(.17,.255,.27),vec3(.93,.93,.88),clamp(lit*1.25,0.,1.));c=mix(c,veil,mist*.72);
 float sun=smoothstep(0.,1.,dawn*2.2-(1.-uv.x)*1.1-(uv.y-.5)*.12);
 vec3 rose=mix(day,day*vec3(1.05,.86,.80)+vec3(.05,.0,.02),1.-smoothstep(.55,1.,dawn));
 c=mix(c,rose,sun);
 c*=1.-.35*(1.-sun)*smoothstep(.45,1.05,length((uv-.5)*vec2(1.1,1.)));
 c+=(hash(uv*913.+fract(time))-.5)*.022;
 gl_FragColor=vec4(c,1.);}`;
  return function (canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false }); if (!gl) return null;
    const mk = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
    let U, chart; const names = 'chart,W,L,aim,focus,power,flash,dawn,time,rain,rock,fog'.split(',');
    function init() {
      const p = gl.createProgram(); gl.attachShader(p, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(p, mk(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
      gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'p'); const at = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(at); gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
      U = {}; for (const n of names) U[n] = gl.getUniformLocation(p, n);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      if (chart) load(chart);
    }
    const load = cv => { chart = cv; gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, cv); };
    canvas.addEventListener('webglcontextlost', e => e.preventDefault()); canvas.addEventListener('webglcontextrestored', init); init();
    const rock = new Float32Array(24), fog = new Float32Array(20);
    return {
      load, max: gl.getParameter(gl.MAX_TEXTURE_SIZE),
      draw(g, o) {
        if (gl.isContextLost()) return; const m = g.map; gl.viewport(0, 0, canvas.width, canvas.height);
        m.rocks.slice(0, 8).forEach((k, i) => rock.set([k.x, k.y, k.r], i * 3)); fog.fill(0); g.fogs.slice(0, 5).forEach((f, i) => fog.set([f.x, f.y, f.r, f.seed], i * 4));
        gl.uniform2f(U.W, m.W, m.H); gl.uniform2f(U.L, m.light.x, m.light.y); gl.uniform3fv(U.rock, rock); gl.uniform4fv(U.fog, fog);
        gl.uniform1f(U.aim, g.aim); gl.uniform1f(U.focus, g.focus); gl.uniform1f(U.power, g.power); gl.uniform1f(U.flash, g.flash * o.flash); gl.uniform1f(U.dawn, o.dawn); gl.uniform1f(U.time, o.time % 600);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
    };
  };
})();
