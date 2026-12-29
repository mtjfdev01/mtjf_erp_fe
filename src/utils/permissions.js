/**
 * Permission utility functions for checking user permissions
 * Based on the permission structure: department.module.action
 */

/**
 * Check if user is super admin
 * @param {Object} permissions - User permissions object
 * @returns {boolean} - Whether user is super admin
 */
export const isSuperAdmin = (permissions) => {
  if (!permissions) return false;
  return (
    permissions.super_admin === true ||
    (permissions.super_admin &&
      typeof permissions.super_admin === 'object' &&
      permissions.super_admin.super_admin === true)
  );
};

/**
 * Program department manager (Consider / Recommendation / forward to CEO).
 * True when:
 * - super_admin, or
 * - permissions.program_manager flag, or
 * - user role is manager / assistant_manager / dept_head in department `program`
 */
export const isProgramDepartmentManager = (permissions, user) => {
  if (isSuperAdmin(permissions)) return true;
  const dept = String(user?.department || '').toLowerCase();
  if (dept !== 'program') return false;
  if (permissions?.program_manager === true) return true;
  const role = String(user?.role || '').toLowerCase();
  return (
    role === 'manager' ||
    role === 'assistant_manager' ||
    role === 'dept_head'
  );
};

/** Health department manager — recommendation / close for skipped Health cases. */
export const isHealthDepartmentManager = (permissions, user) => {
  if (isSuperAdmin(permissions)) return true;
  const dept = String(user?.department || '').toLowerCase();
  if (dept !== 'health') return false;
  const role = String(user?.role || '').toLowerCase();
  return (
    role === 'manager' ||
    role === 'assistant_manager' ||
    role === 'dept_head'
  );
};

export const isHealthAssignmentSkipped = (app) =>
  !!app?.verification_checklist?._assignment_skipped_at_consideration;

/**
 * Aid program scope from user department (frontend API filter).
 * - health department → only `health` applications
 * - program / others / super_admin → null (all programs, current behavior)
 */
export const getAidScopedProgram = (user, permissions) => {
  if (isSuperAdmin(permissions)) return null;
  const dept = String(user?.department || '').toLowerCase();
  if (dept === 'health') return 'health';
  return null;
};

/** Program department still hides unassigned Health cases on the API; assigned Health cases remain visible. */
export const programDepartmentHidesHealthAid = (user, permissions) => {
  if (isSuperAdmin(permissions)) return false;
  return String(user?.department || '').toLowerCase() === 'program';
};

export const filterAidProgramOptionsForUser = (
  options = [],
  user,
  permissions,
) => {
  const scoped = getAidScopedProgram(user, permissions);
  if (scoped) return options.filter((o) => o.value === scoped);
  return options;
};

/**
 * Merge department program scope into list/overview API params.
 * Does not override when already scoped; forces health for health users.
 */
export const withAidProgramApiFilter = (
  params = {},
  user,
  permissions,
  { key = 'requested_aid_type' } = {},
) => {
  const scoped = getAidScopedProgram(user, permissions);
  if (!scoped) return { ...params };
  return { ...params, [key]: scoped };
};

/**
 * Check if user has a specific permission
 * @param {Object} permissions - User permissions object
 * @param {string} department - Department name
 * @param {string} module - Module name
 * @param {string} action - Action name (view, create, update, delete, list_view)
 * @returns {boolean} - Whether user has the permission
 */
export const hasPermission = (permissions, department, module, action) => {
  if (!permissions || !department || !module || !action) {
    return false;
  }

  if (isSuperAdmin(permissions)) {
    return true;
  }

  if (permissions[department]?.[module]?.[action] === true) {
    return true;
  }

  // My To-Dos: new todos.dms_todos.* also accepts legacy fund_raising.dms_todos.*
  if (department === 'todos' && module === 'dms_todos') {
    return permissions.fund_raising?.dms_todos?.[action] === true;
  }

  // Aid Overview / Applications / Drafts / Verification / Disbursements / Beneficiaries
  if (
    (module === 'aid_people' ||
      module === 'aid_applications' ||
      module === 'aid_drafts' ||
      module === 'aid_verification' ||
      module === 'aid_disbursements' ||
      module === 'aid_overview' ||
      module === 'aid_audit') &&
    (department === 'program' || department === 'fund_raising')
  ) {
    const other =
      department === 'program' ? 'fund_raising' : 'program';
    if (permissions[other]?.[module]?.[action] === true) return true;

    // Soft-migrate: verification used to live under aid_applications
    if (module === 'aid_verification') {
      const apps =
        permissions.program?.aid_applications ||
        permissions.fund_raising?.aid_applications;
      if (action === 'list_view' || action === 'view') {
        return (
          apps?.list_view === true ||
          apps?.view === true ||
          apps?.update === true ||
          apps?.bulk_verify === true
        );
      }
      if (action === 'update') return apps?.update === true;
      if (action === 'bulk_verify') {
        return apps?.bulk_verify === true || apps?.update === true;
      }
    }

    // Soft-migrate: drafts used to use aid_applications.create / approve_draft
    if (module === 'aid_drafts') {
      const apps =
        permissions.program?.aid_applications ||
        permissions.fund_raising?.aid_applications;
      if (action === 'list_view' || action === 'view') {
        return (
          apps?.list_view === true ||
          apps?.view === true ||
          apps?.create === true ||
          apps?.approve_draft === true
        );
      }
      if (action === 'create' || action === 'update') {
        return apps?.create === true || apps?.update === true;
      }
      if (action === 'approve_draft') return apps?.approve_draft === true;
    }

    // Soft-migrate: disbursements used to use aid_applications.deliver
    if (module === 'aid_disbursements') {
      const apps =
        permissions.program?.aid_applications ||
        permissions.fund_raising?.aid_applications;
      if (action === 'list_view' || action === 'view') {
        return apps?.deliver === true || apps?.list_view === true || apps?.view === true;
      }
      if (action === 'deliver' || action === 'create' || action === 'update') {
        return apps?.deliver === true;
      }
    }
  }

  return false;
};

