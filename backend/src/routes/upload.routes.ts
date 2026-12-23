import crypto from 'crypto';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { Router } from 'express';
import { env } from '../config/env';
import { ApiError, asyncHandler, ok } from '../middleware/error';
import { requireAuth } from '../middleware/auth';

const uploadDir = path.resolve(process.cwd(), env.UPLOAD_DIR);
fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().slice(0, 5) || '.jpg';
    cb(null, `${crypto.randomBytes(10).toString('hex')}${ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (/^image\/(jpe?g|png|webp)$/i.test(file.mimetype)) return cb(null, true);
    cb(new ApiError(400, 'INVALID_FILE', 'Only JPEG, PNG and WebP images are allowed'));
  },
});

const router = Router();

/**
 * Dev/local uploads stored on disk and served from /uploads.
 * Swap the storage engine for S3/GCS in production — the response shape stays
 * the same ({ url }), so clients do not change.
 */
router.post(
  '/',
  requireAuth,
  upload.single('file'),
  asyncHandler(async (req: any, res) => {
    if (!req.file) return ok(res, { error: { code: 'VALIDATION', message: 'file is required' } }, 400);
    const url = `${env.PUBLIC_BASE_URL}/uploads/${req.file.filename}`;
    return ok(res, { url, kind: req.body?.kind ?? 'property' }, 201);
  }),
);

export default router;