import crypto from 'crypto';
import config from 'config';

export type PresignParams = {
  objectKey: string;
  contentType: string;
  expiresInSec?: number;
};

export type PresignResult = {
  uploadUrl: string;
  objectKey: string;
  headers?: Record<string, string>;
  expiresAt: number; // epoch millis
  publicUrl?: string;
};

function presignMock(params: PresignParams): PresignResult {
  const baseUrl = config.get<string>('upload.mock.baseUrl');
  const expires = Math.max(60, params.expiresInSec ?? 300);
  const token = crypto.randomBytes(12).toString('hex');
  const url = `${baseUrl}/put/${encodeURIComponent(params.objectKey)}?ct=${encodeURIComponent(
    params.contentType
  )}&token=${token}&exp=${expires}`;
  const publicUrl = `${baseUrl}/objects/${encodeURIComponent(params.objectKey)}`;
  return {
    uploadUrl: url,
    objectKey: params.objectKey,
    headers: { 'Content-Type': params.contentType },
    expiresAt: Date.now() + expires * 1000,
    publicUrl,
  };
}

async function presignS3(params: PresignParams): Promise<PresignResult> {
  const bucket = config.has('upload.s3.bucket') ? config.get<string>('upload.s3.bucket') : process.env.UPLOAD_S3_BUCKET;
  const region = config.has('upload.s3.region') ? config.get<string>('upload.s3.region') : process.env.UPLOAD_S3_REGION;
  const publicBaseUrl = config.has('upload.s3.publicBaseUrl') ? config.get<string>('upload.s3.publicBaseUrl') : process.env.UPLOAD_S3_PUBLIC_BASE_URL;
  if (!bucket || !region) {
    throw new Error('S3 presign configuration missing: bucket/region');
  }
  const awsS3 = require('@aws-sdk/client-s3');
  const presigner = require('@aws-sdk/s3-request-presigner');

  const credentials = (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY)
    ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID!, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY! }
    : undefined;

  const client = new awsS3.S3Client({ region, credentials });
  const expires = Math.max(60, params.expiresInSec ?? 300);
  const cmd = new awsS3.PutObjectCommand({ Bucket: bucket, Key: params.objectKey, ContentType: params.contentType });
  const uploadUrl = await presigner.getSignedUrl(client, cmd, { expiresIn: expires });
  return {
    uploadUrl,
    objectKey: params.objectKey,
    headers: { 'Content-Type': params.contentType },
    expiresAt: Date.now() + expires * 1000,
    publicUrl: publicBaseUrl ? `${publicBaseUrl.replace(/\/$/, '')}/${params.objectKey}` : undefined,
  };
}

async function presignOSS(params: PresignParams): Promise<PresignResult> {
  const bucket = config.has('upload.oss.bucket') ? config.get<string>('upload.oss.bucket') : process.env.OSS_BUCKET;
  const endpoint = config.has('upload.oss.endpoint') ? config.get<string>('upload.oss.endpoint') : process.env.OSS_ENDPOINT;
  const publicBaseUrl = config.has('upload.oss.publicBaseUrl') ? config.get<string>('upload.oss.publicBaseUrl') : process.env.OSS_PUBLIC_BASE_URL;
  const accessKeyId = process.env.OSS_ACCESS_KEY_ID;
  const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET;
  if (!bucket || !endpoint || !accessKeyId || !accessKeySecret) {
    throw new Error('OSS presign configuration missing: bucket/endpoint/access keys');
  }
  const OSS = require('ali-oss');
  const client = new OSS({
    bucket,
    endpoint,
    accessKeyId,
    accessKeySecret,
  });
  const expires = Math.max(60, params.expiresInSec ?? 300);
  const uploadUrl: string = client.signatureUrl(params.objectKey, {
    expires,
    method: 'PUT',
    'Content-Type': params.contentType,
  });
  return {
    uploadUrl,
    objectKey: params.objectKey,
    headers: { 'Content-Type': params.contentType },
    expiresAt: Date.now() + expires * 1000,
    publicUrl: publicBaseUrl ? `${publicBaseUrl.replace(/\/$/, '')}/${params.objectKey}` : undefined,
  };
}

export const uploadService = {
  async presign(params: PresignParams): Promise<PresignResult> {
    const provider = (process.env.UPLOAD_PROVIDER || config.get<string>('upload.provider') || 'mock').toLowerCase();
    if (provider === 's3') {
      return presignS3(params);
    }
    if (provider === 'oss') {
      return presignOSS(params);
    }
    return presignMock(params);
  },
  async deleteObject(objectKey: string): Promise<boolean> {
    const provider = (process.env.UPLOAD_PROVIDER || config.get<string>('upload.provider') || 'mock').toLowerCase();
    if (provider === 's3') {
      const bucket = config.has('upload.s3.bucket') ? config.get<string>('upload.s3.bucket') : process.env.UPLOAD_S3_BUCKET;
      const region = config.has('upload.s3.region') ? config.get<string>('upload.s3.region') : process.env.UPLOAD_S3_REGION;
      if (!bucket || !region) throw new Error('S3 delete configuration missing: bucket/region');
      const awsS3 = require('@aws-sdk/client-s3');
      const credentials = (process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY)
        ? { accessKeyId: process.env.AWS_ACCESS_KEY_ID!, secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY! }
        : undefined;
      const client = new awsS3.S3Client({ region, credentials });
      await client.send(new awsS3.DeleteObjectCommand({ Bucket: bucket, Key: objectKey }));
      return true;
    }
    if (provider === 'oss') {
      const bucket = config.has('upload.oss.bucket') ? config.get<string>('upload.oss.bucket') : process.env.OSS_BUCKET;
      const endpoint = config.has('upload.oss.endpoint') ? config.get<string>('upload.oss.endpoint') : process.env.OSS_ENDPOINT;
      const accessKeyId = process.env.OSS_ACCESS_KEY_ID;
      const accessKeySecret = process.env.OSS_ACCESS_KEY_SECRET;
      if (!bucket || !endpoint || !accessKeyId || !accessKeySecret) throw new Error('OSS delete configuration missing');
      const OSS = require('ali-oss');
      const client = new OSS({ bucket, endpoint, accessKeyId, accessKeySecret });
      await client.delete(objectKey);
      return true;
    }
    // mock: no-op
    return true;
  }
};
