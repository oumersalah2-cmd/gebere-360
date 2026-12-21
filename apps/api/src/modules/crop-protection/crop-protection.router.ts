import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import rateLimit from 'express-rate-limit';
import { requireAuth, optionalAuth, requireRole } from '../../middleware/auth';
import { validateBody } from '../../middleware/validate';
import {
  CropProtectionListingCreateSchema, CropProtectionListingUpdateSchema, CropProtectionInquirySchema,
  CropProtectionDealerDecisionSchema, CropProtectionRegistrySchema, MarketplaceInquiryUpdateSchema,
  type CropProtectionProduct, type CropProtectionListing, type CropProtectionInquiryRecord,
} from '@gebere/shared';
import { inMemoryStore, isUsingPrisma, isConfiguredWithRealDatabase, prisma, ensureUserProfile } from '../../lib/db';
import { config } from '../../config';
import { AppError, NotFoundError, ForbiddenError, BadRequestError } from '../../middleware/errorHandler';

export const cropProtectionRouter = Router();
const products = inMemoryStore.cropProtectionProducts;
const listings = inMemoryStore.cropProtectionListings;
const inquiries = inMemoryStore.cropProtectionInquiries;
const testFixtures = config.nodeEnv === 'test';
const registryWhere = { isVerified: true, isSampleData: false, registrationStatus: 'registered', registrySourceRef: { not: null }, registryReviewerId: { not: null }, registryReviewedAt: { not: null } };
const publicOfferWhere = { status: 'active', isVerifiedDealer: true, dealerReviewStatus: 'approved', dealerReviewerId: { not: null }, dealerReviewedAt: { not: null }, dealerEvidenceRef: { not: null } };
const registryApproved = (p: any) => !!p && p.registrationStatus === 'registered' && p.isVerified && !p.isSampleData && (testFixtures || !!(p.registrySourceRef && p.registryReviewedAt));
const offerApproved = (l: any) => !!l && l.status === 'active' && l.isVerifiedDealer && (l.dealerReviewStatus === 'approved' && !!l.dealerReviewedAt && !!l.dealerEvidenceRef || testFixtures && l.dealerReviewStatus === undefined) && registryApproved(products.get(l.productId));
const publicListing = (l: any) => {
  const { licenseNumber, dealerReviewerId, dealerReviewNote, dealerEvidenceRef, ...safe } = l;
  return safe;
};
const publicProduct = (p: any) => {
  const { registryReviewerId, ...safe } = p;
  return safe;
};
const admin = [requireAuth, requireRole('admin')];
const registryError = () => new BadRequestError('Product is not registered in the independently reviewed catalogue.');
const notFound = () => new NotFoundError('Listing is not available.');
const privateResponse = (_req: any, res: any, next: any) => { res.set('Cache-Control', 'private, no-store'); next(); };
cropProtectionRouter.use(privateResponse, (_req, _res, next) => {
  // A database failure is not permission to serve demonstration products or claim a write succeeded.
  if ((config.isProduction || isUsingPrisma || isConfiguredWithRealDatabase) && !prisma) return next(new AppError('Crop protection database unavailable.', 503, 'DATABASE_UNAVAILABLE'));
  next();
});

function productSummary(p: any, offers: any[], detail = false) {
  const prices = offers.map(l => l.priceAmount);
  return { ...publicProduct(p), listings: detail ? offers.map(publicListing) : undefined,
    minPriceAmount: prices.length ? Math.min(...prices) : undefined, listingCount: offers.length };
}

cropProtectionRouter.get('/products', optionalAuth, async (req, res, next) => {
  try {
    const { crop, category, query, registrationStatus } = req.query;
    if (registrationStatus && !['all','registered'].includes(String(registrationStatus))) return res.json({success:true,data:[],total:0});
    const q = String(query || '').trim();
    const matches = (p: CropProtectionProduct) => (!crop || crop === 'all' || p.supportedCrops.some(c => c.toLowerCase() === String(crop).toLowerCase())) &&
      (!category || category === 'all' || p.category === category) &&
      (!q || [p.tradeName,p.brandName,p.activeIngredient,p.registrationNumber,...p.targetPests].some(v=>v?.toLowerCase().includes(q.toLowerCase())));
    const rows = prisma ? await prisma.cropProtectionProduct.findMany({where:{...registryWhere,
      ...(category && category !== 'all' ? {category:String(category)} : {}),
      ...(crop && crop !== 'all' ? {supportedCrops:{has:String(crop)}} : {}),
      ...(q ? {OR:['tradeName','brandName','activeIngredient','registrationNumber'].map(k=>({[k]:{contains:q,mode:'insensitive'}})).concat([{targetPests:{hasSome:[q]}}] as any)} : {})},
      include:{approvedUses:true,listings:{where:publicOfferWhere}},orderBy:{tradeName:'asc'}}) :
      [...products.values()].filter(p=>registryApproved(p)&&matches(p)).map(p=>({...p,listings:[...listings.values()].filter(l=>l.productId===p.id&&offerApproved(l))}));
    const data=rows.map((p:any)=>productSummary(p,p.listings??[]));res.json({success:true,data,total:data.length});
  } catch(e){next(e)}
});