/**
 * Aid Overview / Applications / Drafts / Verification / Beneficiaries — program.aid_* (primary) or fund_raising.aid_* (legacy).
 */
export const hasAidPermission = (permissions, module, action) =>
  hasPermission(permissions, 'program', module, action) ||
  hasPermission(permissions, 'fund_raising', module, action);

/**
 * Check if user has any permission for a specific module
 * @param {Object} permissions - User permissions object
 * @param {string} department - Department name
 * @param {string} module - Module name
 * @returns {boolean} - Whether user has any permission for the module
 */
export const hasModuleAccess = (permissions, department, module) => {
  if (!permissions || !department || !module) {
    return false;
  }
  
  const modulePermissions = permissions[department]?.[module];
  if (!modulePermissions) {
    return false;
  }
  
  // Check if user has any permission (view, create, update, delete, list_view)
  return Object.values(modulePermissions).some(permission => permission === true);
};

/**
 * Check if user has access to a department
 * @param {Object} permissions - User permissions object
 * @param {string} department - Department name
 * @returns {boolean} - Whether user has access to the department
 */
export const hasDepartmentAccess = (permissions, department) => {
  if (!permissions || !department) {
    return false;
  }
  
  const departmentPermissions = permissions[department];
  if (!departmentPermissions) {
    return false;
  }
  
  // Check if department has any modules with permissions
  return Object.keys(departmentPermissions).length > 0;
};

/**
 * Same gates as GET /dashboard/fundraising-overview.
 * Used for sidebar + page access to Fundraising Dashboard.
 */
export const canAccessFundraisingDashboard = (permissions, user = null) => {
  if (!permissions && !user) return false;
  if (isSuperAdmin(permissions)) return true;
  if (
    permissions?.fund_raising_manager === true ||
    permissions?.fund_raising?.manager === true ||
    String(user?.role || '').toLowerCase() === 'fund_raising_manager'
  ) {
    return true;
  }
  if (
    permissions?.fund_raising?.dashboard?.view === true ||
    permissions?.fund_raising?.dashboard?.list_view === true
  ) {
    return true;
  }
  // Legacy / alternate key accepted by the API guard
  if (
    permissions?.dms?.dashboard?.view === true ||
    permissions?.dms?.dashboard?.list_view === true
  ) {
    return true;
  }
  return false;
};

/**
 * Check if user has list_view permission for a module (for sidebar display)
 * @param {Object} permissions - User permissions object
 * @param {string} department - Department name
 * @param {string} module - Module name
 * @returns {boolean} - Whether user can see the module in sidebar
 */
