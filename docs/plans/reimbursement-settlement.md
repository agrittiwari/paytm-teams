# Reimbursement settlement plan

## Purpose

Let an employee record an eligible business expense they paid personally and let Finance approve it for later settlement. This complements the company-funded Work Wallet without turning Work payments into reimbursements.

## Scope and guardrails

- Reimbursement is for employee-paid expenses only. Work Wallet transactions are already company-funded and cannot be claimed again.
- Apply the employee's active policy to category, amount, period, receipt, and purpose requirements.
- AI may extract bill details, suggest a match, and flag missing or unusual information. It cannot approve, change policy, or initiate settlement.
- An authorized finance reviewer makes the final decision and records a reason for approval or rejection.
- Approval logs a payable for settlement. It does not transfer funds automatically.

## Employee flow

1. Choose **Submit an expense** and enter merchant, amount, date, category, and business purpose.
2. Attach the bill. AI may suggest extracted fields; the employee confirms or corrects them.
3. See the applicable policy result and any missing information before submitting.
4. Track the claim as **Needs details**, **In review**, **Approved for settlement**, **Rejected**, or **Settled**.

## Finance flow

1. Review the claim, bill evidence, policy result, and any AI flags in the finance queue.
2. Request missing details, approve, or reject with a recorded reason.
3. On approval, create a settlement log entry with employee, approved amount, destination type, reference, approver, and approval date.
4. Finance records the settlement date and payroll/payment reference when settled.

## Settlement destinations

Offer the configured **salary account** or **Paytm account** as a destination only where the company and payment setup support it. The demo should show the destination as a planned choice and clearly state that no payout or payroll integration is active. Production launch requires validation of authorization, account ownership, settlement reconciliation, and applicable payment rules.

## Minimum settlement record

`claim_id`, `employee_id`, `approved_amount`, `currency`, `destination_type`, masked destination reference, `approved_by`, `approved_at`, `settlement_status`, `settled_at`, and external payroll/payment reference. Keep bill and policy-version references attached to the original claim.

## Release sequence

1. Add expense claim submission and bill capture.
2. Add deterministic policy checks and finance review, with AI limited to extraction and exception suggestions.
3. Add an auditable settlement log with manual status updates.
4. Integrate payroll or Paytm settlement only after finance, security, and payment-rail validation; reconcile every settlement to the approved claim.

## Prototype status

The Settings screen contains a **Reimbursements** planning page only. It does not accept claims, store settlement records, connect to payroll, or move money.
