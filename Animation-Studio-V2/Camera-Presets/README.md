# Camera Presets · 52 galaw para sa Three.js

Para sa storytelling, basahin muna ang [gabay sa pagpili ng shot](STORY-CAMERA.md). Itapat ang [camera plan ng user](../AI/CAMERA-PLAN.md) sa voice-over. Hindi kailangan ng reference video. Sa studio, gamitin ang Episode-Flow para kasama ang automatic framing at build checks.

Para sa buong episode, magsimula sa [workflow v32](../AI/START-HERE.md). Para sa hiwalay na camera pack, ibigay ang [Camera-Kit.mjs](Camera-Kit.mjs), [CAMERA-MOVES.md](CAMERA-MOVES.md) at [PROMPT-PARA-SA-AGENT.txt](PROMPT-PARA-SA-AGENT.txt). Iisang module lang ang kailangang idagdag sa app na gumagamit ng Three.js. Walang kasamang environment, cast, lighting preset o prop library.

**Para makita ang galaw** — Buksan ang [Camera-Lab.html](Camera-Lab.html) sa browser na may WebGL 2. Pumili ng preset, haba at format. Pindutin ang **Simulan**, i-drag ang oras at gamitin ang **Kopyahin ang code**. Kung hinaharang ng browser ang clipboard, pindutin ang Ctrl+C o ⌘C pagkatapos mapili ang text. Naka-embed ang mga dependency ng preview.

Ang mga marka at grid ay pangsukat lang sa lab. I-click ang **Grid** para itago ang mga guhit. Transparent ang bakanteng bahagi ng PNG. Walang lab markers sa camera module.

## Mabilis na halimbawa

```js
import {movement} from './Camera-Kit.mjs';

const shot = movement('follow', {duration: 6, portrait: .45});

export function getCamera(t, width, height, subjectRoot) {
  return shot.at(t, width / height, subjectRoot);
}
```

I-update muna ang posisyon ng subject para sa oras na t sa segundo. Ipasa ang camera sa sariling render loop. Ang anchor ay ang lokasyon ng paa o base sa world coordinates. Para sa focus blur, gamitin ang opsyonal na createLens(renderer) sa [gabay](CAMERA-MOVES.md). Ang blur ay tantiya sa screen space. Puwedeng gamitin ang sariling depth-of-field pass.

| Kailangan | Gamitin |
| --- | --- |
| Isang preset at eksaktong frame | movement at shot.frame |
| Tuloy-tuloy na lapit at paglayo | createRig |
| Magdugtong ng shot nang walang cut | sequence na may overlap |
| Tumutok sa gumagalaw o lumilikong subject | subjectTrack at headingShot |
| Sumunod sa kurba | railShot |
| Suriin ang harang sa pagitan ng camera at subject | obstruction |

Nasa [examples/camera.mjs](examples/camera.mjs) ang apat na halimbawa ng kombinasyon. Pawang camera at coordinates ang laman ng mga ito. Iayon ang marker positions sa aktuwal na sukat ng animation. Ang ray test ay diagnostic lang at walang automatic na pag-iwas sa sagabal.

## Offline development

Para lang ito sa pag-edit ng source at pagtakbo ng tests. Sa bagong extract, gamit ang Node.js 24 at npm, patakbuhin ang mga sumusunod mula sa folder na may package.json.

```sh
npm run build:tools
npm test
```

Patakbuhin ito mula sa `Animation-Studio-V2`. Kung walang `node_modules`, gumamit ng `npm ci --ignore-scripts` kapag online o `node offline-setup.mjs` para sa offline setup. I-edit ang Camera-Kit.mjs o lab/ bago ang build. Nasa THREE-LICENSE.txt ang lisensya ng Three.js.
