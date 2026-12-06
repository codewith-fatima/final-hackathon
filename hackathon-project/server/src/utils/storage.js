import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';
import { v2 as cloudinary } from 'cloudinary';

const EXT = { 'application/pdf': '.pdf', 'image/jpeg': '.jpg', 'image/png': '.png' };
const cloudReady = () => process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET;

export async function saveFile(file) {
  const meta = { originalName: file.originalname, mimeType: file.mimetype };
  if (cloudReady()) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET,
    });
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream({ folder: 'sahulat/provider-docs', resource_type: 'auto' }, (err, r) =>
        err ? reject(err) : resolve({ url: r.secure_url, publicId: r.public_id, ...meta })
      );
      stream.end(file.buffer);
    });
  }
  // Fallback when Cloudinary keys are not set: local disk (documented in README)
  const dir = path.resolve('uploads');
  await fs.mkdir(dir, { recursive: true });
  const name = `${Date.now()}-${crypto.randomBytes(4).toString('hex')}${EXT[file.mimetype]}`;
  await fs.writeFile(path.join(dir, name), file.buffer);
  return { url: `${process.env.SERVER_URL || 'http://localhost:5000'}/uploads/${name}`, publicId: name, ...meta };
}
