declare module 'aura:static' {
  const assets: Record<string, readonly [mime: string, encoded: string, etag: string]>
  export default assets
}
