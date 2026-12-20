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
<text x="76" y="350" fill="#b6d7ca" font-size="24">Offline tools for the farm and the mandi</text>
</g></g></svg>`;
writeFileSync(new URL("../docs/img/bhav.svg",import.meta.url),svg);
