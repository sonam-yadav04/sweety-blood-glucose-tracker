import Navbar from '../components/Navbar.jsx';

function Reports() {
  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="page-content">
        <section className="content-card">
          <h1>Reports</h1>
          <p className="page-subtitle">
            Daily, month-to-date, and monthly glucose reports will be
            implemented here in a later step.
          </p>
        </section>
      </main>
    </div>
  );
}

export default Reports;
