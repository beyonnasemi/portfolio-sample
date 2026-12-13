// 서비스 워커 : 휴대폰 설치와 오프라인 열기를 맡는다.
// 온라인이면 항상 새 파일을 받아 오고(배포한 수정이 바로 보임), 연결이 없을 때만 저장해 둔 파일을 보여 준다.
// 파일 구성을 바꾸면 아래 버전 이름을 올린다.
const CACHE = "portfolio-v18";
const FILES = ["./", "index.html", "project.html", "styles/app.css?v=character-5", "scripts/app.js?v=study-today-1", "data/projects.js?v=study-4",
  "manifest.webmanifest", "assets/icon-192.png", "assets/icon-512.png", "assets/character.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    }).catch(() => caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match("index.html")))
  );
});
