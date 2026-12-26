import { Color, MathUtils } from 'three';

// Work on sRGB channel ratios, then return to linear light before shading.
// Keep the hue and brightest channel stable. Full chroma, paper whites,
// deep ink and pale complexions should change much less than midtones.
export function enrich(color, amount) {
  color.convertLinearToSRGB();
  const { r, g, b } = color;
  const value = Math.max(r, g, b);
  if (value > 0) {
    const saturation = 1 - Math.min(r, g, b) / value;
    const weight =
      MathUtils.smoothstep(saturation, 0.085, 0.34) * MathUtils.smoothstep(value, 0.13, 0.48);
    const scale = 1 + weight * (1 - saturation) * amount;
    color.setRGB(value - (value - r) * scale, value - (value - g) * scale, value - (value - b) * scale);
  }
  return color.convertSRGBToLinear();
}

// The original cast uses a large unlit contribution for legibility. Give
// fabric, hair and accessories more directional shading than the face.
export function characterPigment(hex) {
  const base = new Color(hex);
  const value = Math.max(base.r, base.g, base.b);
  const chroma = value - Math.min(base.r, base.g, base.b);
  const weight = MathUtils.smoothstep(chroma, 0.065, 0.32);
  const tint = enrich(base, 0.45);
  const gain = 1 + 0.19 * weight * (1 - value);
  tint.multiplyScalar(gain);
  return { tint, diffuse: 0.141 + 0.258 * weight };
}
