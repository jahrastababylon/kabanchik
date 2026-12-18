/* Wildsy — creatures (original vector art, drawn for Wildsy). viewBox 0 0 200 200, ground at y≈182.
   Animation hooks: .cr-breathe (whole body), .cr-blink (eyes), .cr-wag (tail), .cr-ear (ears), .cr-float (ultra). */
(function(){
  const eye = (x, y, r = 5) => `<g class="cr-blink" style="transform-origin:${x}px ${y}px"><ellipse cx="${x}" cy="${y}" rx="${r}" ry="${r * 1.2}" fill="#21160F"/><circle cx="${x + r * .35}" cy="${y - r * .45}" r="${r * .38}" fill="#fff"/></g>`;
  const shadow = (rx = 52) => `<ellipse cx="100" cy="183" rx="${rx}" ry="7" fill="#000" opacity=".16"/>`;
  const wrap = (inner, extra = '') => `<svg viewBox="0 0 200 200" xmlns="http://www.w3.org/2000/svg" class="cr"${extra}>${inner}</svg>`;

  const ART = {
    fox: () => wrap(`${shadow(56)}
      <g class="cr-wag" style="transform-origin:128px 168px">
        <path d="M122 172 C168 174 188 136 168 104 C160 92 146 96 150 110 C160 134 150 156 120 160 Z" fill="#E8772E"/>
        <path d="M168 104 C160 92 146 96 150 110 C154 114 158 110 163 108 Z" fill="#FFF4E6"/>
        <path d="M150 110 C152 104 158 100 166 102 C162 96 152 94 148 100 Z" fill="#FFF4E6"/></g>
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <path d="M68 178 C58 140 70 104 100 98 C130 104 142 140 132 178 Z" fill="#E8772E"/>
        <path d="M84 178 C79 146 88 120 100 114 C112 120 121 146 116 178 Z" fill="#FFF4E6"/>
        <rect x="84" y="148" width="11" height="32" rx="5.5" fill="#4A2A1C"/><rect x="105" y="148" width="11" height="32" rx="5.5" fill="#4A2A1C"/>
        <g class="cr-ear" style="transform-origin:76px 72px"><path d="M64 84 L60 34 L94 66 Z" fill="#E8772E"/><path d="M69 76 L67 48 L87 67 Z" fill="#5A2E1C"/></g>
        <g class="cr-ear" style="transform-origin:124px 72px"><path d="M136 84 L140 34 L106 66 Z" fill="#E8772E"/><path d="M131 76 L133 48 L113 67 Z" fill="#5A2E1C"/></g>
        <ellipse cx="100" cy="80" rx="40" ry="30" fill="#E8772E"/>
        <path d="M60 84 C72 106 88 116 100 116 C112 116 128 106 140 84 C126 96 112 99 100 99 C88 99 74 96 60 84 Z" fill="#FFF4E6"/>
        <path d="M100 99 C94 99 92 104 94 108 L100 116 L106 108 C108 104 106 99 100 99 Z" fill="#FFF4E6"/>
        <ellipse cx="100" cy="104" rx="6" ry="4.5" fill="#21160F"/>
        ${eye(84, 84)}${eye(116, 84)}</g>`),

    boar: () => wrap(`${shadow(66)}
      <g class="cr-wag" style="transform-origin:160px 120px"><path d="M158 118 C170 112 172 124 166 128 C162 131 168 136 172 132" stroke="#3B2A20" stroke-width="4" fill="none" stroke-linecap="round"/></g>
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <rect x="56" y="148" width="15" height="34" rx="7" fill="#3B2A20"/><rect x="132" y="148" width="15" height="34" rx="7" fill="#3B2A20"/>
        <ellipse cx="108" cy="126" rx="60" ry="40" fill="#6B4A35"/>
        <path d="M58 104 C80 82 130 80 160 102 C140 92 84 92 58 104 Z" fill="#3B2A20"/>
        <path d="M70 92 L74 80 L80 91 L86 78 L91 90 L98 77 L103 89 L110 77 L114 89 L121 79 L125 91 L132 82 L134 94" stroke="#3B2A20" stroke-width="5" fill="none" stroke-linejoin="round"/>
        <rect x="84" y="150" width="15" height="32" rx="7" fill="#4A3426"/><rect x="112" y="150" width="15" height="32" rx="7" fill="#4A3426"/>
        <g class="cr-ear" style="transform-origin:52px 96px"><path d="M44 104 L40 78 L62 96 Z" fill="#4A3426"/></g>
        <path d="M34 128 C30 106 44 92 62 92 C82 92 94 108 92 130 C90 150 74 160 58 160 C42 160 36 146 34 128 Z" fill="#7A563F"/>
        <ellipse cx="38" cy="140" rx="15" ry="13" fill="#C99A86"/><ellipse cx="34" cy="140" rx="3" ry="4" fill="#3B2A20"/><ellipse cx="43" cy="140" rx="3" ry="4" fill="#3B2A20"/>
        <path d="M50 150 C46 142 48 136 52 132" stroke="#FFF8EE" stroke-width="5" fill="none" stroke-linecap="round"/>
        ${eye(60, 116, 4.5)}${eye(78, 114, 4.5)}</g>`),

    hedgehog: () => wrap(`${shadow(58)}
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <ellipse cx="78" cy="176" rx="9" ry="6" fill="#5A4032"/><ellipse cx="124" cy="176" rx="9" ry="6" fill="#5A4032"/>
        <path d="M44 166 C36 120 66 82 112 82 C152 82 172 118 166 160 C164 172 150 178 130 178 L64 178 C52 178 46 174 44 166 Z" fill="#7A5A44"/>
        <g fill="#4A3426">${[[60,108],[74,94],[90,86],[108,84],[126,88],[142,98],[154,114],[160,132],[162,150],[70,128],[88,112],[106,104],[124,108],[140,122],[150,142],[84,140],[104,128],[122,134],[138,150]].map(([x,y]) => `<path d="M${x-6} ${y+6} L${x+2} ${y-12} L${x+8} ${y+6} Z" transform="rotate(${(x-110)/2} ${x} ${y})"/>`).join('')}</g>
        <path d="M40 162 C30 150 30 128 44 120 C60 112 86 124 98 148 C104 162 96 178 80 178 L58 178 C48 178 42 170 40 162 Z" fill="#E9D2B4"/>
        <path d="M44 122 C34 128 24 138 16 146 C14 150 18 154 22 152 C30 150 40 148 48 146 Z" fill="#E9D2B4"/>
        <circle cx="16" cy="149" r="5" fill="#21160F"/>
        <ellipse cx="62" cy="128" rx="6" ry="4" fill="#D2B392"/>
        ${eye(50, 136, 4)}
        <ellipse cx="64" cy="152" rx="7" ry="4" fill="#E7A79A" opacity=".55"/></g>`),

    hare: () => wrap(`${shadow(54)}
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <ellipse cx="138" cy="160" rx="10" ry="9" fill="#FFF8EE"/>
        <path d="M66 180 C56 146 68 112 98 104 C132 100 150 128 148 160 C147 172 140 180 128 180 Z" fill="#B08A63"/>
        <ellipse cx="128" cy="170" rx="26" ry="12" fill="#9A7652"/>
        <path d="M80 180 C76 156 86 130 100 126 C112 130 118 156 114 180 Z" fill="#F1E3CF"/>
        <rect x="82" y="156" width="10" height="26" rx="5" fill="#9A7652"/><rect x="100" y="156" width="10" height="26" rx="5" fill="#9A7652"/>
        <g class="cr-ear" style="transform-origin:84px 74px"><path d="M78 76 C66 50 66 14 76 10 C86 8 94 42 94 72 Z" fill="#B08A63"/><path d="M80 68 C74 48 74 24 78 20 C82 24 88 46 88 66 Z" fill="#E7B5A6"/><path d="M76 10 C70 12 68 20 69 26 C72 20 76 16 82 14 Z" fill="#2A1E16"/></g>
        <g class="cr-ear" style="transform-origin:112px 74px"><path d="M106 72 C106 42 116 8 126 12 C136 18 128 52 118 76 Z" fill="#B08A63"/><path d="M110 66 C112 46 118 24 122 22 C126 28 122 48 116 68 Z" fill="#E7B5A6"/><path d="M126 12 C132 16 132 24 130 28 C128 22 124 18 119 16 Z" fill="#2A1E16"/></g>
        <ellipse cx="98" cy="90" rx="32" ry="26" fill="#B08A63"/>
        <path d="M82 104 C88 112 108 112 114 104 C108 100 88 100 82 104 Z" fill="#F1E3CF"/>
        <path d="M94 98 L98 102 L102 98 Z" fill="#7A4A3A"/>
        ${eye(84, 86, 4.5)}${eye(112, 86, 4.5)}</g>`),

    squirrel: () => wrap(`${shadow(52)}
      <g class="cr-wag" style="transform-origin:122px 160px">
        <path d="M118 170 C158 172 184 140 176 100 C170 64 138 50 124 66 C112 80 128 92 140 90 C156 90 160 112 150 128 C140 144 122 148 112 150 Z" fill="#C8572A"/>
        <path d="M128 70 C140 58 162 66 170 86 C160 74 144 70 134 78 Z" fill="#E07A45"/></g>
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <path d="M70 180 C64 150 74 120 98 114 C122 112 134 140 130 166 C129 174 124 180 116 180 Z" fill="#C8572A"/>
        <path d="M84 180 C80 158 88 136 100 132 C110 136 116 158 112 180 Z" fill="#FFF1DE"/>
        <ellipse cx="96" cy="146" rx="13" ry="9" fill="#8A5A34"/><path d="M90 140 C94 134 100 134 104 140" stroke="#5A3A20" stroke-width="3" fill="none"/>
        <ellipse cx="86" cy="148" rx="6" ry="5" fill="#C8572A"/><ellipse cx="106" cy="148" rx="6" ry="5" fill="#C8572A"/>
        <g class="cr-ear" style="transform-origin:82px 76px"><path d="M74 82 L76 48 L94 74 Z" fill="#C8572A"/><path d="M76 50 L72 38 L80 46 Z" fill="#8A3A1A"/></g>
        <g class="cr-ear" style="transform-origin:114px 76px"><path d="M122 82 L120 48 L104 74 Z" fill="#C8572A"/><path d="M120 50 L124 38 L116 46 Z" fill="#8A3A1A"/></g>
        <ellipse cx="98" cy="96" rx="30" ry="26" fill="#C8572A"/>
        <path d="M78 104 C84 118 112 118 118 104 C110 110 86 110 78 104 Z" fill="#FFF1DE"/>
        <ellipse cx="98" cy="106" rx="4" ry="3" fill="#21160F"/>
        ${eye(86, 94, 4.5)}${eye(110, 94, 4.5)}</g>`),

    deer: () => wrap(`${shadow(50)}
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <rect x="74" y="130" width="8" height="52" rx="4" fill="#8A5634"/><rect x="118" y="130" width="8" height="52" rx="4" fill="#8A5634"/>
        <ellipse cx="102" cy="128" rx="40" ry="24" fill="#B9784A"/>
        <rect x="86" y="134" width="9" height="48" rx="4.5" fill="#A36A40"/><rect x="106" y="134" width="9" height="48" rx="4.5" fill="#A36A40"/>
        <path d="M80 118 C78 98 82 82 88 76 L104 78 C104 92 100 108 98 122 Z" fill="#B9784A"/>
        <path d="M86 112 C88 100 92 92 96 88 C96 100 94 110 92 116 Z" fill="#F4E6D2"/>
        <path d="M80 44 L78 22 M78 32 L70 26 M80 44 L86 26 M84 34 L92 30" stroke="#6B4A2A" stroke-width="4" stroke-linecap="round" fill="none"/>
        <path d="M108 44 L110 22 M110 32 L118 26 M108 44 L102 26 M104 34 L96 30" stroke="#6B4A2A" stroke-width="4" stroke-linecap="round" fill="none"/>
        <g class="cr-ear" style="transform-origin:72px 56px"><path d="M74 56 C60 54 50 46 50 40 C58 38 70 44 78 52 Z" fill="#B9784A"/><path d="M72 53 C62 51 56 46 56 43 C62 43 70 47 75 51 Z" fill="#E8C3A8"/></g>
        <g class="cr-ear" style="transform-origin:114px 56px"><path d="M114 56 C128 54 138 46 138 40 C130 38 118 44 110 52 Z" fill="#B9784A"/><path d="M116 53 C126 51 132 46 132 43 C126 43 118 47 113 51 Z" fill="#E8C3A8"/></g>
        <path d="M76 58 C76 46 86 40 94 40 C102 40 112 46 112 58 C112 74 104 88 94 90 C84 88 76 74 76 58 Z" fill="#B9784A"/>
        <ellipse cx="94" cy="84" rx="6.5" ry="4.5" fill="#2A1E16"/><path d="M87 76 C90 79 98 79 101 76" stroke="#F4E6D2" stroke-width="3" fill="none"/>
        ${eye(85, 62, 4.5)}${eye(103, 62, 4.5)}</g>`),

    badger: () => wrap(`${shadow(62)}
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <rect x="62" y="150" width="14" height="32" rx="7" fill="#2A2A2A"/><rect x="126" y="150" width="14" height="32" rx="7" fill="#2A2A2A"/>
        <path d="M54 150 C50 120 76 100 110 100 C146 100 166 122 162 150 C160 164 146 170 128 170 L80 170 C64 170 56 162 54 150 Z" fill="#8E8E8E"/>
        <path d="M76 110 C96 102 130 102 150 114 C130 108 96 108 76 110 Z" fill="#6E6E6E"/>
        <rect x="84" y="154" width="14" height="28" rx="7" fill="#2A2A2A"/><rect x="108" y="154" width="14" height="28" rx="7" fill="#2A2A2A"/>
        <path d="M26 138 C24 112 40 96 62 96 C80 96 92 112 90 134 C88 152 72 162 54 162 C36 162 28 152 26 138 Z" fill="#F7F7F2"/>
        <path d="M40 100 C34 116 34 136 40 150 C44 136 48 118 52 98 Z" fill="#222"/><path d="M72 98 C78 116 78 136 72 152 C68 136 64 118 60 96 Z" fill="#222"/>
        <ellipse cx="56" cy="156" rx="8" ry="6" fill="#222"/>
        <g class="cr-ear" style="transform-origin:34px 102px"><ellipse cx="32" cy="104" rx="8" ry="7" fill="#F7F7F2"/></g>
        <g class="cr-ear" style="transform-origin:80px 102px"><ellipse cx="82" cy="104" rx="8" ry="7" fill="#F7F7F2"/></g>
        ${eye(46, 126, 3.8)}${eye(66, 126, 3.8)}</g>`),

    owl: () => wrap(`${shadow(46)}
      <rect x="30" y="170" width="140" height="10" rx="5" fill="#6B4A2A"/><path d="M150 170 L170 156" stroke="#6B4A2A" stroke-width="6" stroke-linecap="round"/>
      <g class="cr-breathe" style="transform-origin:100px 176px">
        <path d="M58 166 C50 130 56 90 100 86 C144 90 150 130 142 166 C130 176 70 176 58 166 Z" fill="#8A5A3A"/>
        <path d="M76 168 C70 140 80 116 100 112 C120 116 130 140 124 168 Z" fill="#D8B48A"/>
        <g fill="#8A5A3A" opacity=".7">${[[90,130],[110,130],[100,142],[88,152],[112,152],[100,162]].map(([x,y]) => `<path d="M${x-5} ${y} Q${x} ${y+7} ${x+5} ${y}" stroke="#8A5A3A" stroke-width="2.5" fill="none"/>`).join('')}</g>
        <path d="M56 140 C48 120 56 100 66 96 C70 116 70 140 64 160 Z" fill="#6E452B"/><path d="M144 140 C152 120 144 100 134 96 C130 116 130 140 136 160 Z" fill="#6E452B"/>
        <path d="M60 70 C60 44 80 34 100 34 C120 34 140 44 140 70 C140 96 122 108 100 108 C78 108 60 96 60 70 Z" fill="#8A5A3A"/>
        <g class="cr-ear"><path d="M64 52 L60 34 L76 44 Z" fill="#6E452B"/><path d="M136 52 L140 34 L124 44 Z" fill="#6E452B"/></g>
        <ellipse cx="84" cy="72" rx="17" ry="18" fill="#E9CFA6"/><ellipse cx="116" cy="72" rx="17" ry="18" fill="#E9CFA6"/>
        ${eye(84, 72, 7.5)}${eye(116, 72, 7.5)}
        <path d="M96 84 L100 96 L104 84 Z" fill="#E0A21F"/>
        <ellipse cx="88" cy="172" rx="7" ry="4" fill="#E0A21F"/><ellipse cx="112" cy="172" rx="7" ry="4" fill="#E0A21F"/></g>`),

    heron: () => wrap(`${shadow(40)}
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <path d="M98 128 L94 182 M112 128 L116 182" stroke="#C9A24A" stroke-width="4" stroke-linecap="round"/>
        <path d="M88 182 L98 182 M110 182 L122 182" stroke="#C9A24A" stroke-width="3" stroke-linecap="round"/>
        <path d="M66 112 C70 92 92 84 114 88 C140 94 156 112 168 136 C150 130 136 128 120 130 C100 134 74 130 66 112 Z" fill="#9AA8B5"/>
        <path d="M120 106 C138 112 152 124 166 136 C150 126 134 120 118 116 Z" fill="#6E7C8A"/>
        <path d="M84 96 C78 80 70 66 74 52 C78 40 92 36 96 46" stroke="#C9D3DC" stroke-width="13" fill="none" stroke-linecap="round"/>
        <path d="M84 96 C80 86 76 76 76 66" stroke="#2A2E33" stroke-width="2.5" fill="none" stroke-dasharray="3 5"/>
        <ellipse cx="96" cy="42" rx="15" ry="12" fill="#E7ECF0"/>
        <path d="M90 34 C100 30 112 30 122 28 C112 34 102 38 92 40 Z" fill="#2A2E33"/>
        <path d="M108 44 L148 48 L108 50 Z" fill="#E0A21F"/>
        ${eye(100, 41, 3.2)}</g>`),

    beaver: () => wrap(`${shadow(58)}
      <g class="cr-wag" style="transform-origin:126px 170px">
        <ellipse cx="150" cy="172" rx="34" ry="11" fill="#3B2A20"/>
        <path d="M126 168 L174 168 M132 174 L170 176 M140 164 L140 180 M152 162 L152 182 M164 164 L164 180" stroke="#5A4232" stroke-width="2"/></g>
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <path d="M60 178 C50 140 64 104 100 100 C136 104 150 140 140 178 Z" fill="#7A4E2D"/>
        <path d="M78 178 C74 150 86 128 100 124 C114 128 126 150 122 178 Z" fill="#A27149"/>
        <ellipse cx="84" cy="150" rx="8" ry="6" fill="#3B2A20"/><ellipse cx="116" cy="150" rx="8" ry="6" fill="#3B2A20"/>
        <ellipse cx="82" cy="178" rx="12" ry="5" fill="#3B2A20"/><ellipse cx="118" cy="178" rx="12" ry="5" fill="#3B2A20"/>
        <g class="cr-ear"><circle cx="70" cy="70" r="8" fill="#5A3A22"/><circle cx="130" cy="70" r="8" fill="#5A3A22"/></g>
        <ellipse cx="100" cy="88" rx="36" ry="28" fill="#7A4E2D"/>
        <ellipse cx="100" cy="100" rx="17" ry="12" fill="#A27149"/>
        <ellipse cx="100" cy="94" rx="7" ry="5" fill="#21160F"/>
        <rect x="93" y="104" width="7" height="11" rx="1.5" fill="#F2A13A"/><rect x="100.5" y="104" width="7" height="11" rx="1.5" fill="#F2A13A"/>
        <path d="M84 98 L70 96 M84 102 L70 104 M116 98 L130 96 M116 102 L130 104" stroke="#3B2A20" stroke-width="1.5"/>
        ${eye(86, 82, 4.5)}${eye(114, 82, 4.5)}</g>`),

    unicorn: () => wrap(`<defs><linearGradient id="uMane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF8FB8"/><stop offset=".35" stop-color="#FFD36E"/><stop offset=".65" stop-color="#7FE0C3"/><stop offset="1" stop-color="#8FA8FF"/></linearGradient>
        <linearGradient id="uHorn" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#E8B923"/><stop offset="1" stop-color="#FFF3B0"/></linearGradient>
        <linearGradient id="uBody" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E9E2F7"/></linearGradient></defs>
      ${shadow(56)}
      <g class="cr-float" style="transform-origin:100px 182px">
      <g class="cr-wag" style="transform-origin:150px 116px"><path d="M148 112 C178 112 190 144 176 174 C170 152 160 138 144 128 Z" fill="url(#uMane)"/></g>
      <g class="cr-breathe" style="transform-origin:100px 182px" stroke="#CDBFE6" stroke-width="2">
        <rect x="68" y="128" width="12" height="52" rx="6" fill="#E3DAF3"/><rect x="136" y="128" width="12" height="52" rx="6" fill="#E3DAF3"/>
        <ellipse cx="108" cy="122" rx="48" ry="28" fill="url(#uBody)"/>
        <rect x="88" y="134" width="12" height="48" rx="6" fill="url(#uBody)"/><rect x="118" y="134" width="12" height="48" rx="6" fill="url(#uBody)"/>
        <rect x="88" y="174" width="12" height="8" rx="3" fill="#C9B6E8"/><rect x="118" y="174" width="12" height="8" rx="3" fill="#C9B6E8"/>
        <path d="M68 118 C62 98 64 78 74 66 L96 74 C96 92 92 106 88 120 Z" fill="url(#uBody)"/>
        <path d="M46 64 C46 48 58 38 74 38 C90 38 98 50 96 64 C94 76 86 82 76 84 L58 94 C46 98 38 90 40 80 C42 74 44 70 46 64 Z" fill="url(#uBody)"/>
        <ellipse cx="48" cy="86" rx="11" ry="9" fill="#F7E8F5"/></g>
      <circle cx="44" cy="86" r="2" fill="#B49AC0"/>
      <path d="M86 44 C104 46 112 70 104 98 C100 114 92 122 86 124 C94 104 96 84 84 66 Z" fill="url(#uMane)"/>
      <path d="M70 40 C78 30 92 32 98 42 C90 40 82 44 76 50 C74 46 72 44 70 40 Z" fill="url(#uMane)"/>
      <path d="M72 38 L80 4 L84 40 Z" fill="url(#uHorn)"/><path d="M74 30 L82 27 M76 21 L82 18 M78 12 L82 10" stroke="#D49A14" stroke-width="1.6"/>
      <g class="cr-ear" style="transform-origin:88px 42px"><path d="M84 44 L96 24 L94 50 Z" fill="#FFFFFF" stroke="#CDBFE6" stroke-width="2"/></g>
      ${eye(66, 60, 4.8)}
      <ellipse cx="60" cy="70" rx="6" ry="3.5" fill="#FFB8CF" opacity=".75"/>
      <g class="cr-spark" fill="#FFD36E"><path d="M152 56 l3 8 l8 3 l-8 3 l-3 8 l-3 -8 l-8 -3 l8 -3 Z"/><path d="M30 120 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z"/><path d="M170 92 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2 Z"/></g></g>`),

    spirit_moose: () => wrap(`<defs><radialGradient id="smGlow" cx=".5" cy=".5" r=".6"><stop offset="0" stop-color="#F0FFFF" stop-opacity=".98"/><stop offset=".55" stop-color="#9BEBFF" stop-opacity=".82"/><stop offset="1" stop-color="#4FB8FF" stop-opacity=".45"/></radialGradient>
        <filter id="smBlur" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter></defs>
      <ellipse cx="104" cy="183" rx="62" ry="8" fill="#7FE6FF" opacity=".35"/>
      <g class="cr-float" style="transform-origin:100px 182px" filter="url(#smBlur)">
      <g class="cr-breathe" style="transform-origin:100px 182px">
        <path d="M86 140 L84 180 M100 142 L102 180 M144 136 L142 180 M158 132 L162 180" stroke="#BFF4FF" stroke-width="10" stroke-linecap="round" opacity=".9"/>
        <path d="M74 118 C74 96 96 82 124 84 C152 86 172 100 170 122 C168 142 150 148 122 148 C94 148 74 140 74 118 Z" fill="url(#smGlow)"/>
        <path d="M78 102 C84 92 100 84 112 86 C104 94 94 98 86 106 Z" fill="#E6FFFF" opacity=".8"/>
        <path d="M84 118 C76 102 68 90 64 80 L82 70 C90 84 96 100 98 114 Z" fill="url(#smGlow)"/>
        <path d="M66 62 C78 58 88 66 86 80 C84 92 70 96 58 104 C48 110 30 108 24 100 C18 92 22 82 32 78 C44 74 54 66 66 62 Z" fill="url(#smGlow)"/>
        <path d="M60 102 C58 116 62 124 68 122 C70 116 68 108 66 100 Z" fill="url(#smGlow)"/>
        <ellipse cx="26" cy="94" rx="3" ry="2.4" fill="#2A6F96" opacity=".6"/>
        <path d="M64 60 C56 46 42 44 32 48 L26 36 L34 40 L32 28 L40 36 L42 24 L48 34 L52 24 L56 36 L62 32 L64 46 Z" fill="#E6FFFF" opacity=".95"/>
        <path d="M74 60 C80 44 96 38 108 40 L112 28 L114 38 L122 30 L120 42 L128 38 L124 48 C112 50 94 54 80 66 Z" fill="#E6FFFF" opacity=".95"/>
        <g class="cr-ear" style="transform-origin:74px 64px"><path d="M74 64 C80 58 88 58 92 62 C86 66 80 68 74 66 Z" fill="#CFF8FF"/></g>
        ${eye(56, 76, 3.8)}</g>
      <g class="cr-spark" fill="#E6FFFF">${[[166,64],[34,140],[182,118],[130,52],[100,168],[18,64]].map(([x,y], i) => `<circle cx="${x}" cy="${y}" r="${2 + i % 3}" opacity=".85"/>`).join('')}</g></g>`),
  };

  // Gatunki gry: id → [pl, en, de, it], rzadkość bazowa, pora (day|night|any), waga pojawiania, gatunek z mapy (name_pl) dla kart z prawdziwych obserwacji
  const SPECIES = [
    { id:'fox',          n:['Lis','Fox','Fuchs','Volpe'],                          w:14, time:'any',   real:['Lis'] },
    { id:'boar',         n:['Dzik','Wild boar','Wildschwein','Cinghiale'],         w:12, time:'any',   real:['Dzik'] },
    { id:'hedgehog',     n:['Jeż','Hedgehog','Igel','Riccio'],                     w:12, time:'night', real:['Jeż'] },
    { id:'hare',         n:['Zając','Hare','Hase','Lepre'],                        w:11, time:'any',   real:['Zając'] },
    { id:'squirrel',     n:['Wiewiórka','Red squirrel','Eichhörnchen','Scoiattolo'], w:16, time:'day', real:['Wiewiórka'] },
    { id:'deer',         n:['Sarna','Roe deer','Reh','Capriolo'],                  w:9,  time:'any',   real:['Sarna','Jeleń'] },
    { id:'badger',       n:['Borsuk','Badger','Dachs','Tasso'],                    w:6,  time:'night', real:['Borsuk'] },
    { id:'owl',          n:['Puszczyk','Tawny owl','Waldkauz','Allocco'],          w:6,  time:'night', real:['Puszczyk','Sowa','Sowa uszata','Pójdźka'] },
    { id:'heron',        n:['Czapla','Grey heron','Graureiher','Airone'],          w:7,  time:'day',   real:['Czapla siwa','Czapla'] },
    { id:'beaver',       n:['Bóbr','Beaver','Biber','Castoro'],                    w:6,  time:'any',   real:['Bóbr'] },
    { id:'unicorn',      n:['Jednorożec','Unicorn','Einhorn','Unicorno'],          w:0.35, time:'any', ultra:true },
    { id:'spirit_moose', n:['Łoś Duch','Spirit Moose','Geisterelch','Alce Spirito'], w:0.35, time:'night', ultra:true },
  ];
  const TIERS = ['common', 'silver', 'gold', 'ultra'];

  window.CREATURES = { ART, SPECIES, TIERS, svg:id => (ART[id] || ART.fox)() };
})();
