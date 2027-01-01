import React, { useState } from 'react';
import Navbar from '../../Navbar';
import PageHeader from '../../common/PageHeader';
import FundraisingDashboard from '../../common/charts/fundraising_dashboard';
import useFiltersPanel from '../../../hooks/useFiltersPanel';
import TeamPerformance from './TeamPerformance';
import './teamPerformance.css';

function getDefaultFiltersOpen() {
  if (typeof window === 'undefined') return true;
  return !window.matchMedia('(max-width: 768px)').matches;
}

const FundRaisingDashboardPage = () => {
  const { filtersOpen, toggleFilters } = useFiltersPanel(getDefaultFiltersOpen());
  const [mainTab, setMainTab] = useState('overview');
  const isOverview = mainTab === 'overview';

  return (
    <>
      <Navbar />
      <div className="list-wrapper">
        <PageHeader
          title="Fund Raising Dashboard"
          showBackButton={false}
          showAdd={false}
          showFilterToggle={isOverview}
          filtersOpen={filtersOpen}
          onFilterToggle={toggleFilters}
        />
        <div className="list-content">
          <div className="fr-dash-tabs" role="tablist" aria-label="Fund raising dashboard">
            <button
              type="button"
              role="tab"
              aria-selected={isOverview}
              className={`fr-dash-tab ${isOverview ? 'is-active' : ''}`}
              onClick={() => setMainTab('overview')}
            >
              Overview
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isOverview}
              className={`fr-dash-tab ${!isOverview ? 'is-active' : ''}`}
              onClick={() => setMainTab('team')}
            >
              Team Performance
            </button>
          </div>
          <div style={{ display: isOverview ? 'block' : 'none' }}>
            <FundraisingDashboard
              months={24}
              filtersOpen={filtersOpen}
              showGeoUserFilters
            />
          </div>
          {!isOverview ? <TeamPerformance /> : null}
        </div>
      </div>
    </>
  );
};

export default FundRaisingDashboardPage;
