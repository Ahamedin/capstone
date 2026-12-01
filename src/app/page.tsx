'use client';

import React from 'react';
import { AppProvider, useApp } from '@/context/AppContext';
import AppShell from '@/components/layout/AppShell';
import StudentPortalView from '@/components/student/StudentPortalView';
import StaffPortalView from '@/components/staff/StaffPortalView';
import ManagementPortalView from '@/components/management/ManagementPortalView';

function PortalDispatcher() {
  const { currentRole } = useApp();

  return (
    <AppShell>
      {(activeTab, onNavigate) => {
        if (currentRole === 'STUDENT') {
          return <StudentPortalView activeTab={activeTab} />;
        }
        if (
          currentRole === 'CLUB' &&
          ['event_mgmt', 'credit_records', 'cert_oversight'].includes(activeTab)
        ) {
          return <ManagementPortalView activeTab={activeTab} />;
        }
        if (currentRole === 'STAFF' || currentRole === 'CLUB') {
          return <StaffPortalView activeTab={activeTab} onNavigate={onNavigate} />;
        }
        return <ManagementPortalView activeTab={activeTab} />;
      }}
    </AppShell>
  );
}

export default function HomePage() {
  return (
    <AppProvider>
      <PortalDispatcher />
    </AppProvider>
  );
}
