const {test} = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { randomBytes } = require('node:crypto');
const { createApp } = require('../../dist/app');
const app = createApp();
const url = '/api/v1/crop-health';
const farmer = 'demo-user-review-owner';
const other = 'demo-user-review-other';
const admin = req => req.set('Authorization','Bearer demo-user-review-admin').set('X-Demo-Role','admin');
const photo = name => `data:image/jpeg;base64,${readFileSync(join(__dirname,'../../maize-references',name),'base64')}`;
const data = {crop:'Coffee',region:'Oromia',zone:'Jimma',observedSymptoms:'Test fixture only',imageUrl:photo('Common1.jpg'),reviewIfUncertain:true};
const approve = {action:'approve',confirmed:true,assessmentStatus:'disease_detected',diseaseName:'Test-reviewed condition',note:'Synthetic decision. Confirm with a field advisor.'};

test('uncertain photo becomes a private pending review; administrator decision is atomic and owner-only',async()=>{
  await request(app).post(url+'/diagnose').send({...data,reviewIfUncertain:false}).expect(503);
  await request(app).post(url+'/diagnose').set('Authorization','Bearer invalid').send(data).expect(401);
  const pending = (await request(app).post(url+'/diagnose').set('Authorization','Bearer '+farmer).send(data).expect(202)).body.data;
  assert.equal(pending.status,'pending_review');assert.equal(pending.reason,'analysis_unavailable');assert.equal(pending.receipt,undefined);assert.equal(pending.photoUrl,undefined);assert.equal(pending.diseaseName,null);
  await request(app).get(url+'/reviews/admin').expect(401);
  await request(app).get(url+'/reviews/admin').set('Authorization','Bearer '+farmer).expect(403);
  await request(app).get(url+'/reviews/admin/'+pending.id).set('Authorization','Bearer '+other).expect(403);
  const mine = (await request(app).get(url+'/reviews/mine').set('Authorization','Bearer '+farmer).expect(200)).body.data;
  assert.ok(mine.some(x=>x.id===pending.id&&x.status==='pending_review'));
  const notMine = (await request(app).get(url+'/reviews/mine').set('Authorization','Bearer '+other).expect(200)).body.data;
  assert.ok(!notMine.some(x=>x.id===pending.id));
  const queue = await admin(request(app).get(url+'/reviews/admin')).expect(200);
  assert.match(queue.headers['cache-control'],/no-store/);assert.ok(queue.body.data.some(x=>x.id===pending.id));assert.ok(queue.body.data.every(x=>x.photoUrl===undefined));
  const detail = (await admin(request(app).get(url+'/reviews/admin/'+pending.id)).expect(200)).body.data;
  assert.match(detail.photoUrl,/^data:image\/jpeg;base64,/);assert.equal(detail.observedSymptoms,data.observedSymptoms);assert.equal(detail.guestReceiptHash,undefined);
  await request(app).patch(url+'/reviews/admin/'+pending.id).set('Authorization','Bearer '+farmer).send(approve).expect(403);
  await admin(request(app).patch(url+'/reviews/admin/'+pending.id)).send({...approve,confirmed:false}).expect(400);
  const outcomes=await Promise.all([admin(request(app).patch(url+'/reviews/admin/'+pending.id)).send(approve),admin(request(app).patch(url+'/reviews/admin/'+pending.id)).send(approve)]);
  assert.deepEqual(outcomes.map(x=>x.status).sort(),[200,409]);
  const approved=(await request(app).get(url+'/reviews/mine').set('Authorization','Bearer '+farmer).expect(200)).body.data.find(x=>x.id===pending.id);
  assert.equal(approved.status,'approved');assert.equal(approved.diseaseName,approve.diseaseName);assert.equal(approved.reviewerNote,approve.note);assert.equal(approved.photoUrl,undefined);
  const removed=(await admin(request(app).get(url+'/reviews/admin/'+pending.id)).expect(200)).body.data;
  assert.equal(removed.photoUrl,null);assert.equal(removed.observedSymptoms,null);
  const notifications=(await request(app).get('/api/v1/notifications').set('Authorization','Bearer '+farmer).expect(200)).body.data.filter(x=>x.title==='Crop review completed');assert.equal(notifications.length,1);
  const diagnosisHistory=(await request(app).get(url+'/history').set('Authorization','Bearer '+farmer).expect(200)).body.data;assert.ok(!diagnosisHistory.some(x=>x.id===pending.id));
});

