declare module 'cloudflare:node' {
  export interface HttpServerHandlerOptions {
    port: number;
  }

  export interface CloudflareWorkerHandler {
    fetch(request: Request, env?: unknown, ctx?: unknown): Promise<Response>;
  }

  export function httpServerHandler(
    options: HttpServerHandlerOptions
  ): CloudflareWorkerHandler;
}
