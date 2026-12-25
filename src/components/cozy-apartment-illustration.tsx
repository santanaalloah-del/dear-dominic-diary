export function CozyApartmentIllustration({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 900 560"
      preserveAspectRatio="xMidYMid slice"
      role="img"
      aria-label="A warm, hand-drawn cozy apartment living room"
    >
      <defs>
        <linearGradient id="cozy-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f5e2d2" />
          <stop offset="1" stopColor="#e8c9b6" />
        </linearGradient>
        <linearGradient id="cozy-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#c4d8d1" />
          <stop offset="1" stopColor="#f4d9b6" />
        </linearGradient>
        <linearGradient id="cozy-floor" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#c99b7b" />
          <stop offset="1" stopColor="#a9785f" />
        </linearGradient>
        <filter id="cozy-soft-shadow" x="-30%" y="-30%" width="160%" height="170%">
          <feGaussianBlur stdDeviation="9" />
        </filter>
      </defs>

      <rect width="900" height="560" fill="url(#cozy-wall)" />
      <path d="M0 398 Q225 378 450 398 T900 392 V560 H0Z" fill="url(#cozy-floor)" />
      <path d="M0 414 Q220 395 450 414 T900 407" fill="none" stroke="#8d634f" strokeOpacity=".25" strokeWidth="4" />
      <path d="M90 455 H810 M40 510 H860" stroke="#875e4c" strokeOpacity=".18" strokeWidth="3" />

      <rect x="76" y="56" width="286" height="250" rx="18" fill="#f8ebdd" stroke="#8d6257" strokeWidth="9" />
      <rect x="94" y="74" width="250" height="214" rx="8" fill="url(#cozy-window)" />
      <circle cx="284" cy="125" r="31" fill="#f2bf79" />
      <path d="M94 220 Q160 158 222 218 T344 204 V288 H94Z" fill="#a9bba2" />
      <path d="M94 246 Q155 207 214 244 T344 231 V288 H94Z" fill="#839b82" />
      <path d="M219 74 V288 M94 183 H344" stroke="#f8ebdd" strokeWidth="11" />
      <path d="M64 48 Q36 165 65 315 L94 304 V56Z M362 56 L390 45 Q408 176 382 315 L344 304 V56Z" fill="#b77c83" stroke="#8d6257" strokeWidth="4" />
      <path d="M68 55 Q88 72 94 100 M386 58 Q364 76 344 100" fill="none" stroke="#e7b9b2" strokeWidth="8" strokeLinecap="round" />

      <rect x="430" y="70" width="190" height="122" rx="8" fill="#f5e8d9" stroke="#936c5a" strokeWidth="7" />
      <rect x="444" y="84" width="162" height="94" rx="3" fill="#d9c3a9" />
      <path d="M462 159 Q494 110 520 144 Q548 103 590 157" fill="none" stroke="#8e9b7c" strokeWidth="7" strokeLinecap="round" />
      <circle cx="520" cy="112" r="13" fill="#d78f83" />
      <path d="M520 94 V82 M502 112 H490 M538 112 H550" stroke="#d78f83" strokeWidth="4" strokeLinecap="round" />

      <ellipse cx="455" cy="442" rx="258" ry="42" fill="#765449" opacity=".22" filter="url(#cozy-soft-shadow)" />
      <ellipse cx="455" cy="435" rx="245" ry="46" fill="#d8b5a1" stroke="#956c60" strokeWidth="5" />
      <path d="M240 434 Q455 392 670 434" fill="none" stroke="#f1d7c6" strokeWidth="5" strokeDasharray="8 10" />

      <path d="M255 286 Q270 248 316 246 H584 Q632 248 649 286 L665 385 Q663 412 631 412 H271 Q239 412 238 385Z" fill="#9b6b67" stroke="#704c4b" strokeWidth="7" />
      <path d="M278 281 Q294 264 324 264 H577 Q607 264 625 284 L633 347 H270Z" fill="#b9807a" stroke="#704c4b" strokeWidth="5" />
      <path d="M270 346 H634 L648 386 Q649 402 627 402 H279 Q255 402 256 384Z" fill="#c38e83" stroke="#704c4b" strokeWidth="5" />
      <path d="M239 313 Q218 300 214 335 L216 389 Q219 409 248 409 H270 L270 325Z M645 313 Q670 300 675 335 L673 389 Q670 409 641 409 H624 L624 325Z" fill="#a87370" stroke="#704c4b" strokeWidth="6" />
      <rect x="314" y="280" width="96" height="78" rx="18" fill="#e6c4ad" stroke="#875c58" strokeWidth="4" transform="rotate(-7 362 319)" />
      <rect x="495" y="279" width="94" height="80" rx="18" fill="#d4b58f" stroke="#875c58" strokeWidth="4" transform="rotate(7 542 319)" />
      <path d="M361 291 Q378 313 360 345 M543 290 Q522 314 544 346" fill="none" stroke="#b77d79" strokeWidth="4" strokeLinecap="round" />

      <rect x="361" y="383" width="195" height="17" rx="8" fill="#8b5e4d" />
      <path d="M379 400 L368 455 M538 400 L550 455" stroke="#765043" strokeWidth="9" strokeLinecap="round" />
      <rect x="418" y="363" width="64" height="20" rx="7" fill="#e9d4b9" stroke="#936b58" strokeWidth="3" />
      <path d="M432 359 Q450 337 468 359" fill="none" stroke="#9a6d60" strokeWidth="4" />
      <path d="M450 349 Q440 333 452 324 Q464 334 450 349Z" fill="#8da07f" />

      <rect x="708" y="124" width="128" height="248" rx="9" fill="#9c705a" stroke="#704d40" strokeWidth="7" />
      <path d="M724 202 H820 M724 280 H820" stroke="#704d40" strokeWidth="7" />
      <rect x="726" y="144" width="26" height="47" rx="4" fill="#d69c7c" />
      <rect x="760" y="135" width="22" height="56" rx="4" fill="#e6c7a5" />
      <rect x="790" y="151" width="29" height="40" rx="4" fill="#9eaaa0" />
      <rect x="730" y="220" width="35" height="51" rx="4" fill="#e6b8ad" />
      <rect x="773" y="230" width="42" height="41" rx="4" fill="#d8c49f" />
      <rect x="729" y="299" width="87" height="15" rx="6" fill="#d7b28e" />
      <path d="M754 124 Q746 91 773 82 Q800 93 790 124" fill="#849878" stroke="#63775f" strokeWidth="4" />
      <path d="M770 122 Q786 76 812 87 Q812 112 770 122Z" fill="#a4b18c" stroke="#63775f" strokeWidth="3" />

      <path d="M692 259 V373 M671 259 H713" stroke="#765447" strokeWidth="8" strokeLinecap="round" />
      <path d="M652 258 Q692 199 732 258Z" fill="#e9c89e" stroke="#8c6655" strokeWidth="5" />
      <path d="M667 254 Q692 229 717 254" fill="none" stroke="#f4e1c7" strokeWidth="5" />

      <path d="M112 384 Q102 349 119 329 Q137 342 132 382 M136 386 Q137 340 161 322 Q177 347 155 389 M103 388 Q77 361 83 339 Q109 339 120 385" fill="#82977b" stroke="#5e775e" strokeWidth="4" />
      <path d="M89 388 H160 L151 431 H100Z" fill="#c58b79" stroke="#875b51" strokeWidth="5" />
      <path d="M100 399 Q124 408 150 399" fill="none" stroke="#e8b9a8" strokeWidth="4" />

      <path d="M172 485 Q198 463 228 483 L245 509 H151Z" fill="#a8786d" stroke="#734e49" strokeWidth="4" />
      <path d="M175 481 Q187 453 207 464 Q224 452 238 479" fill="#d9b7a0" stroke="#734e49" strokeWidth="4" />
      <path d="M193 470 L199 459 L206 470 M220 470 L227 459 L232 473" fill="none" stroke="#734e49" strokeWidth="4" strokeLinecap="round" />
      <circle cx="202" cy="478" r="3.5" fill="#543f3c" />
      <circle cx="225" cy="478" r="3.5" fill="#543f3c" />
      <path d="M209 488 Q214 494 220 488" fill="none" stroke="#734e49" strokeWidth="3" strokeLinecap="round" />

      <path d="M0 0 H900 V560 H0Z" fill="none" stroke="#765247" strokeOpacity=".12" strokeWidth="12" />
    </svg>
  );
}