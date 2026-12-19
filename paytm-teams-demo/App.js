import React, { useMemo, useState } from 'react';
import { Platform, SafeAreaView, ScrollView, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { evaluatePolicy, getAiReviewSignal, getRemainingAllowance, getTransactionExceptions, resolvePolicyAssignment } from './src/domain/policy';

const C = { blue: '#103F91', cyan: '#16B9D6', ink: '#18202B', muted: '#78818C', bg: '#F4F6F9', line: '#E7EAF0', green: '#16866A', red: '#C64848', amber: '#B97816', paleBlue: '#EAF2FF', white: '#FFFFFF' };
const EMPLOYEE = { name: 'Riley Chen', team: 'Service Team', role: 'Service technician' };
const DEMO_PAYMENT = { merchant: 'North Market Parts', category: 'Parts', rail: 'UPI QR' };
const initialPolicies = [
  { id: 'field', name: 'Field team spend', description: 'Daily travel and field operations.', status: 'Active', assignment: { scope: 'team', value: 'Field Team' }, transactionLimit: 5000, monthlyLimit: 12000, approvalThreshold: 3000, autoApprovalLimit: 4000, receiptThreshold: 500, purposeRequired: true, approver: 'Finance team', categories: ['Travel', 'Meals', 'Fuel', 'Office supplies'], paymentMethods: ['UPI QR', 'Paytm checkout'], updated: 'Updated today' },
  { id: 'operations', name: 'Operations spend', description: 'Team meals and office purchases.', status: 'Active', assignment: { scope: 'team', value: 'Operations Team' }, transactionLimit: 3000, monthlyLimit: 8000, approvalThreshold: 2000, autoApprovalLimit: 2500, receiptThreshold: 500, purposeRequired: true, approver: 'Operations manager', categories: ['Meals', 'Office supplies'], paymentMethods: ['UPI QR'], updated: 'Updated 12 Dec' },
  { id: 'service', name: 'Service team parts', description: 'Approved parts and supplies for field repairs.', status: 'Active', assignment: { scope: 'team', value: 'Service Team' }, transactionLimit: 5000, monthlyLimit: 10000, approvalThreshold: 3000, autoApprovalLimit: 4000, receiptThreshold: 1000, purposeRequired: true, approver: 'Finance team', categories: ['Parts', 'Tools', 'Office supplies'], paymentMethods: ['UPI QR', 'Paytm checkout'], updated: 'Updated today' },
  { id: 'draft', name: 'Service team travel', description: 'Draft policy for service visits.', status: 'Draft', assignment: { scope: 'team', value: 'Service Team' }, transactionLimit: 5000, monthlyLimit: 15000, approvalThreshold: 3000, autoApprovalLimit: 0, receiptThreshold: 500, purposeRequired: true, approver: 'Finance team', categories: ['Travel', 'Fuel'], paymentMethods: ['UPI QR'], updated: 'Created 10 Dec' },
];
const initialTransactions = [
  { id: 1, merchant: 'City Cab Co.', employee: 'Alex Morgan', team: 'Field Team', amount: 680, time: 'Today · 10:42 AM', purpose: 'Site visit · Downtown', category: 'Travel', status: 'Approved', icon: '🚕', receiptRequired: true, receipt: true, purposeRequired: true, policyId: 'field', policyReason: 'Travel is permitted and within limits.' },
  { id: 2, merchant: 'Corner Cafe', employee: 'Jamie Rivera', team: 'Operations Team', amount: 425, time: 'Today · 9:18 AM', purpose: 'Team meeting', category: 'Meals', status: 'Needs receipt', icon: '☕', receiptRequired: true, receipt: false, purposeRequired: true, policyId: 'operations', policyReason: 'Meals are permitted and within limits.', receiptSuggestion: { confidence: 0.82, evidence: 'Cafe receipt: merchant and ₹425 total match this payment' } },
  { id: 3, merchant: 'Fuel Stop', employee: 'Alex Morgan', team: 'Field Team', amount: 2100, time: 'Yesterday · 6:32 PM', purpose: 'Vehicle fuel', category: 'Fuel', status: 'Approved', icon: '⛽', receiptRequired: true, receipt: true, purposeRequired: true, policyId: 'field', policyReason: 'Fuel is permitted and within limits.' },
  { id: 4, merchant: 'Travel Depot', employee: 'Alex Morgan', team: 'Field Team', amount: 3600, time: 'Yesterday · 2:06 PM', purpose: 'Regional client visits', category: 'Travel', status: 'Pending approval', icon: '🚕', receiptRequired: true, receipt: true, purposeRequired: true, aiSignal: { kind: 'unusual-spend', label: 'AI suggests review', reason: 'This amount is higher than Alex’s usual travel payment.' }, policyId: 'field', policyReason: 'Payments above ₹3,000 need approval from Finance team.' },
];

const money = (value) => `₹${Number(value || 0).toLocaleString('en-IN')}`;

function Header({ eyebrow, title, right }) {
  return <View style={s.header}><View style={{ flex: 1 }}><Text style={s.eyebrow}>{eyebrow}</Text><Text style={s.title}>{title}</Text></View>{right}</View>;
}

function Badge({ children, tone = 'blue' }) {
  const colors = tone === 'green' ? [C.green, '#E5F5EF'] : tone === 'amber' ? [C.amber, '#FFF3DE'] : tone === 'red' ? [C.red, '#FDEBEC'] : [C.blue, C.paleBlue];
  return <Text style={[s.badge, { color: colors[0], backgroundColor: colors[1] }]}>{children}</Text>;
}

function SectionTitle({ children, action }) {
  return <View style={s.sectionHead}><Text style={s.sectionTitle}>{children}</Text>{action}</View>;
}

function TxRow({ tx, policy, action }) {
  const exceptions = getTransactionExceptions(tx, policy);
  return <View style={s.txRow}>
    <View style={s.txIcon}><Text style={{ fontSize: 19 }}>{tx.icon || '🧾'}</Text></View>
    <View style={{ flex: 1, minWidth: 0 }}><Text style={s.txTitle} numberOfLines={1}>{tx.merchant}</Text><Text style={s.txSub}>{tx.employee} · {tx.team}</Text><Text style={s.txSub}>{tx.purpose || 'Purpose not added'}</Text>{tx.approvalStatus === 'Auto-approved' && <Text style={s.autoApprovalMeta}>Auto-approved by assigned policy</Text>}{exceptions.map((item) => <Text key={item.kind} style={s.exceptionLine}>• {item.label}</Text>)}{tx.receiptMatch && <Text style={s.exceptionLine}>• Bill matched · {Math.round(tx.receiptMatch.confidence * 100)}% · ready for finance review</Text>}</View>
    <View style={{ alignItems: 'flex-end', marginLeft: 7 }}><Text style={s.txAmount}>{money(tx.amount)}</Text><Badge tone={tx.status === 'Approved' ? 'green' : tx.status === 'Declined' ? 'red' : tx.status === 'Pending approval' ? 'amber' : 'blue'}>{tx.status}</Badge>{action}</View>
  </View>;
}

function PrimaryButton({ children, onPress, disabled = false }) {
  return <TouchableOpacity disabled={disabled} onPress={onPress} style={[s.primaryButton, disabled && s.disabledButton]}><Text style={s.primaryText}>{children}</Text></TouchableOpacity>;
}

export default function App() {
  const [role, setRole] = useState('admin');
  const [roleMenu, setRoleMenu] = useState(false);
  const [tab, setTab] = useState('Overview');
  const [settingsPage, setSettingsPage] = useState('');
  const [teamAccess, setTeamAccess] = useState({ 'Riley Chen': true, 'Jamie Rivera': true, 'Taylor Reed': true, 'Casey Lane': true, 'Jordan Quinn': true });
  const [autoApprovalByEmployee, setAutoApprovalByEmployee] = useState({});
  const [notificationPrefs, setNotificationPrefs] = useState({ approvals: true, exceptions: true, weekly: false });
  const [policies, setPolicies] = useState(initialPolicies);
  const [editingPolicyId, setEditingPolicyId] = useState('field');
  const [policyForm, setPolicyForm] = useState(null);
  const [transactions, setTransactions] = useState(initialTransactions);
  const [auditEvents, setAuditEvents] = useState([{ id: 'seed', event: 'Demo audit trail ready', detail: 'Policy checks, approvals, and receipt matches are recorded here.' }]);
  const [notice, setNotice] = useState('');
  const [amount, setAmount] = useState('1200');
  const [purposeText, setPurposeText] = useState('Fan belt replacement');
  const [paymentSource, setPaymentSource] = useState(null);
  const [payStack, setPayStack] = useState(['payment-source']);
  const [lastPayment, setLastPayment] = useState(null);
  const payState = payStack[payStack.length - 1];
  const pool = 250000;

  const spent = useMemo(() => transactions.filter((tx) => tx.status !== 'Declined').reduce((sum, tx) => sum + tx.amount, 0), [transactions]);
  const employeeSpent = useMemo(() => transactions.filter((tx) => tx.employee === EMPLOYEE.name && tx.status !== 'Declined').reduce((sum, tx) => sum + tx.amount, 0), [transactions]);
  const availableCompanyFunds = Math.max(0, pool - spent);
  const activePolicy = useMemo(() => resolvePolicyAssignment(policies, EMPLOYEE), [policies]);
  const decision = useMemo(() => evaluatePolicy(activePolicy, { amount, category: DEMO_PAYMENT.category, method: DEMO_PAYMENT.rail, monthlySpent: employeeSpent, availableFunds: availableCompanyFunds, autoApprovalEnabled: Boolean(autoApprovalByEmployee[EMPLOYEE.name]) }), [activePolicy, amount, employeeSpent, availableCompanyFunds, autoApprovalByEmployee]);
  const aiSignal = useMemo(() => getAiReviewSignal({ amount, category: DEMO_PAYMENT.category }), [amount]);
  const exceptions = useMemo(() => transactions.flatMap((tx) => {
    const policy = policies.find((item) => item.id === tx.policyId);
    return getTransactionExceptions(tx, policy).map((item) => ({ ...item, transaction: tx, policy }));
  }), [policies, transactions]);

  function notify(message) {
    setNotice(message);
    setTimeout(() => setNotice(''), 2400);
  }

  function updateTransaction(id, update) {
    setTransactions((current) => current.map((tx) => tx.id === id ? { ...tx, ...update } : tx));
  }

  function recordAudit(event, detail) {
    setAuditEvents((current) => [{ id: Date.now(), event, detail }, ...current]);
  }

  function handleException(tx, kind) {
    if (kind === 'approval' && tx.status === 'Pending approval') {
      updateTransaction(tx.id, { status: 'Approved', approvalStatus: 'Approved', approvalReason: 'Approved by Finance team' });
      recordAudit('Payment approved', `${money(tx.amount)} at ${tx.merchant} · Finance team`);
      notify('Approved by an authorized approver');
      return;
    }
    if (kind === 'receipt' && tx.receiptRequired && !tx.receipt) {
      updateTransaction(tx.id, { receipt: true, status: 'Approved', receiptMatch: tx.receiptSuggestion || { confidence: 0.98, evidence: 'Merchant and amount match' } });
      recordAudit('Receipt match confirmed', `${money(tx.amount)} at ${tx.merchant} · confirmed by Finance`);
      notify('Receipt matched and confirmed');
      return;
    }
    if (kind === 'ai' && tx.aiSignal) {
      updateTransaction(tx.id, { aiSignal: null });
      recordAudit('AI review signal dismissed', `${money(tx.amount)} at ${tx.merchant} · Finance review`);
      notify('AI review signal dismissed by Finance');
      return;
    }
    if (kind === 'purpose' && !tx.purpose?.trim()) {
      updateTransaction(tx.id, { purpose: 'Business purpose confirmed by Finance' });
      recordAudit('Business purpose added', `${money(tx.amount)} at ${tx.merchant} · Finance review`);
      notify('Business purpose added');
    }
  }

  function createPolicy() {
    const draft = { ...initialPolicies[0], id: `policy-${Date.now()}`, name: 'New spending policy', description: 'Add a short description.', status: 'Draft', assignment: { scope: 'team', value: 'Field Team' }, updated: 'Created just now' };
    setPolicies((current) => [draft, ...current]);
    setEditingPolicyId(draft.id);
    setPolicyForm({ ...draft, categories: [...draft.categories], paymentMethods: [...draft.paymentMethods] });
    setSettingsPage('policy-detail');
  }

  function openPolicy(policy) {
    setEditingPolicyId(policy.id);
    setPolicyForm({ ...policy, categories: [...policy.categories], paymentMethods: [...policy.paymentMethods] });
    setSettingsPage('policy-detail');
  }

  function savePolicy() {
    if (!policyForm.name.trim()) return notify('Add a policy name before saving');
    const autoApprovalLimit = Number(policyForm.autoApprovalLimit) || 0;
    if (autoApprovalLimit > 0 && (autoApprovalLimit <= Number(policyForm.approvalThreshold) || autoApprovalLimit > Number(policyForm.transactionLimit))) {
      return notify('Auto-approve cap must be above the approval threshold and within the per-payment limit.');
    }
    setPolicies((current) => current.map((policy) => policy.id === editingPolicyId ? { ...policyForm, updated: 'Updated just now' } : policy));
    recordAudit('Policy saved', `${policyForm.name} · ${policyForm.status} · ${policyForm.assignment.scope}: ${policyForm.assignment.value}`);
    setPolicyForm(null);
    setSettingsPage('policies');
    notify('Policy saved');
  }

  function changePolicyStatus(status) {
    setPolicyForm((current) => ({ ...current, status }));
    setPolicies((current) => current.map((policy) => policy.id === editingPolicyId ? { ...policy, status, updated: 'Updated just now' } : policy));
    recordAudit(`Policy ${status.toLowerCase()}`, policyForm.name);
    notify(`Policy ${status.toLowerCase()}`);
  }

  function toggleItem(field, value) {
    setPolicyForm((current) => ({
      ...current,
      [field]: current[field].includes(value) ? current[field].filter((item) => item !== value) : [...current[field], value],
    }));
  }

  function toggleEmployeeAutoApproval(employeeName, assignedPolicy) {
    const enabling = !autoApprovalByEmployee[employeeName];
    const limit = Number(assignedPolicy?.autoApprovalLimit) || 0;
    const canAutoApprove = assignedPolicy?.status === 'Active'
      && limit > Number(assignedPolicy.approvalThreshold)
      && limit <= Number(assignedPolicy.transactionLimit);
    if (enabling && !canAutoApprove) {
      notify('Set an auto-approval cap above the approval threshold in this policy first.');
      return;
    }
    setAutoApprovalByEmployee((current) => ({ ...current, [employeeName]: enabling }));
    recordAudit(enabling ? 'Auto-approval enabled' : 'Auto-approval disabled', `${employeeName} · ${assignedPolicy?.name || 'No active policy'} · up to ${money(limit)}`);
    notify(enabling ? `Auto-approval enabled for ${employeeName}` : `Auto-approval disabled for ${employeeName}`);
  }

  function makePayment() {
    if (payState === 'payment-source') {
      if (paymentSource !== 'work') return notify('Choose Work Wallet to use company funds.');
      if (decision.outcome === 'decline') return notify(decision.reason);
      setPayStack((current) => [...current, 'receipt-purpose']);
      return;
    }
    const pendingApproval = decision.outcome === 'approval-required';
    const autoApproved = decision.outcome === 'auto-approved';
    const receiptRequired = Number(amount) >= activePolicy.receiptThreshold;
    const approvalStatus = pendingApproval ? 'Pending approval' : autoApproved ? 'Auto-approved' : 'Approved';
    const approvalReason = pendingApproval ? '' : autoApproved ? decision.reason : null;
    const transaction = {
      id: Date.now(), merchant: DEMO_PAYMENT.merchant, employee: EMPLOYEE.name, team: EMPLOYEE.team,
      amount: Number(amount) || 0, time: 'Just now', purpose: purposeText.trim(), category: DEMO_PAYMENT.category,
      status: pendingApproval ? 'Pending approval' : receiptRequired ? 'Needs receipt' : 'Ready for review', icon: '🧰',
      receiptRequired, receipt: false,
      purposeRequired: activePolicy.purposeRequired, policyId: activePolicy.id, policyReason: decision.reason, aiSignal,
      approvalStatus, approvalReason,
    };
    setTransactions((current) => [transaction, ...current]);
    recordAudit(autoApproved ? 'Payment auto-approved' : 'Policy checked', `${money(transaction.amount)} at ${transaction.merchant} · ${activePolicy.name} · ${decision.outcome}`);
    if (pendingApproval) recordAudit('Approval requested', `${money(transaction.amount)} at ${transaction.merchant} · ${activePolicy.approver}`);
    setLastPayment({ ...transaction, outcome: decision.outcome, policyName: activePolicy.name, decisionReason: decision.reason, remainingAllocation: getRemainingAllowance(activePolicy, employeeSpent, pendingApproval ? 0 : transaction.amount), billAttached: false });
    setPayStack((current) => [...current, 'confirmation']);
    notify(pendingApproval ? 'Payment sent for approval' : autoApproved ? 'Payment auto-approved by policy' : 'Payment complete');
  }

  function attachBill() {
    if (!lastPayment || lastPayment.billAttached) return;
    const receiptMatch = { confidence: 0.96, evidence: `Bill total and ${DEMO_PAYMENT.merchant} match the ₹${Number(lastPayment.amount).toLocaleString('en-IN')} UPI payment` };
    updateTransaction(lastPayment.id, { receipt: true, status: lastPayment.status === 'Pending approval' ? lastPayment.status : 'Ready for review', receiptMatch });
    setLastPayment((current) => ({ ...current, billAttached: true, receiptMatch }));
    recordAudit('Bill attached', `${money(lastPayment.amount)} at ${lastPayment.merchant} · ready for finance review`);
    notify('Bill attached · Ready for finance review');
  }

  function resetPayment() {
    setPayStack(['payment-source']);
    setAmount('1200');
    setPurposeText('Fan belt replacement');
    setPaymentSource(null);
    setLastPayment(null);
    setTab('Home');
  }

  function startPayment() {
    setTab('Pay');
    setPayStack(['payment-source']);
    setPaymentSource(null);
    setAmount('1200');
    setPurposeText('Fan belt replacement');
  }

  function switchRole(nextRole) {
    setRole(nextRole);
    setTab(nextRole === 'admin' ? 'Overview' : 'Home');
    setSettingsPage('');
    setRoleMenu(false);
    setPayStack(['payment-source']);
    setPaymentSource(null);
  }

  const adminTitle = tab === 'Overview' ? 'Company overview' : tab === 'People' ? 'Your people' : tab === 'Activity' ? 'Finance review' : settingsPage === 'policy-detail' ? policyForm?.name || 'Policy' : settingsPage === 'policies' ? 'Policies' : settingsPage === 'profile' ? 'Company profile' : settingsPage === 'access' ? 'Team access' : settingsPage === 'notifications' ? 'Notifications' : settingsPage === 'reimbursements' ? 'Reimbursements' : 'Company settings';
  const policyConflict = policyForm && policies.find((policy) => policy.id !== editingPolicyId && policy.status === 'Active' && policyForm.status === 'Active' && policy.assignment.scope === policyForm.assignment.scope && policy.assignment.value === policyForm.assignment.value);

  return <View style={Platform.OS === 'web' ? s.webViewport : s.nativeViewport}>
  <SafeAreaView style={[s.safe, Platform.OS === 'web' && s.webPhone]}>
    <StatusBar barStyle="dark-content" backgroundColor={C.bg} />
    <View style={s.topbar}>
      <View style={s.brand}><Text style={s.brandPay}>pay</Text><Text style={s.brandTm}>tm</Text><Text style={s.brandTeams}> TEAMS</Text></View>
      <TouchableOpacity onPress={() => setRoleMenu((open) => !open)} style={s.roleSwitch}><Text style={s.roleDot}>●</Text><Text style={s.roleText}>{role === 'admin' ? 'Admin view' : 'Employee view'}</Text><Text style={s.chev}>⌄</Text></TouchableOpacity>
    </View>
    {roleMenu && <View style={s.roleMenu}>
      <Text style={s.menuTitle}>Switch workspace</Text>
      {[['admin', 'Company admin', 'Acme Field Co.'], ['employee', 'Work Wallet', EMPLOYEE.name]].map(([value, title, detail]) => <TouchableOpacity key={value} style={s.menuOption} onPress={() => switchRole(value)}><View style={[s.menuDot, { backgroundColor: role === value ? C.blue : '#D9DEE7' }]} /><View style={{ flex: 1 }}><Text style={s.menuOptionTitle}>{title}</Text><Text style={s.menuOptionSub}>{detail}</Text></View><Text style={{ color: C.blue }}>{role === value ? '✓' : ''}</Text></TouchableOpacity>)}
    </View>}

    {role === 'admin' ? <>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Header eyebrow="ACME FIELD CO. · FINANCE" title={adminTitle} right={<View style={s.avatar}><Text style={s.avatarText}>MA</Text></View>} />
        {tab === 'Overview' && <>
          <View style={s.companyLine}><View style={s.companyLogo}><Text style={{ color: C.blue, fontWeight: '900' }}>A</Text></View><View style={{ flex: 1 }}><Text style={s.companyName}>Acme Field Co.</Text><Text style={s.smallMuted}>Business account · Verified</Text></View><Badge tone="green">ACTIVE</Badge></View>
          <View style={s.balanceCard}><View style={s.balanceHead}><Text style={s.balanceEyebrow}>COMPANY SPENDING POOL</Text><Badge tone="green">FUNDED</Badge></View><Text style={s.poolAmount}>{money(pool - spent)}</Text><Text style={s.balanceCaption}>available of {money(pool)} funded this month</Text><View style={s.progressTrack}><View style={[s.progressFill, { width: `${Math.min(100, spent / pool * 100)}%` }]} /></View><View style={s.balanceFoot}><Text style={s.balanceFootText}>{money(spent)} spent</Text><Text style={s.balanceFootText}>Resets 1 Jan</Text></View></View>
          <SectionTitle>Needs attention <Badge tone="amber">{exceptions.length} items</Badge></SectionTitle>
          {exceptions.length ? <View style={s.card}>{exceptions.slice(0, 3).map((item, index) => <View key={`${item.transaction.id}-${item.kind}-${index}`} style={s.exceptionCard}><View style={{ flex: 1 }}><Text style={s.exceptionTitle}>{item.label}</Text><Text style={s.txSub}>{item.transaction.merchant} · {money(item.transaction.amount)}</Text><Text style={s.exceptionDetail}>{item.detail}</Text></View><TouchableOpacity style={s.smallButton} onPress={() => { setTab('Activity'); setSettingsPage(''); }}><Text style={s.smallButtonText}>Review</Text></TouchableOpacity></View>)}</View> : <View style={s.infoBox}><Text style={s.infoTitle}>All caught up</Text><Text style={s.infoText}>No receipts, approvals, or policy signals need review.</Text></View>}
          <SectionTitle>Policy status <TouchableOpacity onPress={() => { setTab('Settings'); setSettingsPage('policies'); }}><Text style={s.link}>Manage →</Text></TouchableOpacity></SectionTitle>
          <View style={s.policySummary}><View style={s.policyIcon}><Text style={{ color: C.green, fontWeight: '900' }}>✓</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>{policies.filter((policy) => policy.status === 'Active').length} active policies</Text><Text style={s.txSub}>Policy rules run before each Work payment.</Text></View><Text style={s.chev}>›</Text></View>
          <SectionTitle>Recent payments <TouchableOpacity onPress={() => setTab('Activity')}><Text style={s.link}>View all →</Text></TouchableOpacity></SectionTitle>
          <View style={s.card}>{transactions.slice(0, 3).map((tx) => <TxRow key={tx.id} tx={tx} policy={policies.find((policy) => policy.id === tx.policyId)} />)}</View>
        </>}

        {tab === 'People' && <>
          <Text style={s.pageIntro}>Access and spending allocations for your team.</Text>
          <TouchableOpacity style={s.secondaryButton} onPress={() => notify('Demo invite link copied')}><Text style={s.secondaryText}>＋  Invite employees</Text></TouchableOpacity>
          <View style={s.memberList}>{[
            ['Riley Chen', 'Service Team', '₹10,000', 'RC'], ['Jamie Rivera', 'Operations Team', '₹8,000', 'JR'], ['Taylor Reed', 'Service Team', '₹15,000', 'TR'], ['Casey Lane', 'Field Team', '₹10,000', 'CL'], ['Jordan Quinn', 'Operations Team', '₹8,000', 'JQ'],
          ].map(([name, team, allocation, initials]) => {
            const assigned = resolvePolicyAssignment(policies, { name, team, role: 'Employee' });
            const autoApprovalLimit = Number(assigned?.autoApprovalLimit) || 0;
            const canAutoApprove = assigned?.status === 'Active' && autoApprovalLimit > Number(assigned.approvalThreshold) && autoApprovalLimit <= Number(assigned.transactionLimit);
            const autoApprovalEnabled = Boolean(autoApprovalByEmployee[name]);
            return <View key={name} style={s.memberCard}>
              <View style={s.personRow}><View style={s.personAvatar}><Text style={s.personInitial}>{initials}</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>{name}</Text><Text style={s.txSub}>{team} · {assigned?.name || 'No active policy'}</Text></View><View style={{ alignItems: 'flex-end' }}><Text style={s.personBudget}>{allocation}</Text><Text style={s.txSub}>allocation</Text></View></View>
              <TouchableOpacity style={s.memberAutoApproval} onPress={() => toggleEmployeeAutoApproval(name, assigned)}>
                <View style={{ flex: 1 }}><Text style={s.settingLabel}>Auto-approve within policy</Text><Text style={s.settingValue}>{canAutoApprove ? `Above ${money(assigned.approvalThreshold)} · up to ${money(autoApprovalLimit)}` : 'Set a policy cap to enable'}</Text></View>
                <Badge tone={autoApprovalEnabled ? 'green' : canAutoApprove ? 'blue' : 'amber'}>{autoApprovalEnabled ? 'ON' : canAutoApprove ? 'OFF' : 'SET CAP'}</Badge>
              </TouchableOpacity>
            </View>;
          })}</View>
          <View style={s.infoBox}><Text style={s.infoTitle}>Company funded</Text><Text style={s.infoText}>Allocations set spending limits from the company pool. Employees never need to use personal funds.</Text></View>
        </>}

        {tab === 'Activity' && <>
          <Text style={s.pageIntro}>Review approval requests, receipts, and AI suggestions. Human reviewers make the final decision.</Text>
          <SectionTitle>Review queue <Badge tone={exceptions.length ? 'amber' : 'green'}>{exceptions.length}</Badge></SectionTitle>
          {exceptions.length ? exceptions.map((item, index) => <View key={`${item.transaction.id}-${item.kind}-${index}`} style={s.reviewCard}>
            <View style={s.reviewHead}><View style={{ flex: 1 }}><Text style={s.exceptionTitle}>{item.label}</Text><Text style={s.txSub}>{item.transaction.employee} · {item.transaction.team}</Text></View><Text style={s.txAmount}>{money(item.transaction.amount)}</Text></View>
            <Text style={s.exceptionDetail}>{item.detail}</Text>
            <View style={s.reviewEvidence}><Text style={s.evidenceLabel}>PAYMENT</Text><Text style={s.evidenceText}>{item.transaction.merchant} · {item.transaction.purpose || 'Purpose missing'}</Text><Text style={s.evidenceLabel}>POLICY</Text><Text style={s.evidenceText}>{item.policy?.name || 'No active policy'} · {item.transaction.policyReason}</Text>{item.transaction.receiptSuggestion && <Text style={s.evidenceText}>Receipt suggestion · {Math.round(item.transaction.receiptSuggestion.confidence * 100)}% match · {item.transaction.receiptSuggestion.evidence}</Text>}{item.transaction.receiptMatch && <Text style={s.evidenceText}>Confirmed receipt · {Math.round(item.transaction.receiptMatch.confidence * 100)}% match · {item.transaction.receiptMatch.evidence}</Text>}</View>
            {item.kind !== 'policy' && <View style={s.reviewActions}><TouchableOpacity style={s.smallButton} onPress={() => handleException(item.transaction, item.kind)}><Text style={s.smallButtonText}>{item.kind === 'approval' ? 'Approve' : item.kind === 'receipt' ? 'Confirm match' : item.kind === 'purpose' ? 'Add purpose' : 'Dismiss signal'}</Text></TouchableOpacity>{item.kind === 'approval' && <TouchableOpacity style={s.rejectButton} onPress={() => { updateTransaction(item.transaction.id, { status: 'Declined', policyReason: 'Rejected by authorized approver' }); recordAudit('Payment rejected', `${money(item.transaction.amount)} at ${item.transaction.merchant} · Authorized approver`); notify('Payment declined by an authorized approver'); }}><Text style={s.rejectText}>Reject</Text></TouchableOpacity>}</View>}
          </View>) : <View style={s.infoBox}><Text style={s.infoTitle}>No open exceptions</Text><Text style={s.infoText}>New receipts and payment signals will appear here.</Text></View>}
          <SectionTitle>All payments</SectionTitle>
          <View style={s.card}>{transactions.map((tx) => <TxRow key={tx.id} tx={tx} policy={policies.find((policy) => policy.id === tx.policyId)} />)}</View>
          <TouchableOpacity style={s.secondaryButton} onPress={() => notify('Demo transaction export prepared')}><Text style={s.secondaryText}>↓  Export records</Text></TouchableOpacity>
          <SectionTitle>Audit history</SectionTitle>
          <View style={s.auditCard}>{auditEvents.slice(0, 8).map((item) => <View key={item.id} style={s.auditRow}><Text style={s.auditEvent}>{item.event}</Text><Text style={s.txSub}>{item.detail}</Text><Text style={s.auditTime}>Just now · Demo</Text></View>)}</View>
        </>}

        {tab === 'Settings' && <>
          {settingsPage === 'policy-detail' && policyForm ? <>
            <TouchableOpacity style={s.backLink} onPress={() => { setPolicyForm(null); setSettingsPage('policies'); }}><Text style={s.link}>‹  All policies</Text><Badge tone={policyForm.status === 'Active' ? 'green' : 'amber'}>{policyForm.status.toUpperCase()}</Badge></TouchableOpacity>
            <Text style={s.pageIntro}>Company rules decide payment outcomes. Auto-approval is optional per employee; hard limits always need a human review or decline.</Text>
            <Text style={s.fieldLabel}>Policy name</Text><TextInput style={s.input} value={policyForm.name} onChangeText={(value) => setPolicyForm((current) => ({ ...current, name: value }))} placeholder="e.g. Field team spend" />
            <Text style={s.fieldLabel}>Description</Text><TextInput style={s.input} value={policyForm.description} onChangeText={(value) => setPolicyForm((current) => ({ ...current, description: value }))} placeholder="What does this policy cover?" />
            <SectionTitle>Spending rules</SectionTitle>
            {[
              ['transactionLimit', 'Per-payment limit'], ['monthlyLimit', 'Monthly allocation'], ['approvalThreshold', 'Approval above'], ['autoApprovalLimit', 'Auto-approve up to'], ['receiptThreshold', 'Receipt required from'],
            ].map(([key, label]) => <View key={key} style={s.formRow}><Text style={s.settingLabel}>{label}</Text><View style={s.amountField}><Text style={s.currency}>₹</Text><TextInput style={s.amountFieldInput} value={String(policyForm[key])} onChangeText={(value) => setPolicyForm((current) => ({ ...current, [key]: Number(value.replace(/[^0-9]/g, '')) || 0 }))} keyboardType="number-pad" /></View></View>)}
            <Text style={s.policyFooter}>Use ₹0 to require approval above the threshold. An auto-approve cap must sit above that threshold and at or below the per-payment limit.</Text>
            <Text style={s.fieldLabel}>Allowed categories</Text><View style={s.chipWrap}>{['Travel', 'Meals', 'Fuel', 'Office supplies'].map((value) => <TouchableOpacity key={value} onPress={() => toggleItem('categories', value)} style={[s.chip, policyForm.categories.includes(value) && s.chipActive]}><Text style={[s.chipText, policyForm.categories.includes(value) && s.chipTextActive]}>{policyForm.categories.includes(value) ? '✓ ' : ''}{value}</Text></TouchableOpacity>)}</View>
            <Text style={s.fieldLabel}>Payment methods</Text><View style={s.chipWrap}>{['UPI QR', 'Paytm checkout'].map((value) => <TouchableOpacity key={value} onPress={() => toggleItem('paymentMethods', value)} style={[s.chip, policyForm.paymentMethods.includes(value) && s.chipActive]}><Text style={[s.chipText, policyForm.paymentMethods.includes(value) && s.chipTextActive]}>{policyForm.paymentMethods.includes(value) ? '✓ ' : ''}{value}</Text></TouchableOpacity>)}</View>
            <Text style={s.fieldLabel}>Who approves?</Text><TextInput style={s.input} value={policyForm.approver} onChangeText={(value) => setPolicyForm((current) => ({ ...current, approver: value }))} placeholder="Authorized approver group" />
            <SectionTitle>Assignment</SectionTitle>
            <View style={s.chipWrap}>{[['company', 'Company default'], ['role', 'Role'], ['team', 'Team'], ['employee', 'Employee']].map(([scope, title]) => <TouchableOpacity key={scope} onPress={() => setPolicyForm((current) => ({ ...current, assignment: { scope, value: scope === 'company' ? 'default' : scope === 'role' ? 'Field associate' : scope === 'team' ? 'Field Team' : 'Alex Morgan' } }))} style={[s.chip, policyForm.assignment.scope === scope && s.chipActive]}><Text style={[s.chipText, policyForm.assignment.scope === scope && s.chipTextActive]}>{title}</Text></TouchableOpacity>)}</View>
            {policyForm.assignment.scope !== 'company' && <Text style={s.assignmentValue}>Assigned to {policyForm.assignment.value}</Text>}
            {policyConflict && <View style={s.conflictBox}><Text style={s.conflictTitle}>Assignment conflict</Text><Text style={s.infoText}>{policyConflict.name} already has the same active assignment. Resolve it before saving.</Text></View>}
            <Text style={s.fieldLabel}>Business purpose</Text><TouchableOpacity style={s.settingRow} onPress={() => setPolicyForm((current) => ({ ...current, purposeRequired: !current.purposeRequired }))}><Text style={s.settingLabel}>Require a business purpose</Text><Text style={s.link}>{policyForm.purposeRequired ? 'On ✓' : 'Off'}</Text></TouchableOpacity>
            <Text style={s.auditText}>Last changed by Morgan Admin · {policyForm.updated}</Text>
            <PrimaryButton disabled={Boolean(policyConflict)} onPress={savePolicy}>Save policy</PrimaryButton>
            <TouchableOpacity style={s.secondaryButton} onPress={() => changePolicyStatus(policyForm.status === 'Active' ? 'Paused' : 'Active')}><Text style={s.secondaryText}>{policyForm.status === 'Active' ? 'Pause policy' : 'Activate policy'}</Text></TouchableOpacity>
            {policyForm.status !== 'Archived' && <TouchableOpacity style={s.archiveButton} onPress={() => changePolicyStatus('Archived')}><Text style={s.archiveText}>Archive policy</Text></TouchableOpacity>}
          </> : settingsPage === 'policies' ? <>
            <Text style={s.pageIntro}>Active policies run before payment. Draft and paused policies do not affect Work Wallet decisions.</Text>
            <PrimaryButton onPress={createPolicy}>＋  Create policy</PrimaryButton>
            <View style={s.policyList}>{policies.map((policy) => <TouchableOpacity key={policy.id} style={s.policyCard} onPress={() => openPolicy(policy)}><View style={s.policyCardHead}><View style={{ flex: 1 }}><Text style={s.txTitle}>{policy.name}</Text><Text style={s.txSub}>{policy.assignment.scope === 'company' ? 'Company default' : `${policy.assignment.scope}: ${policy.assignment.value}`}</Text></View><Badge tone={policy.status === 'Active' ? 'green' : 'amber'}>{policy.status.toUpperCase()}</Badge></View><Text style={s.policyDescription}>{policy.description}</Text><Text style={s.policyMeta}>{money(policy.transactionLimit)} per payment · {money(policy.monthlyLimit)} monthly · {policy.categories.length} categories</Text><Text style={s.txSub}>{Number(policy.autoApprovalLimit) > Number(policy.approvalThreshold) ? `Optional auto-approval up to ${money(policy.autoApprovalLimit)}` : `Manual approval above ${money(policy.approvalThreshold)}`}</Text><View style={s.policyCardFoot}><Text style={s.txSub}>{policy.updated}</Text><Text style={s.link}>Edit  ›</Text></View></TouchableOpacity>)}</View>
          </> : settingsPage === 'profile' ? <>
            <TouchableOpacity style={s.backLink} onPress={() => setSettingsPage('')}><Text style={s.link}>‹  Settings</Text><Badge tone="green">VERIFIED</Badge></TouchableOpacity>
            <Text style={s.pageIntro}>Business details used for company spending and finance records.</Text>
            <View style={s.policyDetails}><Text style={s.eyebrow}>BUSINESS DETAILS</Text><View style={s.detailLine}><Text style={s.detailLabel}>Company name</Text><Text style={s.detailValue}>Acme Field Co.</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>Account type</Text><Text style={s.detailValue}>Registered business</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>Verification</Text><Text style={s.detailValue}>Complete</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>Office</Text><Text style={s.detailValue}>Central District · Demo</Text></View></View>
            <View style={s.infoBox}><Text style={s.infoTitle}>Business verified</Text><Text style={s.infoText}>Company funding and policy controls are enabled for this demo account.</Text></View>
            <PrimaryButton onPress={() => notify('Profile update request recorded · Demo')}>Request a profile update</PrimaryButton>
          </> : settingsPage === 'access' ? <>
            <TouchableOpacity style={s.backLink} onPress={() => setSettingsPage('')}><Text style={s.link}>‹  Settings</Text><Text style={s.stepText}>5 MEMBERS</Text></TouchableOpacity>
            <Text style={s.pageIntro}>Choose who can spend company funds and what they can manage.</Text>
            <PrimaryButton onPress={() => notify('Demo invite link copied')}>＋  Invite employee</PrimaryButton>
            <View style={s.card}>{[
              ['Riley Chen', 'Service technician', 'Service Team'], ['Jamie Rivera', 'Operations associate', 'Operations Team'], ['Taylor Reed', 'Service associate', 'Service Team'], ['Casey Lane', 'Field associate', 'Field Team'], ['Jordan Quinn', 'Finance manager', 'Operations Team'],
            ].map(([name, roleName, team]) => <View key={name} style={s.personRow}><View style={s.personAvatar}><Text style={s.personInitial}>{name.split(' ').map((part) => part[0]).join('')}</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>{name}</Text><Text style={s.txSub}>{roleName} · {team}</Text></View><TouchableOpacity onPress={() => setTeamAccess((current) => ({ ...current, [name]: !current[name] }))}><Text style={[s.smallButtonText, { color: teamAccess[name] ? C.green : C.red }]}>{teamAccess[name] ? 'Active' : 'Removed'}</Text></TouchableOpacity></View>)}</View>
            <Text style={s.policyFooter}>Removing access immediately blocks new Work payments.</Text>
          </> : settingsPage === 'reimbursements' ? <>
            <TouchableOpacity style={s.backLink} onPress={() => setSettingsPage('')}><Text style={s.link}>‹  Settings</Text><Badge tone="blue">PLANNED</Badge></TouchableOpacity>
            <Text style={s.pageIntro}>A future settlement record for approved out-of-pocket business expenses.</Text>
            <View style={s.infoBox}><Text style={s.infoTitle}>Keep it separate from Work Wallet</Text><Text style={s.infoText}>Company-funded Work payments already appear in the books. Reimbursement is only for an employee-paid expense, so it cannot be claimed twice.</Text></View>
            <SectionTitle>Planned flow</SectionTitle>
            <View style={s.policyDetails}><View style={s.detailLine}><Text style={s.detailLabel}>1 · Employee</Text><Text style={s.detailValue}>Submits bill and purpose</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>2 · Policy</Text><Text style={s.detailValue}>Checks eligibility and limits</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>3 · Finance</Text><Text style={s.detailValue}>Reviews and approves</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>4 · Settlement log</Text><Text style={s.detailValue}>Amount, destination, reference, date</Text></View></View>
            <SectionTitle>Settlement destination</SectionTitle>
            <View style={s.policyDetails}><Text style={s.settingLabel}>Employee salary account or Paytm account</Text><Text style={s.settingValue}>Finance chooses the approved route. Payroll or payment integrations are not active in this demo.</Text></View>
            <Text style={s.policyFooter}>An approved claim is logged for settlement; it is not automatically paid. Company policy and an authorized finance reviewer control the decision.</Text>
          </> : settingsPage === 'notifications' ? <>
            <TouchableOpacity style={s.backLink} onPress={() => setSettingsPage('')}><Text style={s.link}>‹  Settings</Text></TouchableOpacity>
            <Text style={s.pageIntro}>Choose the finance alerts this account receives.</Text>
            <View style={s.policyDetails}>{[
              ['approvals', 'Approval requests', 'When a payment needs an authorized approver.'], ['exceptions', 'Receipt and policy exceptions', 'When a receipt is missing or a payment needs review.'], ['weekly', 'Weekly spending summary', 'A weekly view of company spending and remaining pool.'],
            ].map(([key, title, detail]) => <TouchableOpacity key={key} style={s.settingRow} onPress={() => setNotificationPrefs((current) => ({ ...current, [key]: !current[key] }))}><View style={{ flex: 1 }}><Text style={s.settingLabel}>{title}</Text><Text style={s.settingValue}>{detail}</Text></View><Badge tone={notificationPrefs[key] ? 'green' : 'blue'}>{notificationPrefs[key] ? 'ON' : 'OFF'}</Badge></TouchableOpacity>)}</View>
            <Text style={s.policyFooter}>These settings only affect finance notifications in this demo.</Text>
          </> : <>
            <Text style={s.pageIntro}>Manage company spending and access.</Text>
            <TouchableOpacity style={s.settingRow} onPress={() => setSettingsPage('policies')}><View style={s.settingIcon}><Text style={{ color: C.blue, fontWeight: '900' }}>✓</Text></View><View style={{ flex: 1 }}><Text style={s.settingLabel}>Policy</Text><Text style={s.settingValue}>Rules, approvals, and assignments</Text></View><Text style={s.chev}>›</Text></TouchableOpacity>
            <TouchableOpacity style={s.settingRow} onPress={() => setSettingsPage('profile')}><View style={s.settingIcon}><Text style={{ color: C.blue }}>▣</Text></View><View style={{ flex: 1 }}><Text style={s.settingLabel}>Company profile</Text><Text style={s.settingValue}>Business details and verification</Text></View><Text style={s.chev}>›</Text></TouchableOpacity>
            <TouchableOpacity style={s.settingRow} onPress={() => setSettingsPage('access')}><View style={s.settingIcon}><Text style={{ color: C.blue }}>♙</Text></View><View style={{ flex: 1 }}><Text style={s.settingLabel}>Team access</Text><Text style={s.settingValue}>Roles and permissions</Text></View><Text style={s.chev}>›</Text></TouchableOpacity>
            <TouchableOpacity style={s.settingRow} onPress={() => setSettingsPage('notifications')}><View style={s.settingIcon}><Text style={{ color: C.blue }}>◌</Text></View><View style={{ flex: 1 }}><Text style={s.settingLabel}>Notifications</Text><Text style={s.settingValue}>Alerts for approvals and exceptions</Text></View><Text style={s.chev}>›</Text></TouchableOpacity>
            <TouchableOpacity style={s.settingRow} onPress={() => setSettingsPage('reimbursements')}><View style={s.settingIcon}><Text style={{ color: C.blue }}>₹</Text></View><View style={{ flex: 1 }}><Text style={s.settingLabel}>Reimbursements</Text><Text style={s.settingValue}>Planned settlement log · salary or Paytm account</Text></View><Text style={s.chev}>›</Text></TouchableOpacity>
          </>}
        </>}
      </ScrollView>
      <View style={s.tabbar}>{[['Overview', '⌂'], ['People', '♙'], ['Activity', '▤'], ['Settings', '⚙']].map(([name, icon]) => <TouchableOpacity key={name} onPress={() => { setTab(name); setSettingsPage(''); setPolicyForm(null); }} style={s.tabItem}><Text style={[s.tabIcon, { color: tab === name ? C.blue : '#9BA3AD' }]}>{icon}</Text><Text style={[s.tabLabel, { color: tab === name ? C.blue : '#9BA3AD' }]}>{name}</Text></TouchableOpacity>)}</View>
    </> : <>
      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        <Header eyebrow="ACME FIELD CO. · WORK" title={tab === 'Home' ? 'Good morning, Riley' : tab === 'Pay' ? 'Pay with Work' : tab === 'Wallet' ? 'Work Wallet' : 'Your activity'} right={<View style={s.avatar}><Text style={s.avatarText}>RC</Text></View>} />
        {tab === 'Home' && <>
          <View style={s.modeToggle}><View style={s.modePill}><Text style={s.modeOn}>Work</Text></View><Text style={s.modePersonal} onPress={() => notify('Personal account selected · Demo')}>Personal</Text><Text style={s.modeHint}>Company funded</Text></View>
          <TouchableOpacity style={s.workWalletCard} onPress={() => { setTab('Wallet'); setPayStack(['payment-source']); }}>
            <View style={s.workWalletTop}><View style={s.walletIcon}><Text style={{ fontSize: 21 }}>▣</Text></View><Badge tone="green">COMPANY FUNDED</Badge></View>
            <Text style={s.workWalletTitle}>Work Wallet</Text><Text style={s.workWalletAmount}>{money(activePolicy ? activePolicy.monthlyLimit - employeeSpent : 0)} <Text style={s.workWalletSuffix}>available</Text></Text>
            <Text style={s.workWalletNote}>Acme Field Co. · {activePolicy?.name || 'No active policy'}</Text>
            <View style={s.workWalletRule}><Text style={s.workWalletRuleText}>View limits and payment rules</Text><Text style={s.chev}>›</Text></View>
          </TouchableOpacity>
          <TouchableOpacity style={s.scanButton} onPress={startPayment}><Text style={s.scanIcon}>▦</Text><View style={{ flex: 1 }}><Text style={s.scanTitle}>Scan merchant QR</Text><Text style={s.scanSub}>Pay for work with company funds</Text></View><Text style={s.chevLight}>›</Text></TouchableOpacity>
          <View style={s.policySummary}><View style={s.policyIcon}><Text style={{ color: C.green, fontWeight: '900' }}>✓</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>Your spending policy</Text><Text style={s.txSub}>{activePolicy?.name || 'No active policy'} · {money(activePolicy?.transactionLimit)} per payment</Text></View><Text style={s.chev}>›</Text></View>
          <SectionTitle>Recent Work payments <TouchableOpacity onPress={() => setTab('Activity')}><Text style={s.link}>See all →</Text></TouchableOpacity></SectionTitle>
          <View style={s.card}>{transactions.filter((tx) => tx.employee === EMPLOYEE.name).slice(0, 3).map((tx) => <TxRow key={tx.id} tx={tx} policy={activePolicy} />)}</View>
        </>}

        {tab === 'Wallet' && <>
          <Text style={s.pageIntro}>Company funds allocated for approved business expenses.</Text>
          <View style={s.employeeBalance}><Text style={s.balanceEyebrow}>AVAILABLE THIS MONTH</Text><Text style={s.employeeAmount}>{money(activePolicy ? activePolicy.monthlyLimit - employeeSpent : 0)}</Text><Text style={s.smallMuted}>{money(employeeSpent)} spent · resets 1 Jan</Text><View style={s.progressTrack}><View style={[s.progressFill, { width: `${activePolicy ? Math.min(100, employeeSpent / activePolicy.monthlyLimit * 100) : 0}%` }]} /></View><Text style={s.walletFoot}>Allocation from Acme Field Co. · not personal funds</Text></View>
          <SectionTitle>Effective policy <Badge tone={activePolicy ? 'green' : 'red'}>{activePolicy?.status || 'UNASSIGNED'}</Badge></SectionTitle>
          {activePolicy ? <View style={s.policyDetails}><Text style={s.txTitle}>{activePolicy.name}</Text><Text style={s.txSub}>{activePolicy.description}</Text><View style={s.detailLine}><Text style={s.detailLabel}>Per payment</Text><Text style={s.detailValue}>{money(activePolicy.transactionLimit)}</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>Approval above</Text><Text style={s.detailValue}>{money(activePolicy.approvalThreshold)}</Text></View><View style={s.detailLine}><Text style={s.detailLabel}>Receipt from</Text><Text style={s.detailValue}>{money(activePolicy.receiptThreshold)}</Text></View><Text style={s.fieldLabel}>Allowed categories</Text><View style={s.chipWrap}>{activePolicy.categories.map((category) => <Badge key={category}>{category}</Badge>)}</View><Text style={s.policyFooter}>Need a change? Contact your company admin.</Text></View> : <View style={s.infoBox}><Text style={s.infoTitle}>No active policy assigned</Text><Text style={s.infoText}>Contact your company admin before making a Work payment.</Text></View>}
          <PrimaryButton onPress={startPayment}>Pay with Work</PrimaryButton>
        </>}

        {tab === 'Pay' && <>
          {payState !== 'confirmation' && <TouchableOpacity style={s.backLink} onPress={() => payState === 'receipt-purpose' ? setPayStack(['payment-source']) : setTab('Home')}><Text style={s.link}>‹  {payState === 'receipt-purpose' ? 'Back' : 'Cancel'}</Text><Text style={s.stepText}>{payState === 'receipt-purpose' ? 'STEP 2 OF 2' : 'WORK PAYMENT'}</Text></TouchableOpacity>}
          {payState !== 'confirmation' ? <>
            <View style={s.paymentCard}><View style={s.merchantAvatar}><Text style={{ fontSize: 25 }}>🧰</Text></View><Text style={s.paymentMerchant}>{DEMO_PAYMENT.merchant}</Text><Text style={s.paymentMeta}>QR scanned · Supported {DEMO_PAYMENT.rail}</Text><TextInput style={s.amountInput} value={amount} onChangeText={(value) => setAmount(value.replace(/[^0-9]/g, ''))} keyboardType="number-pad" maxLength={6} accessibilityLabel="Payment amount" selectTextOnFocus /><Text style={s.paymentMeta}>{DEMO_PAYMENT.category} · Service repair</Text></View>
            <View style={[s.decisionCard, decision.outcome === 'allow' || decision.outcome === 'auto-approved' ? s.decisionAllowed : decision.outcome === 'approval-required' ? s.decisionApproval : s.decisionDeclined]}><Text style={s.decisionTitle}>{decision.outcome === 'auto-approved' ? 'Auto-approved by company policy' : decision.outcome === 'allow' ? 'Allowed by company policy' : decision.outcome === 'approval-required' ? 'Approval required' : 'Payment declined'}</Text><Text style={s.decisionReason}>{decision.reason}</Text><Text style={s.decisionPolicy}>Rule: {activePolicy?.name || 'No active policy'}</Text></View>
            {aiSignal && decision.outcome !== 'decline' && <View style={s.aiNote}><Text style={s.aiTitle}>AI suggests a finance review</Text><Text style={s.aiText}>{aiSignal.reason}</Text><Text style={s.aiFoot}>This does not change your policy result.</Text></View>}
            <TouchableOpacity onPress={() => setPaymentSource('work')} style={[s.sourceCard, paymentSource !== 'work' && s.sourceCardUnselected]}><View style={s.walletIcon}><Text style={{ fontSize: 19 }}>▣</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>Work Wallet</Text><Text style={s.txSub}>{money(activePolicy ? activePolicy.monthlyLimit - employeeSpent : 0)} allowance · {money(pool - spent)} company funds available</Text></View><Badge tone={paymentSource === 'work' ? 'green' : 'blue'}>{paymentSource === 'work' ? 'SELECTED' : 'SELECT'}</Badge></TouchableOpacity>
            <Text style={s.fieldLabel}>Business purpose</Text><TextInput style={s.input} value={purposeText} onChangeText={setPurposeText} placeholder="e.g. Repair parts for a service visit" returnKeyType="done" />
            {payState === 'payment-source' ? <>
              <PrimaryButton disabled={decision.outcome === 'decline' || paymentSource !== 'work' || !purposeText.trim()} onPress={makePayment}>{decision.outcome === 'approval-required' ? 'Continue to request approval' : 'Continue to review'}</PrimaryButton>
              <Text style={s.centerHint}>{decision.outcome === 'decline' ? 'Change the amount or contact your company admin.' : paymentSource === 'work' ? 'Company rules and available funds are checked before payment.' : 'Select Work Wallet to pay this expense with company funds.'}</Text>
            </> : <>
              <Text style={s.fieldLabel}>Bill</Text>
              <View style={s.receiptButton}><View style={s.receiptIcon}><Text style={{ color: C.blue, fontWeight: '900' }}>▤</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>Add the bill after payment</Text><Text style={s.txSub}>Required for expenses from {money(activePolicy?.receiptThreshold)}. It will be matched to this payment.</Text></View></View>
            </>}
          </> : <View style={s.successCard}>
            <View style={[s.successIcon, lastPayment?.outcome === 'approval-required' && s.pendingIcon]}><Text style={s.successIconText}>{lastPayment?.outcome === 'approval-required' ? '…' : '✓'}</Text></View>
            <Text style={s.successTitle}>{lastPayment?.outcome === 'approval-required' ? 'Approval requested' : 'Payment complete'}</Text>
            <Text style={s.paymentMeta}>{money(lastPayment?.amount)} · {lastPayment?.merchant}</Text>
            <Text style={s.successPurpose}>{lastPayment?.outcome === 'approval-required' ? `Waiting for ${activePolicy?.approver || 'an authorized approver'}.` : lastPayment?.outcome === 'auto-approved' ? 'Auto-approved under your assigned policy · paid from Work Wallet' : 'Paid from company-funded Work Wallet'}</Text>
            <View style={s.remainingCard}><Text style={s.balanceEyebrow}>WORK ALLOWANCE REMAINING</Text><Text style={s.employeeAmount}>{money(lastPayment?.remainingAllocation)}</Text><Text style={s.remainingCaption}>of {money(activePolicy?.monthlyLimit)} · company funds</Text></View>
            <View style={s.successDetails}><Text style={s.detailLabel}>Policy</Text><Text style={s.detailValue}>{lastPayment?.policyName}</Text><Text style={s.detailLabel}>Decision</Text><Text style={s.detailValue}>{lastPayment?.decisionReason}</Text><Text style={s.detailLabel}>Company books</Text><Text style={s.detailValue}>Expense recorded · {lastPayment?.billAttached ? 'bill attached' : 'bill to add'}</Text>{lastPayment?.aiSignal && <><Text style={s.detailLabel}>AI review</Text><Text style={s.detailValue}>Finance review suggested · payment was not blocked.</Text></>}</View>
            {lastPayment?.billAttached ? <View style={s.infoBox}><Text style={s.infoTitle}>Bill attached</Text><Text style={s.infoText}>AI matched the bill to this payment. Expense is ready for finance review.</Text></View> : <View style={s.receiptButton}><View style={s.receiptIcon}><Text style={{ color: C.blue, fontWeight: '900' }}>▤</Text></View><View style={{ flex: 1 }}><Text style={s.txTitle}>Bill still needed</Text><Text style={s.txSub}>Attach the shop bill to this expense for review.</Text></View></View>}
            <PrimaryButton onPress={lastPayment?.billAttached ? resetPayment : attachBill}>{lastPayment?.billAttached ? 'Done' : 'Add bill'}</PrimaryButton>
          </View>}
        </>}

        {tab === 'Activity' && <>
          <Text style={s.pageIntro}>Your Work payments and their policy status.</Text>
          <View style={s.card}>{transactions.filter((tx) => tx.employee === EMPLOYEE.name).map((tx) => <TxRow key={tx.id} tx={tx} policy={policies.find((policy) => policy.id === tx.policyId)} />)}</View>
        </>}
      </ScrollView>
      {tab === 'Pay' && payState === 'receipt-purpose' && <View style={s.payFooter}><PrimaryButton onPress={makePayment}>{decision.outcome === 'approval-required' ? 'Request approval' : `Pay ${money(amount)} from Work`}</PrimaryButton></View>}
      {tab !== 'Pay' && <View style={s.tabbar}>{[['Home', '⌂'], ['Pay', '▦'], ['Wallet', '▣'], ['Activity', '▤']].map(([name, icon]) => <TouchableOpacity key={name} onPress={() => { if (name === 'Pay') startPayment(); else setTab(name); }} style={s.tabItem}><Text style={[s.tabIcon, { color: tab === name ? C.blue : '#9BA3AD' }]}>{icon}</Text><Text style={[s.tabLabel, { color: tab === name ? C.blue : '#9BA3AD' }]}>{name}</Text></TouchableOpacity>)}</View>}
    </>}
    {notice !== '' && <View style={s.toast}><Text style={s.toastText}>{notice}</Text></View>}
  </SafeAreaView>
  </View>;
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg }, webViewport: { flex: 1, width: '100%', minHeight: '100vh', alignItems: 'center', backgroundColor: '#E9EDF3' }, nativeViewport: { flex: 1 }, webPhone: { width: '100%', maxWidth: 430, minHeight: '100vh', backgroundColor: C.bg, overflow: 'hidden', boxShadow: '0 12px 48px rgba(16, 36, 68, 0.14)' }, content: { paddingHorizontal: 18, paddingBottom: 94 }, topbar: { height: 52, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, brand: { flexDirection: 'row', alignItems: 'baseline' }, brandPay: { fontSize: 24, fontWeight: '900', color: C.blue, letterSpacing: -1.8 }, brandTm: { fontSize: 24, fontWeight: '900', color: C.cyan, letterSpacing: -1.8 }, brandTeams: { fontSize: 9, letterSpacing: 1.3, fontWeight: '800', color: C.muted, marginLeft: 5 }, roleSwitch: { height: 34, borderRadius: 18, backgroundColor: '#fff', paddingHorizontal: 11, flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderColor: C.line }, roleDot: { color: C.green, fontSize: 8 }, roleText: { fontSize: 11, fontWeight: '700', color: C.ink }, chev: { color: C.muted, fontSize: 19 }, chevLight: { color: '#fff', fontSize: 20 }, header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 13, paddingBottom: 18 }, eyebrow: { fontSize: 9, letterSpacing: 1, fontWeight: '800', color: C.muted, marginBottom: 5 }, title: { fontSize: 23, fontWeight: '800', color: C.ink, letterSpacing: -0.5 }, avatar: { width: 37, height: 37, borderRadius: 19, backgroundColor: '#DDE9FC', alignItems: 'center', justifyContent: 'center', marginLeft: 10 }, avatarText: { color: C.blue, fontWeight: '800', fontSize: 11 }, companyLine: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 16 }, companyLogo: { width: 37, height: 37, borderRadius: 12, backgroundColor: '#E6EEFB', alignItems: 'center', justifyContent: 'center' }, companyName: { fontSize: 13, fontWeight: '800', color: C.ink }, smallMuted: { fontSize: 10, color: C.muted, marginTop: 3 }, employeeBalance: { backgroundColor: C.blue, borderRadius: 18, padding: 16, marginBottom: 18 }, employeeAmount: { color: '#fff', fontSize: 28, fontWeight: '800', marginTop: 7 }, walletFoot: { color: '#D9E4F8', fontSize: 9, marginTop: 12 }, balanceCard: { backgroundColor: C.blue, borderRadius: 20, padding: 17, marginBottom: 22 }, balanceHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, balanceEyebrow: { color: '#B8CCF4', fontSize: 9, fontWeight: '800', letterSpacing: 1 }, poolAmount: { fontSize: 32, color: '#fff', fontWeight: '800', letterSpacing: -1, marginTop: 12 }, balanceCaption: { fontSize: 11, color: '#CAD8F4', marginTop: 2 }, progressTrack: { height: 5, backgroundColor: 'rgba(255,255,255,.22)', borderRadius: 4, marginTop: 14, overflow: 'hidden' }, progressFill: { height: 5, backgroundColor: C.cyan, borderRadius: 4 }, balanceFoot: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }, balanceFootText: { fontSize: 9, color: '#D9E4F8' }, sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 5, marginBottom: 10 }, sectionTitle: { fontSize: 15, fontWeight: '800', color: C.ink }, card: { backgroundColor: '#fff', borderRadius: 16, paddingHorizontal: 13, marginBottom: 18, borderWidth: 1, borderColor: C.line }, txRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F2F5', gap: 9 }, txIcon: { width: 39, height: 39, borderRadius: 14, backgroundColor: '#F5F7FA', alignItems: 'center', justifyContent: 'center' }, txTitle: { fontSize: 11, color: C.ink, fontWeight: '800' }, txSub: { fontSize: 9, color: C.muted, marginTop: 3 }, txAmount: { fontSize: 11, color: C.ink, fontWeight: '800', marginBottom: 5 }, badge: { overflow: 'hidden', borderRadius: 10, paddingHorizontal: 7, paddingVertical: 4, fontSize: 8, fontWeight: '800', letterSpacing: 0.3 }, exceptionLine: { fontSize: 9, color: C.amber, fontWeight: '700', marginTop: 3 }, pageIntro: { fontSize: 11, lineHeight: 17, color: C.muted, marginBottom: 16 }, primaryButton: { backgroundColor: C.blue, borderRadius: 14, minHeight: 48, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, marginTop: 8, marginBottom: 10 }, primaryText: { color: '#fff', fontSize: 12, fontWeight: '800' }, disabledButton: { backgroundColor: '#AAB5C5' }, secondaryButton: { minHeight: 44, borderRadius: 13, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, justifyContent: 'center', alignItems: 'center', marginBottom: 12 }, secondaryText: { color: C.blue, fontSize: 11, fontWeight: '800' }, personRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F0F2F5', gap: 10 }, personAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#E9EFF9', alignItems: 'center', justifyContent: 'center' }, personInitial: { color: C.blue, fontSize: 10, fontWeight: '800' }, personBudget: { color: C.ink, fontSize: 10, fontWeight: '800' }, infoBox: { padding: 13, borderRadius: 14, backgroundColor: '#EEF4FC', marginBottom: 14 }, infoTitle: { fontSize: 11, color: C.ink, fontWeight: '800', marginBottom: 4 }, infoText: { fontSize: 10, color: C.muted, lineHeight: 15 }, exceptionCard: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 11, borderBottomWidth: 1, borderBottomColor: '#F0F2F5' }, exceptionTitle: { fontSize: 11, fontWeight: '800', color: C.ink }, exceptionDetail: { fontSize: 10, color: C.muted, lineHeight: 15, marginTop: 5 }, smallButton: { minHeight: 34, backgroundColor: C.paleBlue, paddingHorizontal: 11, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, smallButtonText: { color: C.blue, fontSize: 9, fontWeight: '800' }, reviewCard: { backgroundColor: '#fff', borderRadius: 15, padding: 13, marginBottom: 10, borderWidth: 1, borderColor: C.line }, reviewHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, reviewEvidence: { borderTopWidth: 1, borderTopColor: C.line, paddingTop: 9, marginTop: 10 }, evidenceLabel: { fontSize: 8, color: C.muted, letterSpacing: 0.8, fontWeight: '800', marginTop: 5 }, evidenceText: { fontSize: 9, color: C.ink, lineHeight: 14, marginTop: 3 }, reviewActions: { flexDirection: 'row', gap: 8, marginTop: 11 }, rejectButton: { minHeight: 34, backgroundColor: '#FDEBEC', paddingHorizontal: 12, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, rejectText: { color: C.red, fontSize: 9, fontWeight: '800' }, policySummary: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, padding: 12, flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 18 }, policyIcon: { width: 33, height: 33, borderRadius: 11, backgroundColor: '#E5F5EF', alignItems: 'center', justifyContent: 'center' }, tabbar: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 66, backgroundColor: '#fff', borderTopWidth: 1, borderTopColor: C.line, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around', paddingBottom: 3 }, tabItem: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 52 }, tabIcon: { fontSize: 18, lineHeight: 21 }, tabLabel: { fontSize: 8, fontWeight: '700', marginTop: 2 }, roleMenu: { position: 'absolute', zIndex: 20, right: 15, top: 53, width: 235, backgroundColor: '#fff', borderRadius: 15, padding: 13, borderWidth: 1, borderColor: C.line, elevation: 8 }, menuTitle: { fontSize: 11, fontWeight: '800', color: C.ink, marginBottom: 7 }, menuOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, gap: 9 }, menuDot: { width: 9, height: 9, borderRadius: 5 }, menuOptionTitle: { fontSize: 11, fontWeight: '800', color: C.ink }, menuOptionSub: { fontSize: 9, color: C.muted, marginTop: 2 }, modeToggle: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#E8EBF0', borderRadius: 15, padding: 4, marginBottom: 14 }, modePill: { backgroundColor: '#fff', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12 }, modeOn: { color: C.blue, fontSize: 10, fontWeight: '800' }, modePersonal: { paddingHorizontal: 12, color: C.muted, fontSize: 10, fontWeight: '700' }, modeHint: { marginLeft: 'auto', marginRight: 8, color: C.muted, fontSize: 8 }, workWalletCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: C.line, padding: 15, marginBottom: 11 }, workWalletTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }, walletIcon: { width: 37, height: 37, borderRadius: 12, backgroundColor: '#EAF2FF', alignItems: 'center', justifyContent: 'center' }, workWalletTitle: { color: C.ink, fontSize: 13, fontWeight: '800', marginTop: 11 }, workWalletAmount: { color: C.ink, fontSize: 25, fontWeight: '800', marginTop: 5 }, workWalletSuffix: { color: C.muted, fontSize: 10, fontWeight: '600' }, workWalletNote: { color: C.muted, fontSize: 9, marginTop: 4 }, workWalletRule: { borderTopWidth: 1, borderTopColor: C.line, marginTop: 12, paddingTop: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, workWalletRuleText: { color: C.blue, fontSize: 9, fontWeight: '800' }, scanButton: { backgroundColor: C.blue, borderRadius: 16, padding: 13, flexDirection: 'row', alignItems: 'center', gap: 11, marginBottom: 13 }, scanIcon: { width: 40, height: 40, borderRadius: 13, backgroundColor: 'rgba(255,255,255,.15)', color: '#fff', fontSize: 21, textAlign: 'center', textAlignVertical: 'center' }, scanTitle: { color: '#fff', fontSize: 13, fontWeight: '800' }, scanSub: { color: '#D2E2FF', fontSize: 9, marginTop: 3 }, paymentCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: C.line, alignItems: 'center', paddingVertical: 18, paddingHorizontal: 12, marginBottom: 12 }, merchantAvatar: { width: 52, height: 52, borderRadius: 18, backgroundColor: '#FFF2DB', alignItems: 'center', justifyContent: 'center' }, paymentMerchant: { fontSize: 15, fontWeight: '800', color: C.ink, marginTop: 8 }, paymentMeta: { fontSize: 9, color: C.muted, marginTop: 4 }, amountInput: { fontSize: 37, fontWeight: '800', color: C.ink, marginTop: 7, width: 220, height: 50, textAlign: 'center', paddingVertical: 0 }, decisionCard: { borderRadius: 13, padding: 11, marginBottom: 10, borderWidth: 1 }, decisionAllowed: { backgroundColor: '#E8F6F0', borderColor: '#C6EADD' }, decisionApproval: { backgroundColor: '#FFF5E6', borderColor: '#F5D8A7' }, decisionDeclined: { backgroundColor: '#FDEBEC', borderColor: '#F2C9CC' }, decisionTitle: { fontSize: 11, color: C.ink, fontWeight: '800' }, decisionReason: { fontSize: 10, color: C.ink, lineHeight: 15, marginTop: 3 }, decisionPolicy: { fontSize: 8, color: C.muted, marginTop: 5 }, aiNote: { backgroundColor: '#EEF4FC', padding: 11, borderRadius: 13, marginBottom: 10 }, aiTitle: { color: C.blue, fontSize: 10, fontWeight: '800' }, aiText: { color: C.ink, fontSize: 9, lineHeight: 14, marginTop: 4 }, aiFoot: { color: C.muted, fontSize: 8, marginTop: 4 }, sourceCard: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1.5, borderColor: C.blue, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 7 }, sourceCardUnselected: { borderColor: C.line }, fieldLabel: { color: C.ink, fontSize: 10, fontWeight: '800', marginTop: 10, marginBottom: 5 }, input: { minHeight: 43, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 11, paddingHorizontal: 11, paddingVertical: 9, color: C.ink, fontSize: 11, marginBottom: 7 }, centerHint: { textAlign: 'center', fontSize: 9, color: C.muted, lineHeight: 14, marginTop: 1, marginBottom: 13 }, receiptButton: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 13, padding: 11, flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 9 }, receiptIcon: { width: 34, height: 34, backgroundColor: C.paleBlue, borderRadius: 10, alignItems: 'center', justifyContent: 'center' }, remainingCard: { alignSelf: 'stretch', backgroundColor: C.blue, borderRadius: 14, padding: 12, marginTop: 14 }, remainingCaption: { color: '#D9E4F8', fontSize: 10, marginTop: 3 }, successCard: { backgroundColor: '#fff', borderRadius: 19, borderWidth: 1, borderColor: C.line, padding: 18, alignItems: 'center', marginTop: 24 }, successIcon: { width: 53, height: 53, borderRadius: 27, backgroundColor: '#E5F5EF', alignItems: 'center', justifyContent: 'center' }, pendingIcon: { backgroundColor: '#FFF3DE' }, successIconText: { color: C.green, fontSize: 26, fontWeight: '800' }, successTitle: { fontSize: 17, fontWeight: '800', color: C.ink, marginTop: 11 }, successPurpose: { color: C.muted, fontSize: 10, marginTop: 5 }, successDetails: { alignSelf: 'stretch', backgroundColor: '#F6F8FB', borderRadius: 12, padding: 11, marginTop: 16, gap: 3 }, detailLine: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }, detailLabel: { color: C.muted, fontSize: 9 }, detailValue: { color: C.ink, fontSize: 9, fontWeight: '700', marginBottom: 4 }, backLink: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 34, marginBottom: 7 }, stepText: { color: C.muted, fontSize: 8, fontWeight: '800', letterSpacing: 0.8 }, policyList: { marginTop: 12 }, policyCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, padding: 13, marginBottom: 9 }, policyCardHead: { flexDirection: 'row', alignItems: 'center' }, policyDescription: { color: C.muted, fontSize: 10, marginTop: 8 }, policyMeta: { color: C.ink, fontSize: 9, marginTop: 6 }, policyCardFoot: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: C.line }, policyDetails: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, padding: 13, marginBottom: 13 }, policyFooter: { color: C.muted, fontSize: 9, marginTop: 12 }, memberList: { gap: 8, marginBottom: 16 }, memberCard: { backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, borderRadius: 15, paddingHorizontal: 13, paddingBottom: 5 }, memberAutoApproval: { minHeight: 48, borderTopWidth: 1, borderTopColor: C.line, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingVertical: 7 }, autoApprovalMeta: { color: C.green, fontSize: 9, marginTop: 3 }, settingRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: C.line, gap: 10 }, settingIcon: { width: 31, height: 31, borderRadius: 10, backgroundColor: C.paleBlue, alignItems: 'center', justifyContent: 'center' }, settingLabel: { color: C.ink, fontSize: 11, fontWeight: '700' }, settingValue: { color: C.muted, fontSize: 9, marginTop: 3 }, formRow: { minHeight: 48, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: C.line }, amountField: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 10, borderWidth: 1, borderColor: C.line, paddingHorizontal: 9, height: 35, width: 105 }, currency: { color: C.muted, fontSize: 10 }, amountFieldInput: { flex: 1, color: C.ink, fontSize: 10, textAlign: 'right', paddingVertical: 0 }, chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 7, marginTop: 5, marginBottom: 8 }, chip: { minHeight: 31, paddingHorizontal: 10, borderRadius: 16, backgroundColor: '#fff', borderWidth: 1, borderColor: C.line, justifyContent: 'center' }, chipActive: { backgroundColor: C.paleBlue, borderColor: '#B9CFF5' }, chipText: { color: C.muted, fontSize: 9, fontWeight: '700' }, chipTextActive: { color: C.blue }, assignmentValue: { color: C.muted, fontSize: 9, marginTop: 2 }, conflictBox: { backgroundColor: '#FFF3DE', borderRadius: 12, padding: 11, marginTop: 10 }, conflictTitle: { color: C.amber, fontSize: 10, fontWeight: '800', marginBottom: 3 }, archiveButton: { minHeight: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 15 }, archiveText: { color: C.red, fontSize: 10, fontWeight: '700' }, auditCard: { backgroundColor: '#fff', borderRadius: 14, paddingHorizontal: 12, marginBottom: 16, borderWidth: 1, borderColor: C.line }, auditRow: { paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: C.line }, auditEvent: { color: C.ink, fontSize: 10, fontWeight: '800' }, auditTime: { color: C.muted, fontSize: 8, marginTop: 4 }, auditText: { color: C.muted, fontSize: 8, marginVertical: 10 }, payFooter: { backgroundColor: C.bg, paddingHorizontal: 18, paddingTop: 7, paddingBottom: 7 }, toast: { position: 'absolute', bottom: 75, alignSelf: 'center', backgroundColor: '#17202E', paddingHorizontal: 15, paddingVertical: 11, borderRadius: 16 }, toastText: { color: '#fff', fontSize: 10, fontWeight: '700' },
});
