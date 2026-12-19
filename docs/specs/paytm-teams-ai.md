# Paytm Teams AI — Policy Guidance, Receipt Matching, and Exceptions

## Problem Statement

Employees need a clear answer about whether a business purchase fits company policy before they pay. Finance teams need payment records connected to receipts and business purpose, and need exceptions surfaced promptly. Today these decisions and follow-up checks are scattered across payment, receipt, and finance workflows.

The product must keep decision authority with the company: company rules determine policy outcomes, and only authorized approvers can approve transactions that require approval. AI can explain, organize, match, and flag information, but cannot change policy or make the final spending decision.

## Solution

Add a **Policy** menu under Admin **Settings** where authorized finance admins define and maintain named policies. Admins assign a policy to an employee, team, or role. The effective policy is visible to the employee in their Work Wallet and is checked before a Work payment is confirmed.

At payment time, the app presents one of three explicit outcomes:

- **Allowed:** the payment fits the active policy and can proceed.
- **Approval required:** the payment is within a configurable approval path and waits for an authorized approver.
- **Declined:** a hard policy rule blocks the payment; the app explains the rule and does not offer an override from the employee flow.

AI adds context during the payment check by identifying unusual patterns and suggesting finance review. That signal is advisory and does not alter the company-policy outcome. A policy-required approval can hold a payment for an authorized approver; an AI-only anomaly creates a review item and does not block an otherwise policy-allowed payment. After payment, AI-assisted receipt matching links uploaded receipts to transactions and highlights uncertain matches or missing merchant, amount, date, or business purpose. Finance sees exceptions in a review queue, with evidence and policy context. Finance users and authorized approvers make final decisions.

## User Stories

1. As a finance admin, I want a **Policy** menu under Settings, so that policy setup is easy to find and separate from general account settings.
2. As a finance admin, I want to see all active and draft policies in one list, so that I can understand the rules currently governing company spend.
3. As a finance admin, I want to create a named policy with a description, so that teams can identify its intended use.
4. As a finance admin, I want to edit a policy’s transaction limit, monthly limit, merchant categories, allowed payment methods, approval threshold, and receipt requirement, so that the rules reflect company controls.
5. As a finance admin, I want to save a policy as a draft before activating it, so that incomplete rules do not affect payments.
6. As a finance admin, I want to activate, pause, or archive a policy, so that I can control when it applies without deleting its history.
7. As a finance admin, I want to see who created or last changed a policy and when, so that policy changes are accountable.
8. As a finance admin, I want to assign a policy to an employee, team, or role, so that the right rules apply to the right people.
9. As a finance admin, I want assignment conflicts to be shown before saving, so that each employee has one clear effective policy for a payment category.
10. As a finance admin, I want to preview the effective policy for an individual employee, so that I can verify inherited and direct assignments.
11. As an employee, I want to see my active Work Wallet policy and limits, so that I know what company spending is available to me.
12. As an employee, I want the policy check before payment confirmation, so that I know whether the purchase can proceed.
13. As an employee, I want an allowed result to show the relevant limit and remaining allocation, so that I can make an informed payment.
14. As an employee, I want an approval-required result to name the next approver or approval status, so that I know what happens next.
15. As an employee, I want a declined result to explain the specific rule that blocked payment, so that I can choose an allowed alternative or contact finance.
16. As an employee, I want AI explanations to cite the actual company rule, so that guidance is traceable and does not imply authority the AI does not have.
17. As an employee, I want to add or confirm a business purpose and attach a receipt when required, so that finance has the information needed to review the expense.
18. As an employee, I want to know which receipt details are missing, so that I can complete the submission without guessing.
19. As a finance reviewer, I want receipts suggested against likely matching transactions, so that I spend less time reconciling records manually.
20. As a finance reviewer, I want to see the match confidence and reasons for an AI-suggested match, so that I can accept or correct it with context.
21. As a finance reviewer, I want uncertain receipt matches to remain unresolved until a person confirms them, so that AI does not silently alter financial records.
22. As a finance reviewer, I want missing receipts, missing business purpose, policy breaches, and unusual spend highlighted in one exception queue, so that I can prioritize follow-up.
23. As a finance reviewer, I want each exception to include the transaction, employee, effective policy, rule result, and AI explanation, so that I can review it without switching between unrelated screens.
24. As an authorized approver, I want to approve or reject an approval-required transaction with a recorded reason, so that the final decision is attributable.
25. As a finance admin, I want to resolve or dismiss an exception and record a reason, so that the review queue reflects human decisions.
26. As a finance admin, I want an audit history of policy versions, assignments, payment checks, receipt matches, and approval decisions, so that the company can reconstruct what happened.
27. As a company user, I want AI assistance to be clearly labeled, so that suggestions are not mistaken for company policy or an approval.
28. As a company user, I want payment processing to continue to follow deterministic policy rules if AI assistance is unavailable, so that AI availability does not change spending authority.
29. As a finance admin, I want to manage who can create policies, assign policies, and approve exceptions, so that each action is limited to authorized roles.
30. As an employee, I want personal payment balances and transactions kept separate from Work policy checks, so that company-funded decisions do not use personal funds.

## Implementation Decisions

