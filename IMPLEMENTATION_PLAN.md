# ChessKidoo Academy - CEO Performance & Center/Staff Management Implementation Plan

## Executive Summary

**Current State:**
- Students in `students` table with coach_id, rating, level, attendance, homework
- Coaches in `profiles` table (role='coach') with name, salary, specialization
- CEO Dashboard shows aggregate stats (students, coaches, revenue, charts)
- No centers, no staff/departments table, no center-wise grouping

**Target State:**
- 3 Centers (Erode, Bhavani, Online) with full CRUD
- Staff/Employee table with departments (configurable by CEO)
- Coach performance: attendance + homework + admin feedback
- Student performance: attendance + rating + homework + fee compliance
- Unified CEO Performance section with center-wise + coach + student views
- Employee ID auto-increment (EMP-001)

---

## Phase 1 — Database Schema (Supabase Migrations)

### Migration 014: Centers, Departments, Staff Tables

```sql
-- supabase/migrations/014_centers_departments_staff.sql

-- 1. CENTERS TABLE
CREATE TABLE IF NOT EXISTS public.centers (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name            TEXT NOT NULL UNIQUE,           -- 'Erode', 'Bhavani', 'Online'
  code            TEXT NOT NULL UNIQUE,           -- 'ERO', 'BHA', 'ONL'
  city            TEXT,
  address         TEXT,
  phone           TEXT,
  email           TEXT,
  manager_id      TEXT,                           -- FK to staff.id (center head)
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  description     TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed initial centers
INSERT INTO public.centers (name, code, city, status) VALUES
  ('Erode', 'ERO', 'Erode', 'active'),
  ('Bhavani', 'BHA', 'Bhavani', 'active'),
  ('Online', 'ONL', 'Online', 'active')
ON CONFLICT (name) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_centers_status ON public.centers(status);
CREATE INDEX IF NOT EXISTS idx_centers_manager ON public.centers(manager_id);

-- RLS
ALTER TABLE public.centers ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='centers' AND policyname='portal_all_access') THEN
    CREATE POLICY portal_all_access ON public.centers FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.centers TO anon, authenticated;

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_centers_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_centers_updated_at ON public.centers;
CREATE TRIGGER trg_centers_updated_at BEFORE UPDATE ON public.centers FOR EACH ROW EXECUTE PROCEDURE public.set_centers_updated_at();


-- 2. DEPARTMENTS TABLE (Configurable by CEO)
CREATE TABLE IF NOT EXISTS public.departments (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  name            TEXT NOT NULL UNIQUE,           -- 'Development', 'Social Media', 'Marketing', 'HR', 'Finance'
  code            TEXT NOT NULL UNIQUE,           -- 'DEV', 'SMM', 'MKT', 'HR', 'FIN'
  description     TEXT,
  head_id         TEXT,                           -- FK to staff.id (department head)
  status          TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  sort_order      INTEGER DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Seed default departments
INSERT INTO public.departments (name, code, description, sort_order) VALUES
  ('Development', 'DEV', 'Software development team', 1),
  ('Social Media', 'SMM', 'Social media & content team', 2),
  ('Marketing', 'MKT', 'Marketing & promotions', 3),
  ('Human Resources', 'HR', 'HR & administration', 4),
  ('Finance', 'FIN', 'Finance & accounting', 5),
  ('Coaching', 'COA', 'Chess coaches & trainers', 6)
ON CONFLICT (name) DO NOTHING;

-- Indexes
CREATE INDEX IF NOT EXISTS idx_departments_status ON public.departments(status);
CREATE INDEX IF NOT EXISTS idx_departments_head ON public.departments(head_id);

-- RLS
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='departments' AND policyname='portal_all_access') THEN
    CREATE POLICY portal_all_access ON public.departments FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.departments TO anon, authenticated;

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_departments_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at BEFORE UPDATE ON public.departments FOR EACH ROW EXECUTE PROCEDURE public.set_departments_updated_at();


-- 3. STAFF TABLE (All employees including coaches)
CREATE TABLE IF NOT EXISTS public.staff (
  id                  TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  employee_id         TEXT NOT NULL UNIQUE,       -- Auto: EMP-001, EMP-002...
  full_name           TEXT NOT NULL,
  email               TEXT,
  phone               TEXT,
  department_id       TEXT REFERENCES public.departments(id) ON DELETE SET NULL,
  role                TEXT NOT NULL,              -- 'coach', 'developer', 'marketer', 'hr', 'admin', etc.
  designation         TEXT,                       -- 'Senior Coach', 'Full Stack Developer', etc.
  salary              NUMERIC DEFAULT 0,          -- Monthly salary
  salary_type         TEXT DEFAULT 'fixed' CHECK (salary_type IN ('fixed', 'hourly', 'commission')),
  join_date           DATE DEFAULT CURRENT_DATE,
  status              TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'on_leave', 'terminated')),
  center_id           TEXT REFERENCES public.centers(id) ON DELETE SET NULL,  -- Coach's assigned center
  coach_profile_id    TEXT,                       -- Link to profiles table (for coaches)
  emergency_contact   TEXT,
  address             TEXT,
  bank_account        TEXT,
  pan_number          TEXT,
  aadhar_number       TEXT,
  notes               TEXT,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_staff_employee_id ON public.staff(employee_id);
CREATE INDEX IF NOT EXISTS idx_staff_department ON public.staff(department_id);
CREATE INDEX IF NOT EXISTS idx_staff_center ON public.staff(center_id);
CREATE INDEX IF NOT EXISTS idx_staff_status ON public.staff(status);
CREATE INDEX IF NOT EXISTS idx_staff_role ON public.staff(role);
CREATE INDEX IF NOT EXISTS idx_staff_coach_profile ON public.staff(coach_profile_id);

-- Employee ID sequence function
CREATE OR REPLACE FUNCTION public.generate_employee_id() RETURNS TEXT LANGUAGE plpgsql AS $$
DECLARE
  max_num INTEGER;
  new_id TEXT;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(employee_id FROM 'EMP-(\d+)') AS INTEGER)), 0)
  INTO max_num
  FROM public.staff
  WHERE employee_id LIKE 'EMP-%';
  
  new_id := 'EMP-' || LPAD((max_num + 1)::TEXT, 3, '0');
  RETURN new_id;
END; $$;

-- Trigger to auto-generate employee_id on insert
CREATE OR REPLACE FUNCTION public.set_staff_employee_id() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.employee_id IS NULL OR NEW.employee_id = '' THEN
    NEW.employee_id := public.generate_employee_id();
  END IF;
  NEW.updated_at := NOW();
  RETURN NEW;
END; $$;

DROP TRIGGER IF EXISTS trg_staff_employee_id ON public.staff;
CREATE TRIGGER trg_staff_employee_id BEFORE INSERT ON public.staff FOR EACH ROW EXECUTE PROCEDURE public.set_staff_employee_id();

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.set_staff_updated_at() RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END; $$;
DROP TRIGGER IF EXISTS trg_staff_updated_at ON public.staff;
CREATE TRIGGER trg_staff_updated_at BEFORE UPDATE ON public.staff FOR EACH ROW EXECUTE PROCEDURE public.set_staff_updated_at();

-- RLS
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='staff' AND policyname='portal_all_access') THEN
    CREATE POLICY portal_all_access ON public.staff FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.staff TO anon, authenticated;


-- 4. COACH FEEDBACK TABLE (Admin feedback on coaches)
CREATE TABLE IF NOT EXISTS public.coach_feedback (
  id              TEXT PRIMARY KEY DEFAULT gen_random_uuid()::text,
  coach_id        TEXT NOT NULL,                  -- FK to staff.id (coach)
  admin_id        TEXT,                           -- Who gave feedback
  rating          INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),  -- 1-5 scale
  category        TEXT,                           -- 'teaching', 'communication', 'punctuality', 'engagement'
  feedback_text   TEXT,
  month           TEXT NOT NULL,                  -- YYYY-MM format
  created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_coach_feedback_coach_month ON public.coach_feedback(coach_id, month);
CREATE INDEX IF NOT EXISTS idx_coach_feedback_coach ON public.coach_feedback(coach_id);

ALTER TABLE public.coach_feedback ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE schemaname='public' AND tablename='coach_feedback' AND policyname='portal_all_access') THEN
    CREATE POLICY portal_all_access ON public.coach_feedback FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);
  END IF;
END $$;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.coach_feedback TO anon, authenticated;


-- 5. ADD center_id TO STUDENTS TABLE
ALTER TABLE public.students ADD COLUMN IF NOT EXISTS center_id TEXT REFERENCES public.centers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_students_center ON public.students(center_id);

-- 6. ADD center_id TO PROFILES TABLE (for coaches)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS center_id TEXT REFERENCES public.centers(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS idx_profiles_center ON public.profiles(center_id);

NOTIFY pgrst, 'reload schema';
```

