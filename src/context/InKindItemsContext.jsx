import React, { createContext, useContext, useState, useEffect } from 'react';
import axiosInstance from '../utils/axios';
import { useAuth } from './AuthContext';

const InKindItemsContext = createContext(null);

export const InKindItemsProvider = ({ children }) => {
  const { user, loading: authLoading } = useAuth();
  const [inKindItems, setInKindItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchInKindItems = async () => {
    try {
      setLoading(true);
      setError('');

      const response = await axiosInstance.get('/dms/in-kind-items/list', {
        params: { page: 1, pageSize: 1000 },
      });

      if (response.data.success) {
        setInKindItems(response?.data?.data?.data || []);
      } else {
        setError('Failed to fetch in-kind items');
      }
    } catch (err) {
      if (err?.silent || err?.isAuthRedirect) {
        setInKindItems([]);
        setError('');
        return;
      }
      console.error('Error fetching in-kind items:', err);
      setError('Failed to fetch in-kind items. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const refetchInKindItems = () => {
    if (!user?.id) return;
    fetchInKindItems();
  };

  useEffect(() => {
    if (authLoading) return;
    if (!user?.id) {
      setInKindItems([]);
      setError('');
      setLoading(false);
      return;
    }
    fetchInKindItems();
  }, [authLoading, user?.id]);

  const value = {
    inKindItems,
    loading,
    error,
    refetchInKindItems,
  };

  return (
    <InKindItemsContext.Provider value={value}>
      {children}
    </InKindItemsContext.Provider>
  );
};

export const useInKindItems = () => {
  const context = useContext(InKindItemsContext);
  if (!context) {
    throw new Error('useInKindItems must be used within an InKindItemsProvider');
  }
  return context;
};