export const canViewModule = (permissions, department, module) => {
  if (!permissions || !department || !module) {
    return false;
  }

  // Super admin: full sidebar access (incl. Role Creation / permission_roles)
  if (isSuperAdmin(permissions)) {
    return true;
  }

  // Fundraising Dashboard — do not grant via generic FR-manager fallthrough alone
  // without going through the same gates as the API (includes FR manager).
  if (department === 'fund_raising' && module === 'dashboard') {
    return canAccessFundraisingDashboard(permissions);
  }

  // Sensitive FR modules: explicit permission only (no blanket FR-manager / donor-update fallthrough)
  if (department === 'fund_raising' && module === 'donor_merges') {
    return canAccessDonorMergesModule(permissions);
  }
  if (department === 'fund_raising' && module === 'reconciliation') {
    return canAccessBankReconciliationModule(permissions);
  }
  if (department === 'fund_raising' && module === 'reconciliation_workbench') {
    return canAccessReconciliationWorkbench(permissions);
  }
  if (department === 'fund_raising' && module === 'reconciliation_desk') {
    return canAccessReconciliationDeskModule(permissions);
  }

  if (
    department === 'fund_raising' &&
    (permissions.fund_raising_manager === true ||
      permissions.fund_raising?.manager === true)
  ) {
    return true;
  }

  // Software Assignments — explicit flags or user-admin update rights
  if (department === 'admin' && module === 'software_assignments') {
    const mod = permissions.admin?.software_assignments;
    if (mod?.view === true || mod?.list_view === true || mod?.update === true) {
      return true;
    }
    if (
      permissions.admin?.users?.update === true ||
      permissions.users?.update === true
    ) {
      return true;
    }
    return false;
  }

  // Role Creation / permission roles (admin.permission_roles or permissions.manage)
  if (department === 'admin' && module === 'permission_roles') {
    const mod = permissions.admin?.permission_roles;
    if (mod?.view === true || mod?.list_view === true) return true;
    const manage = permissions.permissions?.manage;
    if (manage?.view === true || manage?.list_view === true) return true;
    return false;
  }

  // Integration API keys (Ask Clinic, etc.) — staff managers + super admin
  if (department === 'admin' && module === 'api_keys') {
    if (
      permissions.program_manager === true ||
      permissions.fund_raising_manager === true ||
      permissions.fund_raising?.manager === true
    ) {
      return true;
    }
    return false;
  }

  // Operational Queries: top-level section (or legacy under fund_raising);
  // also visible to anyone who can view/update donation boxes.
  if (
    (department === 'operational_queries' || department === 'fund_raising') &&
    module === 'operational_queries'
  ) {
    if (
      permissions.fund_raising_manager === true ||
      permissions.fund_raising?.manager === true
    ) {
      return true;
    }
    const own =
      permissions.operational_queries?.operational_queries ||
      permissions.fund_raising?.operational_queries;
    if (own?.view === true || own?.list_view === true) return true;
    const box = permissions.fund_raising?.donation_box;
    return box?.view === true || box?.list_view === true || box?.update === true;
  }

  // My To-Dos: independent `todos` section; accept new + legacy fund_raising.dms_todos
  if (department === 'todos' && module === 'dms_todos') {
    if (
      permissions.fund_raising_manager === true ||
      permissions.fund_raising?.manager === true
    ) {
      return true;
    }
    const next = permissions.todos?.dms_todos;
    if (next?.view === true || next?.list_view === true) return true;
    const legacy = permissions.fund_raising?.dms_todos;
    return legacy?.view === true || legacy?.list_view === true;
  }

  // Aid Overview / Applications / Drafts / Verification / Disbursements / Beneficiaries / Audit
  if (
    (department === 'program' || department === 'fund_raising') &&
    (module === 'aid_people' ||
      module === 'aid_applications' ||
      module === 'aid_drafts' ||
      module === 'aid_verification' ||
      module === 'aid_disbursements' ||
      module === 'aid_overview' ||
      module === 'aid_audit')
  ) {
    // Aid audit is intentionally permission-only (no manager role bypass).
    if (module === 'aid_audit') {
      const next = permissions.program?.aid_audit;
      const legacy = permissions.fund_raising?.aid_audit;
      return (
        next?.view === true ||
        next?.list_view === true ||
        legacy?.view === true ||
        legacy?.list_view === true
      );
    }
    if (
      permissions.program_manager === true ||
      permissions.fund_raising_manager === true ||
      permissions.fund_raising?.manager === true
    ) {
      return true;
    }
    const next = permissions.program?.[module];
    const legacy = permissions.fund_raising?.[module];
    if (next?.view === true || next?.list_view === true) return true;
    if (legacy?.view === true || legacy?.list_view === true) return true;
    if (module === 'aid_applications') {
      if (
        next?.ceo_approve === true ||
        next?.deliver === true ||
        next?.create === true
      ) {
        return true;
      }
      if (
        legacy?.ceo_approve === true ||
        legacy?.deliver === true ||
        legacy?.create === true
      ) {
        return true;
      }
    }
    if (module === 'aid_drafts') {
      if (
        next?.create === true ||
        next?.update === true ||
        next?.approve_draft === true
      ) {
        return true;
      }
      if (
        legacy?.create === true ||
        legacy?.update === true ||
        legacy?.approve_draft === true
      ) {
        return true;
      }
      const apps =
        permissions.program?.aid_applications ||
        permissions.fund_raising?.aid_applications;
      if (
        apps?.create === true ||
        apps?.approve_draft === true ||
        apps?.list_view === true
      ) {
        return true;
      }
    }
    if (module === 'aid_verification') {
      if (next?.update === true || next?.bulk_verify === true) return true;
      if (legacy?.update === true || legacy?.bulk_verify === true) return true;
      // Soft-migrate: older roles only had aid_applications verify flags
      const apps =
        permissions.program?.aid_applications ||
        permissions.fund_raising?.aid_applications;
      if (
        apps?.list_view === true ||
        apps?.view === true ||
        apps?.update === true ||
        apps?.bulk_verify === true
      ) {
        return true;
      }
    }
    if (module === 'aid_disbursements') {
      if (
        next?.deliver === true ||
        next?.create === true ||
        next?.update === true
      ) {
        return true;
      }
      if (
        legacy?.deliver === true ||
        legacy?.create === true ||
        legacy?.update === true
      ) {
        return true;
      }
      const apps =
        permissions.program?.aid_applications ||
        permissions.fund_raising?.aid_applications;
      if (apps?.deliver === true) return true;
    }
    return false;
  }

  // Recurring reminder logs: own flags, or recurring donations list/view
  if (department === 'fund_raising' && module === 'recurring_reminder_logs') {
    const fr = permissions[department];
    if (!fr) return false;
    const specific = fr.recurring_reminder_logs;
    if (specific?.view === true || specific?.list_view === true) return true;
    const recurring = fr.recurring_donations;
    return recurring?.view === true || recurring?.list_view === true;
  }

  // Individual → CSR conversion: own flags, or donor/CSR create-update rights
  if (department === 'fund_raising' && module === 'donor_csr_migrations') {
    const fr = permissions[department];
    if (!fr) return false;
    const specific = fr.donor_csr_migrations;
    if (specific?.view === true || specific?.list_view === true) return true;
    if (permissions.fund_raising_manager === true) return true;
    return (
      fr.donors?.update === true ||
      fr.online_donors?.update === true ||
      fr.offline_donors?.update === true ||
      fr.organizations?.create === true ||
      fr.organizations?.update === true
    );
  }

  // CSR donors / CSR POCs share access in sidebar when either submodule is granted
  if (
    department === 'fund_raising' &&
    (module === 'organizations' || module === 'csr_pocs')
  ) {
    const fr = permissions[department];
    if (!fr) return false;
    const specific = fr[module];
    if (specific?.view === true || specific?.list_view === true) return true;
    const siblingKey = module === 'organizations' ? 'csr_pocs' : 'organizations';
    const sibling = fr[siblingKey];
    return sibling?.view === true || sibling?.list_view === true;
  }

  // Unified donors (fund_raising): allow sidebar if new or legacy donor module flags exist
  if (department === 'fund_raising' && (module === 'donors' || module === 'online_donors' || module === 'offline_donors')) {
    const fr = permissions[department];
    if (!fr) return false;
    const specific = fr[module];
    if (specific?.view === true || specific?.list_view === true) return true;
    // Legacy unified `donors` grants both online and offline sidebar items
    if (module !== 'donors') {
      const donors = fr.donors;
      if (donors?.view === true || donors?.list_view === true) return true;
    }
    if (module === 'donors') {
      const online = fr.online_donors;
      const offline = fr.offline_donors;
      return (
        online?.view === true ||
        online?.list_view === true ||
        offline?.view === true ||
        offline?.list_view === true
      );
    }
    return false;
  }

  // Communication sidebar section uses id `email_templates` but permissions live under `communication`
  if (department === 'email_templates') {
    const comm = permissions.communication;
    if (!comm) return false;
    const modulePermissions = comm[module];
    if (!modulePermissions) return false;
    return modulePermissions.view === true || modulePermissions.list_view === true;
  }

  const modulePermissions = permissions[department]?.[module];
  if (!modulePermissions) {
    return false;
  }

  // User can view module if they have view or list_view permission
  return modulePermissions.view === true || modulePermissions.list_view === true;
};

