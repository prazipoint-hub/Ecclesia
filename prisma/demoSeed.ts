import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

/**
 * Disposable, idempotent data for the local presentation environment.
 * Production bootstrap remains in seed.ts; this script is deliberately opt-in.
 */
const prisma = new PrismaClient();
const now = new Date();
const future = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
const past = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

async function main() {
  const conference = await prisma.conference.findUniqueOrThrow({ where: { name: 'Harare Conference' } });
  const district = await prisma.district.findUniqueOrThrow({ where: { conferenceId_name: { conferenceId: conference.id, name: 'Harare District' } } });
  const circuit = await prisma.circuit.findUniqueOrThrow({ where: { id: 'demo-circuit' } });
  const church = await prisma.church.findUniqueOrThrow({ where: { id: 'demo-church' } });
  const adminMember = await prisma.member.findUniqueOrThrow({ where: { membershipNumber: 'ECC-0001' } });
  const adminUser = await prisma.user.findUniqueOrThrow({ where: { email: 'admin@ecclesia.local' } });
  const account = await prisma.financialAccount.findUniqueOrThrow({ where: { churchId: church.id } });
  const generalFund = await prisma.fund.findUniqueOrThrow({ where: { churchId_name: { churchId: church.id, name: 'General Fund' } } });

  const northCircuit = await prisma.circuit.upsert({
    where: { id: 'demo-circuit-north' },
    update: { districtId: district.id, name: 'Harare North Demo Circuit', status: 'ACTIVE' },
    create: { id: 'demo-circuit-north', districtId: district.id, name: 'Harare North Demo Circuit', location: 'Harare North', status: 'ACTIVE', registeredAt: past },
  });
  await prisma.church.upsert({
    where: { id: 'demo-church-north' },
    update: { circuitId: northCircuit.id, name: 'Northside Demo Church' },
    create: { id: 'demo-church-north', circuitId: northCircuit.id, name: 'Northside Demo Church', location: 'Harare North' },
  });

  const sections = await Promise.all([
    ['Central Section', 'CENTRAL', 'Main demonstration section'],
    ['Demo North Section', 'DEMO-NORTH', 'Disposable presentation data'],
    ['Demo South Section', 'DEMO-SOUTH', 'Disposable presentation data'],
  ].map(([name, code, description]) => prisma.section.upsert({
    where: { churchId_name: { churchId: church.id, name } }, update: { code, description }, create: { churchId: church.id, name, code, description },
  })));
  for (const section of sections) {
    await prisma.sectionFinancialAccount.upsert({
      where: { sectionId: section.id },
      update: { churchId: church.id, currency: 'USD', status: 'ACTIVE' },
      create: { sectionId: section.id, churchId: church.id, currency: 'USD', openingBalance: 0, currentBalance: 0, status: 'ACTIVE' },
    });
  }

  const memberSpecs = [
    ['ECC-DEMO-001', 'Tariro', 'Ncube', 'FEMALE', 'tariro.demo@ecclesia.local', sections[0].id],
    ['ECC-DEMO-002', 'Simba', 'Dube', 'MALE', 'simba.demo@ecclesia.local', sections[0].id],
    ['ECC-DEMO-003', 'Rutendo', 'Moyo', 'FEMALE', 'rutendo.demo@ecclesia.local', sections[1].id],
    ['ECC-DEMO-004', 'Tawanda', 'Sibanda', 'MALE', 'tawanda.demo@ecclesia.local', sections[1].id],
    ['ECC-DEMO-005', 'Rudo', 'Chikore', 'FEMALE', 'rudo.demo@ecclesia.local', sections[2].id],
  ] as const;
  const members = [];
  for (const [membershipNumber, firstName, lastName, gender, email, sectionId] of memberSpecs) {
    members.push(await prisma.member.upsert({
      where: { membershipNumber },
      update: { churchId: church.id, sectionId, firstName, lastName, gender, email, membershipStatus: 'ACTIVE' },
      create: { churchId: church.id, sectionId, firstName, lastName, gender, email, membershipNumber, membershipStatus: 'ACTIVE', phone: '+263770000000', address: 'Demo address, Harare' },
    }));
  }
  const demoPassword = await bcrypt.hash('Demo#2026!', 12);
  const demoApprover = await prisma.user.upsert({
    where: { email: 'treasurer.demo@ecclesia.local' },
    update: { passwordHash: demoPassword, memberId: members[0].id, churchId: church.id },
    create: { email: 'treasurer.demo@ecclesia.local', passwordHash: demoPassword, memberId: members[0].id, churchId: church.id, emailVerified: true },
  });

  const organizations = [];
  const organizationSpecs = [
    ['United Methodist Youth Fellowship', 'UMYF', 'UMYF'],
    ['Ruwadzano RweWadzimai', 'RRW', 'RRW'],
    ['Methodist Men’s Union', 'MUMC', 'MUMC'],
    ['Methodist Girls Spiritual Society', 'MGSS', 'MGSS'],
    ['Junior Sunday School', 'JSS', 'JSS'],
  ] as const;
  for (const [name, shortName, organizationType] of organizationSpecs) {
    const organization = await prisma.organization.upsert({
      where: { churchId_name: { churchId: church.id, name } },
      update: { shortName, organizationType, status: 'ACTIVE', description: `${shortName} local demo workspace` },
      create: { churchId: church.id, name, shortName, organizationType, status: 'ACTIVE', description: `${shortName} local demo workspace` },
    });
    organizations.push(organization);
    await prisma.organizationFinancialAccount.upsert({
      where: { organizationId: organization.id },
      update: { churchId: church.id, currency: 'USD', status: 'ACTIVE' },
      create: { organizationId: organization.id, churchId: church.id, currency: 'USD', openingBalance: 0, currentBalance: 0, status: 'ACTIVE' },
    });
    for (const member of [adminMember, ...members.slice(0, 2)]) {
      await prisma.organizationMembership.upsert({
        where: { organizationId_memberId: { organizationId: organization.id, memberId: member.id } },
        update: { membershipStatus: 'ACTIVE', endedAt: null },
        create: { organizationId: organization.id, memberId: member.id, membershipStatus: 'ACTIVE', notes: 'Demo membership' },
      });
    }
    const role = await prisma.role.upsert({
      where: { churchId_name: { churchId: church.id, name: `${shortName} Demo Leader` } }, update: {},
      create: { churchId: church.id, name: `${shortName} Demo Leader`, description: 'Demo organisation leadership position' },
    });
    const positionName = organizationType === 'JSS' ? 'JSS Coordinator' : `${organizationType} President`;
    const position = await prisma.positionDefinition.upsert({
      where: { churchId_code: { churchId: church.id, code: `DEMO_${shortName}_LEAD` } },
      update: { name: positionName, groupName: `${shortName} leadership`, scopeKind: 'ORGANIZATION', active: true, mappedRoleId: role.id },
      create: { churchId: church.id, code: `DEMO_${shortName}_LEAD`, name: positionName, groupName: `${shortName} leadership`, scopeKind: 'ORGANIZATION', active: true, allowMultiple: true, mappedRoleId: role.id },
    });
    const leader = organizationType === 'UMYF' ? adminMember : members[1];
    await prisma.appointment.upsert({
      where: { memberId_positionId_scopeType_scopeId_termStart: { memberId: leader.id, positionId: position.id, scopeType: 'ORGANIZATION', scopeId: organization.id, termStart: new Date('2026-01-01T00:00:00.000Z') } },
      update: { status: 'ACTIVE', termEnd: null },
      create: { churchId: church.id, memberId: leader.id, positionId: position.id, scopeType: 'ORGANIZATION', scopeId: organization.id, termStart: new Date('2026-01-01T00:00:00.000Z'), status: 'ACTIVE', createdBy: adminUser.id, approvedBy: adminUser.id, approvedAt: past },
    });
    await prisma.event.upsert({
      where: { id: `demo-event-${shortName.toLowerCase()}` },
      update: { churchId: church.id, organizationId: organization.id, title: `${shortName} Demo Activity`, startDateTime: future, status: 'SCHEDULED' },
      create: { id: `demo-event-${shortName.toLowerCase()}`, churchId: church.id, organizationId: organization.id, title: `${shortName} Demo Activity`, description: 'Safe presentation event', eventType: 'FELLOWSHIP', startDateTime: future, endDateTime: new Date(future.getTime() + 2 * 60 * 60 * 1000), location: 'Ecclesia Hall', status: 'SCHEDULED', expectedAttendance: 30 },
    });
  }

  const connectionalCommittee = await prisma.committee.findFirst({ where: { churchId: church.id, name: 'Connectional Ministries Committee' } }) ?? await prisma.committee.create({ data: { churchId: church.id, name: 'Connectional Ministries Committee', description: 'UAT committee for the five-stage expenditure workflow' } });
  const termStart = new Date('2026-01-01T00:00:00.000Z');
  type AppointmentSeed = { name: string; scopeType: string; scopeId: string; sectionId?: string; committeeId?: string };
  const uatPersonas: Array<{ key: string; lastName: string; roleName: string; permissions: string[]; appointments: AppointmentSeed[] }> = [
    { key: 'pastor', lastName: 'Pastor', roleName: 'UAT Pastor', permissions: ['member:view', 'pastoral:dashboard:view', 'pastoral:case:view', 'pastoral:case:create', 'pastoral:case:update', 'pastoral:case:close', 'pastoral:visit:view', 'pastoral:visit:create', 'pastoral:followup:view', 'pastoral:followup:manage', 'pastoral:referral:view', 'pastoral:referral:manage', 'pastoral:prayer:view', 'pastoral:prayer:manage', 'event:view'], appointments: [{ name: 'Pastor', scopeType: 'CHURCH', scopeId: church.id }] },
    { key: 'layleader', lastName: 'Lay Leader', roleName: 'UAT Lay Leader', permissions: ['member:view', 'leadership:appointment:view', 'committee:view', 'committee:expenditure:view', 'committee:expenditure:approve', 'report:view:administrative'], appointments: [{ name: 'Lay Leader', scopeType: 'CHURCH', scopeId: church.id }, { name: 'Lay Leader', scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, committeeId: connectionalCommittee.id }] },
    { key: 'treasurer', lastName: 'Treasurer', roleName: 'UAT Treasurer', permissions: ['finance:view', 'finance:cash_session:review', 'finance:deposit:verify', 'finance:budget:approve', 'finance:expenditure:approve', 'section_finance:view', 'section_expenditure:approve', 'section_payment:create', 'organization_finance:view', 'organization_finance:expenditure:approve', 'committee:expenditure:view', 'committee:expenditure:approve', 'report:view:financial'], appointments: [{ name: 'Treasurer', scopeType: 'CHURCH', scopeId: church.id }, { name: 'Treasurer', scopeType: 'SECTION', scopeId: sections[0].id, sectionId: sections[0].id }, { name: 'Treasurer', scopeType: 'ORGANIZATION', scopeId: organizations[0].id }, { name: 'Treasurer', scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, committeeId: connectionalCommittee.id }] },
    { key: 'finance', lastName: 'Finance Secretary', roleName: 'UAT Finance Officer', permissions: ['finance:view', 'finance:receipt:create', 'finance:cash_session:manage', 'finance:expenditure:create', 'finance:journal:create', 'finance:budget:create', 'finance:fund:manage', 'organization_finance:view', 'organization_finance:receipt:create', 'section_finance:view', 'section_receipt:create'], appointments: [{ name: 'Finance Secretary', scopeType: 'CHURCH', scopeId: church.id }] },
    { key: 'secretary', lastName: 'Recording Secretary', roleName: 'UAT Secretary', permissions: ['member:view', 'leadership:appointment:view', 'document:view', 'document:manage', 'committee:view', 'finance:view', 'finance:cash_session:review', 'section_finance:view', 'section_audit:view', 'section_audit:manage', 'section_expenditure:approve'], appointments: [{ name: 'Chief Recording Secretary', scopeType: 'CHURCH', scopeId: church.id }, { name: 'Secretary', scopeType: 'SECTION', scopeId: sections[0].id, sectionId: sections[0].id }] },
    { key: 'sectionleader', lastName: 'Section Leader', roleName: 'UAT Section Leader', permissions: ['member:view', 'section_finance:view', 'section_receipt:create', 'section_expenditure:create', 'section_expenditure:approve', 'section_payment:create', 'document:view', 'event:view'], appointments: [{ name: 'Section Leader', scopeType: 'SECTION', scopeId: sections[0].id, sectionId: sections[0].id }] },
    { key: 'ministry', lastName: 'Ministry Coordinator', roleName: 'UAT Ministry Coordinator', permissions: ['committee:view', 'committee:expenditure:view', 'committee:expenditure:create', 'committee:expenditure:approve', 'document:view'], appointments: [{ name: 'Ministry Coordinator', scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, committeeId: connectionalCommittee.id }] },
    { key: 'connectional', lastName: 'Connectional Chairperson', roleName: 'UAT Connectional Chairperson', permissions: ['committee:view', 'committee:expenditure:view', 'committee:expenditure:approve', 'document:view'], appointments: [{ name: 'Connectional Ministries Chairperson', scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, committeeId: connectionalCommittee.id }] },
    { key: 'financechair', lastName: 'Finance Chairperson', roleName: 'UAT Finance Chairperson', permissions: ['organization:view', 'organization_finance:view', 'organization_finance:expenditure:approve', 'committee:expenditure:view', 'committee:expenditure:approve'], appointments: [{ name: 'Finance Chairperson', scopeType: 'ORGANIZATION', scopeId: organizations[0].id }, { name: 'Finance Chairperson', scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, committeeId: connectionalCommittee.id }] },
    { key: 'president', lastName: 'President', roleName: 'UAT Organisation President', permissions: ['organization:view', 'organization_finance:view', 'organization_finance:expenditure:approve', 'event:view', 'event:create', 'document:view'], appointments: [{ name: 'President', scopeType: 'ORGANIZATION', scopeId: organizations[0].id }] },
    { key: 'hierarchy', lastName: 'Hierarchy Officer', roleName: 'UAT District and Conference Officer', permissions: ['circuit:view', 'circuit:view:all', 'circuit:register', 'circuit:onboard', 'district_finance:view', 'report:view:hierarchy', 'report:view:all_churches'], appointments: [{ name: 'District Officer', scopeType: 'DISTRICT', scopeId: district.id }, { name: 'Conference Officer', scopeType: 'CONFERENCE', scopeId: conference.id }] },
  ];
  for (const [index, persona] of uatPersonas.entries()) {
    const email = `uat.${persona.key}@ecclesia.local`;
    const member = await prisma.member.upsert({
      where: { membershipNumber: `ECC-UAT-${persona.key.toUpperCase()}` },
      update: { churchId: church.id, sectionId: sections[0].id, firstName: 'UAT', lastName: persona.lastName, email, membershipStatus: 'ACTIVE' },
      create: { churchId: church.id, sectionId: sections[0].id, firstName: 'UAT', lastName: persona.lastName, email, phone: `+26377910${String(index).padStart(4, '0')}`, address: 'UAT fixture, Harare', membershipNumber: `ECC-UAT-${persona.key.toUpperCase()}`, membershipStatus: 'ACTIVE', gender: index % 2 ? 'FEMALE' : 'MALE' },
    });
    const user = await prisma.user.upsert({ where: { email }, update: { passwordHash: demoPassword, memberId: member.id, churchId: church.id, emailVerified: true }, create: { email, passwordHash: demoPassword, memberId: member.id, churchId: church.id, emailVerified: true } });
    const role = await prisma.role.upsert({ where: { churchId_name: { churchId: church.id, name: persona.roleName } }, update: { description: 'Idempotent UAT role fixture' }, create: { churchId: church.id, name: persona.roleName, description: 'Idempotent UAT role fixture' } });
    for (const permissionName of persona.permissions) {
      const permission = await prisma.permission.upsert({ where: { name: permissionName }, update: {}, create: { name: permissionName } });
      await prisma.rolePermission.upsert({ where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } }, update: {}, create: { roleId: role.id, permissionId: permission.id } });
    }
    for (const appointmentSpec of persona.appointments) {
      const code = `UAT_${appointmentSpec.name.toUpperCase().replace(/[^A-Z0-9]+/g, '_')}`;
      const position = await prisma.positionDefinition.upsert({ where: { churchId_code: { churchId: church.id, code } }, update: { name: appointmentSpec.name, groupName: 'UAT workflow positions', scopeKind: appointmentSpec.scopeType, active: true, mappedRoleId: role.id }, create: { churchId: church.id, code, name: appointmentSpec.name, groupName: 'UAT workflow positions', scopeKind: appointmentSpec.scopeType, active: true, allowMultiple: true, mappedRoleId: role.id } });
      const appointment = await prisma.appointment.upsert({
        where: { memberId_positionId_scopeType_scopeId_termStart: { memberId: member.id, positionId: position.id, scopeType: appointmentSpec.scopeType, scopeId: appointmentSpec.scopeId, termStart } },
        update: { status: 'ACTIVE', termEnd: null, approvedBy: adminUser.id, approvedAt: past, sectionId: appointmentSpec.sectionId ?? null, committeeId: appointmentSpec.committeeId ?? null },
        create: { churchId: church.id, memberId: member.id, positionId: position.id, scopeType: appointmentSpec.scopeType, scopeId: appointmentSpec.scopeId, sectionId: appointmentSpec.sectionId ?? null, committeeId: appointmentSpec.committeeId ?? null, termStart, status: 'ACTIVE', createdBy: adminUser.id, approvedBy: adminUser.id, approvedAt: past },
      });
      await prisma.scopedRoleAssignment.upsert({
        where: { userId_roleId_scopeType_scopeId_sourceType_sourceId: { userId: user.id, roleId: role.id, scopeType: appointmentSpec.scopeType, scopeId: appointmentSpec.scopeId, sourceType: 'APPOINTMENT', sourceId: appointment.id } },
        update: { startsAt: termStart, endsAt: null, revokedAt: null, revokedBy: null, createdBy: adminUser.id },
        create: { userId: user.id, roleId: role.id, scopeType: appointmentSpec.scopeType, scopeId: appointmentSpec.scopeId, sourceType: 'APPOINTMENT', sourceId: appointment.id, startsAt: termStart, createdBy: adminUser.id },
      });
    }
  }

  const mini = await prisma.miniConference.upsert({
    where: { districtId_name: { districtId: district.id, name: 'Harare Demo Mini-Conference' } },
    update: { status: 'ACTIVE', description: 'Disposable multi-Circuit presentation workspace' },
    create: { districtId: district.id, name: 'Harare Demo Mini-Conference', description: 'Disposable multi-Circuit presentation workspace', status: 'ACTIVE', startsAt: future },
  });
  for (const participant of [circuit, northCircuit]) {
    await prisma.miniConferenceCircuit.upsert({
      where: { miniConferenceId_circuitId: { miniConferenceId: mini.id, circuitId: participant.id } }, update: {},
      create: { miniConferenceId: mini.id, circuitId: participant.id },
    });
  }
  await prisma.miniConferenceProgramme.upsert({
    where: { id: 'demo-mini-programme' },
    update: { miniConferenceId: mini.id, title: 'Demo Mission Programme', startsAt: future, status: 'PLANNED' },
    create: { id: 'demo-mini-programme', miniConferenceId: mini.id, title: 'Demo Mission Programme', description: 'Representative programme agenda', programmeType: 'MISSION', startsAt: future, endsAt: new Date(future.getTime() + 3 * 60 * 60 * 1000), status: 'PLANNED', createdBy: adminUser.id },
  });

  await prisma.pastoralCase.upsert({
    where: { id: 'demo-pastoral-case' },
    update: { churchId: church.id, memberId: members[2].id, assignedPastorId: adminMember.id, status: 'IN_PROGRESS' },
    create: { id: 'demo-pastoral-case', churchId: church.id, memberId: members[2].id, category: 'FAMILY', concern: 'Demo follow-up case — no real pastoral information.', priority: 'NORMAL', status: 'IN_PROGRESS', assignedPastorId: adminMember.id, openedBy: adminMember.id, targetFollowUpAt: future },
  });
  await prisma.event.upsert({
    where: { id: 'demo-event' }, update: { churchId: church.id, title: 'Demo Community Service', startDateTime: future },
    create: { id: 'demo-event', churchId: church.id, sectionId: sections[0].id, title: 'Demo Community Service', description: 'Safe presentation event', eventType: 'SERVICE', startDateTime: future, location: 'Main Sanctuary', status: 'SCHEDULED', capacity: 250, registrationRequired: true },
  });

  const openSession = await prisma.cashSession.upsert({
    where: { id: 'demo-cash-session-open' },
    update: { churchId: church.id, accountId: account.id, handledBy: adminMember.id, status: 'OPEN', currency: 'USD', closedAt: null },
    create: { id: 'demo-cash-session-open', churchId: church.id, accountId: account.id, handledBy: adminMember.id, openingBalance: 20, status: 'OPEN', currency: 'USD', notes: 'Disposable demo cashier session' },
  });
  const snapshot = { currency: 'USD', opening: '20.00', cashPaidOut: '0.00', receiptCount: 1, cashReceipts: { USD: '125.00' }, expected: { USD: '145.00' }, other: {}, categories: { 'OFFERING:USD': '125.00' } };
  await prisma.cashSession.upsert({
    where: { id: 'demo-cash-session-reconciled' },
    update: { churchId: church.id, accountId: account.id, handledBy: members[0].id, status: 'RECONCILED', currency: 'USD', closingBalance: 145, expectedClosing: 145, cashPaidOut: 0, variance: 0, snapshotJson: JSON.stringify(snapshot), countsJson: JSON.stringify({ counts: [{ currency: 'USD', counted: 145 }], cashPaidOut: 0, variances: { USD: '0.00' } }), submissionNo: 1, submittedBy: demoApprover.id, reviewedBy: adminUser.id, reviewedAt: past, closedAt: past },
    create: { id: 'demo-cash-session-reconciled', churchId: church.id, accountId: account.id, handledBy: members[0].id, openingBalance: 20, closingBalance: 145, expectedClosing: 145, cashPaidOut: 0, variance: 0, status: 'RECONCILED', currency: 'USD', snapshotJson: JSON.stringify(snapshot), countsJson: JSON.stringify({ counts: [{ currency: 'USD', counted: 145 }], cashPaidOut: 0, variances: { USD: '0.00' } }), submissionNo: 1, submittedAt: past, submittedBy: demoApprover.id, reviewedBy: adminUser.id, reviewedAt: past, closedBy: adminUser.id, closedAt: past, notes: 'Approved demo handover' },
  });
  await prisma.receipt.upsert({
    where: { churchId_receiptNumber: { churchId: church.id, receiptNumber: 'DEMO-REC-001' } },
    update: { cashSessionId: 'demo-cash-session-reconciled', amount: 125, currency: 'USD', status: 'ISSUED' },
    create: { churchId: church.id, fundId: generalFund.id, memberId: members[1].id, amount: 125, currency: 'USD', incomeType: 'OFFERING', paymentMethod: 'CASH', receiptNumber: 'DEMO-REC-001', reference: 'DEMO', status: 'ISSUED', recordedBy: members[0].id, financialAccountId: account.id, cashSessionId: 'demo-cash-session-reconciled', recordedAt: past, issuedAt: past },
  });
  void openSession;

  const missionsFund = await prisma.fund.upsert({
    where: { churchId_name: { churchId: church.id, name: 'Demo Missions Fund' } },
    update: { accountId: account.id, isActive: true, isRestricted: true, restrictionPurpose: 'Demo mission activities' },
    create: { churchId: church.id, accountId: account.id, name: 'Demo Missions Fund', description: 'Presentation-only restricted fund', balance: 750, isActive: true, isRestricted: true, restrictionPurpose: 'Demo mission activities' },
  });
  await prisma.expenditure.upsert({
    where: { id: 'demo-expenditure-pending' },
    update: { churchId: church.id, fundId: missionsFund.id, requestedBy: adminMember.id, status: 'SUBMITTED', currency: 'USD' },
    create: { id: 'demo-expenditure-pending', churchId: church.id, fundId: missionsFund.id, requestedBy: adminMember.id, amount: 180, currency: 'USD', purpose: 'Demo youth outreach materials', category: 'MINISTRY', status: 'SUBMITTED', financialAccountId: account.id },
  });
  await prisma.$executeRaw`UPDATE Expenditure SET attachments = ${JSON.stringify([{ name: 'demo-quotation.txt', type: 'text/plain', dataUrl: 'data:text/plain;base64,RGVtbyBxdW90YXRpb24gb25seS4=' }])} WHERE id = ${'demo-expenditure-pending'}`;
  await prisma.expenditureApproval.upsert({
    where: { kind_expenditureId_approverId: { kind: 'CHURCH', expenditureId: 'demo-expenditure-pending', approverId: demoApprover.id } },
    update: { decision: 'APPROVED', notes: 'First demo approval recorded' },
    create: { kind: 'CHURCH', expenditureId: 'demo-expenditure-pending', approverId: demoApprover.id, decision: 'APPROVED', notes: 'First demo approval recorded' },
  });

  const umyf = organizations[0];
  await prisma.organizationReceipt.upsert({
    where: { organizationId_receiptNumber: { organizationId: umyf.id, receiptNumber: 'ORG-UAT-0001' } },
    update: { churchId: church.id, memberId: members[1].id, amount: 75, currency: 'USD', incomeType: 'DONATION', paymentMethod: 'BANK_TRANSFER', reference: 'UAT-ORG-RECEIPT', status: 'ISSUED', issuedBy: demoApprover.id },
    create: { organizationId: umyf.id, churchId: church.id, memberId: members[1].id, receiptNumber: 'ORG-UAT-0001', incomeType: 'DONATION', amount: 75, currency: 'USD', paymentMethod: 'BANK_TRANSFER', reference: 'UAT-ORG-RECEIPT', status: 'ISSUED', issuedBy: demoApprover.id, issuedAt: past },
  });
  await prisma.organizationExpenditure.upsert({
    where: { id: 'demo-organization-expenditure' },
    update: { organizationId: umyf.id, churchId: church.id, requestedBy: members[2].id, status: 'SUBMITTED', currency: 'USD' },
    create: { id: 'demo-organization-expenditure', organizationId: umyf.id, churchId: church.id, requestedBy: members[2].id, amount: 95, currency: 'USD', purpose: 'Demo youth programme refreshments', category: 'PROGRAMME', status: 'SUBMITTED', attachments: [{ name: 'demo-support.txt', type: 'text/plain', dataUrl: 'data:text/plain;base64,RGVtbyBzdXBwb3J0aW5nIGRvY3VtZW50Lg==' }] },
  });
  const workflow = await prisma.approvalWorkflowRun.upsert({
    where: { expenditureKind_expenditureId: { expenditureKind: 'ORGANIZATION', expenditureId: 'demo-organization-expenditure' } },
    update: { workflowCode: 'ORGANIZATION', churchId: church.id, scopeType: 'ORGANIZATION', scopeId: umyf.id, status: 'PENDING', currentStage: 2, completedAt: null },
    create: { workflowCode: 'ORGANIZATION', expenditureId: 'demo-organization-expenditure', expenditureKind: 'ORGANIZATION', churchId: church.id, scopeType: 'ORGANIZATION', scopeId: umyf.id, status: 'PENDING', currentStage: 2 },
  });
  for (const [stage, position] of [[1, 'Finance Chairperson'], [2, 'President'], [3, 'Treasurer']] as const) {
    await prisma.approvalWorkflowStep.upsert({
      where: { runId_stage: { runId: workflow.id, stage } },
      update: stage === 1 ? { position, status: 'APPROVED', approverId: demoApprover.id, decisionAt: past, comments: 'Approved for demo' } : { position, status: 'PENDING', approverId: null, decisionAt: null, comments: null },
      create: { runId: workflow.id, stage, position, status: stage === 1 ? 'APPROVED' : 'PENDING', approverId: stage === 1 ? demoApprover.id : null, decisionAt: stage === 1 ? past : null, comments: stage === 1 ? 'Approved for demo' : null },
    });
  }

  const uatSecretary = await prisma.member.findUniqueOrThrow({ where: { membershipNumber: 'ECC-UAT-SECRETARY' } });
  const uatMinistryUser = await prisma.user.findUniqueOrThrow({ where: { email: 'uat.ministry@ecclesia.local' } });
  const committeeExpenditure = await prisma.committeeExpenditure.upsert({
    where: { id: 'uat-connectional-expenditure' },
    update: { committeeId: connectionalCommittee.id, churchId: church.id, requestedBy: uatSecretary.id, status: 'SUBMITTED', currency: 'USD' },
    create: { id: 'uat-connectional-expenditure', committeeId: connectionalCommittee.id, churchId: church.id, requestedBy: uatSecretary.id, amount: 140, currency: 'USD', purpose: 'UAT connectional ministry materials', category: 'MINISTRY', status: 'SUBMITTED', attachments: [{ name: 'uat-committee-quote.txt', type: 'text/plain', dataUrl: 'data:text/plain;base64,VUFUIGNvbW1pdHRlZSBxdW90ZS4=' }] },
  });
  const committeeWorkflow = await prisma.approvalWorkflowRun.upsert({
    where: { expenditureKind_expenditureId: { expenditureKind: 'COMMITTEE', expenditureId: committeeExpenditure.id } },
    update: { workflowCode: 'CONNECTIONAL', churchId: church.id, scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, status: 'PENDING', currentStage: 2, completedAt: null },
    create: { workflowCode: 'CONNECTIONAL', expenditureId: committeeExpenditure.id, expenditureKind: 'COMMITTEE', churchId: church.id, scopeType: 'COMMITTEE', scopeId: connectionalCommittee.id, status: 'PENDING', currentStage: 2 },
  });
  for (const [stage, position] of [[1, 'Ministry Coordinator'], [2, 'Connectional Ministries Chairperson'], [3, 'Finance Chairperson'], [4, 'Lay Leader'], [5, 'Treasurer']] as const) {
    await prisma.approvalWorkflowStep.upsert({
      where: { runId_stage: { runId: committeeWorkflow.id, stage } },
      update: stage === 1 ? { position, status: 'APPROVED', approverId: uatMinistryUser.id, decisionAt: past, comments: 'UAT first-stage approval' } : { position, status: 'PENDING', approverId: null, decisionAt: null, comments: null },
      create: { runId: committeeWorkflow.id, stage, position, status: stage === 1 ? 'APPROVED' : 'PENDING', approverId: stage === 1 ? uatMinistryUser.id : null, decisionAt: stage === 1 ? past : null, comments: stage === 1 ? 'UAT first-stage approval' : null },
    });
  }

  const cashAccount = await prisma.ledgerAccount.upsert({ where: { churchId_code: { churchId: church.id, code: '1000' } }, update: { name: 'Cash', type: 'ASSET', isActive: true }, create: { churchId: church.id, code: '1000', name: 'Cash', type: 'ASSET', isActive: true, isSystem: true } });
  await prisma.ledgerAccount.upsert({ where: { churchId_code: { churchId: church.id, code: '4000' } }, update: { name: 'Offering Income', type: 'REVENUE', isActive: true }, create: { churchId: church.id, code: '4000', name: 'Offering Income', type: 'REVENUE', isActive: true, isSystem: true } });
  const expenseAccount = await prisma.ledgerAccount.upsert({ where: { churchId_code: { churchId: church.id, code: '5000' } }, update: { name: 'Ministry Expense', type: 'EXPENSE', isActive: true }, create: { churchId: church.id, code: '5000', name: 'Ministry Expense', type: 'EXPENSE', isActive: true, isSystem: true } });
  const budget = await prisma.budget.upsert({
    where: { churchId_name_fiscalYear: { churchId: church.id, name: 'Demo 2026 Operating Budget', fiscalYear: 2026 } },
    update: { currency: 'USD', status: 'APPROVED', approvedBy: adminUser.id, approvedAt: past },
    create: { churchId: church.id, name: 'Demo 2026 Operating Budget', fiscalYear: 2026, currency: 'USD', status: 'APPROVED', createdBy: adminUser.id, approvedBy: adminUser.id, approvedAt: past },
  });
  const existingBudgetItem = await prisma.budgetItem.findFirst({ where: { budgetId: budget.id, accountId: expenseAccount.id } });
  if (!existingBudgetItem) await prisma.budgetItem.create({ data: { budgetId: budget.id, accountId: expenseAccount.id, fundId: missionsFund.id, amount: 2500, consumedAmount: 180 } });
  void cashAccount;

  console.log(`Demo seed complete: ${organizations.length} organisations, ${sections.length} sections, ${members.length} demo members and ${uatPersonas.length} UAT role accounts (password Demo#2026!).`);
}

main().catch((error) => { console.error(error); process.exit(1); }).finally(() => prisma.$disconnect());
