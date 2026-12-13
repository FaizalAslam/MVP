# Phase 7 handoff

On 13 December 2026, `npm run verify` passed on Node 24.15.0 with 70 unit and integration tests, eight Chromium test scripts, TypeScript checks, the production build and both smoke tests. The tests ran against isolated databases.

| Specification | Evidence |
| --- | --- |
| T01–T03 | Authentication, booking and concurrent reservation tests plus browser phases 2 and 3 |
| T04–T09, T14, T22–T24 | Clock, reliability, hardening and scenario tests plus browser phase 4 |
| T10–T13, T15–T21 | Replacement, recovery, journey and scenario tests plus browser phases 5, 6 and 7 |
| T25–T28 | Simulated support, reconnect, access controls and database reopen tests |
| T29–T30 | Keyboard and viewport checks, [source inventory](design/reference-manifest.md) and [visual review](design/visual-review.md) |

Local connected measurements were 39 ms from booking to professional, 42 ms from acceptance to customer, 828 ms for required check-in and 74 ms for reassignment. The interrupted-stream fallback took 5.39 seconds. These are individual local observations.

Follow the [walkthrough](README.md#run-the-local-demonstration) to start and reset. Use **Scenario controls** to invalidate slots, remove availability, interrupt the update stream, simulate support or inbox failures, change a candidate's eligibility or select the next call outcome. **Audit trail** shows the latest 150 events. A busy, failed or answered call requires follow-up. Record the professional's explicit response with an audit reason.

For a returning original professional, open **Help** on the customer's reassigned booking. Confirm their presence and request reassignment. The operator can then restore that professional if capacity and the customer's confirmation are still current. A changed booking requires a fresh request. The customer separately approves service start.

The migration adds persistent simulation settings. Restarting with demo mode off clears the failure settings. All calls and support connections remain simulated.