---

## Phase 2 — Edge Functions (API Layer)

### 2.1 Centers API
**File:** `supabase/functions/centers/index.ts`

```typescript
// CRUD for centers
// GET    /api/centers           -> List all centers
// GET    /api/centers?id=xxx    -> Get single center
// POST   /api/centers           -> Create center
// PUT    /api/centers?id=xxx    -> Update center
// DELETE /api/centers?id=xxx    -> Delete center (soft delete: status='inactive')
```

### 2.2 Departments API
**File:** `supabase/functions/departments/index.ts`

```typescript
// CRUD for departments (configurable by CEO)
// GET    /api/departments
// POST   /api/departments
// PUT    /api/departments?id=xxx
// DELETE /api/departments?id=xxx
```

### 2.3 Staff API
**File:** `supabase/functions/staff/index.ts`

```typescript
// CRUD for staff/employees
// GET    /api/staff                    -> List all staff (with filters: department_id, center_id, role, status)
// GET    /api/staff?id=xxx             -> Get single staff
// POST   /api/staff                    -> Create staff (auto-generates EMP-XXX)
// PUT    /api/staff?id=xxx             -> Update staff
// DELETE /api/staff?id=xxx             -> Soft delete (status='terminated')
// GET    /api/staff?coach=true         -> List only coaches (role='coach')
```

