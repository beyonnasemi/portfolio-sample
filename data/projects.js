// 이 파일만 고치면 홈 카드와 프로젝트 상세 페이지에 함께 반영됩니다.
// 공개 전에는 이미지와 연결한 결과물에 개인정보가 없는지 확인하세요.
// 뉴스 카드는 공개 피드의 뉴스와 오늘 급식을 보여 줍니다. 다른 빈 항목은 '준비 중'으로 표시됩니다.
// 다른 프로젝트는 아래 필수 항목을 모두 채우면 카드가 열립니다.
window.PORTFOLIO_PROJECTS = [
  {
    id: "news",
    name: "뉴스 자동화 알림",
    cardTitle: "뉴스 자동화\n알림",
    label: "NEWS",
    feedUrl: "https://script.google.com/macros/s/AKfycby--reagL9cyDnvGf5CVctTvi0m9XYeXjfgavyVgvN0P8YURmy2i6kODcmbLaKI4QUJ/exec",
    description: "",
    image: null, // 예: { src: "assets/news-screen.png", alt: "뉴스 알림 화면" }
    what: "",
    problem: "",
    roleAi: "",
    results: "",
    evidence: [], // 예: [{ label: "결과물 보기", url: "https://example.com" }]
    runUrl: "", // 실행 주소가 있을 때만 입력
    learned: "",
  },
  {
    id: "study",
    name: "일정공부 앱",
    label: "STUDY",
    description: "달력에 일정 · 시험 · 학사일정 · 용돈 지출을 함께 표시하고, 학기별 시간표와 임시 변경, 공부 시간 · 용돈을 관리하는 앱. 공개 일정만 보여 주고 나머지는 로그인. 구글 시트에 저장",
    pageUrl: "study/index.html", // 같은 사이트 안 페이지 : 카드에서 바로 이동
    image: null,
    what: "",
    problem: "",
    roleAi: "",
    results: "",
    evidence: [],
    runUrl: "",
    learned: "",
  },
  {
    id: "mcp",
    name: "MCP",
    label: "MCP",
    description: "",
    image: null,
    what: "",
    problem: "",
    roleAi: "",
    results: "",
    evidence: [],
    runUrl: "",
    learned: "",
  },
  {
    id: "api",
    name: "API 앱",
    label: "API",
    description: "",
    image: null,
    what: "",
    problem: "",
    roleAi: "",
    results: "",
    evidence: [],
    runUrl: "",
    learned: "",
  },
  {
    id: "shorts",
    name: "쇼츠",
    label: "SHORTS",
    description: "",
    image: null,
    what: "",
    problem: "",
    roleAi: "",
    results: "",
    evidence: [],
    runUrl: "",
    learned: "",
  },
];
