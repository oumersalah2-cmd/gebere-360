import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import {
  labAction,
  stages,
  price,
  type Lab,
  type SampleRecord,
} from '@gebere/shared';
import { inMemoryStore, prisma, isUsingPrisma as db } from '../lib/db';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from '../middleware/errorHandler';

type Row = SampleRecord & { openPlot: string | null; audit: string[] };
const labs = new Map<string, Lab>(),
  samples = new Map<string, Row>();
const invalid = (message: string): never => {
  throw new BadRequestError(message);
};
export const labsRouter = Router();
labsRouter.route('/').get(handle).post(handle);
async function handle(
  req: import('express').Request,
  res: import('express').Response,
  next: import('express').NextFunction,
) {
  try {
    const user = req.user!,
      admin = user.role === 'admin',
      at = new Date().toISOString();
    const staff = () => {
      if (!admin) throw new ForbiddenError('Administrator required');
    };
    const owned = async (id: string) => {
      const p = db
        ? await prisma.landRecord.findUnique({ where: { id } })
        : inMemoryStore.landRecords.get(id);
      if (!p || p.userId !== user.id) throw new NotFoundError('Plot not found');
      return p;
    };
    if (req.method === 'POST') {
      const parsed = labAction.safeParse(req.body);
      if (!parsed.success)
        throw new BadRequestError(
          parsed.error.issues
            .map((i) => i.path.join('.') + ' ' + i.message)
            .join('; '),
        );
      const a = parsed.data;
      if (a.action === 'publish') {
        staff();
        const data = { id: randomUUID(), active: true, data: a.offer };
        if (db) await prisma.soilLab.create({ data });
        else labs.set(data.id, data);
      } else if (a.action === 'pause') {
        staff();
        if (db)
          await prisma.soilLab.update({
            where: { id: a.id },
            data: { active: a.active },
          });
        else {
          const lab = labs.get(a.id);
          if (lab) lab.active = a.active;
        }
      } else if (a.action === 'request') {
        const plot = await owned(a.plotId);
        const lab: Lab | undefined = db
          ? await prisma.soilLab.findUnique({ where: { id: a.labId } })
          : labs.get(a.labId);
        if (!lab?.active)
          throw new BadRequestError('Choose an active laboratory.');
        const data: Row = {
          id: 'GS-' + randomUUID(),
          version: 0,
          labId: a.labId,
          plotId: plot.id,
          openPlot: plot.id,
          audit: [user.id],
          data: {
            offer: lab.data,
            plot: plot.plotName,
            affordable: a.affordable,
            events: [{ stage: 'requested', at, note: '' }],
          },
        };
        if (db) await prisma.soilSample.create({ data });
        else {
          if ([...samples.values()].some((s) => s.openPlot === plot.id))
            invalid('Sample already open.');
          samples.set(data.id, data);
        }
      } else {
        const s: Row | undefined = db
          ? await prisma.soilSample.findUnique({ where: { id: a.id } })
          : samples.get(a.id);
        if (!s) throw new NotFoundError('Sample not found');
        if (a.stage === 'cancelled') await owned(s.plotId);
        else staff();
        const prev = s.data.events[s.data.events.length - 1].stage;
        if (!s.openPlot || a.version !== s.version)
          invalid('Sample changed. Refresh the page.');
        if (a.stage === 'cancelled') {
          if (prev !== 'requested') invalid('Already collected.');
        } else if (a.stage === 'rejected') {
          if (!a.note) invalid('Give a rejection reason.');
        } else if (stages[stages.indexOf(prev) + 1] !== a.stage)
          invalid('Invalid sample stage.');
        if (a.stage === 'collected' && !a.note)
          invalid('Enter collection method and depth.');
        const data = {
          ...s.data,
          events: [...s.data.events, { stage: a.stage, at, note: a.note }],
        };
        if (a.stage === 'reported') {
          if (!a.result) throw new BadRequestError('Lab result required.');
          data.result = {
            ...a.result,
            sampleId: s.id,
            source: data.offer.name,
            date: at.slice(0, 10),
            cost: price(data.offer).due,
            affordable: data.affordable,
          };
        }
        const patch = {
          data,
          version: s.version + 1,
          audit: [...s.audit, user.id],
          openPlot: ['verified', 'cancelled', 'rejected'].includes(a.stage)
            ? null
            : s.plotId,
        };
        if (db) {
          if (
            !(
              await prisma.soilSample.updateMany({
                where: { id: s.id, version: s.version },
                data: patch,
              })
            ).count
          )
            invalid('Refresh the page.');
        } else samples.set(s.id, { ...s, ...patch });
      }
    }
    const list: Lab[] = db
      ? await prisma.soilLab.findMany({ where: admin ? {} : { active: true } })
      : [...labs.values()].filter((l) => admin || l.active);
    const rows: Row[] = db
      ? await prisma.soilSample.findMany({
          where: admin ? {} : { plot: { userId: user.id } },
        })
      : [...samples.values()].filter(
          (s) =>
            admin ||
            inMemoryStore.landRecords.get(s.plotId)?.userId === user.id,
        );
    res.set('Cache-Control', 'no-store').json({
      success: true,
      data: {
        admin,
        labs: list,
        samples: rows
          .map(({ audit, openPlot, ...s }) => {
            if (!admin && s.data.events.at(-1)?.stage !== 'verified') {
              s.data = { ...s.data };
              delete s.data.result;
            }
            return s;
          })
          .sort((a, b) =>
            b.data.events[0].at.localeCompare(a.data.events[0].at),
          ),
      },
    });
  } catch (e) {
    next(
      (e as { code?: string }).code === 'P2002'
        ? new BadRequestError('Sample already open.')
        : e,
    );
  }
}

export async function verifiedSoil(id: string, plotId: string) {
  const s: Row | undefined = db
    ? await prisma.soilSample.findUnique({ where: { id } })
    : samples.get(id);
  if (
    !s ||
    s.plotId !== plotId ||
    s.data.events.at(-1)?.stage !== 'verified' ||
    !s.data.result
  )
    throw new BadRequestError('Use a verified sample for this plot.');
  return s.data.result;
}