cropProtectionRouter.get('/products/:id', optionalAuth, async(req,res,next)=>{
  try{
    const p=prisma ? await prisma.cropProtectionProduct.findFirst({where:{id:req.params.id,...registryWhere},include:{approvedUses:true,listings:{where:publicOfferWhere,orderBy:{priceAmount:'asc'}}}}) : products.get(String(req.params.id));
    if(!p || (!prisma&&!registryApproved(p)))throw new NotFoundError('Crop protection product not found.');
    const offers=prisma?p.listings:[...listings.values()].filter(l=>l.productId===p.id&&offerApproved(l)).sort((a,b)=>a.priceAmount-b.priceAmount);
    res.json({success:true,data:productSummary(p,offers,true)});
  }catch(e){next(e)}
});

cropProtectionRouter.get('/guidance', optionalAuth, async(req,res,next)=>{
  try{
    const input=String(req.query.crop||'').toLowerCase();
    const crop=([['Coffee','coffee','buna'],['Wheat','wheat','qamadii','sinde'],['Teff','teff','xaafii'],['Barley','barley','garbuu','gebs'],['Maize','maiz','boqqolloo']] as string[][]).find(row=>row.slice(1).some(v=>input.includes(v)))?.[0]||String(req.query.crop||'Unknown');
    const problem=String(req.query.problem||req.query.disease||'').trim().toLowerCase();
    const rows=prisma?await prisma.cropProtectionProduct.findMany({where:{...registryWhere,supportedCrops:{has:crop}},include:{approvedUses:true,listings:{where:publicOfferWhere}}}):
      [...products.values()].filter(p=>registryApproved(p)&&p.supportedCrops.includes(crop)).map(p=>({...p,listings:[...listings.values()].filter(l=>l.productId===p.id&&offerApproved(l))}));
    // Only a documented use for the requested crop AND problem can match. No generic or demo-product fallback.
    const matches=problem?rows.filter((p:any)=>p.approvedUses.some((u:any)=>u.crop===crop&&u.targetProblem.toLowerCase().includes(problem))).map((p:any)=>productSummary({...p,approvedUses:p.approvedUses.filter((u:any)=>u.crop===crop&&u.targetProblem.toLowerCase().includes(problem))},p.listings)): [];
    res.json({success:true,data:{crop,diseaseOrPest:problem||'General Crop Health Management',
      ipmRecommendation:'Consult an agricultural advisor for crop-specific integrated pest management and verified product labels.',
      culturalPractices:['Scout affected crops and seek local agricultural advice before treatment.','Use clean planting materials and appropriate crop rotation.'],
      registeredProducts:matches,safetyNotice:'SAFETY MANDATE: Do not use chemical treatments without a confirmed diagnosis and a current approved label for the crop and problem. Consult a qualified agricultural advisor.',extensionContactRecommended:true,authority:'Gebere 360 reviewed catalogue; verify current official registration and label before use.'}});
  }catch(e){next(e)}
});

