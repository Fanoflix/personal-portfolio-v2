import { Painter } from "../gl";

export const TILE = 1024;

const SHEET = `
vec2 wrap(vec2 i, float n) { return mod(i, n); }
float soft(vec2 p, float n) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(
    mix(hash(wrap(i, n) + n), hash(wrap(i + vec2(1, 0), n) + n), f.x),
    mix(hash(wrap(i + vec2(0, 1), n) + n), hash(wrap(i + vec2(1, 1), n) + n), f.x),
    f.y
  );
}
float fibre(vec2 p, float n, float wide, float seed) {
  vec2 cell = floor(p);
  float most = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 c = cell + vec2(x, y), k = wrap(c, n) + seed;
    float turn = hash(k + 3.1) * 6.283, bend = (hash(k + 9.7) - .5) * .9;
    vec2 q = p - c - vec2(hash(k), hash(k + 5.3));
    q = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * q;
    q.y += bend * q.x * q.x;
    float reach = .55 + .7 * hash(k + 1.9);
    most = max(most, smoothstep(wide, 0., abs(q.y)) * smoothstep(reach, reach * .4, abs(q.x)) * (.35 + .65 * hash(k + 7.7)));
  }
  return most;
}
float high(vec2 p) {
  vec2 u = p / ${TILE}.;
  return .36 * soft(u * 512., 512.) + .24 * soft(u * 256. + .37, 256.)
    + .14 * soft(u * 341. + .61, 341.) + .20 * soft(u * 128. + .5, 128.)
    + .14 * soft(u * 64., 64.) + .10 * fibre(u * 22., 22., .028, 11.)
    + .09 * fibre(u * 38., 38., .036, 47.);
}
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 slope = vec2(
    high(p + vec2(1, 0)) - high(p - vec2(1, 0)),
    high(p + vec2(0, 1)) - high(p - vec2(0, 1))
  );
  color = vec4(clamp(slope * 1.6 + .5, 0., 1.), clamp(high(p) * .72, 0., 1.), 1.);
}`;

let drawn: HTMLCanvasElement | null = null;

export const paperSheet = () => (drawn ??= drawSheet());

function drawSheet() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TILE;
  const painter = Painter.create(canvas, SHEET)!;
  painter.gl.viewport(0, 0, TILE, TILE);
  painter.draw({});
  const sheet = document.createElement("canvas");
  sheet.width = sheet.height = TILE;
  sheet.getContext("2d")!.drawImage(canvas, 0, 0);
  painter.destroy();
  return sheet;
}
