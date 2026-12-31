// Sends JSON text that PostgreSQL already wrote, with the same headers as response.json().
export function sendJson(response, text) {
  response.set('Content-Type', 'application/json');
  response.send(text);
}
