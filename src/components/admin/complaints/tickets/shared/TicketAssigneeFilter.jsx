import SearchableDropdown from '../../../../common/SearchableDropdown';
import './TicketAssigneeFilter.css';

export default function TicketAssigneeFilter({
  value,
  onSelect,
  onClear,
  placeholder = 'Search users by name or email...',
}) {
  return (
    <div className="issue-assignee-filter">
      <SearchableDropdown
        label=""
        placeholder={placeholder}
        apiEndpoint="/users/options"
        apiParams={{ active: true }}
        onSelect={onSelect}
        onClear={onClear}
        value={value}
        displayKey="first_name"
        debounceDelay={500}
        minSearchLength={2}
        allowResearch={true}
        renderOption={(user) => {
          const name = `${user.first_name || ''} ${user.last_name || ''}`.trim();
          return (
            <div>
              <div style={{ fontWeight: '500', marginBottom: '4px' }}>
                {name || user.email || ''}
              </div>
              <div style={{ fontSize: '12px', color: '#666' }}>{user.email}</div>
              {user.department && (
                <div style={{ fontSize: '11px', color: '#999', marginTop: '2px' }}>
                  {user.department} • {user.role || 'User'}
                </div>
              )}
            </div>
          );
        }}
      />
    </div>
  );
}
