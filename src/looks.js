// Colour looks: named, hand-tuned starting points written to data-color-grading, so every value stays editable in
// the timeline editor. Amounts are modest on purpose: Roblox footage is already saturated.
const look = (label, adjust, details = {}, effects = {}) => ({ label, grading: { adjust, details, ...(Object.keys(effects).length ? { effects } : {}) } })
export const LOOKS = {
  clean: look('Sạch, gần bản gốc', { contrast: 0.06, vibrance: 0.06 }),
  epic: look('Hùng tráng: vàng ấm, bóng lạnh', { exposure: 0.04, contrast: 0.16, highlights: -0.1, shadows: 0.05, temperature: 0.12, vibrance: 0.08, saturation: -0.04 }, { vignette: 0.24, grain: 0.05 }),
  grief: look('Da diết: nhạt màu, lạnh, mờ khói', { contrast: 0.08, highlights: -0.12, blacks: 0.05, temperature: -0.1, saturation: -0.24 }, { vignette: 0.3, grain: 0.09 }),
  dread: look('Rợn: tối, xanh xám, nhiễu hạt', { exposure: -0.12, contrast: 0.2, shadows: -0.06, temperature: -0.14, tint: -0.04, saturation: -0.3 }, { vignette: 0.42, grain: 0.14 }),
  anime: look('Anime: màu rực, tương phản cao', { contrast: 0.18, vibrance: 0.2, saturation: 0.1, whites: 0.06 }, { vignette: 0.1 }),
  tactical: look('Chiến thuật: lạnh, sắc', { contrast: 0.2, temperature: -0.08, saturation: -0.14, blacks: -0.05 }, { vignette: 0.2, grain: 0.05 }),
  neon: look('Viễn tưởng: xanh tím, sáng loé', { contrast: 0.14, temperature: -0.12, tint: 0.07, vibrance: 0.16 }, { vignette: 0.18 }, { bloom: 0.16 }),
  candy: look('Kẹo ngọt: tươi, sáng', { exposure: 0.07, contrast: 0.05, shadows: 0.1, vibrance: 0.2, saturation: 0.06 }),
  warm: look('Ấm áp: nắng chiều', { exposure: 0.04, contrast: 0.05, temperature: 0.16, vibrance: 0.1, shadows: 0.06 }, { vignette: 0.1 }),
}
export const LOOK_NAMES = Object.keys(LOOKS)
export const grading = name => (name && name !== 'none' && LOOKS[name] ? JSON.stringify(LOOKS[name].grading) : null)
