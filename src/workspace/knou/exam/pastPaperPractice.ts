type PracticeQuestion = {
  id: string;
  question: string;
  choices: string[];
  answerIndex: number;
  explanation: string;
};

export const pastPaperPractice: Partial<Record<string, {
  source: readonly [label: string, href: string];
  questions: PracticeQuestion[];
}>> = {
  C프로그래밍: {
    source: ["2012년 1학기 기말 해설", "https://devhan.tistory.com/129"],
    questions: [
      {
        id: "c-2012-36",
        question: "분리 컴파일에서 각 소스 파일로부터 생성한 목적 파일을 하나의 실행 파일로 조합하는 단계는?",
        choices: ["전처리", "링크", "디버깅", "실행"],
        answerIndex: 1,
        explanation: "36번 관련 개념. 링커는 목적 파일과 필요한 라이브러리를 결합하고 외부 심벌 참조를 해결합니다.",
      },
      {
        id: "c-2012-37",
        question: 'printf("%o %x", 26u, 26u)가 출력하는 내용은?',
        choices: ["26 26", "1a 32", "32 1a", "32 26"],
        answerIndex: 2,
        explanation: "37번 관련 개념. %o는 8진수, %x는 소문자 16진수로 출력합니다. 26은 8진수로 32, 16진수로 1a입니다.",
      },
      {
        id: "c-2012-44",
        question: "for (int i = 1; i <= 3; ++i) 안에서 for (int j = 0; j < i; ++j)를 실행합니다. 안쪽 반복문 본문은 총 몇 번 실행되나요?",
        choices: ["3번", "9번", "4번", "6번"],
        answerIndex: 3,
        explanation: "44번 관련 개념. 바깥 반복의 i가 1, 2, 3일 때 안쪽 본문은 각각 1번, 2번, 3번 실행됩니다.",
      },
      {
        id: "c-2012-55",
        question: "같은 int 배열에서 p = &a[7], q = &a[2]일 때 p - q의 값은?",
        choices: ["5", "-5", "sizeof(int) × 5", "7"],
        answerIndex: 0,
        explanation: "55번 관련 개념. 같은 배열을 가리키는 포인터의 차는 원소 단위 거리이므로 7 - 2 = 5입니다.",
      },
      {
        id: "c-2012-60",
        question: "unsigned char buf[12]의 모든 바이트를 0xff로 채우는 호출은?",
        choices: ["calloc(12, 0xff)", "memset(buf, 0xff, sizeof buf)", "memset(buf, sizeof buf, 0xff)", "malloc(sizeof buf)"],
        answerIndex: 1,
        explanation: "60번 관련 개념. memset의 인수 순서는 대상 주소, 채울 바이트 값, 바이트 수입니다.",
      },
    ],
  },
  UNIX시스템: {
    source: ["2014년 2학기 기말 문제지", "https://www.slideshare.net/slideshow/unix-20142018/185269217"],
    questions: [
      {
        id: "unix-2014-42",
        question: "긴 텍스트 파일을 터미널에서 살펴보면서 이전 화면으로 돌아가려 합니다. 어떤 명령이 적합한가요?",
        choices: ["head notes.txt", "wc -l notes.txt", "less notes.txt", "tail notes.txt"],
        answerIndex: 2,
        explanation: "42번 관련 개념. less는 문서를 한 화면씩 보여 주며 앞뒤 이동을 지원합니다.",
      },
      {
        id: "unix-2014-46",
        question: "현재 디렉터리부터 하위 디렉터리까지 탐색해 이름의 끝이 .log인 일반 파일의 경로를 출력하려면?",
        choices: ["find . -type f -name '*.log' -print", "find . -type d -name '*.log' -print", "find . -type f -name '.log*' -print", "find . -type f -name 'log' -print"],
        answerIndex: 0,
        explanation: "46번 관련 개념. -type f는 일반 파일을 고르고, 인용한 패턴은 셸에서 미리 확장되지 않아 find가 이름을 검사합니다.",
      },
      {
        id: "unix-2014-49",
        question: "관리자가 리눅스 파일시스템의 검사 도구를 찾고 있습니다. 다음 중 그 목적에 쓰이는 명령은?",
        choices: ["mount", "mkfs", "umount", "fsck"],
        answerIndex: 3,
        explanation: "49번 관련 개념. fsck는 파일시스템 검사 도구입니다. mount와 umount는 연결과 분리, mkfs는 파일시스템 생성에 쓰입니다.",
      },
    ],
  },
};