cropProtectionRouter.get('/listings', optionalAuth, async(req,res,next)=>{
  try{
    const {productId,region,zone,woreda,myOnly,inStockOnly}=req.query;
    const own=myOnly==='true';
    if(own&&!req.user)throw new ForbiddenError('Sign in to view your listings.');
    const filters:any={...(productId?{productId:String(productId)}:{}),...(inStockOnly==='true'?{inStock:true}:{})};
    for(const [key,value] of Object.entries({region,zone,woreda}))if(value&&value!=='all')filters[key]={contains:String(value),mode:'insensitive'};
    const data=prisma?await prisma.cropProtectionListing.findMany({where:{...filters,...(own?{supplierId:req.user!.id}:{...publicOfferWhere,product:registryWhere})},include:{product:{select:{id:true,tradeName:true,brandName:true,activeIngredient:true,category:true,registrationNumber:true,registrationStatus:true}}},orderBy:{priceAmount:'asc'}}):
      [...listings.values()].filter(l=>(own?l.supplierId===req.user!.id:offerApproved(l))&&(!productId||l.productId===productId)&&(!inStockOnly||inStockOnly!=='true'||l.inStock)&&Object.entries({region,zone,woreda}).every(([k,v])=>!v||v==='all'||String(l[k as keyof CropProtectionListing]).toLowerCase().includes(String(v).toLowerCase()))).map(l=>({...l,product:products.get(l.productId)}));
    res.json({success:true,data:own?data:data.map(publicListing),total:data.length});
  }catch(e){next(e)}
});

async function requireRegisteredProduct(id:string,db=prisma){
  if(db){if(!await db.cropProtectionProduct.findFirst({where:{id,...registryWhere}}))throw registryError();}
  else if(!registryApproved(products.get(id)))throw registryError();
}
const resetReview = {isVerifiedDealer:false,dealerReviewStatus:'pending',dealerReviewerId:null,dealerReviewedAt:null,dealerReviewNote:null,dealerEvidenceRef:null};
const identityFields=['productId','supplierName','storeName','licenseNumber','region','zone','woreda','contactPhone','contactEmail'];
cropProtectionRouter.post('/listings',requireAuth,validateBody(CropProtectionListingCreateSchema),async(req,res,next)=>{
  try{
    await ensureUserProfile(req.user!);
    const data={...req.body,supplierId:req.user!.id,...resetReview};
    const item=prisma?await prisma.$transaction(async(db:any)=>{await requireRegisteredProduct(data.productId,db);return db.cropProtectionListing.create({data});},{isolationLevel:'Serializable'}):
      await (async()=>{await requireRegisteredProduct(data.productId);const row={...data,id:randomUUID(),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};listings.set(row.id,row);return row;})();
    res.status(201).json({success:true,data:item,message:'Listing submitted for independent dealer review.'});
  }catch(e){next(e)}
});
cropProtectionRouter.patch('/listings/:id',requireAuth,validateBody(CropProtectionListingUpdateSchema),async(req,res,next)=>{
  try{
    const id=String(req.params.id);
    const update=async(db?:any)=>{
      const existing=db?await db.cropProtectionListing.findUnique({where:{id}}):listings.get(id);
      if(!existing)throw notFound();if(existing.supplierId!==req.user!.id)throw new ForbiddenError('Only the supplier may update this listing.');
      await requireRegisteredProduct(req.body.productId??existing.productId,db);
      const changed=identityFields.some(k=>k in req.body&&(req.body[k]??null)!==(existing[k]??null));
      const data={...req.body,...(changed || (existing.dealerReviewStatus==='rejected' && 'licenseNumber' in req.body)?resetReview:{})};
      if(db)return db.cropProtectionListing.update({where:{id},data});
      const row={...existing,...data,updatedAt:new Date().toISOString()};listings.set(id,row);return row;
    };
    const item=prisma?await prisma.$transaction((db:any)=>update(db),{isolationLevel:'Serializable'}):await update();
    res.json({success:true,data:item});
  }catch(e){next(e)}
});
cropProtectionRouter.delete('/listings/:id',requireAuth,async(req,res,next)=>{
  try{
    const id=String(req.params.id),existing=prisma?await prisma.cropProtectionListing.findUnique({where:{id}}):listings.get(id);
    if(!existing)throw notFound();if(existing.supplierId!==req.user!.id)throw new ForbiddenError('Only the supplier may withdraw this listing.');
    // Withdraw instead of deleting a supplier's private inquiry history.
    if(prisma)await prisma.cropProtectionListing.update({where:{id},data:{status:'inactive',...resetReview}});
    else listings.set(id,{...existing,status:'inactive',...resetReview,dealerReviewStatus:'pending',updatedAt:new Date().toISOString()});
    res.json({success:true,message:'Listing withdrawn.'});
  }catch(e){next(e)}
});

