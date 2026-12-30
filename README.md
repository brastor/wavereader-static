# WaveReader 정적판

GitHub Actions가 평일에 데이터를 받아 분석하고, 결과를 GitHub Pages에 올린다. 서버와 상시 DB가 없다.

## 구성

- `build/universe.csv`: 대상 종목 500개(KOSPI 198, KOSDAQ 96, 미국 205 안팎). 고치면 다음 실행부터 반영된다.
- `build/generate.py`: 임시 PostgreSQL에 수집·분석한 뒤 API 응답을 `frontend/public/data/`에 저장한다.
- `frontend/`: Next.js 정적 내보내기. `src/lib/staticData.ts`가 API 호출을 JSON 읽기로 바꾼다.
- `.github/workflows/deploy.yml`: 생성 → 빌드 → Pages 배포.

`build/make_static.py`는 원본 프론트엔드를 변환할 때 한 번 쓴 스크립트다.

## 로컬 실행

```bash
pip install -r build/requirements.txt pgserver tzdata
python build/run_local.py <임시 DB 폴더>     # TICKER_LIMIT=3 이면 빠른 시험
cd frontend && npm ci && npm run build && cd ..
python build/serve.py                        # http://127.0.0.1:4173
```

Windows의 pgserver에는 시간대 파일이 없다. `tzdata/zoneinfo`를 `pgserver/pginstall/share/postgresql/timezone/`에 복사해야 한다.

## 운영판과 다른 점

- 로그인, 관심종목, 포트폴리오, 알림, 리포트, 설정, 관리자 화면이 없다.
- 하루 2번 갱신한다. 장중 시세는 없다.
- DB를 매번 새로 만들어서 파동·등급 이력은 최신 1건뿐이다.
- 시가총액·배당률과 미국 종목의 재무 지표는 비어 있다.
