import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Navbar from '../components/Navbar.jsx';
import {
  createReading,
  deleteReading,
  getReadings,
  updateReading,
} from '../api/readingsApi.js';
import {
  TIME_SLOT_LABELS,
  TIME_SLOT_OPTIONS,
  getTodayDateString,
} from '../utils/readingHelpers.js';

const PAGE_LIMIT = 20;

function Readings() {
  const navigate = useNavigate();
  const today = getTodayDateString();

  // Form state (used for both creating and editing)
  const [readingDate, setReadingDate] = useState(today);
  const [timeSlot, setTimeSlot] = useState('morning');
  const [glucoseValue, setGlucoseValue] = useState('');
  const [editingId, setEditingId] = useState(null);

  // List, filter, and pagination state
  const [readings, setReadings] = useState([]);
  const [filterDate, setFilterDate] = useState('');
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  // Feedback state
  const [formError, setFormError] = useState('');
  const [listError, setListError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  const handleAuthError = useCallback(
    (err) => {
      if (err.status === 401) {
        localStorage.removeItem('token');
        navigate('/login', { replace: true });
        return true;
      }
      return false;
    },
    [navigate]
  );

  const loadReadings = useCallback(
    async (selectedDate = '', targetPage = 1) => {
      if (selectedDate && selectedDate > getTodayDateString()) {
        setReadings([]);
        setTotal(0);
        setTotalPages(0);
        setListError('Date cannot be in the future.');
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setListError('');

      try {
        const res = await getReadings({
          date: selectedDate,
          page: targetPage,
          limit: PAGE_LIMIT,
        });
        setReadings(res.data || []);
        setTotal(res.total ?? 0);
        setTotalPages(res.totalPages ?? 0);
      } catch (err) {
        if (handleAuthError(err)) return;
        setListError(err.message);
      } finally {
        setIsLoading(false);
      }
    },
    [handleAuthError]
  );

  useEffect(() => {
    if (filterDate && filterDate > getTodayDateString()) {
      return undefined;
    }

    let isMounted = true;

    async function fetchPaginatedReadings() {
      try {
        const res = await getReadings({
          date: filterDate,
          page,
          limit: PAGE_LIMIT,
        });
        if (isMounted) {
          setReadings(res.data || []);
          setTotal(res.total ?? 0);
          setTotalPages(res.totalPages ?? 0);
          setListError('');
        }
      } catch (err) {
        if (err.status === 401) {
          localStorage.removeItem('token');
          navigate('/login', { replace: true });
          return;
        }
        if (isMounted) {
          setListError(err.message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchPaginatedReadings();

    return () => {
      isMounted = false;
    };
  }, [filterDate, page, navigate]);

  function handleFilterChange(nextDate) {
    setFilterDate(nextDate);
    setPage(1);
    setListError('');

    if (nextDate && nextDate > getTodayDateString()) {
      setReadings([]);
      setTotal(0);
      setTotalPages(0);
      setListError('Date cannot be in the future.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
  }

  function handlePageChange(nextPage) {
    if (nextPage < 1 || (totalPages > 0 && nextPage > totalPages)) {
      return;
    }
    setPage(nextPage);
    setListError('');
    setIsLoading(true);
  }

  function resetForm() {
    setReadingDate(getTodayDateString());
    setTimeSlot('morning');
    setGlucoseValue('');
    setEditingId(null);
  }

  function validateForm() {
    if (!readingDate) {
      return 'Reading date is required.';
    }

    if (readingDate > getTodayDateString()) {
      return 'Date cannot be in the future.';
    }

    if (!TIME_SLOT_LABELS[timeSlot]) {
      return 'Please select a valid time slot.';
    }

    const trimmedGlucose = String(glucoseValue).trim();
    if (!trimmedGlucose) {
      return 'Please enter a glucose value.';
    }

    const parsedGlucose = Number(trimmedGlucose);
    if (!Number.isInteger(parsedGlucose)) {
      return 'Glucose value must be a whole number.';
    }

    if (parsedGlucose < 40 || parsedGlucose > 600) {
      return 'Value must be between 40 and 600 mg/dl.';
    }

    return '';
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setSuccessMessage('');

    const validationError = validateForm();
    if (validationError) {
      setFormError(validationError);
      return;
    }

    const payload = {
      reading_date: readingDate,
      time_slot: timeSlot,
      glucose_value: Number(String(glucoseValue).trim()),
    };

    setIsSubmitting(true);

    try {
      if (editingId !== null) {
        const res = await updateReading(editingId, payload);
        setSuccessMessage(res.message || 'Reading updated successfully.');
        resetForm();
        await loadReadings(filterDate, page);
      } else {
        const res = await createReading(payload);
        setSuccessMessage(res.message || 'Reading added successfully.');
        resetForm();
        if (page !== 1) {
          setIsLoading(true);
          setPage(1);
        } else {
          await loadReadings(filterDate, 1);
        }
      }
    } catch (err) {
      if (handleAuthError(err)) return;
      setFormError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleEditClick(reading) {
    setFormError('');
    setSuccessMessage('');
    setEditingId(reading.id);
    setReadingDate(reading.reading_date);
    setTimeSlot(reading.time_slot);
    setGlucoseValue(String(reading.glucose_value));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleCancelEdit() {
    setFormError('');
    resetForm();
  }

  async function handleDelete(reading) {
    const slotLabel = TIME_SLOT_LABELS[reading.time_slot] || reading.time_slot;
    const confirmed = window.confirm(
      `Delete the ${slotLabel} reading on ${reading.reading_date} (${reading.glucose_value} mg/dl)?`
    );

    if (!confirmed) {
      return;
    }

    setListError('');
    setSuccessMessage('');
    setDeletingId(reading.id);

    try {
      const res = await deleteReading(reading.id);
      if (editingId === reading.id) {
        resetForm();
      }
      setSuccessMessage(res.message || 'Reading deleted successfully.');

      if (readings.length === 1 && page > 1) {
        setIsLoading(true);
        setPage((prev) => prev - 1);
      } else {
        await loadReadings(filterDate, page);
      }
    } catch (err) {
      if (handleAuthError(err)) return;
      setListError(err.message);
    } finally {
      setDeletingId(null);
    }
  }

  const isFirstPage = page <= 1;
  const isLastPage = totalPages === 0 || page >= totalPages;

  return (
    <div className="dashboard-layout">
      <Navbar />

      <main className="page-content">
        <section className="content-card">
          <h1>
            {editingId !== null
              ? 'Edit Blood Glucose Reading'
              : 'Add Blood Glucose Reading'}
          </h1>
          <p className="page-subtitle">
            Record up to four readings per day (40–600 mg/dl).
          </p>

          {successMessage && (
            <div className="alert alert-success form-alert" role="status">
              {successMessage}
            </div>
          )}

          {formError && (
            <div className="alert alert-error form-alert" role="alert">
              {formError}
            </div>
          )}

          <form className="reading-form" onSubmit={handleSubmit} noValidate>
            <div className="reading-form-grid">
              <div className="form-group">
                <label htmlFor="reading-date">Reading Date</label>
                <input
                  id="reading-date"
                  type="date"
                  value={readingDate}
                  max={today}
                  onChange={(e) => setReadingDate(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>

              <div className="form-group">
                <label htmlFor="time-slot">Time Slot</label>
                <select
                  id="time-slot"
                  value={timeSlot}
                  onChange={(e) => setTimeSlot(e.target.value)}
                  disabled={isSubmitting}
                  required
                >
                  {TIME_SLOT_OPTIONS.map((slot) => (
                    <option key={slot.value} value={slot.value}>
                      {slot.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label htmlFor="glucose-value">Glucose Value (mg/dl)</label>
                <input
                  id="glucose-value"
                  type="number"
                  min="40"
                  max="600"
                  step="1"
                  placeholder="e.g. 110"
                  value={glucoseValue}
                  onChange={(e) => setGlucoseValue(e.target.value)}
                  disabled={isSubmitting}
                  required
                />
              </div>
            </div>

            <div className="form-actions">
              <button
                type="submit"
                className="btn-primary btn-auto"
                disabled={isSubmitting}
              >
                {isSubmitting
                  ? editingId !== null
                    ? 'Updating...'
                    : 'Saving...'
                  : editingId !== null
                    ? 'Update Reading'
                    : 'Save Reading'}
              </button>

              {editingId !== null && (
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={handleCancelEdit}
                  disabled={isSubmitting}
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </section>

        <section className="content-card">
          <div className="readings-header">
            <div>
              <h2>Reading History</h2>
              <p className="page-subtitle">
                {filterDate
                  ? `Showing readings for ${filterDate}`
                  : 'Showing all recorded readings'}
              </p>
            </div>

            <div className="filter-controls">
              <label htmlFor="filter-date" className="filter-label">
                Filter by date
              </label>
              <input
                id="filter-date"
                type="date"
                className="filter-input"
                value={filterDate}
                max={today}
                onChange={(e) => handleFilterChange(e.target.value)}
              />
              {filterDate && (
                <button
                  type="button"
                  className="btn-secondary btn-sm"
                  onClick={() => handleFilterChange('')}
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {listError && (
            <div className="alert alert-error" role="alert">
              {listError}
            </div>
          )}

          {isLoading ? (
            <p className="muted-text">Loading readings...</p>
          ) : readings.length === 0 ? (
            <>
              <p className="empty-state">
                {filterDate
                  ? `No readings found for ${filterDate}.`
                  : 'No readings available yet. Add your first reading above.'}
              </p>
              <div className="pagination-bar">
                <span className="pagination-info">
                  Page {totalPages === 0 ? 0 : page} of {totalPages} ({total}{' '}
                  total)
                </span>
                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    disabled
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          ) : (
            <>
              <div className="table-wrapper">
                <table className="readings-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time Slot</th>
                      <th>Glucose (mg/dl)</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {readings.map((reading) => (
                      <tr key={reading.id}>
                        <td>{reading.reading_date}</td>
                        <td>
                          <span className="slot-badge">
                            {TIME_SLOT_LABELS[reading.time_slot] ||
                              reading.time_slot}
                          </span>
                        </td>
                        <td className="glucose-cell">
                          {reading.glucose_value} mg/dl
                        </td>
                        <td>
                          <div className="table-actions">
                            <button
                              type="button"
                              className="btn-secondary btn-sm"
                              onClick={() => handleEditClick(reading)}
                              disabled={deletingId === reading.id}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn-danger-outline btn-sm"
                              onClick={() => handleDelete(reading)}
                              disabled={deletingId === reading.id}
                            >
                              {deletingId === reading.id
                                ? 'Deleting...'
                                : 'Delete'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="pagination-bar">
                <span className="pagination-info">
                  Page {page} of {totalPages} ({total} total reading
                  {total === 1 ? '' : 's'})
                </span>

                <div className="pagination-controls">
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => handlePageChange(page - 1)}
                    disabled={isLoading || isFirstPage}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-sm"
                    onClick={() => handlePageChange(page + 1)}
                    disabled={isLoading || isLastPage}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}

export default Readings;
