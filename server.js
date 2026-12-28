const WebSocket = require('ws');
const porta = process.env.PORT || 8080;
const wss = new WebSocket.Server({ port: porta });

let salas = {};

wss.on('connection', (ws) => {
  ws.on('message', (msg, isBinary) => {
    if (!isBinary) {
      const data = JSON.parse(msg.toString());

      if (data.tipo === 'listar') {
        const lista = {};
        for (const id in salas) {
          lista[id] = salas[id].nome;
        }
        ws.send(JSON.stringify({ tipo: 'lista_salas', salas: lista }));
      }

      if (data.tipo === 'criar') {
        const idSala = 'sala_' + Date.now();
        ws.idSala = idSala;
        ws.peerId = 1;
        salas[idSala] = { nome: data.nome, mapa: data.mapa, clientes: { 1: ws } };
        ws.send(JSON.stringify({ tipo: 'criada', idSala }));
      }

      if (data.tipo === 'entrar') {
        const sala = salas[data.idSala];
        if (!sala) {
          ws.send(JSON.stringify({ tipo: 'erro' }));
          return;
        }
        const novoId = Math.floor(Math.random() * 900000) + 2;
        ws.idSala = data.idSala;
        ws.peerId = novoId;
        sala.clientes[novoId] = ws;
        ws.send(JSON.stringify({ tipo: 'entrou', peerId: novoId }));
        if (sala.clientes[1] && sala.clientes[1].readyState === WebSocket.OPEN) {
          sala.clientes[1].send(JSON.stringify({ tipo: 'novo_jogador', peerId: novoId }));
        }
      }
      return;
    }

    const sala = salas[ws.idSala];
    if (!sala) return;

    const senderBuf = Buffer.alloc(4);
    senderBuf.writeInt32LE(ws.peerId, 0);
    const pacoteFinal = Buffer.concat([senderBuf, msg]);

    if (ws.peerId === 1) {
      for (const id in sala.clientes) {
        if (id != 1 && sala.clientes[id].readyState === WebSocket.OPEN) {
          sala.clientes[id].send(pacoteFinal);
        }
      }
    } else if (sala.clientes[1] && sala.clientes[1].readyState === WebSocket.OPEN) {
      sala.clientes[1].send(pacoteFinal);
    }
  });

  ws.on('close', () => {
    const sala = salas[ws.idSala];
    if (!sala) return;
    if (ws.peerId === 1) {
      for (const id in sala.clientes) {
        if (id != 1) sala.clientes[id].close();
      }
      delete salas[ws.idSala];
    } else {
      delete sala.clientes[ws.peerId];
      if (sala.clientes[1] && sala.clientes[1].readyState === WebSocket.OPEN) {
        sala.clientes[1].send(JSON.stringify({ tipo: 'saiu_jogador', peerId: ws.peerId }));
      }
    }
  });
});

console.log('Relay Pug Gun Global rodando na porta ' + porta);