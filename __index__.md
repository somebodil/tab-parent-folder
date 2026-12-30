---
type: meta
---

## 규칙

- 보이는 글만 바꿈: `getDisplayText`를 바꿔 두지 않음 (저장되는 배치, 탭의 기록, 창 제목이 이것을 읽음). Obsidian의 문서에 없는 것이 없거나 바뀌면 조용히 원래 이름.
- `styles.css`에 `:has`를 쓰지 않음: 커뮤니티 디렉터리의 심사가 경고함.
- 고친 뒤: `check`와 함께 `e2e/`의 시험 둘을 `minAppVersion`과 최신 Obsidian에서, 남는 그림도 봄.

## 목록

- `src/`: 플러그인 코드와 단위 시험 (`main.ts`: 탭의 이름과 최대 폭 쓰기, `folders.ts`: 경로에서 보일 폴더, `after.ts`: Obsidian의 메서드 뒤에 붙기, `settings.ts`: 설정).
- `styles.css`: 폴더의 흐리기, 긴 이름을 줄이는 쪽, 탭의 폭.
- `e2e/`: 시험용 vault로 데스크톱 앱에서 돌리는 시험 (`tabs.mjs`: 이름, `widths.mjs`: 폭, `obsidian.mjs`: 앱 띄우기와 끄기).
- `docs/tabs.png`: README의 그림 (지어낸 노트).
- `manifest.json`, `versions.json`: Obsidian 플러그인의 정보.
- `package.json`, `package-lock.json`, `tsconfig.json`, `eslint.config.mjs`, `esbuild.config.mjs`, `.gitignore`, `.github/`: 빌드와 검사.
- `README.md`, `LICENSE`.