cropProtectionRouter.get('/admin/listings',...admin,async(_req,res,next)=>{
  try{const rows=prisma?await prisma.cropProtectionListing.findMany({include:{product:{select:{tradeName:true,registrationNumber:true,isVerified:true}}},orderBy:{updatedAt:'desc'},take:200}):[...listings.values()].map(l=>({...l,product:products.get(l.productId)}));res.json({success:true,data:rows});}catch(e){next(e)}
});
cropProtectionRouter.patch('/admin/listings/:id',...admin,validateBody(CropProtectionDealerDecisionSchema),async(req,res,next)=>{
  try{
    const id=String(req.params.id),input=req.body;
    const decide=async(db?:any)=>{
      const row=db?await db.cropProtectionListing.findUnique({where:{id}}):listings.get(id);
      if(!row)throw notFound();if(row.supplierId===req.user!.id)throw new ForbiddenError('Administrators cannot verify their own listings.');
      if(new Date(row.updatedAt).toISOString()!==input.expectedUpdatedAt)throw new BadRequestError('Listing changed; refresh before reviewing.');
      if(input.approved){if(!row.licenseNumber?.trim()||row.status==='inactive')throw new BadRequestError('An active listing and independently confirmed license are required.');await requireRegisteredProduct(row.productId,db);}
      const data={isVerifiedDealer:input.approved,dealerReviewStatus:input.approved?'approved':'rejected',dealerReviewerId:req.user!.id,dealerReviewedAt:new Date(),dealerReviewNote:input.note,dealerEvidenceRef:input.evidenceRef};
      const notification={userId:row.supplierId,title:input.approved?'Crop protection listing approved':'Crop protection listing rejected',message:'Open your supplier listings to view the decision.',type:'marketplace',link:'/crop-protection'};
      if(db){const updated=await db.cropProtectionListing.update({where:{id},data});await db.notification.create({data:notification});return updated;}
      const updated={...row,...data,dealerReviewedAt:data.dealerReviewedAt.toISOString(),updatedAt:new Date().toISOString()};listings.set(id,updated as CropProtectionListing);const nid=randomUUID();inMemoryStore.notifications.set(nid,{...notification,id:nid,read:false,createdAt:new Date().toISOString(),type:'marketplace'});return updated;
    };
    const data=prisma?await prisma.$transaction((db:any)=>decide(db),{isolationLevel:'Serializable'}):await decide();
    res.json({success:true,data});
  }catch(e){next(e)}
});

cropProtectionRouter.get('/admin/products',...admin,async(_req,res,next)=>{
  try{res.json({success:true,data:prisma?await prisma.cropProtectionProduct.findMany({include:{approvedUses:true},orderBy:{tradeName:'asc'},take:500}):[...products.values()]});}catch(e){next(e)}
});
cropProtectionRouter.post('/admin/products',...admin,validateBody(CropProtectionRegistrySchema),async(req,res,next)=>{
  try{
    const {confirmed,approvedUses,...input}=req.body;
    const now=new Date(),meta={isVerified:true,isSampleData:false,registrationStatus:'registered',lastVerifiedAt:now,registryReviewedAt:now,registryReviewerId:req.user!.id};
    const data=prisma?await prisma.$transaction(async(db:any)=>{
      const p=await db.cropProtectionProduct.upsert({where:{registrationNumber:input.registrationNumber},create:{...input,...meta,approvedUses:{create:approvedUses}},update:{...input,...meta,approvedUses:{deleteMany:{},create:approvedUses}},include:{approvedUses:true}});
      await db.cropProtectionListing.updateMany({where:{productId:p.id},data:resetReview});return p;
    },{isolationLevel:'Serializable'}):await (async()=>{
      const old=[...products.values()].find(p=>p.registrationNumber===input.registrationNumber),id=old?.id||randomUUID();
      const p={...input,...meta,id,lastVerifiedAt:now.toISOString(),registryReviewedAt:now.toISOString(),approvedUses:approvedUses.map((u:any)=>({...u,id:randomUUID(),productId:id}))};products.set(id,p);
      for(const l of listings.values())if(l.productId===id)listings.set(l.id,{...l,...resetReview,dealerReviewStatus:'pending',updatedAt:now.toISOString()});return p;
    })();
    res.status(201).json({success:true,data});
  }catch(e){next(e)}
});
cropProtectionRouter.delete('/admin/products/:id',...admin,async(req,res,next)=>{
  try{
    const id=String(req.params.id);
    if(prisma){await prisma.$transaction(async(db:any)=>{if(!(await db.cropProtectionProduct.updateMany({where:{id},data:{isVerified:false}})).count)throw new NotFoundError('Product not found.');await db.cropProtectionListing.updateMany({where:{productId:id},data:resetReview});},{isolationLevel:'Serializable'});}
    else{const p=products.get(id);if(!p)throw new NotFoundError('Product not found.');products.set(id,{...p,isVerified:false});for(const l of listings.values())if(l.productId===id)listings.set(l.id,{...l,...resetReview,dealerReviewStatus:'pending'});}
    res.json({success:true,message:'Product withdrawn from the catalogue.'});
  }catch(e){next(e)}
});