/**
 * True if fund_raising donor permissions grant `action` (unified `donors` or legacy online/offline donor keys).
 */
export const fundRaisingDonorsHas = (permissions, action) => {
  if (!permissions?.fund_raising || !action) {
    return false;
  }
  const fr = permissions.fund_raising;
  return (
    fr.donors?.[action] === true ||
    fr.online_donors?.[action] === true ||
    fr.offline_donors?.[action] === true
  );
};

/**
 * True if CSR Donor (organizations) or CSR POC permissions grant `action`.
 */
export const fundRaisingOrganizationsOrPocsHas = (permissions, action) => {
  if (!permissions?.fund_raising || !action) {
    return false;
  }
  const fr = permissions.fund_raising;
  return (
    fr.organizations?.[action] === true || fr.csr_pocs?.[action] === true
  );
};

/**
 * Get all modules user has access to in a department
 * @param {Object} permissions - User permissions object
 * @param {string} department - Department name
 * @returns {Array} - Array of module names user can access
 */
export const getAccessibleModules = (permissions, department) => {
  if (!permissions || !department) {
    return [];
  }
  
  const departmentPermissions = permissions[department];
  if (!departmentPermissions) {
    return [];
  }
  
  return Object.keys(departmentPermissions).filter(module => 
    hasModuleAccess(permissions, department, module)
  );
};

/**
 * Get user's permissions for a specific module
 * @param {Object} permissions - User permissions object
 * @param {string} department - Department name
 * @param {string} module - Module name
 */
export const getModulePermissions = (permissions, department, module) => {
  if (!permissions || !department || !module) {
    return {
      view: false,
      create: false,
      update: false,
      delete: false,
      list_view: false
    };
  }

 const modulePermissions = permissions[department]?.[module] || {};
  
  return {
    view: modulePermissions.view === true,
    create: modulePermissions.create === true,
    update: modulePermissions.update === true,
    delete: modulePermissions.delete === true,
    list_view: modulePermissions.list_view === true
  };
};

/**
 * Check if a user has a specific permission using dot-notation path
 * Supports both nested paths (e.g., 'fund_raising.donations.create') and top-level permissions (e.g., 'super_admin')
 * @param {Object} permissions - User permissions object
 * @param {string} permissionPath - Permission path in dot-notation format (e.g., 'fund_raising.donations.create' or 'super_admin')
 * @returns {boolean} - Whether user has the permission
 */
