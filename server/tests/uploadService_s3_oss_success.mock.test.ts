describe('uploadService s3/oss success', () => {
  test('oss presign and delete', async () => {
    jest.resetModules()
    process.env.OSS_ACCESS_KEY_ID = 'akid'
    process.env.OSS_ACCESS_KEY_SECRET = 'aksecret'
    jest.doMock('config', () => ({ has: (k: string) => ['upload.provider','upload.oss.bucket','upload.oss.endpoint','upload.oss.publicBaseUrl'].includes(k), get: (k: string) => {
      if (k === 'upload.provider') return 'oss'
      if (k === 'upload.oss.bucket') return 'b'
      if (k === 'upload.oss.endpoint') return 'e'
      if (k === 'upload.oss.publicBaseUrl') return 'https://oss.example/public'
      return 'x'
    } }))
    jest.mock('ali-oss', () => class {
      constructor(_: any) {}
      signatureUrl(_: string, __: any) { return 'https://signed-oss.url' }
      delete(_: string) { return Promise.resolve(true) }
    }, { virtual: true })
    const { uploadService } = await import('../src/services/upload')
    const presigned = await uploadService.presign({ objectKey: 'k2', contentType: 'text/plain' })
    expect(typeof presigned.uploadUrl).toBe('string')
    const ok = await uploadService.deleteObject('k2')
    expect(ok).toBe(true)
  })
})
