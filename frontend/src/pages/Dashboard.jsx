import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import MonthlyGlucoseChart from '../components/MonthlyGlucoseChart.jsx';
import { getCurrentUser } from '../api/authApi.js';
import { getTodayDateString } from '../utils/readingHelpers.js';

function Dashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [chartMonth, setChartMonth] = useState(
    getTodayDateString().slice(0, 7)
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadCurrentUser() {
      try {
        const data = await getCurrentUser();
        if (isMounted) {
          setUser(data.user);
        }
      } catch (err) {
        if (err.status === 401 || err.status === 404) {
          localStorage.removeItem('token');
          navigate('/login', { replace: true });
          return;
        }

        if (isMounted) {
          setError(err.message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadCurrentUser();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="page-content">
        {isLoading && (
          <div className="content-card">
            <p className="muted-text">Loading your dashboard...</p>
          </div>
        )}

        {!isLoading && error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        {!isLoading && user && (
          <>
            <section className="content-card">
              <h1>Welcome, {user.name}!</h1>
              <p className="page-subtitle">
                Signed in as {user.email}. Manage your blood glucose readings
                and view your reports from the navigation bar above.
              </p>
            </section>

            <section className="dashboard-grid">
              <div className="content-card">
                <h2>Blood Glucose Readings</h2>
                <p className="muted-text">
                  Log and review up to four daily readings across morning and
                  meal-time slots.
                </p>
                <Link to="/readings" className="card-link">
                  Go to Readings
                </Link>
              </div>

              <div className="content-card">
                <h2>Glucose Reports</h2>
                <p className="muted-text">
                  Check your daily, month-to-date, and monthly glucose
                  summaries.
                </p>
                <Link to="/reports" className="card-link">
                  Go to Reports
                </Link>
              </div>
            </section>

            <MonthlyGlucoseChart
              month={chartMonth}
              onMonthChange={setChartMonth}
            />
          </>
        )}
      </main>
    </div>
  );
}

export default Dashboard;
