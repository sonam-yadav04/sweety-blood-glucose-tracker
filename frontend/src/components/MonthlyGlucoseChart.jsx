import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { getMonthlyReadingsReport } from '../api/reportsApi.js';
import {
  TIME_SLOT_LABELS,
  formatMonthYear,
  getTodayDateString,
} from '../utils/readingHelpers.js';

function CustomGlucoseTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0].payload;

  return (
    <div className="chart-tooltip">
      <p className="chart-tooltip-date">{point.reading_date}</p>
      <p className="chart-tooltip-slot">{point.slotLabel}</p>
      <p className="chart-tooltip-value">{point.glucose_value} mg/dL</p>
    </div>
  );
}

function MonthlyGlucoseChart({ month, onMonthChange }) {
  const navigate = useNavigate();
  const currentMonth = getTodayDateString().slice(0, 7);

  const [readings, setReadings] = useState([]);
  const [loadedMonth, setLoadedMonth] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!month || month > getTodayDateString().slice(0, 7)) {
      return undefined;
    }

    let isMounted = true;

    async function fetchMonthlyReadings() {
      try {
        const data = await getMonthlyReadingsReport(month);
        if (isMounted) {
          setReadings(data.readings || []);
          setError('');
          setLoadedMonth(month);
        }
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem('token');
          navigate('/login', { replace: true });
          return;
        }
        if (isMounted) {
          setReadings([]);
          setError(err.message);
          setLoadedMonth(month);
        }
      }
    }

    fetchMonthlyReadings();

    return () => {
      isMounted = false;
    };
  }, [month, navigate]);

  function handleMonthInputChange(nextMonth) {
    if (onMonthChange) {
      onMonthChange(nextMonth);
    }

    if (!nextMonth) {
      setReadings([]);
      setError('Please select a month.');
      return;
    }

    if (nextMonth > getTodayDateString().slice(0, 7)) {
      setReadings([]);
      setError('Month cannot be in the future.');
      return;
    }

    setError('');
  }

  const isLoading =
    Boolean(month) &&
    month <= currentMonth &&
    !error &&
    loadedMonth !== month;

  const chartData = readings.map((reading) => ({
    ...reading,
    pointKey: `${reading.reading_date}__${reading.time_slot}`,
    slotLabel: TIME_SLOT_LABELS[reading.time_slot] || reading.time_slot,
  }));

  const monthTitle = month ? formatMonthYear(`${month}-01`) : 'Selected Month';

  return (
    <section className="content-card">
      <div className="readings-header">
        <div>
          <h2>Monthly Glucose Trend</h2>
          <p className="page-subtitle">
            {month
              ? `Glucose readings across ${monthTitle} (mg/dL)`
              : 'Select a month to view your glucose trend'}
          </p>
        </div>

        <div className="filter-controls">
          <label htmlFor="chart-month" className="filter-label">
            Month
          </label>
          <input
            id="chart-month"
            type="month"
            className="filter-input"
            value={month}
            max={currentMonth}
            onChange={(e) => handleMonthInputChange(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          {error}
        </div>
      )}

      {isLoading ? (
        <p className="muted-text">Loading monthly chart...</p>
      ) : !error && chartData.length === 0 ? (
        <p className="empty-state">
          No glucose readings found for {monthTitle}. Add readings to visualize
          your monthly trend.
        </p>
      ) : (
        !error && (
          <div className="chart-container">
            <ResponsiveContainer width="100%" height={320}>
              <LineChart
                data={chartData}
                margin={{ top: 14, right: 18, left: 4, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--chart-grid)" />
                <XAxis
                  dataKey="pointKey"
                  tickFormatter={(value) => String(value).split('__')[0].slice(5)}
                  minTickGap={24}
                  stroke="var(--chart-axis)"
                  fontSize={12}
                  tickMargin={8}
                />
                <YAxis
                  domain={['dataMin - 10', 'dataMax + 10']}
                  stroke="var(--chart-axis)"
                  fontSize={12}
                  width={54}
                  tickFormatter={(value) => `${value}`}
                />
                <Tooltip content={<CustomGlucoseTooltip />} />
                <Line
                  type="monotone"
                  dataKey="glucose_value"
                  name="Glucose (mg/dL)"
                  stroke="var(--chart-line)"
                  strokeWidth={2.5}
                  dot={{
                    r: 4,
                    fill: 'var(--chart-line)',
                    stroke: 'var(--bg-surface)',
                    strokeWidth: 2,
                  }}
                  activeDot={{
                    r: 6,
                    fill: 'var(--chart-line)',
                    stroke: 'var(--bg-surface)',
                    strokeWidth: 2,
                  }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )
      )}
    </section>
  );
}

export default MonthlyGlucoseChart;
