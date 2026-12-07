import { useState } from "react";
import { attemptScore, exportRecords, type ExamAttempt } from "./examRecords";

type ExamResultExportProps = {
  attempts: ExamAttempt[];
  current: ExamAttempt | undefined;
  roundLabel: string;
  saveFailed: boolean;
};

export function ExamResultExport({ attempts, current, roundLabel, saveFailed }: ExamResultExportProps) {
  const [message, setMessage] = useState("");
  const [fallbackJson, setFallbackJson] = useState("");
  const totals = attempts.reduce((total, attempt) => {
    const score = attemptScore(attempt);
    return { answered: total.answered + score.answered, wrong: total.wrong + score.wrong };
  }, { answered: 0, wrong: 0 });

  async function copy(records: ExamAttempt[], wrongOnly: boolean, label: string) {
    const json = exportRecords(records, wrongOnly);
    setFallbackJson("");
    try {
      await navigator.clipboard.writeText(json);
      setMessage(`${label} JSON을 복사했습니다.`);
    } catch {
      setFallbackJson(json);
      setMessage("자동 복사가 차단되었습니다. 아래 JSON을 선택해 복사하세요.");
    }
  }

  return (
    <section className="knou-exam-records" aria-labelledby="knou-exam-records-title">
      <div className="knou-exam-records-heading">
        <h2 id="knou-exam-records-title">풀이 기록</h2>
        <span role="status">{saveFailed ? "저장 실패 · JSON으로 백업하세요" : "이 브라우저에 자동 저장"}</span>
      </div>
      <p>누적 응답 {totals.answered}건 · 누적 오답 {totals.wrong}건</p>
      <div className="knou-exam-records-actions">
        <button type="button" disabled={!current || (attemptScore(current).answered === 0 && !current.submittedAt)} onClick={() => current && void copy([current], false, roundLabel)}>
          현재 결과 JSON 복사
        </button>
        <button type="button" disabled={totals.answered === 0 && !attempts.some(a => a.submittedAt)} onClick={() => void copy(attempts, false, "전체 결과")}>
          전체 결과 JSON 복사
        </button>
        <button type="button" disabled={totals.wrong === 0} onClick={() => void copy(attempts, true, "오답노트")}>
          오답노트 JSON 복사
        </button>
      </div>
      {message && <p role="status">{message}</p>}
      {fallbackJson && (
        <textarea
          aria-label="복사용 JSON"
          readOnly
          rows={8}
          value={fallbackJson}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </section>
  );
}
