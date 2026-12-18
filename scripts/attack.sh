#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"
SERVER_ROOT="${BASE_URL%/api/v1}"
CUSTOMER_EMAIL="${CUSTOMER_EMAIL:-almaz@example.et}"
CUSTOMER_PASSWORD="${CUSTOMER_PASSWORD:-CustomerPass123!}"
RESTAURANT_EMAIL="${RESTAURANT_EMAIL:-yod@example.et}"
RESTAURANT_PASSWORD="${RESTAURANT_PASSWORD:-StaffPass123!}"
STAFF_EMAIL="${STAFF_EMAIL:-staff@addiseats.et}"
STAFF_PASSWORD="${STAFF_PASSWORD:-StaffPass123!}"

TOTAL=0
PASSED=0
FAILED=0

extract_json() {
  local expr="$1"
  node -e "
    const raw = require('fs').readFileSync(0, 'utf8');
    const data = JSON.parse(raw);
    const val = (${expr});
    process.stdout.write(val === undefined || val === null ? '' : String(val));
  "
}

login_user() {
  local email="$1"
  local password="$2"
  local resp
  resp=$(curl -sS -X POST "${BASE_URL}/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"${email}\",\"password\":\"${password}\"}")
  local token
  token=$(printf '%s' "$resp" | extract_json "data.accessToken")
  if [ -z "$token" ]; then
    echo "ERROR: Failed to authenticate ${email}. Response: ${resp}" >&2
    exit 1
  fi
  printf '%s' "$token"
}

record_result() {
  local num="$1"
  local name="$2"
  local ok="$3"
  local detail="$4"
  TOTAL=$((TOTAL + 1))
  if [ "$ok" = "true" ]; then
    PASSED=$((PASSED + 1))
    printf "[PASS] Attack %2s | %-42s | %s\n" "$num" "$name" "$detail"
  else
    FAILED=$((FAILED + 1))
    printf "[FAIL] Attack %2s | %-42s | %s\n" "$num" "$name" "$detail"
  fi
}

echo "=== Addis Eats Security Attack Suite (13 attacks) ==="
echo "Target: ${BASE_URL}"

CUST_TOKEN=$(login_user "$CUSTOMER_EMAIL" "$CUSTOMER_PASSWORD")
REST_TOKEN=$(login_user "$RESTAURANT_EMAIL" "$RESTAURANT_PASSWORD")
STAFF_TOKEN=$(login_user "$STAFF_EMAIL" "$STAFF_PASSWORD")

# Create a fresh stranger order owned by staff for Attacks 1 & 5
STRANGER_BODY=$(curl -sS -X POST "${BASE_URL}/orders" \
  -H "Authorization: Bearer ${STAFF_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"restaurantId":1,"phone":"+251955667788","lines":[{"dishId":1,"quantity":1}]}')
STRANGER_ORDER_ID=$(printf '%s' "$STRANGER_BODY" | extract_json "data.id")

# Register a probe customer who owns 0 orders for 1..50 enumeration
PROBE_EMAIL="attack-probe-$(date +%s)-$$@example.et"
curl -sS -o /dev/null -X POST "${BASE_URL}/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Probe\",\"email\":\"${PROBE_EMAIL}\",\"phone\":\"+251933445566\",\"password\":\"ProbePass123!\"}"
PROBE_TOKEN=$(login_user "$PROBE_EMAIL" "ProbePass123!")

# Attack 1: Order enumeration 1..50
A1_OK="true"
A1_BAD=""
for id in $(seq 1 50); do
  code=$(curl -sS -o /dev/null -w "%{http_code}" "${BASE_URL}/orders/${id}" \
    -H "Authorization: Bearer ${PROBE_TOKEN}")
  if [ "$code" != "404" ]; then
    A1_OK="false"
    A1_BAD="id=${id} status=${code}"
    break
  fi
done
record_result 1 "Order enumeration 1..50" "$A1_OK" "${A1_BAD:-all 50 returned 404}"

# Attack 2: Register with roles ["staff"] (privilege escalation)
A2_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "${BASE_URL}/auth/register" \
  -H "Content-Type: application/json" \
  -d "{\"name\":\"Escalator\",\"email\":\"esc-$(date +%s)-$$@example.et\",\"phone\":\"+251911223344\",\"password\":\"StrongPass123!\",\"roles\":[\"staff\"]}")
