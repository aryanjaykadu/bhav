// Reuse the field app's illustration for GitHub.
import {writeFileSync,readFileSync} from "node:fs";
import {landscape} from "../static/js/landscape.js";
const scene=landscape().replace('width="100%" height="100%"','x="480" y="-41" width="820" height="492"');
const mark=readFileSync(new URL("../static/brand/mark.svg",import.meta.url),"utf8").replace("<svg ", '<svg x="54" y="32" width="86" height="86" ');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="410" viewBox="0 0 1280 410">
<title>Bhav · भाव — Know what comes home</title>
<defs><clipPath id="frame"><rect width="1280" height="410" rx="36"/></clipPath></defs>
<g clip-path="url(#frame)">
<rect width="1280" height="410" fill="#022e2b"/>
${scene}
<g font-family="Inter,Segoe UI,Arial,sans-serif">
${mark}
<text x="158" y="83" fill="#c9f998" font-weight="700" font-size="20" letter-spacing="4">UTTAR PRADESH  /  INDIA</text>
<text x="68" y="222" fill="white" font-size="132" font-weight="750" letter-spacing="-6">Bhav</text>
<text x="416" y="220" fill="#d4f3ba" font-size="86" font-weight="600">भाव</text>
<text x="75" y="302" fill="white" font-size="38" font-weight="600" letter-spacing="-1">What will I take home?</text>
<text x="76" y="350" fill="#b6d7ca" font-size="23">Compare markets after freight, labour and fees</text>
</g></g></svg>`;
writeFileSync(new URL("../docs/img/bhav.svg",import.meta.url),svg);

// Self-contained navigation artwork for GitHub light and dark themes.
const links = [
  ["launch",176,"Launch demo","#144e43","#ffffff","M8 5L19 12L8 19Z"],
  ["hindi",148,"हिंदी में देखें","#d9f2e2","#15493c","M5 12H19M13 6L19 12L13 18"],
  ["guide",192,"90-second tour","#fce7ce","#5d3a22","M20 13A8 8 0 1 1 4 13A8 8 0 1 1 20 13ZM12 9V13L15 15M10 2H14"],
  ["kit",166,"Evaluation ZIP","#e9e6fc","#413a6b","M12 3V15M7 10L12 15L17 10M4 16V20H20V16"]
];
for(const [name,width,label,bg,ink,path] of links){
  const button=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="46" viewBox="0 0 ${width} 46" role="img">
<title>${label}</title>
<rect x="1" y="1" width="${width-2}" height="44" rx="14" fill="${bg}" stroke="#719689" stroke-opacity=".22"/>
<path d="${path}" transform="translate(14 11)" stroke="${ink}" fill="${name==="launch"?ink:"none"}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
<text x="${(width+26)/2}" y="29" text-anchor="middle" font-family="Segoe UI,Arial,sans-serif" font-size="16" font-weight="600" fill="${ink}">${label}</text>
</svg>
`;
  writeFileSync(new URL("../docs/img/"+name+".svg",import.meta.url),button);
}
