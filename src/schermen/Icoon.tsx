const PADEN = {
  muur: 'M4 4h6.5v6.5H4zM13.500 4H20v6.500h-6.500zM4 13.500h6.500V20H4zM13.500 13.500H20V20h-6.500z',
  bak: 'M4 9.500h16V20H4zM6 6.300h12M8 3.200h8',
  verras:
    'M3 7h3.500c5 0 6 10 11 10H21M3 17h3.500c1.800 0 3-1.300 4-3M13.500 10c1-1.700 2.200-3 4-3H21M18 4l3 3-3 3M18 14l3 3-3 3',
  plus: 'M12 5v14M5 12h14',
  instellingen:
    'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5zM8 14.500a2.500 2.500 0 1 1 0 5 2.500 2.500 0 0 1 0-5z',
}

export function Icoon({ naam }: { naam: keyof typeof PADEN }) {
  return (
    <svg className="icoon" viewBox="0 0 24 24" aria-hidden="true">
      <path d={PADEN[naam]} />
    </svg>
  )
}
