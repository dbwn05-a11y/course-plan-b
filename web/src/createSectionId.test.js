import assert from 'node:assert/strict'
import test from 'node:test'
import { createSectionId } from './createSectionId.js'

test('randomUUID가 있으면 브라우저에서 생성한 ID를 그대로 사용한다', () => {
  const id = 'a974f63a-de12-4cc4-8d38-75b205baa261'
  assert.equal(createSectionId({ randomUUID: () => id }), id)
})

test('randomUUID가 없어도 분반과 수업 시간 행에 UUID v4를 부여한다', () => {
  const source = { getRandomValues: bytes => bytes.fill(0xff) }
  assert.equal(createSectionId(source), 'ffffffff-ffff-4fff-bfff-ffffffffffff')
  source.getRandomValues = bytes => bytes.fill(0)
  assert.equal(createSectionId(source), '00000000-0000-4000-8000-000000000000')
})
