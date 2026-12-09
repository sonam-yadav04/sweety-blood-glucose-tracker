import Navbar from '../components/Navbar.jsx';

function Readings() {
  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="page-content">
        <section className="content-card">
          <h1>Readings</h1>
          <p className="page-subtitle">
            Blood glucose reading management will be implemented here in the
            next step.
          </p>
        </section>
      </main>
    </div>
  );
}

export default Readings;
