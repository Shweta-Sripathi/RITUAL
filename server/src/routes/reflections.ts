import { Router, Response } from 'express';
import { Types } from 'mongoose';
import { Reflection, ReflectionPeriodType, IReflectionFields } from '../models/Reflection.js';
import { AuthRequest, requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

const VALID_PERIODS: ReflectionPeriodType[] = ['daily', 'weekly', 'monthly'];

function serializeReflection(doc: {
  _id: unknown;
  periodType: ReflectionPeriodType;
  periodKey: string;
  fields: IReflectionFields;
  rating: number | null;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    id: String(doc._id),
    periodType: doc.periodType,
    periodKey: doc.periodKey,
    fields: doc.fields || {},
    rating: doc.rating ?? null,
    createdAt: doc.createdAt,
    updatedAt: doc.updatedAt,
  };
}

router.get('/', async (req: AuthRequest, res: Response) => {
  try {
    const periodType = req.query.periodType as ReflectionPeriodType | undefined;
    const filter: Record<string, unknown> = { userId: req.userId };
    if (periodType && VALID_PERIODS.includes(periodType)) {
      filter.periodType = periodType;
    }

    const entries = await Reflection.find(filter).sort({ periodKey: -1 }).limit(100).lean();
    res.json({ reflections: entries.map(serializeReflection) });
  } catch {
    res.status(500).json({ error: 'Could not load reflections.' });
  }
});

router.get('/:periodType/:periodKey', async (req: AuthRequest, res: Response) => {
  try {
    const periodType = String(req.params.periodType);
    const periodKey = String(req.params.periodKey);
    if (!VALID_PERIODS.includes(periodType as ReflectionPeriodType)) {
      res.status(400).json({ error: 'Invalid reflection period type.' });
      return;
    }

    const entry = await Reflection.findOne({
      userId: req.userId,
      periodType,
      periodKey,
    }).lean();

    res.json({ reflection: entry ? serializeReflection(entry) : null });
  } catch {
    res.status(500).json({ error: 'Could not load reflection.' });
  }
});

router.put('/:periodType/:periodKey', async (req: AuthRequest, res: Response) => {
  try {
    const periodType = String(req.params.periodType);
    const periodKey = String(req.params.periodKey);
    if (!VALID_PERIODS.includes(periodType as ReflectionPeriodType)) {
      res.status(400).json({ error: 'Invalid reflection period type.' });
      return;
    }

    if (!periodKey || periodKey.length > 20) {
      res.status(400).json({ error: 'Invalid period key.' });
      return;
    }

    const { fields = {}, rating = null } = req.body as {
      fields?: IReflectionFields;
      rating?: number | null;
    };

    const cleanFields: IReflectionFields = {};
    const allowedKeys: (keyof IReflectionFields)[] = [
      'wentWell',
      'couldImprove',
      'notes',
      'achievements',
      'challenges',
      'habitsAttention',
      'nextWeekPlans',
      'progress',
      'improvements',
      'inconsistencies',
      'futureGoals',
    ];

    for (const key of allowedKeys) {
      if (typeof fields[key] === 'string') {
        cleanFields[key] = fields[key]!.slice(0, 5000);
      }
    }

    const cleanRating =
      typeof rating === 'number' && rating >= 1 && rating <= 5 ? Math.round(rating) : null;

    const updated = await Reflection.findOneAndUpdate(
      { userId: req.userId, periodType, periodKey },
      {
        $set: {
          fields: cleanFields,
          rating: cleanRating,
        },
      },
      { upsert: true, new: true }
    );

    res.json({ reflection: serializeReflection(updated) });
  } catch (err) {
    console.error('Save reflection error:', err);
    res.status(500).json({ error: 'Could not save reflection.' });
  }
});

router.delete('/:id', async (req: AuthRequest, res: Response) => {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ error: 'Invalid reflection ID.' });
      return;
    }

    const deleted = await Reflection.findOneAndDelete({ _id: id, userId: req.userId });
    if (!deleted) {
      res.status(404).json({ error: 'Reflection not found.' });
      return;
    }
    res.json({ ok: true, id });
  } catch {
    res.status(500).json({ error: 'Could not delete reflection.' });
  }
});

export default router;