test('guest receipt can track only its own case and new-photo decisions remove the uploaded image',async()=>{
  const g=(await request(app).post(url+'/diagnose').send(data).expect(202)).body.data;
  assert.match(g.receipt,/^[a-f0-9-]{36}\.[A-Za-z0-9_-]{43}$/);
  await request(app).get(url+'/reviews/mine').expect(401);
  const incorrect=g.id+'.'+randomBytes(32).toString('base64url');
  await request(app).post(url+'/reviews/receipt').send({receipt:incorrect}).expect(404);
  const lookup=(await request(app).post(url+'/reviews/receipt').send({receipt:g.receipt}).expect(200)).body.data;
  assert.equal(lookup.id,g.id);assert.equal(lookup.status,'pending_review');assert.equal(lookup.photoUrl,undefined);assert.equal(lookup.receipt,undefined);
  await admin(request(app).patch(url+'/reviews/admin/'+g.id)).send({action:'request_new_photo',note:'Photograph both sides of the affected leaf.'}).expect(200);
  const updated=(await request(app).post(url+'/reviews/receipt').send({receipt:g.receipt}).expect(200)).body.data;
  assert.equal(updated.status,'needs_new_photo');assert.equal(updated.diseaseName,null);assert.match(updated.reviewerNote,/both sides/);
  assert.equal((await admin(request(app).get(url+'/reviews/admin/'+g.id)).expect(200)).body.data.photoUrl,null);
  await request(app).post(url+'/diagnose').send({...data,imageUrl:'data:image/jpeg;base64,/9j/2Q=='}).expect(400);
});

test('maize disagreement enters review instead of invoking a second model', {skip:!process.env.MAIZE_MODEL_PATH},async()=>{
  const res=await request(app).post(url+'/diagnose').send({...data,crop:'Maize',imageUrl:photo('Northern0.jpg')}).expect(202);
  assert.equal(res.body.data.reason,'model_uncertain');assert.equal(res.body.data.diseaseName,null);
  const certain=await request(app).post(url+'/diagnose').send({...data,crop:'Maize',imageUrl:photo('Common1.jpg')}).expect(200);
  assert.equal(certain.body.data.diseaseName,'Common rust');
});


test('a provider flag requesting review takes precedence over an apparent disease result', async t => {
  const previous={...process.env};t.after(()=>{process.env=previous;});
  process.env.NODE_ENV='development';process.env.GEMINI_API_KEY='mock-only';
  t.mock.method(global,'fetch',async()=>Response.json({candidates:[{content:{parts:[{text:JSON.stringify({status:'disease_detected',diseaseName:'Unverified candidate',reviewRequired:true})}]}}]}));
  await request(app).post(url+'/diagnose').send({...data,reviewIfUncertain:false}).expect(422);
  const res=await request(app).post(url+'/diagnose').send(data).expect(202);
  assert.equal(res.body.data.reason,'inconclusive');assert.equal(res.body.data.diseaseName,null);
});

test('expired guest review cannot be approved and its photo is removed during cleanup',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const pending=(await request(app).post(url+'/diagnose').send(data).expect(202)).body.data;
  t.mock.timers.tick(31*24*60*60*1000);
  const expired=(await request(app).post(url+'/reviews/receipt').send({receipt:pending.receipt}).expect(200)).body.data;
  assert.equal(expired.status,'expired');
  assert.equal((await admin(request(app).get(url+'/reviews/admin/'+pending.id)).expect(200)).body.data.photoUrl,null);
  await admin(request(app).patch(url+'/reviews/admin/'+pending.id)).send(approve).expect(409);
});

for(const channel of ['telegram','whatsapp']) {
  test(channel+' private adapter enforces separate credentials, consent, abstention and receipt lookup', async()=>{
    const key=require('../../dist/config').config[channel+'BotApiKey'];
    const send=(body,token=key)=>request(app).post(url+'/channels/'+channel+'/photo').set('X-Bot-Api-Key',token).send(body);
    const input={crop:'Coffee',language:'om',imageUrl:data.imageUrl,privateChat:true,analysisConsent:true,reviewIfUncertain:true};
    await send(input,'wrong').expect(401);
    await send({...input,privateChat:false}).expect(400);
    await send({...input,analysisConsent:false}).expect(400);
    await send({...input,phone:'private'}).expect(400);
    await send({...input,reviewIfUncertain:false}).expect(503);
    const pending=(await send(input).expect(202)).body.data;
    assert.match(pending.text,/Bu’aan ifa miti/);
    const check=()=>request(app).post(url+'/reviews/receipt').send({receipt:pending.receipt}).expect(200);
    const row=(await check()).body.data;
    assert.equal(row.status,'pending_review');
    await admin(request(app).patch(url+'/reviews/admin/'+row.id)).send(approve).expect(200);
    assert.equal((await check()).body.data.status,'approved');
    if(process.env.MAIZE_MODEL_PATH){
      const result=(await send({...input,crop:'Maize'}).expect(200)).body.data;
      assert.equal(result.status,'preliminary');assert.match(result.text,/Waagii baramaa/);
      assert.equal(result.receipt,undefined);
    }
  });
}
