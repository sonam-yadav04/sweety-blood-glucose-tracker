import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import MonthlyGlucoseChart from '../components/MonthlyGlucoseChart.jsx';
import {
  getDailyReport,
  getMonthlyReport,
  getMonthToDateReport,
} from '../api/reportsApi.js';
import {
  TIME_SLOT_LABELS,
  formatMonthYear,
  getTodayDateString,
} from '../utils/readingHelpers.js';

const REPORT_TABS = [
  { id: 'daily', label: 'Daily Report' },
  { id: 'month-to-date', label: 'Month-to-date Report' },
  { id: 'monthly', label: 'Monthly Report' },
];

function formatStatValue(value) {
  return value === null || value === undefined ? '—' : `${value} mg/dl`;
}

function Reports() {
  const navigate = useNavigate();
  const today = getTodayDateString();

  const [activeTab, setActiveTab] = useState('daily');
  const [selectedDate, setSelectedDate] = useState(today);
  const [chartMonth, setChartMonth] = useState(today.slice(0, 7));
  const [reportData, setReportData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!selectedDate || selectedDate > getTodayDateString()) {
      return undefined;
    }

    let isMounted = true;

    async function fetchReport() {
      try {
        let data;
        if (activeTab === 'daily') {
          data = await getDailyReport(selectedDate);
        } else if (activeTab === 'month-to-date') {
          data = await getMonthToDateReport(selectedDate);
        } else {
          data = await getMonthlyReport(selectedDate);
        }

        if (isMounted) {
          setReportData(data);
          setError('');
          if (activeTab === 'monthly' && data?.period?.start_date) {
            setChartMonth(data.period.start_date.slice(0, 7));
          } else {
            setChartMonth(selectedDate.slice(0, 7));
          }
        }
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem('token');
          navigate('/login', { replace: true });
          return;
        }
        if (isMounted) {
          setReportData(null);
          setError(err.message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchReport();

    return () => {
      isMounted = false;
    };
  }, [activeTab, selectedDate, navigate]);

  function handleTabChange(nextTab) {
    if (nextTab === activeTab) return;
    setActiveTab(nextTab);
    if (!selectedDate) {
      setError('Please select a date.');
      setIsLoading(false);
      return;
    }
    if (selectedDate > getTodayDateString()) {
      setError('Date cannot be in the future.');
      setIsLoading(false);
      return;
    }
    setError('');
    setIsLoading(true);
  }

  function handleDateChange(nextDate) {
    setSelectedDate(nextDate);
    setReportData(null);

    if (!nextDate) {
      setError('Please select a date.');
      setIsLoading(false);
      return;
    }

    if (nextDate > getTodayDateString()) {
      setError('Date cannot be in the future.');
      setIsLoading(false);
      return;
    }

    setError('');
    setIsLoading(true);
  }

  const summary = reportData?.summary;
  const hasReadings = (summary?.total_readings ?? 0) > 0;

  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="page-content">
        <section className="content-card">
          <div className="readings-header">
            <div>
              <h1>Glucose Reports</h1>
              <p className="page-subtitle">
                Review daily, month-to-date, and previous-month summaries.
              </p>
            </div>

            <div className="filter-controls">
              <label htmlFor="report-date" className="filter-label">
                Reference date
              </label>
              <input
                id="report-date"
                type="date"
                className="filter-input"
                value={selectedDate}
                max={today}
                onChange={(e) => handleDateChange(e.target.value)}
              />
            </div>
          </div>

          <div className="report-tabs" role="tablist" aria-label="Report type">
            {REPORT_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={
                  activeTab === tab.id
                    ? 'report-tab report-tab-active'
                    : 'report-tab'
                }
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="alert alert-error form-alert" role="alert">
              {error}
            </div>
          )}

          {isLoading && (
            <p className="muted-text report-loading">Loading report...</p>
          )}

          {!isLoading && !error && reportData && (
            <div className="report-body">
              <div className="report-meta">
                {activeTab === 'daily' && (
                  <span className="period-pill">
                    Selected date: <strong>{reportData.date}</strong>
                  </span>
                )}

                {activeTab === 'month-to-date' && reportData.period && (
                  <span className="period-pill">
                    Period:{' '}
                    <strong>
                      {reportData.period.start_date} to{' '}
                      {reportData.period.end_date}
                    </strong>
                  </span>
                )}

                {activeTab === 'monthly' && reportData.period && (
                  <span className="period-pill">
                    Report month:{' '}
                    <strong>
                      {formatMonthYear(reportData.period.start_date)}
                    </strong>{' '}
                    ({reportData.period.start_date} to{' '}
                    {reportData.period.end_date})
                  </span>
                )}
              </div>

              <div className="stats-grid">
                <div className="stat-card">
                  <span className="stat-label">Highest Glucose</span>
                  <strong className="stat-value">
                    {formatStatValue(summary?.highest)}
                  </strong>
                </div>

                <div className="stat-card">
                  <span className="stat-label">Lowest Glucose</span>
                  <strong className="stat-value">
                    {formatStatValue(summary?.lowest)}
                  </strong>
                </div>

                <div className="stat-card">
                  <span className="stat-label">Average Glucose</span>
                  <strong className="stat-value">
                    {formatStatValue(summary?.average)}
                  </strong>
                </div>

                <div className="stat-card">
                  <span className="stat-label">Total Readings</span>
                  <strong className="stat-value">
                    {summary?.total_readings ?? 0}
                  </strong>
                </div>
              </div>

              {!hasReadings ? (
                <p className="empty-state">
                  {activeTab === 'daily' &&
                    `No readings recorded on ${reportData.date}.`}
                  {activeTab === 'month-to-date' &&
                    `No readings recorded between ${reportData.period?.start_date} and ${reportData.period?.end_date}.`}
                  {activeTab === 'monthly' &&
                    `No readings recorded for ${formatMonthYear(reportData.period?.start_date)}.`}
                </p>
              ) : (
                activeTab === 'daily' && (
                  <div className="report-readings-section">
                    <h2>Readings on {reportData.date}</h2>
                    <div className="table-wrapper">
                      <table className="readings-table">
                        <thead>
                          <tr>
                            <th>Time Slot</th>
                            <th>Glucose (mg/dl)</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(reportData.readings || []).map((reading) => (
                            <tr key={reading.id}>
                              <td>
                                <span className="slot-badge">
                                  {TIME_SLOT_LABELS[reading.time_slot] ||
                                    reading.time_slot}
                                </span>
                              </td>
                              <td className="glucose-cell">
                                {reading.glucose_value} mg/dl
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )
              )}
            </div>
          )}
        </section>

        <MonthlyGlucoseChart
          month={chartMonth}
          onMonthChange={setChartMonth}
        />
      </main>
    </div>
  );
}

export default Reports;
