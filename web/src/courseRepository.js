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