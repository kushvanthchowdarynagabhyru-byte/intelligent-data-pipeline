import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './styles/global.css';

import Layout   from './components/Layout';
import Dashboard from './pages/Dashboard';
import Pipelines from './pages/Pipelines';
import Runs      from './pages/Runs';
import Logs      from './pages/Logs';
import Metrics   from './pages/Metrics';
import Settings  from './pages/Settings';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Layout />}>
          <Route index           element={<Dashboard />} />
          <Route path="pipelines" element={<Pipelines />} />
          <Route path="runs"      element={<Runs />} />
          <Route path="logs"      element={<Logs />} />
          <Route path="metrics"   element={<Metrics />} />
          <Route path="settings"  element={<Settings />} />
        </Route>
      </Routes>
    </BrowserRouter>
  </React.StrictMode>
);
