// Regressão: associação em série nos dois motores, independentemente do gabarito.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
for(const file of ['app.js','app-mobile.js']){
 const src=fs.readFileSync(path.join(__dirname,'..',file),'utf8');
 const logic=src.slice(src.indexOf('// Reconhecer qualquer ordem dos suportes AA'),src.indexOf('// Gabarito com gangorras:',src.indexOf('// Reconhecer qualquer ordem dos suportes AA')));
 assert(logic.length>100);
 const ctx=vm.createContext({state:{parts:[],wires:[]}});
 vm.runInContext("const exists=id=>state.parts.some(p=>p.id===id);const electricalKey=(a,b)=>[a,b].sort().join('|');"+logic,ctx);
 let checked=0;
 for(const ids of [['aa2'],['aa4'],['b2'],['aa2','aa4'],['aa2','b2'],['aa4','b2'],['aa2','aa4','b2']]){
  ctx.state.parts=ids.map(id=>({id}));
  ctx.state.wires=[];
  const variants=vm.runInContext('motorSupplyVariants()',ctx);
  for(const v of variants){
   for(let n=0;n<=v.bridges.length;n++){
    ctx.state.wires=v.bridges.slice(0,n).map(([a,b])=>({a,b}));
    assert(vm.runInContext('compatibleMotorSupplies()',ctx).some(x=>x.source===v.source&&x.negative===v.negative&&JSON.stringify(x.bridges)===JSON.stringify(v.bridges)));
    checked++;
   }
   ctx.state.wires=[...v.bridges,[v.source,'drv.VCC'],[v.negative,'drv.GND']].map(([a,b])=>({a,b}));
   const selected=vm.runInContext('selectedMotorSupply()',ctx);
   assert.equal(selected.source,v.source);assert.equal(selected.negative,v.negative);
   assert.equal(selected.volts,ids.reduce((n,id)=>n+({aa2:3,aa4:6,b2:9})[id],0));
   assert.equal(vm.runInContext('motorSupplyOvervoltage()',ctx),selected.volts>9);
  }
 }
 ctx.state.parts=[{id:'aa4'},{id:'b2'}];
 ctx.state.wires=[{a:'aa4.NEG',b:'b2.POS'}];
 assert.equal(vm.runInContext('completeSeries()',ctx),true);
 assert.equal(vm.runInContext('selectedMotorSupply().volts',ctx),15);
 ctx.state.wires.push({a:'aa4.POS',b:'b2.NEG'});
 assert.equal(vm.runInContext('compatibleMotorSupplies()',ctx).length,1);
 assert.equal(vm.runInContext('motorSupplyOvervoltage()',ctx),true);
 console.log(file+': '+checked+' associações parciais verificadas');
}
