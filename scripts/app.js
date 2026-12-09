(function () {
  "use strict";

  const projects = window.PORTFOLIO_PROJECTS || [];
  const requiredText = ["description", "what", "problem", "roleAi", "results", "learned"];

  function usableUrl(value) {
    if (typeof value !== "string" || !value.trim()) return null;
    try {
      const url = new URL(value, window.location.href);
      return ["http:", "https:"].includes(url.protocol) ? url.href : null;
    } catch {
      return null;
    }
  }

  function isReady(project) {
    return requiredText.every((key) => typeof project[key] === "string" && project[key].trim())
      && project.image && usableUrl(project.image.src) && project.image.alt?.trim()
      && Array.isArray(project.evidence) && project.evidence.some((item) => item.label?.trim() && usableUrl(item.url));
  }

  // 바로 열 페이지(pageUrl)가 있는 프로젝트 : 상세 화면 대신 그 페이지로 연결한다. 같은 사이트 안의 주소만 허용한다.
  function pageLink(project) {
    const href = usableUrl(project.pageUrl);
    if (!href || new URL(href).origin !== window.location.origin) return null;
    return typeof project.description === "string" && project.description.trim() ? href : null;
  }

  function element(tag, className, content) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (content !== undefined) node.textContent = content;
    return node;
  }

  function link(label, href, className) {
    const node = element("a", className, label);
    node.href = href;
    if (new URL(href, window.location.href).origin !== window.location.origin) {
      node.target = "_blank";
      node.rel = "noopener noreferrer";
    }
    return node;
  }

  function renderHome(root) {
    let readyCount = 0;
    projects.forEach((project, index) => {
      const page = pageLink(project);
      const ready = Boolean(page || isReady(project));
      if (ready) readyCount++;
      const card = element("article", `project-card${ready ? " is-ready" : ""}${page && !project.image ? " is-page" : ""}`);
      const top = element("div", "card-top");
      top.append(element("span", "card-number", `${String(index + 1).padStart(2, "0")} / ${project.label}`));
      top.append(element("span", "card-status", ready ? "내용 보기 가능" : "준비 중"));
      card.append(top);
      const mark = element("span", "card-mark", String(index + 1).padStart(2, "0"));
      mark.setAttribute("aria-hidden", "true");
      card.append(mark);
      const body = element("div", "card-body");
      body.append(element("h3", "card-title", project.cardTitle || project.name));
      if (ready) {
        body.append(element("p", "card-description", project.description));
        if (project.image && usableUrl(project.image.src)) {
          const image = element("img", "card-image");
          image.src = usableUrl(project.image.src);
          image.alt = project.image.alt || "";
          image.loading = "lazy";
          body.append(image);
        }
        body.append(page ? link("알림 보기 ↗", page, "card-link") : link("상세 보기 ↗", `project.html?id=${encodeURIComponent(project.id)}`, "card-link"));
      }
      card.append(body);
      root.append(card);
    });
    document.getElementById("project-count").textContent = `${String(projects.length).padStart(2, "0")} / ${readyCount ? `${readyCount}개 공개` : "준비 중"}`;
  }

  function detailSection(title, text) {
    const section = element("section", "detail-section");
    section.append(element("h2", "detail-heading", title));
    section.append(element("p", "detail-copy", text));
    return section;
  }

  function renderDetail(root) {
    const id = new URLSearchParams(window.location.search).get("id");
    const project = projects.find((item) => item.id === id);
    if (!project || !isReady(project)) {
      root.append(element("p", "section-kicker", "PROJECT / COMING SOON"));
      root.append(element("h1", "detail-title", project ? project.name : "프로젝트"));
      root.append(element("p", "detail-copy", project ? "이 프로젝트의 내용은 준비 중입니다." : "해당 프로젝트를 찾을 수 없습니다."));
      root.append(link("프로젝트 목록으로 돌아가기 ↗", "index.html#projects", "hero-link"));
      return;
    }

    document.title = `${project.name} · 홍길동`;
    root.append(element("p", "section-kicker", `PROJECT / ${project.label}`));
    root.append(element("h1", "detail-title", project.name));
    root.append(element("p", "detail-intro", project.description));
    root.append(detailSection("무엇을 만들었나", project.what));
    root.append(detailSection("해결하려던 문제", project.problem));
    root.append(detailSection("본인이 맡은 일과 AI 활용 방법", project.roleAi));
    const result = detailSection("실행 화면과 확인 가능한 결과물", project.results);
    const image = element("img", "detail-image");
    image.src = usableUrl(project.image.src);
    image.alt = project.image.alt;
    result.append(image);
    const evidenceList = element("ul", "evidence-list");
    project.evidence.forEach((item) => {
      const href = usableUrl(item.url);
      if (href && item.label?.trim()) {
        const li = element("li");
        li.append(link(`${item.label} ↗`, href));
        evidenceList.append(li);
      }
    });
    result.append(evidenceList);
    root.append(result);
    const finalSection = element("section", "detail-section");
    finalSection.append(element("h2", "detail-heading", "실행 링크와 배운 점"));
    const runUrl = usableUrl(project.runUrl);
    if (runUrl) finalSection.append(link("앱 실행하기 ↗", runUrl, "detail-run-link"));
    finalSection.append(element("p", "detail-copy", project.learned));
    root.append(finalSection);
  }

  const grid = document.getElementById("project-grid");
  if (grid) renderHome(grid);
  const detail = document.getElementById("project-detail");
  if (detail) renderDetail(detail);

  // 휴대폰 설치와 오프라인 열기 (https 주소 또는 localhost에서만 동작)
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
})();
