#!/usr/bin/env bash
set -euo pipefail

# ── 색상 ──────────────────────────────────────────
RESET='\033[0m'
BOLD='\033[1m'
DIM='\033[2m'
CYAN='\033[0;36m'
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
WHITE='\033[1;37m'
GRAY='\033[0;37m'

GW="http://localhost:3000"
SECRET="eco2-local-dev-secret"

# ── 헬퍼 ──────────────────────────────────────────
section() {
  echo ""
  echo -e "${CYAN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
  printf "${CYAN}${BOLD}  %-2s  %s${RESET}\n" "$1" "$2"
  echo -e "${CYAN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
  echo ""
}

label() { echo -e "  ${YELLOW}▶ $1${RESET}"; }
cmd()   { echo -e "  ${DIM}\$ $1${RESET}"; }
note()  { echo -e "  ${BLUE}ℹ  $1${RESET}"; }
ok()    { echo -e "  ${GREEN}✓  $1${RESET}"; }
fail()  { echo -e "  ${RED}✗  $1${RESET}"; }
gap()   { echo ""; }

run() {
  local description="$1"; shift
  echo -e "  ${DIM}\$ $*${RESET}"
  gap
  local output
  output=$(eval "$@" 2>&1)
  echo "$output" | python3 -m json.tool 2>/dev/null || echo "$output"
  gap
}

pause() {
  echo -e "  ${DIM}─────────────────────────────────────────────────${RESET}"
  read -rp "  Enter를 누르면 다음 시나리오로 넘어갑니다... "
  echo ""
}

token() {
  # 인자: sub email roles [expiry_seconds]
  node gen-token.js "$1" "$2" "$3" "${4:-3600}"
}

# ── 시작 ──────────────────────────────────────────
clear
echo ""
echo -e "${BOLD}${WHITE}"
cat << 'EOF'
  ╔═══════════════════════════════════════════════╗
  ║         ECO2 API Gateway  —  데모             ║
  ║         NestJS + Docker Compose               ║
  ╚═══════════════════════════════════════════════╝
EOF
echo -e "${RESET}"

note "스택: API Gateway + Auth / Core / Platform / Support 서비스"
note "포트: Gateway → :3000 | 하위 서비스는 내부 네트워크만 노출"
gap
read -rp "  데모를 시작하려면 Enter를 누르세요..."

# ════════════════════════════════════════════════
section "01" "서비스 상태 확인"
# ════════════════════════════════════════════════

label "컨테이너 실행 상태"
gap
docker compose ps --format "table {{.Name}}\t{{.Status}}\t{{.Ports}}" 2>/dev/null
gap

label "Gateway 루트 — 서버 정보 및 라우팅 테이블"
note "인증 없이 접근 가능한 공개 엔드포인트입니다"
gap
run "" curl -s "$GW"

pause

# ════════════════════════════════════════════════
section "02" "라우팅 — 단일 진입점에서 4개 서비스로"
# ════════════════════════════════════════════════

note "클라이언트는 :3000 하나만 바라봅니다"
note "Gateway가 경로 prefix 기준으로 요청을 하위 서비스로 전달합니다"
gap

for svc in auth core platform support; do
  label "/\033[0m${svc}/ping  →  ${svc}-service"
  run "" curl -s "$GW/$svc/ping"
done

ok "4개 서비스 모두 단일 포트에서 응답"

pause

# ════════════════════════════════════════════════
section "03" "인증 — JWT Guard 동작 시연"
# ════════════════════════════════════════════════

note "Auth 경로는 routes.yaml에서 public: true 로 설정됩니다"
note "나머지 경로는 Bearer 토큰 없이 접근할 수 없습니다"
gap

label "시나리오 A — 토큰 없이 protected 경로 접근"
cmd "curl $GW/core/ping"
gap
curl -s "$GW/core/ping" | python3 -m json.tool
fail "401 Unauthorized — 예상된 응답"
gap

label "시나리오 B — 토큰 없이 public 경로 접근 (/auth)"
cmd "curl $GW/auth/ping"
gap
curl -s "$GW/auth/ping" | python3 -m json.tool
ok "200 OK — public 경로는 토큰 없이 통과"
gap

label "시나리오 C — 위조된 토큰으로 접근"
cmd "curl -H 'Authorization: Bearer invalid.token.here' $GW/core/ping"
gap
curl -s -H "Authorization: Bearer invalid.token.here" "$GW/core/ping" | python3 -m json.tool
fail "401 Unauthorized — 서명 검증 실패"
gap

label "시나리오 D — 유효한 JWT 토큰 발급 및 접근"
note "JWT_SECRET으로 서명된 토큰을 생성합니다 (운영 환경에서는 Keycloak이 발급)"
gap
TOKEN=$(token "user-001" "dev@eco2.io" '["user"]')
echo -e "  ${DIM}TOKEN=\$(node -e \"jwt.sign({ sub: 'user-001', ... }, secret)\")${RESET}"
gap
echo -e "  ${GREEN}발급된 토큰 (앞 60자):${RESET} ${DIM}${TOKEN:0:60}...${RESET}"
gap
cmd "curl -H 'Authorization: Bearer \$TOKEN' $GW/core/ping"
gap
curl -s -H "Authorization: Bearer $TOKEN" "$GW/core/ping" | python3 -m json.tool
ok "200 OK — 유효한 토큰으로 protected 경로 접근 성공"