export const hasPermissionByPath = (permissions, permissionPath) => {
  if (!permissions || !permissionPath) {
    return false;
  }

  // Handle top-level boolean permissions (e.g., 'super_admin')
  if (permissionPath in permissions && typeof permissions[permissionPath] === 'boolean') {
    return permissions[permissionPath] === true;
  }

  // Handle dot-notation paths (e.g., 'fund_raising.donations.create')
  const pathParts = permissionPath.split('.');
  let current = permissions;

  for (const part of pathParts) {
    if (current === null || current === undefined || typeof current !== 'object') {
      // My To-Dos: todos.dms_todos.* falls back to fund_raising.dms_todos.*
      if (
        pathParts[0] === 'todos' &&
        pathParts[1] === 'dms_todos' &&
        pathParts[2]
      ) {
        return permissions.fund_raising?.dms_todos?.[pathParts[2]] === true;
      }
      if (
        (pathParts[0] === 'program' || pathParts[0] === 'fund_raising') &&
        (pathParts[1] === 'aid_people' ||
          pathParts[1] === 'aid_applications' ||
          pathParts[1] === 'aid_drafts' ||
          pathParts[1] === 'aid_verification' ||
          pathParts[1] === 'aid_disbursements' ||
          pathParts[1] === 'aid_overview') &&
        pathParts[2]
      ) {
        const other =
          pathParts[0] === 'program' ? 'fund_raising' : 'program';
        if (permissions[other]?.[pathParts[1]]?.[pathParts[2]] === true) {
          return true;
        }
        // Soft-migrate disbursements ← applications.deliver
        if (
          pathParts[1] === 'aid_disbursements' &&
          (pathParts[2] === 'deliver' ||
            pathParts[2] === 'list_view' ||
            pathParts[2] === 'view' ||
            pathParts[2] === 'create' ||
            pathParts[2] === 'update')
        ) {
          return (
            permissions.program?.aid_applications?.deliver === true ||
            permissions.fund_raising?.aid_applications?.deliver === true
          );
        }
        return false;
      }
      return false;
    }
    current = current[part];
  }

  if (current === true) return true;

  if (
    pathParts[0] === 'todos' &&
    pathParts[1] === 'dms_todos' &&
    pathParts[2]
  ) {
    return permissions.fund_raising?.dms_todos?.[pathParts[2]] === true;
  }

  if (
    (pathParts[0] === 'program' || pathParts[0] === 'fund_raising') &&
    (pathParts[1] === 'aid_people' ||
      pathParts[1] === 'aid_applications' ||
      pathParts[1] === 'aid_drafts' ||
      pathParts[1] === 'aid_verification' ||
      pathParts[1] === 'aid_disbursements' ||
      pathParts[1] === 'aid_overview') &&
    pathParts[2]
  ) {
    const other =
      pathParts[0] === 'program' ? 'fund_raising' : 'program';
    if (permissions[other]?.[pathParts[1]]?.[pathParts[2]] === true) {
      return true;
    }
    if (
      pathParts[1] === 'aid_disbursements' &&
      (pathParts[2] === 'deliver' ||
        pathParts[2] === 'list_view' ||
        pathParts[2] === 'view' ||
        pathParts[2] === 'create' ||
        pathParts[2] === 'update')
    ) {
      return (
        permissions.program?.aid_applications?.deliver === true ||
        permissions.fund_raising?.aid_applications?.deliver === true
      );
    }
    return false;
  }

  return false;
};

/**
 * Check if user has ANY of the required permissions (OR logic)
 * Matches the backend PermissionsGuard behavior
 * @param {Object} permissions - User permissions object from AuthContext
 * @param {string|string[]} requiredPermissions - Single permission string or array of permission strings
 * @returns {boolean} - Whether user has at least one of the required permissions
 * 
 * @example
 * // Single permission
 * hasAnyPermission(permissions, 'fund_raising.donations.create')
 * 
 * @example
 * // Multiple permissions (OR logic - returns true if user has ANY)
 * hasAnyPermission(permissions, ['fund_raising.donations.create', 'super_admin', 'fund_raising_manager'])
 */
export const DATA_SCOPE_TYPES = [
  'self',
  'team_direct',
  'team', // legacy alias of team_all
  'team_all',
  'department',
  'org',
];

/**
 * Per-module data scope from permissions JSON (defaults to self).
 */
export const getModuleDataScope = (permissions, department, module) => {
  if (!permissions || !department || !module) {
    return 'self';
  }
  const modulePerms = permissions[department]?.[module];
  if (!modulePerms || typeof modulePerms !== 'object') {
    return 'self';
  }
  if (modulePerms.view_all === true) {
    return 'org';
  }
  const scope = modulePerms.scope;
  return DATA_SCOPE_TYPES.includes(scope) ? scope : 'self';
};

/**
 * Whether the user can see all records in a module (auditor / org scope).
 */
export const hasModuleViewAll = (permissions, department, module) => {
  return getModuleDataScope(permissions, department, module) === 'org';
};

export const hasAnyPermission = (permissions, requiredPermissions) => {
  if (!permissions || !requiredPermissions) {
    return false;
  }

  // Normalize to array
  const permissionsArray = Array.isArray(requiredPermissions) 
    ? requiredPermissions 
    : [requiredPermissions];

  // Check if user has ANY of the required permissions
  for (const permission of permissionsArray) {
    if (hasPermissionByPath(permissions, permission)) {
      return true;
    }
  }

  return false;
};

