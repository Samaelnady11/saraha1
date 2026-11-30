import geoip from 'geoip-lite';

export const fromWhere = (req, res, next) => {
  const raw = req.headers['x-forwarded-for'] || req.headers['x-forward-for'] || req.ip;
  const ip = String(raw).split(',')[0].trim().replace('::ffff:', '');

  const geo = geoip.lookup(ip);
  req.clientIp = ip;
  req.location = geo ? { country: geo.country, city: geo.city } : null;
  next();
};