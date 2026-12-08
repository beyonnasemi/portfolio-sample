# AI 실무 프로젝트 포트폴리오

HTML, CSS, JavaScript로 만든 정적 웹앱입니다. 추가 패키지 설치 없이 실행할 수 있습니다.

## 로컬에서 보기

이 폴더에서 `python3 -m http.server 8000`을 실행한 뒤 브라우저에서 `http://localhost:8000`을 엽니다. 공개 주소 : https://beyonnasemi.github.io/portfolio-sample/ (커밋하고 푸시하면 1~2분 뒤 반영)

## 프로젝트 내용 추가

`data/projects.js`의 해당 프로젝트 항목만 수정합니다. `description`, `image`(`src`, `alt`), `what`, `problem`, `roleAi`, `results`, `evidence`(최소 한 개의 확인 가능한 링크), `learned`를 채우면 홈 카드에 설명·화면·상세 보기 링크가 나타나고 상세 페이지도 열립니다. 실행 주소가 있으면 `runUrl`을 추가합니다. 필수 내용이 비어 있으면 계속 ‘준비 중’입니다.

이미지는 `assets/`에 두고, 화면과 링크된 결과물에 학교명·학번·얼굴 사진·연락처가 없는지 공개 전에 확인하세요. 내용을 갱신하면 홈과 상세 페이지의 마지막 업데이트 날짜도 함께 바꿉니다.
