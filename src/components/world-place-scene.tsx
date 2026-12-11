import type { ReactNode } from "react";
import type { WorldPlace } from "@/lib/fictional-world";

const sceneArtwork: Record<WorldPlace["scene"], ReactNode> = {
  cafe: <g><path d="M0 250H900V360H0Z" fill="#8b5c55"/><path d="M95 58H805V268H95Z" fill="#f2d8b4" stroke="#754b4c" strokeWidth="18"/><path d="M125 86H435V252H125Z" fill="#a9b8a4"/><path d="M465 86H775V252H465Z" fill="#d6a08c"/><path d="M450 72V268M110 168H790" stroke="#754b4c" strokeWidth="12"/><path d="M205 286V212H350V286M550 286V212H695V286" fill="#6e4545"/><circle cx="255" cy="175" r="28" fill="#f5e2c2"/><path d="M245 175h20m-10-10v20" stroke="#a76b62" strokeWidth="4"/></g>,
  market: <g><path d="M0 265H900V360H0Z" fill="#9a7254"/><path d="M130 105H770V285H130Z" fill="#f0d6ad" stroke="#765047" strokeWidth="12"/><path d="M110 105H790L750 45H150Z" fill="#b86e5f"/><path d="M180 55L225 105M315 55L360 105M450 55L495 105M585 55L630 105M720 55L765 105" stroke="#f4d7ad" strokeWidth="22"/><path d="M160 150H740V248H160Z" fill="#d9a77c"/><path d="M185 165H330V240H185ZM370 165H515V240H370ZM555 165H710V240H555Z" fill="#789078"/><g fill="#d68a77"><circle cx="220" cy="190" r="13"/><circle cx="255" cy="205" r="12"/><circle cx="295" cy="185" r="14"/><circle cx="410" cy="200" r="13"/><circle cx="455" cy="185" r="12"/><circle cx="495" cy="210" r="14"/><circle cx="600" cy="190" r="13"/><circle cx="645" cy="210" r="12"/><circle cx="685" cy="185" r="14"/></g></g>,
  bookshop: <g><path d="M0 275H900V360H0Z" fill="#725148"/><path d="M145 42H755V285H145Z" fill="#d9b78f" stroke="#704a45" strokeWidth="14"/><path d="M185 78H715V245H185Z" fill="#674a43"/>{Array.from({length:5},(_,i)=><g key={i}><path d={`M${205+i*103} 95V235`} stroke="#b88b66" strokeWidth="5"/>{Array.from({length:5},(_,j)=><rect key={j} x={212+i*103+j*16} y={112+(j%2)*10} width="12" height={95-(j%2)*10} rx="2" fill={["#bd7667","#d4aa76","#8b9b82","#e0c49c"][(i+j)%4]}/>)}</g>)}<path d="M185 170H715M185 238H715" stroke="#b88b66" strokeWidth="8"/><path d="M385 285V220H515V285" fill="#b67d68"/></g>,
  cinema: <g><path d="M0 270H900V360H0Z" fill="#403d50"/><path d="M145 48H755V290H145Z" fill="#594454" stroke="#d0a17e" strokeWidth="12"/><path d="M190 80H710V248H190Z" fill="#282c3d"/><path d="M235 85Q450 215 665 85V248H235Z" fill="#a96c65"/><path d="M280 85Q450 185 620 85V248H280Z" fill="#d8a77d"/><path d="M330 100Q450 175 570 100V248H330Z" fill="#3b3449"/><path d="M370 120H530V230H370Z" fill="#e6c08e" opacity=".85"/><path d="M400 145H500V220H400Z" fill="#596a72"/><path d="M90 55H160V125H90ZM740 55H810V125H740Z" fill="#e3b879" opacity=".8"/></g>,
  studio: <g><path d="M0 265H900V360H0Z" fill="#4e4355"/><path d="M95 42H805V285H95Z" fill="#9d7374" stroke="#5c4655" strokeWidth="14"/><path d="M135 78H765V250H135Z" fill="#4a4559"/><path d="M170 105H360V235H170Z" fill="#c08a78" opacity=".8"/><path d="M235 255V150L290 125L345 150V255M260 155V245M320 155V245" stroke="#e5c59b" strokeWidth="9" fill="none"/><path d="M510 250V175H665V250" fill="#b88a75"/><circle cx="588" cy="160" r="32" fill="#d4a16e"/><path d="M130 285H770" stroke="#d5a17e" strokeWidth="7"/></g>,
  "music-hall": <g><path d="M0 270H900V360H0Z" fill="#463344"/><path d="M100 45H800V290H100Z" fill="#6d4650" stroke="#d29a72" strokeWidth="12"/><path d="M145 80H755V235H145Z" fill="#342e43"/><path d="M200 80V235M700 80V235" stroke="#b66f65" strokeWidth="48"/><path d="M160 235H740V270H160Z" fill="#c28a61"/><path d="M270 230V145H630V230" fill="#d49b67"/><path d="M350 145V95M450 145V95M550 145V95" stroke="#f0ca8e" strokeWidth="7"/><circle cx="350" cy="95" r="14" fill="#f4d49e"/><circle cx="450" cy="95" r="14" fill="#f4d49e"/><circle cx="550" cy="95" r="14" fill="#f4d49e"/></g>,
  garden: <g><path d="M0 250Q210 215 420 260T900 245V360H0Z" fill="#6d896e"/><path d="M0 300Q220 250 450 315T900 285" stroke="#e3d1aa" strokeWidth="48" fill="none"/><path d="M180 280V125M180 170Q80 130 105 80Q180 50 210 125Q290 65 330 125Q320 195 180 200Z" fill="#66866a"/><path d="M680 270V115M680 165Q590 125 615 75Q685 40 720 110Q795 70 820 135Q810 195 680 205Z" fill="#78936f"/><g fill="#f2d4b1"><circle cx="100" cy="260" r="8"/><circle cx="285" cy="285" r="7"/><circle cx="540" cy="260" r="9"/><circle cx="780" cy="300" r="8"/></g></g>,
  waterfront: <g><path d="M0 225H900V360H0Z" fill="#7a9a9b"/><path d="M0 260Q170 230 330 260T660 260T900 250V360H0Z" fill="#557d88"/><path d="M0 295Q170 270 330 295T660 295T900 285M0 325Q170 300 330 325T660 325T900 315" stroke="#b9d0c5" strokeWidth="7" fill="none"/><path d="M650 225V90L680 55L710 90V225Z" fill="#e8d2ae" stroke="#7a635a" strokeWidth="8"/><path d="M668 115H692V160H668Z" fill="#d58d77"/><circle cx="690" cy="62" r="32" fill="#f1d3a3" opacity=".75"/><path d="M0 220Q190 190 380 220T900 215" stroke="#e5d3b3" strokeWidth="10" fill="none"/></g>,
};

