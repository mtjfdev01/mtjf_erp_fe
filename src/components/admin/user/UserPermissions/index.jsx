import React, { useState, useEffect } from 'react';
import axiosInstance from '../../../../utils/axios';
import '../../../../styles/variables.css';
import '../../../../styles/components.css';
import './UserPermissions.css';
import { toast } from 'react-toastify';
import { FiChevronRight } from 'react-icons/fi';
import { useAuth } from '../../../../context/AuthContext';

/** Normalize fund_raising donor keys and CSR POC keys for the permissions UI. */
const mergeFundRaisingDonorPermissions = (rawPermissions) => {
  if (!rawPermissions || typeof rawPermissions !== 'object') return rawPermissions;
  const next = JSON.parse(JSON.stringify(rawPermissions));
  if (!next.fund_raising) return next;
  const fr = next.fund_raising;
  const actions = ['create', 'list_view', 'view', 'update', 'delete', 'csv_xport'];
  const pocActions = ['create', 'list_view', 'view', 'update', 'delete'];
  const blank = () => {
    const o = { scope: 'self', view_all: false };
    actions.forEach((a) => {
      o[a] = false;
    });
    return o;
  };
  const blankPoc = () => {
    const o = { scope: 'self', view_all: false };
    pocActions.forEach((a) => {
      o[a] = false;
    });
    return o;
  };

  const fromUnified = fr.donors && typeof fr.donors === 'object' ? fr.donors : null;
  const fromOrganizations =
    fr.organizations && typeof fr.organizations === 'object' ? fr.organizations : null;
  const ensure = (key) => {
    if (fr[key] && typeof fr[key] === 'object') return { ...blank(), ...fr[key] };
    if (fromUnified) {
      const o = blank();
      o.scope = fromUnified.scope || 'self';
      o.view_all = fromUnified.view_all === true;
      actions.forEach((a) => {
        o[a] = fromUnified[a] === true;
      });
      return o;
    }
    return fr[key] && typeof fr[key] === 'object' ? fr[key] : blank();
  };

  const ensureCsrPocs = () => {
    if (fr.csr_pocs && typeof fr.csr_pocs === 'object') {
      return { ...blankPoc(), ...fr.csr_pocs };
    }
    if (fromOrganizations) {
      const o = blankPoc();
      o.scope = fromOrganizations.scope || 'self';
      o.view_all = fromOrganizations.view_all === true;
      pocActions.forEach((a) => {
        o[a] = fromOrganizations[a] === true;
      });
      return o;
    }
    return blankPoc();
  };

  next.fund_raising = {
    ...fr,
    online_donors: ensure('online_donors'),
    offline_donors: ensure('offline_donors'),
    csr_pocs: ensureCsrPocs(),
  };
  delete next.fund_raising.donors;
  return next;
};

/** Mirror legacy fund_raising.dms_todos into todos.dms_todos for the UI (keep legacy keys). */
const mergeTodosPermissions = (rawPermissions) => {
  if (!rawPermissions || typeof rawPermissions !== 'object') return rawPermissions;
  const next = JSON.parse(JSON.stringify(rawPermissions));
  const actions = ['create', 'list_view', 'view', 'update', 'delete'];
  const legacy = next.fund_raising?.dms_todos;
  const current = next.todos?.dms_todos;
  const hasCurrent =
    current &&
    typeof current === 'object' &&
    actions.some((a) => current[a] === true);

  if (hasCurrent || !legacy || typeof legacy !== 'object') {
    return next;
  }

  const mirrored = { scope: legacy.scope || 'self', view_all: legacy.view_all === true };
  actions.forEach((a) => {
    mirrored[a] = legacy[a] === true;
  });
  next.todos = { ...(next.todos || {}), dms_todos: mirrored };
  return next;
};

