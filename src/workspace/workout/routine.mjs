const interval = (title, minutes, cue) => ({ title, minutes, cue });

export const stages = [
  { title: "워밍업", intervals: [interval("러닝머신 워밍업", 5, "2분 4.5 → 3분 5.5 km/h")] },
  { title: "인터벌 러닝", intervals: Array.from({ length: 5 }, (_, i) => [
    interval(`달리기 ${i + 1}/5`, 3, "8.0~9.0 km/h"),
    interval(`빠르게 걷기 ${i + 1}/5`, 1, "5.5~6.0 km/h"),
  ]).flat() },
  { title: "전신 근력 서킷", intervals: [interval("전신 근력 서킷", 20, "6종목 · 2~3라운드 · 라운드 사이 30~60초 휴식")] },
  { title: "경사 걷기", intervals: [
    interval("경사 걷기", 2, "경사 5% · 4.5 km/h"),
    interval("경사 걷기", 3, "경사 10% · 4.5~5.0 km/h"),
    interval("경사 걷기", 3, "경사 12% · 4.0~4.5 km/h"),
    interval("경사 낮추기", 1, "경사 6% · 4.0 km/h"),
    interval("천천히 걷기", 1, "경사 3% · 3.5 km/h"),
  ] },
  { title: "마무리 스트레칭", intervals: [interval("마무리 스트레칭", 5, "천천히 걷고 가볍게 스트레칭")] },
];

export const steps = stages.flatMap((stage, stageIndex) =>
  stage.intervals.map((step) => ({ ...step, stageIndex })),
);

export const exercises = [
  ["고블릿 스쿼트", "15회"],
  ["덤벨 로우", "한쪽 12회"],
  ["덤벨 트라이셉스 익스텐션", "12회"],
  ["힙 브릿지", "15회"],
  ["리버스 크런치", "15회"],
  ["플랭크", "40초"],
];

export function advanceTimer(timer, now) {
  let { index, deadline } = timer;
  while (deadline !== null && now >= deadline) {
    index += 1;
    if (index === steps.length) return { index, deadline: null, remaining: 0 };
    deadline += steps[index].minutes * 60_000;
  }
  return { ...timer, index, deadline };
}
