import express from 'express';
import bodyParser from 'body-parser';
import { createReadStream } from 'node:fs';
import crypto from 'node:crypto';
import http from 'node:http';
import { lookup } from 'node:dns';
import { BlockList } from 'node:net';
import appSrc from './app.js';

const blocked = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.0.2.0', 24],
  ['192.88.99.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['198.51.100.0', 24],
  ['203.0.113.0', 24],
  ['224.0.0.0', 3],
]) {
  blocked.addSubnet(address, prefix);
}

http.globalAgent.createConnection = (options, callback) => {
  lookup(options.host, { family: 4 }, (error, address, family) => {
    if (error) return callback(error);
    if (family !== 4 || blocked.check(address)) {
      return callback(new Error('The address is outside the public IPv4 network'));
    }

    const socket = http.Agent.prototype.createConnection({
      ...options,
      host: address,
      family: 4,
      localAddress: undefined,
    });
    callback(null, socket);
  });
};

const app = appSrc(express, bodyParser, createReadStream, crypto, http);
app.listen(process.env.PORT || 3000);
