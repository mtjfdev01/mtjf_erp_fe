import React from 'react';
import ComplaintsCaseList from './list';

export default function ComplaintsCasePage({
  issuesOnly = false,
  complaintsOnly = false,
}) {
  return (
    <ComplaintsCaseList
      issuesOnly={issuesOnly}
      complaintsOnly={complaintsOnly}
    />
  );
}
