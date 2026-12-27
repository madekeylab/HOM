#target illustrator
// 같은 폴더의 SVG를 열어 배경/그림/글자/외곽선을 실제 레이어로 나누고
// 공장이 요구한 옵션(PDF 호환, 연결 파일 포함, 압축)으로 .ai 저장
(function () {
  var dir = File($.fileName).parent, name = "망자의날_도안시안_v2_한영";
  var src = new File(dir + "/" + name + ".svg");
  if (!src.exists) src = File.openDialog("도안 SVG 파일을 선택하세요");
  if (!src) return;
  try { app.textFonts.getByName("Pretendard-Bold"); }
  catch (e) { alert("Pretendard Bold 폰트를 먼저 설치해 주세요 (fonts 폴더)."); return; }
  var doc = app.open(src, DocumentColorSpace.RGB);
  var want = ["배경", "그림", "글자", "외곽선"], found = {}, i, j;
  for (i = 0; i < doc.layers.length; i++) found[doc.layers[i].name] = doc.layers[i];
  for (i = 0; i < want.length; i++) {
    if (found[want[i]]) continue;              // 이미 레이어로 열린 경우
    var g = null;
    for (j = 0; j < doc.groupItems.length; j++)
      if (doc.groupItems[j].name === want[i]) { g = doc.groupItems[j]; break; }
    if (!g) { alert("'" + want[i] + "' 그룹을 찾지 못했습니다. 저장하지 않고 멈춥니다."); return; }
    var L = doc.layers.add(); L.name = want[i];
    while (g.pageItems.length) g.pageItems[0].move(L, ElementPlacement.PLACEATEND);
    if (doc.documentColorSpace !== DocumentColorSpace.RGB) { alert("RGB 문서가 아닙니다."); return; }
  }
  var r = doc.artboards[0].artboardRect, w = r[2] - r[0], h = r[1] - r[3];
  if (Math.abs(w - 2101) > 1 || Math.abs(h - 2292.55) > 1) {
    alert("캔버스 크기가 템플릿과 다릅니다: " + w + " x " + h + " pt. 저장하지 않고 멈춥니다."); return;
  }
  var o = new IllustratorSaveOptions();
  o.compatibility = Compatibility.ILLUSTRATOR24;  // Illustrator 2020
  o.pdfCompatible = true; o.embedLinkedFiles = true; o.compressed = true; o.embedICCProfile = false;
  var out = new File(src.parent + "/" + name + "_제출용.ai");
  doc.saveAs(out, o);
  alert("저장 완료: " + decodeURI(out.name));
})();
