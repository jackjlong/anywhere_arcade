import {
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Sphere,
  Vector3,
} from "three";
import { breezeTime } from "./breeze.ts";

// OSM way 264683980, just north of the UMC. Rectify the small survey
// skew so the copings, shallow tile bed and walking boundary line up.
export const basin = { x: -71.16, z: 154.74, w: 16.14, d: 13.42 };
export const basinRing = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
].map(([a, b]) => [basin.x + (a * basin.w) / 2, basin.z + (b * basin.d) / 2]);

// Both short-lived droplets and the concentric ripples use the scene clock,
// so stills and reduced-motion visits keep a stationary fountain.
export function fountainWater(group: Group, y: number) {
  const surface = new Mesh(
    new PlaneGeometry(basin.w - 2.1, basin.d - 2.1),
    new ShaderMaterial({
      uniforms: { time: breezeTime },
      vertexShader: `
      varying vec3 p;
      void main(){
        p = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }`,
      fragmentShader: `
      uniform float time;
      varying vec3 p;
      void main(){
        vec2 tile = p.xy * 1.6;
        float joint = smoothstep(.435,.498,max(abs(fract(tile.x)-.5),abs(fract(tile.y)-.5)));
        float salt = fract(sin(dot(floor(tile),vec2(18.1,47.3)))*183.3);
        float d = length(abs(p.xy)-vec2(2.4,1.9));
        float waves = sin(19.*d-7.*time + .65*sin(p.y*12.+time)) / (1.+d);
        float glare = sin(8.*p.y+4.*p.x+waves*6.+2.*time);
        vec3 c = mix(vec3(.25,.13,.068),vec3(.42,.255,.12),salt) * (1.-.2*joint);
        float glint = pow(max(0.,glare),9.);
        c = mix(c,vec3(.45,.66,.74),.32+.17*waves+.18*glint);
        c += .6 * (1.-smoothstep(.09,.68,d)) * (.7+.3*glare);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.set(basin.x, y, basin.z);
  group.add(surface);

  const positions: number[] = [];
  const velocities: number[] = [];
  let seed = 517;
  const random = () => (seed = Math.imul(48271, seed) >>> 0) / 4294967296;
  for (const x of [-2.4, 2.4])
    for (const z of [-1.9, 1.9]) {
      for (let i = 0; i < 640; i++) {
        const angle = random() * Math.PI * 2,
          speed = random() ** 2 * 0.35;
        positions.push(x, random(), z);
        velocities.push(speed * Math.sin(angle), 6.05 + random() * 1.12, speed * Math.cos(angle));
      }
    }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geo.setAttribute("velocity", new Float32BufferAttribute(velocities, 3));
  geo.boundingSphere = new Sphere(new Vector3(0, 1.2, 0), 4.2);
  const jets = new Points(
    geo,
    new ShaderMaterial({
      uniforms: { time: breezeTime },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      uniform float time;
      attribute vec3 velocity;
      varying float alpha;
      void main(){
        float life = 2.*velocity.y/9.81;
        float t=mod(time+position.y*life,life);
        vec3 q=vec3(position.x,0.,position.z)+velocity*t;
        q.y-=4.905*t*t;
        vec4 eye=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp(58./max(.2,-eye.z),1.,10.);
        alpha=.36*(1.-smoothstep(42.,85.,-eye.z));
      }`,
      fragmentShader: `
      varying float alpha;
      void main(){
        gl_FragColor=vec4(.9,.97,1.,alpha*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));
      }`,
    }),
  );
  jets.position.copy(surface.position);
  group.add(jets);
}