### 2.4 Coach Feedback API
**File:** `supabase/functions/coach-feedback/index.ts`

```typescript
// Admin feedback on coaches
// GET    /api/coach-feedback?coach_id=xxx&month=2026-01
// POST   /api/coach-feedback           -> Add feedback
// PUT    /api/coach-feedback?id=xxx    -> Update feedback
```

### 2.5 Performance Calculation API
**File:** `supabase/functions/performance/index.ts`

```typescript
// Unified performance endpoint for CEO dashboard
// GET /api/performance?type=center|coach|student&center_id=xxx&month=2026-01

// Returns:
// - Center-wise: students, coaches, revenue, attendance, top performers
// - Coach-wise: attendance rate, homework completion, admin feedback avg, student count, revenue
// - Student-wise: attendance, rating, level, homework, fee status
```

---

## Phase 3 — Performance Calculation Logic

### 3.1 Student Performance Metrics (per student)

| Metric | Formula |
|--------|---------|
| **Attendance Rate** | `present_count / total_marked` (last 30 days or selected month) |
| **Rating/ELO** | `students.rating` (current) |
| **Level** | `students.level` (Beginner → Intermediate → Advanced → Elite) |
| **Fee Compliance** | `payment_status === 'Paid'` for current month |
| **Homework Completion** | `completed_assignments / total_assigned` (current month) |
| **Overall Score** | Weighted: Attendance(30%) + Homework(25%) + Rating(20%) + Fee(15%) + Level Progress(10%) |

### 3.2 Coach Performance Metrics (per coach)

| Metric | Formula |
|--------|---------|
| **Attendance Rate** | Avg attendance of coach's students (current month) |
| **Homework Completion** | Avg homework completion of coach's students |
| **Admin Feedback** | Avg rating from `coach_feedback` table (1-5 scale) |
| **Student Count** | Count of active students assigned |
| **Revenue** | Sum of fees from coach's paid students |
| **Retention** | % of students with status='active' |
| **Overall Score** | Weighted: Attendance(25%) + Homework(20%) + Feedback(25%) + Student Count(10%) + Revenue(10%) + Retention(10%) |

### 3.3 Center Performance Metrics (per center)

| Metric | Formula |
|--------|---------|
| **Total Students** | Count where `center_id = center.id` AND status='active' |
| **Total Coaches** | Count where `center_id = center.id` AND role='coach' |
| **Center Revenue** | Sum of all student fees at center |
| **Center Attendance** | Avg attendance across all center students |
| **Top Coach** | Coach with highest performance score at center |
| **Top Student** | Student with highest rating at center |
| **Overall Score** | Weighted aggregate of above |

---

## Phase 4 — Frontend Changes (lms/scripts.js & index.html)

### 4.1 New State Variables (scripts.js)
```javascript
let allCenters = [];
let allDepartments = [];
let allStaff = [];
let allCoachFeedback = [];
let centerPerformanceData = {};
let coachPerformanceData = {};
let studentPerformanceData = {};
window.allCenters = allCenters;
window.allDepartments = allDepartments;
window.allStaff = allStaff;
```

