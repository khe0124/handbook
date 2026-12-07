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
