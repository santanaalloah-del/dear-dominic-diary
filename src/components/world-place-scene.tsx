import type { WorldPlace } from "@/lib/fictional-world";

const sceneArtwork: Record<WorldPlace["scene"], React.ReactNode> = {
  cafe: <g>
    <path d="M0 250H900V360H0Z" fill="#8b5c55" />
    <path d="M95 58H805V268H95Z" fill="#f2d8b4" stroke="#754b4c" strokeWidth="18" />
    <path d="M125 86H435V252H125Z" fill="#a9b8a4" /><path d="M465 86H775V252H465Z" fill="#d6a08c" />
    <path d="M450 72V268M110 168H790" stroke="#754b4c" strokeWidth="12" />
    <path d="M0 285H900" stroke="#f2d6b5" strokeWidth="8" />
    <path d="M205 286V212H350V286M550 286V212H695V286" fill="#6e4545" />
    <path d="M170 208H385L365 188H190ZM515 208H730L710 188H535Z" fill="#e8bd87" />
    <circle cx="255" cy="175" r="28" fill="#f5e2c2" /><path d="M245 175h20m-10-10v20" stroke="#a76b62" strokeWidth="4" />
    <path d="M600 172q30-30 60 0" fill="none" stroke="#f7e7cf" strokeWidth="6" />
  </g>,
  market: <g>
    <path d="M0 265H900V360H0Z" fill="#9a7254" />
    <path d="M130 105H770V285H130Z" fill="#f0d6ad" stroke="#765047" strokeWidth="12" />
    <path d="M110 105H790L750 45H150Z" fill="#b86e5f" /><path d="M180 55L225 105M315 55L360 105M450 55L495 105M585 55L630 105M720 55L765 105" stroke="#f4d7ad" strokeWidth="22" />
    <path d="M160 150H740V248H160Z" fill="#d9a77c" />
    <path d="M185 165H330V240H185ZM370 165H515V240H370ZM555 165H710V240H555Z" fill="#789078" />
    <g fill="#d68a77"><circle cx="220" cy="190" r="13"/><circle cx="255" cy="205" r="12"/><circle cx="295" cy="185" r="14"/><circle cx="410" cy="200" r="13/><circle cx="455" cy="185" r="12/><circle cx="495" cy="210" r="14/><circle cx="600" cy="190" r="13/><circle cx="645" cy="210" r="12/><circle cx="685" cy="185" r="14/></g>
    <path d="M170 285V250H730V285" fill="#664b43" />
  </g>,
  bookshop: <g>
    <path d="M0 275H900V360H0Z" fill="#725148" />
    <path d="M145 42H755V285H145Z" fill="#d9b78f" stroke="#704a45" strokeWidth="14" />
    <path d="M185 78H715V245H185Z" fill="#674a43" />
    {Array.from({length: 5}, (_, i) => <g key={i}><path d={`M${205+i*103} 95V235`} stroke="#b88b66" strokeWidth="5"/>{Array.from({length: 5}, (_, j) => <rect key={j} x={212+i*103+j*16} y={112+(j%2)*10} width="12" height={95-(j%2)*10} rx="2" fill={["#bd7667","#d4aa76","#8b9b82","#e0c49c"][((i+j)%4)]}/>)}</g>)}
    <path d="M185 170H715M185 238H715" stroke="#b88b66" strokeWidth="8" />
    <path d="M385 285V220H515V285" fill="#b67d68" /><path d="M405 220H495" stroke="#f3d6ad" strokeWidth="8" />
    <circle cx="650" cy="65" r="30" fill="#f1d5a9" opacity=".7"/>
  </g>,
  cinema: <g>
    <path d="M0 270H900V360H0Z" fill="#403d50" />
    <path d="M145 48H755V290H145Z" fill="#594454" stroke="#d0a17e" strokeWidth="12" />
    <path d="M190 80H710V248H190Z" fill="#282c3d" />
    <path d="M235 85Q450 215 665 85V248H235Z" fill="#a96c65" />
    <path d="M280 85Q450 185 620 85V248H280Z" fill="#d8a77d" />
    <path d="M330 100Q450 175 570 100V248H330Z" fill="#3b3449" />
    <path d="M370 120H530V230H370Z" fill="#e6c08e" opacity=".85" />
    <path d="M400 145H500V220H400Z" fill="#596a72" />
    <path d="M145 285H755" stroke="#e2b38b" strokeWidth="8" />
    <path d="M90 55H160V125H90ZM740 55H810V125H740Z" fill="#e3b879" opacity=".8" />
  </g>,
  studio: <g>
    <path d="M0 265H900V360H0Z" fill="#4e4355" />
    <path d="M95 42H805V285H95Z" fill="#9d7374" stroke="#5c4655" strokeWidth="14" />
    <path d="M135 78H765V250H135Z" fill="#4a4559" />
    <path d="M170 105H360V235H170Z" fill="#c08a78" opacity=".8" />
    <path d="M420 115H700V220" stroke="#d8b58c" strokeWidth="8" fill="none" />
    <path d="M235 255V150L290 125L345 150V255M260 155V245M320 155V245" stroke="#e5c59b" strokeWidth="9" fill="none" />
    <path d="M510 250V175H665V250" fill="#b88a75" /><circle cx="588" cy="160" r="32" fill="#d4a16e" />
    <path d="M130 285H770" stroke="#d5a17e" strokeWidth="7" />
  </g>,
  "music-hall": <g>
    <path d="M0 270H900V360H0Z" fill="#463344" />
    <path d="M100 45H800V290H100Z" fill="#6d4650" stroke="#d29a72" strokeWidth="12" />
    <path d="M145 80H755V235H145Z" fill="#342e43" />
    <path d="M200 80V235M700 80V235" stroke="#b66f65" strokeWidth="48" />
    <path d="M160 235H740V270H160Z" fill="#c28a61" />
    <path d="M270 230V145H630V230" fill="#d49b67" />
    <path d="M350 145V95M450 145V95M550 145V95" stroke="#f0ca8e" strokeWidth="7" />
    <circle cx="350" cy="95" r="14" fill="#f4d49e"/><circle cx="450" cy="95" r="14" fill="#f4d49e"/><circle cx="550" cy="95" r="14" fill="#f4d49e"/>
    <path d="M0 35L450 0L900 35" fill="none" stroke="#e5bb8c" strokeWidth="4" />
  </g>,
  garden: <g>
    <path d="M0 250Q210 215 420 260T900 245V360H0Z" fill="#6d896e" />
    <path d="M0 300Q220 250 450 315T900 285" stroke="#e3d1aa" strokeWidth="48" fill="none" />
    <path d="M180 280V125M180 170Q80 130 105 80Q180 50 210 125Q290 65 330 125Q320 195 180 200Z" fill="#66866a" />
    <path d="M680 270V115M680 165Q590 125 615 75Q685 40 720 110Q795 70 820 135Q810 195 680 205Z" fill="#78936f" />
    <path d="M130 270H230V285H130ZM630 270H730V285H630Z" fill="#8d6655" />
    <g fill="#f2d4b1"><circle cx="100" cy="260" r="8"/><circle cx="285" cy="285" r="7"/><circle cx="540" cy="260" r="9"/><circle cx="780" cy="300" r="8"/></g>
  </g>,
  waterfront: <g>
    <path d="M0 225H900V360H0Z" fill="#7a9a9b" />
    <path d="M0 260Q170 230 330 260T660 260T900 250V360H0Z" fill="#557d88" />
    <path d="M0 295Q170 270 330 295T660 295T900 285" stroke="#b9d0c5" strokeWidth="7" fill="none" />
    <path d="M0 325Q170 300 330 325T660 325T900 315" stroke="#9abbb4" strokeWidth="5" fill="none" />
    <path d="M650 225V90L680 55L710 90V225Z" fill="#e8d2ae" stroke="#7a635a" strokeWidth="8" />
    <path d="M668 115H692V160H668Z" fill="#d58d77" /><path d="M640 90H720" stroke="#7a635a" strokeWidth="8" />
    <circle cx="690" cy="62" r="32" fill="#f1d3a3" opacity=".75" />
    <path d="M0 220Q190 190 380 220T900 215" stroke="#e5d3b3" strokeWidth="10" fill="none" />
  </g>,
};

export function WorldPlaceScene({ place }: { place: WorldPlace }) {
  return (
    <div className={"world-place-illustration world-scene-" + place.scene}>
      <svg viewBox="0 0 900 360" preserveAspectRatio="xMidYMid slice" role="img" aria-label={place.name + " illustrated scene"}>
        <defs>
          <linearGradient id="world-scene-light" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#f5dfbd" />
            <stop offset="100%" stopColor="#c98d83" />
          </linearGradient>
        </defs>
        <rect width="900" height="360" fill="url(#world-scene-light)" />
        {sceneArtwork[place.scene]}
        <path d="M0 0H900V360H0Z" fill="none" stroke="rgba(255,245,225,.34)" strokeWidth="12" />
      </svg>
      <div className="world-place-scene-caption"><span>{place.category}</span><strong>{place.name}</strong></div>
    </div>
  );
}