/** Mirror legacy fund_raising.aid_* into program.aid_* for the UI (keep legacy keys). */
const mergeAidPermissions = (rawPermissions) => {
  if (!rawPermissions || typeof rawPermissions !== 'object') return rawPermissions;
  const next = JSON.parse(JSON.stringify(rawPermissions));
  const modules = [
    {
      key: 'aid_overview',
      actions: ['view'],
    },
    {
      key: 'aid_people',
      actions: ['create', 'list_view', 'view', 'update', 'delete'],
    },
    {
      key: 'aid_applications',
      actions: [
        'create',
        'list_view',
        'view',
        'update',
        'delete',
        'ceo_approve',
        'deliver',
        'meal_edit',
      ],
    },
    {
      key: 'aid_drafts',
      actions: ['list_view', 'view', 'create', 'update', 'approve_draft'],
    },
    {
      key: 'aid_verification',
      actions: ['list_view', 'view', 'update', 'bulk_verify'],
    },
    {
      key: 'aid_disbursements',
      actions: ['list_view', 'view', 'create', 'update', 'deliver'],
    },
    {
      key: 'aid_audit',
      actions: ['list_view', 'view'],
    },
  ];

  modules.forEach(({ key, actions }) => {
    const legacy = next.fund_raising?.[key];
    const current = next.program?.[key];
    const hasCurrent =
      current &&
      typeof current === 'object' &&
      actions.some((a) => current[a] === true);
    if (hasCurrent || !legacy || typeof legacy !== 'object') return;

    const mirrored = {};
    actions.forEach((a) => {
      mirrored[a] = legacy[a] === true;
    });
    next.program = { ...(next.program || {}), [key]: mirrored };
  });

  // Soft-migrate: older roles stored verify / draft flags on aid_applications only
  const apps =
    next.program?.aid_applications || next.fund_raising?.aid_applications;
  const hasVerification =
    next.program?.aid_verification &&
    typeof next.program.aid_verification === 'object' &&
    ['list_view', 'view', 'update', 'bulk_verify'].some(
      (a) => next.program.aid_verification[a] === true,
    );
  if (!hasVerification && apps && typeof apps === 'object') {
    const mirrored = {
      list_view: apps.list_view === true || apps.view === true,
      view: apps.view === true || apps.list_view === true,
      update: apps.update === true,
      bulk_verify: apps.bulk_verify === true,
    };
    if (Object.values(mirrored).some(Boolean)) {
      next.program = {
        ...(next.program || {}),
        aid_verification: mirrored,
      };
    }
  }

  const hasDrafts =
    next.program?.aid_drafts &&
    typeof next.program.aid_drafts === 'object' &&
    ['list_view', 'view', 'create', 'update', 'approve_draft'].some(
      (a) => next.program.aid_drafts[a] === true,
    );
  if (!hasDrafts && apps && typeof apps === 'object') {
    const mirrored = {
      list_view:
        apps.list_view === true ||
        apps.create === true ||
        apps.approve_draft === true,
      view:
        apps.view === true ||
        apps.list_view === true ||
        apps.create === true,
      create: apps.create === true,
      update: apps.update === true || apps.create === true,
      approve_draft: apps.approve_draft === true,
    };
    if (Object.values(mirrored).some(Boolean)) {
      next.program = {
        ...(next.program || {}),
        aid_drafts: mirrored,
      };
    }
  }

  // Soft-migrate: older roles only had aid_applications.deliver
  const hasDisbursements =
    next.program?.aid_disbursements &&
    typeof next.program.aid_disbursements === 'object' &&
    ['list_view', 'view', 'create', 'update', 'deliver'].some(
      (a) => next.program.aid_disbursements[a] === true,
    );
  if (!hasDisbursements && apps && typeof apps === 'object') {
    const mirrored = {
      list_view: apps.deliver === true || apps.list_view === true,
      view: apps.deliver === true || apps.view === true || apps.list_view === true,
      create: apps.deliver === true,
      update: apps.deliver === true,
      deliver: apps.deliver === true,
    };
    if (Object.values(mirrored).some(Boolean)) {
      next.program = {
        ...(next.program || {}),
        aid_disbursements: mirrored,
      };
    }
  }

  return next;
};

const normalizePermissionsForUi = (raw) =>
  mergeAidPermissions(
    mergeTodosPermissions(mergeFundRaisingDonorPermissions(raw)),
  );

