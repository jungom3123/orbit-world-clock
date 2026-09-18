export function cameraHalfHeight(width: number, height: number): number {
  if (width < 820) return 3.45;
  const sideWidth = width < 1100 ? 220 : 248;
  const spaceForOrbit = Math.max(110, width / 2 - sideWidth - 60);
  return Math.max(3.75, height * 3.12 * 1.25 / (2 * spaceForOrbit));
}
export function orbitHalfWidth(width: number, height: number): number {
  return height / (2 * cameraHalfHeight(width, height)) * 3.12 * 1.25;
}
