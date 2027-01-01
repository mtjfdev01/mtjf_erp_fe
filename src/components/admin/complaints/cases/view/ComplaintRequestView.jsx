import React from 'react';
import { useSearchParams } from 'react-router-dom';
import ViewTicket from '../../tickets/view';
import ViewComplaintCase from './ComplaintCaseView';

export default function ComplaintRequestView() {
  const [searchParams] = useSearchParams();
  return searchParams.get('request') === 'help'
    ? <ViewTicket />
    : <ViewComplaintCase />;
}
