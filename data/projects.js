// 이 파일만 고치면 홈 카드와 프로젝트 상세 페이지에 함께 반영됩니다.
// 공개 전에는 이미지와 연결한 결과물에 개인정보가 없는지 확인하세요.
// 뉴스 카드는 공개 피드(메일 없는 웹 앱)의 뉴스와 오늘 · 다음 급식을 보여 줍니다. 다른 빈 항목은 '준비 중'으로 표시됩니다.
// 다른 프로젝트는 아래 필수 항목을 모두 채우면 카드가 열립니다.
window.PORTFOLIO_PROJECTS = [
  {
    id: "news",
    name: "뉴스 자동화 알림",
    cardTitle: "뉴스 자동화\n알림",
    label: "NEWS",
    feedUrl: "https://script.google.com/macros/s/AKfycbyAJ2_UMKJUzN9_twCO1iK7EGRQY2QWYn0VhKUmVrm94uR7-MhenPU8cgCUmRRh0yAlJQ/exec",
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
    name: "일정관리 앱",
    label: "STUDY",
    description: "달력 · 학기별 시간표 · 공부 시간 · 용돈을 관리하고 코덱스 채팅(MCP)으로 일정을 등록하는 앱. 여기에는 오늘 일정 중 공개한 것만 표시",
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