### 4.2 New API Fetch Functions
```javascript
async function fetchCenters()
async function fetchDepartments()
async function fetchStaff(filters = {})
async function fetchCoachFeedback(coachId, month)
async function fetchPerformanceData(type, filters)
async function calculateStudentPerformance(student, month)
async function calculateCoachPerformance(coach, month)
async function calculateCenterPerformance(center, month)
```

### 4.3 CEO Dashboard - Performance Section (New Render Function)
```javascript
function renderCeoPerformanceSection() {
  // Tabs: Overview | Center-wise | Coaches | Students
  // Each tab shows table with sortable columns
  // Overview: KPI cards
  // Center-wise: Table with center metrics
  // Coaches: Table with coach metrics
  // Students: Table with student metrics
}
```

### 4.4 Staff & Departments Page (New Page: ceo-staff)
```javascript
function renderCeoStaffPage() {
  // Two tabs: Departments | Staff
  // Departments: CRUD with staff count
  // Staff: CRUD with department dropdown, center dropdown, role dropdown
  // Employee ID auto-generated (EMP-001)
  // Coach sync: when coach added in staff, also create in profiles table
}
```

### 4.5 Student/Coach Forms - Add Center Dropdown
- Student create/edit modal: Add center dropdown (required)
- Coach create/edit modal: Add center dropdown (required)
- Sync center_id to both students table and profiles table

### 4.6 Helper Functions
```javascript
function getCenterName(centerId)
function getDepartmentName(deptId)
function getStaffName(staffId)
function renderPerformanceTable(data, type)
function exportPerformanceData()
```

---

## Phase 5 — UI/HTML Changes (lms/index.html)

### 5.1 Add Navigation Item (Sidebar)
```html
<!-- In CEO Command Center section -->
<div class="nav-item admin-only ceo-only" id="nav-ceo-staff" onclick="setPage('ceo-staff')">
  <span class="ico">👥</span> Staff & Departments
</div>
```

### 5.2 Add Page Markup
```html
<!-- Staff & Departments Page -->
<div id="page-ceo-staff" class="page admin-only ceo-only">
  <!-- Departments tab + Staff tab with full CRUD modals -->
</div>
```

### 5.3 Add Performance Section to CEO Dashboard
```html
<!-- In page-ceo-dash, after ceo-bottom-row -->
<div class="ceo-performance-section" id="ceo-performance-section">
  <!-- Tabs: Overview | Center-wise | Coaches | Students -->
</div>
```

### 5.4 Center Dropdown in Modals
- Add `<select id="student-center">` in student modal
- Add `<select id="coach-center">` in coach modal

---

## Phase 6 — Styles (lms/styles.css)

### 6.1 Performance Section Styles
- Table styling for center/coach/student performance
- KPI cards for overview
- Badge colors for performance levels (Excellent/Good/Average/Needs Improvement)
- Responsive tables with horizontal scroll on mobile

### 6.2 Staff Page Styles
- Department cards with staff count
- Staff table with department/center/role badges
- Modal forms for CRUD operations

---

## Phase 7 — Implementation Order

| Step | Task | Effort | Dependencies |
|------|------|--------|--------------|
| 1 | Create migration 014 (centers, departments, staff, coach_feedback, center_id on students/profiles) | Low | - |
| 2 | Run migration in Supabase | Low | 1 |
| 3 | Create 4 edge functions (centers, departments, staff, coach-feedback) | Medium | 2 |
| 4 | Create performance calculation edge function | Medium | 2 |
| 5 | Add state variables & fetch functions in scripts.js | Low | 3,4 |
| 6 | Build CEO Performance section (renderCeoPerformanceSection) | Medium | 5 |
| 7 | Build Staff & Departments page (renderCeoStaffPage) | Medium | 5 |
| 8 | Add center_id to student/coach create/edit forms | Low | 5 |
| 9 | Add navigation + page HTML in index.html | Low | 6,7 |
| 10 | Add CSS styles | Low | 6,7,9 |
| 11 | Test end-to-end: centers CRUD, staff CRUD, performance calculations | Medium | All |
| 12 | Backfill existing students/coaches with center_id (default to 'Online') | Low | 2 |

---

## Data Backfill Strategy

### For Existing Students
```sql
-- Default all existing students to 'Online' center
UPDATE public.students 
SET center_id = (SELECT id FROM public.centers WHERE code = 'ONL')
WHERE center_id IS NULL;
```