- **Policy is a Settings menu item.** Its landing screen lists policies with name, status, scope/assignment summary, and last-updated information. Creating or selecting a policy opens a dedicated detail/editor screen.
- **Policy lifecycle:** draft → active → paused or archived. Only active policies participate in payment checks. Editing an active policy creates an auditable new version; the version effective at payment time is retained with the transaction.
- **Initial policy fields:** per-transaction limit; employee monthly allocation/limit; merchant categories; allowed payment methods; approval threshold and authorized approver group; receipt-required threshold; and whether business purpose is required. Defaults must be explicit; missing required configuration cannot silently mean “allow.”
- **Assignment precedence:** direct employee assignment overrides team assignment, which overrides role assignment, which overrides the company default. The admin UI must show the resolved effective policy and flag ambiguous assignments before save.
- **Single end-to-end product seam:** Admin policy management and assignment → employee Work Wallet display and pre-payment check → authorized approval when required → transaction and receipt association → finance exception review. Keep domain logic behind one policy/evaluation boundary that can be exercised through this flow.
- **Decision ownership:** deterministic company policy rules produce allow, approval-required, or decline. AI is advisory: it explains rule outcomes, extracts or matches receipt details, and ranks anomalies for review. It cannot approve, override, change a rule, or convert a decline into an allow.
- **Payment outcomes:** an allowed payment can proceed after employee confirmation; approval-required payments remain pending until an authorized approver acts; declined payments cannot proceed from the Work flow. Each outcome records the rule/version and reason.
- **Receipt matching:** AI proposes transaction matches using available merchant, amount, date, and currency details. Show match evidence and confidence. A reviewer confirms uncertain matches; AI never deletes or overwrites a receipt or transaction.
- **Exception queue:** include missing receipt, missing purpose, policy mismatch, approval pending/overdue, and unusual-spend signals. Each item links to transaction detail, effective policy, receipt evidence, AI rationale, and available human actions.
- **Individual policy surface:** the employee Work Wallet shows the effective policy, current allocation/remaining amount, categories, limits, and receipt/approval requirements. The payment screen shows the specific rule result before confirmation and identifies whether a human decision is pending.
- **Policy-based auto-approval:** an authorized admin can enable auto-approval separately for each employee. The employee must have an active assigned policy with an explicit auto-approval cap above its approval threshold and no higher than its per-payment limit. The employee toggle defaults off. Only payments above the normal approval threshold and at or below this cap may auto-approve; category, payment-method, transaction, monthly-allocation, company-fund, and other hard checks still run first. Payments beyond the cap follow the regular authorized approval path or decline on a hard rule. Record the policy version, cap, employee setting, outcome, and reason in the audit trail. AI signals do not affect auto-approval eligibility.
- **Reimbursement planning:** a separate, future workflow may accept employee-paid business expenses, collect a bill and purpose, evaluate policy, and require finance review before logging an approved claim for settlement to the employee's salary account or Paytm account. The settlement record should include employee, approved amount, destination, reference, date, and settlement status. An approval creates a settlement record; it does not itself send money. Keep these claims distinct from company-funded Work Wallet transactions to prevent duplicate claims. Payroll and Paytm payout integrations are out of scope for the current prototype; see `docs/plans/reimbursement-settlement.md`.
- **Auditability:** record policy create/edit/activate/pause/archive, assignment changes, evaluated rule/version and outcome, AI suggestions and confidence, reviewer corrections, approval/rejection actor and reason, and exception resolution.
- **Permissions:** separate policy administration, policy assignment, transaction review, and approval permissions. Only authorized approvers can resolve approval-required payments.
- **Prototype alignment:** the current Expo prototype supplies Admin Settings, employee Work Wallet, editable payment, receipt/purpose, and confirmation surfaces using dummy data. This spec defines the production behavior and additional policy/receipt/exception flows; it does not treat the prototype’s mock state as a backend contract.

## Testing Decisions

- Test observable behavior at the end-to-end policy seam rather than internal component state.
- Verify an admin can create and activate a policy, assign it, and see the resolved policy on an employee’s Work Wallet.
- Verify payments that meet a rule show the correct allow, approval-required, or decline outcome before confirmation, including the rule and effective policy version.
- Verify approval-required payments cannot complete until an authorized approver approves them; unauthorized users cannot approve.
- Verify a decline cannot be bypassed from the employee payment flow.
- Verify policy assignment precedence and conflict feedback for direct, team, role, and company-default scopes.
- Verify employee-level auto-approval is off by default, only applies to an active assigned policy's configured cap, and cannot bypass a hard limit or company-fund check; verify both the employee-facing reason and audit record.
- Verify AI explanations cite rule evidence and cannot alter the deterministic result.
- Verify matched receipts link to the intended transaction, uncertain suggestions require human confirmation, and missing fields become actionable exceptions.
- Verify reviewer corrections, approval decisions, and exception resolution are reflected in audit history.
- Verify AI unavailability does not block deterministic policy evaluation or change a payment outcome.
- The current codebase is a single Expo prototype with in-memory dummy data and no established test suite or comparable test patterns. Add tests at the highest available app/service integration seam when production policy and finance services exist; avoid tests coupled to mock component structure.

## Out of Scope

- Credit lines, lending partners, or changing the source of company funding.
- Building a new personal wallet, changing personal payment behavior, or mixing personal and company funds.
- AI making final approve/decline decisions, editing company policies, or autonomously changing employee allocations.
- Automatic reimbursement payouts, out-of-policy reimbursements, and payroll/Paytm settlement integrations. A future finance-reviewed reimbursement log is described in the plan document; this is not implemented by the prototype.
- Accounting-platform integrations, export formats, or tax filing rules beyond preserving transaction and receipt data for later integration work.
- Defining regulatory eligibility for QR, UPI, wallet, or issuer payment rails; those remain feasibility and compliance gates.
- A general-purpose conversational AI assistant unrelated to payment policy, receipts, and finance exceptions.

## Further Notes

- Use fictional demo identities and transaction data in prototypes and test fixtures; never reuse identifying information from user screenshots.
- The product’s trust promise is that AI helps employees and finance teams before, during, and after a payment while company rules and authorized approvers retain decision authority.
- Keep AI rationale concise and evidence-linked: show the matched rule or receipt fields that caused the suggestion, and label uncertainty rather than presenting a guess as fact.
