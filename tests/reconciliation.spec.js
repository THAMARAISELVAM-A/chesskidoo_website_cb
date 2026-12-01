import { test, expect } from '@playwright/test';

/**
 * Reconciliation guards for the money surfaces.
 *
 * The dashboard "Collected" card, the registry Paid total and the finance
 * helpers must all use ONE canonical rule: a student-month contributes the
 * agreed monthly fee exactly once, only when the payment engine settles that
 * month as "Paid", tuition rows only. These tests pin that rule with synthetic
 * ledgers so a future change cannot silently reintroduce the old mismatch
 * (raw payment sums, event fees, cross-month double counting, ₹0 -> ₹1,500).
 */

function student(overrides = {}) {
  return {
    id: 's1',
    name: 'Test Cadet',
    status: 'active',
    enrollment_date: '2026-01-01',
    monthly_fee: 1500,
    status_history: [{ status: 'active', effective_month: '2026-01' }],
    ...overrides,
  };
}

test.describe('Revenue reconciliation', () => {
  test('explicit ₹0 fee is preserved (not coerced to the default)', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => ({
      zero: window.getStudentMonthlyFee({ monthly_fee: 0 }),
      missing: window.getStudentMonthlyFee({}),
      zeroString: window.getStudentMonthlyFee({ monthly_fee: '0' }),
    }));

    expect(result.zero).toBe(0);
    expect(result.zeroString).toBe(0);
    expect(result.missing).toBe(1500);
  });

  test('partial payment still settles the full agreed fee', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 's1', name: 'Partial', status: 'active', monthly_fee: 1500,
        enrollment_date: '2026-01-01',
        status_history: [{ status: 'active', effective_month: '2026-01' }],
      };
      window.allPayments = [{
        id: 'p1', student_id: 's1', amount: 400, status: 'paid',
        applied_month: '2026-11', description: 'Tuition',
      }];
      return {
        status: window.getStudentPaymentStatus(s, 10, 2026),
        collected: window.collectMonthlyTuitionRevenue(10, 2026, [s]),
      };
    });

    expect(result.status).toBe('Paid');
    expect(result.collected).toBe(1500);
  });

  test('explicit applied_month wins over payment_date (no cross-month double count)', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 's1', name: 'Cross Month', status: 'active', monthly_fee: 1500,
        enrollment_date: '2026-01-01',
        status_history: [{ status: 'active', effective_month: '2026-01' }],
      };
      window.allPayments = [{
        id: 'p1', student_id: 's1', amount: 1500, status: 'paid',
        applied_month: '2026-11', payment_date: '2026-12-15',
        description: 'Late November payment',
      }];
      return {
        novStatus: window.getStudentPaymentStatus(s, 10, 2026),
        decStatus: window.getStudentPaymentStatus(s, 11, 2026),
        novCollected: window.collectMonthlyTuitionRevenue(10, 2026, [s]),
        decCollected: window.collectMonthlyTuitionRevenue(11, 2026, [s]),
      };
    });

    expect(result.novStatus).toBe('Paid');
    expect(result.novCollected).toBe(1500);
    expect(result.decStatus).not.toBe('Paid');
    expect(result.decCollected).toBe(0);
  });

  test('orphan and event cash never inflate canonical collected', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 's1', name: 'Linked', status: 'active', monthly_fee: 1200,
        enrollment_date: '2026-01-01',
        status_history: [{ status: 'active', effective_month: '2026-01' }],
      };
      window.allPayments = [
        { id: 'p1', student_id: 's1', amount: 1200, status: 'paid', applied_month: '2026-11', description: 'Tuition' },
        { id: 'p2', student_id: 'ghost-student', amount: 5000, status: 'paid', applied_month: '2026-11', description: 'Tuition' },
        { id: 'p3', student_id: 's1', amount: 999, status: 'paid', applied_month: '2026-11', description: 'Event: Open Rapid entry' },
      ];
      return {
        linked: window.collectMonthlyTuitionRevenue(10, 2026, [s]),
        orphan: window.collectUnlinkedTuitionRevenue(10, 2026, [s]),
      };
    });

    expect(result.linked).toBe(1200);
    expect(result.orphan).toBe(5000);
  });

  test('inactive months and pending rows contribute nothing', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const inactive = {
        id: 's1', name: 'Went Inactive', status: 'active', monthly_fee: 1500,
        enrollment_date: '2026-01-01',
        status_history: [
          { status: 'active', effective_month: '2026-01' },
          { status: 'inactive', effective_month: '2026-11' },
        ],
      };
      const pending = {
        id: 's2', name: 'Pending Row', status: 'active', monthly_fee: 1500,
        enrollment_date: '2026-01-01',
        status_history: [{ status: 'active', effective_month: '2026-01' }],
      };
      window.allPayments = [
        { id: 'p1', student_id: 's1', amount: 1500, status: 'paid', applied_month: '2026-11', description: 'Tuition' },
        { id: 'p2', student_id: 's2', amount: 1500, status: 'pending', applied_month: '2026-11', description: 'Tuition' },
      ];
      return {
        inactiveStatus: window.getStudentPaymentStatus(inactive, 10, 2026),
        inactiveCollected: window.collectMonthlyTuitionRevenue(10, 2026, [inactive]),
        pendingStatus: window.getStudentPaymentStatus(pending, 10, 2026),
        pendingCollected: window.collectMonthlyTuitionRevenue(10, 2026, [pending]),
      };
    });

    expect(result.inactiveStatus).toBe('No Fee Required');
    expect(result.inactiveCollected).toBe(0);
    expect(result.pendingStatus).toBe('Pending');
    expect(result.pendingCollected).toBe(0);
  });

  test('past unpaid month is Overdue, future unpaid month is Pending', async ({ page }) => {
    await page.goto('/lms/index.html');
    await page.waitForLoadState('domcontentloaded');

    const result = await page.evaluate(() => {
      const s = {
        id: 's1', name: 'Unpaid', status: 'active', monthly_fee: 1500,
        enrollment_date: '2026-01-01', due_date: '1',
        status_history: [{ status: 'active', effective_month: '2026-01' }],
      };
      window.allPayments = [];
      return {
        past: window.getStudentPaymentStatus(s, 10, 2026),
        future: window.getStudentPaymentStatus(s, 1, 2027),
      };
    });

    expect(result.past).toBe('Overdue');
    expect(result.future).toBe('Pending');
  });
});