pause

# ════════════════════════════════════════════════
section "04" "요청 추적 — X-Request-ID 전파"
# ════════════════════════════════════════════════

note "Gateway는 모든 요청에 UUID 기반 X-Request-ID를 부여합니다"
note "이 ID가 하위 서비스까지 전파되어 분산 로그 추적이 가능합니다"
gap

label "응답 헤더 확인 (-i 플래그로 헤더 포함 출력)"
gap
RESPONSE=$(curl -si "$GW/auth/ping" 2>&1)
REQ_ID=$(echo "$RESPONSE" | grep -i "x-request-id" | awk '{print $2}' | tr -d '\r')
echo "$RESPONSE" | grep -i "x-request-id"
gap

label "응답 body의 requestId와 헤더 값 비교"
BODY=$(curl -s "$GW/auth/ping")
BODY_ID=$(echo "$BODY" | python3 -c "import sys,json; print(json.load(sys.stdin)['requestId'])" 2>/dev/null)
echo "$BODY" | python3 -m json.tool
gap
if [ "$REQ_ID" = "$BODY_ID" ]; then
  ok "헤더와 body의 X-Request-ID가 일치합니다"
else
  note "헤더: $REQ_ID | body: $BODY_ID"
fi

pause

# ════════════════════════════════════════════════
section "05" "에러 처리 — 통일된 응답 구조"
# ════════════════════════════════════════════════

note "어떤 에러가 발생하든 동일한 JSON 구조로 응답합니다"
note "{ statusCode, message, path, requestId }"
gap

label "시나리오 A — 존재하지 않는 경로 (404)"
run "" curl -s -H "\"Authorization: Bearer $TOKEN\"" "$GW/unknown/path"

label "시나리오 B — 만료된 토큰 시뮬레이션 (401)"
EXPIRED=$(node gen-token.js "user-001" "dev@eco2.io" '["user"]' -1)
run "" curl -s -H "\"Authorization: Bearer $EXPIRED\"" "$GW/core/ping"

ok "statusCode / message / path / requestId 구조 일관성 확인"

pause

# ════════════════════════════════════════════════
section "06" "헬스체크 — EKS Probe 엔드포인트"
# ════════════════════════════════════════════════

note "Kubernetes의 liveness / readiness probe가 호출하는 엔드포인트입니다"
note "토큰 없이 접근 가능합니다 (@Public)"
gap

label "Liveness Probe  —  GET /health/live"
note "프로세스가 살아있는지 확인합니다"
run "" curl -s "$GW/health/live"

label "Readiness Probe  —  GET /health/ready"
note "트래픽을 받을 준비가 됐는지 확인합니다"
run "" curl -s "$GW/health/ready"

ok "두 probe 모두 status: ok 응답"

pause

# ════════════════════════════════════════════════
section "07" "설정 기반 라우팅 — routes.yaml"
# ════════════════════════════════════════════════

note "라우팅 규칙은 코드가 아닌 YAML로 선언됩니다"
note "운영 환경에서는 K8s ConfigMap으로 관리됩니다"
gap

label "현재 routes.yaml"
gap
cat config/routes.yaml
gap

note "경로 추가 시 routes.yaml에 항목을 추가하고 재시작하면 됩니다"
note "Keycloak 연동은 JWKS_URI 환경변수 하나로 전환됩니다"
echo ""
echo -e "  ${DIM}# 로컬 개발${RESET}"
echo -e "  ${DIM}JWT_SECRET=eco2-local-dev-secret${RESET}"
echo ""
echo -e "  ${DIM}# 운영 (Keycloak)${RESET}"
echo -e "  ${DIM}JWKS_URI=https://<keycloak>/realms/<realm>/protocol/openid-connect/certs${RESET}"

gap

# ════════════════════════════════════════════════
echo ""
echo -e "${CYAN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
echo -e "${GREEN}${BOLD}  데모 완료${RESET}"
echo -e "${CYAN}${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${RESET}"
echo ""
echo -e "  ${WHITE}시연한 기능 요약${RESET}"
echo ""
echo -e "  ${GREEN}✓${RESET}  단일 진입점 라우팅 (4개 서비스)"
echo -e "  ${GREEN}✓${RESET}  JWT 인증 Guard (public / protected / 위조 토큰)"
echo -e "  ${GREEN}✓${RESET}  X-Request-ID 요청 추적"
echo -e "  ${GREEN}✓${RESET}  통일된 에러 응답 구조"
echo -e "  ${GREEN}✓${RESET}  EKS Liveness / Readiness Probe"
echo -e "  ${GREEN}✓${RESET}  YAML 기반 선언적 라우팅 설정"
echo ""
