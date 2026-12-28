#!/bin/bash
# tools/sheet.sh "1:0" "2:0,1" ...  peeks at several at once and pastes them side by side into $OUT
O=${OUT:-/tmp/sheet.png}; T=$(mktemp -d); k=0; L=()
for a in "$@"; do k=$((k+1)); (node "$(dirname "$0")/peek.mjs" "${a%%:*}" "${a#*:}" "$T/$k.png" > "$T/$k.txt" 2>&1) & L+=("$T/$k.png"); done; wait
k=0; for a in "$@"; do k=$((k+1)); echo "== $a"; head -12 "$T/$k.txt"; done
python3 - "$O" "${L[@]}" <<'P'
import sys,os
from PIL import Image
i=[Image.open(p) for p in sys.argv[2:] if os.path.exists(p)]
o=Image.new('RGB',(604*len(i),max(x.height for x in i)))
for k,x in enumerate(i): o.paste(x,(604*k,0))
s=min(1,2000/o.width); o.resize((int(o.width*s),int(o.height*s)),Image.LANCZOS).save(sys.argv[1])
P
