import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDocsFromServer,
  updateDoc,
} from 'firebase/firestore'
import { db } from './firebase'

function coursesCollection(userId) {
  if (!userId) {
    throw new Error('로그인이 필요합니다.')
  }

  return collection(db, 'users', userId, 'courses')
}

function courseDocument(userId, courseId) {
  if (!courseId) {
    throw new Error('강의를 선택해 주세요.')
  }

  return doc(coursesCollection(userId), courseId)
}

function validateCourse(name, credits) {
  if (typeof name !== 'string' || !name.trim()) {
    throw new Error('강의명을 입력해 주세요.')
  }

  if (!Number.isFinite(credits) || credits < 0) {
    throw new Error('학점은 0 이상의 숫자로 입력해 주세요.')
  }

  return {
    name: name.trim(),
    credits,
  }
}

export async function getCourses(userId) {
  const snapshot = await getDocsFromServer(coursesCollection(userId))

  return snapshot.docs.map(document => ({
    ...document.data(),
    courseId: document.id,
  }))
}

export async function createCourse(userId, { name, credits }) {
  const data = validateCourse(name, credits)

  const reference = await addDoc(coursesCollection(userId), {
    ...data,
    sections: [],
  })

  return reference.id
}

export async function updateCourse(userId, courseId, { name, credits }) {
  const data = validateCourse(name, credits)

  await updateDoc(courseDocument(userId, courseId), data)
}

export async function deleteCourse(userId, courseId) {
  await deleteDoc(courseDocument(userId, courseId))
}

export async function updateCourseSections(userId, courseId, sections) {
  if (!Array.isArray(sections) || sections.length > 3) {
    throw new Error('분반은 강의별로 최대 3개까지 등록할 수 있습니다.')
  }

  const labels = new Set()
  const ids = new Set()

  const validatedSections = sections.map(section => {
    const { sectionId, label, unavailable, meetings } = section

    if (typeof sectionId !== 'string' || !sectionId.trim()) {
      throw new Error('분반 식별자가 올바르지 않습니다.')
    }

    if (ids.has(sectionId)) {
      throw new Error('분반 식별자가 중복되었습니다.')
    }
    ids.add(sectionId)

    if (typeof label !== 'string' || !label.trim()) {
      throw new Error('분반명을 입력해 주세요.')
    }

    const trimmedLabel = label.trim()

    if (labels.has(trimmedLabel)) {
      throw new Error('같은 강의에 동일한 분반명을 등록할 수 없습니다.')
    }
    labels.add(trimmedLabel)

    if (typeof unavailable !== 'boolean') {
      throw new Error('분반의 신청 불가 여부를 확인해 주세요.')
    }

    if (!Array.isArray(meetings) || meetings.length === 0) {
      throw new Error('분반에 수업 시간을 하나 이상 입력해 주세요.')
    }

    const validatedMeetings = meetings.map(meeting => {
      const { day, startMin, endMin } = meeting

      if (!Number.isInteger(day) || day < 1 || day > 5) {
        throw new Error('수업 요일은 월요일부터 금요일까지 선택해 주세요.')
      }

      if (
        !Number.isInteger(startMin) ||
        !Number.isInteger(endMin) ||
        startMin < 0 ||
        endMin > 1440 ||
        startMin >= endMin
      ) {
        throw new Error('수업 시작 시간은 종료 시간보다 빨라야 합니다.')
      }

      return { day, startMin, endMin }
    })

    for (let i = 0; i < validatedMeetings.length; i += 1) {
      for (let j = i + 1; j < validatedMeetings.length; j += 1) {
        const first = validatedMeetings[i]
        const second = validatedMeetings[j]

        if (
          first.day === second.day &&
          first.startMin < second.endMin &&
          second.startMin < first.endMin
        ) {
          throw new Error('같은 분반의 수업 시간이 서로 겹칩니다.')
        }
      }
    }

    return {
      sectionId,
      label: trimmedLabel,
      unavailable,
      meetings: validatedMeetings,
    }
  })

  await updateDoc(courseDocument(userId, courseId), {
    sections: validatedSections,
  })
}