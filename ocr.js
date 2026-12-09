// macOS OCR through the Vision framework (run with: osascript -l JavaScript ocr.js image.png)
ObjC.import('Vision'); ObjC.import('Foundation');
function run(argv) {
  const url = $.NSURL.fileURLWithPath(argv[0]);
  const handler = $.VNImageRequestHandler.alloc.initWithURLOptions(url, $({}));
  const req = $.VNRecognizeTextRequest.alloc.init;
  req.recognitionLevel = 0; // accurate
  req.usesLanguageCorrection = false;
  const err = Ref();
  handler.performRequestsError($([req]), err);
  const out = [], res = req.results;
  for (let i = 0; i < res.count; i++) out.push(ObjC.unwrap(res.objectAtIndex(i).topCandidates(1).objectAtIndex(0).string));
  return out.join('\n');
}
