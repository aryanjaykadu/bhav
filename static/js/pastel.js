// Tiny inline vector badges keep the marketplace and motor tools available offline.
export function badgeArt(shop){
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 80" width="96" height="80">
    <ellipse cx="48" cy="71" rx="39" ry="5" fill="#213d42" opacity=".12"/>
    ${shop?`<rect x="17" y="23" width="62" height="48" rx="5" fill="#f8c08b"/>
    <rect x="23" y="26" width="50" height="28" rx="2" fill="#28574b"/>
    <path d="M9 27L19 8H77L87 27Z" fill="#eb805f"/>
    <path d="M25 27L31 8H43L40 27ZM56 27L53 8H65L71 27Z" fill="#fff9dd"/>
    ${[0,1,2,3,4].map(i=>`<path fill="${i%2?"#fff6de":"#dc634a"}" d="M${9+i*15.6} 26h15.6v3a7.8 7.8 0 0 1-15.6 0Z"/>`).join("")}
    <path fill="#b6e394" d="M28 53Q14 34 35 47Q32 28 43 40L46 54Z"/>
    <circle cx="55" cy="49" r="7" fill="#ffd364"/><circle cx="66" cy="50" r="6" fill="#f49775"/>
    <rect x="13" y="53" width="70" height="7" rx="3" fill="#ad5341"/>
    <rect x="30" y="63" width="36" height="4" rx="2" fill="#fff6de"/>`:
    `<rect x="16" y="64" width="62" height="7" rx="3" fill="#434170"/>
    <rect x="30" y="20" width="37" height="12" rx="4" fill="#6461a2"/>
    <rect x="23" y="27" width="61" height="38" rx="12" fill="#8986c8"/>
    <path d="M51 34h24M51 43h24M51 52h24" stroke="#504c83" stroke-width="4" stroke-linecap="round"/>
    <circle cx="30" cy="46" r="22" fill="#585389"/><circle cx="30" cy="46" r="16" fill="#dad8ff"/>
    <path d="M17 46h6l4-9 5 18 5-11 2 2h5" fill="none" stroke="#514886" stroke-width="3" stroke-linejoin="round"/>
    <path d="M69 17l5-9m4 14 9-6" stroke="#f29960" stroke-width="4" stroke-linecap="round"/>`}
  </svg>`;
}
