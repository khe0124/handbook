import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { test } from 'node:test'

const readBank = (name) => JSON.parse(readFileSync(
  new URL(`../src/workspace/knou/exam/${name}.json`, import.meta.url), 'utf8',
))
const bank = readBank('questionBank')
const practice = readBank('pastPaperPractice')
const sourced = new Set(['C프로그래밍', '자료구조', 'UNIX시스템'])

test('KNOU bank covers six subjects and 675 questions', () => {
  assert.equal(bank.length, 6)
  assert.deepEqual(new Set(Object.keys(practice)), sourced)
  let total = 0
  for (const subject of bank) {
    if (subject.name === "머신러닝") {
      assert.equal(subject.rounds.length, 15)
      for (const round of subject.rounds) assert.ok(round.length === 6 || round.length === 7)
    } else {
      assert.equal(subject.rounds.length, 4)
      for (const round of subject.rounds) assert.equal(round.length, 25)
    }
    assert.equal(subject.rounds.flat().length, 100)
    const extra = practice[subject.name]?.questions ?? []
    assert.equal(extra.length, sourced.has(subject.name) ? 25 : 0)
    total += subject.rounds.flat().length + extra.length
  }
  assert.equal(total, 675)
})

for (const subject of bank) {
  test(`KNOU ${subject.name}: answer, explanations, difficulty and references`, () => {
    const questions = [...subject.rounds.flat(), ...(practice[subject.name]?.questions ?? [])]
    assert.equal(new Set(questions.map(q => q.id)).size, questions.length)
    assert.equal(new Set(questions.map(q => q.question)).size, questions.length)
    for (const q of questions) {
      const context = `${subject.name} / ${q.id}`
      assert.ok(q.question.trim(), context)
      assert.equal(q.choices.length, 4, context)
      assert.equal(new Set(q.choices).size, 4, context)
      assert.ok(q.choices.every(c => c.trim()), context)
      assert.ok(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4, context)
      assert.ok(['하', '중', '상'].includes(q.difficulty), context)
      assert.equal(q.choiceExplanations.length, 4, context)
      assert.ok(q.choiceExplanations.every(e => e.trim().length >= 10), context)
      assert.equal(q.choiceExplanations[q.answerIndex], q.explanation, context)
      assert.equal(new Set(q.choiceExplanations).size, 4, context)
      assert.ok(q.choiceExplanations.every(e => !e.startsWith('선택한 결과(')), context)
      if (sourced.has(subject.name)) {
        assert.ok(q.reference?.label?.trim(), context)
        assert.match(q.reference.href, /^https?:\/\//, context)
      }
    }
  })
}

const curriculum = readBank('curriculumPractice')

test('2026 scope maps each original question exactly once, preserves outside-scope practice, and adds 117 questions', () => {
  const expectedCounts = [9, 15, 14, 15, 8, 15]
  let units = 0
  let added = 0
  for (const [index, subject] of bank.entries()) {
    const syllabus = curriculum[subject.name]
    const original = [...subject.rounds.flat(), ...(practice[subject.name]?.questions ?? [])]
    const mapping = [...syllabus.units.flatMap(u => u.existingIds), ...syllabus.outsideIds]
    assert.equal(mapping.length, original.length, subject.name)
    assert.deepEqual(new Set(mapping), new Set(original.map(q => q.id)), subject.name)
    assert.equal(new Set(mapping).size, mapping.length, subject.name)
    assert.equal(syllabus.units.length, expectedCounts[index])
    assert.match(syllabus.source, /^https:\/\/.*knou.ac.kr/)
    const all = [...original]
    for (const [i, unit] of syllabus.units.entries()) {
      assert.equal(unit.number, i + 1)
      assert.ok(unit.questions.length > 0)
      assert.ok(unit.title)
      for (const q of unit.questions) {
        assert.equal(q.choices.length, 4, q.id)
        assert.equal(new Set(q.choices).size, 4, q.id)
        assert.equal(q.choiceExplanations.length, 4, q.id)
        assert.equal(new Set(q.choiceExplanations).size, 4, q.id)
        assert.ok(q.choiceExplanations.every(e => e.length >= 10), q.id)
        assert.ok(Number.isInteger(q.answerIndex) && q.answerIndex >= 0 && q.answerIndex < 4, q.id)
        assert.equal(q.choiceExplanations[q.answerIndex], q.explanation, q.id)
        assert.ok(['중', '상'].includes(q.difficulty), q.id)
        assert.match(q.reference.label, /^교과 범위 기반 예상/, q.id)
        assert.equal(q.reference.href, syllabus.source)
        all.push(q)
        added++
      }
      units++
    }
    assert.equal(new Set(all.map(q => q.id)).size, all.length)
    assert.equal(new Set(all.map(q => q.question)).size, all.length)
  }
  assert.equal(units, 76)
  assert.equal(added, 117)
})

test('current mock covers every unit, samples without duplicates, prioritizes C chapters 4–6 and excludes legacy extras', async () => {
  const { sampleMock } = await loadTs('curriculum')
  for (const subject of bank) {
    const syllabus = curriculum[subject.name]
    const pool = [...subject.rounds.flat(), ...(practice[subject.name]?.questions ?? []), ...syllabus.units.flatMap(u => u.questions)]
    const random = seeded(13)
    const picked = sampleMock(subject.name, pool, random)
    assert.equal(picked.length, 25)
    assert.equal(new Set(picked.map(q => q.id)).size, 25)
    for (const unit of syllabus.units) {
      const ids = new Set([...unit.existingIds, ...unit.questions.map(q => q.id)])
      assert.ok(picked.some(q => ids.has(q.id)), `${subject.name}: ${unit.title}`)
      if (subject.name === 'C프로그래밍' && unit.number >= 4 && unit.number <= 6) {
        assert.ok(picked.filter(q => ids.has(q.id)).length >= 3)
      }
    }
    assert.ok(picked.every(q => !syllabus.outsideIds.includes(q.id)))
    assert.notDeepEqual(picked.map(q => q.id), sampleMock(subject.name, pool, seeded(19)).map(q => q.id))
  }
})

test('mock answers can change before submission, timer survives serialization and completed attempts unlock results', async () => {
  const m = await loadTs('examRecords')
  const subject = bank[0]
  const question = subject.rounds[0][0]
  const round = { key: 'C프로그래밍:mock-test', subject: subject.name, label: '실전 모의고사', total: 25, signature: 'test', mode: 'mock' }
  const start = '2026-12-07T01:00:00.000Z'
  const wrong = (question.answerIndex + 1) % 4
  let records = m.restartRound(m.parseRecords(null), round, start)
  records = m.saveAnswer(records, round, question, wrong, '2026-12-07T01:01:00.000Z')
  assert.equal(m.attemptScore(m.currentAttempt(records, round)).wrong, 1)
  assert.equal(JSON.parse(m.exportRecords(records.attempts, false)).attemptCount, 0)
  records = m.saveAnswer(records, round, question, question.answerIndex, '2026-12-07T01:02:00.000Z')
  records.customRounds = [{ subject: subject.name, key: 'mock-test', mode: 'mock', questionIds: subject.rounds[0].map(q => q.id) }]
  records = m.parseRecords(JSON.stringify(records))
  assert.equal(records.customRounds.length, 1)
  assert.equal(m.currentAttempt(records, round).deadline, Date.parse(start) + 25 * 60 * 1000)
  records = m.saveAnswer(records, round, question, wrong, '2026-12-07T01:25:00.000Z')
  assert.equal(m.attemptScore(m.currentAttempt(records, round)).correct, 1)
  assert.equal(m.expireMocks(records, Date.parse(start) + 24 * 60 * 1000), records)
  records = m.expireMocks(records, Date.parse(start) + 25 * 60 * 1000)
  assert.equal(m.currentAttempt(records, round).submittedAt, '2026-12-07T01:25:00.000Z')
  records = m.saveAnswer(records, round, question, wrong, '2026-12-07T01:26:00.000Z')
  assert.equal(m.attemptScore(m.currentAttempt(records, round)).correct, 1)
  const result = JSON.parse(m.exportRecords(records.attempts, false)).attempts[0]
  assert.equal(result.completed, true)
  assert.equal(result.scoreOutOf50, 2)
  assert.equal(result.answeredCount, 1)
})

test('weak-unit review uses latest unchanged answer and excludes unfinished mock exam responses', async () => {
  const m = await loadTs('examRecords')
  const { sampleReview } = await loadTs('curriculum')
  const subject = bank[0]
  const syllabus = curriculum[subject.name]
  const original = [...subject.rounds.flat(), ...practice[subject.name].questions]
  const pool = [...original, ...syllabus.units.flatMap(u => u.questions)]
  const unit = syllabus.units[5]
  const question = unit.questions[0]
  const round = { key: 'review-test', subject: subject.name, label: '연습', total: 1, signature: 'test' }
  const mock = { ...round, key: 'mock-test', mode: 'mock', total: 25 }
  const time = '2026-12-07T01:00:00.000Z'
  let records = m.parseRecords(null)
  assert.deepEqual(sampleReview(subject.name, pool, records.attempts), [])
  records = m.saveAnswer(records, round, question, (question.answerIndex + 1) % 4, time)
  records = m.saveAnswer(records, mock, question, question.answerIndex, '2026-12-07T01:01:00.000Z')
  const picked = sampleReview(subject.name, pool, records.attempts, seeded(3))
  assert.equal(picked[0].id, question.id)
  const ids = new Set([...unit.existingIds, ...unit.questions.map(q => q.id)])
  assert.ok(picked.every(q => ids.has(q.id)))
  assert.equal(new Set(picked.map(q => q.id)).size, picked.length)
  records = m.submitMock(records, mock, '2026-12-07T01:02:00.000Z')
  assert.deepEqual(sampleReview(subject.name, pool, records.attempts), [])
})

function seeded(seed) {
  return () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32)
}

// Use the project's Vite TS transformer; no dev server or new dependency is needed.
const loaded = new Map()
async function loadTs(name) {
  if (!loaded.has(name)) {
    const { transformWithOxc } = await import('vite')
    const url = new URL(`../src/workspace/knou/exam/${name}.ts`, import.meta.url)
    let source = readFileSync(url, 'utf8')
    if (name === 'curriculum') source = source.replace('import curriculum from "./curriculumPractice.json";', () => `const curriculum = ${JSON.stringify(curriculum)};`)
    const { code } = await transformWithOxc(source, url.pathname, { lang: 'ts' })
    loaded.set(name, import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`))
  }
  return loaded.get(name)
}

test('question panel and result export use different React keys', () => {
  const page = readFileSync(new URL('../src/workspace/knou/exam/ExamPage.tsx', import.meta.url), 'utf8')
  assert.ok(page.includes('key={`export:${round.info.key}`}'))
  assert.ok(page.includes('key={`questions:${round.info.key}`}'))
})
