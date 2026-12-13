export const getHealthStatus = (req, res) => {
  res.status(200).json({
    status: 'ok',
    service: 'HeatWatch Backend',
    timestamp: new Date().toISOString(),
  });
};
