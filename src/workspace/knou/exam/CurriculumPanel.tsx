import { curricula, curriculumUnits, latestAnswers, officialScopeUrl, officialExamUrl } from "./curriculum";
import type { ExamAttempt, ExamQuestion } from "./examRecords";

type Props = {
  subject: string;
  bank: ExamQuestion[];
  attempts: ExamAttempt[];
  onUnit: (number: number) => void;
  onMock: () => void;
  onReview: () => void;
};

export function CurriculumPanel({ subject, bank, attempts, onUnit, onMock, onReview }: Props) {
  const curriculum = curricula[subject];
  const units = curriculumUnits(subject, bank);
  const latest = latestAnswers(subject, bank, attempts);
  const weak = units.flatMap(unit => unit.pool.filter(q => latest.get(q.id)?.correct === false));
  const all = units.flatMap(unit => unit.pool);
  const practiced = all.filter(q => latest.has(q.id)).length;
  return (
    <section className="knou-exam-curriculum" aria-labelledby="knou-curriculum-title">
      <h2 id="knou-curriculum-title">2026년 2학기 시험 범위 대비</h2>
      <p>{curriculum.scope}</p>
      <p className="knou-exam-curriculum-meta">
        <a href={officialScopeUrl} target="_blank" rel="noreferrer">공식 시험 범위</a> ·{" "}
        <a href={curriculum.source} target="_blank" rel="noreferrer">교재 목차 / 강의계획</a> ·{" "}
        <a href={officialExamUrl} target="_blank" rel="noreferrer">시험 시행 공고</a>
      </p>
      <div className="knou-exam-study-actions">
        <button type="button" onClick={onMock}>실전 랜덤 모의고사 시작/이어풀기 <small>25문항 · 25분 · 50점 (4지선다 연습)</small></button>
        <button type="button" onClick={onReview} disabled={!weak.length}>취약 단원 다시 풀기 <small>{weak.length ? `최근 오답 ${weak.length}문항 + 같은 단원 미풀이` : "현재 범위 내 최근 오답 없음"}</small></button>
      </div>
      <details>
        <summary>단원별 문항 및 학습 현황 ({units.length}개 단원 · {practiced}/{all.length}문항 풀이)</summary>
        <p className="knou-exam-curriculum-meta">기존 문제와 공식 목차를 대조해 주제별로 분류했습니다. 보강은 새로 작성한 예상문제이며, 출제 확률이나 전체 세부내용 검증률을 의미하지 않습니다.</p>
        <ul className="knou-exam-unit-list">
          {units.map(unit => {
            const answered = unit.pool.filter(q => latest.has(q.id)).length;
            const missed = unit.pool.filter(q => latest.get(q.id)?.correct === false).length;
            const anchors = new Set(unit.pool.filter(q => q.reference?.label.includes("기말") && !q.id.includes("-scope-")).map(q => q.reference?.label));
            return (
              <li key={unit.number}>
                <button type="button" onClick={() => onUnit(unit.number)}>
                  <strong>{unit.number}단원 · {unit.title}{subject === "C프로그래밍" && unit.number >= 4 && unit.number <= 6 ? " ★" : ""}</strong>
                  <small>기존 {unit.existingIds.length} · 보강 +{unit.questions.length} · 풀이 {answered}/{unit.pool.length}{missed ? ` · 오답 ${missed}` : ""}{anchors.size ? ` · 연결 기출 근거 ${anchors.size}건` : ""}</small>
                </button>
              </li>
            );
          })}
        </ul>
        {!!curriculum.outsideIds.length && <p className="knou-exam-curriculum-meta">과거 기출 중 현재 공개 목차에서 직접 확인되지 않은 {curriculum.outsideIds.length}문항은 기존 회차에 보존하며 범위 랜덤 시험에서는 제외합니다.</p>}
        <p className="knou-exam-curriculum-meta">기출 근거 건수는 문제은행에 연결된 서로 다른 출처 표기의 개수입니다. 전체 과년도 시험의 출제 빈도는 아닙니다.</p>
      </details>
    </section>
  );
}