export const getTaskPermissions = (permissions, department, userRole) => {
  const role = String(userRole || '').toLowerCase();
  const isAdmin = isSuperAdmin(permissions) || role === 'super_admin' || role === 'admin';
  const isDeptHeadRole = role === 'dept_head';
  const isManagerRole = role === 'manager' || role === 'assistant_manager';
  const isTeamLeadRole = role === 'team_lead' || role === 'coordinator';
  const isStaffRole = role === 'staff' || role === 'officer' || role === 'support' || role === 'analyst' || role === 'developer' || role === 'it_support' || role === 'user';
  const isFieldOfficerRole = role === 'field_officer';
  const isVolunteerRole = role === 'volunteer';

  const deptKey = department && permissions?.[department]?.tasks ? department : null;
  const modulePermissions = (deptKey ? permissions?.[deptKey]?.tasks : null) 
    || permissions?.tasking?.tasks 
    || permissions?.admin?.tasks 
    || permissions?.tasks 
    || {};
  const reports = modulePermissions?.reports || {};
  // actions should combine base module permissions and report permissions
  const actions = {
    ...modulePermissions,
    ...reports
  };
  
  let scope = 'self';
  if (reports.view_all === true) {
    scope = 'org';
  } else if (reports.view_dept === true) {
    scope = 'department';
  } else if (reports.view_team === true) {
    scope = 'team';
  } else if (reports.view_own === true) {
    scope = 'self';
  } else {
    // Fallback based on role if no explicit scope is defined in reports
    if (isAdmin) {
      scope = 'org';
    } else if (isDeptHeadRole) {
      scope = 'department';
    } else if (isManagerRole || isTeamLeadRole) {
      scope = 'team';
    } else if (isStaffRole || isFieldOfficerRole || isVolunteerRole) {
      scope = 'self';
    }
  }

  const canViewDetail = actions.view === true || isAdmin;
  const canViewBase = canViewDetail || actions.list_view === true;
  const canViewReports =
    reports.view_all === true ||
    reports.view_dept === true ||
    reports.view_team === true ||
    reports.view_own === true;
  const canUpdate =
    actions.update === true || isAdmin;
  const canEditCompleted =
    actions.edit_completed === true ||
    actions.update === true ||
    isAdmin;
  const canApproveBase =
    actions.approve === true || isAdmin;
  const canApproveByRole = isAdmin || isDeptHeadRole || isManagerRole || isTeamLeadRole;
  
  const result = {
    canView: canViewBase || canViewReports,
    canViewDetail: canViewDetail,
    canCreate: actions.create === true || isAdmin,
    canUpdate,
    canDelete: actions.delete === true || isAdmin,
    canAssign:
      actions.assign === true ||
      isAdmin ||
      isManagerRole ||
      isDeptHeadRole ||
      isTeamLeadRole,
    canApprove: canApproveBase || canApproveByRole,
    canComplete: actions.complete === true || isAdmin,
    canEditCompleted,
    // Admins retain history access; other users need this explicit task action.
    canViewProgressHistory: actions.view_progress_history === true || isAdmin,
    reportScope: scope
  };

  console.log('getTaskPermissions result:', {
    result,
    permissions,
    department,
    userRole,
    modulePermissions,
    actions,
    isAdmin,
    isDeptHeadRole,
    isManagerRole,
    isTeamLeadRole
  });
  
  return result;
};

export const getComplaintPermissions = (permissions, department, userRole) => {
  const role = String(userRole || '').toLowerCase();
  const isAdmin = isSuperAdmin(permissions) || role === 'super_admin' || role === 'admin';
  const isDeptHeadRole = role === 'dept_head';
  const isManagerRole = role === 'manager' || role === 'assistant_manager';
  const isTeamLeadRole = role === 'team_lead' || role === 'coordinator';
  const isStaffRole = role === 'staff' || role === 'officer' || role === 'support' || role === 'analyst' || role === 'developer' || role === 'it_support' || role === 'user';
  const isFieldOfficerRole = role === 'field_officer';
  const isVolunteerRole = role === 'volunteer';

  const deptKey =
    department &&
    (permissions?.[department]?.tickets || permissions?.[department]?.complaints)
      ? department
      : null;
  const modulePermissions =
    (deptKey
      ? permissions?.[deptKey]?.tickets || permissions?.[deptKey]?.complaints
      : null) ||
    permissions?.tickets?.tickets ||
    permissions?.complaints?.complaints ||
    permissions?.admin?.tickets ||
    permissions?.admin?.complaints ||
    permissions?.tickets ||
    permissions?.complaints ||
    {};
  const reports = modulePermissions?.reports || {};
  const actions = {
    ...modulePermissions,
    ...reports,
  };

  let scope = 'self';
  if (reports.view_all === true) {
    scope = 'org';
  } else if (reports.view_dept === true) {
    scope = 'department';
  } else if (reports.view_team === true) {
    scope = 'team';
  } else if (reports.view_own === true) {
    scope = 'self';
  } else if (modulePermissions.view_all === true || modulePermissions.scope === 'org') {
    scope = 'org';
  } else if (modulePermissions.scope === 'department') {
    scope = 'department';
  } else if (
    modulePermissions.scope === 'team_all' ||
    modulePermissions.scope === 'team'
  ) {
    scope = 'team_all';
  } else if (modulePermissions.scope === 'team_direct') {
    scope = 'team_direct';
  } else if (isAdmin) {
    scope = 'org';
  } else if (isDeptHeadRole) {
    scope = 'department';
  } else if (isManagerRole || isTeamLeadRole) {
    scope = 'team';
  } else if (isStaffRole || isFieldOfficerRole || isVolunteerRole) {
    scope = 'self';
  }

  const canViewDetail = actions.view === true || isAdmin;
  const canViewBase = canViewDetail || actions.list_view === true;
  const canViewReports =
    reports.view_all === true ||
    reports.view_dept === true ||
    reports.view_team === true ||
    reports.view_own === true;
  const canUpdate = actions.update === true || isAdmin;
  const canEditCompleted =
    actions.edit_completed === true || actions.update === true || isAdmin;
  const canApproveBase = actions.approve === true || isAdmin;
  const canApproveByRole =
    isAdmin || isDeptHeadRole || isManagerRole || isTeamLeadRole;

  return {
    canView: canViewBase || canViewReports,
    canViewDetail,
    canCreate: actions.create === true || isAdmin,
    canUpdate,
    canDelete: actions.delete === true || isAdmin,
    canAssign:
      actions.assign === true ||
      isAdmin ||
      isManagerRole ||
      isDeptHeadRole ||
      isTeamLeadRole,
    canApprove: canApproveBase || canApproveByRole,
    canComplete: actions.complete === true || isAdmin,
    canEditCompleted,
    reportScope: scope,
  };
};

