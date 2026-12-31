export function polarFrame(
  cx: number,
  cy: number,
  radius: number,
  angleDeg: number,
  width: number,
  height: number,
): [number, number, number, number] {
  const radians = (angleDeg * Math.PI) / 180;
  const x = cx + radius * Math.cos(radians) - width / 2;
  const y = cy + radius * Math.sin(radians) - height / 2;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10, width, height];
}