const UserPermissions = ({ user, onSave, onCancel, isOpen }) => {
  const { user: currentUser, checkAuth } = useAuth();
  const [permissions, setPermissions] = useState({});
  const [expandedModules, setExpandedModules] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Initialize permissions when user data is available
  useEffect(() => {
    if (user?.permissions?.permissions) {
      setPermissions(normalizePermissionsForUi(user.permissions.permissions));
    }
  }, [user]);

  // Module structure with sub-modules and actions
  const moduleStructure = {
    fund_raising: {
      label: 'Fund Raising',
      submodules: {
        online_donations: {
          label: 'Online Donations',
          actions: ['create','list_view', 'view', 'update', 'delete', 'csv_xport', 'reconciler']
        },
        offline_donations: {
          label: 'Offline Donations',
          actions: ['create','list_view', 'view', 'update', 'delete', 'reconciler']
        },
        donation_box: {
          label: 'Collection Units',
          actions: ['create','list_view', 'view', 'update', 'delete']
        },
        donation_box_donations: {
          label: 'Collection Units Collections',
          actions: ['create','list_view', 'view', 'update', 'delete', 'bypass_location', 'reconciler']
        },
        donation_in_kind_items: {
          label: 'In Kind Items',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        in_kind_donations: {
          label: 'In Kind Donations',
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'completing', 'reconciler']
        },
        online_donors: {
          label: 'Online Donors',
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'csv_xport']
        },
        offline_donors: {
          label: 'Offline Donors',
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'csv_xport']
        },
        donor_merges: {
          label: 'Donor Merge',
          actions: ['list_view', 'view', 'create', 'unmerge']
        },
        donor_csr_migrations: {
          label: 'Convert to CSR',
          actions: ['list_view', 'view', 'create', 'reverse']
        },
        organizations: {
          label: 'CSR Donors',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        csr_pocs: {
          label: 'CSR POCs',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        // Aid Applications / Beneficiaries live under Program (primary).
        // Legacy fund_raising.aid_* keys still work via dual-path guards.
        // donations_report: {
        //   label: 'Donations Report',
        //   actions: ['send', 'receive']
        // },
        dashboard: {
          label: 'Fundraising Dashboard',
          actions: ['view']
        },
        recurring_performance: {
          label: 'Recurring Performance',
          actions: ['view']
        },
        appeals: {
          label: 'Urgent Appeals',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        recurring_donations: {
          label: 'Recurring Donations',
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'reconciler']
        },
        recurring_reminder_logs: {
          label: 'Reminder Logs',
          actions: ['list_view', 'view']
        },
        recurring_donors: {
          label: 'Recurring Donors',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        event_pledges: {
          label: 'Event Pledges',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        social_posts: {
          label: 'Social Posts',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        upload_posts: {
          label: 'Upload Posts',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        campaigns: {
          label: 'Campaigns',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        crowd_funding: {
          label: 'Crowdfunding / P2P',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        surveys: {
          label: 'Surveys',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        events: {
          label: 'Events',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        volunteers: {
          label: 'Volunteers',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        receipt_templates: {
          label: 'Receipt Templates',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        reconciliation: {
          label: 'Bank Reconciliation',
          actions: ['create', 'list_view', 'view']
        },
        reconciliation_workbench: {
          label: 'Reconciliation Workbench',
          actions: ['list_view', 'view']
        },
        reconciliation_desk: {
          label: 'Reconciliation Desk',
          actions: ['list_view', 'view']
        },
        field_team_donation_boxes: {
          label: 'Field Team & Donation Boxes',
          actions: ['list_view', 'view']
        },
        donor_retention_recurring: {
          label: 'Donor Retention & Recurring',
          actions: ['list_view', 'view']
        },
        donor_profiles_demographics: {
          label: 'Donor Profiles & Demographics',
          actions: ['list_view', 'view']
        },
        targets: {
          label: 'Targets',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        reports_dashboard: {
          label: 'Reports Dashboard',
          actions: ['list_view', 'view']
        },
        management_overview: {
          label: 'Management Overview',
          actions: ['list_view', 'view']
        },
        donation_allotments: {
          label: 'Donation Allotments',
          actions: ['create', 'list_view', 'view', 'approve']
        },
        donor_relationship: {
          label: 'Donor Relationship',
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'manage_overview']
        }
      } 
    },
    // accounts_and_finance: {
    //   label: 'Accounts & Finance',
    //   submodules: {
    //     reports: {
    //       label: 'Reports',
    //       actions: ['create','list_view', 'view', 'update', 'delete']
    //     },
    //     dashboard: {
    //       label: 'Dashboard',
    //       actions: ['view']
    //     }
    //   }
    // },
    // procurements: {
    //   label: 'Procurements',
    //   submodules: {
    //     reports: {
    //       label: 'Reports',
    //       actions: ['create','list_view', 'view', 'update', 'delete']
    //     },
    //     dashboard: {
    //       label: 'Dashboard',
    //       actions: ['view']
    //     }
    //   }
    // },
    // store: {
    //   label: 'Store',
    //   submodules: {
    //     reports: {
    //       label: 'Reports',
    //       actions: ['create','list_view', 'view', 'update', 'delete']
    //     },
    //     dashboard: {
    //       label: 'Dashboard',
    //       actions: ['view']
    //     }
    //   }
    // },
    program: {
      label: 'Program',
      submodules: {
        aid_overview: {
          label: 'Welfare Overview',
          actions: ['view'],
        },
        aid_applications: {
          label: 'Applications / Approvals',
          actions: [
            'create',
            'list_view',
            'view',
            'update',
            'delete',
            'ceo_approve',
            'deliver',
            'meal_edit',
          ],
        },
        aid_drafts: {
          label: 'Data Entry',
          actions: ['list_view', 'view', 'create', 'update', 'approve_draft'],
        },
        aid_verification: {
          label: 'Verification Process',
          actions: ['list_view', 'view', 'update', 'bulk_verify'],
        },
        aid_disbursements: {
          label: 'Disbursements',
          actions: ['list_view', 'view', 'create', 'update', 'deliver'],
        },
        aid_audit: {
          label: 'Aid Audit Logs',
          actions: ['list_view', 'view'],
        },
        aid_people: {
          label: 'Beneficiaries',
          actions: ['create', 'list_view', 'view', 'update', 'delete'],
        },
        progress_tracking: {
          label: 'Progress Tracking',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        progress_tracking_trackers: {
          label: 'Progress Tracking - Trackers',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        progress_tracking_templates: {
          label: 'Progress Tracking - Templates',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        // application_reports: {
        //   label: 'Application Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // area_ration_reports: {
        //   label: 'Area Ration Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // education_reports: {
        //   label: 'Education Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // financial_assistance_reports: {
        //   label: 'Financial Assistance Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // kasb_reports: {
        //   label: 'Kasb Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // kasb_training_reports: {
        //   label: 'Kasb Training Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // marriage_gifts_reports: {
        //   label: 'Marriage Gifts Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // ration_reports: {
        //   label: 'Ration Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // sewing_machine_reports: {
        //   label: 'Sewing Machine Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // tree_plantation_reports: {
        //   label: 'Tree Plantation Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // water_reports: {
        //   label: 'Water Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // wheel_chair_or_crutches_reports: {
        //   label: 'Wheel Chair or Crutches Reports',
        //   actions: ['create','list_view', 'view', 'update', 'delete']
        // },
        // health_reports: {
        //   label: 'Health Reports',
        //   actions: ['create', 'list_view', 'view', 'update', 'delete']
        // },
        // aas_collection_centers_reports: {
        //   label: 'AAS Collection Centers Reports',
        //   actions: ['create', 'list_view', 'view', 'update', 'delete']
        // },
        // al_hasanain_clg: {
        //   label: 'Al Hasanain CLG',
        //   actions: ['create', 'list_view', 'view', 'update', 'delete']
        // },
        dashboard: {
          label: 'Dashboard',
          actions: ['view']
        },
        targets: {
          label: 'Targets',
          actions: ['create','list_view', 'view', 'update', 'delete']
        }
      }
    },

    admin: {
      label: 'Admin',
      submodules: {
        users: {
          label: 'Users',
          actions: ['create','list_view', 'view', 'update', 'delete', 'csv_xport']
        },
        software_assignments: {
          label: 'Software Assignments',
          actions: ['list_view', 'view', 'update']
        },
        software_apps: {
          label: 'Software Registry',
          actions: ['list_view', 'update']
        },
        reporting_hierarchy: {
          label: 'Reporting Hierarchy',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        permission_roles: {
          label: 'Role Creation',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        dashboard: {
          label: 'Dashboard',
          actions: ['view']
        },
        programs: {
          label: 'Programs',
          actions: ['create','list_view', 'view', 'update', 'delete']
        },
        subprograms: {
          label: 'Subprograms',
          actions: ['create','list_view', 'view', 'update', 'delete']
        }
      }
    },
    communication: {
      label: 'Communication',
      submodules: {
        email_templates: {
          label: 'Email Templates',
          actions: ['create','list_view', 'view', 'update', 'delete', 'send']
        },
        email_payment_links: {
          label: 'Email — Payment links',
          actions: ['send']
        },
        email_thanks: {
          label: 'Email — Thanks',
          actions: ['send']
        },
        email_campaigns: {
          label: 'Email — Campaigns',
          actions: ['send']
        },
        whatsapp_payment_links: {
          label: 'WhatsApp — Payment links',
          actions: ['send']
        },
        whatsapp_thanks: {
          label: 'WhatsApp — Thanks',
          actions: ['send']
        },
        whatsapp_campaigns: {
          label: 'WhatsApp — Campaigns',
          actions: ['send']
        },
        donation_receipts: {
          label: 'Donation Receipts',
          actions: ['view', 'send']
        },
        email_checklist: {
          label: 'Email Checklist',
          actions: ['list_view', 'update']
        },
      }
    },
 
    // it: {
    //   label: 'IT',
    //   submodules: {
    //     reports: {
    //       label: 'Reports',
    //       actions: ['create','list_view', 'view', 'update', 'delete']
    //     }
    //   }
    // },
    hr: {
      label: 'HR',
      submodules: {
        jobs: {
          label: 'Jobs',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        applications: {
          label: 'Applications',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        resume_collection: {
          label: 'Resume Collection',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        }
      }
    },
    geographic: {
      label: 'Geographic',
      submodules: {
        countries: {
          label: 'Countries',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        regions: {
          label: 'Regions',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        sub_regions: {
          label: 'Sub Regions',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        districts: {
          label: 'Districts',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        tehsils: {
          label: 'Tehsils',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        cities: {
          label: 'Cities',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        },
        routes: {
          label: 'Routes',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        }
      }
    },
    permissions: {
      label: 'Permissions',
      submodules: {
        manage: {
          label: 'Manage Permissions',
          actions: ['create','list_view', 'view', 'update', 'delete']
        }
      }
    },
    tasking: {
      label: 'Tasking',
      submodules: {
        tasks: {
          label: 'Tasks',
          // Keep history visibility independently grantable from general task viewing.
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'view_progress_history']
        },
        timesheets: {
          label: 'Timesheets',
          actions: ['create', 'list_view', 'view', 'update', 'delete'],
        },
        dashboard: {
          label: 'Dashboard',
          actions: ['view']
        }
      }
    },
    tickets: {
      label: 'Tickets',
      submodules: {
        tickets: {
          label: 'Issues (Tickets)',
          actions: ['create', 'list_view', 'view', 'update', 'delete', 'assign', 'approve', 'complete']
        },
        complaints_case: {
          label: 'Complaints (Grievance)',
          actions: [
            'create',
            'list_view',
            'view',
            'investigate',
            'update_status',
            'manage_nominees',
            'view_nominees',
            'schedule_meetings',
            'add_narrative',
          ]
        },
        dashboard: {
          label: 'Dashboard',
          actions: ['view']
        }
      }
    },
    ceo_office: {
      label: 'CEO Office',
      submodules: {
        dashboard: {
          label: 'CEO Dashboard',
          actions: ['view']
        },
        instruction_register: {
          label: 'Instruction Register',
          actions: ['list_view', 'view', 'create', 'update', 'delete']
        },
        ceo_complaints: {
          label: 'CEO Complaints',
          actions: ['create', 'list_view', 'view', 'update']
        }
      }
    },
    todos: {
      label: 'My To-Dos',
      submodules: {
        dms_todos: {
          label: 'My To-Dos',
          actions: ['create', 'list_view', 'view', 'update', 'delete']
        }
      }
    },
  };

  const SCOPE_OPTIONS = [
    { value: 'self', label: 'Own records only' },
    { value: 'team_direct', label: 'Team (self + direct reports)' },
    {
      value: 'team_all',
      label: 'Team (Whole Team — self + all reportees)',
    },
    { value: 'department', label: 'Whole department' },
    { value: 'org', label: 'All records in module' },
  ];

  /** Normalize legacy `team` (full tree) to `team_all` in the picker. */
  const normalizeScopeValue = (scopeValue) => {
    if (scopeValue === 'team') return 'team_all';
    return scopeValue;
  };

  const getSubmoduleScope = (moduleKey, submoduleKey) => {
    const modulePerms = permissions[moduleKey]?.[submoduleKey];
    if (modulePerms?.view_all === true) return 'org';
    return normalizeScopeValue(modulePerms?.scope || 'self');
  };

  const handleScopeChange = (moduleKey, submoduleKey, scopeValue) => {
    setPermissions((prev) => {
      const next = { ...prev };
      if (!next[moduleKey]) next[moduleKey] = {};
      if (!next[moduleKey][submoduleKey]) next[moduleKey][submoduleKey] = {};
      next[moduleKey][submoduleKey] = {
        ...next[moduleKey][submoduleKey],
        scope: scopeValue,
        view_all: scopeValue === 'org',
      };
      return next;
    });
  };

  // Action labels
  const actionLabels = {
    list_view: 'List View',
    view: 'View',
    create: 'Create',
    update: 'Update',
    delete: 'Delete',
    // Display the dedicated permission as access to both history views.
    view_progress_history: 'View Progress History / Activity',
    send:'Send',
    receive:'Receive',
    csv_xport:'CSV Export',
    approve: 'Approve / Reject',
    assign: 'Assign',
    complete: 'Complete',
    investigate: 'Investigate',
    update_status: 'Update Status',
    manage_nominees: 'Manage Nominees',
    view_nominees: 'View Nominees',
    schedule_meetings: 'Schedule Meetings',
    add_narrative: 'Add Narrative',
    manage_overview: 'Manage Overview',
    bypass_location: 'Bypass location (GPS + territory filter)',
    completing: 'Completing',
    reconciler: 'Reconciler (verify / change status)',
    approve_draft: 'Approve draft (to verification)',
    ceo_approve: 'CEO Approve',
    deliver: 'Deliver',
    bulk_verify: 'Bulk verify checklist',
    meal_edit: 'Edit MEAL (Preview)',
    unmerge: 'Unmerge / Restore',
  };

  const initializePermissions = () => {
    const initialPermissions = {};
    
    Object.keys(moduleStructure).forEach(moduleKey => {
      initialPermissions[moduleKey] = {};
      Object.keys(moduleStructure[moduleKey].submodules).forEach(submoduleKey => {
        initialPermissions[moduleKey][submoduleKey] = {};
        initialPermissions[moduleKey][submoduleKey] = {
          scope: 'self',
          view_all: false,
        };
        moduleStructure[moduleKey].submodules[submoduleKey].actions.forEach(action => {
          initialPermissions[moduleKey][submoduleKey][action] = false;
        });
      });
    });
    
    return initialPermissions;
  };

  const handlePermissionChange = (moduleKey, submoduleKey, action, value) => {
    const updatedPermissions = {
      ...permissions,
      [moduleKey]: {
        ...permissions[moduleKey],
        [submoduleKey]: {
          ...permissions[moduleKey]?.[submoduleKey],
          [action]: value
        }
      }
    };
    
    setPermissions(updatedPermissions);
    
    // Update the user object with new permissions
    const updatedUser = {
      ...user,
      permissions: {
        ...user.permissions,
        permissions: updatedPermissions
      }
    };
    
    console.log('Updated user with new permissions:', updatedUser);
  };

  const handleModuleToggle = (moduleKey, value) => {
    const module = moduleStructure[moduleKey];
    const newPermissions = { ...permissions };
    
    if (!newPermissions[moduleKey]) {
      newPermissions[moduleKey] = {};
    }
    
    Object.keys(module.submodules).forEach(submoduleKey => {
      if (!newPermissions[moduleKey][submoduleKey]) {
        newPermissions[moduleKey][submoduleKey] = {};
      }
      
      module.submodules[submoduleKey].actions.forEach(action => {
        newPermissions[moduleKey][submoduleKey][action] = value;
      });
    });
    
    setPermissions(newPermissions);
    
    // Update the user object with new permissions
    const updatedUser = {
      ...user,
      permissions: {
        ...user.permissions,
        permissions: newPermissions
      }
    };
    
    console.log('Updated user with new permissions:', updatedUser);
  };

  const handleSubmoduleToggle = (moduleKey, submoduleKey, value) => {
    const submodule = moduleStructure[moduleKey].submodules[submoduleKey];
    const newPermissions = { ...permissions };
    
    if (!newPermissions[moduleKey]) {
      newPermissions[moduleKey] = {};
    }
    if (!newPermissions[moduleKey][submoduleKey]) {
      newPermissions[moduleKey][submoduleKey] = {};
    }
    
    submodule.actions.forEach(action => {
      newPermissions[moduleKey][submoduleKey][action] = value;
    });
    
    setPermissions(newPermissions);
    
    // Update the user object with new permissions
    const updatedUser = {
      ...user,
      permissions: {
        ...user.permissions,
        permissions: newPermissions
      }
    };
    
    console.log('Updated user with new permissions:', updatedUser);
  };

  const handleSave = async () => {
    if (!user?.id) {
      try {
        if (onSave) onSave(normalizePermissionsForUi(permissions));
      } catch (error) {
        setError('User ID is required');
      }
    }

    try {
      setSaving(true);
      setError('');
      
      // Create payload with only user data and permissions
      const updatePayload = {
        ...user,
        permissions: normalizePermissionsForUi(permissions)
      };
      
      console.log('User before permissions update:', user);
      console.log('Update payload:', updatePayload);
      
      // Use the existing PATCH endpoint
      const response = await axiosInstance.patch(`/users/${user.id}`, updatePayload);
      
      if (response.data) {
        console.log('User after combined update:', response.data);
        toast.success('User and permissions updated successfully');
        
        // If the user being updated is the current logged-in user, refresh the auth context
        if (currentUser && Number(currentUser.id) === Number(user.id)) {
          console.log('Current user permissions updated, refreshing auth context...');
          checkAuth();
        }
        
        if (onSave) onSave(response.data);
      } else {
        setError('Failed to update user and permissions');
      }
    } catch (err) {
      console.error('Error saving permissions:', err);
      setError('Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  const handleSuperAdminToggle = (checked) => {
    const updatedPermissions = {
      ...permissions,
      super_admin: checked
    };
    
    setPermissions(updatedPermissions);
    
    // Update the user object with new permissions
    const updatedUser = {
      ...user,
      permissions: {
        ...user.permissions,
        permissions: updatedPermissions
      }
    };
    
    console.log('Updated user with new permissions:', updatedUser);
  };

  const handleCancel = () => {
    setPermissions({});
    setError('');
    if (onCancel) onCancel();
  };

  const isModuleChecked = (moduleKey) => {
    const module = moduleStructure[moduleKey];
    if (!permissions[moduleKey]) return false;
    
    return Object.keys(module.submodules).every(submoduleKey => {
      const submodule = module.submodules[submoduleKey];
      return submodule.actions.every(action => 
        permissions[moduleKey]?.[submoduleKey]?.[action] === true
      );
    });
  };

  const isModuleIndeterminate = (moduleKey) => {
    const module = moduleStructure[moduleKey];
    if (!permissions[moduleKey]) return false;
    
    const hasChecked = Object.keys(module.submodules).some(submoduleKey => {
      const submodule = module.submodules[submoduleKey];
      return submodule.actions.some(action => 
        permissions[moduleKey]?.[submoduleKey]?.[action] === true
      );
    });
    
    const allChecked = isModuleChecked(moduleKey);
    
    return hasChecked && !allChecked;
  };

  const isSubmoduleChecked = (moduleKey, submoduleKey) => {
    const submodule = moduleStructure[moduleKey].submodules[submoduleKey];
    if (!permissions[moduleKey]?.[submoduleKey]) return false;
    
    return submodule.actions.every(action => 
      permissions[moduleKey][submoduleKey][action] === true
    );
  };

  const isSubmoduleIndeterminate = (moduleKey, submoduleKey) => {
    const submodule = moduleStructure[moduleKey].submodules[submoduleKey];
    if (!permissions[moduleKey]?.[submoduleKey]) return false;
    
    const hasChecked = submodule.actions.some(action => 
      permissions[moduleKey][submoduleKey][action] === true
    );
    
    const allChecked = isSubmoduleChecked(moduleKey, submoduleKey);
    
    return hasChecked && !allChecked;
  };

  const getModuleGrantStats = (moduleKey) => {
    const module = moduleStructure[moduleKey];
    let granted = 0;
    let total = 0;

    Object.keys(module.submodules).forEach((submoduleKey) => {
      const submodule = module.submodules[submoduleKey];
      submodule.actions.forEach((action) => {
        total += 1;
        if (permissions[moduleKey]?.[submoduleKey]?.[action] === true) {
          granted += 1;
        }
      });
    });

    return { granted, total };
  };

  const moduleHasAnyGrant = (moduleKey, perms = permissions) => {
    const module = moduleStructure[moduleKey];
    return Object.keys(module.submodules).some((submoduleKey) => {
      const submodule = module.submodules[submoduleKey];
      return submodule.actions.some(
        (action) => perms[moduleKey]?.[submoduleKey]?.[action] === true,
      );
    });
  };

  const toggleModuleExpand = (moduleKey) => {
    setExpandedModules((prev) => ({
      ...prev,
      [moduleKey]: !prev[moduleKey],
    }));
  };

  useEffect(() => {
    if (!user?.permissions?.permissions) {
      setExpandedModules({});
      return;
    }

    const perms = mergeFundRaisingDonorPermissions(user.permissions.permissions);
    const nextExpanded = {};
    Object.keys(moduleStructure).forEach((moduleKey) => {
      if (moduleHasAnyGrant(moduleKey, perms)) {
        nextExpanded[moduleKey] = true;
      }
    });
    setExpandedModules(nextExpanded);
  }, [user?.id, isOpen]);

  if (!isOpen) return null;

  return (
    <div className="user-permissions-overlay">
      <div className="user-permissions-modal">
        <div className="user-permissions-header">
          <h2>User Permissions</h2>
          {user && (
            <div className="user-info">
              <span className="user-name">{user.first_name} {user.last_name}</span>
              <span className="user-department">({user.department})</span>
            </div>
          )}
          <button className="close-btn" onClick={handleCancel}>&times;</button>
        </div>

        {error && (
          <div className="error-message">
            {error}
          </div>
        )}

        <div className="user-permissions-content">

          {loading ? (
            <div className="loading">Loading permissions...</div>
          ) : (
            <div className="permissions-container">
              {/* Super Admin Checkbox */}
              <div className="super-admin-section">
                <div className="super-admin-header">
                  <label className="super-admin-checkbox">
                      <input
                        type="checkbox"
                        checked={permissions?.super_admin === true}
                        onChange={(e) => handleSuperAdminToggle(e.target.checked)}
                      />
                    <span className="checkmark"></span>
                    <span className="super-admin-label">Super Admin (Full Access)</span>
                  </label>
                </div>
                {/* <div className="super-admin-description">
                  Grant all permissions across all modules and features
                </div> */}
              </div>

              {Object.keys(moduleStructure).map(moduleKey => {
                const module = moduleStructure[moduleKey];
                const moduleChecked = isModuleChecked(moduleKey);
                const moduleIndeterminate = isModuleIndeterminate(moduleKey);
                const isExpanded = !!expandedModules[moduleKey];
                const { granted, total } = getModuleGrantStats(moduleKey);
                
                return (
                  <div
                    key={moduleKey}
                    className={`module-section${isExpanded ? ' module-section--expanded' : ''}`}
                  >
                    <div className="module-header">
                      <button
                        type="button"
                        className="module-expand-btn"
                        onClick={() => toggleModuleExpand(moduleKey)}
                        aria-expanded={isExpanded}
                        aria-label={`${isExpanded ? 'Collapse' : 'Expand'} ${module.label}`}
                        title={isExpanded ? 'Hide submodules' : 'Show submodules'}
                      >
                        <span className={`module-expand-icon${isExpanded ? ' module-expand-icon--expanded' : ''}`}>
                          <FiChevronRight />
                        </span>
                      </button>
                      <label className="module-checkbox">
                        <input
                          type="checkbox"
                          checked={moduleChecked}
                          ref={input => {
                            if (input) input.indeterminate = moduleIndeterminate;
                          }}
                          onChange={(e) => handleModuleToggle(moduleKey, e.target.checked)}
                        />
                        <span className="checkmark"></span>
                        <span className="module-label">{module.label}</span>
                      </label>
                      <span className="module-grant-count" title="Permissions granted in this module">
                        {granted}/{total}
                      </span>
                    </div>
                    
                    <div
                      className={`submodules-collapse${isExpanded ? ' submodules-collapse--expanded' : ''}`}
                      aria-hidden={!isExpanded}
                    >
                    <div className="submodules-container">
                      {Object.keys(module.submodules).map(submoduleKey => {
                        const submodule = module.submodules[submoduleKey];
                        const submoduleChecked = isSubmoduleChecked(moduleKey, submoduleKey);
                        const submoduleIndeterminate = isSubmoduleIndeterminate(moduleKey, submoduleKey);
                        
                        return (
                          <div key={submoduleKey} className="submodule-section">
                            <div className="submodule-header">
                              <label className="submodule-checkbox">
                                <input
                                  type="checkbox"
                                  checked={submoduleChecked}
                                  ref={input => {
                                    if (input) input.indeterminate = submoduleIndeterminate;
                                  }}
                                  onChange={(e) => handleSubmoduleToggle(moduleKey, submoduleKey, e.target.checked)}
                                />
                                <span className="checkmark"></span>
                                <span className="submodule-label">{submodule.label}</span>
                              </label>
                            </div>
                            
                            <div className="actions-container">
                              {submodule.actions.map(action => (
                                <label key={action} className="action-checkbox">
                                  <input
                                    type="checkbox"
                                    checked={permissions[moduleKey]?.[submoduleKey]?.[action] || false}
                                    onChange={(e) => handlePermissionChange(moduleKey, submoduleKey, action, e.target.checked)}
                                  />
                                  <span className="checkmark"></span>
                                  <span className="action-label">{actionLabels[action] || action}</span>
                                </label>
                              ))}
                            </div>
                            <div className="submodule-scope-row">
                              <label className="scope-label" htmlFor={`scope-${moduleKey}-${submoduleKey}`}>
                                Data access:
                              </label>
                              <select
                                id={`scope-${moduleKey}-${submoduleKey}`}
                                className="scope-select"
                                value={getSubmoduleScope(moduleKey, submoduleKey)}
                                onChange={(e) =>
                                  handleScopeChange(moduleKey, submoduleKey, e.target.value)
                                }
                              >
                                {SCOPE_OPTIONS.map((opt) => (
                                  <option key={opt.value} value={opt.value}>
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="user-permissions-footer">
          <button 
            className="btn btn-secondary" 
            onClick={handleCancel}
            disabled={saving}
          >
            Cancel
          </button>
          <button 
            className="btn btn-primary" 
            onClick={handleSave}
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save Permissions'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default UserPermissions; 