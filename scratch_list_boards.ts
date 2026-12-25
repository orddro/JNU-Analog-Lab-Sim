import { PCB_BOARDS } from './src/boards';

for (const [k, b] of Object.entries(PCB_BOARDS) as any) {
  console.log('\n' + k, JSON.stringify((b.testPoints ?? []).map((t: any) => ({ id: t.id, label: t.label, nodeName: t.nodeName, kind: t.kind }))));
}
console.log('\nJUMPERS');
for (const [k, b] of Object.entries(PCB_BOARDS) as any) {
  console.log(k, JSON.stringify((b.jumpers ?? []).map((j: any) => ({ id: j.id, label: j.label, closed: j.closed, nodeA: j.nodeA, nodeB: j.nodeB }))));
}
console.log('\nPOTS');
for (const [k, b] of Object.entries(PCB_BOARDS) as any) {
  console.log(k, JSON.stringify((b.potentiometers ?? []).map((p: any) => ({ id: p.id, label: p.label, wiper: p.wiper, res: p.resistance }))));
}
