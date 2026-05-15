# 용돈 기입장 (money-diary)

개인 소비 분석용 정적 웹앱. 빌드 도구 없이 `index.html`만 열면 동작합니다.

## 구성
- `index.html` — 마크업
- `style.css` — 다크 테마 스타일
- `app.js` — 상태/렌더/차트 로직
- `vercel.json` — Vercel 정적 호스팅 설정

## 기능
1. **집계** — 총 수입/지출/잔액/기록 수, 카테고리별 합계, 월별 합계
2. **필터/정렬** — 날짜 범위, 구분(수입/지출), 카테고리, 메모 키워드 / 날짜·금액 오름·내림차순
3. **인사이트** — 카테고리 도넛차트, 월별 추이 라인차트, 예산 대비 사용률, 전월 대비 증감, 평균 대비 이상치, 요일별 지출 패턴
4. **백업** — JSON 내보내기/가져오기 (합치기 또는 덮어쓰기 선택)

## 데이터 저장
브라우저 `localStorage`에 JSON으로 보관합니다. 키:
- `money-diary:v1` — 기록 배열
- `money-diary:budget` — 월 예산

브라우저별/도메인별로 독립적으로 저장돼요. 다른 기기에서 보려면 내보내기 → 가져오기로 옮기면 됩니다.

## 로컬 실행
그냥 `index.html`을 더블클릭하거나, 정적 서버를 띄워도 됩니다.

```bash
npx serve .
```

## Vercel 배포
1. 이 폴더를 GitHub 레포에 푸시
2. Vercel에서 New Project → 레포 선택
3. **Root Directory**를 `money-diary`로 지정 (저장소 루트에 다른 프로젝트가 있을 경우)
4. Framework Preset: **Other** (정적이라 빌드 불필요)
5. Deploy

또는 CLI:
```bash
cd money-diary
npx vercel
```
