import multer from 'multer';

const ALLOWED = ['application/pdf', 'image/jpeg', 'image/png'];

export const uploadDocs = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, cb) => (ALLOWED.includes(file.mimetype) ? cb(null, true) : cb(new Error('Only PDF, JPG or PNG files are allowed'))),
}).array('documents', 5);
