export const POLICY_OUTCOME = {
  ALLOW: 'allow',
  APPROVAL: 'approval-required',
  AUTO_APPROVED: 'auto-approved',
  DECLINE: 'decline',
};

export function resolvePolicyAssignment(policies, person) {
  const precedence = [
    ['employee', person.name],
    ['team', person.team],
    ['role', person.role],
    ['company', 'default'],
  ];

  for (const [scope, value] of precedence) {
    const assignment = policies.find(
      (policy) => policy.status === 'Active' && policy.assignment?.scope === scope && policy.assignment?.value === value,
    );
    if (assignment) return assignment;
  }

  return policies.find((policy) => policy.status === 'Active' && policy.assignment?.scope === 'company') ?? null;
}

export function evaluatePolicy(policy, payment) {
  if (!policy || policy.status !== 'Active') {
    return { outcome: POLICY_OUTCOME.DECLINE, reason: 'No active company policy is assigned.' };
  }

  const amount = Number(payment.amount) || 0;
  const monthlySpent = Number(payment.monthlySpent) || 0;
  const availableFunds = payment.availableFunds == null ? null : Number(payment.availableFunds) || 0;
  const monthlyRemaining = Math.max(0, policy.monthlyLimit - monthlySpent);
  const category = payment.category || 'Travel';
  const method = payment.method || 'UPI QR';

  if (amount <= 0) return { outcome: POLICY_OUTCOME.DECLINE, reason: 'Enter an amount greater than ₹0.' };
  if (!policy.categories.includes(category)) {
    return { outcome: POLICY_OUTCOME.DECLINE, reason: `${category} is not permitted by ${policy.name}.` };
  }
  if (!policy.paymentMethods.includes(method)) {
    return { outcome: POLICY_OUTCOME.DECLINE, reason: `${method} is not an approved payment method.` };
  }
  if (amount > policy.transactionLimit) {
    return { outcome: POLICY_OUTCOME.DECLINE, reason: `This is above the ${money(policy.transactionLimit)} per-payment limit.` };
  }
  if (amount > monthlyRemaining) {
    return { outcome: POLICY_OUTCOME.DECLINE, reason: `Only ${money(monthlyRemaining)} remains in your monthly allocation.` };
  }
  if (availableFunds !== null && amount > availableFunds) {
    return { outcome: POLICY_OUTCOME.DECLINE, reason: `The company pool has only ${money(availableFunds)} available.` };
  }
  if (amount > policy.approvalThreshold) {
    const autoApprovalLimit = Number(policy.autoApprovalLimit) || 0;
    if (payment.autoApprovalEnabled && autoApprovalLimit > policy.approvalThreshold && amount <= autoApprovalLimit) {
      return {
        outcome: POLICY_OUTCOME.AUTO_APPROVED,
        reason: `Auto-approved under ${policy.name} up to ${money(autoApprovalLimit)}.`,
      };
    }
    return {
      outcome: POLICY_OUTCOME.APPROVAL,
      reason: `Payments above ${money(policy.approvalThreshold)} need approval from ${policy.approver}.`,
    };
  }

  return {
    outcome: POLICY_OUTCOME.ALLOW,
    reason: `${category} is permitted and this payment is within your limits.`,
  };
}

export function getRemainingAllowance(policy, monthlySpent, paymentAmount) {
  if (!policy) return 0;
  return Math.max(0, (Number(policy.monthlyLimit) || 0) - (Number(monthlySpent) || 0) - (Number(paymentAmount) || 0));
}

export function getAiReviewSignal(payment) {
  if (Number(payment.amount) < 2500) return null;
  return {
    kind: 'unusual-spend',
    label: 'AI suggests review',
    reason: `${money(payment.amount)} is higher than this team’s usual travel payment. Company policy still decides whether it can proceed.`,
  };
}

export function getTransactionExceptions(transaction, policy) {
  const exceptions = [];
  if (transaction.status === 'Pending approval') {
    exceptions.push({ kind: 'approval', label: 'Approval pending', detail: `Waiting for ${policy?.approver || 'an authorized approver'}.` });
  }
  if (transaction.receiptRequired && !transaction.receipt) {
    const suggestion = transaction.receiptSuggestion;
    exceptions.push({
      kind: 'receipt',
      label: suggestion ? 'Receipt match suggested' : 'Receipt missing',
      detail: suggestion
        ? `${Math.round(suggestion.confidence * 100)}% match · ${suggestion.evidence}. Confirm before linking.`
        : 'Add a receipt to complete this expense record.',
    });
  }
  if (transaction.purposeRequired && !transaction.purpose?.trim()) {
    exceptions.push({ kind: 'purpose', label: 'Purpose missing', detail: 'Add a business purpose for this payment.' });
  }
  if (transaction.aiSignal) {
    exceptions.push({ kind: 'ai', label: transaction.aiSignal.label, detail: transaction.aiSignal.reason });
  }
  if (transaction.status === 'Declined') {
    exceptions.push({ kind: 'policy', label: 'Policy declined', detail: transaction.policyReason });
  }
  return exceptions;
}

function money(value) {
  return `₹${Number(value).toLocaleString('en-IN')}`;
}
