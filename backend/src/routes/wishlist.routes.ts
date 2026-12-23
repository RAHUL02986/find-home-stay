import { Router } from 'express';
import { asyncHandler, ok } from '../middleware/error';
import { requireAuth } from '../middleware/auth';
import { WishlistCollection } from '../models/Marketplace';
import { Property } from '../models/Property';

const router = Router();
router.use(requireAuth);

async function serialize(userId: string) {
  const docs = await WishlistCollection.find({ userId }).sort({ createdAt: 1 }).lean();
  return docs.map((d: any) => ({
    id: String(d._id),
    name: d.name,
    propertyIds: (d.propertyIds ?? []).map((id: any) => String(id)),
    createdAt: d.createdAt,
  }));
}

router.get(
  '/',
  asyncHandler(async (req: any, res) => {
    return ok(res, await serialize(req.user.id));
  }),
);

router.post(
  '/:propertyId',
  asyncHandler(async (req: any, res) => {
    const property = await Property.findById(req.params.propertyId);
    if (!property) return ok(res, { error: { code: 'NOT_FOUND', message: 'Property not found' } }, 404);
    const collectionId = req.body?.collectionId;
    const collections = await WishlistCollection.find({ userId: req.user.id });
    let target = collectionId ? collections.find((c: any) => String(c._id) === collectionId) : collections[0];
    if (!target) target = await WishlistCollection.create({ userId: req.user.id, name: 'Saved', propertyIds: [] });
    const id = property._id;
    if (target.propertyIds.some((p: any) => String(p) === String(id))) {
      target.propertyIds = target.propertyIds.filter((p: any) => String(p) !== String(id));
    } else {
      target.propertyIds.unshift(id as any);
    }
    await target.save();
    return ok(res, await serialize(req.user.id));
  }),
);

router.post(
  '/collections',
  asyncHandler(async (req: any, res) => {
    await WishlistCollection.create({ userId: req.user.id, name: String(req.body?.name ?? 'New list').slice(0, 60), propertyIds: [] });
    return ok(res, await serialize(req.user.id));
  }),
);

router.delete(
  '/collections/:id',
  asyncHandler(async (req: any, res) => {
    const count = await WishlistCollection.countDocuments({ userId: req.user.id });
    if (count <= 1) return ok(res, { error: { code: 'LAST_COLLECTION', message: 'Keep at least one list' } }, 400);
    await WishlistCollection.deleteOne({ _id: req.params.id, userId: req.user.id });
    return ok(res, await serialize(req.user.id));
  }),
);

export default router;