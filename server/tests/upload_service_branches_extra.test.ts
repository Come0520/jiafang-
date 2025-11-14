describe('uploadService branches', () => {
  beforeEach(() => {
    jest.resetModules()
    delete process.env.UPLOAD_PROVIDER
    delete process.env.UPLOAD_S3_BUCKET
    delete process.env.UPLOAD_S3_REGION
    delete process.env.OSS_BUCKET
    delete process.env.OSS_ENDPOINT
    delete process.env.OSS_ACCESS_KEY_ID
    delete process.env.OSS_ACCESS_KEY_SECRET
  })

  test('presign mock returns headers and publicUrl', async () => {
    process.env.UPLOAD_PROVIDER = 'mock'
    const { uploadService } = await import('../src/services/upload')
    const res = await uploadService.presign({ objectKey: 'a/b.png', contentType: 'image/png' })
    expect(res.headers?.['Content-Type']).toBe('image/png')
    expect(typeof res.publicUrl).toBe('string')
  })

  test('presign s3 throws when missing config', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: () => { throw new Error('no') } }))
    process.env.UPLOAD_PROVIDER = 's3'
    const { uploadService } = await import('../src/services/upload')
    await expect(uploadService.presign({ objectKey: 'x', contentType: 'text/plain' })).rejects.toThrow(/S3 presign configuration missing/i)
  })

  test('presign oss throws when missing config', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: () => { throw new Error('no') } }))
    process.env.UPLOAD_PROVIDER = 'oss'
    const { uploadService } = await import('../src/services/upload')
    await expect(uploadService.presign({ objectKey: 'x', contentType: 'text/plain' })).rejects.toThrow(/OSS presign configuration missing/i)
  })

  test('delete s3 throws when missing config', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: () => { throw new Error('no') } }))
    process.env.UPLOAD_PROVIDER = 's3'
    const { uploadService } = await import('../src/services/upload')
    await expect(uploadService.deleteObject('x')).rejects.toThrow(/S3 delete configuration missing/i)
  })

  test('delete oss throws when missing config', async () => {
    jest.resetModules()
    jest.doMock('config', () => ({ has: () => false, get: () => { throw new Error('no') } }))
    process.env.UPLOAD_PROVIDER = 'oss'
    const { uploadService } = await import('../src/services/upload')
    await expect(uploadService.deleteObject('x')).rejects.toThrow(/OSS delete configuration missing/i)
  })
})
