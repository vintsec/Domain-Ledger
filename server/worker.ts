import { httpServerHandler } from 'cloudflare:node';
import { app } from './index';

app.listen(8080);

export default httpServerHandler({ port: 8080 });
