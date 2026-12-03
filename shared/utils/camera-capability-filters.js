const icon = name => `/assets/alarm-rules/cameras/capabilities/${name}.svg`;
const option = (id, label, name, requires = id, scale = 1) => ({id, label, icon: icon(name), requires, scale});

export const CAMERA_OBJECT_FILTERS = [
  option('face', 'Face', 'face', 'people'),
  option('people', 'People', 'people'),
  option('vehicles', 'Vehicle', 'vehicle'),
  option('others', 'Others', 'text', 'ocr', .8),
  option('lpr', 'LPR', 'lpr', 'lpr', .8),
];
export const CAMERA_EVENT_FILTERS = [
  option('face', 'Face', 'face', 'people'),
  option('people', 'People', 'people'),
  option('vehicles', 'Vehicle', 'vehicle'),
  option('ocr', 'AI Free Text', 'text', 'ocr', .8),
  option('lpr', 'LPR', 'lpr', 'lpr', .8),
  option('sound', 'Sound', 'sound'),
  option('vmd', 'AI-VMD', 'vmd'),
  {id:'scene',label:'AI Scene change',icon:'/assets/alarm-rules/events/scene.svg',requires:'scene',scale:.5},
  {id:'extension',label:'Extension app.event',icon:'/assets/alarm-rules/events/extension.svg',requires:'extension',scale:16/32.6145},
  option('vca', 'VCA', 'vca', 'vca', .8),
  option('access', 'Access control', 'access', 'access', .8),
];

// Choices within a menu are alternatives; Objects and Events combine together.
export function cameraMatchesCapabilities(camera, objectIds, eventIds) {
  const unsupported = new Set(camera.unsupported ?? []);
  const matches = (ids, options) => !ids.length || ids.some(id => {
    const entry = options.find(option => option.id === id);
    return entry && !unsupported.has(entry.requires);
  });
  return matches(objectIds, CAMERA_OBJECT_FILTERS) && matches(eventIds, CAMERA_EVENT_FILTERS);
}
