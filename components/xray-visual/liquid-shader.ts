export const vertexShader = `
attribute vec2 aPosition;
void main() { gl_Position = vec4(aPosition, 0.0, 1.0); }
`

// The smooth union carries its analytic gradient along with the surface height.
// The gradient gives the glass a continuous normal across the necks as the drops merge.
export const fragmentShader = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform vec2 uSize;
uniform float uTime;
uniform float uAngle;
uniform vec4 uShape;
uniform float uScan;

const vec3 ivory = vec3(0.976, 0.954, 0.916);
const vec3 orange = vec3(1.0, 0.349, 0.149);

vec3 studio(vec3 ray) {
  float ribbon = smoothstep(0.23, 0.26, abs(ray.y + ray.x * 0.38));
  float ceiling = smoothstep(0.15, 0.37, ray.y);
  float strip = 1.0 - smoothstep(0.019, 0.057, abs(ray.x + 0.64 * ray.y + 0.28));
  float box = pow(max(0.0, dot(ray, normalize(vec3(-0.5, 0.9, 0.7)))), 20.0);
  vec3 chrome = mix(vec3(0.095, 0.054, 0.045), vec3(0.93, 0.85, 0.74), ribbon);
  return mix(chrome, vec3(1.0, 0.98, 0.94), ceiling * 0.85 + strip * 0.07) + box * 0.65;
}

vec3 table(vec2 p) {
  float light = exp(-dot(p - vec2(-0.33, 0.4), p - vec2(-0.33, 0.4)) * 0.6);
  vec3 paper = mix(vec3(0.876, 0.818, 0.731), ivory, 0.62 + light * 0.38);
  // The lit seam bends through the glass and makes the refraction legible.
  float seam = exp(-abs(p.y + 0.36 * p.x - 0.28) * 58.0);
  return paper + vec3(0.09, 0.071, 0.04) * seam;
}

void main() {
  vec2 p = (2.0 * gl_FragCoord.xy - uSize) / min(uSize.x, uSize.y);
  float t = uTime;
  float spin = uAngle;
  float ordered = 1.0 - smoothstep(0.78, 1.08, uShape.x);
  float separated = smoothstep(1.30, 1.47, uShape.x);
  float calm = 1.0 - 0.74 * smoothstep(0.17, 0.25, uShape.z);
  vec3 surface = vec3(-8.0, 0.0, 0.0);
  for (int i = 0; i < 8; i++) {
    float f = float(i);
    float phase = f * 2.399963 + spin;
    float orbit = 0.16 + f * 0.083;
    vec2 center = vec2(cos(phase), sin(phase) * 0.8) * orbit * uShape.x;
    vec2 group = f < 4.0 ? vec2(-0.55, 0.09) : vec2(0.51, -0.07);
    center = mix(center, center * 0.43 + group, separated);
    center += 0.077 * calm * vec2(sin(t * 0.85 + f * 1.13), cos(t * 0.65 + f * 2.1));
    vec2 align = vec2((f - 3.5) * 0.177, sin(f * 0.9 + spin) * 0.18);
    center = mix(center, align, ordered * (1.0 - smoothstep(0.12, 0.23, uShape.z)) * 0.77);
    float r = (0.33 + 0.075 * sin(f * 2.23 + t * 0.93) * calm - f * 0.014)
      * smoothstep(f - 0.25, f + 0.65, uShape.y);
    vec2 delta = p - center;
    float height2 = r * r - dot(delta, delta) - (1.0 - smoothstep(f - 0.25, f + 0.65, uShape.y)) * 0.65;
    float k = uShape.z;
    float blend = clamp(0.5 + 0.5 * (height2 - surface.x) / k, 0.0, 1.0);
    surface = mix(surface, vec3(height2, -2.0 * delta), blend);
    surface.x += k * blend * (1.0 - blend);
  }

  vec3 background = table(p);
  float glow = exp(min(0.0, surface.x) * 49.0);
  background *= 1.0 - 0.15 * glow * vec3(0.26, 0.74, 0.95);
  vec3 color = background;
  if (surface.x > -0.008) {
    float depth = sqrt(max(0.0001, surface.x));
    vec3 normal = normalize(vec3(-surface.yz, 2.0 * depth));
    vec3 view = vec3(0.0, 0.0, 1.0);
    vec3 bend = refract(-view, normal, 0.69);
    vec3 reflected = studio(reflect(-view, normal));
    float fresnel = 0.085 + 0.9 * pow(1.0 - normal.z, 3.6);
    float thickness = depth / max(0.35, -bend.z);
    vec3 amber = mix(vec3(1.0, 0.74, 0.32), orange, smoothstep(-0.65, 0.6, p.y + 0.42 * p.x));
    vec3 tint = pow(amber, vec3(1.16 + thickness * 2.4));
    vec2 through = p + bend.xy * (0.54 + 2.4 * thickness);
    vec3 transmission = table(through) * tint;
    float caustic = pow(max(0.0, sin(10.0 * (p.y + bend.y * 0.77) + cos(p.x * 9.0))), 10.0);
    transmission += vec3(1.0, 0.69, 0.21) * caustic * (0.07 + normal.z * 0.16);
    vec3 glass = mix(transmission, reflected, fresnel);
    vec3 lamp = normalize(vec3(-0.46, 0.68, 0.88));
    float spec = pow(max(0.0, dot(normal, lamp)), 74.0);
    glass += vec3(1.0, 0.96, 0.86) * spec * 0.68;
    float scanLine = exp(-abs(p.y - sin(uTime * 0.72) * 0.83) * 100.0);
    glass += vec3(1.0, 0.8, 0.57) * scanLine * uScan * 0.3;
    color = mix(background, glass, smoothstep(-0.004, 0.008, surface.x));
  }
  gl_FragColor = vec4(color, 1.0);
}
`
