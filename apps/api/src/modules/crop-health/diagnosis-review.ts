import { randomBytes, randomUUID, createHash } from 'node:crypto';
import type { CropDiagnosisReview as ReviewRow, Prisma } from '@prisma/client';
import type { DiagnosisRequestInput, DiagnosisReview, DiagnosisReviewDecision, DiagnosisReviewReason, DiagnosisReviewStatus, PendingDiagnosisReview, AdminDiagnosisReview } from '@gebere/shared';
import { isUsingPrisma, prisma, ensureUserProfile, inMemoryStore } from '../../lib/db';
import type { AuthenticatedUser } from '../../middleware/auth';
import { AppError, BadRequestError, NotFoundError } from '../../middleware/errorHandler';

const memory = new Map<string, ReviewRow>();
const retention = 30 * 24 * 60 * 60 * 1000;
const hashReceipt = (receipt: string) => createHash('sha256').update(receipt).digest('hex');
const publicSelect = {
  id: true, crop: true, region: true, zone: true, reason: true, status: true,
  createdAt: true, expiresAt: true, reviewedAt: true, assessmentStatus: true,
  diseaseName: true, reviewerNote: true,
} as const;
type PublicRow = Prisma.CropDiagnosisReviewGetPayload<{ select: typeof publicSelect }>;

function publicReview(row: PublicRow): DiagnosisReview {
  return {
    id: row.id, crop: row.crop, region: row.region, zone: row.zone,
    reason: row.reason as DiagnosisReviewReason, status: row.status as DiagnosisReviewStatus,
    createdAt: row.createdAt.toISOString(), expiresAt: row.expiresAt.toISOString(),
    reviewedAt: row.reviewedAt?.toISOString() ?? null,
    assessmentStatus: row.assessmentStatus as DiagnosisReview['assessmentStatus'],
    diseaseName: row.diseaseName, reviewerNote: row.reviewerNote,
  };
}

// Never retain original file metadata or multi-frame images. The reviewer sees a
// bounded JPEG, not an arbitrary data URI or external URL.
async function privatePhoto(imageUrl: string): Promise<Buffer> {
  try {
    const encoded = imageUrl.split(',')[1];
    if (!encoded) throw Error('missing data');
    const sharp = (await import('sharp')).default;
    const input = sharp(Buffer.from(encoded, 'base64'), {limitInputPixels: 16_000_000});
    const meta = await input.metadata();
    if (!['jpeg','png','webp'].includes(meta.format ?? '') || (meta.pages ?? 1) > 1 || !meta.width || !meta.height)
      throw Error('invalid photo');
    return await input.rotate().resize(1280, 1280, {fit:'inside', withoutEnlargement:true})
      .flatten({background:'#ffffff'}).jpeg({quality:82}).toBuffer();
  } catch {
    throw new BadRequestError('Could not prepare this photo for review. Choose a valid JPEG, PNG or WebP photo.');
  }
}

// Purge the photo and close expired pending cases on queue activity. A scheduled
// database cleanup should also be configured before long-running deployment.
async function expirePending(now = new Date()) {
  if (isUsingPrisma) {
    await prisma.cropDiagnosisReview.updateMany({where:{status:'pending_review', expiresAt:{lte:now}}, data:{status:'expired', photo:null, observedSymptoms:null}});
  } else {
    for (const row of memory.values()) if (row.status === 'pending_review' && row.expiresAt <= now) {
      row.status = 'expired'; row.photo = null; row.observedSymptoms = null;
    }
  }
}

export async function queueDiagnosisReview(input: DiagnosisRequestInput, reason: DiagnosisReviewReason, user?: AuthenticatedUser): Promise<PendingDiagnosisReview> {
  if (!input.imageUrl || input.reviewIfUncertain !== true) throw new BadRequestError('Photo review permission is required.');
  const now = new Date();
  await expirePending(now);
  const photo = await privatePhoto(input.imageUrl);
  if (photo.byteLength > 2 * 1024 * 1024) throw new BadRequestError('Photo is too large for review. Choose a smaller photo.');
  const id = randomUUID();
  const receipt = user ? undefined : `${id}.${randomBytes(32).toString('base64url')}`;
  const data: ReviewRow = {
    id, userId:user?.id ?? null, guestReceiptHash:receipt ? hashReceipt(receipt) : null,
    crop: input.crop, region: input.region ?? null, zone: input.zone ?? null,
    observedSymptoms: input.observedSymptoms?.trim() || null,
    photo:new Uint8Array(photo), reason, status:'pending_review', assessmentStatus:null, diseaseName:null,
    reviewerNote:null, reviewerId:null, createdAt:now, expiresAt:new Date(now.getTime()+retention), reviewedAt:null,
  };
  // Check capacity and insert together; serialized DB transactions prevent
  // simultaneous requests from claiming the same remaining capacity.
  const checkLimits = (pending: number, own: number) => {
    if (pending >= 250) throw new AppError('Review queue is full. Try again later or consult a local agricultural agent.', 503, 'REVIEW_QUEUE_FULL');
    if (user && own >= 10) throw new AppError('You have too many pending reviews. Check their status before submitting another.', 429, 'REVIEW_LIMIT');
  };
  if (isUsingPrisma) {
    if (user) await ensureUserProfile(user);
    try {
      await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
        const pending = await tx.cropDiagnosisReview.count({where:{status:'pending_review'}});
        const own = user ? await tx.cropDiagnosisReview.count({where:{status:'pending_review',userId:user.id}}) : 0;
        checkLimits(pending,own);
        await tx.cropDiagnosisReview.create({data,select:{id:true}});
      },{isolationLevel:'Serializable'});
    } catch (error) {
      if ((error as {code?:string})?.code==='P2034') throw new AppError('The review queue is busy. Try again.',503,'REVIEW_QUEUE_BUSY');
      throw error;
    }
  } else {
    const pending = [...memory.values()].filter(row=>row.status==='pending_review');
    checkLimits(pending.length,user ? pending.filter(row=>row.userId===user.id).length : 0);
    memory.set(id,data);
  }
  return {...publicReview(data),status:'pending_review', ...(receipt ? {receipt} : {})};
}

