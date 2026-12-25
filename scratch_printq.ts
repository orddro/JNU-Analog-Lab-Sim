import { EXAM_QUESTIONS, BREADBOARD_PRESETS } from './src/boards/index';
for (const q of EXAM_QUESTIONS) {
  console.log('\n== Q'+q.id+' '+q.title, '|', q.boardMode, '|', q.presetId);
  console.log('summary:', q.summary);
  console.log('targets:', q.targets);
  console.log('tips:', q.tips);
}
console.log('\npreset ids', Object.keys(BREADBOARD_PRESETS));
for (const [k,p] of Object.entries(BREADBOARD_PRESETS)) console.log(k, p.title, p.components.length, JSON.stringify(p.defaultConnections));