const sceneDetails: Record<WorldPlace["scene"], ReactNode> = {
  cafe: <g>
    <path d="M112 88H430V250M470 88H788V250" fill="none" stroke="#f5e4c8" strokeWidth="8"/>
    <path d="M125 94H435M465 94H775" stroke="#f6e8d2" strokeWidth="5"/>
    <path d="M120 170H435M465 170H780" stroke="#754b4c" strokeWidth="7"/>
    <g fill="#f5d9a9" stroke="#875b51" strokeWidth="4"><circle cx="275" cy="55" r="13"/><circle cx="625" cy="55" r="13"/></g>
    <path d="M275 0V42M625 0V42" stroke="#76504b" strokeWidth="5"/>
    <g fill="#f2d5ad" stroke="#79524a" strokeWidth="5"><ellipse cx="205" cy="296" rx="62" ry="13"/><ellipse cx="690" cy="296" rx="62" ry="13"/></g>
    <g stroke="#704a45" strokeWidth="7" fill="none"><path d="M205 302v42m-30-42v35m60-35v35M690 302v42m-30-42v35m60-35v35"/></g>
    <g fill="#779174"><path d="M40 275q-30-58 4-90q40 30 22 90Z"/><path d="M825 276q-25-54 8-86q35 30 19 86Z"/></g>
    <g fill="#d78c79"><circle cx="52" cy="190" r="9"/><circle cx="840" cy="196" r="9"/></g>
  </g>,
  market: <g>
    <path d="M155 105H745" stroke="#f4dfbe" strokeWidth="9"/>
    <path d="M180 108V145M315 108V145M450 108V145M585 108V145M720 108V145" stroke="#f8e5c6" strokeWidth="5"/>
    <g stroke="#805548" strokeWidth="5" fill="#c68a68"><path d="M170 252h170v26H170Z"/><path d="M365 252h170v26H365Z"/><path d="M560 252h170v26H560Z"/></g>
    <g fill="#e3b16f"><circle cx="205" cy="230" r="17"/><circle cx="245" cy="225" r="16"/><circle cx="290" cy="232" r="17"/><circle cx="400" cy="230" r="17"/><circle cx="445" cy="225" r="16"/><circle cx="490" cy="232" r="17"/></g>
    <g fill="#8ca17a"><circle cx="600" cy="230" r="16"/><circle cx="640" cy="224" r="17"/><circle cx="685" cy="232" r="16"/></g>
    <g stroke="#f4dfbe" strokeWidth="5"><path d="M150 142H750M150 151H750"/></g>
  </g>,
  bookshop: <g>
    <g stroke="#d3aa7c" strokeWidth="6"><path d="M185 80V250M715 80V250M185 135H715M185 190H715M185 245H715"/></g>
    <g>{Array.from({length:22},(_,i)=><rect key={i} x={198+(i%11)*46} y={94+Math.floor(i/11)*57} width="29" height="37" rx="2" fill={["#c87c6d","#d6b17a","#8d9a7a","#e3c69c","#936a70"][(i*3)%5]} stroke="#f0d5b4" strokeWidth="2"/>)}</g>
    <path d="M390 285h120" stroke="#e4c59b" strokeWidth="9"/>
    <g fill="#f2d9b7"><circle cx="420" cy="272" r="9"/><circle cx="450" cy="272" r="9"/><circle cx="480" cy="272" r="9"/></g>
  </g>,
  cinema: <g>
    <rect x="230" y="45" width="440" height="45" rx="5" fill="#d8a36f" stroke="#f0d2a8" strokeWidth="5"/>
    {Array.from({length:14},(_,i)=><circle key={i} cx={250+i*31} cy="67" r="5" fill="#fff0c9"/>)}
    <g fill="#d9a17b" stroke="#e9c49b" strokeWidth="4"><rect x="105" y="85" width="78" height="112"/><rect x="717" y="85" width="78" height="112"/></g>
    <g fill="#4d3b4b"><path d="M120 100h48v82h-48zM732 100h48v82h-48z"/></g>
    <g stroke="#e5b77f" strokeWidth="5"><path d="M120 210h660M150 224h600"/></g>
    <g fill="#d49a77"><circle cx="160" cy="255" r="8"/><circle cx="210" cy="255" r="8"/><circle cx="690" cy="255" r="8"/><circle cx="740" cy="255" r="8"/></g>
  </g>,
  studio: <g>
    <g fill="#d5a17e" stroke="#594758" strokeWidth="6"><rect x="145" y="90" width="105" height="125" rx="5"/><rect x="650" y="90" width="105" height="125" rx="5"/></g>
    <g stroke="#f1d0a3" strokeWidth="6"><path d="M165 110l65 85M230 110l-65 85M670 110l65 85M735 110l-65 85"/></g>
    <path d="M330 268V168q0-28 28-28h184q28 0 28 28v100" fill="none" stroke="#e4bd8f" strokeWidth="12"/>
    <g fill="#e4bd8f"><circle cx="390" cy="112" r="12"/><circle cx="450" cy="112" r="12"/><circle cx="510" cy="112" r="12"/></g>
    <path d="M405 285h90" stroke="#d59c72" strokeWidth="12"/>
  </g>,
  "music-hall": <g>
    <g fill="#f0c88e"><circle cx="245" cy="65" r="17"/><circle cx="450" cy="50" r="20"/><circle cx="655" cy="65" r="17"/></g>
    <g stroke="#e9c28c" strokeWidth="5"><path d="M245 0v48M450 0v28M655 0v48"/></g>
    <path d="M160 250Q450 205 740 250" fill="none" stroke="#d39a70" strokeWidth="10"/>
    <g fill="#b77969"><path d="M185 280h100v24H185ZM310 280h100v24H310ZM435 280h100v24H435ZM560 280h100v24H560Z"/></g>
    <g fill="#f2d3a2"><circle cx="235" cy="270" r="5"/><circle cx="360" cy="270" r="5"/><circle cx="485" cy="270" r="5"/><circle cx="610" cy="270" r="5"/></g>
  </g>,
  garden: <g>
    <path d="M0 320Q225 275 450 318T900 305" fill="none" stroke="#e5d2ad" strokeWidth="35"/>
    <g fill="#e8c5a2"><circle cx="110" cy="275" r="7"/><circle cx="145" cy="295" r="9"/><circle cx="250" cy="278" r="8"/><circle cx="600" cy="282" r="9"/><circle cx="710" cy="300" r="7"/><circle cx="790" cy="270" r="9"/></g>
    <g fill="#bd7d83"><circle cx="110" cy="275" r="3"/><circle cx="145" cy="295" r="4"/><circle cx="250" cy="278" r="3"/><circle cx="600" cy="282" r="4"/><circle cx="710" cy="300" r="3"/><circle cx="790" cy="270" r="4"/></g>
    <path d="M385 290h130m-110-12v30m90-30v30" stroke="#8b6958" strokeWidth="8" fill="none"/>
  </g>,
  waterfront: <g>
    <path d="M0 270Q160 240 320 270T640 270T900 260" fill="none" stroke="#d8e3d4" strokeWidth="6"/>
    <path d="M80 235l160 0m-145 14l130 0m510-12l100 0" stroke="#d2e0d4" strokeWidth="5" strokeLinecap="round"/>
    <path d="M300 280l130 0l-24 25h-85Z" fill="#e9c59d" stroke="#765d59" strokeWidth="5"/>
    <path d="M365 278V190l55 80Z" fill="#f7e5c9" stroke="#8d6b62" strokeWidth="4"/>
    <path d="M366 190V280" stroke="#775b58" strokeWidth="4"/>
    <g fill="#f1d6b2"><circle cx="115" cy="302" r="4"/><circle cx="150" cy="318" r="4"/><circle cx="725" cy="302" r="4"/><circle cx="770" cy="316" r="4"/></g>
  </g>,
};