export const getTicketPermissions = getComplaintPermissions;

export const getComplaintCasePermissions = (permissions, department, userRole) => {
  const role = String(userRole || '').toLowerCase();
  const isAdmin = isSuperAdmin(permissions) || role === 'super_admin' || role === 'admin';

  const deptKey =
    department &&
    (permissions?.[department]?.tickets || permissions?.[department]?.complaints)
      ? department
      : null;
  const ticketsRoot =
    (deptKey ? permissions?.[deptKey]?.tickets : null) ||
    permissions?.tickets ||
    {};
  const casePerms =
    ticketsRoot?.complaints_case ||
    permissions?.tickets?.complaints_case ||
    permissions?.complaints_case ||
    {};

  const has = (key) => casePerms[key] === true || isAdmin;

  return {
    canView: has('view') || has('list_view'),
    canList: has('list_view') || has('view'),
    canCreate: has('create'),
    canInvestigate: has('investigate'),
    canUpdateStatus: has('update_status') || has('investigate'),
    canManageNominees: has('manage_nominees') || has('investigate'),
    canViewNominees: has('view_nominees') || has('view') || has('list_view'),
    canScheduleMeetings: has('schedule_meetings') || has('investigate'),
    canAddNarrative: has('add_narrative') || has('investigate'),
  };
};

/**
 * Map UI channel / donation fields → reconciler module.
 * online ← website source; in_kind ← method; else offline (incl. CSR / fund_raising).
 */
export const resolveDonationReconcileChannel = ({
  channel,
  donation_method,
  donation_source,
} = {}) => {
  const method = String(donation_method || '').toLowerCase();
  if (method === 'in_kind' || channel === 'in_kind') return 'in_kind';
  if (channel === 'online') return 'online';
  if (channel === 'offline' || channel === 'csr') return 'offline';
  const source = String(donation_source || '').toLowerCase();
  if (source === 'website') return 'online';
  return 'offline';
};

const DONATION_RECONCILE_MODULE = {
  online: 'online_donations',
  offline: 'offline_donations',
  in_kind: 'in_kind_donations',
};

/**
 * Reconciler: may set donation status beyond pending for a specific channel.
 * Pass channel ('online'|'offline'|'in_kind'|csr) or method/source via options.
 * Super admin and fund_raising_manager always pass.
 */
export const canReconcileDonations = (permissions, channelOrOptions) => {
  if (!permissions) return false;
  if (permissions.super_admin === true) return true;
  if (permissions.fund_raising_manager === true) return true;

  let channel = null;
  if (typeof channelOrOptions === 'string') {
    channel = resolveDonationReconcileChannel({ channel: channelOrOptions });
  } else if (channelOrOptions && typeof channelOrOptions === 'object') {
    channel = resolveDonationReconcileChannel(channelOrOptions);
  }

  if (channel && DONATION_RECONCILE_MODULE[channel]) {
    return hasPermission(
      permissions,
      'fund_raising',
      DONATION_RECONCILE_MODULE[channel],
      'reconciler',
    );
  }

  // No channel: any donation reconciler (legacy / generic gates)
  return (
    hasPermission(permissions, 'fund_raising', 'online_donations', 'reconciler') ||
    hasPermission(permissions, 'fund_raising', 'offline_donations', 'reconciler') ||
    hasPermission(permissions, 'fund_raising', 'in_kind_donations', 'reconciler')
  );
};

export const canReconcileBoxCollections = (permissions) => {
  if (!permissions) return false;
  if (permissions.super_admin === true) return true;
  if (permissions.fund_raising_manager === true) return true;
  return hasPermission(
    permissions,
    'fund_raising',
    'donation_box_donations',
    'reconciler',
  );
};

export const canReconcileRecurring = (permissions) => {
  if (!permissions) return false;
  if (permissions.super_admin === true) return true;
  if (permissions.fund_raising_manager === true) return true;
  return hasPermission(
    permissions,
    'fund_raising',
    'recurring_donations',
    'reconciler',
  );
};

/** Status options: pending-only unless reconciler for that channel. */
export const donationStatusOptionsForUser = (
  permissions,
  allOptions,
  currentStatus = 'pending',
  channelOrOptions = null,
) => {
  const pendingOnly = [{ value: 'pending', label: 'Pending' }];
  if (canReconcileDonations(permissions, channelOrOptions)) {
    return allOptions;
  }
  const current = String(currentStatus || 'pending').toLowerCase();
  if (current && current !== 'pending') {
    return [
      ...pendingOnly,
      { value: current, label: current },
    ];
  }
  return pendingOnly;
};


