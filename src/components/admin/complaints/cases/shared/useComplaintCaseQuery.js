import { useCallback, useEffect, useState } from 'react';
import axiosInstance from '../../../../../utils/axios';
import usePersistedFilters from '../../../../../hooks/usePersistedFilters';
import {
  buildTicketsSearchPayload,
  EMPTY_TICKET_FILTERS,
} from '../../tickets/shared/ticketListQuery';

const EMPTY_FILTERS = {
  search: '',
  complaint_workflow_status: '',
  complaint_category: '',
  department: '',
  request_type: '',
  complaint_list_view: 'all',
};

export default function useComplaintCaseQuery({
  storagePrefix = 'complaints-case-list',
  defaultPageSize = 20,
  includeHelpRequests = false,
  includeComplaintCases = true,
} = {}) {
  const [filters, setFilters, clearFilters] = usePersistedFilters(
    `${storagePrefix}:filters`,
    EMPTY_FILTERS,
  );
  const [paginationState, setPaginationState] = usePersistedFilters(
    `${storagePrefix}:pagination`,
    { page: 1, pageSize: defaultPageSize },
  );

  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusCounts, setStatusCounts] = useState({});
  const [issueStatusCounts, setIssueStatusCounts] = useState({});
  const [pagination, setPagination] = useState({ page: 1, pageSize: defaultPageSize, total: 0, totalPages: 0 });

  const setFilter = useCallback(
    (key, value) => {
      setFilters((prev) => ({ ...prev, [key]: value }));
      setPaginationState((prev) => ({ ...prev, page: 1 }));
    },
    [setFilters, setPaginationState],
  );

  const setPage = useCallback(
    (page) => setPaginationState((prev) => ({ ...prev, page })),
    [setPaginationState],
  );

  const setPageSize = useCallback(
    (pageSize) => setPaginationState((prev) => ({ ...prev, page: 1, pageSize })),
    [setPaginationState],
  );

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const requestedType = filters.request_type || '';
      const isRequestTypeAvailable =
        (requestedType === 'help' && includeHelpRequests) ||
        (requestedType === 'complaint' && includeComplaintCases);
      const requestType = requestedType && isRequestTypeAvailable ? requestedType : '';
      const loadComplaints = includeComplaintCases && requestType !== 'help';
      const loadHelpRequests = includeHelpRequests && requestType !== 'complaint';
      const combineFeeds = loadComplaints && loadHelpRequests;
      const requestPageSize = combineFeeds
        ? paginationState.page * paginationState.pageSize
        : paginationState.pageSize;
      const requestPage = combineFeeds ? 1 : paginationState.page;
      const complaintFilters = { ...filters };
      delete complaintFilters.request_type;

      const paginationRequest = {
        page: requestPage,
        pageSize: requestPageSize,
        sortField: 'created_at',
        sortOrder: 'DESC',
      };
      const helpRequest = buildTicketsSearchPayload({
        currentPage: requestPage,
        pageSize: requestPageSize,
        sortField: 'created_at',
        sortOrder: 'DESC',
        appliedFilters: {
          ...EMPTY_TICKET_FILTERS,
          search: filters.search || '',
          type: 'issue',
        },
        activeTab: 'all',
      });
      const [complaintResponse, helpResponse] = await Promise.all([
        loadComplaints
          ? axiosInstance.post('/tickets/case/search', {
              pagination: paginationRequest,
              filters: complaintFilters,
            })
          : null,
        loadHelpRequests
          ? axiosInstance.post('/tickets/search', helpRequest)
          : null,
      ]);

      const complaints = (complaintResponse?.data?.data || []).map((row) => ({
        ...row,
        request_type: 'complaint',
      }));
      const helpRequests = (helpResponse?.data?.data || []).map((row) => ({
        ...row,
        request_type: 'help',
      }));
      const statusCounts = complaintResponse?.data?.statusCounts || {};
      const issueStatusCounts = helpResponse?.data?.statusCounts || {};

      if (combineFeeds) {
        const total =
          Number(complaintResponse?.data?.pagination?.total || 0) +
          Number(helpResponse?.data?.pagination?.total || 0);
        const combined = [...complaints, ...helpRequests].sort((a, b) => {
          const aCreated = Date.parse(a.created_at || '') || 0;
          const bCreated = Date.parse(b.created_at || '') || 0;
          return bCreated - aCreated || Number(b.id) - Number(a.id);
        });
        const firstIndex = (paginationState.page - 1) * paginationState.pageSize;
        setData(combined.slice(firstIndex, firstIndex + paginationState.pageSize));
        setPagination({
          page: paginationState.page,
          pageSize: paginationState.pageSize,
          total,
          totalPages: Math.ceil(total / paginationState.pageSize),
        });
      } else {
        const activeResponse = helpResponse || complaintResponse;
        setData(helpResponse ? helpRequests : complaints);
        setPagination(activeResponse?.data?.pagination || {
          page: paginationState.page,
          pageSize: paginationState.pageSize,
          total: 0,
          totalPages: 0,
        });
      }
      setStatusCounts(statusCounts);
      setIssueStatusCounts(issueStatusCounts);
    } catch (err) {
      setError(err?.response?.data?.message || 'Failed to load requests');
      setData([]);
      setStatusCounts({});
      setIssueStatusCounts({});
      setPagination({
        page: paginationState.page,
        pageSize: paginationState.pageSize,
        total: 0,
        totalPages: 0,
      });
    } finally {
      setLoading(false);
    }
  }, [
    filters,
    includeHelpRequests,
    includeComplaintCases,
    paginationState.page,
    paginationState.pageSize,
  ]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  return {
    data,
    loading,
    error,
    filters,
    setFilter,
    clearFilters,
    page: paginationState.page,
    setPage,
    pageSize: paginationState.pageSize,
    setPageSize,
    pagination,
    statusCounts,
    issueStatusCounts,
    refresh: fetchData,
  };
}
