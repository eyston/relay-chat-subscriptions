import http from 'http';
import express from 'express';
import graphQLHTTP from 'express-graphql';
import path from 'path';
import webpack from 'webpack';
import compression from 'compression';
import webpackMiddleware from 'webpack-dev-middleware';
import IO from 'socket.io';

import {schema} from './src/schema';
import {connect} from './src/server/socket';
import * as bots from './src/server/bots';

const APP_PORT = 3000;

const compiler = webpack({
  entry: path.resolve(__dirname, 'src', 'app.js'),
  output: {filename: 'app.js', path: '/'},
  module: {
    loaders: [{
      exclude: /node_modules/,
      loader: 'babel'
    }]
  }
});

const app = express();
const server = http.Server(app);
const io = IO(server);

io.on('connect', connect);

bots.start();

// Log one line per request: method, path (query string stripped, since GraphQL
// GET requests carry query/variables there), status, duration. No bodies or headers.
app.use((req, res, next) => {
  const start = Date.now();
  let logged = false;
  const log = (status) => {
    if (logged) return;
    logged = true;
    const urlPath = req.originalUrl.split('?')[0];
    const line = `${req.method} ${urlPath} ${status} ${Date.now() - start}ms`;
    if (status === 'aborted' || status >= 500) {
      console.error(line);
    } else {
      console.log(line);
    }
  };
  res.on('finish', () => log(res.statusCode));
  res.on('close', () => log('aborted'));
  next();
});

app.use(compression());
app.use(express.static(path.resolve(__dirname, 'public')));

app.use('/graphql', graphQLHTTP({schema, rootValue: {}, pretty:true, graphiql:true}));
app.use(webpackMiddleware(compiler, {
  contentBase: '/public/',
  publicPath: '/js/',
  stats: {colors: true, chunks: false}
}));

server.listen(APP_PORT, () => {
  console.log(`App is now running on http://localhost:${APP_PORT}`);
});
