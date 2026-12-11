import { test, expect } from '@playwright/test';

test.describe('Admin Portal — UI Cleanup', () => {
  test('Avg Academy ELO placeholder card is removed from dashboard', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const eloEl = await page.locator('#s-elo').count();
    expect(eloEl).toBe(0);

    const bodyText = await page.locator('body').textContent();
    expect(bodyText).not.toContain('Avg Academy ELO');
  });
});

test.describe('Admin Portal — External Nav Links', () => {
  test('Payroll Management nav link exists and points to coach-salary-calculator.vercel.app', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const payroll = page.locator('#nav-payroll-management');
    expect(await payroll.count()).toBe(1);
    await expect(payroll).toHaveAttribute('href', 'https://coach-salary-calculator.vercel.app/');
    await expect(payroll).toHaveAttribute('target', '_blank');
    await expect(payroll).toHaveAttribute('rel', 'noopener noreferrer');

    const text = await payroll.textContent();
    expect(text).toContain('Payroll Management');
  });

  test('WhatsApp nav link exists and points to wa-akg.aikeigroup.net/dashboard', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const whatsapp = page.locator('#nav-whatsapp');
    expect(await whatsapp.count()).toBe(1);
    await expect(whatsapp).toHaveAttribute('href', 'https://wa-akg.aikeigroup.net/dashboard/');
    await expect(whatsapp).toHaveAttribute('target', '_blank');
    await expect(whatsapp).toHaveAttribute('rel', 'noopener noreferrer');

    const text = await whatsapp.textContent();
    expect(text).toContain('WhatsApp');
  });
});

test.describe('Admin Portal — Student Registry Enrollment Status Default', () => {
  test('Enrollment Status defaults to "Enrolled and Attending" for new entries', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const firstOption = page.locator('#m-status option:first-child');
    await expect(firstOption).toHaveAttribute('value', 'active');
    await expect(firstOption).toHaveText('Enrolled and Attending');

    const statusSelect = page.locator('#m-status');
    await expect(statusSelect).toHaveValue('active');

    const editFirstOption = page.locator('#e-enroll-status option:first-child');
    await expect(editFirstOption).toHaveAttribute('value', 'active');
    await expect(editFirstOption).toHaveText('Enrolled and Attending');
  });
});

test.describe('Admin Portal — Due Date Filter Exact Match', () => {
  test('Due date filter lists only students sharing the exact same due date', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      window.allStudents = [
        { id: 's1', name: 'Alice', status: 'active', due_date: '5', enrollment_date: '2026-01-01', monthly_fee: 1500, coach_id: 'c1' },
        { id: 's2', name: 'Bob', status: 'active', due_date: '5', enrollment_date: '2026-01-01', monthly_fee: 1500, coach_id: 'c1' },
        { id: 's3', name: 'Carol', status: 'active', due_date: '10', enrollment_date: '2026-01-01', monthly_fee: 1500, coach_id: 'c1' },
        { id: 's4', name: 'Dan', status: 'active', due_date: '10', enrollment_date: '2026-01-01', monthly_fee: 1500, coach_id: 'c1' },
        { id: 's5', name: 'Eve', status: 'active', due_date: '15', enrollment_date: '2026-01-01', monthly_fee: 1500, coach_id: 'c1' },
      ];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.reportMonth = 9;
      window.reportYear = 2026;

      const f = document.createElement('input');
      f.id = 'f-due-date-stud';
      f.value = '2026-10-05';
      document.body.appendChild(f);

      const dueCfg = (s) => {
        const c = window.allCoaches.find((x) => String(x.id) === String(s.coach_id));
        const cName = c ? c.name : '';
        return window.getStudentDueConfig(s, cName, 9, 2026);
      };

      const selectedDay = 5;
      const matching = window.allStudents.filter((s) => dueCfg(s).day === selectedDay);

      return {
        matchingIds: matching.map((s) => s.id).sort(),
        count: matching.length,
      };
    });

    expect(result.matchingIds).toEqual(['s1', 's2']);
    expect(result.count).toBe(2);
  });
});

test.describe('Admin Portal — Cross-Month Payment Isolation', () => {
  test('Paying for one month does NOT mark a different month as Paid (applied_month authority)', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'pay-iso-1', name: 'Iso Student', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.allPayments = [
        { id: 'pay_aug', student_id: 'pay-iso-1', amount: 1500, status: 'paid',
          payment_method: 'Bank Transfer', description: 'Monthly Tuition',
          applied_month: '2026-08', payment_date: '2026-08-10T10:00:00Z', created_at: '2026-08-10T10:00:00Z' },
      ];

      const julyStatus = window.getStudentPaymentStatus(s, 6, 2026);
      const augStatus = window.getStudentPaymentStatus(s, 7, 2026);
      const sepStatus = window.getStudentPaymentStatus(s, 8, 2026);

      return { julyStatus, augStatus, sepStatus };
    });

    expect(result.julyStatus).not.toBe('Paid');
    expect(result.augStatus).toBe('Paid');
    expect(result.sepStatus).not.toBe('Paid');
  });

  test('applied_month payment does not bleed into adjacent months via payment_date fallback', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'pay-iso-2', name: 'Boundary Student', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.allPayments = [
        { id: 'pay_late_july', student_id: 'pay-iso-2', amount: 1500, status: 'paid',
          payment_method: 'UPI', description: 'Monthly Tuition',
          applied_month: '2026-07',
          payment_date: '2026-08-10T15:00:00Z', created_at: '2026-08-10T15:00:00Z' },
      ];

      const julyStatus = window.getStudentPaymentStatus(s, 6, 2026);
      const augStatus = window.getStudentPaymentStatus(s, 7, 2026);

      return { julyStatus, augStatus };
    });

    expect(result.julyStatus).toBe('Paid');
    expect(result.augStatus).not.toBe('Paid');
  });

  test('Event/tournament payment never satisfies a tuition month', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'pay-iso-3', name: 'Event Student', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.allPayments = [
        { id: 'pay_event_aug', student_id: 'pay-iso-3', amount: 500, status: 'paid',
          payment_method: 'Cash', description: 'event: Summer Tournament Entry',
          applied_month: '2026-08', payment_date: '2026-08-05T10:00:00Z', created_at: '2026-08-05T10:00:00Z' },
      ];

      const augStatus = window.getStudentPaymentStatus(s, 7, 2026);
      return { augStatus };
    });

    expect(result.augStatus).not.toBe('Paid');
  });

  test('Fully-paid student is not forced back to full-fee debt (no totalDue <= 0 reset)', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'debt-iso-1', name: 'Paid Student', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.allPayments = [
        { id: 'pay_full_aug', student_id: 'debt-iso-1', amount: 1500, status: 'paid',
          payment_method: 'Bank Transfer', description: 'Monthly Tuition',
          applied_month: '2026-08', payment_date: '2026-08-05T10:00:00Z', created_at: '2026-08-05T10:00:00Z' },
      ];

      const status = window.getStudentPaymentStatus(s, 7, 2026);
      return { status };
    });

    expect(result.status).toBe('Paid');
  });
});

