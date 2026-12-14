import type { KeyboardEvent } from "react";
import { WORLD_DISTRICTS, type WorldDistrictId } from "@/lib/fictional-world";

type Props = {
  selectedDistrict: WorldDistrictId;
  selectedPlaceId: string;
  onSelectDistrict: (district: WorldDistrictId) => void;
  onSelectPlace: (placeId: string) => void;
};

const buildings = [
  [58, 92, 38, 26], [106, 76, 42, 34], [160, 105, 34, 28], [210, 76, 42, 36],
  [276, 92, 38, 30], [336, 70, 44, 34], [404, 96, 34, 28], [466, 74, 42, 34],
  [526, 104, 36, 28], [594, 80, 44, 34], [74, 172, 42, 34], [134, 188, 34, 28],
  [192, 166, 44, 34], [262, 184, 38, 30], [332, 164, 42, 34], [398, 186, 38, 30],
  [470, 164, 44, 34], [542, 188, 36, 28], [600, 166, 40, 34], [112, 274, 42, 32],
  [176, 294, 40, 30], [246, 270, 44, 34], [318, 296, 36, 28], [388, 270, 44, 34],
  [462, 294, 38, 30], [530, 270, 42, 34], [590, 294, 38, 30],
] as const;

const districtAreas: Record<WorldDistrictId, string> = {
  residential: "M28 44 Q150 18 270 56 L300 168 Q230 210 112 206 L34 154 Z",
  "old-town": "M278 42 Q410 24 540 58 L554 190 Q458 218 330 178 Z",
  arts: "M42 210 Q164 188 292 218 L330 342 Q204 376 76 330 Z",
  waterside: "M326 204 Q470 184 650 218 L680 338 Q520 386 344 344 Z",
};

const districtCenters: Record<WorldDistrictId, { x: number; y: number; label: string; sub: string }> = {
  residential: { x: 150, y: 132, label: "RESIDENTIAL", sub: "quiet streets" },
  "old-town": { x: 414, y: 126, label: "OLD TOWN", sub: "little discoveries" },
  arts: { x: 178, y: 280, label: "ARTS DISTRICT", sub: "music & making" },
  waterside: { x: 510, y: 284, label: "WATERSIDE", sub: "gardens & sunsets" },
};

function activateOnKey(event: KeyboardEvent<SVGGElement>, callback: () => void) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    callback();
  }
}

const placePins = [
  { id: "windowseat-cafe", x: 92, y: 132, short: "Café" },
  { id: "corner-market", x: 224, y: 154, short: "Market" },
  { id: "paper-moon-books", x: 390, y: 91, short: "Bookshop" },
  { id: "little-screen-cinema", x: 492, y: 157, short: "Cinema" },
  { id: "practice-room", x: 148, y: 264, short: "Studio" },
  { id: "amber-stage", x: 284, y: 306, short: "Stage" },
  { id: "magnolia-garden", x: 456, y: 292, short: "Garden" },
  { id: "farol-promenade", x: 614, y: 321, short: "Promenade" },
] as const;

