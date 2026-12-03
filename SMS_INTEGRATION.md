# SMS Integration

This document describes how SMS is currently integrated in `prazipoint-erp-backend`.
It covers the active provider, configuration, phone-number formatting, OTP flows,
order alerts, failure handling, and known gaps.

Last verified against the codebase: 2026-12-03.

## Overview

The backend sends outbound SMS through **Bulkit Messaging**. There is one shared
transport helper:

- `utils/sms.js` sends the HTTP request to Bulkit.
- `controllers/userController.js` uses it for OTP and account-security messages.
- `utils/customerAlerts.js` builds order-alert messages and uses the same helper.
- `services/orderFulfilmentService.js` and `controllers/orderController.js` trigger
  order alerts after the relevant database transaction has committed.

There is no inbound SMS handling, SMS webhook, delivery-receipt processing,
message queue, retry worker, or persisted SMS audit table.

```mermaid
flowchart LR
    A[Auth or order event] --> B{Message type}
    B -->|OTP/security| C[userController.js]
    B -->|Order needs customer action| D[customerAlerts.js]
    C --> E[utils/sms.js]
    D --> E
    E --> F[Normalise Zimbabwe phone number]
    F --> G[Bulkit HTTP API]
```

## Provider and HTTP contract

`utils/sms.js` posts to this fixed Bulkit endpoint:

```text
https://api.npr.bulkit.co.zw/api/messages/send
```

The request uses HTTP Basic authentication and sends JSON in this shape:

```json
{
  "from": "PraziPoint",
  "text": "Message body",
  "to": "263771234567"
}
```

The `to` value is Zimbabwe country-code format without a leading `+`. The request
timeout is 10 seconds. `axios` is the only runtime dependency used by the SMS
integration.

The helper signature is:

```js
sendSMS(to, subject, message)
```

`subject` is accepted for compatibility with earlier mail-style call sites but is
not sent to Bulkit.

## Environment configuration

Configure the following values in the deployment environment:

```dotenv
BULKIT_USERNAME=your-bulkit-username
BULKIT_PASSWORD=your-bulkit-password
BULKIT_SENDER_ID=PraziPoint
NODE_ENV=production
```

| Variable | Required | Default | Purpose |
|---|---:|---|---|
| `BULKIT_USERNAME` | Recommended | `prazipoint@gmail.com` | Bulkit Basic Auth username |
| `BULKIT_PASSWORD` | Yes, to send | Empty | Bulkit Basic Auth password; an empty value disables sending |
| `BULKIT_SENDER_ID` | No | `PraziPoint` | Value sent in the Bulkit `from` field |
| `NODE_ENV` | Yes in deployed environments | Environment-dependent | Controls production safeguards around the development OTP bypass |
| `MASTER_OTP` | Development only | Unset | Enables a non-production OTP bypass and OTP log output; never set this in production |

Configuration is read when `utils/sms.js` is loaded. Restart the Node/PM2 process
after changing any `BULKIT_*` value.

Do not commit real credentials to the repository or include them in logs or bug
reports.

### When Bulkit is not configured

Sending is considered disabled when `BULKIT_PASSWORD` is empty. In that state the
helper writes a warning containing the destination and message, then resolves
without throwing:

```text
[SMS] Bulkit not configured — SMS to ... skipped.
```

This is useful during local development, but it also means API responses may say
that an OTP was sent even though no provider request was made.

## Phone-number handling

`utils/phone.js` is the source of truth for Zimbabwe phone formatting.

Inbound phone fields are normalised globally by `normalizeBodyPhones` in
`index.js` before controllers run. The canonical database format is:

```text
07XXXXXXXXX
```

Accepted common forms include:

| Input | Canonical database value | Bulkit value |
|---|---|---|
| `0771234567` | `0771234567` | `263771234567` |
| `+263771234567` | `0771234567` | `263771234567` |
| `263771234567` | `0771234567` | `263771234567` |
| `00263771234567` | `0771234567` | `263771234567` |

Before sending, `sendSMS` applies both `normalisePhone()` and `toCountryCode()`.
Auth validation then expects a 10-digit Zimbabwe number beginning with `0` after
normalisation.

## SMS message catalogue

### Authentication and account security

All OTPs are six-digit strings generated in `controllers/userController.js` and
stored on the `users` row in the `otp` field. They normally expire after 15
minutes via `otpExpires`.

