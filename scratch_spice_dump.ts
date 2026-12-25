import { PCB_BOARDS } from './src/boards';

for (const [id, b] of Object.entries(PCB_BOARDS as any)) {
  const jumpers: Record<string, boolean> = {};
  for (const j of (b as any).jumpers) jumpers[j.id] = j.closed;
  const pots: Record<string, number> = {};
  for (const p of (b as any).potentiometers) pots[p.id] = p.wiper;
  const lines = (b as any).buildSpiceElements({ jumpers, pots });
  console.log(`=== ${id} lines=${lines.length} ===`);
  for (const l of lines) console.log(l);
  console.log('jumpers', JSON.stringify(jumpers), 'pots', JSON.stringify(pots));
}
