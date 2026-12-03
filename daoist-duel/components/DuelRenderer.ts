import {
  HalfFloatType, LinearFilter, NoBlending, ShaderMaterial, Texture,
  Vector2, WebGLRenderTarget, WebGLRenderer
} from 'three';
import type { Camera, Scene } from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const vertex = /* glsl */ `
  varying vec2 st;
  void main() {
    st = uv;
    gl_Position = vec4(position.xy, 0., 1.);
  }`;

function screenMaterial(fragment: string) {
  return new ShaderMaterial({
    uniforms: {
      image: {value: null as Texture | null},
      glow: {value: null as Texture | null},
      stepUV: {value: new Vector2()}
    },
    depthTest: false, depthWrite: false, blending: NoBlending, toneMapped: false,
    vertexShader: vertex,
    fragmentShader: 'varying vec2 st; uniform sampler2D image, glow; uniform vec2 stepUV;\n' + fragment
  });
}

function hdrTarget(depthBuffer = false) {
  return new WebGLRenderTarget(1, 1, {
    type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter,
    generateMipmaps: false, depthBuffer, stencilBuffer: false
  });
}

export function createDuelRenderer(renderer: WebGLRenderer, scene: Scene, camera: Camera) {
  const direct = {
    render(_dt: number) { renderer.render(scene, camera); },
    resize(_width: number, _height: number) {},
    dispose() {}
  };
  const gl = renderer.getContext();
  if (!('getInternalformatParameter' in gl) || !renderer.extensions.has('EXT_color_buffer_float')) return direct;

  const frame = hdrTarget(true);
  // Some drivers expose a high global MSAA limit but no RGBA16F sample modes.
  const supported = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array;
  frame.samples = supported.includes(2) ? 2 : 0;
  const levels = Array.from({length: 4}, () => hdrTarget());
  const up = levels.slice(1).map(() => hdrTarget());

  // Extract before downsampling so a narrow arc can illuminate adjacent pixels
  // without lifting the midtones of the floor underneath it.
  const extract = screenMaterial(/* glsl */ `
    vec3 radiance(vec2 p) {
      vec3 c = texture2D(image, p).rgb;
      float peak = max(c.r, max(c.g, c.b));
      float bright = smoothstep(1.15, 1.85, peak);
      return c * bright * min(1., 10. / max(.001, peak));
    }
    void main() {
      vec2 d = stepUV * .69;
      vec3 c = radiance(st) * 2.;
      c += radiance(st + d) + radiance(st - d);
      c += radiance(st + vec2(d.x, -d.y)) + radiance(st + vec2(-d.x, d.y));
      gl_FragColor = vec4(c / 6., 1.);
    }`);
  const down = screenMaterial(/* glsl */ `
    void main() {
      vec2 d = stepUV * 1.23;
      vec3 c = 2. * texture2D(image, st).rgb;
      c += texture2D(image, st + d).rgb + texture2D(image, st - d).rgb;
      c += texture2D(image, st + vec2(-d.x,d.y)).rgb + texture2D(image, st + vec2(d.x,-d.y)).rgb;
      gl_FragColor = vec4(c / 6., 1.);
    }`);
  // The softer, more distant scatter is stretched slightly across the lens.
  const scatter = screenMaterial(/* glsl */ `
    void main() {
      vec2 dx = vec2(stepUV.x * 1.43, 0.);
      vec2 dy = vec2(0., stepUV.y * .93);
      vec3 soft = texture2D(glow, st + dx).rgb + texture2D(glow, st - dx).rgb;
      soft += texture2D(glow, st + dy).rgb + texture2D(glow, st - dy).rgb;
      gl_FragColor = vec4(texture2D(image, st).rgb * .36 + soft * .16, 1.);
    }`);
  const finish = screenMaterial(/* glsl */ `
    void main() {
      vec3 base = texture2D(image, st).rgb;
      vec3 halo = texture2D(glow, st).rgb;
      vec2 edges = st * 2. - 1.;
      float vignette = 1. - .055 * smoothstep(.24, 1.72, dot(edges, edges));
      vec3 lit = (base + .78 * halo) * vignette;
      // Leave midtones untouched and preserve a hint of saturated hue in hot cores.
      float peak = max(lit.r, max(lit.g, lit.b));
      if (peak > .95) lit *= (.95 + .34 * (1. - exp(-2.9 * (peak - .95)))) / peak;
      gl_FragColor = vec4(lit, 1.);
      #include <colorspace_fragment>
    }`);

  const quad = new FullScreenQuad(extract);
  let available = true;
  let initialized = false;
  function resize(width: number, height: number) {
    if (!available) return;
    // The scene keeps its device resolution. The glow never needs full-size buffers.
    const ratio = renderer.getPixelRatio();
    const w = Math.max(1, Math.floor(width * ratio));
    const h = Math.max(1, Math.floor(height * ratio));
    if (initialized && frame.width === w && frame.height === h) return;
    frame.setSize(w, h);
    let scale = Math.min(1 / 2.5, 900 / Math.max(w, h));
    for (let i = 0; i < levels.length; i++) {
      const bw = Math.max(1, Math.round(w * scale)), bh = Math.max(1, Math.round(h * scale));
      levels[i].setSize(bw, bh);
      up[i]?.setSize(bw, bh);
      scale *= .5;
    }
    const prev = renderer.getRenderTarget();
    renderer.setRenderTarget(frame);
    available = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    renderer.setRenderTarget(prev);
    initialized = true;
  }

  function draw(pass: ShaderMaterial, dest: WebGLRenderTarget | null) {
    quad.material = pass;
    renderer.setRenderTarget(dest);
    quad.render(renderer);
  }
  return {
    resize,
    render(dt: number) {
      if (!initialized) {
        const size = renderer.getSize(new Vector2());
        resize(size.x, size.y);
      }
      if (!available) { direct.render(dt); return; }
      const output = renderer.getRenderTarget();
      renderer.setRenderTarget(frame);
      renderer.render(scene, camera);
      extract.uniforms.image.value = frame.texture;
      extract.uniforms.stepUV.value.set(1 / levels[0].width, 1 / levels[0].height);
      draw(extract, levels[0]);

      for (let i = 1; i < levels.length; i++) {
        const source = levels[i - 1];
        down.uniforms.image.value = source.texture;
        down.uniforms.stepUV.value.set(1 / source.width, 1 / source.height);
        draw(down, levels[i]);
      }
      let soft = levels[levels.length - 1];
      for (let i = up.length - 1; i >= 0; i--) {
        scatter.uniforms.image.value = levels[i].texture;
        scatter.uniforms.glow.value = soft.texture;
        scatter.uniforms.stepUV.value.set(1 / soft.width, 1 / soft.height);
        draw(scatter, up[i]);
        soft = up[i];
      }
      finish.uniforms.image.value = frame.texture;
      finish.uniforms.glow.value = soft.texture;
      draw(finish, output);
    },
    dispose() {
      quad.dispose();
      for (const pass of [extract, down, scatter, finish]) pass.dispose();
      for (const target of [frame, ...levels, ...up]) target.dispose();
    }
  };
}

