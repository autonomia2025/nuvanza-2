#!/bin/bash
# Usa Codex (sesión ChatGPT) para generar cada imagen de jobs.tsv, 4 en paralelo.
cd "$(dirname "$0")"
SERIES="Black and white documentary photograph shot on 35mm film, fine grain, deep blacks, high contrast, natural available light, cinematic stillness, part of one consistent campaign series about discipline and excellence. Anonymous people only, faces turned away, hidden or in shadow, never identifiable and never resembling any public figure. No text, no letters, no logos, no brand marks, no jersey numbers."
COLLECTION="Studio product photograph of an original contemporary art sculpture made of translucent orange glass (signal orange #FF5926), part of one consistent collection called The Potential Collection. Vertical 4:5. The sculpture is centered and fills about 70% of the frame, standing on nothing, on a seamless warm ivory background (#F7F5F0) with soft editorial top light, controlled reflections, light transmitted through the glass with deep orange cores and bright amber edges, a soft subtle orange-tinted shadow beneath. Premium, precise, museum-grade, photographic realism. No text, no logos, no pedestal, no props."
gen() {
  name="$1"; brief="$2"
  brief="${brief//SERIES STYLE./$SERIES}"
  brief="${brief//COLLECTION STYLE./$COLLECTION}"
  [ -f "$name.png" ] && return
  timeout 900 codex exec --skip-git-repo-check --sandbox workspace-write \
    "Use your built-in image generation tool to create exactly ONE single image: one clean photograph that fills the whole frame, at the highest resolution and quality the tool allows. Never a grid, collage, contact sheet, diptych, multiple panels, variations side by side or borders. Save it in the current directory as $name.png (copy it from wherever the tool stores it). Do not draw it with code. Do not ask questions. Brief: $brief When finished, print only the saved file path." \
    > "logs/$name.log" 2>&1 < /dev/null
  [ -f "$name.png" ] && echo "OK $name" || echo "FAIL $name"
}
export -f gen; export SERIES COLLECTION
mkdir -p logs
while IFS=$'\t' read -r name brief; do
  [ -z "$name" ] && continue
  sem=$(jobs -rp | wc -l)
  while [ "$(jobs -rp | wc -l)" -ge 4 ]; do wait -n; done
  gen "$name" "$brief" &
done < jobs.tsv
wait
echo DONE
