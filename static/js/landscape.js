// Original vector artwork shared by the native and HTML cards.
export function landscape(){
  const trees=[[302,185,1],[318,184,.75],[280,193,.54],[458,164,1.22],[477,164,.86],[246,193,.68]];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 500 300" preserveAspectRatio="none">
  <defs>
    <linearGradient id="skyB" x2="0" y2="1"><stop stop-color="#19545a"/><stop offset=".38" stop-color="#91b8a0"/><stop offset=".64" stop-color="#ffce80"/></linearGradient>
    <linearGradient id="veilB"><stop stop-color="#022e2b"/><stop offset=".46" stop-color="#073632" stop-opacity=".91"/><stop offset="1" stop-color="#073632" stop-opacity="0"/></linearGradient>
    <linearGradient id="fieldB" x2=".8" y2=".25"><stop stop-color="#24714e"/><stop offset="1" stop-color="#d6dc78"/></linearGradient>
    <radialGradient id="glowB"><stop stop-color="#fff1a3"/><stop offset="1" stop-color="#ffb559" stop-opacity="0"/></radialGradient>
  </defs>
  <path fill="url(#skyB)" d="M0 0h500v300H0z"/>
  <circle cx="408" cy="120" r="106" fill="url(#glowB)"/>
  <circle cx="408" cy="120" r="37" fill="#fff7c0"/>
  <path fill="#fff6c4" opacity=".55" d="M306 117l48-3 29 3zM399 133l73-4 28 4zM315 94l34-2 9 2z"/>
  <path fill="none" stroke="#173f39" stroke-width="2.1" stroke-linecap="round" d="M339 78q7-1 10 4 2-6 9-8M362 62q5 0 7 3 2-4 7-5M327 57q4 0 6 3 2-4 6-4"/>
  <path fill="#98a47c" d="M0 143Q180 91 289 148Q319 134 359 157L425 141 451 145 500 119V300H0Z"/>
  <path fill="#537f68" d="M0 135Q235 98 377 176Q421 144 500 149V300H0Z"/>
  <path fill="#2c6652" d="M0 189Q214 128 363 185Q423 175 500 151V300H0Z"/>
  <path fill="#e2ce75" d="M0 190Q268 207 500 164V300H0Z"/>
  <path fill="#9eb553" d="M0 215Q263 183 500 183V300H0Z"/>
  <g transform="translate(354 154)"><path fill="#fff0b7" d="M0 16L12 4l14 12v17H0Z"/><path fill="#cc8752" d="M26 16h31v17H26z"/><path fill="#97442f" d="M-5 18L11 1h33l18 17H24L11 6 0 18Z"/><path fill="#254438" d="M9 20h8v13H9zM33 21h6v7h-6zM46 21h6v7h-6z"/></g>
  ${trees.map(([x,y,s])=>`<g transform="translate(${x} ${y}) scale(${s})"><path fill="#133f33" d="M-2 3v-18h4V3z"/><path fill="#195240" d="M0-53C-7-45-16-5 0-6 15-7 7-44 0-53"/><path fill="#47804e" d="M0-53Q2-28 0-8Q15-8 0-53"/></g>`).join("")}
  <path fill="url(#fieldB)" d="M0 231Q185 164 500 201V300H0Z"/>
  <path fill="#43814a" d="M0 188Q262 196 500 246V300H0Z"/>
  <path fill="#175842" d="M500 194Q245 220 110 300H500Z"/>
  ${Array.from({length:10},(_,i)=>`<path d="M500 ${196+i*5} Q${340+17*i} ${218+i*6} ${136+i*39} 300h22 Q${356+16*i} ${218+i*6} 500 ${198+i*5}Z" fill="${i%2?"#69a550":"#afca60"}"/>`).join("")}
  <path fill="#0c4737" d="M0 228Q150 205 385 300H0Z"/>
  <path fill="url(#veilB)" d="M0 0h500v300H0z"/>
  </svg>`;
}
