import { PCB_BOARDS } from './src/boards/index';
for (const [k,b] of Object.entries(PCB_BOARDS) as any) {
  console.log('\nBOARD', k, 'id', b.id);
  console.log('TP', b.testPoints.map((t:any)=>({id:t.id,nodeName:t.nodeName,label:t.label,kind:t.kind})).slice(0,100));
  console.log('jumpers', b.jumpers.map((j:any)=>({id:j.id,closed:j.closed,nodeA:j.nodeA,nodeB:j.nodeB})));
  console.log('pots', b.potentiometers.map((p:any)=>({id:p.id,wiper:p.wiper,resistance:p.resistance,x:p.x,y:p.y})));
}
