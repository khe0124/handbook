type PaperLink = readonly [label: string, href: string];

export const pastPapers: Partial<Record<string, readonly PaperLink[]>> = {
  C프로그래밍: [
    ...Array.from({ length: 7 }, (_, index) => [
      `${2019 - index}년 1학기 기말 · 온라인 풀이`,
      `https://allaclass.tistory.com/${3900 - index}`,
    ] as const),
    ["2012년 1학기 기말 · 문항 해설", "https://devhan.tistory.com/129"],
  ],
  자료구조: [
    ["2017–2019년 2학기 기말 · 문제와 정답", "https://codingdodo.tistory.com/4"],
    ["2014–2018년 2학기 기말 · 문제지 스캔", "https://www.slideshare.net/slideshow/20142018-184797254/184797254"],
    ["2004–2018년 2학기 기말 · 문제지 모음", "https://html6.tistory.com/37"],
    ["2011–2018년 2학기 기말 · 정답표", "https://html6.tistory.com/3"],
    ["2018년 2학기 기말 · 온라인 풀이", "https://html6.tistory.com/36"],
    ["과년도 풀이와 체크업 노트 · 정광식 교수", "https://professor.knou.ac.kr/bbs/kchung0825/2960/776253/artclView.do"],
  ],
  UNIX시스템: [
    ["2017–2019년 2학기 기말 · 문제지와 정답표", "https://highneck.tistory.com/15"],
    ["2017–2019년 2학기 기말 · 온라인 문제와 정답", "https://codingdodo.tistory.com/2"],
    ["2014–2018년 2학기 기말 · 문제지 모음", "https://www.slideshare.net/slideshow/unix-20142018/185269217"],
    ["2014–2018년 2학기 기말 · 정답표", "https://www.slideshare.net/slideshow/20142018-185269368/185269368"],
  ],
};
