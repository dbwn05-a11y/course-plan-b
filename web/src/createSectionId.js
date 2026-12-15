// 같은 강의 안에서 아직 사용하지 않은 첫 번호를 찾는다.
export function createSectionId(sections) {
  let number = 1
  while (sections.some(section => section.sectionId === 'section-' + number)) {
    number++
  }
  return 'section-' + number
}
