// server.js
const fs = require('fs');
const path = require('path');
const express = require('express');
const yaml = require('js-yaml');
const swaggerUi = require('swagger-ui-express');

const app = express();
const { costCenters, resources } = require('./data/inventory.json');

const specText = fs.readFileSync(path.join(__dirname, 'openapi.yaml'), 'utf8');
const spec = yaml.load(specText);

const norm = (v) => String(v || '').trim().toLowerCase();

// Raiz e documentacao
app.get('/', (req, res) => res.redirect('/docs'));
app.use('/docs', swaggerUi.serve, swaggerUi.setup(spec));
app.get('/openapi.yaml', (req, res) => res.type('text/yaml').send(specText));
app.get('/openapi.json', (req, res) => res.json(spec));

// Aquecimento (fica fora do Swagger de proposito, para nao virar uma action inutil no spoke)
app.get('/health', (req, res) =>
  res.json({ status: 'ok', service: 'cloud-inventory-api', version: '1.0.0', resourceCount: resources.length })
);

app.get('/cost-centers', (req, res) => {
  const items = costCenters.map((cc) => ({
    ...cc,
    resourceCount: resources.filter((r) => r.costCenterId === cc.costCenterId).length,
  }));
  res.json({ count: items.length, costCenters: items });
});

app.get('/cost-centers/:costCenterId/resources', (req, res) => {
  const cc = costCenters.find((c) => norm(c.costCenterId) === norm(req.params.costCenterId));
  if (!cc) {
    return res.status(404).json({ code: '1', message: `Cost center ${req.params.costCenterId} not found` });
  }
  const { serviceType, environment } = req.query;
  let list = resources.filter((r) => r.costCenterId === cc.costCenterId);
  if (norm(serviceType)) list = list.filter((r) => norm(r.serviceType).includes(norm(serviceType)));
  if (norm(environment)) list = list.filter((r) => norm(r.environment) === norm(environment));
  res.json({ costCenterId: cc.costCenterId, count: list.length, resources: list });
});

app.get('/resources/:resourceId', (req, res) => {
  const found = resources.find((r) => norm(r.resourceId) === norm(req.params.resourceId));
  if (!found) {
    return res.status(404).json({ code: '1', message: `Resource ${req.params.resourceId} not found` });
  }
  res.json(found);
});

// Qualquer outra rota: JSON, nao HTML
app.use((req, res) => res.status(404).json({ code: '1', message: 'Route not found' }));

const port = process.env.PORT || 3000;
app.listen(port, () => console.log(`Rodando na porta ${port}`));
