type Uniform = number | readonly number[];

interface TextureOptions {
  isTiled?: boolean;
  hasMips?: boolean;
}

const VERTEX = `#version 300 es
in vec2 corner;
void main() { gl_Position = vec4(corner, 0., 1.); }`;

const HEAD = `#version 300 es
precision highp float;
uniform vec2 size;
uniform float dpr;
uniform float time;
uniform float light;
out vec4 color;
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(
    mix(hash(i), hash(i + vec2(1, 0)), f.x),
    mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x),
    f.y
  );
}
float dither() {
  vec2 p = gl_FragCoord.xy;
  return (hash(p + fract(time) * 61.) + hash(p * 1.7 + 19.) - 1.) / 255.;
}
`;

function compile(gl: WebGL2RenderingContext, body: string) {
  const program = gl.createProgram();
  const sources = [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, HEAD + body],
  ] as const;
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(shader));
    }
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, "corner");
  gl.linkProgram(program);
  gl.useProgram(program);
  return program;
}

export class Painter {
  private places = new Map<string, WebGLUniformLocation | null>();
  private textures = new Map<string, { unit: number; map: WebGLTexture }>();
  private width = 0;
  private height = 0;
  private density = 1;

  private constructor(
    private canvas: HTMLCanvasElement,
    readonly gl: WebGL2RenderingContext,
    private program: WebGLProgram,
    private maxDensity: number,
    private backdrop: readonly number[],
  ) {}

  static create(
    canvas: HTMLCanvasElement,
    body: string,
    maxDensity = 2,
    backdrop: readonly number[] = [0, 0, 0, 0],
  ) {
    const gl = canvas.getContext("webgl2", { antialias: false });
    if (!gl) {
      return null;
    }
    const program = compile(gl, body);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 3, -1, -1, 3]),
      gl.STATIC_DRAW,
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    return new Painter(canvas, gl, program, maxDensity, backdrop);
  }

  resize() {
    this.density = Math.max(1, Math.min(devicePixelRatio, this.maxDensity));
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * this.density);
    this.canvas.height = Math.round(this.height * this.density);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    return [this.width, this.height] as const;
  }

  texture(
    name: string,
    source: TexImageSource,
    { isTiled = false, hasMips = false }: TextureOptions = {},
  ) {
    const { gl } = this;
    const slot = this.textures.get(name) ?? {
      unit: this.textures.size,
      map: gl.createTexture(),
    };
    this.textures.set(name, slot);
    const wrap = isTiled ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    const shrink = hasMips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR;
    gl.activeTexture(gl.TEXTURE0 + slot.unit);
    gl.bindTexture(gl.TEXTURE_2D, slot.map);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, shrink);
    if (hasMips) {
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    gl.uniform1i(this.place(name), slot.unit);
  }

  draw(uniforms: Record<string, Uniform>, depth = Infinity) {
    const shared = { size: [this.width, this.height], dpr: this.density };
    Object.entries({ ...shared, ...uniforms }).forEach(([name, value]) =>
      this.set(name, value),
    );
    this.fence(depth);
    this.gl.drawArrays(this.gl.TRIANGLES, 0, 3);
  }

  private fence(depth: number) {
    const { gl } = this;
    const { width, height } = this.canvas;
    const tall = Math.min(height, Math.ceil(depth * this.density));
    const [red, green, blue, alpha] = this.backdrop;
    gl.disable(gl.SCISSOR_TEST);
    gl.clearColor(red, green, blue, alpha);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, height - tall, width, tall);
  }

  destroy() {
    this.gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

  private place(name: string) {
    if (!this.places.has(name)) {
      this.places.set(name, this.gl.getUniformLocation(this.program, name));
    }
    return this.places.get(name)!;
  }

  private set(name: string, value: Uniform) {
    const { gl } = this;
    const place = this.place(name);
    if (typeof value === "number") {
      gl.uniform1f(place, value);
    } else if (value.length === 2) {
      gl.uniform2fv(place, value);
    } else if (value.length === 3) {
      gl.uniform3fv(place, value);
    } else {
      gl.uniform4fv(place, value);
    }
  }
}
