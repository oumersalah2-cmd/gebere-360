// Run only with a disposable PostgreSQL database containing all migrations.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,randomBytes}=require('node:crypto');
const request=require('supertest');
if(!process.env.TEST_DATABASE_URL)throw Error('Set TEST_DATABASE_URL to an isolated migrated database.');
Object.assign(process.env,{NODE_ENV:'production',JWT_SECRET:randomBytes(32).toString('hex'),DATABASE_URL:process.env.TEST_DATABASE_URL});
const {prisma}=require('../../dist/lib/db');
const app=require('../../dist/app').createApp();
const base='/api/v1/crop-protection';
const ref='SYNTHETIC-'+randomUUID();
const fixture={confirmed:true,tradeName:'Synthetic registry fixture — not for use',activeIngredient:'Synthetic data only',category:'other',formulation:'Test fixture',registrationNumber:ref,registrationAuthority:'Synthetic authority',sourceOrganization:'Synthetic test fixture',registrySourceRef:'TEST ONLY — simulated official reference',whoToxicityClass:'Class U (Unlikely Acute Hazard)',supportedCrops:['Teff'],targetPests:['Synthetic problem'],safetyPrecautions:['Not a real product or instruction.'],ppeRequirements:['Test-only value'],packagingSizes:['Test unit'],withholdingPeriodDays:0,storageInstructions:'Synthetic test value',disposalInstructions:'Synthetic test value',approvedUses:[{crop:'Teff',targetProblem:'Synthetic problem',applicationMethod:'Test only',applicationTiming:'Test only',safetyNotes:'Not agricultural guidance.',phiDays:0}]};
test('Production database registry and supplier review persist, notify and protect inquiries',async()=>{
 const emails=Array.from({length:4},()=>randomUUID()+'@example.invalid');let productId,legacyId;
 const auth=(rq,token)=>rq.auth(token,{type:'bearer'});
 const register=async email=>(await request(app).post('/api/v1/auth/register').send({email,fullName:'Synthetic test account',password:randomUUID()}).expect(200)).body.data.accessToken;
 try{
  const [supplier,buyer,staff,outsider]=await Promise.all(emails.map(register));
  await prisma.userProfile.update({where:{email:emails[2]},data:{role:'admin'}});
  // Even an existing record without evidence is not admissible to the public catalogue.
  const legacy=await prisma.cropProtectionProduct.create({data:{tradeName:'Unreviewed fixture',activeIngredient:'Test only',category:'other',formulation:'Test only',registrationNumber:'UNREVIEWED-'+ref,registrationStatus:'registered',isVerified:false}});
  legacyId=legacy.id;
  assert.ok(!(await request(app).get(base+'/products').expect(200)).body.data.some(p=>p.id===legacyId));
  await request(app).get(base+'/products/'+legacyId).expect(404);
  await auth(request(app).post(base+'/admin/products'),supplier).send(fixture).expect(403);
  await auth(request(app).post(base+'/admin/products'),staff).send({...fixture,confirmed:false}).expect(400);
  const product=(await auth(request(app).post(base+'/admin/products'),staff).send(fixture).expect(201)).body.data;productId=product.id;
  assert.ok(product.registryReviewerId&&product.registryReviewedAt);
  assert.ok((await request(app).get(base+'/products').expect(200)).body.data.some(p=>p.id===productId&&!p.registryReviewerId));
  assert.ok((await request(app).get(base+'/guidance?crop=Teff&problem=Synthetic%20problem').expect(200)).body.data.registeredProducts.some(p=>p.id===productId));
  assert.equal((await request(app).get(base+'/guidance?crop=Teff&problem=unmatched').expect(200)).body.data.registeredProducts.length,0);
  const offer={productId,supplierName:'Synthetic Dealer',licenseNumber:'SYNTHETIC-LICENSE',packageSize:'Test unit',priceAmount:100,region:'Oromia',zone:'Bale',woreda:'Sinana',contactPhone:'0000000000'};
  await auth(request(app).post(base+'/listings'),supplier).send({...offer,productId:legacyId}).expect(400);
  const listing=(await auth(request(app).post(base+'/listings'),supplier).send({...offer,isVerifiedDealer:true}).expect(201)).body.data;
  const lid=listing.id;assert.equal(listing.isVerifiedDealer,false);assert.equal(listing.dealerReviewStatus,'pending');
  const send={senderName:'Synthetic buyer',senderPhone:'0000000001',message:'Synthetic test inquiry only.',quantityRequested:1,consentToShareContact:true};
  await auth(request(app).post(base+'/listings/'+lid+'/inquiries'),buyer).send(send).expect(404);
  assert.ok(!(await request(app).get(base+'/listings?status=inactive').expect(200)).body.data.some(l=>l.id===lid));
  const decision={approved:true,confirmed:true,evidenceRef:'Synthetic license verification reference',note:'Synthetic confirmation — test only.',expectedUpdatedAt:listing.updatedAt};
  await auth(request(app).patch(base+'/admin/listings/'+lid),supplier).send(decision).expect(403);
  await auth(request(app).patch(base+'/admin/listings/'+lid),staff).send({...decision,confirmed:false}).expect(400);
  await auth(request(app).patch(base+'/admin/listings/'+lid),staff).send({...decision,expectedUpdatedAt:'2001-01-01T00:00:00.000Z'}).expect(400);
  const approved=(await auth(request(app).patch(base+'/admin/listings/'+lid),staff).send(decision).expect(200)).body.data;assert.equal(approved.isVerifiedDealer,true);
  const publicOffer=(await request(app).get(base+'/listings').expect(200)).body.data.find(l=>l.id===lid);
  assert.ok(publicOffer);assert.equal(publicOffer.licenseNumber,undefined);assert.equal(publicOffer.dealerEvidenceRef,undefined);
  assert.ok((await request(app).get(base+'/products/'+productId).expect(200)).body.data.listings.some(l=>l.id===lid&&!l.licenseNumber));
  await request(app).post(base+'/listings/'+lid+'/inquiries').send(send).expect(401);
  await auth(request(app).post(base+'/listings/'+lid+'/inquiries'),buyer).send({...send,consentToShareContact:false}).expect(400);
  const inquiry=(await auth(request(app).post(base+'/listings/'+lid+'/inquiries'),buyer).send(send).expect(201)).body.data;
  assert.equal((await prisma.cropProtectionInquiry.findUniqueOrThrow({where:{id:inquiry.id}})).status,'pending');
  assert.ok((await auth(request(app).get('/api/v1/notifications'),supplier).expect(200)).body.data.some(n=>n.title==='New crop protection inquiry'));
  assert.ok((await auth(request(app).get(base+'/inquiries'),supplier).expect(200)).body.data.some(i=>i.id===inquiry.id));
  assert.ok((await auth(request(app).get(base+'/inquiries'),buyer).expect(200)).body.data.some(i=>i.id===inquiry.id));
  assert.equal((await auth(request(app).get(base+'/inquiries'),outsider).expect(200)).body.data.length,0);
  await auth(request(app).patch(base+'/inquiries/'+inquiry.id),outsider).send({status:'read'}).expect(403);
  await auth(request(app).patch(base+'/inquiries/'+inquiry.id),supplier).send({status:'responded'}).expect(200);
  const updated=(await auth(request(app).patch(base+'/listings/'+lid),supplier).send({licenseNumber:'SYNTHETIC-REVISED'}).expect(200)).body.data;
  assert.equal(updated.isVerifiedDealer,false);
  await auth(request(app).post(base+'/listings/'+lid+'/inquiries'),buyer).send(send).expect(404);
  await auth(request(app).delete(base+'/listings/'+lid),supplier).expect(200);
  assert.equal((await prisma.cropProtectionInquiry.findUniqueOrThrow({where:{id:inquiry.id}})).status,'responded');
  await auth(request(app).delete(base+'/admin/products/'+productId),staff).expect(200);
  await request(app).get(base+'/products/'+productId).expect(404);
 }finally{
  await prisma.userProfile.deleteMany({where:{email:{in:emails}}});if(productId)await prisma.cropProtectionProduct.deleteMany({where:{id:productId}});if(legacyId)await prisma.cropProtectionProduct.deleteMany({where:{id:legacyId}});await prisma.$disconnect();
 }
});
