/** Elapsed animation seconds. Leave at zero for reduced motion and stills. */
export const breezeTime = { value: 0 };

// Travel eastward across campus. The phase depends only on world position
// and time, so camera movement and tree rebatching never restart a gust.
export const breezeVertex = /* glsl */ `
  uniform float breezeTime;
  vec2 campusBreeze(vec2 p) {
    float wave = sin(dot(p, vec2(.31, .14)) - breezeTime * 1.37);
    float ripple = sin(dot(p, vec2(.94, -.38)) - breezeTime * 3.42);
    vec2 wind = vec2(.22 + .58 * wave + .19 * ripple, .24 * wave - .22 * ripple);
    return wind * smoothstep(0., .8, breezeTime);
  }
`;
