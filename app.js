export default (express, bodyParser, createReadStream, crypto, http) => {
  const app = express();
  const login = 'mrrufrus';
  const CORS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,OPTIONS,DELETE',
    'Access-Control-Allow-Headers': 'x-test, Content-Type, Accept, Access-Control-Allow-Headers, ngrok-skip-browser-warning',
  };

  app.enable('strict routing');
  app.use((req, res, next) => {
    res.set(CORS);

    if (!req.path.endsWith('/')) {
      const path = req.path.startsWith('//') ? '/.' + req.path : req.path;
      const query = req.originalUrl.slice(req.path.length);
      return res.redirect(308, path + '/' + query);
    }

    next();
  });

  const sendLogin = (req, res) => res.type('text/plain').send(login);
  app.get('/login/', sendLogin);

  app.get('/code/', (req, res, next) => {
    const path = import.meta.url.substring(7);
    const localPath = /^\/[A-Za-z]:\//.test(path) ? path.substring(1) : path;
    const source = createReadStream(decodeURIComponent(localPath));
    source.on('error', next);
    res.on('close', () => source.destroy());
    source.pipe(res.type('text/plain'));
  });

  app.get('/sha1/:input/', (req, res) => {
    const hash = crypto.createHash('sha1').update(req.params.input).digest('hex');
    res.type('text/plain').send(hash);
  });

  const requestResource = (req, res) => {
    const addr = req.query.addr ?? req.body?.addr;
    const target = typeof addr === 'string' ? URL.parse(addr) : null;
    if (!target || target.protocol !== 'http:' || target.username || target.password) {
      return res.status(400).type('text/plain').send('Invalid HTTP address');
    }

    const fail = () => {
      if (res.destroyed || res.writableEnded) return;
      if (res.headersSent) return res.destroy();
      res.status(502).type('text/plain').send('Unable to retrieve resource');
    };

    const upstream = http.get(target, { signal: AbortSignal.timeout(10000) }, (response) => {
      response.on('error', fail);
      response.pipe(res.type('text/plain'));
    });
    upstream.on('error', fail);
    res.on('close', () => upstream.destroy());
  };

  app.route('/req/')
    .get(requestResource)
    .post(bodyParser.urlencoded({ extended: false }), requestResource);
  app.all(/.*/, sendLogin);

  app.use((error, req, res, next) => {
    if (res.headersSent) return next(error);
    res.status(error.status || 500).type('text/plain').send('Request failed');
  });

  return app;
};
