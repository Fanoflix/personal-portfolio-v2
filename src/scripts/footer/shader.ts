export const PANES_SHADER = `
uniform vec4 power;
uniform float heat;
uniform float still;
uniform float ends;
uniform vec4 pane0;
uniform vec4 pane1;
uniform vec4 pane2;
uniform vec4 pane3;
uniform vec4 view0;
uniform vec4 view1;
uniform vec4 view2;
uniform vec4 view3;
uniform sampler2D shot0;
uniform sampler2D shot1;
uniform sampler2D shot2;
uniform sampler2D shot3;
float ease(float t) {
  t = clamp(t, 0., 1.);
  return t * t * (3. - 2. * t);
}
bool within(vec2 p, vec4 pane) {
  return p.x >= pane.x && p.x < pane.z && p.y >= pane.y && p.y < pane.w;
}
vec3 pick(sampler2D map, vec2 p, vec4 pane, vec4 view) {
  vec2 map_size = vec2(textureSize(map, 0));
  float s = (pane.w - pane.y) / (view.z * map_size.y);
  float from = view.w > .5 ? pane.x : (pane.x + pane.z) * .5;
  vec2 uv = view.xy + (p - vec2(from, pane.y)) / (s * map_size);
  return texture(map, vec2(uv.x, 1. - uv.y)).rgb;
}
vec3 camp(vec2 p) {
  vec3 c = pick(shot3, p, pane3, view3);
  if (light > .5) return c;
  vec2 map_size = vec2(textureSize(shot3, 0));
  float s = (pane3.w - pane3.y) / (view3.z * map_size.y);
  vec2 fire = vec2(
    (pane3.x + pane3.z) * .5 + (.5015 - view3.x) * s * map_size.x,
    pane3.y + (.842 - view3.y) * s * map_size.y
  );
  float beat = still > .5 ? .5 : noise(vec2(time * 5.3, 1.)) * .6 + noise(vec2(time * 13., 7.)) * .4;
  vec2 pool = (p - fire) / (s * vec2(560., 260.));
  c *= 1. + exp(-dot(pool, pool) * 1.6) * (beat - .35) * (.75 + .8 * heat);
  vec2 flame = (p - fire + vec2(0., 26. * s)) / (s * vec2(46., 62.));
  c += vec3(1., .38, .1) * exp(-dot(flame, flame) * 1.7) * (.1 + .34 * beat * (.6 + heat));
  if (still > .5) return c;
  for (int i = 0; i < 26; i++) {
    float k = float(i), seed = hash(vec2(k, 3.7));
    float turn = time / (3.2 + seed * 3.4) + hash(vec2(k, 9.1)), age = fract(turn);
    if (hash(vec2(k, 5.)) > .45 + .55 * heat) continue;
    vec2 at = fire + vec2(
      (hash(vec2(k, floor(turn))) - .5) * 52. * s + sin(age * (5. + seed * 5.) + k) * (8. + 34. * age) * s,
      -(age * (170. + 260. * hash(vec2(k, 2.2))) + 20.) * s
    );
    float wide = 1.1 - .5 * age, d = length(p - at);
    float ember = smoothstep(wide + .7, wide - .7, d) + .12 * exp(-d / (wide * 3.));
    c += vec3(1., .5, .16) * ember * smoothstep(1., .45, age) * smoothstep(0., .06, age);
  }
  return c;
}
void main() {
  vec2 p = vec2(gl_FragCoord.x / dpr, size.y - gl_FragCoord.y / dpr);
  if (p.x < pane0.x) { color = vec4(0.); return; }
  bool day = light > .5;
  vec3 ground = (day ? vec3(253., 253., 252.) : vec3(3., 5., 13.)) / 255.;
  vec3 c = ground;
  float on = 0.;
  vec4 pane = pane0;
  if (within(p, pane0)) { c = pick(shot0, p, pane0, view0); on = power.x; }
  else if (within(p, pane1)) { c = pick(shot1, p, pane1, view1); on = power.y; pane = pane1; }
  else if (within(p, pane2)) { c = pick(shot2, p, pane2, view2); on = power.z; pane = pane2; }
  else if (within(p, pane3)) { c = camp(p); on = power.w; pane = pane3; }
  c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, .35 + .65 * on);
  c = day ? mix(c, ground, .42 * (1. - on)) : c * mix(.62, 1., on);
  float tall = pane.w - pane.y;
  c = mix(c, ground, ease((p.y - (pane.w - tall * .56)) / (tall * .46)));
  float from_left = abs(p.x - pane.x), from_right = abs(p.x - pane.z);
  float inner = pane.x * step(from_left, .5) + (size.x - pane.z) * step(from_right, .5);
  float rule = step(min(from_left, from_right), .5) * step(1., inner);
  rule *= 1. - ease((p.y - ends + 190.) / 170.);
  if (pane.y > 1.) rule = max(rule, step(p.y - pane.y, 1.));
  c = mix(c, day ? vec3(.86, .855, .845) : vec3(.12, .13, .165), rule);
  float deep = ends * (size.x < 861. ? .24 : .36);
  c = mix(ground, c, ease((p.y - deep * .06) / deep));
  color = vec4(max(vec3(0.), c + dither()), 1.);
}`;
