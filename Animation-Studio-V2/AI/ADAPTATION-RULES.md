# Pagpili at pag-adapt

Sa Phase 3, basahin ang [camera plan ng user](CAMERA-PLAN.md) bago pumili. Ihambing ang nakikitang gilid, foreground, clearance, landing, reveal at caption space sa parehong shot para sa bawat set.

## Ipakita ang paghahambing sa bawat beat

| Linya at oras | Kailangan sa kuwento | Kandidato at source | Suporta, abot at ruta | Desisyon at dahilan | Frame na susuriin |
| --- | --- | --- | --- | --- | --- |
| Halimbawang tagas sa loob ng barko | Pagtagilid, tubig at pinto | sinkingShipInterior sa [below-deck](../world/below-deck.mjs) | Sukatin ang wheel, paa sa deck at door swing | ADAPT kung kailangan itugma ang bitaw sa tagas | Bago at pagkatapos ng contact |
| Parehong linya | Parehong kondisyon | shipEngineRoom sa [below-deck](../world/below-deck.mjs) | May pinto at makina | Tanggihan kung kailangan ang Inrush ng sinking set | Tingnan ang kondisyon sa builder |

## Pagbasa ng capability

- **registered** ang ID na nasa registry. Suriin ang source at pose bago sabihing sapat ang kilos.
- **alias** ang may aliasOf. Halimbawa, highFive ay nakabatay sa wave. Suriin ang contact ng dalawang palad at idagdag ang kinakailangang choreography.
- **measured anchors** ang mga anchor na binasa mula sa aktuwal na prop instance. Sukatin muli ang world pose sa destination.
- **linked action** ang may kinakailangang target, link at kamay. Para sa chop, kitchenKnife ang target at choppingBoard ang link. Gamitin ang instance IDs ng mga bagay sa cue.
- **cleanProps** ang kasama sa clean dressing ng isang story room. Ang compatibleWorlds ng dressing ay mula sa suportadong story rooms. Walang garantiya ng clearance sa binagong layout.

## Iangkop sa destination

Kung kulang ang isang preset, subukan muna ang COMBINE. Piliin ang [BUILD](CUSTOM-ASSETS.md) kapag kailangan ng bagong geometry o mekanismo. VALIDATE sa aktuwal na destinasyon. Kailangan ng tahasang pahintulot para sa PROMOTE.

Piliin ang REUSE kapag sapat ang behavior. ADAPT kung kailangang itugma ang keys, timing o anchor. CUSTOM kung kailangang magdagdag ng maliit na lokal na geometry o behavior. Huwag mag-imbento ng preset ID. Itala ang parent, local offset, support, interaction, ownership at fallback.

Suriin ang floor, sukat, entry, exit at buong daan ng katawan, hawak at camera. Iwasan ang pagkopya ng XYZ sa ibang lugar. Panatilihin ang world pose kapag nagbago ang parent. Balikan ang [physics guide](../PHYSICS.md) para sa aktuwal na validation.

Gamitin ang [aerial set guide](AERIAL.md) para sa pagsukat ng bintana, hatch, bubong at cross-section. I-check ang kapal, labasan, sahig at linya ng tingin.