export function WorldMapIllustration({ selectedDistrict, selectedPlaceId, onSelectDistrict, onSelectPlace }: Props) {
  return (
    <section className="world-map-card" aria-label="Illustrated map of our fictional city">
      <div className="world-map-card-head">
        <div>
          <span className="type-overline">A GUIDE TO OUR CITY</span>
          <h2>The city at a glance.</h2>
        </div>
        <span className="world-map-compass" aria-hidden="true">N <b>✦</b></span>
      </div>
      <div className="world-map-canvas">
        <svg className="world-map-svg" viewBox="0 0 720 420" role="img" aria-labelledby="world-map-title world-map-desc">
          <title id="world-map-title">Map of the Dear Dominic fictional city</title>
          <desc id="world-map-desc">Four selectable neighborhoods connected by winding streets, a park, and a waterfront promenade.</desc>
          <defs>
            <pattern id="map-paper-grain" width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="2" cy="3" r=".8" fill="#8c6c57" opacity=".12" />
              <circle cx="13" cy="11" r=".65" fill="#8c6c57" opacity=".1" />
            </pattern>
            <pattern id="map-water-lines" width="42" height="18" patternUnits="userSpaceOnUse">
              <path d="M0 9 Q10 3 21 9 T42 9" fill="none" stroke="#f7e8d5" strokeWidth="1.4" opacity=".55" />
            </pattern>
            <filter id="map-pin-shadow" x="-50%" y="-50%" width="200%" height="200%">
              <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#563b3c" floodOpacity=".22" />
            </filter>
          </defs>
          <rect x="0" y="0" width="720" height="420" rx="20" fill="#eadcc5" />
          <rect x="0" y="0" width="720" height="420" rx="20" fill="url(#map-paper-grain)" />
          <path d="M0 0 H720 V74 Q625 92 566 58 Q480 20 396 54 Q288 98 202 56 Q96 8 0 64Z" fill="#d9dfc4" />
          <path d="M0 0 H720 V74 Q625 92 566 58 Q480 20 396 54 Q288 98 202 56 Q96 8 0 64Z" fill="none" stroke="#aab58f" strokeWidth="2" />
          <path d="M0 350 Q116 324 214 356 T414 356 Q538 334 720 350 V420 H0Z" fill="#a9c7c4" />
          <path d="M0 350 Q116 324 214 356 T414 356 Q538 334 720 350 V420 H0Z" fill="url(#map-water-lines)" />
          <path d="M0 350 Q116 324 214 356 T414 356 Q538 334 720 350" fill="none" stroke="#789f9e" strokeWidth="3" />
          <path d="M34 82 C146 120 214 80 318 110 S520 140 682 86" fill="none" stroke="#f7eddb" strokeWidth="20" strokeLinecap="round" />
          <path d="M34 82 C146 120 214 80 318 110 S520 140 682 86" fill="none" stroke="#c7b69e" strokeWidth="1.5" strokeDasharray="3 8" />
          <path d="M70 230 C170 182 236 216 334 220 S516 184 650 238" fill="none" stroke="#f7eddb" strokeWidth="23" strokeLinecap="round" />
          <path d="M70 230 C170 182 236 216 334 220 S516 184 650 238" fill="none" stroke="#c7b69e" strokeWidth="1.5" strokeDasharray="3 8" />
          <path d="M294 54 C278 142 306 196 284 280 S318 326 356 356" fill="none" stroke="#f7eddb" strokeWidth="17" strokeLinecap="round" />
          <path d="M294 54 C278 142 306 196 284 280 S318 326 356 356" fill="none" stroke="#c7b69e" strokeWidth="1.4" strokeDasharray="3 8" />
          <path d="M552 66 C520 144 564 200 542 286 S560 326 584 354" fill="none" stroke="#f7eddb" strokeWidth="15" strokeLinecap="round" />
          <path d="M552 66 C520 144 564 200 542 286 S560 326 584 354" fill="none" stroke="#c7b69e" strokeWidth="1.4" strokeDasharray="3 8" />
          <path d="M36 22 Q116 0 186 24 Q214 48 182 76 Q128 86 76 62Z" fill="#b6c49c" stroke="#95aa82" strokeWidth="2" />
          <g fill="#7e9a78" opacity=".9">
            <circle cx="66" cy="34" r="10"/><circle cx="95" cy="23" r="12"/><circle cx="125" cy="46" r="11"/><circle cx="158" cy="29" r="10"/><circle cx="181" cy="52" r="8"/>
          </g>
          <path d="M416 292 Q464 260 520 282 T652 298 L672 340 Q570 370 444 346Z" fill="#c7d0a9" stroke="#a5b58d" strokeWidth="2" />
          <path d="M430 320 Q500 290 646 326" fill="none" stroke="#f5eddb" strokeWidth="5" strokeLinecap="round" />
          <g fill="#8ca27d">
            <circle cx="460" cy="306" r="10"/><circle cx="490" cy="300" r="12"/><circle cx="610" cy="316" r="11"/><circle cx="638" cy="305" r="8"/>
          </g>
          <g>
            {buildings.map(([x, y, width, height], index) => (
              <g key={index} transform={`translate(${x} ${y})`}>
                <rect x="2" y="4" width={width} height={height} rx="3" fill="#80665c" opacity=".15" />
                <rect width={width} height={height} rx="3" fill={["#d8b99a", "#c99d87", "#e0c8a8", "#b9857d"][index % 4]} stroke="#987565" strokeWidth="1.5" />
                <path d={`M-3 2 L${width / 2} -9 L${width + 3} 2Z`} fill={["#936b65", "#a77969", "#80656a"][index % 3]} stroke="#805f58" strokeWidth="1" />
                <path d={`M${width * .25} 9 v7 M${width * .7} 9 v7`} stroke="#f4dfbd" strokeWidth="3" strokeLinecap="round" />
                <rect x={width * .43} y={height - 10} width="7" height="10" fill="#8b655a" />
              </g>
            ))}
          </g>
          <g className="world-map-city-detail">
            <g fill="#8da17b" stroke="#6f8b69" strokeWidth="1.5">
              <circle cx="42" cy="112" r="13"/><circle cx="62" cy="126" r="10"/><circle cx="252" cy="64" r="12"/>
              <circle cx="306" cy="76" r="10"/><circle cx="576" cy="118" r="13"/><circle cx="646" cy="188" r="12"/>
              <circle cx="48" cy="270" r="12"/><circle cx="92" cy="348" r="13"/><circle cx="384" cy="330" r="12"/>
              <circle cx="424" cy="354" r="10"/><circle cx="676" cy="318" r="13"/>
            </g>
            <g fill="#b8c49b" opacity=".95">
              <circle cx="38" cy="106" r="4"/><circle cx="57" cy="120" r="3"/><circle cx="249" cy="58" r="4"/>
              <circle cx="304" cy="71" r="3"/><circle cx="571" cy="112" r="4"/><circle cx="641" cy="182" r="4"/>
              <circle cx="44" cy="264" r="4"/><circle cx="87" cy="342" r="4"/><circle cx="379" cy="324" r="4"/>
            </g>
            <g fill="#f0d7b9" stroke="#987665" strokeWidth="1.2">
              <rect x="34" y="188" width="26" height="18" rx="2"/><rect x="65" y="191" width="26" height="18" rx="2"/>
              <rect x="602" y="112" width="28" height="19" rx="2"/><rect x="633" y="115" width="28" height="19" rx="2"/>
              <rect x="350" y="300" width="27" height="19" rx="2"/><rect x="382" y="302" width="27" height="19" rx="2"/>
            </g>
            <g stroke="#8d665e" strokeWidth="1.3" fill="none">
              <path d="M36 188 v-7 h22 v7 M67 191 v-7 h22 v7 M604 112 v-7 h24 v7 M635 115 v-7 h24 v7"/>
              <path d="M352 300 v-7 h23 v7 M384 302 v-7 h23 v7"/>
            </g>
            <g fill="#f8e8cc" stroke="#a77e6a" strokeWidth="1.2">
              <circle cx="145" cy="100" r="8"/><circle cx="165" cy="104" r="8"/><circle cx="155" cy="91" r="5"/>
              <circle cx="520" cy="300" r="8"/><circle cx="540" cy="304" r="8"/><circle cx="530" cy="291" r="5"/>
            </g>
            <g stroke="#f6edda" strokeWidth="2" strokeLinecap="round" fill="none">
              <path d="M138 100 h14 M158 104 h14 M513 300 h14 M533 304 h14"/>
              <path d="M188 38 q10 -12 20 0 M202 38 v9 M582 225 q10 -12 20 0 M596 225 v9"/>
            </g>
            <g fill="#c58d7b" stroke="#8e655d" strokeWidth="1.2">
              <path d="M270 364 q12 -20 24 0 q-12 7 -24 0Z"/><path d="M296 368 q12 -20 24 0 q-12 7 -24 0Z"/>
            </g>
            <g stroke="#9c7b67" strokeWidth="2" fill="none" strokeLinecap="round">
              <path d="M214 132 v-18 m-5 5 q5 -9 10 0 M444 214 v-18 m-5 5 q5 -9 10 0 M580 276 v-18 m-5 5 q5 -9 10 0"/>
              <path d="M211 114 h6 M441 196 h6 M577 258 h6"/>
            </g>
            <g fill="#d8b79a" stroke="#9e7867" strokeWidth="1.3">
              <path d="M324 350 l34 -4 l12 8 l-35 5Z"/><path d="M336 352 l4 11 M359 349 l4 10"/>
            </g>
            <g fill="#f1d4b7" stroke="#a47d68" strokeWidth="1.1">
              <circle cx="164" cy="218" r="3"/><circle cx="174" cy="222" r="3"/><circle cx="184" cy="216" r="3"/>
              <circle cx="470" cy="86" r="3"/><circle cx="480" cy="90" r="3"/><circle cx="490" cy="84" r="3"/>
            </g>
          </g>
          <g fill="none" stroke="#f7eddb" strokeWidth="5" strokeLinecap="round" opacity=".95">
            <path d="M20 160 Q88 148 126 168 T232 164" />
            <path d="M360 160 Q432 146 496 168 T690 154" />
            <path d="M24 316 Q110 296 184 320 T300 312" />
            <path d="M362 260 Q434 246 494 266 T690 260" />
          </g>
          <g fill="#fff0d9" stroke="#a98b73" strokeWidth="1.5">
            <circle cx="228" cy="112" r="5"/><circle cx="344" cy="154" r="5"/><circle cx="366" cy="264" r="5"/><circle cx="620" cy="246" r="5"/>
          </g>
          {(Object.keys(districtAreas) as WorldDistrictId[]).map((id) => {
            const center = districtCenters[id];
            const active = selectedDistrict === id;
            return (
              <g
                key={id}
                className={"world-map-district" + (active ? " is-active" : "")}
                role="button"
                tabIndex={0}
                aria-label={"Explore " + WORLD_DISTRICTS.find((district) => district.id === id)?.name}
                aria-pressed={active}
                onClick={() => onSelectDistrict(id)}
                onKeyDown={(event) => activateOnKey(event, () => onSelectDistrict(id))}
              >
                <path d={districtAreas[id]} className="world-map-district-wash" />
                <g className="world-map-district-label" transform={`translate(${center.x} ${center.y})`}>
                  <rect x="-76" y="-26" width="152" height="54" rx="10" />
                  <text y="-3">{center.label}</text>
                  <text y="13" className="world-map-district-sub">{center.sub}</text>
                </g>
                <g className="world-map-active-pin" transform={`translate(${center.x + 61} ${center.y - 40})`} filter="url(#map-pin-shadow)">
                  <circle r={active ? 13 : 10} />
                  <path d="M-3 0 L0 -4 L3 0 L0 4Z" />
                </g>
              </g>
            );
          })}
          {placePins.map((place) => {
            const active = selectedPlaceId === place.id;
            return (
              <g
                key={place.id}
                className={"world-map-place-pin" + (active ? " is-active" : "")}
                role="button"
                tabIndex={0}
                aria-label={"Open " + place.short}
                aria-pressed={active}
                transform={`translate(${place.x} ${place.y})`}
                onClick={() => onSelectPlace(place.id)}
                onKeyDown={(event) => activateOnKey(event, () => onSelectPlace(place.id))}
              >
                <circle className="world-map-pin-halo" r={active ? 19 : 14} />
                <path className="world-map-pin-shape" d="M0 -13 C-9 -13 -13 -6 -13 1 C-13 10 0 21 0 21 S13 10 13 1 C13 -6 9 -13 0 -13Z" />
                <circle className="world-map-pin-core" cy="1" r="4" />
                {active && <g className="world-map-pin-label"><rect x="16" y="-12" width={place.short.length * 7 + 14} height="23" rx="7"/><text x="23" y="3">{place.short}</text></g>}
              </g>
            );
          })}
          <g className="world-map-water-label"><text x="342" y="392">THE WATERFRONT</text></g>
          <g className="world-map-map-note"><text x="24" y="396">A PLACE TO WANDER</text></g>
          <g className="world-map-map-compass"><circle cx="672" cy="34" r="17"/><path d="M672 21 L677 36 L672 32 L667 36Z"/><text x="672" y="58">N</text></g>
        </svg>
      </div>
      <div className="world-map-legend">
        <span><i className="map-legend-street" /> little streets</span>
        <span><i className="map-legend-park" /> green spaces</span>
        <span><i className="map-legend-water" /> waterfront</span>
      </div>
      <p className="world-map-hint">The map is an overview. Choose a neighborhood above, or tap a pin to open a place.</p>
    </section>
  );
}
