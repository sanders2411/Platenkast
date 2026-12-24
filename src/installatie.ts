/** Draait de app vanaf het beginscherm, en dus met zijn eigen opslag? */
export function staatOpBeginscherm(venster: Window): boolean {
  return (
    (venster.navigator as Navigator & { standalone?: boolean }).standalone === true ||
    venster.matchMedia('(display-mode: standalone)').matches
  )
}
