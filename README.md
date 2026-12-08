# VAPR 프로젝트 웹사이트

VAPR 논문 포스터의 QR 코드가 가리키는 페이지입니다.

- 주소: https://hjchoi6483.github.io/vapr/
- 배포: GitHub Pages, `main` 브랜치 루트(`/`)

## 수정 방법

1. `index.html`, `assets/` 아래 파일을 고칩니다. 빌드 단계는 없습니다.
2. `main` 브랜치에 커밋하고 푸시합니다.
3. 1–2분 뒤 같은 주소에 반영됩니다 (Actions 탭의 "pages build and deployment"로 확인).

주소가 포스터 QR에 인쇄되어 있으므로 저장소 이름(`vapr`)과 공개 설정은 바꾸지 마세요.
`index.html` 머리의 `og:url`, `og:image`에는 이 주소가 그대로 적혀 있습니다. 주소가 바뀌면 함께 고쳐야 링크 미리보기가 나옵니다.
`.nojekyll`은 파일을 그대로 서빙하기 위한 것이니 지우지 마세요.

## 파일

- `index.html`: 본문 (CSS와 JS 포함)
- `assets/map.js`, `assets/geo.js`, `assets/mapdata.js`: 그림 2 지도와 가시선 계산
- `assets/fig1_concept.jpg`: 그림 1의 바탕 그림
- `assets/fig1dyn.js`: 그림 1 위에서 차례로 재생되는 네 장면 (연결, 단절 예측, 사전 배치, 단절 중 응답)
- `assets/fig1_preview.jpg`: 링크를 공유할 때 미리보기에 나오는 그림 (그림 1 전체를 1200×600 흰 바탕 가운데에 놓은 것). 그림을 바꿀 때는 파일 이름도 바꿔야 메신저가 새 그림을 읽습니다.
