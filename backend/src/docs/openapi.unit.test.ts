import { describe, expect, it } from 'vitest'
import { openApiDocument } from './openapi.js'

describe('OpenAPI I11', () => {
  it('documenta GET /fotos/{id}/arquivo', () => {
    expect(openApiDocument.paths).toHaveProperty('/fotos/{id}/arquivo')
    expect(openApiDocument.paths['/fotos/{id}/arquivo']?.get?.security).toEqual([{ bearerAuth: [] }])
  })
})
