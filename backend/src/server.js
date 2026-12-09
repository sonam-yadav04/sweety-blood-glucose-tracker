import 'dotenv/config';
import app from './app.js';
import { checkDbConnection } from './config/db.js';

const PORT = process.env.PORT || 5000;

app.listen(PORT, async () => {
  console.log(`Server is running on port ${PORT}`);

  const dbStatus = await checkDbConnection();
  if (dbStatus.ok) {
    console.log('Connected to PostgreSQL database');
  } else {
    console.warn(`PostgreSQL not connected yet: ${dbStatus.error}`);
  }
});
