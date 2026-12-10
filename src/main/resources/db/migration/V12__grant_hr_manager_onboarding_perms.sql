-- ============================================================================
-- V12: Grant HR_MANAGER Onboarding Submodule Permissions
-- ============================================================================

INSERT INTO role_permissions (role_id, permission_id, created_at)
SELECT r.id, p.id, CURRENT_TIMESTAMP
FROM roles r
CROSS JOIN permissions p
WHERE r.code = 'HR_MANAGER'
  AND p.category = 'ONBOARDING'
  AND p.code IN (
    'onboarding.dashboard.view',
    'onboarding.hires.view',
    'onboarding.hires.create',
    'onboarding.hires.edit',
    'onboarding.hires.assign',
    'onboarding.hires.approve',
    'onboarding.documents.view',
    'onboarding.documents.create',
    'onboarding.documents.approve',
    'onboarding.documents.reject',
    'onboarding.agreements.view',
    'onboarding.agreements.create',
    'onboarding.agreements.assign',
    'onboarding.tasks.view',
    'onboarding.tasks.manage',
    'onboarding.tasks.create',
    'onboarding.tasks.edit',
    'onboarding.tasks.assign',
    'onboarding.tasks.approve',
    'onboarding.it.view',
    'onboarding.it.create',
    'onboarding.it.edit',
    'onboarding.it.assign',
    'onboarding.orientation.view',
    'onboarding.orientation.create',
    'onboarding.orientation.edit',
    'onboarding.orientation.assign',
    'onboarding.reports.view',
    'onboarding.reports.export'
  )
  AND NOT EXISTS (
    SELECT 1 FROM role_permissions rp WHERE rp.role_id = r.id AND rp.permission_id = p.id
  );
