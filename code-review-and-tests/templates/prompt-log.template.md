---
feature: checkout-flow
description: Checkout page - cart total with 14% VAT, card payment only   # one line; the agent matches new prompts against it
created: 2026-12-30T09:00:00+02:00
updated: 2026-12-30T11:42:10+02:00
status: active            # active | paused | done
needs-summary: false      # the hook sets true after moving old prompts to archive/
needs-carryover: false    # true only when the agent switched here with --carry-over (old context still matters)
carry-over-from: general  # the feature that was active before this one
---

# Prompt log: checkout-flow

What the user asked for while building this feature. Reviewers and test writers use it as the spec. Never commit this file.
It lives in .cursor/prompts/ (Cursor) or .claude/prompts/ (Claude Code). P-ids are unique across the whole folder.

## Carry-over context

Things from earlier features that still apply here (written by the agent, 3-8 bullets, or _None._):
- Money is stored in cents as integers (from `general`).
- All API errors return `{ error: { code, message } }`.

## Requirements & decisions so far

Summary of older prompts (written by the agent when needs-summary is true). Keep every rule, edge case and acceptance criterion; drop chatter.

**Rules**
- R1. Total = items + 14% VAT, rounded to the nearest cent. (P-003)
- R2. Card is the only payment method for now. (P-003)

**Edge cases**
- E1. Empty cart cannot check out: return 400 `EMPTY_CART`. (P-006)

**Decisions**
- D1. Coupons are out of scope for this feature. (P-009)

**Acceptance criteria**
- A1. A cart of 100.00 shows a total of 114.00. (P-004)

## Prompt log

### P-012 · 2026-12-30T11:40:02+02:00 · cursor 6f1c2a · moved from general
> If the card is declined, keep the cart and show "Payment declined".

### P-013 · 2026-12-30T11:42:10+02:00 · cursor 6f1c2a
> Write tests for checkout.
