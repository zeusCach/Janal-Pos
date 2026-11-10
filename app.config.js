module.exports = ({ config }) => {
  const notaActualizacion = process.env.JANAL_UPDATE_NOTE?.trim();
  if (!notaActualizacion) return config;

  return {
    ...config,
    extra: { ...config.extra, notaActualizacion },
  };
};