export async function ownReviews(userId: string): Promise<DiagnosisReview[]> {
  await expirePending();
  const rows: PublicRow[] = isUsingPrisma ? await prisma.cropDiagnosisReview.findMany({
    where:{userId}, select:publicSelect, orderBy:{createdAt:'desc'}, take:50,
  }) : [...memory.values()].filter(row=>row.userId===userId).sort((a,b)=>b.createdAt.getTime()-a.createdAt.getTime()).slice(0,50);
  return rows.map(publicReview);
}

export async function reviewByReceipt(receipt: string): Promise<DiagnosisReview> {
  await expirePending();
  const guestReceiptHash = hashReceipt(receipt);
  const row: PublicRow | undefined | null = isUsingPrisma ? await prisma.cropDiagnosisReview.findUnique({
    where:{guestReceiptHash}, select:publicSelect,
  }) : [...memory.values()].find(row=>row.guestReceiptHash===guestReceiptHash && row.userId===null);
  if (!row) throw new NotFoundError('Review receipt not found.');
  return publicReview(row);
}

export async function pendingReviews(): Promise<DiagnosisReview[]> {
  await expirePending();
  const rows: PublicRow[] = isUsingPrisma ? await prisma.cropDiagnosisReview.findMany({
    where:{status:'pending_review'}, select:publicSelect, orderBy:{createdAt:'asc'}, take:50,
  }) : [...memory.values()].filter(row=>row.status==='pending_review').sort((a,b)=>a.createdAt.getTime()-b.createdAt.getTime()).slice(0,50);
  return rows.map(publicReview);
}

export async function adminReview(id: string): Promise<AdminDiagnosisReview> {
  await expirePending();
  const row: ReviewRow | undefined | null = isUsingPrisma ? await prisma.cropDiagnosisReview.findUnique({where:{id}}) : memory.get(id);
  if (!row) throw new NotFoundError('Review not found.');
  return {...publicReview(row), observedSymptoms:row.observedSymptoms, photoUrl:row.photo ? `data:image/jpeg;base64,${Buffer.from(row.photo).toString('base64')}` : null};
}

export async function decideReview(id: string, decision: DiagnosisReviewDecision, reviewerId: string): Promise<DiagnosisReview> {
  const now = new Date();
  await expirePending(now);
  const changes = {
    status:decision.action==='approve'?'approved':'needs_new_photo',
    assessmentStatus:decision.action==='approve'?decision.assessmentStatus:null,
    diseaseName:decision.action==='approve'?decision.diseaseName:null,
    reviewerNote:decision.note, reviewerId, reviewedAt:now, photo:null, observedSymptoms:null,
  };
  const conflict = new AppError('This review is no longer pending. Refresh the queue.', 409, 'REVIEW_ALREADY_DECIDED');
  const title = decision.action==='approve'?'Crop review completed':'New crop photo requested';
  const message = decision.action==='approve'?'An administrator reviewed your crop check. Open Gebere Vision AI to see the assessment.':'An administrator requested a clearer photo. Open Gebere Vision AI for details.';
  if (isUsingPrisma) {
    return await prisma.$transaction(async (tx: Prisma.TransactionClient) => {
      const updated = await tx.cropDiagnosisReview.updateMany({where:{id,status:'pending_review',expiresAt:{gt:now}},data:changes});
      if (!updated.count) throw conflict;
      const row = await tx.cropDiagnosisReview.findUniqueOrThrow({where:{id}});
      if (row.userId) await tx.notification.create({data:{userId:row.userId,title,message,type:'diagnosis',link:'/gebere-vision-ai'}});
      return publicReview(row);
    });
  }
  const row = memory.get(id);
  if (!row || row.status!=='pending_review' || row.expiresAt<=now) throw conflict;
  Object.assign(row,changes);
  if (row.userId) {
    const notificationId = randomUUID();
    inMemoryStore.notifications.set(notificationId,{id:notificationId,userId:row.userId,title,message,type:'diagnosis',read:false,link:'/gebere-vision-ai',createdAt:now.toISOString()});
  }
  return publicReview(row);
}