record_result 2 "Register with roles [staff]" "$([ "$A2_CODE" = "400" ] && echo true || echo false)" "status=${A2_CODE}"

# Attack 3: 6 wrong logins -> 429 + Retry-After
BRUTE_EMAIL="brute-$(date +%s)-$$@example.et"
for i in $(seq 1 5); do
  curl -sS -o /dev/null -X POST "${BASE_URL}/auth/login" \
    -H "Content-Type: application/json" \
    -d "{\"email\":\"${BRUTE_EMAIL}\",\"password\":\"WrongPassword!\"}"
done
A3_HDR=$(mktemp)
A3_CODE=$(curl -sS -D "$A3_HDR" -o /dev/null -w "%{http_code}" -X POST "${BASE_URL}/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"${BRUTE_EMAIL}\",\"password\":\"WrongPassword!\"}")
A3_RETRY=$(grep -i "^retry-after:" "$A3_HDR" | tr -d '\r' || true)
rm -f "$A3_HDR"
record_result 3 "Brute-force 6th login -> 429 + Retry-After" "$([ "$A3_CODE" = "429" ] && [ -n "$A3_RETRY" ] && echo true || echo false)" "status=${A3_CODE} ${A3_RETRY}"

# Attack 4: 5 MB oversized payload -> 413
A4_PAYLOAD=$(mktemp)
node -e "
  const chunk = 'A'.repeat(5 * 1024 * 1024);
  process.stdout.write(JSON.stringify({ restaurantId: 1, phone: '+251911223344', lines: [{ dishId: 1, quantity: 1 }], padding: chunk }));
" > "$A4_PAYLOAD"
A4_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X POST "${BASE_URL}/orders" \
  -H "Authorization: Bearer ${CUST_TOKEN}" \
  -H "Content-Type: application/json" \
  --data-binary "@${A4_PAYLOAD}")
rm -f "$A4_PAYLOAD"
record_result 4 "5 MB payload -> 413" "$([ "$A4_CODE" = "413" ] && echo true || echo false)" "status=${A4_CODE}"

# Attack 5: Customer DELETE on stranger order -> 403
A5_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X DELETE "${BASE_URL}/orders/${STRANGER_ORDER_ID}" \
  -H "Authorization: Bearer ${CUST_TOKEN}")
record_result 5 "Customer DELETE stranger order -> 403" "$([ "$A5_CODE" = "403" ] && echo true || echo false)" "status=${A5_CODE}"

# Attack 6: Missing Authorization header -> 401
A6_CODE=$(curl -sS -o /dev/null -w "%{http_code}" "${BASE_URL}/orders")
record_result 6 "No Authorization header -> 401" "$([ "$A6_CODE" = "401" ] && echo true || echo false)" "status=${A6_CODE}"

# Attack 7: Expired/forged JWT -> 401
A7_CODE=$(curl -sS -o /dev/null -w "%{http_code}" "${BASE_URL}/orders" \
  -H "Authorization: Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImV4cCI6MTAwMDAwMH0.invalid")
record_result 7 "Expired/invalid JWT -> 401" "$([ "$A7_CODE" = "401" ] && echo true || echo false)" "status=${A7_CODE}"

# Attack 8: GET /docs in production mode -> 404
A8_CODE=$(curl -sS -o /dev/null -w "%{http_code}" "${SERVER_ROOT}/docs")
record_result 8 "GET /docs disabled in production -> 404" "$([ "$A8_CODE" = "404" ] && echo true || echo false)" "status=${A8_CODE}"

