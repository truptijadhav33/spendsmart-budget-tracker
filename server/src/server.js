import app from './app.js';
import { connectDB, disconnectDB } from './config/db.js';

const port = Number(process.env.PORT) || 5000;
const SHUTDOWN_TIMEOUT_MS = 10_000;
let server;
let shuttingDown = false;

async function startServer() {
  try {
    await connectDB(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    server = app.listen(port, () => {
      console.log(`SpendSmart API listening on http://localhost:${port}`);
    });

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        console.error(`Port ${port} is already in use`);
      } else {
        console.error(`Server error: ${error.message}`);
      }

      process.exit(1);
    });
  } catch (error) {
    console.error(`Failed to start server: ${error.message}`);
    process.exit(1);
  }
}

async function shutdown(signal) {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;
  console.log(`Received ${signal}, shutting down`);

  if (!server) {
    await disconnectDB().catch(() => {});
    process.exit(0);
    return;
  }

  const forceExitTimer = setTimeout(() => {
    console.error('Shutdown timed out; forcing exit');
    server?.closeAllConnections?.();
    process.exit(1);
  }, SHUTDOWN_TIMEOUT_MS);

  server.close(async (error) => {
    clearTimeout(forceExitTimer);

    if (error) {
      console.error(`Failed to close server: ${error.message}`);
    }

    try {
      await disconnectDB();
    } catch (dbError) {
      console.error(`Failed to close database connection: ${dbError.message}`);
    }

    process.exit(error ? 1 : 0);
  });

  server.closeIdleConnections?.();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
