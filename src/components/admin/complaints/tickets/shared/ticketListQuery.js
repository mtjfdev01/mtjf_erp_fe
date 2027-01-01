import { TEAM_FILTER_DEFAULT } from '../../../../common/filters/TeamFilter';

export const EMPTY_TICKET_FILTERS = {
  search: '',
  department: '',
  project_name: '',
  status: '',
  priority: '',
  type: '',
  team_filter: TEAM_FILTER_DEFAULT,
  team_filter_user_id: '',
};

export function mapActiveTabToViewType(activeTab) {
  if (activeTab === 'all') return undefined;
  const map = {
    assigned_to_me: 'assigned',
    assigned_to_team: 'assigned_to_team',
    other_tasks: 'other_tasks',
    approval_tasks: 'approval_tasks',
  };
  return map[activeTab] || 'assigned';
}

export function buildTicketsSearchPayload({
  currentPage,
  pageSize,
  sortField,
  sortOrder,
  appliedFilters,
  assigneeId,
  activeTab,
}) {
  const filters = {
    search: appliedFilters.search || undefined,
    department: appliedFilters.department || undefined,
    project_name: appliedFilters.project_name || undefined,
    status: appliedFilters.status || undefined,
    priority: appliedFilters.priority || undefined,
    type: appliedFilters.type || undefined,
  };
  const viewType = mapActiveTabToViewType(activeTab);
  if (viewType) filters.view_type = viewType;

  if (assigneeId) {
    filters.assignee_id = assigneeId;
  }

  const teamMode = String(appliedFilters.team_filter || TEAM_FILTER_DEFAULT)
    .trim()
    .toLowerCase();
  filters.team_filter = teamMode;
  if (teamMode === 'user' && appliedFilters.team_filter_user_id) {
    filters.team_filter_user_id = appliedFilters.team_filter_user_id;
  }

  return {
    pagination: {
      page: currentPage,
      pageSize,
      sortField,
      sortOrder,
    },
    filters,
  };
}