/**
 * Donor Merge — explicit fund_raising.donor_merges flags only
 * (plus super_admin / fund_raising_manager).
 */
export const canAccessDonorMergesModule = (permissions, user = null) => {
  if (!permissions && !user) return false;
  if (isSuperAdmin(permissions) || user?.role === 'super_admin') return true;
  if (
    permissions?.fund_raising_manager === true ||
    permissions?.fund_raising?.manager === true ||
    user?.role === 'fund_raising_manager'
  ) {
    return true;
  }
  const mod = permissions?.fund_raising?.donor_merges;
  return mod?.list_view === true || mod?.view === true;
};

/**
 * Bank Reconciliation list/upload — explicit fund_raising.reconciliation flags.
 */
export const canAccessBankReconciliationModule = (permissions, user = null) => {
  if (!permissions && !user) return false;
  if (isSuperAdmin(permissions) || user?.role === 'super_admin') return true;
  if (
    permissions?.fund_raising_manager === true ||
    permissions?.fund_raising?.manager === true ||
    user?.role === 'fund_raising_manager'
  ) {
    return true;
  }
  const mod = permissions?.fund_raising?.reconciliation;
  return (
    mod?.list_view === true ||
    mod?.view === true ||
    mod?.create === true
  );
};

/**
 * Reconciliation Desk — explicit fund_raising.reconciliation_desk flags.
 */
export const canAccessReconciliationDeskModule = (permissions, user = null) => {
  if (!permissions && !user) return false;
  if (isSuperAdmin(permissions) || user?.role === 'super_admin') return true;
  if (
    permissions?.fund_raising_manager === true ||
    permissions?.fund_raising?.manager === true ||
    user?.role === 'fund_raising_manager'
  ) {
    return true;
  }
  const mod = permissions?.fund_raising?.reconciliation_desk;
  return mod?.list_view === true || mod?.view === true;
};

/**
 * Reconciliation Workbench — explicit fund_raising.reconciliation_workbench flags.
 * Channel reconciler flags alone no longer unlock the menu.
 */
export const canAccessReconciliationWorkbench = (permissions, user = null) => {
  if (!permissions && !user) return false;
  if (isSuperAdmin(permissions) || user?.role === 'super_admin') return true;
  if (
    permissions?.fund_raising_manager === true ||
    permissions?.fund_raising?.manager === true ||
    user?.role === 'fund_raising_manager'
  ) {
    return true;
  }
  const mod = permissions?.fund_raising?.reconciliation_workbench;
  return mod?.list_view === true || mod?.view === true;
};

/**
 * Agent Screen: fundraising users with Collection Units + Donors + Donations access.
 */
export const canAccessAgentScreen = (permissions, user = null) => {
  if (!permissions && !user) return false;
  if (permissions?.super_admin === true || user?.role === 'super_admin') return true;
  if (
    permissions?.fund_raising_manager === true ||
    user?.role === 'fund_raising_manager' ||
    permissions?.fund_raising?.manager === true
  ) {
    return true;
  }

  const fr = permissions?.fund_raising;
  if (!fr) return false;

  const hasCollectionUnits =
    fr.donation_box?.view === true ||
    fr.donation_box?.list_view === true ||
    fr.donation_box?.create === true ||
    fr.donation_box_donations?.view === true ||
    fr.donation_box_donations?.list_view === true ||
    fr.donation_box_donations?.create === true;

  const hasDonors =
    fr.donors?.view === true ||
    fr.donors?.list_view === true ||
    fr.donors?.create === true ||
    fr.offline_donors?.view === true ||
    fr.offline_donors?.list_view === true ||
    fr.offline_donors?.create === true ||
    fr.online_donors?.view === true ||
    fr.online_donors?.list_view === true ||
    fr.online_donors?.create === true;

  const hasDonations =
    fr.offline_donations?.view === true ||
    fr.offline_donations?.list_view === true ||
    fr.offline_donations?.create === true ||
    fr.online_donations?.view === true ||
    fr.online_donations?.list_view === true ||
    fr.online_donations?.create === true ||
    fr.donations?.view === true ||
    fr.donations?.list_view === true ||
    fr.donations?.create === true;

  return hasCollectionUnits && hasDonors && hasDonations;
};

// Default export must come after all const helpers (avoids TDZ / before-initialization errors).
export default {
  hasPermission,
  hasAidPermission,
  hasModuleAccess,
  hasDepartmentAccess,
  canViewModule,
  canAccessFundraisingDashboard,
  canAccessDonorMergesModule,
  canAccessBankReconciliationModule,
  canAccessReconciliationDeskModule,
  canAccessReconciliationWorkbench,
  canAccessAgentScreen,
  fundRaisingDonorsHas,
  fundRaisingOrganizationsOrPocsHas,
  isSuperAdmin,
  isProgramDepartmentManager,
  isHealthDepartmentManager,
  isHealthAssignmentSkipped,
  getAidScopedProgram,
  withAidProgramApiFilter,
  programDepartmentHidesHealthAid,
  filterAidProgramOptionsForUser,
  getAccessibleModules,
  getModulePermissions,
  hasPermissionByPath,
  hasAnyPermission,
  getModuleDataScope,
  hasModuleViewAll,
  DATA_SCOPE_TYPES,
};
