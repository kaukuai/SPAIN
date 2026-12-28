// Fine surface detail, painted by the GPU instead of extra geometry or textures: grass in several
// greens, paving stones, scattered bricks, roof tiles, shade where a wall meets the ground, moving
// waves, and cloud shadows drifting over everything. Every pattern fades out before it gets smaller
// than a few pixels, so nothing shimmers when the camera pulls back.
export const DETAIL = { uTime: { value: 0 }, uCloud: { value: .12 } };

const VARY = 'varying vec3 vDP; varying vec3 vDN;\n';
const VERTEX = `#include <project_vertex>
  { vec4 dp = vec4(transformed, 1.); vec3 dn = objectNormal;
  #ifdef USE_INSTANCING
    dp = instanceMatrix * dp; dn = mat3(instanceMatrix) * dn;
  #endif
  vDP = (modelMatrix * dp).xyz; vDN = mat3(modelMatrix) * dn; }`;
const COMMON = `${VARY}uniform float uTime; uniform float uCloud;
float dHash(vec2 p){ p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13); }
float dNoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(dHash(i), dHash(i + vec2(1, 0)), f.x), mix(dHash(i + vec2(0, 1)), dHash(i + vec2(1, 1)), f.x), f.y); }
float dSeen(vec2 p){ vec2 w = fwidth(p); return 1. - smoothstep(.12, .45, max(w.x, w.y)); }
float dClouds(vec2 p){ return 1. - uCloud * smoothstep(.52, .66, dNoise(p * .021 + vec2(uTime * .017, uTime * .008))); }
`;
// c: the painted colour (linear), n: world normal, p: world position
const START = 'vec3 c = diffuseColor.rgb, p = vDP, n = normalize(vDN);\n';
const BODY = {
  // buildings, streets, trees, vehicles
  toon: `
  float up = n.y, lum = dot(c, vec3(.3, .55, .15));
  if (up > .93) {
    float flatland = 1. - smoothstep(.3, .5, p.y);
    c *= .95 + .1 * dNoise(p.xz * .55);
    if (p.y < .5 && lum > .3 && c.g < c.r * 1.25) { // paving stones, laid in staggered rows
      vec2 q = vec2(p.x + p.z * .35, p.z - p.x * .35) / vec2(1.3, .8); q.x += .5 * mod(floor(q.y), 2.);
      vec2 e = abs(fract(q) - .5); float seen = dSeen(q) * flatland;
      c *= 1. - seen * (.09 * smoothstep(.45, .48, max(e.x, e.y)) + .06 * step(.74, dHash(floor(q))));
    }
  } else if (up < .3 && up > -.3) {
    vec2 q = vec2(dot(p.xz, vec2(-n.z, n.x)) / .78, p.y / .36); q.x += .5 * mod(floor(q.y), 2.);
    float cell = dHash(floor(q) + floor(n.xz * 3.)), seen = dSeen(q), red = smoothstep(1.35, 2.2, c.r / max(c.g, .02));
    vec2 e = abs(fract(q) - .5);
    c *= 1. - seen * (step(.8, cell) * mix(.05, .14, red) * step(max(e.x, e.y), .46) - step(cell, .07) * .06);
    c *= mix(vec3(.74, .7, .8), vec3(1.), smoothstep(-.1, 1.5, p.y)); // shade where a wall meets the ground
  } else if (up > .0) {
    if (c.r > c.g * 1.9 && c.r > .22) { // rows of roof tiles
      float r = p.y / .24, seen = 1. - smoothstep(.15, .5, fwidth(r));
      c *= 1. - seen * .16 * smoothstep(.62, .8, fract(r));
    } else c *= mix(.9, 1.06, smoothstep(.25, .75, dNoise(p.xz * 1.7 + p.y * 1.3)));
  }
  c *= dClouds(p.xz);`,
  // city lawns
  grass: `
  float a = dNoise(p.xz * .16), b = dNoise(p.xz * .62 + 9.);
  c = mix(c, c * vec3(.72, .87, .66), smoothstep(.48, .56, a) * .55);
  c = mix(c, c * vec3(1.16, 1.07, .8), smoothstep(.6, .66, b) * .6);
  vec2 q = p.xz / vec2(.62, .85); q.x += .5 * mod(floor(q.y), 2.); vec2 f = fract(q) - .5;
  float h = dHash(floor(q)), seen = dSeen(q) * step(.6, n.y); f.x += (h - .5) * .6;
  float blade = max(1. - smoothstep(.03, .07, abs(f.x - f.y * .28)), 1. - smoothstep(.03, .07, abs(f.x + .11 + f.y * .3)));
  c *= 1. - seen * .24 * step(.66, h) * blade * step(abs(f.y), .2);
  c *= dClouds(p.xz);`,
  // the cliff under each city: layers of earth, wet at the waterline
  cliff: `
  float s = p.y * 1.15 + dNoise(vec2(p.x + p.z, p.x - p.z) * .22) * 1.1;
  c *= 1. - .11 * step(.5, fract(s)) - .1 * step(.82, fract(s * .5));
  c *= mix(vec3(.62, .66, .74), vec3(1.), smoothstep(-2.7, -1.9, p.y));`,
  // the map of Spain: green north, dry gold plateau, olive south
  land: `
  if (n.y > .5 && c.r > c.b) {
    vec2 g = mat2(.8, .6, -.6, .8) * p.xz + (dNoise(p.xz * .13) - .5) * vec2(9., -7.);
    float big = dNoise(g * .028), mid = dNoise(g * .1 + 20.), north = smoothstep(-34., -84., p.z + (big - .5) * 50.), field = dNoise(g * .34 + 5.);
    vec3 dry = c * vec3(.93, .8, .62), green = vec3(.33, .52, .17), olive = vec3(.47, .5, .22);
    float isLand = smoothstep(.45, .6, c.r) * step(p.y, -1.9);
    vec3 d = mix(c, dry, smoothstep(.4, .62, big) * .8);
    d = mix(d, olive, smoothstep(.55, .66, mid) * .42);
    d = mix(d, green, north * (.6 + .25 * smoothstep(.42, .54, mid)));
    d *= .95 + .1 * smoothstep(.45, .55, field);
    c = mix(c, d, isLand);
  }
  c *= dClouds(p.xz);`,
  // open sea: slow swell, drawn wave lines, cloud shadows
  sea: `
  float swell = dNoise(p.xz * .03 + vec2(uTime * .02, 0.));
  c *= mix(vec3(.8, .88, .95), vec3(1.08, 1.05, 1.02), smoothstep(.35, .65, swell));
  for (int i = 0; i < 2; i++) {
    float k = i == 0 ? .3 : .075; vec2 q = p.xz * vec2(k, k * 2.6) + vec2(uTime * .1, uTime * (i == 0 ? .06 : -.04)) + float(i) * 13.;
    float w = dNoise(q), line = smoothstep(.6, .63, w) * (1. - smoothstep(.67, .7, w));
    c += dSeen(q * 1.6) * line * (i == 0 ? .1 : .07) * (.35 + c);
  }
  c *= dClouds(p.xz);`,
  // rivers, ponds, fountains
  water: `
  vec2 q = p.xz * 1.15 + vec2(sin(uTime * .5 + p.z * .8) * .16, uTime * .24);
  float w = dNoise(q), seen = dSeen(q);
  c *= mix(1., .9 + .2 * smoothstep(.3, .7, w), seen);
  c += seen * smoothstep(.62, .66, w) * (1. - smoothstep(.71, .75, w)) * .3;
  c *= dClouds(p.xz);`,
  // people: a soft bright edge, so the team stands out from the town behind it
  figure: `
  float rim = 1. - abs(dot(normalize(cameraPosition - p), n));
  c += (.12 + c * .5) * smoothstep(.58, .82, rim) * smoothstep(-.35, .5, n.y) * .55;`,
};

export function detail(material, kind) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, DETAIL);
    shader.vertexShader = VARY + shader.vertexShader.replace('#include <project_vertex>', VERTEX);
    shader.fragmentShader = COMMON + shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\n{ ${START}${BODY[kind]}\n diffuseColor.rgb = c; }`);
  };
  material.customProgramCacheKey = () => `detail-${kind}`;
  return material;
}
