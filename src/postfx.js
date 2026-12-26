import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/* ------------------------------------------------------------------
   Phase 2 post-processing chain:
   RenderPass -> UnrealBloom (nitro / lamps / sun glint) -> radial
   speed motion blur -> OutputPass (ACES filmic tone mapping).
------------------------------------------------------------------ */

const MotionBlurShader = {
  uniforms: {
    tDiffuse: { value: null },
    uStrength: { value: 0.0 },
    uCenter: { value: new THREE.Vector2(0.5, 0.52) },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uStrength;
    uniform vec2 uCenter;
    varying vec2 vUv;
    void main() {
      vec2 dir = vUv - uCenter;
      float d = length(dir);
      float amount = uStrength * smoothstep(0.05, 0.72, d);
      vec3 col = vec3(0.0);
      float wsum = 0.0;
      for (int i = 0; i < 9; i++) {
        float t = float(i) / 8.0;
        float k = 1.0 - t * amount;
        float w = 1.0 - t * 0.5;
        col += texture2D(tDiffuse, uCenter + dir * k).rgb * w;
        wsum += w;
      }
      gl_FragColor = vec4(col / wsum, 1.0);
    }
  `,
};

export function createPostFX(renderer, scene, camera, opts = {}) {
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(1, 1),
    opts.bloomStrength ?? 0.5,
    opts.bloomRadius ?? 0.55,
    opts.bloomThreshold ?? 0.82,
  );
  composer.addPass(bloom);

  const motion = new ShaderPass(MotionBlurShader);
  composer.addPass(motion);

  composer.addPass(new OutputPass());

  return {
    composer,
    bloom,
    motion,
    setSize(w, h, pr) {
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
    },
    render(dt) {
      composer.render(dt);
    },
  };
}
