import http from 'node:http';
import worker from '../worker/index.js';
const port = Number(process.env.PORT || 4173);
http.createServer(async (req, res) => {
  try {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const body = Buffer.concat(chunks);
    const request = new Request('http://localhost:' + port + req.url, {
      method: req.method, headers: req.headers,
      ...(body.length && !['GET', 'HEAD'].includes(req.method) ? {body} : {})
    });
    const response = await worker.fetch(request, {});
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.writeHead(500);
    res.end('Development server error: ' + error.message);
  }
}).listen(port, '127.0.0.1', () => console.log('Fractured Galaxy III: http://localhost:' + port));
