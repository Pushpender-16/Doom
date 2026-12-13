// Local signaling + static server. Run: node server.js
const express = require('express'), http = require('http'), https = require('https');
const os = require('os'), path = require('path');
const { ExpressPeerServer } = require('peer');

const app = express();
app.get('/peerjs.min.js', (q, r) => r.sendFile(path.join(__dirname, 'node_modules/peerjs/dist/peerjs.min.js')));
app.get('/', (q, r) => r.sendFile(path.join(__dirname, 'ascii-live.html')));

const cloud = !!process.env.PORT;              // Render/Railway etc. give TLS themselves
const PORT = process.env.PORT || 3443;
app.get("/health", (req, res) => {
    res.status(200).json({
        status: "OK",
        message: "Server is running"
    });
});
(async () => {
  let server;
  const ips = Object.values(os.networkInterfaces()).flat()
    .filter(i => i.family === 'IPv4' && !i.internal).map(i => i.address);
  if (cloud) server = http.createServer(app);
  else {
    const sp = require('selfsigned');
    const pems = await Promise.resolve(sp.generate([{ name: 'commonName', value: 'localhost' }], {
      days: 365, keySize: 2048, algorithm: 'sha256',
      extensions: [{ name: 'subjectAltName', altNames: [
        { type: 2, value: 'localhost' }, { type: 7, ip: '127.0.0.1' }, ...ips.map(ip => ({ type: 7, ip }))] }]
    }));
    server = https.createServer({ key: pems.private, cert: pems.cert }, app);
  }
  app.use('/peerjs', ExpressPeerServer(server, { allow_discovery: false }));
  server.listen(PORT, '0.0.0.0', () => {
    console.log('\n  ASCII Live Studio running\n');
    console.log('  This PC :  https://localhost:' + PORT);
    ips.forEach(ip => console.log('  Phone   :  https://' + ip + ':' + PORT));
    console.log('\n  Browser warning aaye to: Advanced -> Proceed (self-signed cert, safe on your own WiFi)\n');
  });
})();