const placePhotographs: Record<WorldPlace["scene"], string> = {
  cafe: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1800&q=85",
  market: "https://images.unsplash.com/photo-1601592089737-9d85bf62d74a?auto=format&fit=crop&w=1800&q=85",
  bookshop: "https://images.unsplash.com/photo-1507842217343-583bb7270b66?auto=format&fit=crop&w=1800&q=85",
  cinema: "https://dev-picturehouses.s3.eu-central-1.amazonaws.com/page_content_images/ph_15669155660.jpeg",
  studio: "https://barefootstudio.be/foto%27s/liveroom/01_barefootstudio_liveroom.jpg",
  "music-hall": "https://images.unsplash.com/photo-1501386761578-eac5c94b800a?auto=format&fit=crop&w=1800&q=85",
  garden: "https://images.unsplash.com/photo-1663411322211-431180d5d4f1?auto=format&fit=crop&w=1800&q=85",
  waterfront: "https://images.unsplash.com/photo-1683491941269-f4183e680703?auto=format&fit=crop&w=1800&q=85",
};

export const districtPhotographs: Record<string, string> = {
  residential: "https://images.unsplash.com/photo-1449824913935-59a10b8d2000?auto=format&fit=crop&w=1600&q=85",
  "old-town": "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1600&q=85",
  arts: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1600&q=85",
  waterside: "https://images.unsplash.com/photo-1683491941269-f4183e680703?auto=format&fit=crop&w=1600&q=85",
};

