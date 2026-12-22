const vertexSource = `
attribute vec2 a_position;
attribute vec2 a_uv;
varying mediump vec2 v_uv;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_uv = a_uv;
}
`;

const fragmentSource = `
precision mediump float;
uniform sampler2D u_image;
varying mediump vec2 v_uv;
void main() {
  gl_FragColor = texture2D(u_image, v_uv);
}
`;

function compileShader(gl,type,source) {
  const shader = gl.createShader(type);
  if (!shader) return;
  gl.shaderSource(shader,source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader,gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
}

function setup(gl) {
  const vertex = compileShader(gl,gl.VERTEX_SHADER,vertexSource);
  const fragment = compileShader(gl,gl.FRAGMENT_SHADER,fragmentSource);
  const program = vertex && fragment && gl.createProgram();
  if (program) {
    gl.attachShader(program,vertex);
    gl.attachShader(program,fragment);
    gl.linkProgram(program);
  }
  if (vertex) gl.deleteShader(vertex);
  if (fragment) gl.deleteShader(fragment);
  if (!program || !gl.getProgramParameter(program,gl.LINK_STATUS)) {
    if (program) gl.deleteProgram(program);
    return;
  }

  const buffer = gl.createBuffer();
  const texture = gl.createTexture();
  const position = gl.getAttribLocation(program,'a_position');
  const uv = gl.getAttribLocation(program,'a_uv');
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position,2,gl.FLOAT,false,16,0);
  gl.enableVertexAttribArray(uv);
  gl.vertexAttribPointer(uv,2,gl.FLOAT,false,16,8);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.uniform1i(gl.getUniformLocation(program,'u_image'),0);
  gl.clearColor(0,0,0,0);
  return true;
}

export function createSharkMesh(canvas,edgeCount) {
  const gl = canvas.getContext('webgl',{antialias:true,alpha:true,premultipliedAlpha:true,depth:false,stencil:false});
  if (!gl || !setup(gl)) return;
  const vertices = new Float32Array(edgeCount*8);
  let dirty = true;
  let ready = true;

  canvas.addEventListener('webglcontextlost',event => {
    event.preventDefault();
    ready = false;
  });
  canvas.addEventListener('webglcontextrestored',() => {
    ready = !!setup(gl);
    dirty = true;
  });

  return (edges,span,source) => {
    if (!ready || gl.isContextLost()) return false;
    if (dirty) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
      gl.generateMipmap(gl.TEXTURE_2D);
      dirty = false;
    }
    for (let i=0;i<edges.length;i++) {
      const [top,bottom] = edges[i];
      const u = i/(edges.length-1), index = i*8;
      vertices[index] = 2*top.x/span-1;
      vertices[index+1] = 1-2*top.y/span;
      vertices[index+2] = u;
      vertices[index+3] = 0;
      vertices[index+4] = 2*bottom.x/span-1;
      vertices[index+5] = 1-2*bottom.y/span;
      vertices[index+6] = u;
      vertices[index+7] = 1;
    }
    gl.viewport(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.bufferData(gl.ARRAY_BUFFER,vertices,gl.DYNAMIC_DRAW);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,edges.length*2);
    return true;
  };
}
