# Animation Workflow Preset

Mga preset at gabay para sa code-driven Three.js animation sa 9:16. **Ang user ang magbibigay ng camera plan. Hindi kailangan ng reference video.**

## Simulan ang workflow v33

1. Basahin ang [AGENTS.md](AGENTS.md) at [Start Here](Animation-Studio-V2/AI/START-HERE.md). Sa Phase 1, suriin muna ang studio at mga limitasyon nito.
2. Itapat ang voice-over sa script. Gamitin ang [camera plan ng user](Animation-Studio-V2/AI/CAMERA-PLAN.md) bago tapusin ang pagpili ng set. Puwede ang sariling format o ang [opsyonal na template](Animation-Studio-V2/AI/CAMERA-PLAN-TEMPLATE.md).
3. Ipaapruba ang buong blueprint bago mag-production. [Episode-Flow](Animation-Studio-V2/Episode-Flow/) ang tanging template para sa bagong kuwento.

[Workflow v33 PDF](docs/ThreeJS-Universal-Story-Workflow-v33-Action-Director.pdf) · [Anim na phase](Animation-Studio-V2/AI/WORKFLOW.md) · [Studio guide](Animation-Studio-V2/README.md) · [File map](Animation-Studio-V2/AI/FILE-MAP.md)

## Patakbuhin sa Node.js 24

```sh
cd Animation-Studio-V2
npm ci --ignore-scripts
npm run check:catalog
npm test
npm run build
```

Buksan ang [visual catalog](Animation-Studio-V2/Previews/index.html) o ang [Episode-Flow preview](Animation-Studio-V2/Episode-Flow/index.html) sa lokal na browser. Para sa mga optional viewer, patakbuhin ang `npm run build:tools` sa studio.

## Mga tapos na project

Sa [Finished-Projects](Finished-Projects/) makikita ang mga natapos na animation sa computer mo. Bawat episode ay may sariling folder. Buksan ang `index.html` nito para manood. Ang gabay lang sa pag-save ang kasama sa GitHub.

## Mga lokal na file

Nananatili sa computer ang mga bagong personal na `Episode-*` folder, AI memory, archive, pansamantalang files at mga report sa `output/`. Kasama sa repository ang Episode-Flow, mga kailangang test scene, at mga preview na ginagamit sa mga gabay.
