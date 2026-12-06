import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Router } from 'express';
import multer from 'multer';
import { UPLOADS_DIR } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { HttpError, isStaffAuth, requireAuth, requireRoles } from '../middleware/auth.js';

export const filesRouter = Router();
filesRouter.use(requireAuth);

const ALLOWED_BUCKETS = new Set(['residents', 'documents', 'receipts', 'complaints']);
const ALLOWED_MIME_TYPES = new Set(['image/webp', 'image/png', 'image/jpeg', 'application/pdf']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_FILE_BYTES },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new HttpError(400, 'Unsupported file type. Allowed: WebP, PNG, JPEG, PDF.'));
      return;
    }
    cb(null, true);
  },
});

function resolveSafePath(bucket: string, relPath: string): string {
  if (!ALLOWED_BUCKETS.has(bucket)) {
    throw new HttpError(400, 'Invalid storage bucket.');
  }
  if (!relPath || relPath.includes('\0')) {
    throw new HttpError(400, 'Invalid file path.');
  }
  const bucketRoot = path.resolve(UPLOADS_DIR, bucket);
  const resolved = path.resolve(bucketRoot, relPath);
  if (!resolved.startsWith(bucketRoot + path.sep)) {
    throw new HttpError(403, 'Path traversal attempt blocked.');
  }
  return resolved;
}

function extensionForMime(mime: string): string {
  switch (mime) {
    case 'image/webp':
      return '.webp';
    case 'image/png':
      return '.png';
    case 'image/jpeg':
      return '.jpg';
    case 'application/pdf':
      return '.pdf';
    default:
      return '.bin';
  }
}

// Upload resident avatar -> uploads/residents/
filesRouter.post(
  '/upload/resident-avatar/:residentId',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'receptionist']),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) throw new HttpError(400, 'File is required.');
      const residentId = String(req.params.residentId);
      const resident = await prisma.resident.findUnique({ where: { id: residentId } });
      if (!resident) throw new HttpError(404, 'Resident not found.');

      const filename = `${residentId}-${crypto.randomUUID()}${extensionForMime(file.mimetype)}`;
      const fullPath = resolveSafePath('residents', filename);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, file.buffer);

      await prisma.resident.update({
        where: { id: residentId },
        data: { profileImagePath: `residents/${filename}` },
      });

      res.status(201).json({ path: `residents/${filename}` });
    } catch (err) {
      next(err);
    }
  }
);

// Upload resident KYC/agreement document -> uploads/documents/
filesRouter.post(
  '/upload/resident-document/:residentId',
  requireRoles(['super_admin', 'hostel_admin', 'warden', 'receptionist']),
  upload.single('file'),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) throw new HttpError(400, 'File is required.');
      const residentId = String(req.params.residentId);
      const documentType = String(req.body.document_type || 'Identity Document');
      const resident = await prisma.resident.findUnique({ where: { id: residentId } });
      if (!resident) throw new HttpError(404, 'Resident not found.');

      const filename = `${residentId}-${crypto.randomUUID()}${extensionForMime(file.mimetype)}`;
      const relPath = `documents/${filename}`;
      const fullPath = resolveSafePath('documents', filename);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, file.buffer);

      const record = await prisma.residentDocument.create({
        data: {
          hostelId: resident.hostelId,
          residentId,
          documentType,
          fileName: path.basename(file.originalname).slice(0, 120),
          storagePath: relPath,
          mimeType: file.mimetype,
          fileSizeBytes: file.size,
          verified: false,
          uploadedBy: req.auth!.userId,
        },
      });

      res.status(201).json({
        id: record.id,
        hostel_id: record.hostelId,
        resident_id: record.residentId,
        document_type: record.documentType,
        file_name: record.fileName,
        storage_path: record.storagePath,
        mime_type: record.mimeType,
        file_size_bytes: record.fileSizeBytes,
        verified: record.verified,
        uploaded_by: record.uploadedBy,
        created_at: record.createdAt.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

// Upload complaint attachment -> uploads/complaints/
filesRouter.post(
  '/upload/complaint-attachment',
  requireAuth,
  upload.single('file'),
  async (req, res, next) => {
    try {
      const file = req.file;
      if (!file) throw new HttpError(400, 'File is required.');
      const filename = `${req.auth!.userId}-${crypto.randomUUID()}${extensionForMime(file.mimetype)}`;
      const fullPath = resolveSafePath('complaints', filename);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, file.buffer);
      res.status(201).json({ path: `complaints/${filename}` });
    } catch (err) {
      next(err);
    }
  }
);

// Authenticated, authorized download endpoint (Never serve uploads/ via static middleware)
filesRouter.get('/:bucket/:filename', requireAuth, async (req, res, next) => {
  try {
    const bucket = String(req.params.bucket);
    const filename = String(req.params.filename);
    const fullPath = resolveSafePath(bucket, filename);
    const storagePath = `${bucket}/${filename}`;

    if (bucket === 'documents' && !isStaffAuth(req.auth!)) {
      const ownedDoc = await prisma.residentDocument.findFirst({
        where: { storagePath, residentId: req.auth!.residentId ?? '__none__' },
      });
      if (!ownedDoc) {
        throw new HttpError(403, 'You do not have permission to access this document.');
      }
    }

    if (!fs.existsSync(fullPath)) {
      throw new HttpError(404, 'File not found.');
    }

    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.sendFile(fullPath);
  } catch (err) {
    next(err);
  }
});