test.describe('Admin Portal — Payment Matching UTC Consistency', () => {
  test('Payment at UTC month boundary is attributed by applied_month not local payment_date', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'utc-iso-1', name: 'UTC Student', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.allPayments = [
        { id: 'pay_utc_edge', student_id: 'utc-iso-1', amount: 1500, status: 'paid',
          payment_method: 'Online', description: 'Monthly Tuition',
          applied_month: '2026-07',
          payment_date: '2026-07-31T23:00:00Z', created_at: '2026-07-31T23:00:00Z' },
      ];

      const julyStatus = window.getStudentPaymentStatus(s, 6, 2026);
      const augStatus = window.getStudentPaymentStatus(s, 7, 2026);

      return { julyStatus, augStatus };
    });

    expect(result.julyStatus).toBe('Paid');
    expect(result.augStatus).not.toBe('Paid');
  });
});

test.describe('Admin Portal — Anved scenario (Nov paid, Dec not paid)', () => {
  test('A payment made on 30 Nov with applied_month 2026-11 marks November Paid and leaves December unpaid', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'anved-1', name: 'Anved', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      // Paid on 30 Nov, recorded against the November cycle only.
      window.allPayments = [
        { id: 'pay_anved_nov', student_id: 'anved-1', amount: 1500, status: 'paid',
          payment_method: 'Cash', description: 'Monthly Tuition',
          applied_month: '2026-11', payment_date: '2026-11-30T12:00:00Z', created_at: '2026-11-30T12:00:00Z' },
      ];

      const novStatus = window.getStudentPaymentStatus(s, 10, 2026); // November
      const decStatus = window.getStudentPaymentStatus(s, 11, 2026); // December (this month)

      return { novStatus, decStatus };
    });

    expect(result.novStatus).toBe('Paid');
    expect(result.decStatus).not.toBe('Paid');
  });

  test('Changing the payment date to 30 Nov re-points the selected month to November', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 'anved-2', name: 'Anved Two', status: 'active',
        monthly_fee: 1500, enrollment_date: '2026-07-01', coach_id: 'c1',
        status_history: [{ status: 'active', effective_month: '2026-07' }],
      };
      window.allStudents = [s];
      window.allCoaches = [{ id: 'c1', name: 'Coach One', status: 'active' }];
      window.allPayments = [];

      // Simulate the dialog open state with the current month (Dec) auto-selected.
      window.mpMonthState = [
        { key: '2026-11', month: 10, year: 2026, status: 'Overdue', fee: 1500, payable: true, selected: false },
        { key: '2026-12', month: 11, year: 2026, status: 'Due', fee: 1500, payable: true, selected: true },
      ];

      window.onMarkPaidDateChange('2026-11-30');

      return {
        novSelected: window.mpMonthState.find((m) => m.key === '2026-11').selected,
        decSelected: window.mpMonthState.find((m) => m.key === '2026-12').selected,
      };
    });

    expect(result.novSelected).toBe(true);
    expect(result.decSelected).toBe(false);
  });

  test('Ticking a different month without touching the date replaces the auto-selected month (no double-paid)', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      // Dialog state as rendered: December (viewed/current) auto-selected.
      window.mpMonthState = [
        { key: '2026-11', month: 10, year: 2026, status: 'Overdue', fee: 1500, payable: true, selected: false, autoSelected: false },
        { key: '2026-12', month: 11, year: 2026, status: 'Due', fee: 1500, payable: true, selected: true, autoSelected: true },
      ];
      const dateEl = document.getElementById('mp-date');
      if (dateEl) dateEl.value = '2026-12-03';

      // Admin ticks November directly (date left on 2026-12-03).
      window.onMarkPaidMonthToggle('2026-11', true);

      return {
        novSelected: window.mpMonthState.find((m) => m.key === '2026-11').selected,
        decSelected: window.mpMonthState.find((m) => m.key === '2026-12').selected,
        dateVal: dateEl ? dateEl.value : null,
      };
    });

    expect(result.novSelected).toBe(true);
    expect(result.decSelected).toBe(false);
    expect(result.dateVal).toBe('2026-11-03');
  });
});
