// Simplified but recognizable world map SVG paths
export function WorldMapSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1000 500"
      className={className}
      fill="currentColor"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* North America */}
      <path
        d="M165,120 L180,95 L220,85 L260,90 L280,110 L270,130 L290,140 L285,160 L260,170 L240,190 L220,185 L200,200 L180,195 L160,210 L140,200 L130,180 L140,160 L155,145 Z"
        opacity="0.15"
      />
      {/* Central America */}
      <path
        d="M180,200 L195,210 L200,230 L190,245 L175,240 L170,220 Z"
        opacity="0.15"
      />
      {/* South America */}
      <path
        d="M220,250 L260,240 L290,260 L310,300 L300,350 L280,390 L250,410 L230,400 L220,360 L230,320 L215,280 Z"
        opacity="0.15"
      />
      {/* Europe */}
      <path
        d="M440,100 L470,90 L510,95 L540,110 L550,130 L530,150 L500,155 L470,150 L450,135 L445,115 Z"
        opacity="0.15"
      />
      {/* UK */}
      <path
        d="M420,100 L440,95 L445,115 L430,125 L415,115 Z"
        opacity="0.15"
      />
      {/* Africa */}
      <path
        d="M450,180 L500,170 L550,190 L570,230 L580,280 L570,340 L540,380 L500,390 L460,370 L440,320 L450,260 L440,220 Z"
        opacity="0.15"
      />
      {/* Middle East */}
      <path
        d="M550,150 L600,145 L630,170 L620,200 L580,210 L550,190 Z"
        opacity="0.15"
      />
      {/* Russia/North Asia */}
      <path
        d="M540,60 L600,50 L700,55 L800,70 L850,90 L840,120 L780,130 L700,125 L620,115 L560,100 L540,80 Z"
        opacity="0.15"
      />
      {/* China/East Asia */}
      <path
        d="M700,130 L760,125 L800,140 L820,170 L800,200 L760,210 L720,200 L690,180 L680,150 Z"
        opacity="0.15"
      />
      {/* India */}
      <path
        d="M640,180 L680,175 L700,200 L690,250 L660,280 L630,270 L620,230 L630,200 Z"
        opacity="0.15"
      />
      {/* Southeast Asia */}
      <path
        d="M720,220 L760,215 L780,240 L770,280 L740,300 L710,290 L700,260 L710,235 Z"
        opacity="0.15"
      />
      {/* Japan */}
      <path
        d="M840,140 L860,135 L870,155 L865,175 L850,180 L840,165 Z"
        opacity="0.15"
      />
      {/* Indonesia */}
      <path
        d="M740,310 L780,305 L820,315 L850,330 L840,350 L800,355 L760,345 L735,330 Z"
        opacity="0.15"
      />
      {/* Australia */}
      <path
        d="M780,360 L840,350 L890,370 L910,410 L890,450 L840,460 L790,440 L770,400 Z"
        opacity="0.15"
      />
      {/* New Zealand */}
      <path
        d="M920,430 L940,425 L950,450 L940,470 L920,465 Z"
        opacity="0.15"
      />
      {/* Greenland */}
      <path
        d="M320,50 L370,45 L390,65 L380,90 L350,95 L320,80 Z"
        opacity="0.15"
      />
      {/* Iceland */}
      <path
        d="M380,70 L400,68 L405,82 L390,88 Z"
        opacity="0.1"
      />
    </svg>
  )
}