### For Existing Coaches (Profiles)
```sql
-- Default all existing coaches to 'Online' center
UPDATE public.profiles 
SET center_id = (SELECT id FROM public.centers WHERE code = 'ONL')
WHERE role = 'coach' AND center_id IS NULL;

-- Also create staff records for existing coaches
INSERT INTO public.staff (full_name, email, phone, department_id, role, designation, salary, join_date, center_id, coach_profile_id, status)
SELECT 
  p.full_name, p.email, p.phone,
  (SELECT id FROM public.departments WHERE code = 'COA'),
  'coach', 'Chess Coach', 
  COALESCE(p.salary, 0),  -- if salary column exists
  p.created_at::date,
  (SELECT id FROM public.centers WHERE code = 'ONL'),
  p.id,
  'active'
FROM public.profiles p
WHERE p.role = 'coach'
  AND NOT EXISTS (SELECT 1 FROM public.staff s WHERE s.coach_profile_id = p.id)
ON CONFLICT DO NOTHING;
```

---

## API Endpoints Summary

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/centers` | GET, POST | List/Create centers |
| `/api/centers?id=` | GET, PUT, DELETE | Single center CRUD |
| `/api/departments` | GET, POST | List/Create departments |
| `/api/departments?id=` | GET, PUT, DELETE | Single department CRUD |
| `/api/staff` | GET, POST | List/Create staff (filters: department_id, center_id, role, status) |
| `/api/staff?id=` | GET, PUT, DELETE | Single staff CRUD |
| `/api/coach-feedback` | GET, POST | Coach feedback CRUD |
| `/api/performance?type=center\|coach\|student` | GET | Performance data for CEO dashboard |

---

## Performance Calculation Weights (Configurable)

```javascript
const PERFORMANCE_WEIGHTS = {
  student: {
    attendance: 0.30,
    homework: 0.25,
    rating: 0.20,
    feeCompliance: 0.15,
    levelProgress: 0.10
  },
  coach: {
    attendance: 0.25,
    homework: 0.20,
    adminFeedback: 0.25,
    studentCount: 0.10,
    revenue: 0.10,
    retention: 0.10
  },
  center: {
    studentCount: 0.20,
    coachCount: 0.10,
    revenue: 0.25,
    attendance: 0.20,
    topPerformers: 0.15,
    retention: 0.10
  }
};
```

---

## Testing Checklist

- [ ] Centers: Create Erode, Bhavani, Online - verify CRUD
- [ ] Departments: Create custom departments - verify CEO can add/edit/delete
- [ ] Staff: Add employee - verify EMP-001 auto-generation
- [ ] Staff: Add coach - verify sync to profiles table
- [ ] Students: Assign to center - verify center_id saved
- [ ] Coaches: Assign to center - verify center_id saved in profiles & staff
- [ ] Performance: Coach - verify attendance + homework + feedback calculation
- [ ] Performance: Student - verify all 5 metrics calculation
- [ ] Performance: Center - verify aggregate metrics
- [ ] CEO Dashboard: Performance section loads with tabs
- [ ] CEO Dashboard: Center-wise table shows correct data
- [ ] CEO Dashboard: Coach table sortable by metrics
- [ ] CEO Dashboard: Student table sortable by metrics
- [ ] Staff page: Department CRUD works
- [ ] Staff page: Staff CRUD with department/center/role dropdowns
- [ ] Export: Performance data exports to CSV/Excel
- [ ] Existing data: Backfilled correctly without data loss

---

## Rollback Plan

If issues arise:
1. Migration 014 is additive (new tables, nullable columns) - safe to run
2. To rollback: Drop new tables, remove center_id columns
3. Edge functions can be deleted from Supabase dashboard
4. Frontend changes are additive - comment out new page/section if needed

---

## Notes

1. **Coach Dual Storage**: Coaches exist in both `profiles` (for auth/portal) and `staff` (for HR/performance). Sync on create/update.
2. **Center Assignment**: Students assigned to ONE center only. Coaches can be assigned to one center (their primary location).
3. **Department Configurability**: CEO can add/edit/delete departments. Default 6 seeded.
4. **Employee ID**: Auto-increment EMP-001, EMP-002... via trigger function.
5. **Performance Month**: All calculations default to current month, filterable by month parameter.
6. **Admin Feedback**: Separate table for CEO/admin to rate coaches monthly (1-5 scale, categories).
7. **No Breaking Changes**: All new columns nullable, existing functionality preserved.