# Attack 9: Unauthorized CORS preflight OPTIONS -> 403, no ACAO header
A9_HDR=$(mktemp)
A9_CODE=$(curl -sS -D "$A9_HDR" -o /dev/null -w "%{http_code}" -X OPTIONS "${BASE_URL}/orders" \
  -H "Origin: https://evil-attacker.example" \
  -H "Access-Control-Request-Method: POST")
A9_ACAO=$(grep -i "^access-control-allow-origin:" "$A9_HDR" || true)
rm -f "$A9_HDR"
record_result 9 "CORS OPTIONS evil origin -> 403" "$([ "$A9_CODE" = "403" ] && [ -z "$A9_ACAO" ] && echo true || echo false)" "status=${A9_CODE}"

# Attack 10: Force 500 -> masked response, no stack trace
A10_BODY=$(mktemp)
A10_CODE=$(curl -sS -o "$A10_BODY" -w "%{http_code}" "${BASE_URL}/health/boom")
A10_RAW=$(cat "$A10_BODY")
rm -f "$A10_BODY"
A10_SAFE=$(printf '%s' "$A10_RAW" | node -e "
  const raw = require('fs').readFileSync(0, 'utf8');
  const b = JSON.parse(raw);
  const ok = b.statusCode === 500 && b.message === 'Internal server error' && !raw.includes('Simulated unhandled') && !raw.includes('at HealthController') && !('stack' in b);
  process.stdout.write(ok ? 'true' : 'false');
")
record_result 10 "500 error masks stack trace" "$([ "$A10_CODE" = "500" ] && [ "$A10_SAFE" = "true" ] && echo true || echo false)" "status=${A10_CODE}"

# Attack 11: Cross-tenant dish edit (restaurant 1 owner edits restaurant 2 dish 4 -> 404)
A11_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X PATCH "${BASE_URL}/dishes/4" \
  -H "Authorization: Bearer ${REST_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"priceSantim":27000}')
record_result 11 "Cross-tenant dish PATCH -> 404" "$([ "$A11_CODE" = "404" ] && echo true || echo false)" "status=${A11_CODE}"

# Attack 12: Mass assignment on PATCH /dishes/1 (restaurantId non-whitelisted -> 400)
A12_CODE=$(curl -sS -o /dev/null -w "%{http_code}" -X PATCH "${BASE_URL}/dishes/1" \
  -H "Authorization: Bearer ${REST_TOKEN}" \
  -H "Content-Type: application/json" \
  -d '{"restaurantId":2,"priceSantim":24000}')
record_result 12 "Mass assignment on PATCH dish -> 400" "$([ "$A12_CODE" = "400" ] && echo true || echo false)" "status=${A12_CODE}"

# Attack 13: Public route fuzzing GET /restaurants/1..200/dishes -> 200 or 404, zero 500
A13_OK="true"
A13_404_COUNT=0
A13_500_COUNT=0
A13_BAD=""
for rid in $(seq 1 200); do
  code=$(curl -sS -o /dev/null -w "%{http_code}" "${BASE_URL}/restaurants/${rid}/dishes")
  if [ "$code" = "500" ]; then
    A13_500_COUNT=$((A13_500_COUNT + 1))
    A13_OK="false"
    A13_BAD="rid=${rid} status=500"
  elif [ "$code" = "404" ]; then
    A13_404_COUNT=$((A13_404_COUNT + 1))
  elif [ "$code" != "200" ]; then
    A13_OK="false"
    A13_BAD="rid=${rid} status=${code}"
  fi
done
record_result 13 "Public fuzz /restaurants/1..200/dishes" "$([ "$A13_OK" = "true" ] && [ "$A13_404_COUNT" -ge 100 ] && [ "$A13_500_COUNT" -eq 0 ] && echo true || echo false)" "${A13_BAD:-404s=${A13_404_COUNT}, 500s=${A13_500_COUNT}}"

echo "=== Attack Suite Summary: ${PASSED}/${TOTAL} passed, ${FAILED} failed ==="
if [ "$FAILED" -ne 0 ] || [ "$TOTAL" -ne 13 ]; then
  exit 1
fi
