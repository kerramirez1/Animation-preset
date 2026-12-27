# Mga tapos na animation

Dito ilagay ang final copy ng bawat episode pagkatapos ng Phase 6. Sa computer mo, buksan ang folder ng episode at piliin ang `index.html` para manood. Ang gabay na ito lang ang makikita sa GitHub.

## Para sa AI agent

1. Gawin at subukan ang episode sa `Animation-Studio-V2/Episode-Name/` ayon sa [workflow v33](../Animation-Studio-V2/AI/WORKFLOW.md). Panatilihin doon ang working files.
2. Pagkatapos ng approval at final checks, gumawa ng `Finished-Projects/Episode-Name/`. Kung may naunang delivery, gumamit ng bagong bersiyon gaya ng `Episode-Name-v02/`. Huwag mag-overwrite.
3. Kopyahin ang standalone `index.html`, ang editable modules sa `source/`, at ang final QA report. Isama ang mga kailangang lokal na asset at ang final video kung hiniling. Panatilihin ang relative paths ng anumang file na kailangan sa playback.
4. Buksan at i-check ang kopya mula sa bagong folder. Ibigay sa user ang eksaktong path. Huwag isama ang test logs, temporary renders, AI memory o lumang exports.

### Halimbawa ng isang delivery

```text
Finished-Projects/
  Episode-Name/
    index.html
    QA.md
    source/
      main.mjs
      environment.mjs
      choreography.mjs
      camera.mjs
```

Isama sa `source/` ang iba pang module ng episode. Para mag-edit muli, gamitin ang orihinal na working folder. Kung kopya lang ang mayroon, kopyahin ang **laman** ng `source/` sa bagong episode folder sa loob ng studio para gumana ang mga import.
