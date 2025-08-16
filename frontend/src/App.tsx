import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from '@/hooks';
import { Layout, PrivateRoute } from '@/components';
import {
  LoginPage,
  DashboardPage,
  ClientsPage,
  ClientDetailPage,
  ClientFormPage,
  RecordsPage,
  GraphPage,
  ReportsPage,
} from '@/pages';
import { Box, CircularProgress } from '@mui/material';

const AppRoutes: React.FC = () => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <Box
        display="flex"
        justifyContent="center"
        alignItems="center"
        minHeight="100vh"
      >
        <CircularProgress />
      </Box>
    );
  }

  return (
    <Routes>
      {/* Public routes */}
      <Route path="/login" element={<LoginPage />} />
      
      {/* Private routes */}
      <Route
        path="/dashboard"
        element={
          <PrivateRoute>
            <Layout>
              <DashboardPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/clients"
        element={
          <PrivateRoute requiredRoles={['admin', 'supporter']}>
            <Layout>
              <ClientsPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/clients/new"
        element={
          <PrivateRoute requiredRoles={['admin', 'supporter']}>
            <Layout>
              <ClientFormPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/clients/:id"
        element={
          <PrivateRoute>
            <Layout>
              <ClientDetailPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/clients/:id/edit"
        element={
          <PrivateRoute requiredRoles={['admin', 'supporter']}>
            <Layout>
              <ClientFormPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/records"
        element={
          <PrivateRoute requiredRoles={['admin', 'supporter']}>
            <Layout>
              <RecordsPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/graph"
        element={
          <PrivateRoute>
            <Layout>
              <GraphPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      <Route
        path="/reports"
        element={
          <PrivateRoute>
            <Layout>
              <ReportsPage />
            </Layout>
          </PrivateRoute>
        }
      />
      
      {/* Default redirect based on auth status */}
      <Route 
        path="/" 
        element={
          <Navigate 
            to={isAuthenticated ? "/dashboard" : "/login"} 
            replace 
          />
        } 
      />
      
      {/* Catch all route */}
      <Route 
        path="*" 
        element={
          <Navigate 
            to={isAuthenticated ? "/dashboard" : "/login"} 
            replace 
          />
        } 
      />
    </Routes>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
};

export default App;