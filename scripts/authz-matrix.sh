#!/usr/bin/env bash
set -euo pipefail

BASE_URL="${BASE_URL:-http://localhost:3000/api/v1}"
CUSTOMER_EMAIL="${CUSTOMER_EMAIL:-almaz@example.et}"
CUSTOMER_PASSWORD="${CUSTOMER_PASSWORD:-CustomerPass123!}"
COURIER_EMAIL="${COURIER_EMAIL:-kebede@example.et}"
COURIER_PASSWORD="${COURIER_PASSWORD:-StaffPass123!}"
RESTAURANT_EMAIL="${RESTAURANT_EMAIL:-yod@example.et}"
RESTAURANT_PASSWORD="${RESTAURANT_PASSWORD:-StaffPass123!}"
STAFF_EMAIL="${STAFF_EMAIL:-staff@addiseats.et}"
STAFF_PASSWORD="${STAFF_PASSWORD:-StaffPass123!}"

TOTAL=0
PASSED=0
FAILED=0
LAST_STATUS=""
LAST_BODY=""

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

call_api() {
  local label="$1"
  local role="$2"
  local token="$3"
  local method="$4"
  local path="$5"
  local expected="$6"
  local body="${7:-}"

  local tmp_body
  tmp_body=$(mktemp)
  local -a args=(
    -sS
    -o "$tmp_body"
    -w "%{http_code}"
    -X "$method"
    "${BASE_URL}${path}"
  )

  if [ -n "$token" ]; then
    args+=(-H "Authorization: Bearer ${token}")
  fi

  if [ -n "$body" ]; then
    args+=(-H "Content-Type: application/json" -d "$body")
  fi

  LAST_STATUS=$(curl "${args[@]}")
  LAST_BODY=$(cat "$tmp_body")
  rm -f "$tmp_body"

  TOTAL=$((TOTAL + 1))
  if [ "$LAST_STATUS" = "$expected" ]; then
    PASSED=$((PASSED + 1))
    printf "[PASS] %-30s | role=%-10s | expected=%s got=%s\n" "$label" "$role" "$expected" "$LAST_STATUS"
  else
    FAILED=$((FAILED + 1))
    printf "[FAIL] %-30s | role=%-10s | expected=%s got=%s | body=%s\n" "$label" "$role" "$expected" "$LAST_STATUS" "$LAST_BODY"
  fi
}

echo "=== Addis Eats Authorisation Matrix Audit (9 routes x 5 roles = 45 checks) ==="
echo "Target: ${BASE_URL}"

CUST_TOKEN=$(login_user "$CUSTOMER_EMAIL" "$CUSTOMER_PASSWORD")
COUR_TOKEN=$(login_user "$COURIER_EMAIL" "$COURIER_PASSWORD")
REST_TOKEN=$(login_user "$RESTAURANT_EMAIL" "$RESTAURANT_PASSWORD")
STAFF_TOKEN=$(login_user "$STAFF_EMAIL" "$STAFF_PASSWORD")
NONE_TOKEN=""

ROLES=("customer" "courier" "restaurant" "staff" "none")
TOKENS=("$CUST_TOKEN" "$COUR_TOKEN" "$REST_TOKEN" "$STAFF_TOKEN" "$NONE_TOKEN")

# 1. GET /restaurants
EXP_R1=("200" "200" "200" "200" "401")
for i in "${!ROLES[@]}"; do
  call_api "GET /restaurants" "${ROLES[$i]}" "${TOKENS[$i]}" "GET" "/restaurants" "${EXP_R1[$i]}"
done

# 2. GET /restaurants/1/dishes (@Public)
EXP_R2=("200" "200" "200" "200" "200")
for i in "${!ROLES[@]}"; do
  call_api "GET /restaurants/1/dishes" "${ROLES[$i]}" "${TOKENS[$i]}" "GET" "/restaurants/1/dishes" "${EXP_R2[$i]}"
done

# 3. POST /restaurants (@Roles('staff'))
EXP_R3=("403" "403" "403" "201" "401")
REST_PAYLOAD='{"name":"Authz Matrix Kitchen","area":"Bole","isOpen":true}'
for i in "${!ROLES[@]}"; do
  call_api "POST /restaurants" "${ROLES[$i]}" "${TOKENS[$i]}" "POST" "/restaurants" "${EXP_R3[$i]}" "$REST_PAYLOAD"
