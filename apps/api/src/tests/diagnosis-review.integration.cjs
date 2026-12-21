// Run only on a disposable, migrated PostgreSQL database.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, randomUUID } = require('node:crypto');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const request = require('supertest');
if (!process.env.TEST_DATABASE_URL) throw Error('Set TEST_DATABASE_URL to an isolated PostgreSQL test database');
process.env.NODE_ENV='production';process.env.JWT_SECRET=randomBytes(32).toString('hex');process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
delete process.env.GEMINI_API_KEY;delete process.env.MAIZE_MODEL_PATH;
const { prisma } = require('../../dist/lib/db');
const { createApp } = require('../../dist/app');
const app = createApp();const url='/api/v1/crop-health';
const imageUrl='data:image/jpeg;base64,'+readFileSync(join(__dirname,'../../maize-references/Common1.jpg'),'base64');
const emails=[randomUUID()+'@example.invalid',randomUUID()+'@example.invalid'];
let guestId;
test('PostgreSQL human review persists, authorizes admin decision and removes the private photo',async()=>{
  try {
    const register=async email=>(await request(app).post('/api/v1/auth/register').send({email,password:randomUUID(),fullName:'Synthetic test account'}).expect(200)).body.data.accessToken;
    const farmer=await register(emails[0]);const admin=await register(emails[1]);
    await prisma.userProfile.update({where:{email:emails[1]},data:{role:'admin'}});
    const input={crop:'Coffee',region:'Oromia',imageUrl,reviewIfUncertain:true};
    const pending=(await request(app).post(url+'/diagnose').set('Authorization','Bearer '+farmer).send(input).expect(202)).body.data;
    const stored=await prisma.cropDiagnosisReview.findUniqueOrThrow({where:{id:pending.id}});assert.equal(stored.status,'pending_review');assert.ok(stored.photo.byteLength>0);
    await request(app).get(url+'/reviews/admin/'+pending.id).set('Authorization','Bearer '+farmer).expect(403);
    const detail=(await request(app).get(url+'/reviews/admin/'+pending.id).set('Authorization','Bearer '+admin).expect(200)).body.data;assert.match(detail.photoUrl,/^data:image\/jpeg;base64,/);
    const decision={action:'approve',confirmed:true,assessmentStatus:'disease_detected',diseaseName:'Synthetic verified condition',note:'Testing only.'};
    await request(app).patch(url+'/reviews/admin/'+pending.id).set('Authorization','Bearer '+admin).send(decision).expect(200);
    const approved=await prisma.cropDiagnosisReview.findUniqueOrThrow({where:{id:pending.id}});assert.equal(approved.status,'approved');assert.equal(approved.photo,null);assert.ok(approved.reviewerId);
    const mine=(await request(app).get(url+'/reviews/mine').set('Authorization','Bearer '+farmer).expect(200)).body.data;assert.ok(mine.some(r=>r.id===pending.id&&r.status==='approved'));
    const guest=(await request(app).post(url+'/diagnose').send(input).expect(202)).body.data;guestId=guest.id;
    const guestRow=await prisma.cropDiagnosisReview.findUniqueOrThrow({where:{id:guestId}});assert.ok(guestRow.guestReceiptHash);assert.notEqual(guestRow.guestReceiptHash,guest.receipt);
    await request(app).post(url+'/reviews/receipt').send({receipt:guest.receipt}).expect(200);
  } finally {
    if(guestId) await prisma.cropDiagnosisReview.deleteMany({where:{id:guestId}});
    await prisma.userProfile.deleteMany({where:{email:{in:emails}}});await prisma.$disconnect();
  }
});
