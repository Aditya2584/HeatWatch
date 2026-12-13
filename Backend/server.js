import express from 'express';
import cors from 'cors';
import { config } from './src/config/env.js';
import healthRoutes from './src/routes/healthRoutes.js';
import { notFoundHandler, errorHandler } from './src/middleware/errorMiddleware.js';

const app = express();

app.use(
  cors({
    origin: config.clientOrigin,
    credentials: true,
  })
);
app.use(express.json());

app.use('/api/health', healthRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

app.listen(config.port, () => {
  console.log(`HeatWatch backend running on http://localhost:${config.port}`);
});
