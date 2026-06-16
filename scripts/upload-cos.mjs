import COS from 'cos-nodejs-sdk-v5';
import dotenv from 'dotenv';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, relative, resolve } from 'node:path';

dotenv.config();

const [directoryArg = 'dist-cn'] = process.argv.slice(2);
const buildDir = resolve(directoryArg);
const bucket = process.env.COS_BUCKET_NAME;
const region = process.env.COS_REGION;
const secretId = process.env.COS_SECRET_ID || process.env.TENCENTCLOUD_SECRET_ID;
const secretKey = process.env.COS_SECRET_KEY || process.env.TENCENTCLOUD_SECRET_KEY;
const publicRead = process.env.COS_PUBLIC_READ !== '0';
const forceUpload = process.env.COS_FORCE_UPLOAD === '1';

if (!bucket || !region) {
  console.error('COS_BUCKET_NAME and COS_REGION are required.');
  process.exit(1);
}

if (!secretId || !secretKey) {
  console.error('COS_SECRET_ID/COS_SECRET_KEY or TENCENTCLOUD_SECRET_ID/TENCENTCLOUD_SECRET_KEY are required.');
  process.exit(1);
}

if (!existsSync(buildDir)) {
  console.error(`Build directory does not exist: ${buildDir}`);
  process.exit(1);
}

const cos = new COS({ SecretId: secretId, SecretKey: secretKey });

const mimeTypes = {
  '.css': 'text/css',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.js': 'application/javascript',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8',
  '.webp': 'image/webp',
  '.xml': 'application/xml',
};

function filesIn(dir, acc = []) {
  for (const entry of readdirSync(dir)) {
    const fullPath = resolve(dir, entry);
    if (statSync(fullPath).isDirectory()) filesIn(fullPath, acc);
    else acc.push(fullPath);
  }
  return acc;
}

function md5(filePath) {
  return createHash('md5').update(readFileSync(filePath)).digest('hex');
}

function getBucket() {
  return new Promise((resolvePromise, reject) => {
    cos.getBucket({ Bucket: bucket, Region: region }, (error, data) => {
      if (error) reject(error);
      else resolvePromise(data.Contents || []);
    });
  });
}

function deleteObjects(keys) {
  if (keys.length === 0) return Promise.resolve();
  return new Promise((resolvePromise, reject) => {
    cos.deleteMultipleObject({
      Bucket: bucket,
      Region: region,
      Objects: keys.map((Key) => ({ Key })),
    }, (error) => {
      if (error) reject(error);
      else resolvePromise();
    });
  });
}

function putObject(filePath, key, contentType) {
  return new Promise((resolvePromise, reject) => {
    cos.putObject({
      Bucket: bucket,
      Region: region,
      Key: key,
      Body: readFileSync(filePath),
      ContentType: contentType,
      CacheControl: contentType.startsWith('text/html') ? 'no-cache' : 'public, max-age=31536000, immutable',
      ACL: publicRead ? 'public-read' : undefined,
    }, (error) => {
      if (error) reject(error);
      else resolvePromise();
    });
  });
}

const localFiles = filesIn(buildDir).map((filePath) => {
  const key = relative(buildDir, filePath).replaceAll('\\', '/');
  return {
    filePath,
    key,
    contentType: mimeTypes[extname(filePath).toLowerCase()] || 'application/octet-stream',
    hash: md5(filePath),
  };
});

const remoteFiles = await getBucket();
const remoteHashes = new Map(remoteFiles.map((file) => [file.Key, String(file.ETag || '').replaceAll('"', '')]));
const localKeys = new Set(localFiles.map((file) => file.key));
const obsoleteKeys = remoteFiles.map((file) => file.Key).filter((key) => !localKeys.has(key));
const filesToUpload = forceUpload ? localFiles : localFiles.filter((file) => remoteHashes.get(file.key) !== file.hash);

console.log(`COS target: ${bucket} (${region})`);
console.log(`Local files: ${localFiles.length}`);
console.log(`Changed files: ${filesToUpload.length}`);
console.log(`Obsolete files: ${obsoleteKeys.length}`);

await deleteObjects(obsoleteKeys);

for (let index = 0; index < filesToUpload.length; index += 8) {
  const batch = filesToUpload.slice(index, index + 8);
  await Promise.all(batch.map((file) => putObject(file.filePath, file.key, file.contentType)));
  console.log(`Uploaded ${Math.min(index + batch.length, filesToUpload.length)}/${filesToUpload.length}`);
}

console.log('COS upload complete.');