done

# 4. POST /dishes (@Roles('staff'))
EXP_R4=("403" "403" "403" "201" "401")
DISH_PAYLOAD='{"name":"Authz Matrix Dish","priceSantim":18000,"restaurantId":1}'
for i in "${!ROLES[@]}"; do
  call_api "POST /dishes" "${ROLES[$i]}" "${TOKENS[$i]}" "POST" "/dishes" "${EXP_R4[$i]}" "$DISH_PAYLOAD"
done

# 5. PATCH /dishes/1 (@Roles('restaurant','staff') + DishPolicyGuard on own restaurantId=1)
EXP_R5=("403" "403" "200" "200" "401")
PATCH_DISH_PAYLOAD='{"available":true}'
for i in "${!ROLES[@]}"; do
  call_api "PATCH /dishes/1" "${ROLES[$i]}" "${TOKENS[$i]}" "PATCH" "/dishes/1" "${EXP_R5[$i]}" "$PATCH_DISH_PAYLOAD"
done

# 6. GET /orders (authenticated list scoped by role)
EXP_R6=("200" "200" "200" "200" "401")
for i in "${!ROLES[@]}"; do
  call_api "GET /orders" "${ROLES[$i]}" "${TOKENS[$i]}" "GET" "/orders" "${EXP_R6[$i]}"
done

# 7. GET /orders/1 (customer 1 owns, restaurant 1 owns, courier unassigned -> 404)
EXP_R7=("200" "404" "200" "200" "401")
for i in "${!ROLES[@]}"; do
  call_api "GET /orders/1" "${ROLES[$i]}" "${TOKENS[$i]}" "GET" "/orders/1" "${EXP_R7[$i]}"
done

# 8. POST /orders (@Roles('customer','staff'))
EXP_R8=("201" "403" "403" "201" "401")
ORDER_PAYLOAD='{"restaurantId":1,"phone":"+251911223344","lines":[{"dishId":1,"quantity":1}]}'
CUST_ORDER_ID=""
STAFF_ORDER_ID=""
for i in "${!ROLES[@]}"; do
  call_api "POST /orders" "${ROLES[$i]}" "${TOKENS[$i]}" "POST" "/orders" "${EXP_R8[$i]}" "$ORDER_PAYLOAD"
  if [ "${ROLES[$i]}" = "customer" ] && [ "$LAST_STATUS" = "201" ]; then
    CUST_ORDER_ID=$(printf '%s' "$LAST_BODY" | extract_json "data.id")
  fi
  if [ "${ROLES[$i]}" = "staff" ] && [ "$LAST_STATUS" = "201" ]; then
    STAFF_ORDER_ID=$(printf '%s' "$LAST_BODY" | extract_json "data.id")
  fi
done

if [ -z "$CUST_ORDER_ID" ] || [ -z "$STAFF_ORDER_ID" ]; then
  echo "ERROR: Missing created order IDs for DELETE matrix checks." >&2
  exit 1
fi

# 9. DELETE /orders/:id (@Roles('customer','staff') + own pending order)
call_api "DELETE /orders/:id" "customer" "$CUST_TOKEN" "DELETE" "/orders/${CUST_ORDER_ID}" "200"
call_api "DELETE /orders/:id" "courier" "$COUR_TOKEN" "DELETE" "/orders/${STAFF_ORDER_ID}" "403"
call_api "DELETE /orders/:id" "restaurant" "$REST_TOKEN" "DELETE" "/orders/${STAFF_ORDER_ID}" "403"
call_api "DELETE /orders/:id" "staff" "$STAFF_TOKEN" "DELETE" "/orders/${STAFF_ORDER_ID}" "200"
call_api "DELETE /orders/:id" "none" "$NONE_TOKEN" "DELETE" "/orders/${STAFF_ORDER_ID}" "401"

echo "=== Matrix Summary: ${PASSED}/${TOTAL} passed, ${FAILED} failed ==="
if [ "$FAILED" -ne 0 ] || [ "$TOTAL" -ne 45 ]; then
  exit 1
fi
