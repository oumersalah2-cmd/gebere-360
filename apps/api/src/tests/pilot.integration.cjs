// Only use a disposable migrated test database. No external lab, sale or payment.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {randomUUID} = require('node:crypto');
const request = require('supertest');
if (!process.env.TEST_DATABASE_URL) throw Error('Set an isolated TEST_DATABASE_URL');
process.env.NODE_ENV = 'production';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.JWT_SECRET = randomUUID();
const {prisma} = require('../../dist/lib/db');
const app = require('../../dist/app').createApp();
const runId = randomUUID().slice(0,10);
const emails = ['farmer','admin','control'].map(role => role+'-'+runId+'@example.invalid');
const url = '/api/v1';
const call = async (token,path,body,expected=200) => {
  const endpoint=url+path;
  const r=await (body ? request(app).post(endpoint).send(body) : request(app).get(endpoint))
    .set('Authorization','Bearer '+token);
  assert.equal(r.status,expected,path+' '+(body?.action ?? '')+' '+JSON.stringify(r.body.error));
  return r.body.data;
};

test('PostgreSQL pilot with separate farmer, control farmer and administrator',async()=>{
  const product='QA-'+runId;
  let labId;
  try {
    const sessions=[];
    for (const email of emails) {
      const password=randomUUID();
      await request(app).post(url+'/auth/register').send({email,password,fullName:'QA only'}).expect(200);
      if (email===emails[1]) await prisma.userProfile.update({where:{email},data:{role:'admin'}});
      const login=await request(app).post(url+'/auth/login').send({email,password}).expect(200);
      sessions.push(login.body.data.accessToken);
    }
    const [farmer,admin,control]=sessions;
    const location={region:'Amhara',zone:'North Wollo',woreda:'QA '+runId};
    const makePlot=async(token,name)=>{
      const farm=await call(token,'/farms',{...location,name,primaryCrop:'Maize',totalHectares:1},201);
      const plot=await call(token,'/land/records',{farmId:farm.id,plotName:name,crop:'Maize',calculationMethod:'rectangular',length:100,width:100,lengthUnit:'meters',widthUnit:'meters'},201);
      assert.equal(plot.areaHectares,1);
      return plot.id;
    };
    const plotId=await makePlot(farmer,'QA advised');
    const other=await makePlot(control,'QA comparison');
    const lab='/planning/labs', plan='/planning';
    const offer={name:product,panel:'full',contact:'QA',location:'QA',testing:100,collection:10,transport:20,subsidy:80,sponsor:'QA',days:3};
    await call(farmer,lab,{action:'publish',offer},403);
    const board=await call(admin,lab,{action:'publish',offer});
    labId=board.labs.find(row=>row.data.name===product).id;
    const submit={action:'request',plotId,labId,affordable:'yes'};
    await call(control,lab,submit,404);
    let sample=(await call(farmer,lab,submit)).samples[0];
    const advance=stage=>({action:'advance',id:sample.id,version:sample.version,stage,note:'QA sample only'});
    for(const stage of ['collected','transit','received','analysis','reported','verified']){
      const action=advance(stage);
      if(stage==='reported') action.result={type:'clay',ph:6,organic:2,nitrogen:'2%',phosphorus:'5 ppm',potassium:'20 ppm'};
      sample=(await call(admin,lab,action)).samples.find(row=>row.id===sample.id);
      if(stage==='reported') assert.equal((await call(farmer,lab)).samples[0].data.result,undefined);
    }
    const soil=(await call(farmer,lab)).samples[0].data.result;
    assert.equal(soil.cost,50);
    const date=new Date().toISOString().slice(0,10);
    const base={...location,year:Number(date.slice(0,4)),season:'Meher',crop:'Maize',previous:'Teff',kebele:'QA',confirmed:false,lines:[]};
    const data={...base,soil:{...soil,ph:12},plotId};
    const first=(await call(farmer,plan,{action:'save',plan:data})).plans[0];
    assert.equal(first.soil.ph,6);
    const item={kind:'Fertilizer',product,rate:10,price:40};
    const review={id:first.id,revision:first.revision,expert:'QA',reference:sample.id,health:'Test only',suitable:'QA',timing:'QA',items:[item]};
    await call(farmer,plan,{action:'review',review},403);
    await call(admin,plan,{action:'review',review});
    const advice=(await call(farmer,plan)).plans[0];
    assert.equal(advice.review.items[0].product,product);
    const lines=[{kind:item.kind,product,kg:10}];
    const order=(await call(farmer,plan,{action:'save',plan:{...data,confirmed:true,lines},revision:advice.revision})).plans[0];
    assert.ok(order.review);
    const approve={action:'decide',status:'approved',id:first.id,revision:order.revision};
    const approved=(await call(admin,plan,approve)).requests.find(row=>row.id===first.id);
    await call(admin,plan,{action:'stock',stock:{...base,...item,stock:20,priorIntent:0,priorSales:0}});
    const sale={...approve,status:'fulfilled',revision:approved.revision,receipt:{reference:product,cooperative:'QA only',total:400,date,lines}};
    const sold=await call(admin,plan,sale);
    assert.equal(sold.demand.find(row=>row.product===product).stock,10);
    await call(admin,plan,sale,400);
    const receipt=(await call(farmer,plan)).plans[0];
    assert.equal(receipt.receipt.total,400);
    const compare=(await call(control,plan,{action:'save',plan:{...base,observation:true,plotId:other}})).plans[0];
    for(const [user,row,group,kg] of [[farmer,receipt,'advised',1200],[control,compare,'control',1000]]) {
      await call(user,plan,{action:'harvest',id:row.id,revision:row.revision,harvest:{date,kg,group}});
    }
    const report=(await call(admin,plan)).pilot;
    const group=report.yields.find(row=>row.label.includes(runId));
    assert.equal(group.advised,1200);assert.equal(group.control,1000);
    assert.ok(report.affordable>=1 && report.responses>=1 && report.matched>=1);
    assert.equal((await call(control,plan)).pilot,undefined);
  } finally {
    await prisma.userProfile.deleteMany({where:{email:{in:emails}}});
    if(labId) await prisma.soilLab.deleteMany({where:{id:labId}});
    await prisma.districtStock.deleteMany({where:{data:{path:['product'],equals:product}}});
    await prisma.$disconnect();
  }
});
