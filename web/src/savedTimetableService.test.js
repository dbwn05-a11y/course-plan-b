import test from 'node:test'
import assert from 'node:assert/strict'
import { SavedTimetableService } from './savedTimetableService.js'
import { generateTimetables } from './timetableGenerator.js'

function fixture() {
  const { timetables } = generateTimetables([{
    courseId: 'c1',
    name: '테스트 강의',
    credits: 3,
    sections: [{
      sectionId: 's1',
      label: '01',
      unavailable: false,
      meetings: [{ day: 1, startMin: 540, endMin: 600 }],
    }],
  }])

  const data = new Map()
  let sequence = 0

  const repo = {
    async getAll() {
      return structuredClone([...data.values()]).sort((a, b) => b.createdAt - a.createdAt)
    },
    async save(name, timetable) {
      const planId = String(++sequence)
      const plan = {
        planId,
        name,
        createdAt: sequence,
        selectedCourses: structuredClone(timetable.selectedCourses),
      }
      data.set(planId, plan)
      return plan
    },
    async rename(id, name) {
      const plan = { ...data.get(id), name }
      data.set(id, plan)
      return plan
    },
    async remove(id) {
      const plan = data.get(id)
      if (!plan) throw new Error('없는 시간표')
      data.delete(id)
      return plan
    },
    async restore(plan) {
      if (data.has(plan.planId)) throw new Error('이미 존재하는 시간표')
      data.set(plan.planId, plan)
      return plan
    },
  }

  const service = new SavedTimetableService(repo)
  return { service, repo, state: service.getSnapshot, timetable: timetables[0], data }
}

test('목록을 불러오기 전에 저장을 차단한다', async () => {
  const { service, timetable, data } = fixture()
  assert.equal(await service.save('A', timetable), false)
  assert.equal(data.size, 0)
})

test('목록 조회에 실패해도 다시 불러올 수 있다', async () => {
  const { service, state, repo } = fixture()
  const getAll = repo.getAll
  repo.getAll = async () => { throw new Error('조회 실패') }
  assert.equal(await service.load(), false)
  assert.equal(state().ready, false)
  assert.equal(state().busy, false)
  repo.getAll = getAll
  assert.ok(await service.load())
  assert.equal(state().error, '')
})

test('시간표를 저장하고 이름을 변경하면 새 서비스에서도 조회된다', async () => {
  const { service, repo, timetable } = fixture()
  await service.load()
  assert.ok(await service.save('A', timetable))
  assert.ok(await service.rename('1', '수정한 이름'))
  const next = new SavedTimetableService(repo)
  await next.load()
  const [plan] = next.getSnapshot().plans
  assert.equal(plan.name, '수정한 이름')
  assert.deepEqual(plan.selectedCourses, timetable.selectedCourses)
})

test('저장 중 중복 요청을 차단한다', async () => {
  const { service, state, timetable } = fixture()
  await service.load()
  const first = service.save('A', timetable)
  assert.equal(state().busy, true)
  assert.equal(await service.save('B', timetable), false)
  assert.ok(await first)
  assert.equal(state().plans.length, 1)
})

test('저장에 실패하면 성공 메시지나 새 항목을 표시하지 않는다', async () => {
  const { service, repo, state, timetable } = fixture()
  await service.load()
  repo.save = async () => { throw new Error('저장 실패') }
  assert.equal(await service.save('A', timetable), false)
  assert.equal(state().message, '')
  assert.equal(state().error, '저장 실패')
  assert.equal(state().busy, false)
  assert.equal(state().plans.length, 0)
})

test('삭제 취소는 원래 ID, 이름, 시각과 수업 시간을 복원한다', async () => {
  const { service, state, timetable } = fixture()
  await service.load()
  await service.save('A', timetable)
  await service.save('B', timetable)
  const original = structuredClone(state().plans)
  const oldPlan = state().plans[1]
  assert.ok(await service.remove('1'))
  assert.equal(state().plans.length, 1)
  oldPlan.selectedCourses[0].section.meetings[0].day = 5
  assert.ok(await service.undoDelete())
  assert.deepEqual(state().plans, original)
  assert.equal(state().canUndo, false)
  assert.equal(await service.undoDelete(), false)
})

test('연속 삭제 후 마지막에 삭제한 항목만 복원한다', async () => {
  const { service, state, timetable } = fixture()
  await service.load()
  await service.save('A', timetable)
  await service.save('B', timetable)
  await service.remove('1')
  await service.remove('2')
  assert.ok(await service.undoDelete())
  assert.deepEqual(state().plans.map(plan => plan.name), ['B'])
  assert.equal(state().canUndo, false)
})

test('복원 실패 후 백업을 유지하여 다시 시도한다', async () => {
  const { service, state, repo, timetable } = fixture()
  await service.load()
  await service.save('A', timetable)
  await service.remove('1')
  const restore = repo.restore
  repo.restore = async () => { throw new Error('복원 실패') }
  assert.equal(await service.undoDelete(), false)
  assert.equal(state().canUndo, true)
  assert.equal(state().plans.length, 0)
  repo.restore = restore
  assert.ok(await service.undoDelete())
  assert.equal(state().plans[0].name, 'A')
})

test('구독자에게 상태 변경을 알리고 구독 해제 후 알림을 멈춘다', async () => {
  const { service, state, timetable } = fixture()
  const events = []
  const stop = service.subscribe(() => events.push(state().busy))
  await service.load()
  stop()
  await service.save('A', timetable)
  assert.deepEqual(events, [true, false])
})
