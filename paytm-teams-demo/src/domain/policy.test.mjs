import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluatePolicy, getAiReviewSignal, getRemainingAllowance, getTransactionExceptions, resolvePolicyAssignment } from './policy.mjs';

const basePolicy = {
  name: 'Field spend',
  status: 'Active',
  transactionLimit: 5000,
  monthlyLimit: 12000,
  approvalThreshold: 3000,
  approver: 'Finance team',
  categories: ['Travel', 'Meals'],
  paymentMethods: ['UPI QR'],
  assignment: { scope: 'team', value: 'Field Team' },
};

test('policy decides allowed, approval-required, and declined payments', () => {
  assert.equal(evaluatePolicy(basePolicy, { amount: 680, category: 'Travel', monthlySpent: 1000 }).outcome, 'allow');
  assert.equal(evaluatePolicy(basePolicy, { amount: 3500, category: 'Travel', monthlySpent: 1000 }).outcome, 'approval-required');
  assert.equal(evaluatePolicy(basePolicy, { amount: 5100, category: 'Travel', monthlySpent: 1000 }).outcome, 'decline');
  assert.equal(evaluatePolicy(basePolicy, { amount: 400, category: 'Office supplies', monthlySpent: 1000 }).outcome, 'decline');
});

test('monthly allocation and payment method are hard policy rules', () => {
  assert.equal(evaluatePolicy(basePolicy, { amount: 1000, category: 'Travel', monthlySpent: 11500 }).outcome, 'decline');
  assert.equal(evaluatePolicy(basePolicy, { amount: 1000, category: 'Travel', method: 'Personal bank', monthlySpent: 0 }).outcome, 'decline');
  assert.match(evaluatePolicy(basePolicy, { amount: 1000, category: 'Travel', monthlySpent: 0, availableFunds: 500 }).reason, /company pool/i);
});

test('a ₹1,200 parts QR payment is allowed and leaves ₹8,800 of a ₹10,000 allowance', () => {
  const servicePolicy = {
    ...basePolicy,
    monthlyLimit: 10000,
    categories: ['Parts'],
    paymentMethods: ['UPI QR'],
    assignment: { scope: 'team', value: 'Service Team' },
  };
  const result = evaluatePolicy(servicePolicy, { amount: 1200, category: 'Parts', method: 'UPI QR', monthlySpent: 0, availableFunds: 250000 });
  assert.equal(result.outcome, 'allow');
  assert.equal(getRemainingAllowance(servicePolicy, 0, 1200), 8800);
});

test('direct employee assignment takes precedence over team assignment', () => {
  const policies = [
    basePolicy,
    { ...basePolicy, name: 'Alex override', assignment: { scope: 'employee', value: 'Alex Morgan' } },
  ];
  assert.equal(resolvePolicyAssignment(policies, { name: 'Alex Morgan', team: 'Field Team' }).name, 'Alex override');
});

test('AI review is advisory and does not change a policy allow result', () => {
  const payment = { amount: 2800, category: 'Travel', monthlySpent: 1000 };
  assert.equal(evaluatePolicy(basePolicy, payment).outcome, 'allow');
  assert.equal(getAiReviewSignal(payment).kind, 'unusual-spend');
  assert.equal(getAiReviewSignal({ amount: 700 }), null);
});

test('finance exceptions surface missing receipts, missing purpose, and pending approval', () => {
  const exceptions = getTransactionExceptions({
    status: 'Pending approval', receiptRequired: true, receipt: false,
    purposeRequired: true, purpose: '',
  }, basePolicy);
  assert.deepEqual(exceptions.map(({ kind }) => kind), ['approval', 'receipt', 'purpose']);
});
