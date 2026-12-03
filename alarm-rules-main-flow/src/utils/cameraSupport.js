export const EVENT_LABELS = {
  people: 'Registered people detection', vehicles: 'Registered vehicle detection',
  sound: 'Sound', vmd: 'AI - VMD', extension: 'Extension app event',
  scene: 'AI Scene change', lpr: 'LPR', ocr: 'OCR', container: 'Container', vca: 'VCA',
};
export function cameraSupport(camera, eventTypeIds = []) {
  const selected = [...new Set(eventTypeIds)];
  const unsupported = selected.filter(id => (camera.unsupported ?? []).includes(id));
  const supported = selected.filter(id => !unsupported.includes(id));
  return {supported, unsupported, total: selected.length, limited: unsupported.length > 0};
}
