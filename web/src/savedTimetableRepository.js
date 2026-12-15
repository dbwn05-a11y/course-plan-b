import {
  collection,
  doc,
  getDocsFromServer,
  runTransaction,
  Timestamp,
} from 'firebase/firestore'
import { db } from './firebase'

function validateName(name) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('시간표 이름을 입력해 주세요.')
  }

  if (name.trim().length > 50) {
    throw new Error('시간표 이름은 50자 이내로 입력해 주세요.')
  }

  return name.trim()
}

function copySelectedCourses(courses) {
  if (
    !Array.isArray(courses) ||
    courses.length === 0 ||
    courses.length > 6
  ) {
    throw new Error('저장할 시간표를 확인해 주세요.')
  }

  return courses.map(course => ({
    courseId: course.courseId,
    name: course.name,
    credits: course.credits,
    section: {
      sectionId: course.section.sectionId,
      label: course.section.label,
      meetings: course.section.meetings.map(meeting => ({
        day: meeting.day,
        startMin: meeting.startMin,
        endMin: meeting.endMin,
      })),
    },
  }))
}

function toFirestore(plan) {
  return {
    name: validateName(plan.name),
    selectedCourses: copySelectedCourses(plan.selectedCourses),
    createdAt: Timestamp.fromMillis(plan.createdAt),
  }
}

function fromFirestore(snapshot) {
  const data = snapshot.data()

  return {
    planId: snapshot.id,
    name: data.name,
    selectedCourses: copySelectedCourses(data.selectedCourses),
    createdAt: data.createdAt.toMillis(),
  }
}

export class FirestoreTimetableAdapter {
  constructor(userId) {
    if (!userId) {
      throw new Error('로그인이 필요합니다.')
    }

    this.collectionRef = collection(
      db,
      'users',
      userId,
      'plans',
    )
  }

  getReference(planId) {
    if (!planId || typeof planId !== 'string' || planId.includes('/')) {
      throw new Error('시간표 정보를 확인해 주세요.')
    }

    return doc(this.collectionRef, planId)
  }

  async getAll() {
    const snapshot = await getDocsFromServer(this.collectionRef)

    return snapshot.docs
      .map(fromFirestore)
      .sort((a, b) => b.createdAt - a.createdAt)
  }

  async save(name, timetable) {
    const reference = doc(this.collectionRef)

    const plan = {
      planId: reference.id,
      name: validateName(name),
      selectedCourses: copySelectedCourses(
        timetable.selectedCourses,
      ),
      createdAt: Date.now(),
    }

    await runTransaction(db, async transaction => {
      transaction.set(reference, toFirestore(plan))
    })

    return plan
  }

  async rename(planId, name) {
    const reference = this.getReference(planId)
    const newName = validateName(name)

    return runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference)

      if (!snapshot.exists()) {
        throw new Error('해당 시간표를 찾을 수 없습니다.')
      }

      const plan = fromFirestore(snapshot)

      transaction.update(reference, {
        name: newName,
      })

      return {
        ...plan,
        name: newName,
      }
    })
  }

  async remove(planId) {
    const reference = this.getReference(planId)

    return runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference)

      if (!snapshot.exists()) {
        throw new Error('해당 시간표를 찾을 수 없습니다.')
      }

      const deletedPlan = fromFirestore(snapshot)

      transaction.delete(reference)

      return deletedPlan
    })
  }

  async restore(plan) {
    const reference = this.getReference(plan.planId)
    const data = toFirestore(plan)

    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(reference)

      if (snapshot.exists()) {
        throw new Error('이미 존재하는 시간표입니다.')
      }

      transaction.set(reference, data)
    })

    return {
      ...plan,
      selectedCourses: copySelectedCourses(plan.selectedCourses),
    }
  }
}