class PlanMemento {
  #snapshot

  constructor(plan) {
    this.#snapshot = structuredClone(plan)
  }

  restore() {
    return structuredClone(this.#snapshot)
  }
}

class DeletePlanCommand {
  #backup

  constructor(repository, planId) {
    this.repository = repository
    this.planId = planId
  }

  async execute() {
    const deleted = await this.repository.remove(this.planId)
    this.#backup = new PlanMemento(deleted)
  }

  async undo() {
    if (!this.#backup) {
      throw new Error('복원할 시간표가 없습니다.')
    }

    const plan = await this.repository.restore(this.#backup.restore())
    this.#backup = null
    return plan
  }
}

export class SavedTimetableService {
  #listeners = new Set()
  #lastDelete = null
  #state = {
    plans: [],
    ready: false,
    busy: false,
    canUndo: false,
    error: '',
    message: '',
  }

  constructor(repository) {
    this.repository = repository
  }

  getSnapshot = () => this.#state

  subscribe = listener => {
    this.#listeners.add(listener)
    return () => this.#listeners.delete(listener)
  }

  #update(changes) {
    this.#state = {
      ...this.#state,
      ...changes,
      canUndo: this.#lastDelete !== null,
    }

    for (const listener of this.#listeners) {
      listener()
    }
  }

  async #run(action, message, loading = false) {
    if (this.#state.busy) return false

    if (!loading && !this.#state.ready) {
      this.#update({ error: '저장 목록을 먼저 불러와 주세요.' })
      return false
    }

    this.#update({ busy: true, error: '', message: '' })

    try {
      const plans = await action()
      this.#update({ plans, ready: true, busy: false, message })
      return true
    } catch (error) {
      const reason = error?.code
        ? '저장소에 접근하지 못했습니다. 로그인과 연결 상태를 확인해 주세요.'
        : error?.message || '요청을 처리하지 못했습니다.'

      this.#update({ busy: false, error: reason })
      return false
    }
  }

  #merge(plan) {
    const others = this.#state.plans.filter(
      item => item.planId !== plan.planId,
    )

    return [plan, ...others].sort((a, b) => b.createdAt - a.createdAt)
  }

  load() {
    return this.#run(() => this.repository.getAll(), '', true)
  }

  save(name, timetable) {
    return this.#run(async () => {
      const plan = await this.repository.save(name, timetable)
      return this.#merge(plan)
    }, '시간표를 저장했습니다.')
  }

  rename(planId, name) {
    return this.#run(async () => {
      const plan = await this.repository.rename(planId, name)
      return this.#merge(plan)
    }, '시간표 이름을 수정했습니다.')
  }

  remove(planId) {
    return this.#run(async () => {
      const command = new DeletePlanCommand(this.repository, planId)
      await command.execute()
      this.#lastDelete = command
      return this.#state.plans.filter(plan => plan.planId !== planId)
    }, '시간표를 삭제했습니다.')
  }

  undoDelete() {
    return this.#run(async () => {
      if (!this.#lastDelete) {
        throw new Error('복원할 시간표가 없습니다.')
      }

      const plan = await this.#lastDelete.undo()
      this.#lastDelete = null
      return this.#merge(plan)
    }, '삭제한 시간표를 복원했습니다.')
  }
}