| Trigger | Subject argument | Message purpose | Verification/next endpoint |
|---|---|---|---|
| New registration | `Account Activation` | Prove ownership of the registered mobile | `POST /api/v1/auth/verify-otp` |
| Re-register a soft-deleted account | `Account Recovery` | Prove ownership before restoring the account | `POST /api/v1/auth/verify-otp` with `purpose: account_recovery` |
| Correct password on an unknown device | `New Device Login` | Approve creation of a new device session | `POST /api/v1/auth/verify-device-otp` |
| Forgot password | `Password Reset` | Authorise a password change | `POST /api/v1/auth/reset-password` |
| Resend OTP | `Verification Code` | Replace the previous code for registration, recovery, password reset, or a new device | Corresponding verification endpoint |

The message bodies include the OTP, a 15-minute validity statement, and, where
appropriate, a warning not to share the code.

### Order alerts

`utils/customerAlerts.js` sends SMS in two situations where the order cannot
advance without customer action. These alerts supplement Socket.IO and FCM,
especially for PWA users who may not have a reliable push channel.

| Alert kind | Trigger | Message action |
|---|---|---|
| `partial_decision` | A partially accepted order is moved to `awaiting_customer_decision` after the sourcing deadline | Open the app to continue with available items or cancel |
| `delivery_confirmation` | The assigned rider confirms drop-off and the order becomes `awaiting_confirmation` | Open the app and confirm receipt |

Order messages use the final six characters of the order UUID as a human-readable
reference. The partial-order decision window is currently three minutes, as set
by `PARTIAL_DECISION_TIMEOUT_MINUTES` in `config/constants.js`.

Order alerts are deliberately triggered after the database transaction commits:

- `services/orderFulfilmentService.js` starts the partial-decision SMS.
- `controllers/orderController.js` starts the delivery-confirmation SMS inside a
  `setImmediate` callback alongside Socket.IO and push notification work.

They are fire-and-forget side effects. An SMS problem must not roll back an order
state transition.

## API flow details

All authentication routes are mounted below `/api/v1/auth`.

### Registration

1. `POST /api/v1/auth/register` normalises and validates the mobile number.
2. The controller creates or updates the user.
3. A six-digit OTP and a 15-minute expiry are stored.
4. The controller awaits `sendSMS(...)`.
5. The API returns the registration response.
6. The client calls `POST /api/v1/auth/verify-otp` with the OTP and a device
   identifier.

For account recovery, the soft-deleted user remains deleted until a valid OTP is
verified with `purpose: "account_recovery"`.

### New-device login

1. `POST /api/v1/auth/login` validates the password and requires `deviceId` or
   `deviceToken`.
2. If no matching device session exists, the backend stores a new OTP and sends
   it by SMS instead of issuing a session.
3. The response contains `requiresDeviceOTP: true`.
4. `POST /api/v1/auth/verify-device-otp` creates the device session first, then
   clears the OTP and issues access/refresh tokens.

Writing the device session before consuming the OTP prevents a database failure
from spending a valid code and forcing another SMS.

### Password reset

1. `POST /api/v1/auth/forgot-password` stores and sends an OTP.
2. `POST /api/v1/auth/reset-password` validates the mobile, OTP, and new password.
3. On success, the password is changed and the OTP fields are cleared.

### Resend

`POST /api/v1/auth/resend-otp` accepts these `purpose` values:

- `registration` (default)
- `new_device`
- `forgot_password`
- `account_recovery`

The resend and forgot-password controllers enforce a 60-second per-user cooldown
using `lastOtpSentAt`.

## Rate limiting and validation

The backend applies two relevant limiter layers:

- Every `/api/v1/auth/*` route is limited to 20 requests per minute, normally by
  client IP.
- `resend-otp`, `verify-device-otp`, `verify-otp`, and `forgot-password` have an
  additional limit of 5 requests per 15 minutes per IP.

Joi validation requires OTP values to contain exactly six digits. Successful OTP
verification or password reset clears `otp`, `otpExpires`, and `lastOtpSentAt`.

`reset-password` is covered by the general auth limiter but not the stricter OTP
limiter. The `users.otpAttempts` field exists but is not currently used by the OTP
verification controllers.

## Development OTP bypass

`MASTER_OTP` is a development aid, not a provider credential. Outside production,
when it is set:

