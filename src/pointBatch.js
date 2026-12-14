// 所有粒子共用一个顶点缓冲区。每帧只提交一次绘制。
export function pointBatch(gl) {
  const program=gl.createProgram()
  function shader(type,source) {
    const part=gl.createShader(type)
    gl.shaderSource(part,source)
    gl.compileShader(part)
    if(!gl.getShaderParameter(part,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(part))
    gl.attachShader(program,part)
    gl.deleteShader(part)
  }
  shader(gl.VERTEX_SHADER,`
    attribute vec3 point;
    attribute vec2 light;
    uniform vec3 viewport;
    varying lowp vec4 tint;
    void main(){
      gl_Position=vec4((point.xy/viewport.xy-.5)*vec2(2.,-2.),0.,1.);
      gl_PointSize=point.z*viewport.z;
      vec3 color=light.x<.5 ? vec3(255.,239.,205.) : light.x<1.5 ? vec3(255.,162.,72.) :
        light.x<2.5 ? vec3(255.,82.,35.) : vec3(240.,62.,24.);
      tint=vec4(color/255.,1.)*light.y;
    }`)
  shader(gl.FRAGMENT_SHADER,`
    precision mediump float;
    varying lowp vec4 tint;
    void main(){
      float r=length(gl_PointCoord*2.-1.);
      float glow=.57*exp(-25.*r*r)+.43*max(0.,1.-r)*exp(-1.8*r);
      gl_FragColor=tint*glow;
    }`)
  gl.linkProgram(program)
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  const viewport=gl.getUniformLocation(program,'viewport')
  const buffer=gl.createBuffer()
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer)
  for(const [name,size,offset] of [['point',3,0],['light',2,12]]){
    const attr=gl.getAttribLocation(program,name)
    gl.enableVertexAttribArray(attr)
    gl.vertexAttribPointer(attr,size,gl.FLOAT,false,20,offset)
  }
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE,gl.ONE)
  return {
    resize(w,h,dpr){
      gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight)
      gl.uniform3f(viewport,w,h,dpr)
    },
    draw(vertices,count){
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.STREAM_DRAW)
      gl.drawArrays(gl.POINTS,0,count)
    },
    dispose(){
      gl.deleteBuffer(buffer)
      gl.deleteProgram(program)
    }
  }
}
