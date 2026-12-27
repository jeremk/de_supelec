// The first-person pass uses its own camera. Bring the nearest visible
// ceiling strip into that frame, without rendering the world a second time.
import * as THREE from '/vendor/three.module.js';

const strip = new THREE.Vector4();
const axis = new THREE.Vector3();
const inverse = new THREE.Quaternion();
const delta = new THREE.Vector3();
const position = new THREE.Vector3();
let closest = null,
  nextSample = 0,
  strength = 0;

let exposure = 1,
  ambient = 1;

export function lightWeapon(dt, camera, scene, key, fill, rim, level) {
  const eye = camera.position;
  nextSample -= dt;
  if (nextSample <= 0) {
    nextSample = 0.1;
    // Test only nearby lights, nearest first. Keep the current light at
    // corridor midpoints to prevent oscillation between adjacent strips.
    const candidates = [];
    for (const p of level.viewLights) {
      const d = p.distanceToSquared(eye);
      if (p.y > eye.y && d < 240 * 240) candidates.push({ p, d: p === closest ? d * 0.86 : d });
    }
    candidates.sort((a, b) => a.d - b.d);
    closest = null;
    const start = [eye.x, -eye.z, eye.y];
    ambient = level.floorLight(...start);
    for (let i = 0; i < Math.min(candidates.length, 4); i++) {
      const { p } = candidates[i];
      if (level.world.traceLine(start, [p.x, -p.z, p.y - 3]).fraction !== 1) continue;
      if (strength < 0.01) position.copy(p);
      closest = p;
      break;
    }
  }
  const fade = 1 - Math.exp(-dt * 9);
  const target = closest ? 1 - THREE.MathUtils.smoothstep(eye.distanceTo(closest), 50, 222) : 0;
  strength += (target - strength) * fade;
  if (closest) position.lerp(closest, fade);
  inverse.copy(camera.quaternion).invert();
  delta.subVectors(position, eye).applyQuaternion(inverse);
  exposure += (ambient - exposure) * fade;
  strip.set(delta.x, delta.y, delta.z, strength * exposure);
  axis.set(1, 0, 0).applyQuaternion(inverse);
  delta.normalize().multiplyScalar(15 * strength);
  key.position.set(-7 + delta.x, 14 + delta.y, -12 + delta.z);
  key.intensity = (1.56 + 1.12 * strength) * exposure;
  fill.intensity = 0.92 * exposure;
  rim.intensity = 1.1 * exposure;
  scene.environmentIntensity = (0.55 + 0.34 * strength) * exposure;
  // Three negates these Euler angles for render-target environment maps.
  const { x, y, z, order } = camera.rotation;
  scene.environmentRotation.set(-x, -y, -z, order);
}

// Soft specular image of the strip. Find the closest point on its segment
// to the reflected ray, widening the lobe as the finish gets rougher.
export function stripReflection(shader) {
  shader.uniforms.strip = { value: strip };
  shader.uniforms.stripAxis = { value: axis };
  shader.fragmentShader =
    'uniform vec4 strip; uniform vec3 stripAxis;\n' +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 ray = reflect(-normalize(vViewPosition), normal);
      vec3 toLamp = strip.xyz + vViewPosition;
      vec3 offset = ray * length(toLamp) - toLamp;
      vec3 nearest = toLamp + stripAxis * clamp(dot(offset, stripAxis), -48., 48.);
      float lobe = smoothstep(1.0 - 0.42 * roughnessFactor * roughnessFactor, 1., dot(ray, normalize(nearest)));
      outgoingLight += vec3(1., 0.935, 0.825) * lobe * strip.w * (0.13 + metalness * 0.33) * (1. - roughnessFactor);
      #include <opaque_fragment>
    `,
    );
}
