import assert from 'node:assert/strict'
import test from 'node:test'
import { createSectionId } from './createSectionId.js'

test('새 강의는 1번부터 시작하고 이미 사용한 번호는 건너뛴다', () => {
  assert.equal(createSectionId([]), 'section-1')
  const sections = [{ sectionId: 'section-1' }, { sectionId: 'section-2' }]
  assert.equal(createSectionId(sections), 'section-3')
})

test('기존 형식의 ID와 새 번호가 섞여 있어도 중복되지 않는다', () => {
  const sections = [
    { sectionId: 'a974f63a-de12-4cc4-8d38-75b205baa261' },
    { sectionId: 'section-1' },
  ]
  assert.equal(createSectionId(sections), 'section-2')
})