- the configured value is accepted as the OTP for any user;
- `utils/sms.js` logs a six-digit OTP found in outgoing messages; and
- use of the master value is logged with an `OTP-BYPASS` warning.

In production, `controllers/userController.js` hard-disables the bypass even if
the variable is accidentally present and logs a high-severity warning.

Because `MASTER_OTP` can bypass ownership checks for every account, it must never
be enabled in a shared or production environment.

## Failure and logging behaviour

`utils/sms.js` catches all provider errors, logs them, and does **not** rethrow.
This keeps authentication and order state changes from failing because the SMS
provider is unavailable.

Current log patterns are:

| Situation | Log prefix |
|---|---|
| Provider request returned successfully | `SMS sent to` |
| Provider is not configured | `[SMS] Bulkit not configured` |
| Axios/provider error | `Error sending SMS` |
| Order alert has no user mobile | `[Alerts] no mobile on file` |
| Order alert helper completed | `[Alerts] ... SMS sent` |
| Invalid order alert kind | `[Alerts] unknown blocking-moment kind` |

Important consequences of the non-throwing design:

- Auth endpoints can return “OTP sent” when Bulkit was skipped or failed.
- `customerAlerts.js` can log that an alert was sent after `sendSMS` swallowed a
  provider error.
- A `2xx` HTTP response is treated as success; the Bulkit response body is not
  inspected or stored.
- There is no provider message ID, delivery status, automatic retry, or alert on
  repeated failures.
- Fire-and-forget order alerts can be lost if the process stops immediately after
  the order transaction commits.

## Current limitations and maintenance notes

1. **No delivery receipts:** the backend knows only that the HTTP request did not
   throw, not that the handset received the SMS.
2. **No retries or queue:** transient provider failures require the user to use an
   application resend flow; order alerts have no resend worker.
3. **No SMS audit record:** message metadata is available only in process logs.
4. **Sensitive development logs:** when SMS is disabled, the full message body,
   including an OTP, is logged. Keep this behaviour out of production.
5. **OTP generation and storage:** OTPs are generated with `Math.random()` and
   stored in plaintext on the user row.
6. **Misleading success semantics:** the transport does not return a delivery
   result to callers.
7. **Legacy Twilio artifacts:** `package-lock.json` still lists `twilio`, and an
   old environment backup refers to Twilio, but the active source code does not
   import or use Twilio. `package.json` also does not declare it. Bulkit is the
   only active SMS provider.
8. **No SMS-specific automated tests:** the current `test/` suite does not cover
   `utils/sms.js`, OTP message dispatch, or order SMS alerts.

## Operational checklist

Before enabling SMS in an environment:

1. Obtain a Bulkit username, password, and approved sender ID.
2. Store the credentials in the environment/secret manager, not source control.
3. Confirm `NODE_ENV=production` for production deployments.
4. Confirm `MASTER_OTP` is absent in production.
5. Restart the Node/PM2 process so module-level SMS configuration is reloaded.
6. Test registration, new-device login, password reset, resend, partial-order
   decision, and delivery confirmation with controlled test accounts.
7. Verify both backend logs and actual handset receipt; a success log alone is
   not proof of delivery.
8. Monitor Bulkit account balance, sender approval, and provider-side delivery
   reports outside the application because the backend does not ingest them.

## Source map

| File | Responsibility |
|---|---|
| `utils/sms.js` | Bulkit transport, environment configuration, outbound phone conversion, and transport logging |
| `utils/phone.js` | Canonical phone normalisation and Bulkit country-code formatting |
| `controllers/userController.js` | OTP generation, persistence, SMS dispatch, verification, resend, and development bypass |
| `routes/userRoutes.js` | Auth/OTP routes and the stricter OTP rate limiter |
| `middleware/validate.js` | Mobile and six-digit OTP validation |
| `models/userModel.js` | OTP, expiry, resend timestamp, and related account-lock fields |
| `utils/customerAlerts.js` | Order SMS templates and customer lookup |
| `services/orderFulfilmentService.js` | Partial-order decision alert trigger |
| `controllers/orderController.js` | Delivery-confirmation alert trigger |
| `socket/orderTimeoutJob.js` | Opens partial-decision flows at immediate and scheduled sourcing deadlines |
| `config/constants.js` | Partial-decision timeout configuration |
| `index.js` | Global phone normalisation, auth route mounting, and general auth rate limiting |

