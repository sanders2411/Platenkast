/** Opent het deelmenu. Geeft false als de gebruiker annuleert. */
export async function deelBestand(bestand: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [bestand] })) {
    try {
      await navigator.share({ files: [bestand] })
      return true
    } catch (fout) {
      if ((fout as Error).name === 'AbortError') return false
      throw fout
    }
  }
  // Zonder deelmenu, bijvoorbeeld op een computer: gewoon downloaden.
  const url = URL.createObjectURL(bestand)
  const link = document.createElement('a')
  link.href = url
  link.download = bestand.name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
  return true
}
