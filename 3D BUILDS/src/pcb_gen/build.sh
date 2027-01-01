#!/usr/bin/env bash
# 회로도 -> 배치 -> 자동 배선 -> 검사 -> 제작 파일. KiCad 9, Java 17+, freerouting 1.9.0 필요.
#   FREEROUTING=/path/freerouting-1.9.0.jar ./build.sh all       전부 (배선에 몇 분)
#   ./build.sh export                                            지금 기판으로 제작 파일만
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"; kicad="$here/../kicad"; out="$here/../../output"
pcbpy="${KICAD_PYTHON:-/usr/bin/python3}"
tmp="$(mktemp -d)"; trap 'rm -r "$tmp"' EXIT

place() {
  cd "$here"; python3 gen_footprints.py; python3 gen_sch.py; python3 gen_qmk.py
  cd "$kicad"
  kicad-cli sch erc --severity-all --exit-code-violations -o "$tmp/erc.rpt" HOM65.kicad_sch || { cat "$tmp/erc.rpt"; exit 1; }
  kicad-cli sch export netlist --format kicadsexpr -o "$tmp/n.net" HOM65.kicad_sch
  "$pcbpy" "$here/gen_pcb.py" place "$tmp/n.net" HOM65.kicad_pcb "$tmp/b.dsn"
}
route() {
  (cd "$tmp" && java -jar "$FREEROUTING" -de b.dsn -do b.ses -mp 40)
  "$pcbpy" "$here/gen_pcb.py" finish "$kicad/HOM65.kicad_pcb" "$tmp/b.ses"
}
export_all() {
  cd "$kicad"; mkdir -p "$out/schematic" "$out/fabrication/gerber" "$out/pcb"
  kicad-cli sch erc --severity-all -o "$out/schematic/ERC.rpt" HOM65.kicad_sch
  kicad-cli pcb drc --severity-all --schematic-parity -o "$out/pcb/DRC.rpt" HOM65.kicad_pcb
  kicad-cli sch export pdf -o "$out/schematic/HOM65_schematic.pdf" HOM65.kicad_sch
  kicad-cli sch export bom --fields 'Reference,Value,Footprint,MPN,LCSC,${QUANTITY}' --labels 'Designator,Comment,Footprint,MPN,LCSC,Qty' \
    --group-by 'Value,Footprint,MPN' --exclude-dnp -o "$out/fabrication/HOM65_BOM.csv" HOM65.kicad_sch
  g="$out/fabrication/gerber"
  kicad-cli pcb export gerbers --layers F.Cu,B.Cu,F.Paste,B.Paste,F.Silkscreen,B.Silkscreen,F.Mask,B.Mask,Edge.Cuts --subtract-soldermask -o "$g/" HOM65.kicad_pcb
  kicad-cli pcb export drill --excellon-separate-th -o "$g/" HOM65.kicad_pcb
  (cd "$g" && python3 -c "import zipfile,glob; z=zipfile.ZipFile('../HOM65_gerber.zip','w',zipfile.ZIP_DEFLATED); [z.write(f) for f in sorted(glob.glob('*'))]")
  kicad-cli pcb export pos --format csv --units mm --side both --exclude-dnp -o "$tmp/pos.csv" HOM65.kicad_pcb
  "$pcbpy" "$here/tidy_csv.py" "$tmp/pos.csv" "$out/fabrication/HOM65_positions.csv" "$out/fabrication/HOM65_BOM.csv" HOM65.kicad_pcb
  kicad-cli pcb render --side top -w 2400 --height 900 --zoom 2.4 -o "$out/pcb/HOM65_top.png" HOM65.kicad_pcb
  kicad-cli pcb render --side bottom -w 2400 --height 900 --zoom 2.4 -o "$out/pcb/HOM65_bottom.png" HOM65.kicad_pcb
  # 보강판: 3D 부품에서 기판 파일을 만들어 거버로
  mkdir -p plate "$tmp/plate"; "$pcbpy" "$here/gen_plate.py" "$here/../case/plate.part.txt" plate/HOM65_plate.kicad_pcb
  kicad-cli pcb export gerbers --layers F.Cu,B.Cu,F.Silkscreen,F.Mask,B.Mask,Edge.Cuts -o "$tmp/plate/" plate/HOM65_plate.kicad_pcb
  kicad-cli pcb export drill -o "$tmp/plate/" plate/HOM65_plate.kicad_pcb
  (cd "$tmp/plate" && python3 -c "import zipfile,glob,sys; z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED); [z.write(f) for f in sorted(glob.glob('*'))]" "$out/fabrication/HOM65_plate_gerber.zip")
}
case "${1:-export}" in
  all) place; route; export_all ;;
  export) export_all ;;
  *) echo "usage: build.sh all|export"; exit 2 ;;
esac