export function WorldPlaceScene({
  place,
  showCaption = true,
  imageSrc,
}: {
  place: WorldPlace;
  showCaption?: boolean;
  imageSrc?: string;
}) {
  const photograph = imageSrc ?? placePhotographs[place.scene];

  return (
    <div className={"world-place-illustration world-scene-" + place.scene}>
      <svg className="world-place-scene-fallback" viewBox="0 0 900 360" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs><linearGradient id="world-scene-light" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="#f5dfbd"/><stop offset="100%" stopColor="#c98d83"/></linearGradient></defs>
        <rect width="900" height="360" fill="url(#world-scene-light)"/>
        {sceneArtwork[place.scene]}
        {sceneDetails[place.scene]}
        <path d="M0 0H900V360H0Z" fill="none" stroke="rgba(255,245,225,.34)" strokeWidth="12"/>
      </svg>
      <img
        className="world-place-photo"
        src={photograph}
        alt={place.name + " — " + place.category}
        loading="lazy"
        decoding="async"
        onError={(event) => { event.currentTarget.style.display = "none"; }}
      />
      <div className="world-place-photo-shade" aria-hidden="true" />
      {showCaption && <div className="world-place-scene-caption"><span>{place.category}</span><strong>{place.name}</strong></div>}
    </div>
  );
}
