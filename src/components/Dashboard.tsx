import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { authService } from '../services/authService';
import { organizationService } from '../services/organizationService';
import { Organization } from '../types';
import OrganizationManager from './OrganizationManager';
import UserManager from './UserManager';
import { useApiData, invalidateCache } from '../hooks/useApiData';

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'organizations' | 'users'>('organizations');
  const [selectedOrgId, setSelectedOrgId] = useState<number | null>(null);

  const { 
    data: organizations, 
    loading, 
    error, 
    refetch 
  } = useApiData<Organization[]>(
    'organizations',
    () => organizationService.getAll(),
    { 
      cacheTime: 10 * 60 * 1000,
      refetchInterval: 60 * 1000
    }
  );

  useEffect(() => {
    if (!authService.isAuthenticated()) {
      navigate('/login');
      return;
    }
  }, [navigate]);

  useEffect(() => {
    if (organizations && organizations.length > 0 && !selectedOrgId) {
      setSelectedOrgId(organizations[0].id);
    }
  }, [organizations, selectedOrgId]);

  const handleLogout = useCallback(() => {
    invalidateCache();
    authService.logout();
    navigate('/login');
  }, [navigate]);

  const handleOrganizationChange = useCallback(() => {
    invalidateCache('organizations');
    refetch();
  }, [refetch]);

  const handleOrganizationSelect = useCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    setSelectedOrgId(Number(e.target.value));
  }, []);

  const currentUser = useMemo(() => authService.getCurrentUser(), []);
  const safeOrganizations = useMemo(() => organizations || [], [organizations]);

  return (
    <div>
      <div className="header">
        <div className="header-content">
          <div>
            <h1>Mindful CRM</h1>
            <span style={{ fontSize: '14px', opacity: 0.8 }}>
              Logged in as: {currentUser?.email}
            </span>
          </div>
          <button onClick={handleLogout} className="btn btn-logout">
            Logout
          </button>
        </div>
      </div>

      <div className="container">
        <div className="tabs">
          <button 
            className={`tab ${activeTab === 'organizations' ? 'active' : ''}`}
            onClick={() => setActiveTab('organizations')}
          >
            Organizations
          </button>
          <button 
            className={`tab ${activeTab === 'users' ? 'active' : ''}`}
            onClick={() => setActiveTab('users')}
          >
            Users
          </button>
        </div>

        {error && (
          <div className="alert alert-error">
            {error}
            <button 
              onClick={refetch}
              style={{ 
                marginLeft: '10px', 
                fontSize: '12px',
                padding: '4px 8px'
              }}
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="loading">
            <div className="spinner"></div>
            <p>Loading...</p>
          </div>
        ) : (
          <>
            {activeTab === 'organizations' ? (
              <OrganizationManager 
                organizations={safeOrganizations}
                onOrganizationChange={handleOrganizationChange}
              />
            ) : (
              <>
                <div className="org-selector">
                  <label className="org-selector-label">
                    Select Organization:
                  </label>
                  <select 
                    className="org-select"
                    value={selectedOrgId || ''}
                    onChange={handleOrganizationSelect}
                  >
                    <option value="">-- Select Organization --</option>
                    {safeOrganizations.map(org => (
                      <option key={org.id} value={org.id}>
                        {org.name}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedOrgId ? (
                  <UserManager 
                    key={selectedOrgId}
                    organizationId={selectedOrgId}
                    organizationName={safeOrganizations.find(o => o.id === selectedOrgId)?.name || ''}
                  />
                ) : (
                  <div className="empty-state">
                    <p>Please select an organization to manage users.</p>
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default Dashboard;