cropProtectionRouter.post('/listings/:id/inquiries',requireAuth,rateLimit({windowMs:3600000,limit:20,keyGenerator:req=>req.user!.id}),validateBody(CropProtectionInquirySchema),async(req,res,next)=>{
  try{
    const id=String(req.params.id);
    const {consentToShareContact,...input}=req.body;
    await ensureUserProfile(req.user!);
    const submit=async(db?:any)=>{
      const l=db?await db.cropProtectionListing.findFirst({where:{id,...publicOfferWhere,inStock:true,product:registryWhere}}):listings.get(id);
      if(!l||(!db&&(!offerApproved(l)||!l.inStock)))throw notFound();if(l.supplierId===req.user!.id)throw new BadRequestError('You cannot send an inquiry to your own listing.');
      const data={...input,listingId:id,senderId:req.user!.id};
      const notification={userId:l.supplierId,title:'New crop protection inquiry',message:'Open Crop Protection to view your supplier inquiry.',type:'marketplace',link:'/crop-protection'};
      if(db){const row=await db.cropProtectionInquiry.create({data});await db.notification.create({data:notification});return row;}
      const row={...data,id:randomUUID(),status:'pending',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};inquiries.set(row.id,row);
      const nid=randomUUID();inMemoryStore.notifications.set(nid,{...notification,id:nid,read:false,createdAt:new Date().toISOString(),type:'marketplace'});return row;
    };
    const data=prisma?await prisma.$transaction((db:any)=>submit(db),{isolationLevel:'Serializable'}):await submit();
    res.status(201).json({success:true,data,message:'Inquiry saved and supplier notified in Gebere 360.'});
  }catch(e){next(e)}
});
cropProtectionRouter.get('/inquiries',requireAuth,async(req,res,next)=>{
  try{
    const id=req.user!.id;
    const data=prisma?await prisma.cropProtectionInquiry.findMany({where:{OR:[{senderId:id},{listing:{supplierId:id}}]},include:{listing:{select:{id:true,supplierId:true,supplierName:true,packageSize:true,status:true}}},orderBy:{createdAt:'desc'},take:100}):
      [...inquiries.values()].filter(i=>i.senderId===id||listings.get(i.listingId)?.supplierId===id).map(i=>{const l=listings.get(i.listingId);return {...i,listing:l?{id:l.id,supplierId:l.supplierId,supplierName:l.supplierName,packageSize:l.packageSize,status:l.status}:undefined};});
    res.json({success:true,data});
  }catch(e){next(e)}
});
cropProtectionRouter.patch('/inquiries/:id',requireAuth,validateBody(MarketplaceInquiryUpdateSchema),async(req,res,next)=>{
  try{
    const id=String(req.params.id),row=prisma?await prisma.cropProtectionInquiry.findUnique({where:{id},include:{listing:true}}):inquiries.get(id);
    if(!row)throw new NotFoundError('Inquiry not found.');
    const supplier=prisma?row.listing.supplierId:listings.get(row.listingId)?.supplierId;
    if(supplier!==req.user!.id)throw new ForbiddenError('Only the receiving supplier may update this inquiry.');
    const data=prisma?await prisma.cropProtectionInquiry.update({where:{id},data:{status:req.body.status}}):({...row,status:req.body.status,updatedAt:new Date().toISOString()} as CropProtectionInquiryRecord);
    if(!prisma)inquiries.set(id,data);res.json({success:true,data});
  }catch(e){next(e)}
});

cropProtectionRouter.use((error: any, _req: any, _res: any, next: any) => {
  if (error?.code === 'P2034') return next(new AppError('The record changed. Refresh and try again.',409,'REVIEW_CONFLICT'));
  if (typeof error?.code === 'string' && /^P\d{4}$/.test(error.code)) return next(new AppError('Crop protection database request failed. Try again later.',503,'DATABASE_UNAVAILABLE'));
  next(error);
});
